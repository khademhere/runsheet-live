import test from 'node:test';
import assert from 'node:assert/strict';
import { SEED_EVENTS } from '../data/seedEvents';
import { RunSheetEvent } from '../types/runsheet';
import {
  addCueToEvent,
  createBlankEvent,
  createNewCue,
  deleteCueFromEvent,
  duplicateCueInEvent,
  reorderCues,
  setCueStatus,
  setEventCurrentAsBaseline,
  updateCueFields,
  updateEventSettings,
} from './cueMutations';
import { computeScheduleDrift } from './liveEngine';
import {
  computeActiveDurationMinutes,
  computeEventSchedule,
  computeEventSummary,
} from './schedule';
import { createDefaultState, parsePersistedState } from './storage';

function cloneEvent(id: string): RunSheetEvent {
  const seed = SEED_EVENTS.find((e) => e.id === id)!;
  return {
    ...seed,
    baselineDurationMinutes: computeActiveDurationMinutes(seed),
    cues: seed.cues.map((c) => ({ ...c })),
  };
}

test('addCueToEvent appends a 10-minute Upcoming cue and updates timeline window', () => {
  const diu = cloneEvent('diu-cultural-night');
  const added = addCueToEvent(diu, createNewCue('new-01'));
  assert.equal(added.cues.length, 11);
  assert.equal(added.cues[10].durationMinutes, 10);
  assert.equal(added.cues[10].status, 'UPCOMING');

  const summary = computeEventSummary(added);
  assert.equal(summary.projectedEndTime, '21:05');
  assert.equal(summary.isOverHardStop, true);
});

test('setCueStatus enforces single ON AIR cue and transitions previous ON AIR cleanly', () => {
  const diu = cloneEvent('diu-cultural-night');
  // Cue 02 (index 1) is currently ON AIR. Promote Cue 05 (index 4) to ON AIR:
  const promotedLater = setCueStatus(diu, 'diu-05', 'ON AIR');
  assert.equal(promotedLater.resetActiveTimer, true);
  assert.equal(promotedLater.event.cues[1].status, 'DONE'); // earlier ON AIR -> DONE
  assert.equal(promotedLater.event.cues[4].status, 'ON AIR');
  assert.equal(promotedLater.event.cues[5].status, 'NEXT UP');
  assert.equal(
    promotedLater.event.cues.filter((c) => c.status === 'ON AIR').length,
    1
  );

  // Now promote Cue 03 (index 2, earlier than index 4) to ON AIR:
  const promotedEarlier = setCueStatus(promotedLater.event, 'diu-03', 'ON AIR');
  assert.equal(promotedEarlier.resetActiveTimer, true);
  assert.equal(promotedEarlier.event.cues[2].status, 'ON AIR');
  assert.equal(promotedEarlier.event.cues[3].status, 'NEXT UP');
  assert.equal(promotedEarlier.event.cues[4].status, 'UPCOMING'); // later ON AIR -> UPCOMING
  assert.equal(
    promotedEarlier.event.cues.filter((c) => c.status === 'ON AIR').length,
    1
  );
});

test('setCueStatus to CUT zeroes effective duration and pulls downstream cues earlier', () => {
  const diu = cloneEvent('diu-cultural-night');
  // Cut Cue 03 (20 min)
  const { event } = setCueStatus(diu, 'diu-03', 'CUT');
  const computed = computeEventSchedule(event);
  assert.equal(computed[2].status, 'CUT');
  assert.equal(computed[2].startTime, computed[2].endTime);
  assert.equal(computed[3].status, 'NEXT UP');
  assert.equal(computed[3].startTime, '18:25');
  const summary = computeEventSummary(event, computed);
  assert.equal(summary.totalDurationMinutes, 155);
  assert.equal(summary.projectedEndTime, '20:35');
});

test('updateCueFields clamps duration to >= 1 minute and updates notes live', () => {
  const diu = cloneEvent('diu-cultural-night');
  const updated = updateCueFields(diu, 'diu-02', {
    title: 'Grand Opening',
    durationMinutes: 0,
    mcCue: 'Speak clearly.',
  });
  assert.equal(updated.cues[1].title, 'Grand Opening');
  assert.equal(updated.cues[1].durationMinutes, 1);
  assert.equal(updated.cues[1].mcCue, 'Speak clearly.');
});

test('duplicateCueInEvent inserts copy directly below with UPCOMING status', () => {
  const diu = cloneEvent('diu-cultural-night');
  const { event, duplicatedCueId } = duplicateCueInEvent(diu, 'diu-02', 'diu-02-copy');
  assert.equal(duplicatedCueId, 'diu-02-copy');
  assert.equal(event.cues[2].id, 'diu-02-copy');
  assert.equal(event.cues[2].title, 'Opening Welcome & National Anthem (Copy)');
  // Since it sits immediately after ON AIR cue (index 1), syncNextUp promotes it to NEXT UP
  assert.equal(event.cues[2].status, 'NEXT UP');
  assert.equal(event.cues[3].status, 'UPCOMING');
});

test('deleteCueFromEvent removes cue and returns undo metadata', () => {
  const diu = cloneEvent('diu-cultural-night');
  const result = deleteCueFromEvent(diu, 'diu-03');
  assert.equal(result.deletedCue?.id, 'diu-03');
  assert.equal(result.deletedIndex, 2);
  assert.equal(result.event.cues.length, 9);
  assert.equal(result.event.cues[2].id, 'diu-04');
  assert.equal(result.event.cues[2].status, 'NEXT UP');
});

test('reorderCues swaps positions, recalculates times, and keeps NEXT UP synced', () => {
  const diu = cloneEvent('diu-cultural-night');
  // Move Cue 04 (index 3, 15 min) above Cue 03 (index 2, 20 min)
  const reordered = reorderCues(diu, 3, 2);
  assert.equal(reordered.cues[2].id, 'diu-04');
  assert.equal(reordered.cues[2].status, 'NEXT UP');
  assert.equal(reordered.cues[3].id, 'diu-03');
  assert.equal(reordered.cues[3].status, 'UPCOMING');

  const computed = computeEventSchedule(reordered);
  assert.equal(computed[2].startTime, '18:25');
  assert.equal(computed[2].endTime, '18:40');
  assert.equal(computed[3].startTime, '18:40');
  assert.equal(computed[3].endTime, '19:00');
});

test('event settings, baseline lock, and blank event persistence round-trip cleanly', () => {
  let diu = cloneEvent('diu-cultural-night');
  diu = updateCueFields(diu, 'diu-02', { durationMinutes: 25 }); // +15m behind
  assert.equal(computeScheduleDrift(computeEventSummary(diu)).label, '+15m Behind');

  diu = setEventCurrentAsBaseline(diu);
  assert.equal(computeScheduleDrift(computeEventSummary(diu)).label, 'On Time');

  diu = updateEventSettings(diu, { startTime: '17:30', hardStopTime: '20:30' });
  const computed = computeEventSchedule(diu);
  assert.equal(computed[0].startTime, '17:30');

  const state = createDefaultState();
  const blank = createBlankEvent(state.events, 'blank-01');
  assert.equal(blank.cues.length, 0);
  assert.equal(blank.startTime, '18:00');
  assert.equal(blank.hardStopTime, '20:00');

  state.events.push(blank);
  state.activeEventId = blank.id;
  const hydrated = parsePersistedState(JSON.stringify(state));
  assert.equal(hydrated.events.length, 4);
  assert.equal(hydrated.activeEventId, 'blank-01');
  assert.equal(hydrated.events[3].cues.length, 0);
});
