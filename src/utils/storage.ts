import { SEED_EVENTS } from '../data/seedEvents';
import { CueItem, CueStatus, PersistedRunSheetState, RunSheetEvent } from '../types/runsheet';
import { getDefaultSelectedCueId } from './schedule';

export const STORAGE_KEY = 'runsheet_live_state_v1';
export const STORAGE_VERSION = 1;

const VALID_STATUSES = new Set<CueStatus>(['ON AIR', 'NEXT UP', 'UPCOMING', 'DONE', 'CUT']);
const TIME_PATTERN = /^\d{1,2}:\d{2}$/;

function isValidCue(value: unknown): value is CueItem {
  if (!value || typeof value !== 'object') return false;
  const cue = value as Record<string, unknown>;
  return (
    typeof cue.id === 'string' &&
    cue.id.trim().length > 0 &&
    typeof cue.title === 'string' &&
    cue.title.trim().length > 0 &&
    typeof cue.durationMinutes === 'number' &&
    Number.isFinite(cue.durationMinutes) &&
    cue.durationMinutes >= 0 &&
    typeof cue.status === 'string' &&
    VALID_STATUSES.has(cue.status as CueStatus) &&
    typeof cue.stageAvNote === 'string' &&
    typeof cue.mcCue === 'string' &&
    typeof cue.videographerNote === 'string'
  );
}

function isValidEvent(value: unknown): value is RunSheetEvent {
  if (!value || typeof value !== 'object') return false;
  const ev = value as Record<string, unknown>;
  return (
    typeof ev.id === 'string' &&
    ev.id.trim().length > 0 &&
    typeof ev.title === 'string' &&
    ev.title.trim().length > 0 &&
    typeof ev.venue === 'string' &&
    typeof ev.startTime === 'string' &&
    TIME_PATTERN.test(ev.startTime) &&
    typeof ev.hardStopTime === 'string' &&
    TIME_PATTERN.test(ev.hardStopTime) &&
    Array.isArray(ev.cues) &&
    ev.cues.length > 0 &&
    ev.cues.every(isValidCue)
  );
}

export function createDefaultState(): PersistedRunSheetState {
  const clonedEvents: RunSheetEvent[] = SEED_EVENTS.map((ev) => ({
    ...ev,
    cues: ev.cues.map((cue) => ({ ...cue })),
  }));

  const selectedCueIdByEvent: Record<string, string> = {};
  for (const ev of clonedEvents) {
    const defaultCue = getDefaultSelectedCueId(ev);
    if (defaultCue) {
      selectedCueIdByEvent[ev.id] = defaultCue;
    }
  }

  return {
    version: STORAGE_VERSION,
    activeEventId: clonedEvents[0].id,
    selectedCueIdByEvent,
    events: clonedEvents,
  };
}

/**
 * Validates and hydrates raw JSON from storage. Falls back safely to preloaded
 * campus events if missing, malformed, or schema-invalid.
 */
export function parsePersistedState(raw: string | null): PersistedRunSheetState {
  if (!raw) {
    return createDefaultState();
  }

  try {
    const parsed = JSON.parse(raw) as Partial<PersistedRunSheetState> | null;
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.events)) {
      return createDefaultState();
    }

    const validEvents = parsed.events.filter(isValidEvent);
    if (validEvents.length === 0) {
      return createDefaultState();
    }

    const activeEventId =
      typeof parsed.activeEventId === 'string' &&
      validEvents.some((ev) => ev.id === parsed.activeEventId)
        ? parsed.activeEventId
        : validEvents[0].id;

    const rawSelections =
      parsed.selectedCueIdByEvent && typeof parsed.selectedCueIdByEvent === 'object'
        ? parsed.selectedCueIdByEvent
        : {};

    const selectedCueIdByEvent: Record<string, string> = {};
    for (const ev of validEvents) {
      const candidate = rawSelections[ev.id];
      if (typeof candidate === 'string' && ev.cues.some((c) => c.id === candidate)) {
        selectedCueIdByEvent[ev.id] = candidate;
      } else {
        const fallback = getDefaultSelectedCueId(ev);
        if (fallback) selectedCueIdByEvent[ev.id] = fallback;
      }
    }

    return {
      version: STORAGE_VERSION,
      activeEventId,
      selectedCueIdByEvent,
      events: validEvents,
    };
  } catch {
    return createDefaultState();
  }
}

export function loadRunSheetState(): PersistedRunSheetState {
  if (typeof window === 'undefined' || !window.localStorage) {
    return createDefaultState();
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const state = parsePersistedState(raw);
    if (!raw) {
      // Seed localStorage immediately on first visit so state is persisted right away
      saveRunSheetState(state);
    }
    return state;
  } catch {
    return createDefaultState();
  }
}

export function saveRunSheetState(state: PersistedRunSheetState): void {
  if (typeof window === 'undefined' || !window.localStorage) {
    return;
  }
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota or private browsing storage restrictions gracefully
  }
}
