import assert from 'node:assert/strict';
import test from 'node:test';
import { SEED_EVENTS } from '../data/seedEvents';
import { computeEventSummary } from './schedule';
import {
  applyDisruptionDelayToEvent,
  buildSampleChiefGuestRecoveryPack,
  createActiveDisruption,
  DISRUPTION_PRESETS,
  switchDisruptionTone,
  toggleDisruptionChecklistItem,
} from './disruption';
import { parsePersistedState } from './storage';

test('DISRUPTION_PRESETS exposes all 4 campus emergency quick triggers', () => {
  assert.equal(DISRUPTION_PRESETS.length, 4);
  assert.deepEqual(
    DISRUPTION_PRESETS.map((p) => p.delayMinutes),
    [30, 10, 0, 15]
  );
});

test('applyDisruptionDelayToEvent shifts active ON AIR cue, cascades end time, and triggers hard-stop overrun', () => {
  const diuEvent = {
    ...SEED_EVENTS[0],
    baselineDurationMinutes: 175,
    cues: SEED_EVENTS[0].cues.map((c) => ({ ...c })),
  };

  const beforeSummary = computeEventSummary(diuEvent);
  assert.equal(beforeSummary.projectedEndTime, '20:55');
  assert.equal(beforeSummary.isOverHardStop, false);

  const delayed = applyDisruptionDelayToEvent(diuEvent, 30);
  const afterSummary = computeEventSummary(delayed);
  assert.equal(afterSummary.projectedEndTime, '21:25');
  assert.equal(afterSummary.driftMinutes, 30);
  assert.equal(afterSummary.isOverHardStop, true);
  assert.equal(afterSummary.overrunMinutes, 25);

  // 0m delay (e.g., Performer No-Show) leaves timeline unchanged
  const unchanged = applyDisruptionDelayToEvent(diuEvent, 0);
  assert.equal(computeEventSummary(unchanged).projectedEndTime, '20:55');
});

test('buildSampleChiefGuestRecoveryPack returns 4-part crew pack pulling DIU Cultural Night back inside 21:00 hard stop', () => {
  const diuEvent = {
    ...SEED_EVENTS[0],
    baselineDurationMinutes: 175,
    cues: SEED_EVENTS[0].cues.map((c) => ({ ...c })),
  };
  const delayed = applyDisruptionDelayToEvent(diuEvent, 30);

  const banglishPack = buildSampleChiefGuestRecoveryPack(delayed, 'bilingual-banglish');
  assert.equal(banglishPack.source, 'sample');
  assert.equal(banglishPack.scheduleFix.beforeEndTime, '21:25');
  assert.equal(banglishPack.scheduleFix.afterEndTime, '20:55');
  assert.equal(banglishPack.scheduleFix.hardStopTime, '21:00');
  assert.equal(banglishPack.scheduleFix.recoversInsideHardStop, true);
  assert.ok(banglishPack.mcScript.includes('Assalamu Alaikum'));
  assert.equal(banglishPack.videographerShots.length, 4);
  assert.equal(banglishPack.backstageChecklist.length, 3);
});

test('switchDisruptionTone updates MC script while preserving checked checklist items', () => {
  const delayed = applyDisruptionDelayToEvent(SEED_EVENTS[0], 30);
  const initialPack = buildSampleChiefGuestRecoveryPack(delayed, 'bilingual-banglish');
  let disruption = createActiveDisruption({
    presetId: 'chief-guest-late',
    title: 'Chief Guest +30m Late',
    delayMinutes: 30,
    tone: 'bilingual-banglish',
    pack: initialPack,
  });

  disruption = toggleDisruptionChecklistItem(disruption, 'chk-holding-music');
  assert.equal(disruption.pack?.backstageChecklist[0].done, true);

  const formal = switchDisruptionTone(disruption, delayed, 'formal-english');
  assert.equal(formal.tone, 'formal-english');
  assert.ok(formal.pack?.mcScript.includes('respected faculty members'));
  assert.equal(formal.pack?.backstageChecklist[0].done, true);
  assert.equal(formal.pack?.backstageChecklist[1].done, false);
});

test('parsePersistedState persists active disruptions, checklist progress, and recoveryTone cleanly', () => {
  const delayed = applyDisruptionDelayToEvent(SEED_EVENTS[0], 30);
  const pack = buildSampleChiefGuestRecoveryPack(delayed, 'casual-campus');
  let disruption = createActiveDisruption({
    presetId: 'chief-guest-late',
    title: 'Chief Guest +30m Late',
    delayMinutes: 30,
    tone: 'casual-campus',
    pack,
  });
  disruption = toggleDisruptionChecklistItem(disruption, 'chk-mic-battery');

  const raw = JSON.stringify({
    version: 3,
    activeEventId: delayed.id,
    demoMode: true,
    recoveryTone: 'casual-campus',
    selectedCueIdByEvent: {},
    liveRuntimeByEvent: {},
    activeDisruptionByEvent: {
      [delayed.id]: disruption,
    },
    events: [delayed],
  });

  const hydrated = parsePersistedState(raw);
  assert.equal(hydrated.recoveryTone, 'casual-campus');
  const saved = hydrated.activeDisruptionByEvent[delayed.id];
  assert.ok(saved);
  assert.equal(saved.title, 'Chief Guest +30m Late');
  assert.equal(saved.pack?.backstageChecklist[2].done, true);
});
