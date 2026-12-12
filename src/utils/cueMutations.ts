import { CueItem, CueStatus, RunSheetEvent } from '../types/runsheet';
import { syncNextUpStatuses } from './liveEngine';
import { computeActiveDurationMinutes } from './schedule';

export type EditableCueStatus = 'UPCOMING' | 'ON AIR' | 'DONE' | 'CUT';

function generateId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function createNewCue(id?: string): CueItem {
  return {
    id: id ?? generateId('cue'),
    title: 'New Segment',
    durationMinutes: 10,
    status: 'UPCOMING',
    stageAvNote: '',
    mcCue: '',
    videographerNote: '',
  };
}

export function addCueToEvent(event: RunSheetEvent, newCue: CueItem): RunSheetEvent {
  return {
    ...event,
    cues: syncNextUpStatuses([...event.cues, newCue]),
  };
}

export function updateCueFields(
  event: RunSheetEvent,
  cueId: string,
  patch: Partial<
    Pick<CueItem, 'title' | 'durationMinutes' | 'stageAvNote' | 'mcCue' | 'videographerNote'>
  >
): RunSheetEvent {
  const updatedCues = event.cues.map((cue) => {
    if (cue.id !== cueId) return cue;
    const nextDuration =
      typeof patch.durationMinutes === 'number' && Number.isFinite(patch.durationMinutes)
        ? Math.max(1, Math.round(patch.durationMinutes))
        : cue.durationMinutes;

    return {
      ...cue,
      ...patch,
      durationMinutes: nextDuration,
    };
  });

  return {
    ...event,
    cues: updatedCues,
  };
}

/**
 * Sets a cue's status while enforcing the strict single-ON-AIR rule:
 * - If setting a cue to ON AIR, any previously ON AIR cue earlier in the timeline becomes DONE,
 *   and any previously ON AIR cue later in the timeline becomes UPCOMING.
 * - Always re-syncs NEXT UP to the first non-CUT upcoming cue immediately after ON AIR.
 */
export function setCueStatus(
  event: RunSheetEvent,
  cueId: string,
  nextStatus: EditableCueStatus
): { event: RunSheetEvent; resetActiveTimer: boolean } {
  const targetIndex = event.cues.findIndex((c) => c.id === cueId);
  if (targetIndex === -1) {
    return { event, resetActiveTimer: false };
  }

  const currentStatus = event.cues[targetIndex].status;

  if (nextStatus === 'ON AIR') {
    const alreadyOnAir = currentStatus === 'ON AIR';
    const updatedCues: CueItem[] = event.cues.map((cue, idx) => {
      if (idx === targetIndex) {
        return { ...cue, status: 'ON AIR' as CueStatus };
      }
      if (cue.status === 'ON AIR') {
        return {
          ...cue,
          status: idx < targetIndex ? ('DONE' as CueStatus) : ('UPCOMING' as CueStatus),
        };
      }
      return cue;
    });

    return {
      event: {
        ...event,
        cues: syncNextUpStatuses(updatedCues),
      },
      resetActiveTimer: !alreadyOnAir,
    };
  }

  const wasOnAir = currentStatus === 'ON AIR';
  const updatedCues: CueItem[] = event.cues.map((cue, idx) =>
    idx === targetIndex ? { ...cue, status: nextStatus } : cue
  );

  return {
    event: {
      ...event,
      cues: syncNextUpStatuses(updatedCues),
    },
    resetActiveTimer: wasOnAir,
  };
}

export function duplicateCueInEvent(
  event: RunSheetEvent,
  cueId: string,
  copyId?: string
): { event: RunSheetEvent; duplicatedCueId: string | null } {
  const index = event.cues.findIndex((c) => c.id === cueId);
  if (index === -1) {
    return { event, duplicatedCueId: null };
  }

  const source = event.cues[index];
  const baseTitle = source.title.trim() || 'Untitled Segment';
  const duplicated: CueItem = {
    ...source,
    id: copyId ?? generateId('cue'),
    title: `${baseTitle} (Copy)`,
    status: 'UPCOMING',
  };

  const nextCues = [...event.cues];
  nextCues.splice(index + 1, 0, duplicated);

  return {
    event: {
      ...event,
      cues: syncNextUpStatuses(nextCues),
    },
    duplicatedCueId: duplicated.id,
  };
}

export function deleteCueFromEvent(
  event: RunSheetEvent,
  cueId: string
): {
  event: RunSheetEvent;
  deletedCue: CueItem | null;
  deletedIndex: number;
  fallbackSelectedCueId: string | null;
  wasOnAir: boolean;
} {
  const index = event.cues.findIndex((c) => c.id === cueId);
  if (index === -1) {
    return {
      event,
      deletedCue: null,
      deletedIndex: -1,
      fallbackSelectedCueId: event.cues[0]?.id ?? null,
      wasOnAir: false,
    };
  }

  const deletedCue = event.cues[index];
  const remaining = event.cues.filter((c) => c.id !== cueId);
  const synced = syncNextUpStatuses(remaining);
  const fallbackSelectedCueId =
    synced[index]?.id ?? synced[index - 1]?.id ?? synced[0]?.id ?? null;

  return {
    event: {
      ...event,
      cues: synced,
    },
    deletedCue,
    deletedIndex: index,
    fallbackSelectedCueId,
    wasOnAir: deletedCue.status === 'ON AIR',
  };
}

export function reorderCues(
  event: RunSheetEvent,
  fromIndex: number,
  toIndex: number
): RunSheetEvent {
  if (
    fromIndex === toIndex ||
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= event.cues.length ||
    toIndex >= event.cues.length
  ) {
    return event;
  }

  const nextCues = [...event.cues];
  const [moved] = nextCues.splice(fromIndex, 1);
  nextCues.splice(toIndex, 0, moved);

  return {
    ...event,
    cues: syncNextUpStatuses(nextCues),
  };
}

export function updateEventSettings(
  event: RunSheetEvent,
  patch: Partial<Pick<RunSheetEvent, 'title' | 'venue' | 'startTime' | 'hardStopTime'>>
): RunSheetEvent {
  return {
    ...event,
    ...patch,
  };
}

export function setEventCurrentAsBaseline(event: RunSheetEvent): RunSheetEvent {
  return {
    ...event,
    baselineDurationMinutes: computeActiveDurationMinutes(event),
  };
}

export function createBlankEvent(existingEvents: RunSheetEvent[], id?: string): RunSheetEvent {
  const baseName = 'New Campus Event';
  const existingTitles = new Set(existingEvents.map((e) => e.title));
  let title = baseName;
  let suffix = 2;
  while (existingTitles.has(title)) {
    title = `${baseName} ${suffix}`;
    suffix += 1;
  }

  return {
    id: id ?? generateId('event'),
    title,
    venue: 'Campus Auditorium',
    startTime: '18:00',
    hardStopTime: '20:00',
    baselineDurationMinutes: 0,
    cues: [],
  };
}
