import { useEffect, useState } from 'react';
import {
  Check,
  Clock,
  Compass,
  Plus,
  RotateCcw,
  Settings,
  ShieldAlert,
  Target,
  Trash2,
  X,
} from 'lucide-react';
import { EventTimingSummary, RunSheetEvent } from '../types/runsheet';
import { formatTimeWithDayOffset } from '../utils/schedule';

interface EventSettingsModalProps {
  isOpen: boolean;
  event: RunSheetEvent;
  summary: EventTimingSummary;
  totalEventsCount: number;
  onClose: () => void;
  onUpdateSettings: (
    patch: Partial<Pick<RunSheetEvent, 'title' | 'venue' | 'startTime' | 'hardStopTime'>>
  ) => void;
  onSetBaseline: () => void;
  onCreateBlankEvent: () => void;
  onDeleteEvent: () => void;
  onResetAllDemos: () => void;
  onReopenQuickTour: () => void;
}

export function EventSettingsModal({
  isOpen,
  event,
  summary,
  totalEventsCount,
  onClose,
  onUpdateSettings,
  onSetBaseline,
  onCreateBlankEvent,
  onDeleteEvent,
  onResetAllDemos,
  onReopenQuickTour,
}: EventSettingsModalProps) {
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [confirmingReset, setConfirmingReset] = useState(false);
  const [baselineSavedFeedback, setBaselineSavedFeedback] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setConfirmingDelete(false);
      setConfirmingReset(false);
      setBaselineSavedFeedback(false);
      return;
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const canDeleteEvent = totalEventsCount > 1;

  const handleSetBaselineClick = () => {
    onSetBaseline();
    setBaselineSavedFeedback(true);
    window.setTimeout(() => setBaselineSavedFeedback(false), 2200);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="event-settings-modal-title"
    >
      <button
        type="button"
        aria-label="Close event settings backdrop"
        onClick={onClose}
        className="fixed inset-0 bg-black/75"
      />

      <div className="relative z-10 flex max-h-[90vh] w-full sm:max-w-lg flex-col overflow-hidden rounded-t-2xl sm:rounded-2xl border border-slate-700/85 bg-[#0D121C] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-800/90 px-5 py-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-700/80 bg-[#141C2B] text-cyan-300 shrink-0">
              <Settings className="h-4.5 w-4.5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2
                id="event-settings-modal-title"
                className="text-base font-bold text-slate-50 truncate"
              >
                Event &amp; Venue Settings
              </h2>
              <p className="text-xs text-slate-400 truncate">
                Changes recalculate the live timeline immediately
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close event settings"
            className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-slate-800 bg-[#121825] text-slate-300 transition-colors hover:border-slate-700 hover:text-white cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400 shrink-0"
          >
            <X className="h-4.5 w-4.5" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          {/* Event Identity */}
          <div className="space-y-3.5">
            <div>
              <label
                htmlFor="settings-event-title"
                className="block text-xs font-semibold text-slate-300"
              >
                Event Title
              </label>
              <input
                id="settings-event-title"
                type="text"
                value={event.title}
                onChange={(e) => onUpdateSettings({ title: e.target.value })}
                placeholder="e.g., DIU Cultural Night — Evening Showcase"
                className="mt-1.5 h-11 w-full rounded-lg border border-slate-700/85 bg-[#080B12] px-3 text-sm font-medium text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none focus:ring-1 focus:ring-cyan-400"
              />
            </div>

            <div>
              <label
                htmlFor="settings-event-venue"
                className="block text-xs font-semibold text-slate-300"
              >
                Venue / Auditorium
              </label>
              <input
                id="settings-event-venue"
                type="text"
                value={event.venue}
                onChange={(e) => onUpdateSettings({ venue: e.target.value })}
                placeholder="e.g., DIU Auditorium, Daffodil Smart City"
                className="mt-1.5 h-11 w-full rounded-lg border border-slate-700/85 bg-[#080B12] px-3 text-sm text-slate-200 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none focus:ring-1 focus:ring-cyan-400"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="settings-start-time"
                  className="flex items-center gap-1.5 text-xs font-semibold text-slate-300"
                >
                  <Clock className="h-3.5 w-3.5 text-cyan-400" aria-hidden="true" />
                  <span>Event Start Time</span>
                </label>
                <input
                  id="settings-start-time"
                  type="time"
                  value={event.startTime}
                  onChange={(e) => {
                    if (e.target.value) {
                      onUpdateSettings({ startTime: e.target.value });
                    }
                  }}
                  className="tabular-clock mt-1.5 h-11 w-full rounded-lg border border-slate-700/85 bg-[#080B12] px-3 text-sm font-semibold text-slate-100 focus:border-cyan-400 focus:outline-none focus:ring-1 focus:ring-cyan-400"
                />
              </div>

              <div>
                <label
                  htmlFor="settings-hard-stop-time"
                  className="flex items-center gap-1.5 text-xs font-semibold text-slate-300"
                >
                  <ShieldAlert className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                  <span>Venue Hard-Stop Time</span>
                </label>
                <input
                  id="settings-hard-stop-time"
                  type="time"
                  value={event.hardStopTime}
                  onChange={(e) => {
                    if (e.target.value) {
                      onUpdateSettings({ hardStopTime: e.target.value });
                    }
                  }}
                  className="tabular-clock mt-1.5 h-11 w-full rounded-lg border border-slate-700/85 bg-[#080B12] px-3 text-sm font-semibold text-amber-300 focus:border-amber-400 focus:outline-none focus:ring-1 focus:ring-amber-400"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#090D15] px-3 py-2 text-xs text-slate-400">
              <span>
                Projected finish:{' '}
                <span
                  className={`tabular-clock font-semibold ${
                    summary.isOverHardStop ? 'text-red-300' : 'text-slate-100'
                  }`}
                >
                  {formatTimeWithDayOffset(summary.projectedEndTime, summary.projectedEndDayOffset)}
                </span>
              </span>
              <span className="tabular-clock">
                Total active: <strong className="text-slate-200">{summary.totalDurationMinutes}m</strong>
              </span>
            </div>
          </div>

          {/* Schedule Baseline & Event Management */}
          <div className="space-y-2.5 border-t border-slate-800/85 pt-4">
            <div className="flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                onClick={handleSetBaselineClick}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/12 px-3.5 py-2 text-xs font-semibold text-emerald-200 transition-colors hover:border-emerald-400/70 hover:bg-emerald-500/20 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400"
              >
                {baselineSavedFeedback ? (
                  <>
                    <Check className="h-4 w-4 text-emerald-300 shrink-0" aria-hidden="true" />
                    <span>Baseline Locked (On Time)</span>
                  </>
                ) : (
                  <>
                    <Target className="h-4 w-4 text-emerald-300 shrink-0" aria-hidden="true" />
                    <span>Set Current Schedule as Baseline</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  onCreateBlankEvent();
                  onClose();
                }}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-cyan-500/45 bg-cyan-500/12 px-3.5 py-2 text-xs font-semibold text-cyan-200 transition-colors hover:border-cyan-400/70 hover:bg-cyan-500/20 whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
              >
                <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>New Blank Event</span>
              </button>
            </div>

            {/* Delete Current Event */}
            <div className="pt-1">
              {confirmingDelete ? (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-500/45 bg-red-950/30 px-3 py-2.5">
                  <span className="text-xs font-medium text-red-200">
                    Delete &ldquo;{event.title || 'this event'}&rdquo;?
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmingDelete(false)}
                      className="inline-flex min-h-[36px] items-center rounded-md border border-slate-700 bg-[#121825] px-3 py-1 text-xs font-semibold text-slate-300 hover:text-white cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteEvent();
                        setConfirmingDelete(false);
                        onClose();
                      }}
                      className="inline-flex min-h-[36px] items-center rounded-md border border-red-500/70 bg-red-600 px-3 py-1 text-xs font-bold text-white hover:bg-red-500 cursor-pointer"
                    >
                      Confirm Delete
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={!canDeleteEvent}
                  onClick={() => {
                    setConfirmingReset(false);
                    setConfirmingDelete(true);
                  }}
                  className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg border border-slate-800 bg-[#101521] px-3.5 py-2 text-xs font-semibold text-rose-300 transition-colors hover:border-rose-500/50 hover:bg-rose-950/25 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-400"
                >
                  <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    {canDeleteEvent ? 'Delete This Event' : 'Delete Event (Need 2+ Events)'}
                  </span>
                </button>
              )}
            </div>
          </div>

          {/* Separated Factory Reset Section */}
          <div className="border-t border-slate-800/90 pt-4">
            <div className="rounded-xl border border-slate-800 bg-[#090D15] p-3.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-bold text-slate-200">Preloaded Campus Demos</h3>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    Restore all 3 original campus run-sheets to their clean factory defaults.
                  </p>
                </div>
              </div>

              {confirmingReset ? (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-500/45 bg-amber-950/25 px-3 py-2">
                  <span className="text-xs font-medium text-amber-200">
                    Reset all events and timers?
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmingReset(false)}
                      className="inline-flex min-h-[36px] items-center rounded-md border border-slate-700 bg-[#121825] px-3 py-1 text-xs font-semibold text-slate-300 hover:text-white cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onResetAllDemos();
                        setConfirmingReset(false);
                        onClose();
                      }}
                      className="inline-flex min-h-[36px] items-center rounded-md border border-amber-500/70 bg-amber-600 px-3 py-1 text-xs font-bold text-white hover:bg-amber-500 cursor-pointer"
                    >
                      Confirm Reset
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setConfirmingDelete(false);
                    setConfirmingReset(true);
                  }}
                  className="mt-3 inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-lg border border-slate-700/80 bg-[#121826] px-3.5 py-2 text-xs font-semibold text-slate-200 transition-colors hover:border-amber-500/50 hover:text-amber-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
                >
                  <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Reset Preloaded Demos</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  onReopenQuickTour();
                  onClose();
                }}
                className="mt-2 inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg border border-cyan-500/35 bg-cyan-500/10 px-3.5 py-2 text-xs font-semibold text-cyan-200 transition-colors hover:border-cyan-400/60 hover:bg-cyan-500/20 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
              >
                <Compass className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Reopen Quick Demo Tour</span>
              </button>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex justify-end border-t border-slate-800/90 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-[42px] items-center justify-center rounded-lg border border-slate-700 bg-[#141C2B] px-5 py-2 text-xs font-semibold text-slate-100 transition-colors hover:border-cyan-500/50 hover:text-white cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
