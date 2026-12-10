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
  cues: CueItem[];
}

export interface ComputedCue extends CueItem {
  index: number; // 1-based position in the run-sheet
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  startMinutes: number;
  endMinutes: number;
}

export interface EventTimingSummary {
  startTime: string;
  projectedEndTime: string;
  hardStopTime: string;
  totalSegments: number;
  activeSegments: number;
  cutSegments: number;
  completedSegments: number;
  totalDurationMinutes: number;
  bufferMinutes: number; // positive = finishes before hard stop, negative = overrun
  isOverHardStop: boolean;
}

export type DrawerMode = 'closed' | 'cue' | 'disruption';

export interface PersistedRunSheetState {
  version: number;
  activeEventId: string;
  selectedCueIdByEvent: Record<string, string>;
  events: RunSheetEvent[];
}
