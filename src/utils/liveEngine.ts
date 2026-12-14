import {
  ComputedCue,
  CountdownDisplay,
  CueItem,
  EventLiveRuntime,
  EventTimingSummary,
  RunSheetEvent,
  ScheduleDriftInfo,
} from '../types/runsheet';
import { computeActiveDurationMinutes, parseTimeToMinutes } from './schedule';

const SECONDS_PER_DAY = 24 * 60 * 60;
/** Default simulated offset into the active ON AIR cue so demo mode feels immediately live */
export const DEFAULT_DEMO_ELAPSED_SECONDS = 120; // 2 minutes into the active segment

/**
 * Keeps NEXT UP strictly synchronized to the first non-CUT, non-DONE cue
 * immediately following the currently ON AIR cue.
 */
export function syncNextUpStatuses(cues: CueItem[]): CueItem[] {
  const onAirIndex = cues.findIndex((c) => c.status === 'ON AIR');

  let assignedNextUp = false;
  return cues.map((cue, idx) => {
    if (cue.status === 'CUT' || cue.status === 'DONE' || cue.status === 'ON AIR') {
      return cue;
    }

    if (onAirIndex !== -1 && idx > onAirIndex && !assignedNextUp) {
      assignedNextUp = true;
      return { ...cue, status: 'NEXT UP' };
    }

    return cue.status === 'NEXT UP' ? { ...cue, status: 'UPCOMING' } : cue;
  });
}

/**
 * Adjusts the currently ON AIR cue's duration by deltaMinutes (+5 or -5),
 * clamped at a minimum of 1 minute.
 */
export function adjustActiveCueDuration(
  event: RunSheetEvent,
  deltaMinutes: number
): RunSheetEvent {
  const onAirIndex = event.cues.findIndex((c) => c.status === 'ON AIR');
  if (onAirIndex === -1) return event;

  const updatedCues = event.cues.map((cue, idx) => {
    if (idx !== onAirIndex) return cue;
    const nextDuration = Math.max(1, Math.round(cue.durationMinutes + deltaMinutes));
    return { ...cue, durationMinutes: nextDuration };
  });

  return {
    ...event,
    cues: syncNextUpStatuses(updatedCues),
  };
}

/**
 * Finishes the currently ON AIR segment immediately:
 * - Commits the actual elapsed duration (rounded to nearest minute, min 1m) to the DONE cue
 *   so finishing early pulls all downstream cues earlier and finishing late pushes them later.
 * - Promotes the next non-CUT upcoming cue to ON AIR.
 * - Automatically updates NEXT UP to the following non-CUT cue.
 */
export function finishActiveCue(
  event: RunSheetEvent,
  elapsedSeconds: number
): { event: RunSheetEvent; nextActiveCueId: string | null } {
  const onAirIndex = event.cues.findIndex((c) => c.status === 'ON AIR');
  if (onAirIndex === -1) {
    return { event, nextActiveCueId: null };
  }

  const completedMinutes = Math.max(1, Math.round(Math.max(0, elapsedSeconds) / 60));

  let nextActiveCueId: string | null = null;
  let promotedOnAir = false;

  const updatedCues: CueItem[] = event.cues.map((cue, idx) => {
    if (idx === onAirIndex) {
      return {
        ...cue,
        durationMinutes: completedMinutes,
        status: 'DONE',
      };
    }

    if (idx > onAirIndex && !promotedOnAir && cue.status !== 'CUT' && cue.status !== 'DONE') {
      promotedOnAir = true;
      nextActiveCueId = cue.id;
      return {
        ...cue,
        status: 'ON AIR',
      };
    }

    return cue;
  });

  return {
    event: {
      ...event,
      cues: syncNextUpStatuses(updatedCues),
    },
    nextActiveCueId,
  };
}

/**
 * Resets an event back to its seed baseline so an operator can replay a demo show cleanly.
 */
export function resetEventFromSeed(
  event: RunSheetEvent,
  seedEvent: RunSheetEvent | undefined
): RunSheetEvent {
  if (!seedEvent) {
    const resetCues = event.cues.map((cue, idx) => {
      if (cue.status === 'CUT') return cue;
      return { ...cue, status: idx === 0 ? ('ON AIR' as const) : ('UPCOMING' as const) };
    });
    return {
      ...event,
      cues: syncNextUpStatuses(resetCues),
    };
  }

  return {
    ...seedEvent,
    baselineDurationMinutes: computeActiveDurationMinutes(seedEvent),
    cues: syncNextUpStatuses(seedEvent.cues.map((cue) => ({ ...cue }))),
  };
}

export type ShowLifecycleState = 'empty' | 'ready' | 'live' | 'complete';

export interface ShowLifecycleInfo {
  state: ShowLifecycleState;
  firstUpcomingCue: ComputedCue | null;
}

/**
 * Classifies the active event's broadcast lifecycle so the stage deck never shows
 * misleading banners when all cues are Upcoming ("ready") vs all finished ("complete").
 */
export function getShowLifecycleState(computedCues: ComputedCue[]): ShowLifecycleInfo {
  if (computedCues.length === 0) {
    return { state: 'empty', firstUpcomingCue: null };
  }

  if (computedCues.some((cue) => cue.status === 'ON AIR')) {
    return { state: 'live', firstUpcomingCue: null };
  }

  const firstUpcomingCue =
    computedCues.find((cue) => cue.status === 'UPCOMING' || cue.status === 'NEXT UP') ?? null;

  if (firstUpcomingCue) {
    return { state: 'ready', firstUpcomingCue };
  }

  return { state: 'complete', firstUpcomingCue: null };
}

/**
 * Promotes the first non-CUT, non-DONE upcoming cue to ON AIR so an organizer can launch
 * a ready show with a single tap.
 */
export function startShowFirstCue(event: RunSheetEvent): {
  event: RunSheetEvent;
  startedCueId: string | null;
} {
  const targetIndex = event.cues.findIndex(
    (cue) => cue.status === 'UPCOMING' || cue.status === 'NEXT UP'
  );
  if (targetIndex === -1) {
    return { event, startedCueId: null };
  }

  const startedCueId = event.cues[targetIndex].id;
  const updatedCues: CueItem[] = event.cues.map((cue, idx) =>
    idx === targetIndex ? { ...cue, status: 'ON AIR' } : cue
  );

  return {
    event: {
      ...event,
      cues: syncNextUpStatuses(updatedCues),
    },
    startedCueId,
  };
}

/**
 * Formats the live countdown (MM:SS) or OVERTIME counter (+MM:SS) for the active cue.
 */
export function formatCountdown(
  durationMinutes: number,
  elapsedSeconds: number
): CountdownDisplay {
  const safeDuration = Number.isFinite(durationMinutes) ? Math.max(1, Math.round(durationMinutes)) : 1;
  const totalSeconds = safeDuration * 60;
  const safeElapsed = Number.isFinite(elapsedSeconds) ? Math.max(0, Math.floor(elapsedSeconds)) : 0;
  const remainingSeconds = totalSeconds - safeElapsed;

  if (remainingSeconds >= 0) {
    const mins = Math.floor(remainingSeconds / 60);
    const secs = remainingSeconds % 60;
    return {
      display: `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`,
      isOvertime: false,
      remainingSeconds,
      overtimeSeconds: 0,
    };
  }

  const overtimeSeconds = Math.abs(remainingSeconds);
  const mins = Math.floor(overtimeSeconds / 60);
  const secs = overtimeSeconds % 60;
  return {
    display: `+${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`,
    isOvertime: true,
    remainingSeconds,
    overtimeSeconds,
  };
}

/**
 * Formats HH:MM:SS from total seconds since midnight (with safe 24h wrap).
 */
export function formatSecondsToHHMMSS(totalSeconds: number): string {
  const safeSeconds = Number.isFinite(totalSeconds) ? Math.floor(totalSeconds) : 0;
  const normalized = ((safeSeconds % SECONDS_PER_DAY) + SECONDS_PER_DAY) % SECONDS_PER_DAY;
  const hours = Math.floor(normalized / 3600);
  const minutes = Math.floor((normalized % 3600) / 60);
  const seconds = normalized % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

/**
 * Computes the simulated show clock (HH:MM:SS) anchored directly inside the active ON AIR segment.
 * If all segments are DONE, anchors to the projected end time.
 */
export function formatSimulatedClock(
  event: RunSheetEvent,
  computedCues: ComputedCue[],
  elapsedSeconds: number
): string {
  const onAirCue = computedCues.find((c) => c.status === 'ON AIR');
  if (onAirCue) {
    return formatSecondsToHHMMSS(onAirCue.startMinutes * 60 + Math.max(0, elapsedSeconds));
  }

  const lastActiveCue = [...computedCues].reverse().find((c) => c.status !== 'CUT');
  if (lastActiveCue) {
    return formatSecondsToHHMMSS(lastActiveCue.endMinutes * 60);
  }

  return formatSecondsToHHMMSS(parseTimeToMinutes(event.startTime) * 60);
}

/**
 * Formats real local wall-clock time as HH:MM:SS.
 */
export function formatRealClock(date: Date): string {
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const seconds = String(date.getSeconds()).padStart(2, '0');
  return `${hours}:${minutes}:${seconds}`;
}

/**
 * Computes the color-coded Schedule Drift badge readout from EventTimingSummary.
 */
export function computeScheduleDrift(summary: EventTimingSummary): ScheduleDriftInfo {
  const drift = summary.driftMinutes;

  if (drift === 0) {
    return {
      driftMinutes: 0,
      label: 'On Time',
      severity: 'on-time',
    };
  }

  if (drift < 0) {
    return {
      driftMinutes: drift,
      label: `${drift}m Ahead`,
      severity: 'ahead',
    };
  }

  const isCritical = drift >= 15 || summary.isOverHardStop;
  return {
    driftMinutes: drift,
    label: `+${drift}m Behind`,
    severity: isCritical ? 'behind-critical' : 'behind-warn',
  };
}

/**
 * Builds the default initial live runtime for an event (anchored 2 minutes into the active segment).
 */
export function createInitialEventRuntime(nowMs: number = Date.now()): EventLiveRuntime {
  return {
    activeCueElapsedSeconds: DEFAULT_DEMO_ELAPSED_SECONDS,
    isPaused: false,
    lastTickAtMs: nowMs,
  };
}

/**
 * Computes reconciled elapsed seconds when hydrating from localStorage after a refresh,
 * advancing cleanly if the timer was running (capped to prevent absurd multi-day jumps).
 */
export function reconcileRuntimeOnHydrate(
  runtime: EventLiveRuntime,
  nowMs: number = Date.now()
): EventLiveRuntime {
  if (runtime.isPaused) {
    return { ...runtime, lastTickAtMs: nowMs };
  }
  const deltaSeconds = Math.max(0, Math.floor((nowMs - runtime.lastTickAtMs) / 1000));
  // Cap offline catch-up at 120 seconds so reopening the tab hours later doesn't put demo shows into +400m overtime
  const boundedDelta = Math.min(deltaSeconds, 120);
  return {
    ...runtime,
    activeCueElapsedSeconds: Math.max(0, Math.floor(runtime.activeCueElapsedSeconds) + boundedDelta),
    lastTickAtMs: nowMs,
  };
}
