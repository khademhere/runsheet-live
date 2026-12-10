import test from 'node:test';
import assert from 'node:assert/strict';
import { SEED_EVENTS } from '../data/seedEvents';
import {
  computeEventSchedule,
  computeEventSummary,
  formatMinutesToHHMM,
  formatShowClock,
  getDefaultSelectedCueId,
  parseTimeToMinutes,
} from './schedule';
import { createDefaultState, parsePersistedState } from './storage';

test('parseTimeToMinutes and formatMinutesToHHMM handle normal and wrap values', () => {
  assert.equal(parseTimeToMinutes('18:00'), 1080);
  assert.equal(parseTimeToMinutes('09:05'), 545);
  assert.equal(parseTimeToMinutes('invalid'), 0);
  assert.equal(formatMinutesToHHMM(1080), '18:00');
  assert.equal(formatMinutesToHHMM(24 * 60 + 15), '00:15');
  assert.equal(formatShowClock('18:00'), '18:00:00');
});

test('DIU Cultural Night sequential timeline and status distribution are accurate', () => {
  const diu = SEED_EVENTS.find((e) => e.id === 'diu-cultural-night');
  assert.ok(diu, 'DIU Cultural Night event must exist');
  assert.equal(diu.cues.length, 10);
  assert.equal(diu.cues[0].status, 'DONE');
  assert.equal(diu.cues[1].status, 'ON AIR');
  assert.equal(diu.cues[2].status, 'NEXT UP');

  const computed = computeEventSchedule(diu);
  assert.equal(computed[0].startTime, '18:00');
  assert.equal(computed[0].endTime, '18:15');
  assert.equal(computed[1].startTime, '18:15');
  assert.equal(computed[1].endTime, '18:25');
  assert.equal(computed[9].startTime, '20:45');
  assert.equal(computed[9].endTime, '20:55');

  const summary = computeEventSummary(diu, computed);
  assert.equal(summary.totalDurationMinutes, 175);
  assert.equal(summary.projectedEndTime, '20:55');
  assert.equal(summary.bufferMinutes, 5);
  assert.equal(summary.isOverHardStop, false);
});

test('CUT cues do not advance elapsed schedule time in Hackathon event', () => {
  const hackathon = SEED_EVENTS.find((e) => e.id === 'tech-hackathon-ceremony');
  assert.ok(hackathon, 'Tech Hackathon event must exist');

  const computed = computeEventSchedule(hackathon);
  const cutCue = computed.find((c) => c.status === 'CUT');
  assert.ok(cutCue, 'Hackathon should include a CUT cue for broadcast state coverage');
  assert.equal(cutCue.startTime, cutCue.endTime);

  const summary = computeEventSummary(hackathon, computed);
  assert.equal(summary.cutSegments, 1);
  assert.equal(summary.activeSegments, hackathon.cues.length - 1);
  assert.equal(summary.projectedEndTime, '13:15');
  assert.equal(summary.bufferMinutes, 15);
  assert.equal(summary.isOverHardStop, false);
});

test('getDefaultSelectedCueId prefers ON AIR cue', () => {
  const diu = SEED_EVENTS[0];
  assert.equal(getDefaultSelectedCueId(diu), 'diu-02');
});

test('parsePersistedState falls back safely on corrupted or missing storage data', () => {
  const fromNull = parsePersistedState(null);
  assert.equal(fromNull.events.length, 3);
  assert.equal(fromNull.activeEventId, 'diu-cultural-night');

  const fromMalformed = parsePersistedState('{not-valid-json');
  assert.equal(fromMalformed.events.length, 3);
  assert.equal(fromMalformed.activeEventId, 'diu-cultural-night');

  const fromInvalidSchema = parsePersistedState(JSON.stringify({ events: [{ bad: true }] }));
  assert.equal(fromInvalidSchema.events.length, 3);

  const validState = createDefaultState();
  validState.activeEventId = 'campus-club-orientation';
  const hydrated = parsePersistedState(JSON.stringify(validState));
  assert.equal(hydrated.activeEventId, 'campus-club-orientation');
  assert.equal(hydrated.events.length, 3);
});
