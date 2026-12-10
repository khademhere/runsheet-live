import { ComputedCue, EventTimingSummary, RunSheetEvent } from '../types/runsheet';

const MINUTES_PER_DAY = 24 * 60;

/**
 * Parses an "HH:MM" 24-hour string into total minutes from midnight.
 * Falls back to 0 if malformed.
 */
export function parseTimeToMinutes(timeStr: string): number {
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
 * Formats minutes since midnight into zero-padded 24-hour "HH:MM".
 * Safely wraps around midnight.
 */
export function formatMinutesToHHMM(totalMinutes: number): string {
  const normalized = ((Math.round(totalMinutes) % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  const hours = Math.floor(normalized / 60);
  const minutes = normalized % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

/**
 * Formats an event's static broadcast clock readout ("HH:MM:00") for the top bar.
 */
export function formatShowClock(timeStr: string): string {
  const normalized = formatMinutesToHHMM(parseTimeToMinutes(timeStr));
  return `${normalized}:00`;
}

/**
 * Auto-calculates sequential start/end times for every cue in an event.
 * Cues marked as CUT do not advance the live show clock, so downstream cues
 * shift up cleanly while the CUT cue retains its insertion timestamp.
 */
export function computeEventSchedule(event: RunSheetEvent): ComputedCue[] {
  let cursor = parseTimeToMinutes(event.startTime);

  return event.cues.map((cue, idx) => {
    const duration = Math.max(0, Math.round(cue.durationMinutes));
    const startMinutes = cursor;
    const endMinutes = cue.status === 'CUT' ? cursor : cursor + duration;

    if (cue.status !== 'CUT') {
      cursor = endMinutes;
    }

    return {
      ...cue,
      durationMinutes: duration,
      index: idx + 1,
      startTime: formatMinutesToHHMM(startMinutes),
      endTime: formatMinutesToHHMM(endMinutes),
      startMinutes,
      endMinutes,
    };
  });
}

/**
 * Summarizes an event's calculated timing window, segment counts, and buffer
 * relative to the venue hard-stop cutoff.
 */
export function computeEventSummary(
  event: RunSheetEvent,
  computedCues?: ComputedCue[]
): EventTimingSummary {
  const cues = computedCues ?? computeEventSchedule(event);
  const startMinutes = parseTimeToMinutes(event.startTime);
  const rawHardStop = parseTimeToMinutes(event.hardStopTime);
  // Support late-night events crossing midnight if hard stop < start time
  const hardStopMinutes = rawHardStop < startMinutes ? rawHardStop + MINUTES_PER_DAY : rawHardStop;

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

  const projectedEndMinutes = startMinutes + totalDurationMinutes;
  const bufferMinutes = hardStopMinutes - projectedEndMinutes;

  return {
    startTime: formatMinutesToHHMM(startMinutes),
    projectedEndTime: formatMinutesToHHMM(projectedEndMinutes),
    hardStopTime: formatMinutesToHHMM(rawHardStop),
    totalSegments: cues.length,
    activeSegments,
    cutSegments,
    completedSegments,
    totalDurationMinutes,
    bufferMinutes,
    isOverHardStop: bufferMinutes < 0,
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
