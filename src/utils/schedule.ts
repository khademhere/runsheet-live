import { ComputedCue, EventTimingSummary, RunSheetEvent } from '../types/runsheet';

const MINUTES_PER_DAY = 24 * 60;

/**
 * Parses an "HH:MM" 24-hour string into total minutes from midnight.
 * Falls back to 0 if malformed.
 */
export function parseTimeToMinutes(timeStr: string): number {
  if (typeof timeStr !== 'string') return 0;
  const match = /^(\d{1,2}):(\d{2})$/.exec(timeStr.trim());
  if (!match) return 0;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (
    Number.isNaN(hours) ||
    Number.isNaN(minutes) ||
    hours < 0 ||
    hours > 23 ||
    minutes < 0 ||
    minutes > 59
  ) {
    return 0;
  }
  return hours * 60 + minutes;
}

/**
 * Computes how many midnights a minute offset crosses (0 = same day, 1 = +1d, etc.).
 */
export function getDayOffset(totalMinutes: number): number {
  if (!Number.isFinite(totalMinutes)) return 0;
  return Math.max(0, Math.floor(Math.round(totalMinutes) / MINUTES_PER_DAY));
}

/**
 * Formats minutes since midnight into zero-padded 24-hour "HH:MM".
 * Safely wraps around midnight and guards against NaN/Infinity.
 */
export function formatMinutesToHHMM(totalMinutes: number): string {
  const safeMinutes = Number.isFinite(totalMinutes) ? Math.round(totalMinutes) : 0;
  const normalized = ((safeMinutes % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  const hours = Math.floor(normalized / 60);
  const minutes = normalized % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

/**
 * Formats an HH:MM string with a subtle day-rollover indicator ("00:15 (+1d)") when past midnight.
 */
export function formatTimeWithDayOffset(timeHHMM: string, dayOffset: number): string {
  return dayOffset > 0 ? `${timeHHMM} (+${dayOffset}d)` : timeHHMM;
}

/**
 * Formats an event's static broadcast clock readout ("HH:MM:00").
 */
export function formatShowClock(timeStr: string): string {
  const normalized = formatMinutesToHHMM(parseTimeToMinutes(timeStr));
  return `${normalized}:00`;
}

/**
 * Computes the effective hard-stop minute offset relative to event start,
 * supporting late-night events whose hard stop crosses midnight.
 */
export function getEffectiveHardStopMinutes(startTime: string, hardStopTime: string): number {
  const startMinutes = parseTimeToMinutes(startTime);
  const rawHardStop = parseTimeToMinutes(hardStopTime);
  return rawHardStop < startMinutes ? rawHardStop + MINUTES_PER_DAY : rawHardStop;
}

/**
 * Computes the total duration of all non-CUT cues in an event.
 */
export function computeActiveDurationMinutes(event: RunSheetEvent): number {
  return event.cues.reduce((total, cue) => {
    if (cue.status === 'CUT') return total;
    const safeDuration = Number.isFinite(cue.durationMinutes)
      ? Math.max(0, Math.round(cue.durationMinutes))
      : 0;
    return total + safeDuration;
  }, 0);
}

/**
 * Auto-calculates sequential start/end times for every cue in an event.
 * - DONE cues keep their completed durations/slots.
 * - CUT cues contribute 0 minutes so downstream segments pull earlier.
 * - Flags any non-CUT cue whose projected end time crosses past the venue hard-stop.
 * - Tracks midnight crossovers cleanly via startDayOffset / endDayOffset.
 */
export function computeEventSchedule(event: RunSheetEvent): ComputedCue[] {
  let cursor = parseTimeToMinutes(event.startTime);
  const hardStopMinutes = getEffectiveHardStopMinutes(event.startTime, event.hardStopTime);

  return event.cues.map((cue, idx) => {
    const duration = Number.isFinite(cue.durationMinutes)
      ? Math.max(0, Math.round(cue.durationMinutes))
      : 0;
    const startMinutes = cursor;
    const endMinutes = cue.status === 'CUT' ? cursor : cursor + duration;

    if (cue.status !== 'CUT') {
      cursor = endMinutes;
    }

    const isPastHardStop = cue.status !== 'CUT' && endMinutes > hardStopMinutes;

    return {
      ...cue,
      durationMinutes: duration,
      index: idx + 1,
      startTime: formatMinutesToHHMM(startMinutes),
      endTime: formatMinutesToHHMM(endMinutes),
      startMinutes,
      endMinutes,
      startDayOffset: getDayOffset(startMinutes),
      endDayOffset: getDayOffset(endMinutes),
      isPastHardStop,
    };
  });
}

/**
 * Summarizes an event's calculated timing window, segment counts, drift vs baseline,
 * and buffer/overrun relative to the venue hard-stop cutoff.
 */
export function computeEventSummary(
  event: RunSheetEvent,
  computedCues?: ComputedCue[]
): EventTimingSummary {
  const cues = computedCues ?? computeEventSchedule(event);
  const startMinutes = parseTimeToMinutes(event.startTime);
  const rawHardStop = parseTimeToMinutes(event.hardStopTime);
  const hardStopMinutes = getEffectiveHardStopMinutes(event.startTime, event.hardStopTime);

  let activeSegments = 0;
  let cutSegments = 0;
  let completedSegments = 0;
  let totalDurationMinutes = 0;

  for (const cue of cues) {
    if (cue.status === 'CUT') {
      cutSegments += 1;
    } else {
      activeSegments += 1;
      totalDurationMinutes += cue.durationMinutes;
      if (cue.status === 'DONE') {
        completedSegments += 1;
      }
    }
  }

  const baselineDurationMinutes =
    typeof event.baselineDurationMinutes === 'number' &&
    Number.isFinite(event.baselineDurationMinutes)
      ? Math.max(0, Math.round(event.baselineDurationMinutes))
      : totalDurationMinutes;

  const projectedEndMinutes = startMinutes + totalDurationMinutes;
  const bufferMinutes = hardStopMinutes - projectedEndMinutes;
  const overrunMinutes = bufferMinutes < 0 ? Math.abs(bufferMinutes) : 0;
  const driftMinutes = cues.length === 0 ? 0 : totalDurationMinutes - baselineDurationMinutes;

  return {
    startTime: formatMinutesToHHMM(startMinutes),
    projectedEndTime: formatMinutesToHHMM(projectedEndMinutes),
    projectedEndDayOffset: getDayOffset(projectedEndMinutes),
    hardStopTime: formatMinutesToHHMM(rawHardStop),
    totalSegments: cues.length,
    activeSegments,
    cutSegments,
    completedSegments,
    totalDurationMinutes,
    baselineDurationMinutes,
    driftMinutes,
    bufferMinutes,
    overrunMinutes,
    isOverHardStop: cues.length > 0 && bufferMinutes < 0,
  };
}

/**
 * Picks the best default cue to highlight for an event:
 * prefers the ON AIR cue, then NEXT UP, then first non-CUT cue, then first cue.
 */
export function getDefaultSelectedCueId(event: RunSheetEvent): string | null {
  const onAir = event.cues.find((c) => c.status === 'ON AIR');
  if (onAir) return onAir.id;
  const nextUp = event.cues.find((c) => c.status === 'NEXT UP');
  if (nextUp) return nextUp.id;
  const firstActive = event.cues.find((c) => c.status !== 'CUT');
  if (firstActive) return firstActive.id;
  return event.cues[0]?.id ?? null;
}
