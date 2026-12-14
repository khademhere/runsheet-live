import test from 'node:test';
import assert from 'node:assert/strict';
import { RunSheetEvent } from '../types/runsheet';
import {
  computeEventSchedule,
  computeEventSummary,
  formatMinutesToHHMM,
  formatTimeWithDayOffset,
  getDayOffset,
} from './schedule';
import {
  formatCountdown,
  formatSecondsToHHMMSS,
  getShowLifecycleState,
  startShowFirstCue,
} from './liveEngine';
import {
  countCompletedTourSteps,
  createInitialQuickTourProgress,
  isQuickTourComplete,
  markQuickTourStepDone,
} from './quickTour';
import { createDefaultState, parsePersistedStateWithStatus } from './storage';
import { buildCrewAlertMessage, buildRunSheetMarkdown } from './crewTools';

function makeLateNightEvent(): RunSheetEvent {
  return {
    id: 'late-night-fest',
    title: 'Midnight Acoustic Jam',
    venue: 'Campus Amphitheatre',
    startTime: '22:30',
    hardStopTime: '23:45',
    baselineDurationMinutes: 60,
    cues: [
      {
        id: 'ln-1',
        title: 'Opening Act',
        durationMinutes: 30,
        status: 'ON AIR',
        stageAvNote: 'Warm wash',
        mcCue: 'Welcome night owls',
        videographerNote: 'Wide shot',
      },
      {
        id: 'ln-2',
        title: 'Headliner Finale',
        durationMinutes: 150, // extreme +120m delay pushes past midnight to 01:30 (+1d)
        status: 'UPCOMING',
        stageAvNote: 'Full rig',
        mcCue: 'Finale intro',
        videographerNote: 'Crowd wave',
      },
    ],
  };
}

test('extreme delays and midnight crossovers format cleanly with +1d offset and accurate hard-stop overrun', () => {
  const ev = makeLateNightEvent();
  const computed = computeEventSchedule(ev);
  const summary = computeEventSummary(ev, computed);

  assert.equal(computed[0].startTime, '22:30');
  assert.equal(computed[0].endTime, '23:00');
  assert.equal(computed[0].endDayOffset, 0);

  assert.equal(computed[1].startTime, '23:00');
  assert.equal(computed[1].endTime, '01:30');
  assert.equal(computed[1].startDayOffset, 0);
  assert.equal(computed[1].endDayOffset, 1);
  assert.equal(computed[1].isPastHardStop, true);

  assert.equal(summary.projectedEndTime, '01:30');
  assert.equal(summary.projectedEndDayOffset, 1);
  assert.equal(formatTimeWithDayOffset(summary.projectedEndTime, summary.projectedEndDayOffset), '01:30 (+1d)');
  assert.equal(summary.isOverHardStop, true);
  assert.equal(summary.overrunMinutes, 105); // 01:30 vs 23:45 = +105m
  assert.equal(summary.driftMinutes, 120);

  const alert = buildCrewAlertMessage({
    event: ev,
    computedCues: computed,
    summary,
    drift: { driftMinutes: 120, label: '+120m Behind', severity: 'behind-critical' },
    onAirCue: computed[0],
    countdown: formatCountdown(30, 60),
    isPaused: false,
    showClockText: '22:31:00',
    demoMode: true,
    roleFilter: 'all',
    activeDisruption: null,
  });
  assert.ok(alert.includes('01:30 (+1d)'));
  assert.ok(!alert.includes('NaN'));

  const md = buildRunSheetMarkdown({
    event: ev,
    computedCues: computed,
    summary,
    drift: { driftMinutes: 120, label: '+120m Behind', severity: 'behind-critical' },
    roleFilter: 'all',
    activeDisruption: null,
  });
  assert.ok(md.includes('01:30 (+1d)'));
});

test('NaN, Infinity, and empty-event inputs never produce NaN or negative durations', () => {
  assert.equal(formatMinutesToHHMM(Number.NaN), '00:00');
  assert.equal(formatMinutesToHHMM(Number.POSITIVE_INFINITY), '00:00');
  assert.equal(getDayOffset(Number.NaN), 0);
  assert.equal(formatSecondsToHHMMSS(Number.NaN), '00:00:00');

  const safeCountdown = formatCountdown(Number.NaN, Number.NaN);
  assert.equal(safeCountdown.display, '01:00');
  assert.equal(safeCountdown.isOvertime, false);

  const emptyEvent: RunSheetEvent = {
    id: 'empty-ev',
    title: 'Blank Show',
    venue: 'Main Hall',
    startTime: '18:00',
    hardStopTime: '20:00',
    baselineDurationMinutes: 120,
    cues: [],
  };
  const computed = computeEventSchedule(emptyEvent);
  const summary = computeEventSummary(emptyEvent, computed);
  assert.equal(computed.length, 0);
  assert.equal(summary.totalDurationMinutes, 0);
  assert.equal(summary.driftMinutes, 0);
  assert.equal(summary.isOverHardStop, false);
  assert.equal(getShowLifecycleState(computed).state, 'empty');
});

test('show lifecycle accurately distinguishes ready, live, and complete states and starts Cue #1 cleanly', () => {
  const readyEvent: RunSheetEvent = {
    id: 'ready-ev',
    title: 'Club Orientation',
    venue: 'Hall B',
    startTime: '14:00',
    hardStopTime: '16:00',
    cues: [
      {
        id: 'r1',
        title: 'Check-In',
        durationMinutes: 10,
        status: 'UPCOMING',
        stageAvNote: '',
        mcCue: '',
        videographerNote: '',
      },
      {
        id: 'r2',
        title: 'Welcome Talk',
        durationMinutes: 15,
        status: 'UPCOMING',
        stageAvNote: '',
        mcCue: '',
        videographerNote: '',
      },
    ],
  };

  const readyComputed = computeEventSchedule(readyEvent);
  const readyLifecycle = getShowLifecycleState(readyComputed);
  assert.equal(readyLifecycle.state, 'ready');
  assert.equal(readyLifecycle.firstUpcomingCue?.id, 'r1');

  const { event: startedEvent, startedCueId } = startShowFirstCue(readyEvent);
  assert.equal(startedCueId, 'r1');
  assert.equal(startedEvent.cues[0].status, 'ON AIR');
  assert.equal(startedEvent.cues[1].status, 'NEXT UP');
  assert.equal(getShowLifecycleState(computeEventSchedule(startedEvent)).state, 'live');

  const completeEvent: RunSheetEvent = {
    ...readyEvent,
    cues: [
      { ...readyEvent.cues[0], status: 'DONE' },
      { ...readyEvent.cues[1], status: 'CUT' },
    ],
  };
  assert.equal(getShowLifecycleState(computeEventSchedule(completeEvent)).state, 'complete');
});

test('parsePersistedStateWithStatus detects corrupted storage vs clean first load and persists quickTour', () => {
  const freshLoad = parsePersistedStateWithStatus(null);
  assert.equal(freshLoad.recoveredFromCorruption, false);
  assert.equal(freshLoad.state.quickTourDismissed, false);

  const corruptedJson = parsePersistedStateWithStatus('{{{broken');
  assert.equal(corruptedJson.recoveredFromCorruption, true);
  assert.equal(corruptedJson.state.events.length, 3);

  const emptyEvents = parsePersistedStateWithStatus(JSON.stringify({ events: [] }));
  assert.equal(emptyEvents.recoveredFromCorruption, true);
  assert.equal(emptyEvents.state.events.length, 3);

  const saved = createDefaultState();
  saved.quickTourDismissed = true;
  saved.quickTourProgress = markQuickTourStepDone(saved.quickTourProgress, 'demo-mode');
  saved.quickTourProgress = markQuickTourStepDone(saved.quickTourProgress, 'crew-alert');

  const hydrated = parsePersistedStateWithStatus(JSON.stringify(saved));
  assert.equal(hydrated.recoveredFromCorruption, false);
  assert.equal(hydrated.state.quickTourDismissed, true);
  assert.equal(hydrated.state.quickTourProgress['demo-mode'], true);
  assert.equal(hydrated.state.quickTourProgress['crew-alert'], true);
  assert.equal(hydrated.state.quickTourProgress['role-view'], false);
});

test('quick tour progress counts steps and detects completion', () => {
  let progress = createInitialQuickTourProgress();
  assert.equal(countCompletedTourSteps(progress), 0);
  assert.equal(isQuickTourComplete(progress), false);

  progress = markQuickTourStepDone(progress, 'demo-mode');
  progress = markQuickTourStepDone(progress, 'cascade-delay');
  progress = markQuickTourStepDone(progress, 'disruption-reflow');
  progress = markQuickTourStepDone(progress, 'role-view');
  assert.equal(countCompletedTourSteps(progress), 4);
  assert.equal(isQuickTourComplete(progress), false);

  progress = markQuickTourStepDone(progress, 'crew-alert');
  assert.equal(countCompletedTourSteps(progress), 5);
  assert.equal(isQuickTourComplete(progress), true);
});
