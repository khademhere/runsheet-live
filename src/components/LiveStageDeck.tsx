import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Mic,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Video,
} from 'lucide-react';
import {
  ComputedCue,
  CountdownDisplay,
  CrewRoleFilter,
  EventTimingSummary,
} from '../types/runsheet';
import { getCueNoteForRole, getRoleOption } from '../utils/crewTools';
import { StatusBadge } from './StatusBadge';

interface LiveStageDeckProps {
  onAirCue: ComputedCue | null;
  nextUpCue: ComputedCue | null;
  countdown: CountdownDisplay | null;
  isPaused: boolean;
  summary: EventTimingSummary;
  roleFilter: CrewRoleFilter;
  onAdjustDuration: (deltaMinutes: number) => void;
  onFinishNow: () => void;
  onTogglePause: () => void;
  onSelectCue: (cueId: string) => void;
  onResetEvent: () => void;
}

const SPOTLIGHT_STYLES: Record<
  Exclude<CrewRoleFilter, 'all'>,
  { box: string; label: string; icon: string }
> = {
  mc: {
    box: 'border-cyan-400/40 bg-cyan-950/30',
    label: 'text-cyan-300',
    icon: 'text-cyan-300',
  },
  av: {
    box: 'border-amber-400/40 bg-amber-950/30',
    label: 'text-amber-300',
    icon: 'text-amber-300',
  },
  video: {
    box: 'border-violet-400/45 bg-violet-950/30',
    label: 'text-violet-300',
    icon: 'text-violet-300',
  },
};

export function LiveStageDeck({
  onAirCue,
  nextUpCue,
  countdown,
  isPaused,
  summary,
  roleFilter,
  onAdjustDuration,
  onFinishNow,
  onTogglePause,
  onSelectCue,
  onResetEvent,
}: LiveStageDeckProps) {
  if (!onAirCue || !countdown) {
    return (
      <section
        aria-label="Live stage deck"
        className="rounded-xl border border-slate-800/90 bg-[#0D131D] p-4 sm:p-5"
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-emerald-500/35 bg-emerald-500/12 text-emerald-300 shrink-0">
              <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-50">
                All Segments Complete
              </h2>
              <p className="mt-0.5 text-xs sm:text-sm text-slate-400">
                Show wrapped at{' '}
                <span className="tabular-clock font-semibold text-slate-200">
                  {summary.projectedEndTime}
                </span>{' '}
                ({summary.completedSegments} of {summary.activeSegments} active segments completed).
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onResetEvent}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-slate-700 bg-[#141C2B] px-4 py-2 text-xs font-semibold text-slate-100 transition-colors hover:border-cyan-500/60 hover:text-cyan-200 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>Reset Demo Run</span>
          </button>
        </div>
      </section>
    );
  }

  const isOvertime = countdown.isOvertime;
  const canSubtract = onAirCue.durationMinutes > 1;

  return (
    <section
      aria-label="Live stage deck"
      className="grid grid-cols-1 gap-3.5 md:grid-cols-[minmax(0,1.45fr)_minmax(240px,1fr)]"
    >
      {/* Left / Main: Active ON AIR Banner */}
      <div
        className={`flex flex-col justify-between rounded-xl border p-4 sm:p-5 transition-colors ${
          isOvertime
            ? 'border-red-500/75 bg-gradient-to-br from-red-950/45 via-[#180E13] to-[#100D14] shadow-[0_0_24px_rgba(239,68,68,0.16)]'
            : 'border-emerald-500/45 bg-gradient-to-br from-emerald-950/35 via-[#0E161E] to-[#0C121B] shadow-[0_0_20px_rgba(16,185,129,0.1)]'
        }`}
      >
        {/* Top Metadata Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {isOvertime ? (
              <span className="inline-flex items-center gap-1.5 rounded-md border border-red-400/70 bg-red-500/20 px-2.5 py-1 text-xs font-bold tracking-wide text-red-200 whitespace-nowrap">
                <span
                  aria-hidden="true"
                  className="h-2 w-2 rounded-full bg-red-400 animate-broadcast-pulse"
                />
                ON AIR · OVERTIME
              </span>
            ) : (
              <StatusBadge status="ON AIR" size="md" />
            )}

            {isPaused && (
              <span className="inline-flex items-center rounded-md border border-amber-500/45 bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-200 whitespace-nowrap">
                PAUSED
              </span>
            )}

            <span className="tabular-clock text-xs sm:text-[13px] font-semibold text-slate-300 whitespace-nowrap">
              {onAirCue.startTime} – {onAirCue.endTime}
            </span>
            <span className="tabular-clock rounded-md border border-slate-700/80 bg-[#080B12]/80 px-2 py-0.5 text-[11px] font-medium text-slate-300 whitespace-nowrap">
              {onAirCue.durationMinutes} min
            </span>
          </div>

          <button
            type="button"
            onClick={onTogglePause}
            aria-pressed={isPaused}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-700/80 bg-[#0C121C]/90 px-3 py-1.5 text-xs font-semibold text-slate-200 transition-colors hover:border-slate-500 hover:text-white whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
          >
            {isPaused ? (
              <>
                <Play className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                <span>Resume Timer</span>
              </>
            ) : (
              <>
                <Pause className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                <span>Pause Timer</span>
              </>
            )}
          </button>
        </div>

        {/* Center: Active Title + Big Monospaced Countdown */}
        <div className="mt-3.5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <div className="text-[11px] font-medium text-slate-400">
              Cue {String(onAirCue.index).padStart(2, '0')} Live On Stage
            </div>
            <h2 className="mt-0.5 text-lg sm:text-xl font-bold tracking-tight text-slate-50 leading-snug text-balance">
              {onAirCue.title}
            </h2>
            {onAirCue.isPastHardStop && (
              <div className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-semibold text-red-300">
                <AlertTriangle className="h-3.5 w-3.5 text-amber-400 shrink-0" aria-hidden="true" />
                <span>Crosses {summary.hardStopTime} venue hard stop</span>
              </div>
            )}
          </div>

          <div
            className={`flex flex-col sm:items-end shrink-0 rounded-lg border px-3.5 py-2 ${
              isOvertime
                ? 'border-red-500/60 bg-red-950/50'
                : 'border-slate-800/90 bg-[#070A10]/90'
            }`}
            aria-label={
              isOvertime
                ? `Overtime ${countdown.display}`
                : `Remaining time ${countdown.display}`
            }
          >
            <span
              className={`text-[10px] font-bold tracking-wider uppercase ${
                isOvertime ? 'text-amber-300' : 'text-emerald-400/90'
              }`}
            >
              {isOvertime ? 'Overtime' : 'Remaining'}
            </span>
            <span
              className={`tabular-clock text-3xl sm:text-4xl font-bold leading-none tracking-tight mt-1 ${
                isOvertime ? 'text-red-300 animate-broadcast-pulse' : 'text-slate-50'
              }`}
            >
              {countdown.display}
            </span>
          </div>
        </div>

        {/* Role-Spotlighted Live Cue inside ON AIR Banner */}
        {roleFilter !== 'all' && (
          <div
            data-testid={`on-air-role-spotlight-${roleFilter}`}
            className={`mt-3.5 rounded-lg border px-3.5 py-2.5 ${SPOTLIGHT_STYLES[roleFilter].box}`}
          >
            <div className="flex items-center gap-1.5">
              {roleFilter === 'mc' && (
                <Mic className={`h-3.5 w-3.5 shrink-0 ${SPOTLIGHT_STYLES[roleFilter].icon}`} aria-hidden="true" />
              )}
              {roleFilter === 'av' && (
                <SlidersHorizontal
                  className={`h-3.5 w-3.5 shrink-0 ${SPOTLIGHT_STYLES[roleFilter].icon}`}
                  aria-hidden="true"
                />
              )}
              {roleFilter === 'video' && (
                <Video
                  className={`h-3.5 w-3.5 shrink-0 ${SPOTLIGHT_STYLES[roleFilter].icon}`}
                  aria-hidden="true"
                />
              )}
              <span
                className={`text-[10px] font-bold uppercase tracking-wider ${SPOTLIGHT_STYLES[roleFilter].label}`}
              >
                {getRoleOption(roleFilter).noteLabel} · On Air
              </span>
            </div>
            <p className="mt-1 text-sm sm:text-[15px] font-medium leading-relaxed text-slate-50">
              {getCueNoteForRole(onAirCue, roleFilter) || getRoleOption(roleFilter).emptyNoteText}
            </p>
          </div>
        )}

        {/* Bottom: Thumb-Friendly Live Stage Control Buttons */}
        <div className="mt-4 grid grid-cols-3 gap-2 sm:flex sm:items-center sm:gap-2.5">
          <button
            type="button"
            onClick={() => onAdjustDuration(-5)}
            disabled={!canSubtract}
            className="inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-lg border border-slate-700/90 bg-[#121926] px-3.5 py-2.5 text-sm font-bold text-slate-100 transition-colors hover:border-cyan-500/60 hover:bg-[#162032] disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
          >
            <Minus className="h-4 w-4 text-cyan-300 shrink-0" aria-hidden="true" />
            <span className="tabular-clock">-5m</span>
          </button>

          <button
            type="button"
            onClick={() => onAdjustDuration(5)}
            className="inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-lg border border-amber-500/45 bg-amber-500/12 px-3.5 py-2.5 text-sm font-bold text-amber-200 transition-colors hover:border-amber-400/75 hover:bg-amber-500/20 whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
          >
            <Plus className="h-4 w-4 text-amber-300 shrink-0" aria-hidden="true" />
            <span className="tabular-clock">+5m</span>
          </button>

          <button
            type="button"
            onClick={onFinishNow}
            className="inline-flex min-h-[46px] sm:flex-1 items-center justify-center gap-2 rounded-lg border border-emerald-400/60 bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-emerald-500 whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300"
          >
            <span>Finish Now</span>
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Right / Secondary: Compact NEXT UP Preview Card */}
      <div className="flex flex-col justify-between rounded-xl border border-cyan-500/30 bg-[#0C1420] p-4 sm:p-5">
        {nextUpCue ? (
          <>
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <StatusBadge status="NEXT UP" size="md" />
                <div className="flex items-center gap-1.5 text-xs text-slate-300 whitespace-nowrap">
                  <Clock className="h-3.5 w-3.5 text-cyan-400 shrink-0" aria-hidden="true" />
                  <span className="tabular-clock font-bold text-cyan-200">
                    Starts {nextUpCue.startTime}
                  </span>
                  <span className="text-slate-600" aria-hidden="true">
                    ·
                  </span>
                  <span className="tabular-clock text-slate-400">
                    {nextUpCue.durationMinutes} min
                  </span>
                </div>
              </div>

              <h3 className="mt-3 text-base font-bold text-slate-50 leading-snug">
                {nextUpCue.title}
              </h3>

              {nextUpCue.isPastHardStop && (
                <div className="mt-1.5 inline-flex items-center gap-1 rounded border border-red-500/50 bg-red-950/50 px-2 py-0.5 text-[11px] font-semibold text-red-200">
                  <AlertTriangle className="h-3 w-3 text-amber-300 shrink-0" aria-hidden="true" />
                  <span>PAST HARD STOP</span>
                </div>
              )}

              {roleFilter !== 'all' ? (
                <div
                  data-testid={`next-up-role-spotlight-${roleFilter}`}
                  className={`mt-3 rounded-lg border px-3 py-2.5 ${SPOTLIGHT_STYLES[roleFilter].box}`}
                >
                  <div className="flex items-center gap-1.5">
                    {roleFilter === 'mc' && (
                      <Mic
                        className={`h-3.5 w-3.5 shrink-0 ${SPOTLIGHT_STYLES[roleFilter].icon}`}
                        aria-hidden="true"
                      />
                    )}
                    {roleFilter === 'av' && (
                      <SlidersHorizontal
                        className={`h-3.5 w-3.5 shrink-0 ${SPOTLIGHT_STYLES[roleFilter].icon}`}
                        aria-hidden="true"
                      />
                    )}
                    {roleFilter === 'video' && (
                      <Video
                        className={`h-3.5 w-3.5 shrink-0 ${SPOTLIGHT_STYLES[roleFilter].icon}`}
                        aria-hidden="true"
                      />
                    )}
                    <span
                      className={`text-[10px] font-bold uppercase tracking-wider ${SPOTLIGHT_STYLES[roleFilter].label}`}
                    >
                      {getRoleOption(roleFilter).noteLabel}
                    </span>
                  </div>
                  <p className="mt-1 text-xs sm:text-[13px] font-medium leading-relaxed text-slate-100">
                    {getCueNoteForRole(nextUpCue, roleFilter) ||
                      getRoleOption(roleFilter).emptyNoteText}
                  </p>
                </div>
              ) : (
                <div className="mt-3 space-y-2 border-t border-slate-800/80 pt-3 text-xs">
                  <div className="flex items-start gap-2">
                    <SlidersHorizontal
                      className="mt-0.5 h-3.5 w-3.5 text-amber-400/90 shrink-0"
                      aria-hidden="true"
                    />
                    <p className="text-slate-300 line-clamp-2 leading-relaxed">
                      {nextUpCue.stageAvNote}
                    </p>
                  </div>
                  <div className="flex items-start gap-2">
                    <Mic
                      className="mt-0.5 h-3.5 w-3.5 text-cyan-400/90 shrink-0"
                      aria-hidden="true"
                    />
                    <p className="text-slate-400 line-clamp-1 leading-relaxed">{nextUpCue.mcCue}</p>
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => onSelectCue(nextUpCue.id)}
              className="mt-3 inline-flex min-h-[40px] w-full items-center justify-center rounded-lg border border-slate-700/80 bg-[#111B2B] px-3 py-2 text-xs font-semibold text-cyan-200 transition-colors hover:border-cyan-400/60 hover:text-white cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
            >
              Inspect Next Cue
            </button>
          </>
        ) : (
          <div className="flex h-full flex-col justify-between">
            <div>
              <span className="inline-flex items-center rounded-md border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-xs font-semibold tracking-wide text-slate-200">
                FINAL SEGMENT
              </span>
              <h3 className="mt-3 text-base font-bold text-slate-100">Final Segment</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                No further active segments remain after this cue. Prepare house lights and venue
                clear-out before{' '}
                <span className="tabular-clock font-semibold text-amber-300">
                  {summary.hardStopTime}
                </span>
                .
              </p>
            </div>
            <div className="mt-4 border-t border-slate-800/80 pt-3 text-xs text-slate-400">
              Projected wrap:{' '}
              <span
                className={`tabular-clock font-semibold ${
                  summary.isOverHardStop ? 'text-red-300' : 'text-emerald-300'
                }`}
              >
                {summary.projectedEndTime}
              </span>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
