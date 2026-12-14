import { AlertTriangle, ChevronDown, Clock, HelpCircle, Radio, Settings } from 'lucide-react';
import { EventTimingSummary, RunSheetEvent, ScheduleDriftInfo } from '../types/runsheet';
import { formatTimeWithDayOffset } from '../utils/schedule';

interface TopBroadcastBarProps {
  events: RunSheetEvent[];
  activeEvent: RunSheetEvent;
  showClockText: string;
  demoMode: boolean;
  drift: ScheduleDriftInfo;
  summary: EventTimingSummary;
  isDisruptionConsoleOpen: boolean;
  hasActiveDisruption: boolean;
  isQuickTourVisible: boolean;
  onSelectEvent: (eventId: string) => void;
  onOpenEventSettings: () => void;
  onToggleQuickTour: () => void;
  onToggleDemoMode: () => void;
  onOpenDisruptionConsole: () => void;
}

const DRIFT_STYLES: Record<ScheduleDriftInfo['severity'], string> = {
  'on-time': 'border-emerald-500/35 bg-emerald-500/12 text-emerald-300',
  ahead: 'border-cyan-500/40 bg-cyan-500/12 text-cyan-200',
  'behind-warn': 'border-amber-500/50 bg-amber-500/15 text-amber-200',
  'behind-critical': 'border-red-500/65 bg-red-500/20 text-red-200',
};

const DRIFT_DOT_STYLES: Record<ScheduleDriftInfo['severity'], string> = {
  'on-time': 'bg-emerald-400',
  ahead: 'bg-cyan-400',
  'behind-warn': 'bg-amber-400',
  'behind-critical': 'bg-red-400 animate-broadcast-pulse',
};

export function TopBroadcastBar({
  events,
  activeEvent,
  showClockText,
  demoMode,
  drift,
  summary,
  isDisruptionConsoleOpen,
  hasActiveDisruption,
  isQuickTourVisible,
  onSelectEvent,
  onOpenEventSettings,
  onToggleQuickTour,
  onToggleDemoMode,
  onOpenDisruptionConsole,
}: TopBroadcastBarProps) {
  const isOverHardStop = summary.isOverHardStop;
  const projectedEndDisplay = formatTimeWithDayOffset(
    summary.projectedEndTime,
    summary.projectedEndDayOffset
  );

  return (
    <header className="sticky top-0 z-30 border-b border-slate-800/90 bg-[#0A0E16]/95 backdrop-blur-md">
      <div className="mx-auto max-w-[1440px] px-3 py-1.5 sm:px-5 lg:px-6 lg:py-2.5">
        {/* Desktop Single-Row Broadcast Desk */}
        <div className="hidden lg:flex items-center justify-between gap-2.5 xl:gap-3">
          {/* Left: Brand mark & Event Switcher */}
          <div className="flex items-center gap-2.5 xl:gap-3 min-w-0">
            <div className="flex items-center gap-2 shrink-0">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-700/80 bg-[#121927] text-emerald-400">
                <Radio className="h-4.5 w-4.5" aria-hidden="true" />
              </div>
              <div className="leading-tight">
                <div className="text-[15px] font-bold tracking-tight text-slate-50 whitespace-nowrap">
                  RunSheet Live
                </div>
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400 whitespace-nowrap">
                  <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  <span>Backstage Cue Desk</span>
                </div>
              </div>
            </div>

            <div className="h-7 w-px bg-slate-800 shrink-0" aria-hidden="true" />

            <div className="flex items-center gap-1.5 min-w-0 flex-1">
              <div className="relative min-w-[150px] max-w-[240px] xl:max-w-[290px] flex-1">
                <label htmlFor="event-switcher-desktop" className="sr-only">
                  Select campus event
                </label>
                <select
                  id="event-switcher-desktop"
                  aria-label="Select campus event"
                  value={activeEvent.id}
                  onChange={(e) => onSelectEvent(e.target.value)}
                  className="h-10 w-full appearance-none rounded-lg border border-slate-700/80 bg-[#111722] pl-3 pr-8 text-sm font-medium text-slate-100 transition-colors hover:border-slate-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400 truncate cursor-pointer"
                >
                  {events.map((ev) => (
                    <option key={ev.id} value={ev.id} className="bg-[#0F141E] text-slate-100">
                      {ev.title.trim() || 'Untitled Event'}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  aria-hidden="true"
                  className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                />
              </div>

              <button
                type="button"
                onClick={onOpenEventSettings}
                aria-label="Event Settings"
                title="Event & Venue Settings"
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-700/80 bg-[#111722] text-slate-300 transition-colors hover:border-cyan-500/60 hover:text-cyan-200 shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
              >
                <Settings className="h-4 w-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={onToggleQuickTour}
                aria-pressed={isQuickTourVisible}
                aria-label="Toggle Quick Demo Tour"
                title="Quick Demo Tour (30-Second Walkthrough)"
                className={`inline-flex h-10 w-10 items-center justify-center rounded-lg border transition-colors shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400 ${
                  isQuickTourVisible
                    ? 'border-cyan-400/60 bg-cyan-500/15 text-cyan-200'
                    : 'border-slate-700/80 bg-[#111722] text-slate-400 hover:border-cyan-500/50 hover:text-cyan-200'
                }`}
              >
                <HelpCircle className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Right: Live Clock + Unmistakable SIMULATED/LIVE Mode Badge + Demo Toggle + Drift + Hard Stop + Disruption CTA */}
          <div className="flex items-center gap-2 shrink-0">
            <div
              className={`flex items-center gap-2 rounded-lg border px-2.5 py-1 transition-colors ${
                demoMode
                  ? 'border-amber-500/40 bg-[#0B101A]'
                  : 'border-emerald-500/35 bg-[#070B10]'
              }`}
            >
              <div
                className="flex items-center gap-2"
                aria-label={`Show clock ${showClockText}${demoMode ? ' simulated clock' : ' live clock'}`}
              >
                <Clock
                  className={`h-4 w-4 shrink-0 ${demoMode ? 'text-amber-300' : 'text-emerald-400'}`}
                  aria-hidden="true"
                />
                <span className="tabular-clock text-base xl:text-lg font-bold tracking-wider text-slate-50 whitespace-nowrap">
                  {showClockText}
                </span>
                {demoMode ? (
                  <span
                    data-testid="clock-mode-badge"
                    className="rounded border border-amber-400/55 bg-amber-500/18 px-1.5 py-0.5 text-[10px] font-bold tracking-wider text-amber-200 whitespace-nowrap"
                  >
                    SIMULATED CLOCK
                  </span>
                ) : (
                  <span
                    data-testid="clock-mode-badge"
                    className="inline-flex items-center gap-1 rounded border border-emerald-500/45 bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold tracking-wider text-emerald-200 whitespace-nowrap"
                  >
                    <span
                      aria-hidden="true"
                      className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-broadcast-pulse"
                    />
                    LIVE CLOCK
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={onToggleDemoMode}
                aria-pressed={demoMode}
                aria-label="Toggle Demo Mode simulated clock"
                className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400 ${
                  demoMode
                    ? 'border-cyan-400/60 bg-cyan-500/18 text-cyan-100 hover:bg-cyan-500/28'
                    : 'border-slate-700/80 bg-[#121825] text-slate-300 hover:text-white hover:border-slate-500'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`h-1.5 w-1.5 rounded-full ${
                    demoMode ? 'bg-cyan-300' : 'bg-slate-500'
                  }`}
                />
                <span>Demo Mode</span>
              </button>
            </div>

            <span
              data-testid="schedule-drift-badge"
              className={`tabular-clock inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 ${DRIFT_STYLES[drift.severity]}`}
            >
              <span
                aria-hidden="true"
                className={`h-1.5 w-1.5 rounded-full ${DRIFT_DOT_STYLES[drift.severity]}`}
              />
              {drift.label}
            </span>

            {isOverHardStop ? (
              <span
                data-testid="hard-stop-badge"
                className="tabular-clock inline-flex items-center gap-1.5 rounded-lg border border-red-500/75 bg-red-600/25 px-2.5 py-1.5 text-xs font-bold text-red-100 shadow-[0_0_16px_rgba(239,68,68,0.28)] whitespace-nowrap shrink-0"
              >
                <AlertTriangle
                  className="h-3.5 w-3.5 text-amber-300 animate-broadcast-pulse shrink-0"
                  aria-hidden="true"
                />
                <span>
                  OVER +{summary.overrunMinutes}m • Ends {projectedEndDisplay}
                </span>
              </span>
            ) : (
              <span
                data-testid="hard-stop-badge"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-[#121824] px-2.5 py-1.5 text-xs font-medium text-slate-200 whitespace-nowrap shrink-0"
              >
                <span className="text-slate-400">Hard Stop:</span>
                <span className="tabular-clock font-semibold text-amber-300">
                  {activeEvent.hardStopTime}
                </span>
                <span className="text-slate-600" aria-hidden="true">
                  •
                </span>
                <span className="tabular-clock text-slate-300">Ends {projectedEndDisplay}</span>
              </span>
            )}

            <button
              type="button"
              onClick={onOpenDisruptionConsole}
              aria-expanded={isDisruptionConsoleOpen}
              className={`inline-flex min-h-[42px] items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-semibold tracking-wide whitespace-nowrap shrink-0 transition-all active:scale-[0.98] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400 ${
                isDisruptionConsoleOpen || hasActiveDisruption
                  ? 'border-red-400/85 bg-red-600 text-white shadow-[0_0_16px_rgba(220,38,38,0.4)]'
                  : 'border-amber-500/60 bg-gradient-to-r from-amber-600 to-red-600 text-white hover:from-amber-500 hover:to-red-500'
              }`}
            >
              {hasActiveDisruption ? (
                <span
                  aria-hidden="true"
                  className="h-2 w-2 rounded-full bg-amber-200 animate-broadcast-pulse shrink-0"
                />
              ) : (
                <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              <span>Disruption</span>
            </button>
          </div>
        </div>

        {/* Mobile & Tablet Compact Header (44px ergonomic touch targets, zero overflow) */}
        <div className="flex flex-col gap-1.5 lg:hidden">
          {/* Row 1: Brand + Live Clock (SIM/LIVE badge) + Disruption */}
          <div className="flex items-center justify-between gap-1.5 min-h-[44px]">
            <div className="flex items-center gap-1.5 min-w-0">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700/80 bg-[#121927] text-emerald-400 shrink-0">
                <Radio className="h-4 w-4" aria-hidden="true" />
              </div>
              <div className="leading-none min-w-0">
                <div className="text-[13px] font-bold tracking-tight text-slate-50 truncate">
                  RunSheet Live
                </div>
                <div className="mt-0.5 flex items-center gap-1 text-[10px] font-medium text-slate-400 whitespace-nowrap">
                  <span
                    aria-hidden="true"
                    className={`h-1.5 w-1.5 rounded-full shrink-0 ${
                      demoMode ? 'bg-amber-400' : 'bg-emerald-400'
                    }`}
                  />
                  <span>{demoMode ? 'Sim Mode' : 'Live Desk'}</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <div
                className={`flex items-center gap-1 rounded-lg border px-2 py-1.5 ${
                  demoMode
                    ? 'border-amber-500/45 bg-[#0B101A]'
                    : 'border-emerald-500/40 bg-[#070A10]'
                }`}
                aria-label={`Show clock ${showClockText}${demoMode ? ' simulated clock' : ' live clock'}`}
              >
                <span className="tabular-clock text-[12px] font-bold tracking-wide text-slate-50 whitespace-nowrap">
                  {showClockText}
                </span>
                {demoMode ? (
                  <span className="rounded bg-amber-500/22 border border-amber-400/50 px-1 py-0.5 text-[9px] font-bold text-amber-200 leading-none">
                    SIM
                  </span>
                ) : (
                  <span className="rounded bg-emerald-500/20 border border-emerald-400/45 px-1 py-0.5 text-[9px] font-bold text-emerald-200 leading-none">
                    LIVE
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={onOpenDisruptionConsole}
                aria-expanded={isDisruptionConsoleOpen}
                className={`inline-flex min-h-[44px] items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-bold whitespace-nowrap shrink-0 transition-all active:scale-[0.98] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400 ${
                  isDisruptionConsoleOpen || hasActiveDisruption
                    ? 'border-red-400/85 bg-red-600 text-white'
                    : 'border-amber-500/60 bg-gradient-to-r from-amber-600 to-red-600 text-white hover:from-amber-500 hover:to-red-500'
                }`}
              >
                {hasActiveDisruption ? (
                  <span
                    aria-hidden="true"
                    className="h-2 w-2 rounded-full bg-amber-200 animate-broadcast-pulse shrink-0"
                  />
                ) : (
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                )}
                <span>Disruption</span>
              </button>
            </div>
          </div>

          {/* Row 2: Event Switcher + Settings + Quick Tour (?) + Demo Mode Toggle (all 44px touch targets) */}
          <div className="flex items-center gap-1.5">
            <div className="relative min-w-0 flex-1">
              <label htmlFor="event-switcher-mobile" className="sr-only">
                Select campus event
              </label>
              <select
                id="event-switcher-mobile"
                aria-label="Select campus event"
                value={activeEvent.id}
                onChange={(e) => onSelectEvent(e.target.value)}
                className="h-11 w-full appearance-none rounded-lg border border-slate-700/80 bg-[#111722] pl-2.5 pr-7 text-xs font-medium text-slate-100 truncate cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
              >
                {events.map((ev) => (
                  <option key={ev.id} value={ev.id} className="bg-[#0F141E] text-slate-100">
                    {ev.title.trim() || 'Untitled Event'}
                  </option>
                ))}
              </select>
              <ChevronDown
                aria-hidden="true"
                className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
              />
            </div>

            <button
              type="button"
              onClick={onOpenEventSettings}
              aria-label="Event Settings"
              title="Event & Venue Settings"
              className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-slate-700/80 bg-[#111722] text-slate-300 transition-colors hover:border-cyan-500/60 hover:text-cyan-200 shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
            >
              <Settings className="h-4 w-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={onToggleQuickTour}
              aria-pressed={isQuickTourVisible}
              aria-label="Toggle Quick Demo Tour"
              title="Quick Demo Tour"
              className={`inline-flex h-11 w-11 items-center justify-center rounded-lg border transition-colors shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400 ${
                isQuickTourVisible
                  ? 'border-cyan-400/60 bg-cyan-500/15 text-cyan-200'
                  : 'border-slate-700/80 bg-[#111722] text-slate-400 hover:border-cyan-500/50 hover:text-cyan-200'
              }`}
            >
              <HelpCircle className="h-4 w-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={onToggleDemoMode}
              aria-pressed={demoMode}
              aria-label="Toggle Demo Mode simulated clock"
              className={`inline-flex h-11 items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400 ${
                demoMode
                  ? 'border-amber-400/55 bg-amber-500/15 text-amber-200'
                  : 'border-emerald-500/45 bg-emerald-500/12 text-emerald-200'
              }`}
            >
              <span
                aria-hidden="true"
                className={`h-1.5 w-1.5 rounded-full ${
                  demoMode ? 'bg-amber-300' : 'bg-emerald-400'
                }`}
              />
              <span>{demoMode ? 'SIM' : 'Live'}</span>
            </button>
          </div>

          {/* Row 3: Compact Drift & Hard-Stop Telemetry Strip */}
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span
              className={`tabular-clock inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-semibold whitespace-nowrap shrink-0 ${DRIFT_STYLES[drift.severity]}`}
            >
              <span
                aria-hidden="true"
                className={`h-1.5 w-1.5 rounded-full ${DRIFT_DOT_STYLES[drift.severity]}`}
              />
              {drift.label}
            </span>

            {isOverHardStop ? (
              <span className="tabular-clock inline-flex items-center gap-1 rounded-md border border-red-500/75 bg-red-600/25 px-2 py-0.5 font-bold text-red-100 truncate">
                <AlertTriangle
                  className="h-3 w-3 text-amber-300 animate-broadcast-pulse shrink-0"
                  aria-hidden="true"
                />
                <span className="truncate">
                  OVER +{summary.overrunMinutes}m • Ends {projectedEndDisplay}
                </span>
              </span>
            ) : (
              <span className="tabular-clock inline-flex items-center gap-1 rounded-md border border-slate-700/80 bg-[#121824] px-2 py-0.5 text-slate-300 truncate">
                <span className="text-slate-400">Hard Stop:</span>
                <span className="font-semibold text-amber-300">{activeEvent.hardStopTime}</span>
                <span className="text-slate-600" aria-hidden="true">
                  •
                </span>
                <span>Ends {projectedEndDisplay}</span>
              </span>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
