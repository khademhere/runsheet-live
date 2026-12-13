import { CueItem, CueStatus, RunSheetEvent } from '../types/runsheet';
import { formatMinutesToHHMM, parseTimeToMinutes } from './schedule';

export interface ParsedCueDraft {
  id: string;
  title: string;
  durationMinutes: number;
  stageAvNote: string;
  mcCue: string;
  videographerNote: string;
}

export interface ParsedScheduleDraft {
  eventTitle: string;
  venue: string;
  startTime: string; // HH:MM 24h
  hardStopTime: string; // HH:MM 24h
  cues: ParsedCueDraft[];
}

export interface RawParsedCueInput {
  title?: unknown;
  durationMinutes?: unknown;
  stageAvNote?: unknown;
  mcCue?: unknown;
  videographerNote?: unknown;
}

export interface RawParsedScheduleInput {
  eventTitle?: unknown;
  venue?: unknown;
  startTime?: unknown;
  hardStopTime?: unknown;
  cues?: unknown;
}

export const SAMPLE_MESSY_SCHEDULE = `Guys FINAL?? update for Spring Cultural Night 2026 @ Central Auditorium (pls don't lose this msg!!):

- Doors open + registration check-in around 6:00pm, play chill acoustic playlist on lobby speakers, photo team grab arrivals
- Opening dance + club welcome around 6:15pm (~10 mins) - need 2 cordless mics ready for MCs (Rafiq & Samira)!!
- Chief guest welcome & speech (Dr. Mahmudul Hasan) ~15 mins — chief guest crest ready?? Volunteer bring tray from stage right!
- Folk fusion group performance (no time written maybe 12-15m), stage clear + warm amber wash, wide shot + closeups of dhol player
- Drama club short skit (~20 mins) — need 3 lapel mics or 2 handhelds + dimmed house lights, photo team capture crowd reaction
- Quick tea break / stage reset for band (~10 mins) -> sound guy test laptop backing track & guitar amp BEFORE band walks on
- Campus Indie Band live set 7:45ish (35 mins) — full concert lighting, handheld camera on stage edge + crowd singalong clips
- Club awards & certificate distribution + crest handover (~20 mins) — keep background music low, call winners fast so we don't lag
- Group photo + closing thanks by Club President

URGENT: VC office said auditorium closes sharp 9:30pm! Security cuts AC and lights at 9:30 no excuses!!`;

const TIME_PATTERN = /^(\d{1,2}):(\d{2})$/;

export function sanitizeHHMM(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  const match = TIME_PATTERN.exec(trimmed);
  if (!match) return null;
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
    return null;
  }
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

/**
 * Computes a sensible default venue hard-stop time slightly after projected end
 * (adds a 15-minute buffer rounded up to the nearest 5-minute mark).
 */
export function computeDefaultHardStop(startTime: string, totalDurationMinutes: number): string {
  const startMinutes = parseTimeToMinutes(startTime);
  const rawTarget = startMinutes + Math.max(15, totalDurationMinutes) + 15;
  const roundedTarget = Math.ceil(rawTarget / 5) * 5;
  return formatMinutesToHHMM(roundedTarget);
}

function generateDraftCueId(index: number): string {
  const randomSuffix = Math.random().toString(36).slice(2, 6);
  return `import-cue-${Date.now()}-${index + 1}-${randomSuffix}`;
}

function generateEventId(existingEvents: RunSheetEvent[], title: string): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  const base = slug || 'imported-event';
  const existingIds = new Set(existingEvents.map((ev) => ev.id));
  let candidate = `${base}-${Date.now().toString(36)}`;
  let counter = 2;
  while (existingIds.has(candidate)) {
    candidate = `${base}-${Date.now().toString(36)}-${counter}`;
    counter += 1;
  }
  return candidate;
}

function sanitizeNote(value: unknown, fallback: string): string {
  if (typeof value === 'string' && value.trim().length > 0) {
    return value.trim();
  }
  return fallback;
}

/**
 * Normalizes raw parsed JSON from the Gemini Smart Import endpoint into a safe,
 * clean ParsedScheduleDraft with guaranteed valid HH:MM times and positive integer durations.
 */
export function normalizeParsedSchedule(raw: RawParsedScheduleInput): ParsedScheduleDraft {
  const eventTitle =
    typeof raw.eventTitle === 'string' && raw.eventTitle.trim().length > 0
      ? raw.eventTitle.trim()
      : 'Imported Campus Event';

  const venue =
    typeof raw.venue === 'string' && raw.venue.trim().length > 0
      ? raw.venue.trim()
      : 'Main Campus Auditorium';

  const startTime = sanitizeHHMM(raw.startTime) ?? '18:00';

  const rawCues = Array.isArray(raw.cues) ? raw.cues : [];
  const cues: ParsedCueDraft[] = [];

  for (let i = 0; i < rawCues.length; i += 1) {
    const item = rawCues[i] as RawParsedCueInput | null | undefined;
    if (!item || typeof item !== 'object') continue;
    const title = typeof item.title === 'string' ? item.title.trim() : '';
    if (!title) continue;

    const parsedDuration = Number(item.durationMinutes);
    const durationMinutes =
      Number.isFinite(parsedDuration) && parsedDuration >= 1
        ? Math.min(360, Math.max(1, Math.round(parsedDuration)))
        : 10;

    cues.push({
      id: generateDraftCueId(cues.length),
      title,
      durationMinutes,
      stageAvNote: sanitizeNote(item.stageAvNote, 'Standard stage lighting and house mic ready.'),
      mcCue: sanitizeNote(item.mcCue, `Introduce "${title}" cleanly and hand over the stage.`),
      videographerNote: sanitizeNote(
        item.videographerNote,
        'Capture wide stage framing plus clear presenter/audience reaction cutaways.'
      ),
    });
  }

  const totalDurationMinutes = cues.reduce((sum, cue) => sum + cue.durationMinutes, 0);
  const hardStopTime =
    sanitizeHHMM(raw.hardStopTime) ?? computeDefaultHardStop(startTime, totalDurationMinutes);

  return {
    eventTitle,
    venue,
    startTime,
    hardStopTime,
    cues,
  };
}

function assignInitialStatuses(cues: ParsedCueDraft[]): CueItem[] {
  return cues.map((cue, idx) => {
    let status: CueStatus = 'UPCOMING';
    if (idx === 0) status = 'ON AIR';
    else if (idx === 1) status = 'NEXT UP';

    return {
      id: cue.id,
      title: cue.title.trim() || `Segment ${idx + 1}`,
      durationMinutes: Math.max(1, Math.round(cue.durationMinutes)),
      status,
      stageAvNote: cue.stageAvNote.trim(),
      mcCue: cue.mcCue.trim(),
      videographerNote: cue.videographerNote.trim(),
    };
  });
}

/**
 * Converts a ParsedScheduleDraft into a temporary RunSheetEvent so the Preview UI
 * can run the exact same auto-cascade schedule math as the live timeline.
 */
export function draftToPreviewEvent(draft: ParsedScheduleDraft): RunSheetEvent {
  const cues = assignInitialStatuses(draft.cues);
  const totalDuration = cues.reduce((sum, cue) => sum + cue.durationMinutes, 0);
  return {
    id: 'smart-import-preview',
    title: draft.eventTitle.trim() || 'Imported Campus Event',
    venue: draft.venue.trim() || 'Main Campus Auditorium',
    startTime: sanitizeHHMM(draft.startTime) ?? '18:00',
    hardStopTime:
      sanitizeHHMM(draft.hardStopTime) ?? computeDefaultHardStop(draft.startTime, totalDuration),
    baselineDurationMinutes: totalDuration,
    cues,
  };
}

/**
 * Creates a brand-new RunSheetEvent from an edited Smart Import draft.
 * Cue 1 starts ON AIR, Cue 2 is NEXT UP, and baselineDurationMinutes matches total duration
 * so Schedule Drift starts cleanly at "On Time".
 */
export function buildImportedEvent(
  draft: ParsedScheduleDraft,
  existingEvents: RunSheetEvent[],
  explicitId?: string
): RunSheetEvent {
  const title = draft.eventTitle.trim() || 'Imported Campus Event';
  const venue = draft.venue.trim() || 'Main Campus Auditorium';
  const startTime = sanitizeHHMM(draft.startTime) ?? '18:00';
  const cues = assignInitialStatuses(draft.cues);
  const totalDuration = cues.reduce((sum, cue) => sum + cue.durationMinutes, 0);
  const hardStopTime =
    sanitizeHHMM(draft.hardStopTime) ?? computeDefaultHardStop(startTime, totalDuration);

  return {
    id: explicitId ?? generateEventId(existingEvents, title),
    title,
    venue,
    startTime,
    hardStopTime,
    baselineDurationMinutes: totalDuration,
    cues,
  };
}

/**
 * Replaces an existing event's title, venue, times, cues, and baseline with a Smart Import draft
 * while preserving the event's ID.
 */
export function applyDraftToExistingEvent(
  existingEvent: RunSheetEvent,
  draft: ParsedScheduleDraft
): RunSheetEvent {
  const title = draft.eventTitle.trim() || existingEvent.title;
  const venue = draft.venue.trim() || existingEvent.venue;
  const startTime = sanitizeHHMM(draft.startTime) ?? existingEvent.startTime;
  const cues = assignInitialStatuses(draft.cues);
  const totalDuration = cues.reduce((sum, cue) => sum + cue.durationMinutes, 0);
  const hardStopTime =
    sanitizeHHMM(draft.hardStopTime) ?? computeDefaultHardStop(startTime, totalDuration);

  return {
    ...existingEvent,
    title,
    venue,
    startTime,
    hardStopTime,
    baselineDurationMinutes: totalDuration,
    cues,
  };
}
