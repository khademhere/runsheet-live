import { useEffect } from 'react';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Clock,
  Mic,
  SlidersHorizontal,
  Video,
  X,
} from 'lucide-react';
import { ComputedCue, DrawerMode } from '../types/runsheet';
import { StatusBadge } from './StatusBadge';

interface SidePanelProps {
  mode: DrawerMode;
  selectedCue: ComputedCue | null;
  totalCues: number;
  hardStopTime: string;
  onClose: () => void;
  onSelectCueByOffset: (offset: -1 | 1) => void;
  onReturnToCue: () => void;
}

export function SidePanel({
  mode,
  selectedCue,
  totalCues,
  hardStopTime,
  onClose,
  onSelectCueByOffset,
  onReturnToCue,
}: SidePanelProps) {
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
    if (!isOpen || typeof window === 'undefined' || window.innerWidth >= 1024) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen]);

  if (!isOpen) {
    return null;
  }

  const cueIndex = selectedCue?.index ?? 0;
  const hasPrev = cueIndex > 1;
  const hasNext = cueIndex > 0 && cueIndex < totalCues;

  const panelBody =
    mode === 'disruption' ? (
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="flex items-center justify-between gap-3 border-b border-slate-800/90 px-4 py-3.5 sm:px-5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-amber-500/40 bg-amber-500/15 text-amber-300 shrink-0">
              <AlertTriangle className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-slate-100 truncate">Disruption Console</h2>
              <p className="text-[11px] text-slate-400 truncate">Backstage recovery workspace</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close disruption panel"
            className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-slate-800 bg-[#121825] text-slate-300 transition-colors hover:border-slate-700 hover:text-white cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400 shrink-0"
          >
            <X className="h-4.5 w-4.5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-5">
          <div className="rounded-xl border border-amber-500/30 bg-amber-950/15 p-5">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-amber-500/35 bg-amber-500/10 text-amber-300">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3 className="mt-4 text-base font-bold text-slate-50">
              Disruption Console coming next
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">
              This panel is reserved for live backstage recovery controls—delay recalculation,
              hard-stop protection before{' '}
              <span className="tabular-clock font-semibold text-amber-300">{hardStopTime}</span>,
              and rapid crew alert packs.
            </p>
            <p className="mt-3 text-xs leading-relaxed text-slate-400">
              In this foundation step, you can inspect any cue card and switch between the three
              preloaded campus run-sheets.
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2.5 border-t border-slate-800/90 px-4 py-3 sm:px-5">
          {selectedCue ? (
            <button
              type="button"
              onClick={onReturnToCue}
              className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-lg border border-slate-700/80 bg-[#131B29] px-4 py-2 text-xs font-semibold text-slate-100 transition-colors hover:border-cyan-500/50 hover:text-cyan-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
            >
              Back to Cue Inspector
            </button>
          ) : null}
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-slate-800 bg-[#0B0F17] px-4 py-2 text-xs font-semibold text-slate-300 transition-colors hover:border-slate-700 hover:text-slate-100 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
          >
            Close
          </button>
        </div>
      </div>
    ) : selectedCue ? (
      <div className="flex min-h-0 flex-1 flex-col">
        {/* Inspector Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-800/90 px-4 py-3.5 sm:px-5">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="tabular-clock text-xs font-semibold text-slate-400 whitespace-nowrap">
              Cue {String(selectedCue.index).padStart(2, '0')} of{' '}
              {String(totalCues).padStart(2, '0')}
            </span>
            <StatusBadge status={selectedCue.status} size="md" />
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close cue inspector"
            className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-slate-800 bg-[#121825] text-slate-300 transition-colors hover:border-slate-700 hover:text-white cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400 shrink-0"
          >
            <X className="h-4.5 w-4.5" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Inspector Body */}
        <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-5 sm:py-5 space-y-5">
          <div>
            <h2
              className={`text-lg font-bold leading-snug tracking-tight ${
                selectedCue.status === 'CUT'
                  ? 'text-slate-400 line-through decoration-slate-500'
                  : 'text-slate-50'
              }`}
            >
              {selectedCue.title}
            </h2>

            <div className="mt-3 flex flex-wrap items-center gap-2.5">
              <div className="inline-flex items-center gap-2 rounded-lg border border-slate-800 bg-[#080B12] px-3 py-1.5">
                <Clock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                <span className="tabular-clock text-sm font-bold text-slate-100">
                  {selectedCue.status === 'CUT'
                    ? `Cut @ ${selectedCue.startTime}`
                    : `${selectedCue.startTime} – ${selectedCue.endTime}`}
                </span>
              </div>

              <span className="tabular-clock inline-flex items-center rounded-lg border border-slate-800 bg-[#111724] px-3 py-1.5 text-xs font-semibold text-slate-200">
                {selectedCue.durationMinutes} min
              </span>
            </div>
          </div>

          {/* Full Role Notes */}
          <div className="divide-y divide-slate-800/85 border-t border-slate-800/85">
            <div className="py-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
                <SlidersHorizontal className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Stage &amp; AV Note</span>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-slate-200">
                {selectedCue.stageAvNote}
              </p>
            </div>

            <div className="py-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-cyan-300">
                <Mic className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>MC Cue</span>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-slate-200">{selectedCue.mcCue}</p>
            </div>

            <div className="pt-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300">
                <Video className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Videographer Shot Note</span>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-slate-200">
                {selectedCue.videographerNote}
              </p>
            </div>
          </div>
        </div>

        {/* Footer Prev / Next Cue Stepper */}
        <div className="flex items-center justify-between gap-2.5 border-t border-slate-800/90 px-4 py-3 sm:px-5">
          <button
            type="button"
            disabled={!hasPrev}
            onClick={() => onSelectCueByOffset(-1)}
            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-800 bg-[#111724] px-3 py-2 text-xs font-semibold text-slate-200 transition-colors hover:border-slate-700 hover:text-white disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            <span>Previous Cue</span>
          </button>

          <button
            type="button"
            disabled={!hasNext}
            onClick={() => onSelectCueByOffset(1)}
            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-800 bg-[#111724] px-3 py-2 text-xs font-semibold text-slate-200 transition-colors hover:border-slate-700 hover:text-white disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
          >
            <span>Next Cue</span>
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    ) : null;

  return (
    <>
      {/* Desktop Sticky Right Side Panel */}
      <aside
        aria-label={mode === 'disruption' ? 'Disruption Console' : 'Cue Inspector'}
        className="hidden lg:block w-[390px] xl:w-[420px] shrink-0"
      >
        <div className="sticky top-[76px] flex max-h-[calc(100vh-96px)] flex-col overflow-hidden rounded-xl border border-slate-800/90 bg-[#0D121C]">
          {panelBody}
        </div>
      </aside>

      {/* Mobile & Tablet Slide-Up Sheet */}
      <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true">
        <button
          type="button"
          aria-label="Dismiss panel backdrop"
          onClick={onClose}
          className="fixed inset-0 bg-black/75"
        />
        <div className="fixed inset-x-0 bottom-0 z-10 flex max-h-[84vh] flex-col overflow-hidden rounded-t-2xl border-t border-x border-slate-700/80 bg-[#0D121C] shadow-2xl">
          <div className="flex shrink-0 justify-center pt-2.5 pb-1">
            <div className="h-1 w-10 rounded-full bg-slate-700" aria-hidden="true" />
          </div>
          {panelBody}
        </div>
      </div>
    </>
  );
}
