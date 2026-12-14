import { PanelRightOpen, Plus, Sparkles } from 'lucide-react';
import { CrewRoleFilter, DrawerMode, EventTimingSummary, RunSheetEvent } from '../types/runsheet';
import { formatTimeWithDayOffset } from '../utils/schedule';
import { ExportPrintMenu } from './ExportPrintMenu';

interface TimelineSummaryStripProps {
  event: RunSheetEvent;
  summary: EventTimingSummary;
  drawerMode: DrawerMode;
  roleFilter: CrewRoleFilter;
  hasActiveDisruption: boolean;
  onAddCue: () => void;
  onOpenSmartImport: () => void;
  onOpenEditor: () => void;
  onOpenRecoveryPack: () => void;
  onDownloadMarkdown: () => void;
  onPrintRunSheet: () => void;
}

export function TimelineSummaryStrip({
  event,
  summary,
  drawerMode,
  roleFilter,
  hasActiveDisruption,
  onAddCue,
  onOpenSmartImport,
  onOpenEditor,
  onOpenRecoveryPack,
  onDownloadMarkdown,
  onPrintRunSheet,
}: TimelineSummaryStripProps) {
  const bufferLabel = summary.isOverHardStop
    ? `${Math.abs(summary.bufferMinutes)}m over hard stop`
    : `${summary.bufferMinutes}m buffer`;

  return (
    <section
      aria-label="Event schedule summary"
      className="rounded-xl border border-slate-800/90 bg-[#0E131D] px-4 py-3.5 sm:px-5 sm:py-4"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-lg sm:text-xl font-bold tracking-tight text-slate-50 leading-snug text-balance">
            {event.title.trim() || 'Untitled Event'}
          </h1>
          <p className="mt-0.5 text-xs sm:text-[13px] text-slate-400 truncate">
            {event.venue.trim() || 'Venue not specified'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {hasActiveDisruption && drawerMode !== 'disruption' && (
            <button
              type="button"
              onClick={onOpenRecoveryPack}
              className="inline-flex min-h-[44px] sm:min-h-[40px] items-center gap-1.5 rounded-lg border border-red-500/60 bg-red-500/18 px-3 py-2 text-xs font-bold text-red-100 transition-colors hover:border-red-400 hover:bg-red-500/28 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400"
            >
              <span
                aria-hidden="true"
                className="h-2 w-2 rounded-full bg-red-400 animate-broadcast-pulse shrink-0"
              />
              <span>Recovery Pack</span>
            </button>
          )}

          <ExportPrintMenu
            roleFilter={roleFilter}
            onDownloadMarkdown={onDownloadMarkdown}
            onPrintRunSheet={onPrintRunSheet}
          />

          <button
            type="button"
            onClick={onOpenSmartImport}
            className="inline-flex min-h-[44px] sm:min-h-[40px] items-center gap-1.5 rounded-lg border border-indigo-400/50 bg-indigo-500/15 px-3.5 py-2 text-xs font-bold text-indigo-200 transition-colors hover:border-indigo-300/80 hover:bg-indigo-500/25 hover:text-white whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-400"
          >
            <Sparkles className="h-3.5 w-3.5 text-indigo-300 shrink-0" aria-hidden="true" />
            <span>Smart Import</span>
          </button>

          <button
            type="button"
            onClick={onAddCue}
            className="inline-flex min-h-[44px] sm:min-h-[40px] items-center gap-1.5 rounded-lg border border-cyan-500/50 bg-cyan-500/15 px-3.5 py-2 text-xs font-bold text-cyan-200 transition-colors hover:border-cyan-400/80 hover:bg-cyan-500/25 hover:text-white whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
          >
            <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Add Cue</span>
          </button>

          {drawerMode === 'closed' && summary.totalSegments > 0 && (
            <button
              type="button"
              onClick={onOpenEditor}
              className="hidden lg:inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-700/80 bg-[#141B29] px-3.5 py-2 text-xs font-semibold text-slate-200 transition-colors hover:border-cyan-500/50 hover:text-cyan-200 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
            >
              <PanelRightOpen className="h-4 w-4 text-cyan-400" aria-hidden="true" />
              <span>Open Editor</span>
            </button>
          )}
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-slate-800/80 pt-3 text-xs sm:text-[13px] text-slate-300">
        <div className="flex items-center gap-1.5 whitespace-nowrap">
          <span className="text-slate-400">Window</span>
          <span className="tabular-clock font-semibold text-slate-100">
            {summary.startTime} –{' '}
            {formatTimeWithDayOffset(summary.projectedEndTime, summary.projectedEndDayOffset)}
          </span>
          <span className="tabular-clock text-slate-400">({summary.totalDurationMinutes} min)</span>
        </div>

        <span aria-hidden="true" className="text-slate-700">
          ·
        </span>

        <div className="flex items-center gap-1.5 whitespace-nowrap">
          <span className="tabular-clock font-semibold text-slate-100">
            {summary.totalSegments}
          </span>
          <span className="text-slate-400">
            {summary.totalSegments === 1 ? 'segment' : 'segments'}
          </span>
          {summary.cutSegments > 0 && (
            <span className="text-slate-500">({summary.cutSegments} cut)</span>
          )}
        </div>

        <span aria-hidden="true" className="text-slate-700">
          ·
        </span>

        <div className="flex items-center gap-1.5 whitespace-nowrap">
          <span className="text-slate-400">Venue Hard Stop</span>
          <span className="tabular-clock font-semibold text-amber-300">
            {summary.hardStopTime}
          </span>
          <span
            className={`tabular-clock font-medium ${
              summary.isOverHardStop ? 'text-rose-400' : 'text-emerald-400'
            }`}
          >
            ({bufferLabel})
          </span>
        </div>
      </div>
    </section>
  );
}
