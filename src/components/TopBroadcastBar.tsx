import { AlertTriangle, ChevronDown, Clock, Radio } from 'lucide-react';
import { DrawerMode, RunSheetEvent } from '../types/runsheet';
import { formatShowClock } from '../utils/schedule';

interface TopBroadcastBarProps {
  events: RunSheetEvent[];
  activeEvent: RunSheetEvent;
  drawerMode: DrawerMode;
  onSelectEvent: (eventId: string) => void;
  onToggleDisruption: () => void;
}

export function TopBroadcastBar({
  events,
  activeEvent,
  drawerMode,
  onSelectEvent,
  onToggleDisruption,
}: TopBroadcastBarProps) {
  const showClock = formatShowClock(activeEvent.startTime);
  const isDisruptionOpen = drawerMode === 'disruption';

  return (
    <header className="sticky top-0 z-30 border-b border-slate-800/90 bg-[#0A0E16]/95 backdrop-blur-md">
      <div className="mx-auto max-w-[1440px] px-3 py-2 sm:px-5 lg:px-6 lg:py-2.5">
        {/* Desktop single-row broadcast desk layout */}
        <div className="hidden lg:flex items-center justify-between gap-4">
          {/* Left: Brand mark & Event Switcher */}
          <div className="flex items-center gap-4 min-w-0">
            <div className="flex items-center gap-2.5 shrink-0">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-700/80 bg-[#121927] text-emerald-400">
                <Radio className="h-4.5 w-4.5" aria-hidden="true" />
              </div>
              <div className="leading-tight">
                <div className="text-[15px] font-bold tracking-tight text-slate-50 whitespace-nowrap">
                  RunSheet Live
                </div>
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400 whitespace-nowrap">
                  <span
                    aria-hidden="true"
                    className="h-1.5 w-1.5 rounded-full bg-emerald-400"
                  />
                  <span>Backstage Cue Desk</span>
                </div>
              </div>
            </div>

            <div className="h-7 w-px bg-slate-800 shrink-0" aria-hidden="true" />

            <div className="relative min-w-[260px] max-w-[380px] flex-1">
              <label htmlFor="event-switcher-desktop" className="sr-only">
                Select campus event
              </label>
              <select
                id="event-switcher-desktop"
                aria-label="Select campus event"
                value={activeEvent.id}
                onChange={(e) => onSelectEvent(e.target.value)}
                className="h-10 w-full appearance-none rounded-lg border border-slate-700/80 bg-[#111722] pl-3 pr-9 text-sm font-medium text-slate-100 transition-colors hover:border-slate-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400 truncate cursor-pointer"
              >
                {events.map((ev) => (
                  <option key={ev.id} value={ev.id} className="bg-[#0F141E] text-slate-100">
                    {ev.title}
                  </option>
                ))}
              </select>
              <ChevronDown
                aria-hidden="true"
                className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              />
            </div>
          </div>

          {/* Right: Broadcast Show Clock, Schedule Drift, Hard Stop, Disruption CTA */}
          <div className="flex items-center gap-3 shrink-0">
            <div
              className="flex items-center gap-2.5 rounded-lg border border-slate-800 bg-[#070A10] px-3.5 py-1.5"
              aria-label={`Show clock ${showClock}`}
            >
              <Clock className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
              <span className="tabular-clock text-lg font-bold tracking-wider text-slate-50 whitespace-nowrap">
                {showClock}
              </span>
            </div>

            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/12 px-3 py-1.5 text-xs font-semibold text-emerald-300 whitespace-nowrap shrink-0">
              <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              On Time
            </span>

            <span className="inline-flex items-center rounded-lg border border-slate-700/80 bg-[#121824] px-3 py-1.5 text-xs font-medium text-slate-200 whitespace-nowrap shrink-0">
              <span className="text-slate-400 mr-1.5">Hard Stop:</span>
              <span className="tabular-clock font-semibold text-amber-300">
                {activeEvent.hardStopTime}
              </span>
            </span>

            <button
              type="button"
              onClick={onToggleDisruption}
              aria-expanded={isDisruptionOpen}
              className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg border px-4 py-2 text-xs font-semibold tracking-wide whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400 ${
                isDisruptionOpen
                  ? 'border-red-400/80 bg-red-600 text-white shadow-[0_0_16px_rgba(220,38,38,0.35)]'
                  : 'border-amber-500/60 bg-gradient-to-r from-amber-600 to-red-600 text-white hover:from-amber-500 hover:to-red-500'
              }`}
            >
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Disruption</span>
            </button>
          </div>
        </div>

        {/* Mobile & Tablet compact two-row broadcast bar (<= 112px tall) */}
        <div className="flex flex-col gap-1.5 lg:hidden">
          <div className="flex items-center justify-between gap-2 min-h-[40px]">
            <div className="flex items-center gap-2 min-w-0">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700/80 bg-[#121927] text-emerald-400 shrink-0">
                <Radio className="h-4 w-4" aria-hidden="true" />
              </div>
              <div className="leading-none min-w-0">
                <div className="text-sm font-bold tracking-tight text-slate-50 truncate">
                  RunSheet Live
                </div>
                <div className="mt-0.5 flex items-center gap-1 text-[10px] font-medium text-slate-400 whitespace-nowrap">
                  <span
                    aria-hidden="true"
                    className="h-1.5 w-1.5 rounded-full bg-emerald-400 shrink-0"
                  />
                  <span>Cue Desk</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <div
                className="flex items-center rounded-md border border-slate-800 bg-[#070A10] px-2 py-1"
                aria-label={`Show clock ${showClock}`}
              >
                <span className="tabular-clock text-sm font-bold tracking-wide text-slate-50 whitespace-nowrap">
                  {showClock}
                </span>
              </div>

              <button
                type="button"
                onClick={onToggleDisruption}
                aria-expanded={isDisruptionOpen}
                className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400 ${
                  isDisruptionOpen
                    ? 'border-red-400/80 bg-red-600 text-white'
                    : 'border-amber-500/60 bg-gradient-to-r from-amber-600 to-red-600 text-white hover:from-amber-500 hover:to-red-500'
                }`}
              >
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Disruption</span>
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative min-w-0 flex-1">
              <label htmlFor="event-switcher-mobile" className="sr-only">
                Select campus event
              </label>
              <select
                id="event-switcher-mobile"
                aria-label="Select campus event"
                value={activeEvent.id}
                onChange={(e) => onSelectEvent(e.target.value)}
                className="h-10 w-full appearance-none rounded-lg border border-slate-700/80 bg-[#111722] pl-2.5 pr-7 text-xs font-medium text-slate-100 truncate cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
              >
                {events.map((ev) => (
                  <option key={ev.id} value={ev.id} className="bg-[#0F141E] text-slate-100">
                    {ev.title}
                  </option>
                ))}
              </select>
              <ChevronDown
                aria-hidden="true"
                className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
              />
            </div>

            <span className="inline-flex items-center rounded-full border border-emerald-500/35 bg-emerald-500/12 px-2 py-1 text-[11px] font-semibold text-emerald-300 whitespace-nowrap shrink-0">
              On Time
            </span>

            <span className="inline-flex items-center rounded-md border border-slate-700/80 bg-[#121824] px-2 py-1 text-[11px] font-medium text-slate-300 whitespace-nowrap shrink-0">
              <span className="text-slate-400 mr-1">Hard Stop:</span>
              <span className="tabular-clock font-semibold text-amber-300">
                {activeEvent.hardStopTime}
              </span>
            </span>
          </div>
        </div>
      </div>
    </header>
  );
}
