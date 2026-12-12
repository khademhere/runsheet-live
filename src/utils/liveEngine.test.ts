import test from 'node:test';
import assert from 'node:assert/strict';
import { SEED_EVENTS } from '../data/seedEvents';
import { RunSheetEvent } from '../types/runsheet';
import {
  adjustActiveCueDuration,
  computeScheduleDrift,
  finishActiveCue,
  formatCountdown,
  formatSimulatedClock,
} from './liveEngine';
import {
  computeActiveDurationMinutes,
  computeEventSchedule,
  computeEventSummary,
} from './schedule';
import { parsePersistedState } from './storage';

function cloneEvent(id: string): RunSheetEvent {
  const seed = SEED_EVENTS.find((e) => e.id === id)!;
  return {
    ...seed,
    baselineDurationMinutes: computeActiveDurationMinutes(seed),
    cues: seed.cues.map((c) => ({ ...c })),
  };
}

test('formatCountdown formats normal countdown, zero, and upward OVERTIME', () => {
  const normal = formatCountdown(10, 120);
  assert.equal(normal.display, '08:00');
  assert.equal(normal.isOvertime, false);

  const exactZero = formatCountdown(10, 600);
  assert.equal(exactZero.display, '00:00');
  assert.equal(exactZero.isOvertime, false);

  const overtime1s = formatCountdown(10, 601);
  assert.equal(overtime1s.display, '+00:01');
  assert.equal(overtime1s.isOvertime, true);

  const overtime2m15s = formatCountdown(10, 735);
  assert.equal(overtime2m15s.display, '+02:15');
  assert.equal(overtime2m15s.isOvertime, true);
});

test('adjustActiveCueDuration cascades downstream cues, updates drift, and flags PAST HARD STOP', () => {
  let ev = cloneEvent('diu-cultural-night');
  // Baseline: 175 min (18:00 - 20:55), hard stop 21:00 (5m buffer)
  ev = adjustActiveCueDuration(ev, 5);
  let cues = computeEventSchedule(ev);
  let summary = computeEventSummary(ev, cues);
  assert.equal(cues[1].durationMinutes, 15);
  assert.equal(cues[2].startTime, '18:30');
  assert.equal(summary.projectedEndTime, '21:00');
  assert.equal(summary.isOverHardStop, false);
  assert.equal(computeScheduleDrift(summary).label, '+5m Behind');
  assert.equal(computeScheduleDrift(summary).severity, 'behind-warn');

  // Add another +5m -> pushes past 21:00 hard stop to 21:05
  ev = adjustActiveCueDuration(ev, 5);
  cues = computeEventSchedule(ev);
  summary = computeEventSummary(ev, cues);
  assert.equal(summary.projectedEndTime, '21:05');
  assert.equal(summary.isOverHardStop, true);
  assert.equal(summary.overrunMinutes, 5);
  assert.equal(computeScheduleDrift(summary).label, '+10m Behind');
  assert.equal(computeScheduleDrift(summary).severity, 'behind-critical');
  assert.equal(cues[9].isPastHardStop, true);
  assert.equal(cues[8].isPastHardStop, false);

  // Subtract repeatedly -> never goes below 1 minute
  ev = adjustActiveCueDuration(ev, -50);
  cues = computeEventSchedule(ev);
  assert.equal(cues[1].durationMinutes, 1);
});

test('finishActiveCue commits elapsed minutes, cascades earlier/later, skips CUT cues, and syncs NEXT UP', () => {
  const diu = cloneEvent('diu-cultural-night');
  // Finish Cue 02 (10 min scheduled) early at 120s (2 min elapsed) -> saves 8 min
  const { event: afterFinish, nextActiveCueId } = finishActiveCue(diu, 120);
  assert.equal(nextActiveCueId, 'diu-03');
  assert.equal(afterFinish.cues[1].status, 'DONE');
  assert.equal(afterFinish.cues[1].durationMinutes, 2);
  assert.equal(afterFinish.cues[2].status, 'ON AIR');
  assert.equal(afterFinish.cues[3].status, 'NEXT UP');

  const cues = computeEventSchedule(afterFinish);
  assert.equal(cues[1].startTime, '18:15');
  assert.equal(cues[1].endTime, '18:17');
  assert.equal(cues[2].startTime, '18:17');

  const summary = computeEventSummary(afterFinish, cues);
  const drift = computeScheduleDrift(summary);
  assert.equal(drift.label, '-8m Ahead');
  assert.equal(drift.severity, 'ahead');

  // Verify CUT cue is skipped when advancing ON AIR in Hackathon event
  let hack = cloneEvent('tech-hackathon-ceremony');
  // Advance from Cue 02 -> 03 -> 04 -> 05 -> (skip Cue 06 CUT) -> 07
  hack = finishActiveCue(hack, 15 * 60).event; // Cue 03 ON AIR
  hack = finishActiveCue(hack, 20 * 60).event; // Cue 04 ON AIR
  hack = finishActiveCue(hack, 60 * 60).event; // Cue 05 ON AIR
  // Cue 06 is CUT, so Cue 07 must already be marked NEXT UP!
  assert.equal(hack.cues[4].status, 'ON AIR');
  assert.equal(hack.cues[5].status, 'CUT');
  assert.equal(hack.cues[6].status, 'NEXT UP');

  const afterCue5 = finishActiveCue(hack, 25 * 60);
  assert.equal(afterCue5.nextActiveCueId, 'hack-07');
  assert.equal(afterCue5.event.cues[6].status, 'ON AIR');
  assert.equal(afterCue5.event.cues[7].status, 'NEXT UP');
});

test('formatSimulatedClock anchors cleanly inside active ON AIR cue', () => {
  const diu = cloneEvent('diu-cultural-night');
  const cues = computeEventSchedule(diu);
  // Cue 02 starts at 18:15; 125s elapsed -> 18:17:05
  assert.equal(formatSimulatedClock(diu, cues, 125), '18:17:05');
});

test('parsePersistedState upgrades Prompt 1 v1 localStorage payloads cleanly', () => {
  const v1Payload = JSON.stringify({
    version: 1,
    activeEventId: 'diu-cultural-night',
    selectedCueIdByEvent: { 'diu-cultural-night': 'diu-03' },
    events: SEED_EVENTS,
  });

  const hydrated = parsePersistedState(v1Payload, 1_700_000_000_000);
  assert.equal(hydrated.activeEventId, 'diu-cultural-night');
  assert.equal(hydrated.demoMode, true);
  assert.equal(hydrated.events[0].baselineDurationMinutes, 175);
  assert.equal(hydrated.liveRuntimeByEvent['diu-cultural-night'].activeCueElapsedSeconds, 120);
});
