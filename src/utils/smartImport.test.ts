import assert from 'node:assert/strict';
import test from 'node:test';
import { SEED_EVENTS } from '../data/seedEvents';
import { computeEventSchedule, computeEventSummary } from './schedule';
import {
  applyDraftToExistingEvent,
  buildImportedEvent,
  computeDefaultHardStop,
  draftToPreviewEvent,
  normalizeParsedSchedule,
  SAMPLE_MESSY_SCHEDULE,
  sanitizeHHMM,
} from './smartImport';

test('SAMPLE_MESSY_SCHEDULE contains realistic campus club details and hard-stop clue', () => {
  assert.ok(SAMPLE_MESSY_SCHEDULE.includes('9:30pm'));
  assert.ok(SAMPLE_MESSY_SCHEDULE.includes('cordless mics'));
  assert.ok(SAMPLE_MESSY_SCHEDULE.includes('chief guest crest'));
});

test('sanitizeHHMM normalizes valid 24-hour times and rejects invalid values', () => {
  assert.equal(sanitizeHHMM('9:05'), '09:05');
  assert.equal(sanitizeHHMM('21:30'), '21:30');
  assert.equal(sanitizeHHMM('25:00'), null);
  assert.equal(sanitizeHHMM('9:30pm'), null);
  assert.equal(sanitizeHHMM(null), null);
});

test('computeDefaultHardStop adds a clean buffer after projected end', () => {
  // 18:00 + 90m = 19:30 -> +15m buffer = 19:45
  assert.equal(computeDefaultHardStop('18:00', 90), '19:45');
  // 18:00 + 82m = 19:22 -> +15m = 19:37 -> rounded up to 5m = 19:40
  assert.equal(computeDefaultHardStop('18:00', 82), '19:40');
});

test('normalizeParsedSchedule applies safe defaults when times or durations are missing', () => {
  const draft = normalizeParsedSchedule({
    eventTitle: '  Tech Club Demo Day  ',
    startTime: 'invalid-time',
    hardStopTime: '',
    cues: [
      { title: 'Opening Keynote', durationMinutes: 0, stageAvNote: 'Podium mic on' },
      { title: '   ', durationMinutes: 15 },
      { title: 'Team Demos', durationMinutes: 45.6, mcCue: 'Call teams in order' },
    ],
  });

  assert.equal(draft.eventTitle, 'Tech Club Demo Day');
  assert.equal(draft.startTime, '18:00');
  assert.equal(draft.cues.length, 2);
  assert.equal(draft.cues[0].durationMinutes, 10); // fallback when < 1
  assert.equal(draft.cues[1].durationMinutes, 46); // rounded positive integer
  // 18:00 + 56m = 18:56 + 15m = 19:11 -> rounded up to 19:15
  assert.equal(draft.hardStopTime, '19:15');
  assert.equal(draft.cues[0].stageAvNote, 'Podium mic on');
  assert.ok(draft.cues[0].mcCue.length > 0);
  assert.ok(draft.cues[0].videographerNote.length > 0);
});

test('buildImportedEvent sets Cue 1 ON AIR, Cue 2 NEXT UP, rest UPCOMING and Drift On Time', () => {
  const draft = normalizeParsedSchedule({
    eventTitle: 'Spring Cultural Night 2026',
    venue: 'Central Auditorium',
    startTime: '18:00',
    hardStopTime: '21:30',
    cues: [
      { title: 'Doors Open', durationMinutes: 15 },
      { title: 'Opening Dance', durationMinutes: 10 },
      { title: 'Chief Guest Speech', durationMinutes: 15 },
    ],
  });

  const created = buildImportedEvent(draft, SEED_EVENTS);
  assert.ok(created.id.length > 0);
  assert.equal(created.cues.length, 3);
  assert.equal(created.cues[0].status, 'ON AIR');
  assert.equal(created.cues[1].status, 'NEXT UP');
  assert.equal(created.cues[2].status, 'UPCOMING');
  assert.equal(created.baselineDurationMinutes, 40);

  const summary = computeEventSummary(created);
  assert.equal(summary.driftMinutes, 0);
  assert.equal(summary.projectedEndTime, '18:40');
  assert.equal(summary.isOverHardStop, false);
});

test('applyDraftToExistingEvent preserves existing ID and resets schedule baseline cleanly', () => {
  const existing = SEED_EVENTS[0];
  const draft = normalizeParsedSchedule({
    eventTitle: 'Replaced Show',
    venue: 'Hall B',
    startTime: '19:00',
    hardStopTime: '20:00',
    cues: [
      { title: 'Intro', durationMinutes: 35 },
      { title: 'Finale', durationMinutes: 40 },
    ],
  });

  const replaced = applyDraftToExistingEvent(existing, draft);
  assert.equal(replaced.id, existing.id);
  assert.equal(replaced.title, 'Replaced Show');
  assert.equal(replaced.venue, 'Hall B');
  assert.equal(replaced.cues[0].status, 'ON AIR');
  assert.equal(replaced.cues[1].status, 'NEXT UP');
  assert.equal(replaced.baselineDurationMinutes, 75);

  const computed = computeEventSchedule(replaced);
  const summary = computeEventSummary(replaced, computed);
  assert.equal(summary.driftMinutes, 0);
  assert.equal(summary.isOverHardStop, true);
  assert.equal(summary.overrunMinutes, 15);
  assert.equal(computed[1].isPastHardStop, true);
});

test('draftToPreviewEvent calculates accurate overrun warnings for preview UI', () => {
  const draft = normalizeParsedSchedule({
    eventTitle: 'Tight Schedule',
    startTime: '20:00',
    hardStopTime: '21:00',
    cues: [
      { title: 'Act 1', durationMinutes: 40 },
      { title: 'Act 2', durationMinutes: 35 },
    ],
  });

  const previewEvent = draftToPreviewEvent(draft);
  const summary = computeEventSummary(previewEvent);
  assert.equal(summary.projectedEndTime, '21:15');
  assert.equal(summary.isOverHardStop, true);
  assert.equal(summary.overrunMinutes, 15);
});
