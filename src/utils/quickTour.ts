import { QuickTourProgress, QuickTourStepId } from '../types/runsheet';

export interface QuickTourStepDef {
  id: QuickTourStepId;
  number: number;
  label: string;
  actionLabel: string;
}

export const QUICK_TOUR_STEPS: QuickTourStepDef[] = [
  {
    id: 'demo-mode',
    number: 1,
    label: 'Toggle Demo Mode to watch the live ON AIR countdown tick',
    actionLabel: 'Toggle',
  },
  {
    id: 'cascade-delay',
    number: 2,
    label: 'Tap +5m to watch downstream times cascade past the 21:00 hard stop',
    actionLabel: 'Tap +5m',
  },
  {
    id: 'disruption-reflow',
    number: 3,
    label:
      'Open Disruption → Simulate: Chief Guest +30m Late (No API Call) and tap One-Click Apply Reflow',
    actionLabel: 'Open',
  },
  {
    id: 'role-view',
    number: 4,
    label: 'Switch Role Views (try MC / Host or Videographer)',
    actionLabel: 'Try MC',
  },
  {
    id: 'crew-alert',
    number: 5,
    label: 'Tap Copy Crew Alert for a WhatsApp-ready update',
    actionLabel: 'Copy',
  },
];

export function createInitialQuickTourProgress(): QuickTourProgress {
  return {
    'demo-mode': false,
    'cascade-delay': false,
    'disruption-reflow': false,
    'role-view': false,
    'crew-alert': false,
  };
}

export function normalizeQuickTourProgress(value: unknown): QuickTourProgress {
  const base = createInitialQuickTourProgress();
  if (!value || typeof value !== 'object') {
    return base;
  }
  const record = value as Record<string, unknown>;
  for (const step of QUICK_TOUR_STEPS) {
    base[step.id] = Boolean(record[step.id]);
  }
  return base;
}

export function markQuickTourStepDone(
  progress: QuickTourProgress,
  stepId: QuickTourStepId
): QuickTourProgress {
  if (progress[stepId]) return progress;
  return {
    ...progress,
    [stepId]: true,
  };
}

export function countCompletedTourSteps(progress: QuickTourProgress): number {
  return QUICK_TOUR_STEPS.reduce((count, step) => count + (progress[step.id] ? 1 : 0), 0);
}

export function isQuickTourComplete(progress: QuickTourProgress): boolean {
  return countCompletedTourSteps(progress) === QUICK_TOUR_STEPS.length;
}
