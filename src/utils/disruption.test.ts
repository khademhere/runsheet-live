import assert from 'node:assert/strict';
import test from 'node:test';
import { SEED_EVENTS } from '../data/seedEvents';
import { computeEventSummary } from './schedule';
import {
  applyDisruptionDelayToEvent,
  applyScheduleFixOperations,
  buildSampleChiefGuestRecoveryPack,
  createActiveDisruption,
  DISRUPTION_PRESETS,
  normalizeAiRecoveryPack,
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

test('buildSampleChiefGuestRecoveryPack includes executable operations that pull DIU Cultural Night from 21:25 back to 20:55', () => {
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
  assert.ok(banglishPack.scheduleFix.operations.length >= 4);
  assert.ok(banglishPack.mcScript.includes('Assalamu Alaikum'));
  assert.equal(banglishPack.videographerShots.length, 4);
  assert.equal(banglishPack.backstageChecklist.length, 3);

  // Execute the sample pack's reflow operations and verify exact schedule math & NEXT UP sync
  const reflowResult = applyScheduleFixOperations(delayed, banglishPack.scheduleFix.operations);
  const reflowSummary = computeEventSummary(reflowResult.event);
  assert.equal(reflowSummary.projectedEndTime, '20:55');
  assert.equal(reflowSummary.isOverHardStop, false);
  assert.equal(reflowResult.reclaimedMinutes, 30);
  assert.ok(reflowResult.modifiedCueIds.includes('diu-04'));
  assert.ok(reflowResult.modifiedCueIds.includes('diu-03'));

  // Classical Folk Dance Ensemble (diu-04) is now ahead of Chief Guest Speech (diu-03) and marked NEXT UP
  const idx04 = reflowResult.event.cues.findIndex((c) => c.id === 'diu-04');
  const idx03 = reflowResult.event.cues.findIndex((c) => c.id === 'diu-03');
  assert.ok(idx04 < idx03);
  assert.equal(reflowResult.event.cues[idx04].status, 'NEXT UP');
  assert.equal(reflowResult.event.cues[idx03].status, 'UPCOMING');
});

test('applyScheduleFixOperations strictly protects DONE cues and never cuts or swaps the ON AIR cue', () => {
  const diuEvent = {
    ...SEED_EVENTS[0],
    baselineDurationMinutes: 175,
    cues: SEED_EVENTS[0].cues.map((c) => ({ ...c })),
  };

  const result = applyScheduleFixOperations(diuEvent, [
    // Attempt illegal mutations on DONE (diu-01) and ON AIR (diu-02)
    { type: 'trim', cueId: 'diu-01', newDurationMinutes: 5 },
    { type: 'cut', cueId: 'diu-01' },
    { type: 'cut', cueId: 'diu-02' },
    { type: 'swap', cueIdA: 'diu-01', cueIdB: 'diu-03' },
    { type: 'swap', cueIdA: 'diu-02', cueIdB: 'diu-03' },
    // Valid operations
    { type: 'trim', cueId: 'diu-07', newDurationMinutes: 5 },
    { type: 'cut', cueId: 'diu-10' },
  ]);

  assert.equal(result.event.cues[0].id, 'diu-01');
  assert.equal(result.event.cues[0].status, 'DONE');
  assert.equal(result.event.cues[0].durationMinutes, 15);
  assert.equal(result.event.cues[1].id, 'diu-02');
  assert.equal(result.event.cues[1].status, 'ON AIR');

  // Valid ops applied cleanly
  const intermission = result.event.cues.find((c) => c.id === 'diu-07');
  const clearOut = result.event.cues.find((c) => c.id === 'diu-10');
  assert.equal(intermission?.durationMinutes, 5);
  assert.equal(clearOut?.status, 'CUT');
  assert.equal(result.appliedCount, 2);
  assert.equal(result.reclaimedMinutes, 20);
});

test('normalizeAiRecoveryPack strips invalid/DONE operations and computes exact Before -> After end times', () => {
  const delayed = applyDisruptionDelayToEvent(
    {
      ...SEED_EVENTS[0],
      baselineDurationMinutes: 175,
      cues: SEED_EVENTS[0].cues.map((c) => ({ ...c })),
    },
    10
  );
  // Before reflow: 18:00 + 185m = 21:05 (5m past 21:00 hard stop)
  const normalized = normalizeAiRecoveryPack(
    {
      scheduleFix: {
        summary: 'Trim Intermission and Clear-Out to finish right inside 21:00.',
        adjustments: ['Trim Intermission by 5m', 'Trim Clear-Out by 5m'],
        operations: [
          { type: 'trim', cueId: 'diu-01', newDurationMinutes: 1 }, // DONE -> must be ignored
          { type: 'trim', cueId: 'non-existent', newDurationMinutes: 5 }, // unknown -> must be ignored
          { type: 'trim', cueId: 'diu-07', newDurationMinutes: 10 }, // saves 5m
          { type: 'trim', cueId: 'diu-10', newDurationMinutes: 5 }, // saves 5m
        ],
      },
      mcScriptTitle: 'Mic Check Crowd Hype',
      mcScriptDurationLabel: '90 sec hold',
      mcScript: 'Audience, clap along while our sound desk swaps to wireless backup!',
      videographerShots: ['Wide crowd clap shot', 'Sound desk FOH close-up', 'Backstage wings prep'],
      backstageChecklist: ['Swap to spare handheld mic #2', 'Mute channel 1 on mixer', 'Cue next act'],
    },
    delayed
  );

  assert.equal(normalized.source, 'ai');
  assert.equal(normalized.scheduleFix.operations.length, 2);
  assert.equal(normalized.scheduleFix.beforeEndTime, '21:05');
  assert.equal(normalized.scheduleFix.afterEndTime, '20:55');
  assert.equal(normalized.scheduleFix.recoversInsideHardStop, true);
  assert.equal(normalized.backstageChecklist.length, 3);
  assert.equal(normalized.backstageChecklist[0].done, false);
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

test('parsePersistedState persists active disruptions, reflowApplied snapshot, and recoveryTone cleanly', () => {
  const delayed = applyDisruptionDelayToEvent(SEED_EVENTS[0], 30);
  const pack = buildSampleChiefGuestRecoveryPack(delayed, 'casual-campus');
  const applied = applyScheduleFixOperations(delayed, pack.scheduleFix.operations);
  let disruption = createActiveDisruption({
    presetId: 'chief-guest-late',
    title: 'Chief Guest +30m Late',
    delayMinutes: 30,
    tone: 'casual-campus',
    pack,
  });
  disruption = toggleDisruptionChecklistItem(disruption, 'chk-mic-battery');
  disruption = {
    ...disruption,
    reflowApplied: true,
    preReflowCues: delayed.cues,
    reflowedCueIds: applied.modifiedCueIds,
  };

  const raw = JSON.stringify({
    version: 3,
    activeEventId: applied.event.id,
    demoMode: true,
    recoveryTone: 'casual-campus',
    selectedCueIdByEvent: {},
    liveRuntimeByEvent: {},
    activeDisruptionByEvent: {
      [applied.event.id]: disruption,
    },
    events: [applied.event],
  });

  const hydrated = parsePersistedState(raw);
  assert.equal(hydrated.recoveryTone, 'casual-campus');
  const saved = hydrated.activeDisruptionByEvent[applied.event.id];
  assert.ok(saved);
  assert.equal(saved.title, 'Chief Guest +30m Late');
  assert.equal(saved.pack?.backstageChecklist[2].done, true);
  assert.equal(saved.reflowApplied, true);
  assert.equal(saved.preReflowCues?.length, delayed.cues.length);
  assert.ok((saved.reflowedCueIds?.length ?? 0) >= 4);
});
