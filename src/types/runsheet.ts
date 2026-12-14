export type CueStatus = 'ON AIR' | 'NEXT UP' | 'UPCOMING' | 'DONE' | 'CUT';

export interface CueItem {
  id: string;
  title: string;
  durationMinutes: number;
  status: CueStatus;
  stageAvNote: string;
  mcCue: string;
  videographerNote: string;
}

export interface RunSheetEvent {
  id: string;
  title: string;
  venue: string;
  startTime: string; // HH:MM (24-hour)
  hardStopTime: string; // HH:MM (24-hour)
  /** Original planned total duration of non-CUT segments (used as baseline for Schedule Drift) */
  baselineDurationMinutes?: number;
  cues: CueItem[];
}

export interface ComputedCue extends CueItem {
  index: number; // 1-based position in the run-sheet
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  startMinutes: number;
  endMinutes: number;
  startDayOffset: number; // 0 = same day, 1 = +1d after midnight, etc.
  endDayOffset: number;
  isPastHardStop: boolean;
}

export interface EventTimingSummary {
  startTime: string;
  projectedEndTime: string;
  projectedEndDayOffset: number;
  hardStopTime: string;
  totalSegments: number;
  activeSegments: number;
  cutSegments: number;
  completedSegments: number;
  totalDurationMinutes: number;
  baselineDurationMinutes: number;
  driftMinutes: number; // positive = behind schedule, negative = ahead of schedule
  bufferMinutes: number; // positive = finishes before hard stop, negative = overrun
  overrunMinutes: number; // 0 when on/before hard stop, positive when past hard stop
  isOverHardStop: boolean;
}

export interface EventLiveRuntime {
  /** Elapsed whole seconds into the currently ON AIR cue */
  activeCueElapsedSeconds: number;
  /** Rehearsal pause toggle for the active timer and simulated clock */
  isPaused: boolean;
  /** Timestamp (ms) of the last saved tick so refresh preserves live progress */
  lastTickAtMs: number;
}

export type DriftSeverity = 'on-time' | 'ahead' | 'behind-warn' | 'behind-critical';

export interface ScheduleDriftInfo {
  driftMinutes: number;
  label: string;
  severity: DriftSeverity;
}

export interface CountdownDisplay {
  display: string; // MM:SS or +MM:SS when overtime
  isOvertime: boolean;
  remainingSeconds: number; // negative when overtime
  overtimeSeconds: number; // 0 when not overtime
}

export type DrawerMode = 'closed' | 'cue' | 'disruption';

export type RecoveryTone = 'formal-english' | 'casual-campus' | 'bilingual-banglish';

export type DisruptionPresetId =
  | 'chief-guest-late'
  | 'mic-av-issue'
  | 'performer-no-show'
  | 'power-cut'
  | 'custom';

export interface RecoveryChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

export type ScheduleFixOperation =
  | {
      type: 'trim';
      cueId: string;
      newDurationMinutes: number;
      description?: string;
    }
  | {
      type: 'cut';
      cueId: string;
      description?: string;
    }
  | {
      type: 'swap';
      cueIdA: string;
      cueIdB: string;
      description?: string;
    };

export interface RecoveryScheduleFix {
  summary: string;
  adjustments: string[];
  operations: ScheduleFixOperation[];
  beforeEndTime: string;
  afterEndTime: string;
  hardStopTime: string;
  recoversInsideHardStop: boolean;
}

export interface RecoveryPack {
  source: 'sample' | 'ai';
  scheduleFix: RecoveryScheduleFix;
  mcScriptTitle: string;
  mcScriptDurationLabel: string;
  mcScript: string;
  videographerShots: string[];
  backstageChecklist: RecoveryChecklistItem[];
}

export interface ActiveDisruption {
  id: string;
  presetId: DisruptionPresetId;
  title: string;
  delayMinutes: number;
  tone: RecoveryTone;
  triggeredAtIso: string;
  pack: RecoveryPack | null;
  reflowApplied?: boolean;
  preReflowCues?: CueItem[] | null;
  reflowedCueIds?: string[];
}

export type CrewRoleFilter = 'all' | 'mc' | 'av' | 'video';

export type QuickTourStepId =
  | 'demo-mode'
  | 'cascade-delay'
  | 'disruption-reflow'
  | 'role-view'
  | 'crew-alert';

export type QuickTourProgress = Record<QuickTourStepId, boolean>;

export interface PersistedRunSheetState {
  version: number;
  activeEventId: string;
  demoMode: boolean;
  recoveryTone: RecoveryTone;
  roleFilter: CrewRoleFilter;
  quickTourDismissed: boolean;
  quickTourProgress: QuickTourProgress;
  selectedCueIdByEvent: Record<string, string>;
  liveRuntimeByEvent: Record<string, EventLiveRuntime>;
  activeDisruptionByEvent: Record<string, ActiveDisruption | null>;
  events: RunSheetEvent[];
}
