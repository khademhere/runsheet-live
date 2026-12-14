import { SEED_EVENTS } from '../data/seedEvents';
import {
  ActiveDisruption,
  CrewRoleFilter,
  CueItem,
  CueStatus,
  DisruptionPresetId,
  EventLiveRuntime,
  PersistedRunSheetState,
  RecoveryChecklistItem,
  RecoveryPack,
  RecoveryTone,
  RunSheetEvent,
} from '../types/runsheet';
import { DEFAULT_RECOVERY_TONE } from './disruption';
import {
  createInitialEventRuntime,
  reconcileRuntimeOnHydrate,
  syncNextUpStatuses,
} from './liveEngine';
import {
  createInitialQuickTourProgress,
  normalizeQuickTourProgress,
} from './quickTour';
import { computeActiveDurationMinutes, getDefaultSelectedCueId } from './schedule';

export const STORAGE_KEY = 'runsheet_live_state_v1';
export const STORAGE_VERSION = 3;

const VALID_STATUSES = new Set<CueStatus>(['ON AIR', 'NEXT UP', 'UPCOMING', 'DONE', 'CUT']);
const VALID_TONES = new Set<RecoveryTone>([
  'formal-english',
  'casual-campus',
  'bilingual-banglish',
]);
const VALID_PRESETS = new Set<DisruptionPresetId>([
  'chief-guest-late',
  'mic-av-issue',
  'performer-no-show',
  'power-cut',
  'custom',
]);
const VALID_ROLE_FILTERS = new Set<CrewRoleFilter>(['all', 'mc', 'av', 'video']);
const TIME_PATTERN = /^\d{1,2}:\d{2}$/;

const SEED_BASELINE_BY_ID: Record<string, number> = Object.fromEntries(
  SEED_EVENTS.map((ev) => [ev.id, computeActiveDurationMinutes(ev)])
);

function isValidCue(value: unknown): value is CueItem {
  if (!value || typeof value !== 'object') return false;
  const cue = value as Record<string, unknown>;
  return (
    typeof cue.id === 'string' &&
    cue.id.trim().length > 0 &&
    typeof cue.title === 'string' &&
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
    typeof ev.venue === 'string' &&
    typeof ev.startTime === 'string' &&
    TIME_PATTERN.test(ev.startTime) &&
    typeof ev.hardStopTime === 'string' &&
    TIME_PATTERN.test(ev.hardStopTime) &&
    Array.isArray(ev.cues) &&
    ev.cues.every(isValidCue)
  );
}

function isValidRuntime(value: unknown): value is EventLiveRuntime {
  if (!value || typeof value !== 'object') return false;
  const rt = value as Record<string, unknown>;
  return (
    typeof rt.activeCueElapsedSeconds === 'number' &&
    Number.isFinite(rt.activeCueElapsedSeconds) &&
    rt.activeCueElapsedSeconds >= 0 &&
    typeof rt.isPaused === 'boolean' &&
    typeof rt.lastTickAtMs === 'number' &&
    Number.isFinite(rt.lastTickAtMs)
  );
}

function isValidChecklistItem(value: unknown): value is RecoveryChecklistItem {
  if (!value || typeof value !== 'object') return false;
  const item = value as Record<string, unknown>;
  return (
    typeof item.id === 'string' &&
    item.id.trim().length > 0 &&
    typeof item.text === 'string' &&
    typeof item.done === 'boolean'
  );
}

function isValidScheduleFixOperation(value: unknown): boolean {
  if (!value || typeof value !== 'object') return false;
  const op = value as Record<string, unknown>;
  if (op.type === 'trim') {
    return (
      typeof op.cueId === 'string' &&
      op.cueId.trim().length > 0 &&
      typeof op.newDurationMinutes === 'number' &&
      Number.isFinite(op.newDurationMinutes) &&
      op.newDurationMinutes >= 1
    );
  }
  if (op.type === 'cut') {
    return typeof op.cueId === 'string' && op.cueId.trim().length > 0;
  }
  if (op.type === 'swap') {
    return (
      typeof op.cueIdA === 'string' &&
      op.cueIdA.trim().length > 0 &&
      typeof op.cueIdB === 'string' &&
      op.cueIdB.trim().length > 0
    );
  }
  return false;
}

function isValidRecoveryPack(value: unknown): value is RecoveryPack {
  if (!value || typeof value !== 'object') return false;
  const pack = value as Record<string, unknown>;
  const fix = pack.scheduleFix as Record<string, unknown> | undefined;
  const hasValidOps =
    fix?.operations === undefined ||
    (Array.isArray(fix.operations) && fix.operations.every(isValidScheduleFixOperation));
  return (
    (pack.source === 'sample' || pack.source === 'ai') &&
    !!fix &&
    typeof fix === 'object' &&
    typeof fix.summary === 'string' &&
    Array.isArray(fix.adjustments) &&
    fix.adjustments.every((a) => typeof a === 'string') &&
    hasValidOps &&
    typeof fix.beforeEndTime === 'string' &&
    typeof fix.afterEndTime === 'string' &&
    typeof fix.hardStopTime === 'string' &&
    typeof fix.recoversInsideHardStop === 'boolean' &&
    typeof pack.mcScriptTitle === 'string' &&
    typeof pack.mcScriptDurationLabel === 'string' &&
    typeof pack.mcScript === 'string' &&
    Array.isArray(pack.videographerShots) &&
    pack.videographerShots.every((s) => typeof s === 'string') &&
    Array.isArray(pack.backstageChecklist) &&
    pack.backstageChecklist.every(isValidChecklistItem)
  );
}

function normalizeHydratedDisruption(value: unknown): ActiveDisruption | null {
  if (!value || typeof value !== 'object') return null;
  const d = value as Record<string, unknown>;
  const validCore =
    typeof d.id === 'string' &&
    d.id.trim().length > 0 &&
    typeof d.presetId === 'string' &&
    VALID_PRESETS.has(d.presetId as DisruptionPresetId) &&
    typeof d.title === 'string' &&
    typeof d.delayMinutes === 'number' &&
    Number.isFinite(d.delayMinutes) &&
    d.delayMinutes >= 0 &&
    typeof d.tone === 'string' &&
    VALID_TONES.has(d.tone as RecoveryTone) &&
    typeof d.triggeredAtIso === 'string' &&
    (d.pack === null || isValidRecoveryPack(d.pack));

  if (!validCore) return null;

  const normalizedPack: RecoveryPack | null =
    d.pack === null
      ? null
      : {
          ...(d.pack as RecoveryPack),
          scheduleFix: {
            ...(d.pack as RecoveryPack).scheduleFix,
            operations: Array.isArray((d.pack as RecoveryPack).scheduleFix.operations)
              ? (d.pack as RecoveryPack).scheduleFix.operations
              : [],
          },
        };

  const preReflowCues =
    Array.isArray(d.preReflowCues) && d.preReflowCues.every(isValidCue)
      ? (d.preReflowCues as CueItem[])
      : null;

  const reflowedCueIds = Array.isArray(d.reflowedCueIds)
    ? d.reflowedCueIds.filter((id): id is string => typeof id === 'string')
    : [];

  return {
    id: d.id as string,
    presetId: d.presetId as DisruptionPresetId,
    title: d.title as string,
    delayMinutes: d.delayMinutes as number,
    tone: d.tone as RecoveryTone,
    triggeredAtIso: d.triggeredAtIso as string,
    pack: normalizedPack,
    reflowApplied: Boolean(d.reflowApplied && preReflowCues),
    preReflowCues,
    reflowedCueIds,
  };
}

export interface HydratedStorageResult {
  state: PersistedRunSheetState;
  recoveredFromCorruption: boolean;
}

export function createDefaultState(nowMs: number = Date.now()): PersistedRunSheetState {
  const clonedEvents: RunSheetEvent[] = SEED_EVENTS.map((ev) => ({
    ...ev,
    baselineDurationMinutes: computeActiveDurationMinutes(ev),
    cues: syncNextUpStatuses(ev.cues.map((cue) => ({ ...cue }))),
  }));

  const selectedCueIdByEvent: Record<string, string> = {};
  const liveRuntimeByEvent: Record<string, EventLiveRuntime> = {};
  const activeDisruptionByEvent: Record<string, ActiveDisruption | null> = {};
  for (const ev of clonedEvents) {
    const defaultCue = getDefaultSelectedCueId(ev);
    if (defaultCue) {
      selectedCueIdByEvent[ev.id] = defaultCue;
    }
    liveRuntimeByEvent[ev.id] = createInitialEventRuntime(nowMs);
    activeDisruptionByEvent[ev.id] = null;
  }

  return {
    version: STORAGE_VERSION,
    activeEventId: clonedEvents[0].id,
    demoMode: true,
    recoveryTone: DEFAULT_RECOVERY_TONE,
    roleFilter: 'all',
    quickTourDismissed: false,
    quickTourProgress: createInitialQuickTourProgress(),
    selectedCueIdByEvent,
    liveRuntimeByEvent,
    activeDisruptionByEvent,
    events: clonedEvents,
  };
}

/**
 * Validates and hydrates raw JSON from storage, reporting whether corrupted/invalid data
 * had to be safely restored to the 3 preloaded campus demos.
 */
export function parsePersistedStateWithStatus(
  raw: string | null,
  nowMs: number = Date.now()
): HydratedStorageResult {
  if (!raw || raw.trim().length === 0) {
    return { state: createDefaultState(nowMs), recoveredFromCorruption: false };
  }

  try {
    const parsed = JSON.parse(raw) as Partial<PersistedRunSheetState> | null;
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.events)) {
      return { state: createDefaultState(nowMs), recoveredFromCorruption: true };
    }

    const validEvents = parsed.events.filter(isValidEvent).map((ev) => {
      const baseline =
        typeof ev.baselineDurationMinutes === 'number' &&
        Number.isFinite(ev.baselineDurationMinutes)
          ? Math.max(0, Math.round(ev.baselineDurationMinutes))
          : (SEED_BASELINE_BY_ID[ev.id] ?? computeActiveDurationMinutes(ev));

      return {
        ...ev,
        baselineDurationMinutes: baseline,
        cues: syncNextUpStatuses(ev.cues),
      };
    });

    if (validEvents.length === 0) {
      return { state: createDefaultState(nowMs), recoveredFromCorruption: true };
    }

    const activeEventId =
      typeof parsed.activeEventId === 'string' &&
      validEvents.some((ev) => ev.id === parsed.activeEventId)
        ? parsed.activeEventId
        : validEvents[0].id;

    const demoMode = typeof parsed.demoMode === 'boolean' ? parsed.demoMode : true;

    const recoveryTone: RecoveryTone =
      typeof parsed.recoveryTone === 'string' &&
      VALID_TONES.has(parsed.recoveryTone as RecoveryTone)
        ? (parsed.recoveryTone as RecoveryTone)
        : DEFAULT_RECOVERY_TONE;

    const roleFilter: CrewRoleFilter =
      typeof parsed.roleFilter === 'string' &&
      VALID_ROLE_FILTERS.has(parsed.roleFilter as CrewRoleFilter)
        ? (parsed.roleFilter as CrewRoleFilter)
        : 'all';

    const quickTourDismissed =
      typeof parsed.quickTourDismissed === 'boolean' ? parsed.quickTourDismissed : false;

    const quickTourProgress = normalizeQuickTourProgress(parsed.quickTourProgress);

    const rawSelections =
      parsed.selectedCueIdByEvent && typeof parsed.selectedCueIdByEvent === 'object'
        ? parsed.selectedCueIdByEvent
        : {};

    const rawRuntimes =
      parsed.liveRuntimeByEvent && typeof parsed.liveRuntimeByEvent === 'object'
        ? parsed.liveRuntimeByEvent
        : {};

    const rawDisruptions =
      parsed.activeDisruptionByEvent && typeof parsed.activeDisruptionByEvent === 'object'
        ? parsed.activeDisruptionByEvent
        : {};

    const selectedCueIdByEvent: Record<string, string> = {};
    const liveRuntimeByEvent: Record<string, EventLiveRuntime> = {};
    const activeDisruptionByEvent: Record<string, ActiveDisruption | null> = {};

    for (const ev of validEvents) {
      const candidate = rawSelections[ev.id];
      if (typeof candidate === 'string' && ev.cues.some((c) => c.id === candidate)) {
        selectedCueIdByEvent[ev.id] = candidate;
      } else {
        const fallback = getDefaultSelectedCueId(ev);
        if (fallback) selectedCueIdByEvent[ev.id] = fallback;
      }

      const candidateRuntime = rawRuntimes[ev.id];
      if (isValidRuntime(candidateRuntime)) {
        liveRuntimeByEvent[ev.id] = reconcileRuntimeOnHydrate(candidateRuntime, nowMs);
      } else {
        liveRuntimeByEvent[ev.id] = createInitialEventRuntime(nowMs);
      }

      const candidateDisruption = rawDisruptions[ev.id];
      activeDisruptionByEvent[ev.id] = normalizeHydratedDisruption(candidateDisruption);
    }

    return {
      state: {
        version: STORAGE_VERSION,
        activeEventId,
        demoMode,
        recoveryTone,
        roleFilter,
        quickTourDismissed,
        quickTourProgress,
        selectedCueIdByEvent,
        liveRuntimeByEvent,
        activeDisruptionByEvent,
        events: validEvents,
      },
      recoveredFromCorruption: false,
    };
  } catch {
    return { state: createDefaultState(nowMs), recoveredFromCorruption: true };
  }
}

/**
 * Validates and hydrates raw JSON from storage. Backward-compatible with v1/v2/v3 storage
 * payloads and falls back safely to preloaded campus events if missing or corrupted.
 */
export function parsePersistedState(
  raw: string | null,
  nowMs: number = Date.now()
): PersistedRunSheetState {
  return parsePersistedStateWithStatus(raw, nowMs).state;
}

export function loadRunSheetStateWithStatus(): HydratedStorageResult {
  if (typeof window === 'undefined' || !window.localStorage) {
    return { state: createDefaultState(), recoveredFromCorruption: false };
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const result = parsePersistedStateWithStatus(raw);
    if (!raw || result.recoveredFromCorruption) {
      saveRunSheetState(result.state);
    }
    return result;
  } catch {
    return { state: createDefaultState(), recoveredFromCorruption: true };
  }
}

export function loadRunSheetState(): PersistedRunSheetState {
  return loadRunSheetStateWithStatus().state;
}

export function saveRunSheetState(state: PersistedRunSheetState): boolean {
  if (typeof window === 'undefined' || !window.localStorage) {
    return false;
  }
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    // Ignore quota or private browsing storage restrictions gracefully
    return false;
  }
}
