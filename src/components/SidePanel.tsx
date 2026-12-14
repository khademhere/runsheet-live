import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Mic,
  SlidersHorizontal,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import {
  ActiveDisruption,
  ComputedCue,
  CrewRoleFilter,
  CueItem,
  DrawerMode,
  RecoveryTone,
} from '../types/runsheet';
import { EditableCueStatus } from '../utils/cueMutations';
import { formatTimeWithDayOffset } from '../utils/schedule';
import { RecoveryPackPanel } from './RecoveryPackPanel';
import { StatusBadge } from './StatusBadge';

interface SidePanelProps {
  mode: DrawerMode;
  selectedCue: ComputedCue | null;
  totalCues: number;
  hardStopTime: string;
  roleFilter: CrewRoleFilter;
  activeDisruption: ActiveDisruption | null;
  isGeneratingRecovery: boolean;
  recoveryError: string | null;
  onClose: () => void;
  onSelectTab: (tab: 'cue' | 'disruption') => void;
  onSelectCueByOffset: (offset: -1 | 1) => void;
  onUpdateCueFields: (
    cueId: string,
    patch: Partial<
      Pick<CueItem, 'title' | 'durationMinutes' | 'stageAvNote' | 'mcCue' | 'videographerNote'>
    >
  ) => void;
  onSetCueStatus: (cueId: string, status: EditableCueStatus) => void;
  onDuplicateCue: (cueId: string) => void;
  onDeleteCue: (cueId: string) => void;
  onMoveCue: (cueIndexZeroBased: number, direction: -1 | 1) => void;
  onOpenDisruptionConsole: () => void;
  onSimulateSampleCrisis: () => void;
  onLoadSamplePackIntoActive: () => void;
  onChangeActiveTone: (tone: RecoveryTone) => void;
  onRegeneratePlan: () => void;
  onToggleChecklistItem: (itemId: string) => void;
  onApplyReflowClick: () => void;
  onUndoReflow: () => void;
  onDismissCrisis: () => void;
  onCopyScriptSuccess?: () => void;
}

const STATUS_OPTIONS: { value: EditableCueStatus; label: string; activeClass: string }[] = [
  {
    value: 'UPCOMING',
    label: 'Upcoming',
    activeClass: 'border-cyan-500/60 bg-cyan-500/15 text-cyan-200',
  },
  {
    value: 'ON AIR',
    label: 'On Air',
    activeClass: 'border-emerald-500/70 bg-emerald-500/20 text-emerald-200',
  },
  {
    value: 'DONE',
    label: 'Done',
    activeClass: 'border-slate-500/70 bg-slate-700/40 text-slate-100',
  },
  {
    value: 'CUT',
    label: 'Cut',
    activeClass: 'border-rose-500/70 bg-rose-950/70 text-rose-200',
  },
];

function useIsDesktop(): boolean {
  const [isDesktop, setIsDesktop] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(min-width: 1024px)');
    const handleChange = () => setIsDesktop(mq.matches);
    handleChange();
    mq.addEventListener('change', handleChange);
    return () => mq.removeEventListener('change', handleChange);
  }, []);

  return isDesktop;
}

export function SidePanel({
  mode,
  selectedCue,
  totalCues,
  hardStopTime,
  roleFilter,
  activeDisruption,
  isGeneratingRecovery,
  recoveryError,
  onClose,
  onSelectTab,
  onSelectCueByOffset,
  onUpdateCueFields,
  onSetCueStatus,
  onDuplicateCue,
  onDeleteCue,
  onMoveCue,
  onOpenDisruptionConsole,
  onSimulateSampleCrisis,
  onLoadSamplePackIntoActive,
  onChangeActiveTone,
  onRegeneratePlan,
  onToggleChecklistItem,
  onApplyReflowClick,
  onUndoReflow,
  onDismissCrisis,
  onCopyScriptSuccess,
}: SidePanelProps) {
  const isDesktop = useIsDesktop();
  const isOpen = mode !== 'closed';

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen || isDesktop) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen, isDesktop]);

  if (!isOpen) {
    return null;
  }

  const cueIndex = selectedCue?.index ?? 0;
  const zeroBasedIndex = cueIndex - 1;
  const hasPrev = cueIndex > 1;
  const hasNext = cueIndex > 0 && cueIndex < totalCues;

  const activeStatusPill: EditableCueStatus =
    selectedCue?.status === 'NEXT UP'
      ? 'UPCOMING'
      : ((selectedCue?.status ?? 'UPCOMING') as EditableCueStatus);

  const adjustDurationBy = (delta: number) => {
    if (!selectedCue) return;
    const next = Math.max(1, selectedCue.durationMinutes + delta);
    onUpdateCueFields(selectedCue.id, { durationMinutes: next });
  };

  const panelTabsHeader = (
    <div className="flex items-center justify-between gap-2 border-b border-slate-800/90 px-3.5 py-2.5 sm:px-4">
      <div
        role="tablist"
        aria-label="Backstage drawer mode"
        className="flex min-w-0 flex-1 items-center gap-1 rounded-lg border border-slate-800/90 bg-[#080B12] p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'cue'}
          onClick={() => onSelectTab('cue')}
          className={`flex min-h-[36px] flex-1 items-center justify-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-bold transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400 ${
            mode === 'cue'
              ? 'bg-[#151E2E] text-cyan-200 shadow-sm'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <span>Cue Editor</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={mode === 'disruption'}
          onClick={() => onSelectTab('disruption')}
          className={`flex min-h-[36px] flex-1 items-center justify-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-bold transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400 ${
            mode === 'disruption'
              ? activeDisruption
                ? 'bg-red-950/75 text-red-100 shadow-sm'
                : 'bg-[#191B26] text-amber-200 shadow-sm'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          {activeDisruption && (
            <span
              aria-label="Active crisis indicator"
              className="h-2 w-2 rounded-full bg-red-400 animate-broadcast-pulse shrink-0"
            />
          )}
          <span>Recovery Pack</span>
        </button>
      </div>

      <button
        type="button"
        onClick={onClose}
        aria-label={mode === 'disruption' ? 'Close recovery pack' : 'Close cue editor'}
        className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-800 bg-[#121825] text-slate-300 transition-colors hover:border-slate-700 hover:text-white cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400 shrink-0"
      >
        <X className="h-4.5 w-4.5" aria-hidden="true" />
      </button>
    </div>
  );

  const panelBody = (
    <div className="flex min-h-0 flex-1 flex-col">
      {panelTabsHeader}

      {mode === 'disruption' ? (
        <RecoveryPackPanel
          activeDisruption={activeDisruption}
          hardStopTime={hardStopTime}
          roleFilter={roleFilter}
          isGenerating={isGeneratingRecovery}
          generationError={recoveryError}
          onOpenDisruptionConsole={onOpenDisruptionConsole}
          onSimulateSampleCrisis={onSimulateSampleCrisis}
          onLoadSamplePackIntoActive={onLoadSamplePackIntoActive}
          onChangeActiveTone={onChangeActiveTone}
          onRegeneratePlan={onRegeneratePlan}
          onToggleChecklistItem={onToggleChecklistItem}
          onApplyReflowClick={onApplyReflowClick}
          onUndoReflow={onUndoReflow}
          onDismissCrisis={onDismissCrisis}
          onCopyScriptSuccess={onCopyScriptSuccess}
        />
      ) : selectedCue ? (
        <>
          {/* Cue Subheader: Index, Status Badge, Quick Move Up/Down */}
          <div className="flex items-center justify-between gap-2 border-b border-slate-800/75 bg-[#0A0E17] px-4 py-2.5 sm:px-5">
            <div className="flex items-center gap-2 min-w-0">
              <span className="tabular-clock text-xs font-semibold text-slate-400 whitespace-nowrap">
                Cue {String(selectedCue.index).padStart(2, '0')}/
                {String(totalCues).padStart(2, '0')}
              </span>
              <StatusBadge status={selectedCue.status} size="sm" />
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                disabled={!hasPrev}
                onClick={() => onMoveCue(zeroBasedIndex, -1)}
                aria-label="Move cue up in order"
                title="Move cue up"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-800 bg-[#111724] text-slate-300 transition-colors hover:border-cyan-500/50 hover:text-cyan-200 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
              >
                <ArrowUp className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                disabled={!hasNext}
                onClick={() => onMoveCue(zeroBasedIndex, 1)}
                aria-label="Move cue down in order"
                title="Move cue down"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-800 bg-[#111724] text-slate-300 transition-colors hover:border-cyan-500/50 hover:text-cyan-200 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
              >
                <ArrowDown className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Scrollable Manual Cue Editor Form */}
          <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-5 space-y-4">
            {/* Calculated Time Window Readout */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800/90 bg-[#080B12] px-3 py-2">
              <div className="inline-flex items-center gap-2">
                <Clock className="h-3.5 w-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                <span
                  className={`tabular-clock text-sm font-bold ${
                    selectedCue.isPastHardStop
                      ? 'text-red-300'
                      : selectedCue.status === 'CUT'
                        ? 'text-slate-400 line-through'
                        : 'text-slate-100'
                  }`}
                >
                  {selectedCue.status === 'CUT'
                    ? `Cut @ ${formatTimeWithDayOffset(selectedCue.startTime, selectedCue.startDayOffset)}`
                    : `${formatTimeWithDayOffset(selectedCue.startTime, selectedCue.startDayOffset)} – ${formatTimeWithDayOffset(selectedCue.endTime, selectedCue.endDayOffset)}`}
                </span>
              </div>

              {selectedCue.isPastHardStop ? (
                <span className="inline-flex items-center gap-1 rounded border border-red-500/60 bg-red-950/60 px-1.5 py-0.5 text-[10px] font-bold text-red-200">
                  <AlertTriangle className="h-3 w-3 text-amber-300" aria-hidden="true" />
                  PAST HARD STOP
                </span>
              ) : selectedCue.status === 'CUT' ? (
                <span className="tabular-clock text-[11px] font-medium text-rose-300/80">
                  0m effective
                </span>
              ) : (
                <span className="tabular-clock text-[11px] font-medium text-slate-400">
                  Live cascade
                </span>
              )}
            </div>

            {/* Segment Title */}
            <div>
              <label
                htmlFor="cue-editor-title"
                className="block text-xs font-semibold text-slate-300"
              >
                Segment Title
              </label>
              <input
                id="cue-editor-title"
                type="text"
                value={selectedCue.title}
                onChange={(e) => onUpdateCueFields(selectedCue.id, { title: e.target.value })}
                placeholder="Enter segment title"
                className="mt-1.5 h-10 w-full rounded-lg border border-slate-700/85 bg-[#080B12] px-3 text-sm font-semibold text-slate-50 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none focus:ring-1 focus:ring-cyan-400"
              />
            </div>

            {/* Duration Input + Stepper Controls */}
            <div>
              <label
                htmlFor="cue-editor-duration"
                className="block text-xs font-semibold text-slate-300"
              >
                Duration (minutes)
              </label>
              <div className="mt-1.5 flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => adjustDurationBy(-5)}
                  disabled={selectedCue.durationMinutes <= 1}
                  aria-label="Subtract 5 minutes"
                  className="tabular-clock inline-flex h-10 min-w-[42px] items-center justify-center rounded-lg border border-slate-700/85 bg-[#121825] px-2 text-xs font-bold text-slate-200 transition-colors hover:border-cyan-500/50 hover:text-white disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
                >
                  -5
                </button>
                <button
                  type="button"
                  onClick={() => adjustDurationBy(-1)}
                  disabled={selectedCue.durationMinutes <= 1}
                  aria-label="Subtract 1 minute"
                  className="tabular-clock inline-flex h-10 min-w-[40px] items-center justify-center rounded-lg border border-slate-700/85 bg-[#121825] px-2 text-xs font-bold text-slate-200 transition-colors hover:border-cyan-500/50 hover:text-white disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
                >
                  -1
                </button>
                <input
                  id="cue-editor-duration"
                  type="number"
                  min={1}
                  max={480}
                  value={selectedCue.durationMinutes}
                  onChange={(e) => {
                    const parsed = Number.parseInt(e.target.value, 10);
                    if (!Number.isNaN(parsed)) {
                      onUpdateCueFields(selectedCue.id, { durationMinutes: Math.max(1, parsed) });
                    }
                  }}
                  className="tabular-clock h-10 min-w-0 flex-1 rounded-lg border border-slate-700/85 bg-[#080B12] px-2.5 text-center text-sm font-bold text-slate-50 focus:border-cyan-400 focus:outline-none focus:ring-1 focus:ring-cyan-400"
                />
                <button
                  type="button"
                  onClick={() => adjustDurationBy(1)}
                  aria-label="Add 1 minute"
                  className="tabular-clock inline-flex h-10 min-w-[40px] items-center justify-center rounded-lg border border-slate-700/85 bg-[#121825] px-2 text-xs font-bold text-slate-200 transition-colors hover:border-cyan-500/50 hover:text-white cursor-pointer"
                >
                  +1
                </button>
                <button
                  type="button"
                  onClick={() => adjustDurationBy(5)}
                  aria-label="Add 5 minutes"
                  className="tabular-clock inline-flex h-10 min-w-[42px] items-center justify-center rounded-lg border border-amber-500/40 bg-amber-500/12 px-2 text-xs font-bold text-amber-200 transition-colors hover:border-amber-400/70 hover:bg-amber-500/20 cursor-pointer"
                >
                  +5
                </button>
              </div>
            </div>

            {/* Status Selector Pills */}
            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-300">Broadcast Status</span>
                {selectedCue.status === 'NEXT UP' && (
                  <span className="text-[11px] font-medium text-cyan-300">Auto-queued Next Up</span>
                )}
              </div>
              <div className="mt-1.5 grid grid-cols-4 gap-1.5" role="group" aria-label="Cue status">
                {STATUS_OPTIONS.map((option) => {
                  const isActive = activeStatusPill === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => onSetCueStatus(selectedCue.id, option.value)}
                      className={`min-h-[40px] rounded-lg border px-2 py-1.5 text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400 ${
                        isActive
                          ? option.activeClass
                          : 'border-slate-800 bg-[#0B0F17] text-slate-400 hover:border-slate-700 hover:text-slate-200'
                      }`}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Role Notes Textareas */}
            <div className="space-y-3.5 border-t border-slate-800/85 pt-3.5">
              <div>
                <label
                  htmlFor="cue-editor-stage-av"
                  className="flex items-center gap-1.5 text-xs font-semibold text-amber-300"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Stage &amp; AV Note</span>
                </label>
                <textarea
                  id="cue-editor-stage-av"
                  rows={3}
                  value={selectedCue.stageAvNote}
                  onChange={(e) =>
                    onUpdateCueFields(selectedCue.id, { stageAvNote: e.target.value })
                  }
                  placeholder="Lighting presets, mic channels, audio tracks, stage props..."
                  className="mt-1.5 w-full resize-y rounded-lg border border-slate-700/85 bg-[#080B12] px-3 py-2 text-xs sm:text-[13px] leading-relaxed text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none focus:ring-1 focus:ring-amber-400"
                />
              </div>

              <div>
                <label
                  htmlFor="cue-editor-mc"
                  className="flex items-center gap-1.5 text-xs font-semibold text-cyan-300"
                >
                  <Mic className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>MC Cue</span>
                </label>
                <textarea
                  id="cue-editor-mc"
                  rows={3}
                  value={selectedCue.mcCue}
                  onChange={(e) => onUpdateCueFields(selectedCue.id, { mcCue: e.target.value })}
                  placeholder="Host intro lines, crowd cues, guest pronunciations..."
                  className="mt-1.5 w-full resize-y rounded-lg border border-slate-700/85 bg-[#080B12] px-3 py-2 text-xs sm:text-[13px] leading-relaxed text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none focus:ring-1 focus:ring-cyan-400"
                />
              </div>

              <div>
                <label
                  htmlFor="cue-editor-video"
                  className="flex items-center gap-1.5 text-xs font-semibold text-emerald-300"
                >
                  <Video className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Videographer Shot Note</span>
                </label>
                <textarea
                  id="cue-editor-video"
                  rows={3}
                  value={selectedCue.videographerNote}
                  onChange={(e) =>
                    onUpdateCueFields(selectedCue.id, { videographerNote: e.target.value })
                  }
                  placeholder="Camera framing, crowd B-roll, handover close-ups..."
                  className="mt-1.5 w-full resize-y rounded-lg border border-slate-700/85 bg-[#080B12] px-3 py-2 text-xs sm:text-[13px] leading-relaxed text-slate-100 placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none focus:ring-1 focus:ring-emerald-400"
                />
              </div>
            </div>
          </div>

          {/* Footer: Duplicate / Delete + Quick Cue Stepper */}
          <div className="space-y-2 border-t border-slate-800/90 px-4 py-3 sm:px-5">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onDuplicateCue(selectedCue.id)}
                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg border border-slate-700/85 bg-[#121826] px-3 py-2 text-xs font-semibold text-slate-100 transition-colors hover:border-cyan-500/60 hover:text-cyan-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
              >
                <Copy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Duplicate Cue</span>
              </button>

              <button
                type="button"
                onClick={() => onDeleteCue(selectedCue.id)}
                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg border border-rose-500/35 bg-rose-950/25 px-3 py-2 text-xs font-semibold text-rose-200 transition-colors hover:border-rose-400/70 hover:bg-rose-950/45 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-400"
              >
                <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Delete Cue</span>
              </button>
            </div>

            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                disabled={!hasPrev}
                onClick={() => onSelectCueByOffset(-1)}
                className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1 rounded-lg border border-slate-800/90 bg-[#0B0F17] px-2.5 py-1.5 text-[11px] font-semibold text-slate-300 transition-colors hover:border-slate-700 hover:text-white disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
              >
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Previous</span>
              </button>

              <button
                type="button"
                disabled={!hasNext}
                onClick={() => onSelectCueByOffset(1)}
                className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1 rounded-lg border border-slate-800/90 bg-[#0B0F17] px-2.5 py-1.5 text-[11px] font-semibold text-slate-300 transition-colors hover:border-slate-700 hover:text-white disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
              >
                <span>Next</span>
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </>
      ) : (
        <div className="flex-1 overflow-y-auto px-4 py-8 text-center">
          <p className="text-sm font-semibold text-slate-200">No cue selected</p>
          <p className="mt-1 text-xs text-slate-400">
            Add a cue or select any segment from the timeline to edit it here.
          </p>
        </div>
      )}
    </div>
  );

  if (isDesktop) {
    return (
      <aside
        aria-label={mode === 'disruption' ? 'Crew Recovery Pack' : 'Cue Editor'}
        className="w-[390px] xl:w-[420px] shrink-0 print:hidden"
      >
        <div className="sticky top-[76px] flex max-h-[calc(100vh-96px)] flex-col overflow-hidden rounded-xl border border-slate-800/90 bg-[#0D121C]">
          {panelBody}
        </div>
      </aside>
    );
  }

  return (
    <div className="fixed inset-0 z-50 print:hidden" role="dialog" aria-modal="true">
      <button
        type="button"
        aria-label="Dismiss panel backdrop"
        onClick={onClose}
        className="fixed inset-0 bg-black/75"
      />
      <div className="fixed inset-x-0 bottom-0 z-10 flex max-h-[88vh] flex-col overflow-hidden rounded-t-2xl border-t border-x border-slate-700/80 bg-[#0D121C] shadow-2xl">
        <div className="flex shrink-0 justify-center pt-2.5 pb-1">
          <div className="h-1 w-10 rounded-full bg-slate-700" aria-hidden="true" />
        </div>
        {panelBody}
      </div>
    </div>
  );
}
