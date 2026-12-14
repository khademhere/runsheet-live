import assert from 'node:assert/strict';
import test from 'node:test';
import { SEED_EVENTS } from '../data/seedEvents';
import {
  applyDisruptionDelayToEvent,
  buildSampleChiefGuestRecoveryPack,
  createActiveDisruption,
} from './disruption';
import { computeScheduleDrift, formatCountdown } from './liveEngine';
import { computeEventSchedule, computeEventSummary } from './schedule';
import { parsePersistedState } from './storage';
import {
  buildCrewAlertMessage,
  buildRunSheetFilename,
  buildRunSheetMarkdown,
  getFocusedRecoveryCard,
  getPrintSheetTitle,
  getRecoveryCardOrder,
} from './crewTools';

test('getRecoveryCardOrder prioritizes the focused card per role without dropping any cards', () => {
  assert.deepEqual(getRecoveryCardOrder('all'), [
    'scheduleFix',
    'mcScript',
    'videographer',
    'checklist',
  ]);
  assert.equal(getFocusedRecoveryCard('all'), null);

  assert.deepEqual(getRecoveryCardOrder('mc'), [
    'mcScript',
    'scheduleFix',
    'videographer',
    'checklist',
  ]);
  assert.equal(getFocusedRecoveryCard('mc'), 'mcScript');

  assert.deepEqual(getRecoveryCardOrder('video'), [
    'videographer',
    'scheduleFix',
    'mcScript',
    'checklist',
  ]);
  assert.equal(getFocusedRecoveryCard('video'), 'videographer');

  assert.deepEqual(getRecoveryCardOrder('av'), [
    'checklist',
    'scheduleFix',
    'mcScript',
    'videographer',
  ]);
  assert.equal(getFocusedRecoveryCard('av'), 'checklist');
});

test('getPrintSheetTitle formats role-specific backstage sheet headers cleanly', () => {
  assert.equal(
    getPrintSheetTitle('all', 'DIU Cultural Night'),
    'Backstage Run-Sheet — DIU Cultural Night'
  );
  assert.equal(
    getPrintSheetTitle('mc', 'DIU Cultural Night'),
    'MC / Host Cue Sheet — DIU Cultural Night'
  );
  assert.equal(
    getPrintSheetTitle('av', 'DIU Cultural Night'),
    'AV & Stage Cue Sheet — DIU Cultural Night'
  );
  assert.equal(
    getPrintSheetTitle('video', 'DIU Cultural Night'),
    'Videographer / Media Shot Sheet — DIU Cultural Night'
  );
});

test('buildCrewAlertMessage produces clean WhatsApp/Messenger plain text with live drift, ON AIR, and upcoming cues', () => {
  const event = SEED_EVENTS[0];
  const computed = computeEventSchedule(event);
  const summary = computeEventSummary(event, computed);
  const drift = computeScheduleDrift(summary);
  const onAir = computed.find((c) => c.status === 'ON AIR') ?? null;
  const countdown = onAir ? formatCountdown(onAir.durationMinutes, 120) : null;

  const alertAll = buildCrewAlertMessage({
    event,
    computedCues: computed,
    summary,
    drift,
    onAirCue: onAir,
    countdown,
    isPaused: false,
    showClockText: '18:17:00',
    demoMode: true,
    roleFilter: 'all',
    activeDisruption: null,
  });

  assert.match(alertAll, /✅ SHOW UPDATE — DIU Cultural Night — Evening Showcase \(On Time\)/);
  assert.match(alertAll, /🔴 ON AIR: Opening Welcome & National Anthem \(18:15–18:25 \| 08:00 left\)/);
  assert.match(alertAll, /⏭️ UP NEXT:/);
  assert.match(alertAll, /\[NEXT\] 18:25–18:45 — Chief Guest Speech & Crest Handover/);
  assert.match(alertAll, /Projected Finish: 20:55 \(Hard Stop: 21:00 — 5m buffer\)/);
  // Ensure no broken Markdown headings or bold asterisks
  assert.doesNotMatch(alertAll, /\*\*|^#/m);

  // Role-filtered MC view should spotlight MC notes and omit AV/Cam prefixes
  const alertMc = buildCrewAlertMessage({
    event,
    computedCues: computed,
    summary,
    drift,
    onAirCue: onAir,
    countdown,
    isPaused: false,
    showClockText: '18:17:00',
    demoMode: true,
    roleFilter: 'mc',
    activeDisruption: null,
  });

  assert.match(alertMc, /· MC \/ Host/);
  assert.match(alertMc, /MC:/);
  assert.doesNotMatch(alertMc, /AV:/);
  assert.doesNotMatch(alertMc, /Cam:/);
});

test('buildCrewAlertMessage includes Hard-Stop overrun warning and active incident when delayed', () => {
  const baseEvent = parsePersistedState(null).events[0];
  const delayedEvent = applyDisruptionDelayToEvent(baseEvent, 30);
  const computed = computeEventSchedule(delayedEvent);
  const summary = computeEventSummary(delayedEvent, computed);
  const drift = computeScheduleDrift(summary);
  const onAir = computed.find((c) => c.status === 'ON AIR') ?? null;
  const pack = buildSampleChiefGuestRecoveryPack(delayedEvent, 'bilingual-banglish');
  const disruption = createActiveDisruption({
    presetId: 'chief-guest-late',
    title: 'Chief Guest +30m Late',
    delayMinutes: 30,
    tone: 'bilingual-banglish',
    pack,
  });

  const alert = buildCrewAlertMessage({
    event: delayedEvent,
    computedCues: computed,
    summary,
    drift,
    onAirCue: onAir,
    countdown: onAir ? formatCountdown(onAir.durationMinutes, 120) : null,
    isPaused: false,
    showClockText: '18:17:00',
    demoMode: true,
    roleFilter: 'video',
    activeDisruption: disruption,
  });

  assert.match(alert, /🚨 SHOW UPDATE — DIU Cultural Night — Evening Showcase \(\+30m Behind\) · Videographer \/ Media/);
  assert.match(alert, /⚠️ HARD STOP OVERRUN: Projected finish 21:25 is \+25m past 21:00 venue cutoff!/);
  assert.match(alert, /⚡ Active Incident: Chief Guest \+30m Late/);
  assert.match(alert, /Cam:/);
});

test('buildRunSheetFilename creates clean lowercase kebab-case filenames', () => {
  assert.equal(
    buildRunSheetFilename('DIU Cultural Night — Evening Showcase'),
    'diu-cultural-night-evening-showcase-runsheet.md'
  );
  assert.equal(buildRunSheetFilename('   '), 'runsheet-live-runsheet.md');
});

test('buildRunSheetMarkdown exports metadata, full cue table, and active Recovery Pack appendix', () => {
  const delayedEvent = applyDisruptionDelayToEvent(SEED_EVENTS[0], 30);
  const computed = computeEventSchedule(delayedEvent);
  const summary = computeEventSummary(delayedEvent, computed);
  const drift = computeScheduleDrift(summary);
  const pack = buildSampleChiefGuestRecoveryPack(delayedEvent, 'formal-english');
  pack.backstageChecklist[0].done = true;
  const disruption = createActiveDisruption({
    presetId: 'chief-guest-late',
    title: 'Chief Guest +30m Late',
    delayMinutes: 30,
    tone: 'formal-english',
    pack,
  });

  const md = buildRunSheetMarkdown({
    event: delayedEvent,
    computedCues: computed,
    summary,
    drift,
    roleFilter: 'av',
    activeDisruption: disruption,
    exportedAt: new Date(2026, 11, 14, 18, 30),
  });

  assert.match(md, /^# DIU Cultural Night — Evening Showcase/);
  assert.match(md, /\*\*Venue Hard Stop:\*\* 21:00/);
  assert.match(md, /\*\*Projected End Time:\*\* 21:25 \(OVER HARD STOP \(\+25m\)\)/);
  assert.match(md, /\*\*Active Crew View:\*\* AV & Stage/);
  assert.match(md, /\*\*Exported:\*\* 2026-12-14 18:30/);
  assert.match(md, /\| 01 \| 18:00–18:15 \| 15 min \| DONE \| Doors Open & Holding Audio \|/);
  assert.match(md, /## Active Disruption & Recovery Pack/);
  assert.match(md, /### 1\. Schedule Fix/);
  assert.match(md, /21:25 -> 20:55/);
  assert.match(md, /### 2\. MC Emergency Script/);
  assert.match(md, /### 3\. Videographer \/ Media Pivot/);
  assert.match(md, /### 4\. Backstage Lead Checklist/);
  assert.match(md, /- \[x\] /);
  assert.match(md, /- \[ \] /);
});

test('parsePersistedState preserves valid roleFilter and falls back safely to all', () => {
  const base = parsePersistedState(null);
  assert.equal(base.roleFilter, 'all');

  const savedMc = parsePersistedState(JSON.stringify({ ...base, roleFilter: 'mc' }));
  assert.equal(savedMc.roleFilter, 'mc');

  const savedVideo = parsePersistedState(JSON.stringify({ ...base, roleFilter: 'video' }));
  assert.equal(savedVideo.roleFilter, 'video');

  const invalidRole = parsePersistedState(JSON.stringify({ ...base, roleFilter: 'director' }));
  assert.equal(invalidRole.roleFilter, 'all');
});
