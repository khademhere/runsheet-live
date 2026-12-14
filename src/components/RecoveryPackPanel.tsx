import { ReactNode, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Camera,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Loader2,
  Mic,
  Play,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { ActiveDisruption, CrewRoleFilter, RecoveryTone } from '../types/runsheet';
import {
  getFocusedRecoveryCard,
  getRecoveryCardOrder,
  RecoveryCardKey,
} from '../utils/crewTools';
import { getRecoveryToneLabel, RECOVERY_TONES } from '../utils/disruption';

interface RecoveryPackPanelProps {
  activeDisruption: ActiveDisruption | null;
  hardStopTime: string;
  roleFilter: CrewRoleFilter;
  isGenerating: boolean;
  generationError: string | null;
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

function renderScriptParagraphs(script: string) {
  // Normalize inline [STAGE DIRECTION] cues onto their own visual beats so AI scripts read cleanly
  const normalized = script
    .replace(/\r\n/g, '\n')
    .replace(/([^\n])\s*(\[[A-Z0-9][^\]\n]{2,60}\])\s*/g, '$1\n\n$2\n')
    .replace(/(\[[A-Z0-9][^\]\n]{2,60}\])\s+(?=[^\n])/g, '$1\n')
    .trim();

  return normalized.split(/\n{2,}/).map((block, idx) => {
    const lines = block
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    return (
      <div key={idx} className="space-y-1">
        {lines.map((line, lineIdx) => {
          const isDirection = /^\[.+\]$/.test(line);
          if (isDirection) {
            return (
              <p
                key={lineIdx}
                className="text-[11px] font-bold uppercase tracking-wider text-cyan-300"
              >
                {line}
              </p>
            );
          }
          return (
            <p
              key={lineIdx}
              className="text-[15px] leading-[1.65] font-medium text-slate-100"
            >
              {line}
            </p>
          );
        })}
      </div>
    );
  });
}

export function RecoveryPackPanel({
  activeDisruption,
  hardStopTime,
  roleFilter,
  isGenerating,
  generationError,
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
}: RecoveryPackPanelProps) {
  const [copiedScript, setCopiedScript] = useState(false);

  const handleCopyScript = async (text: string) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = text;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      setCopiedScript(true);
      onCopyScriptSuccess?.();
      window.setTimeout(() => setCopiedScript(false), 2200);
    } catch {
      setCopiedScript(false);
    }
  };

  if (!activeDisruption) {
    return (
      <div className="flex-1 overflow-y-auto px-4 py-5 sm:px-5 space-y-4">
        <div className="rounded-xl border border-slate-800/90 bg-[#0A0F18] p-5">
          <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-emerald-500/35 bg-emerald-500/12 text-emerald-300">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </div>
          <h3 className="mt-3.5 text-base font-bold text-slate-50">
            No active crisis on deck
          </h3>
          <p className="mt-1.5 text-xs sm:text-sm leading-relaxed text-slate-400">
            Venue hard stop is guarded at{' '}
            <span className="tabular-clock font-semibold text-amber-300">{hardStopTime}</span>.
            Trigger a disruption anytime to shift the live timeline and pull up a 4-part crew
            recovery pack.
          </p>

          <div className="mt-4 flex flex-col gap-2">
            <button
              type="button"
              onClick={onSimulateSampleCrisis}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-amber-400/60 bg-amber-500/15 px-3.5 py-2 text-xs font-bold text-amber-200 transition-colors hover:border-amber-300 hover:bg-amber-500/25 hover:text-white cursor-pointer"
            >
              <Play className="h-3.5 w-3.5 fill-current shrink-0" aria-hidden="true" />
              <span>Simulate: Chief Guest +30m Late</span>
            </button>

            <button
              type="button"
              onClick={onOpenDisruptionConsole}
              className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg border border-slate-700/85 bg-[#121826] px-3.5 py-2 text-xs font-semibold text-slate-200 transition-colors hover:border-amber-500/50 hover:text-amber-200 cursor-pointer"
            >
              <AlertTriangle className="h-3.5 w-3.5 text-amber-400 shrink-0" aria-hidden="true" />
              <span>Open Disruption Console</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const pack = activeDisruption.pack;
  const completedTasks = pack
    ? pack.backstageChecklist.filter((item) => item.done).length
    : 0;
  const totalTasks = pack ? pack.backstageChecklist.length : 0;
  const isReflowApplied = Boolean(activeDisruption.reflowApplied && activeDisruption.preReflowCues);
  const executableOpsCount = pack?.scheduleFix.operations?.length ?? 0;

  return (
    <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-5 space-y-4">
      {/* Compact Crisis Header */}
      <div className="rounded-xl border border-red-500/45 bg-gradient-to-b from-red-950/40 to-[#11131D] p-3.5 space-y-2.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-red-300">
              <span
                aria-hidden="true"
                className="h-2 w-2 rounded-full bg-red-400 animate-broadcast-pulse shrink-0"
              />
              <span>Active Crisis</span>
            </div>
            <h3 className="mt-1 text-sm sm:text-base font-bold text-slate-50 leading-snug">
              {activeDisruption.title}
            </h3>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              disabled={isGenerating}
              onClick={onRegeneratePlan}
              aria-label="Regenerate AI recovery plan"
              title="Regenerate AI recovery plan"
              className="inline-flex h-11 w-11 sm:h-9 sm:w-9 items-center justify-center rounded-lg border border-indigo-400/45 bg-indigo-500/15 text-indigo-200 transition-colors hover:border-indigo-300 hover:bg-indigo-500/25 hover:text-white disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-400"
            >
              <RefreshCw
                className={`h-4 w-4 sm:h-3.5 sm:w-3.5 ${isGenerating ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
            </button>

            <button
              type="button"
              onClick={onDismissCrisis}
              className="inline-flex min-h-[44px] sm:min-h-[38px] items-center rounded-lg border border-slate-700/90 bg-[#121826] px-3 py-1.5 text-[11px] font-semibold text-slate-300 transition-colors hover:border-emerald-500/50 hover:text-emerald-200 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Dismiss Crisis
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="tabular-clock rounded-md border border-amber-500/45 bg-amber-500/15 px-2 py-0.5 font-bold text-amber-200">
            {activeDisruption.delayMinutes > 0
              ? `+${activeDisruption.delayMinutes}m delay`
              : '0m • Swap alert'}
          </span>
          <span className="rounded-md border border-cyan-500/40 bg-cyan-500/12 px-2 py-0.5 font-semibold text-cyan-200">
            {getRecoveryToneLabel(activeDisruption.tone)}
          </span>
          {pack?.source === 'sample' && (
            <span className="rounded-md border border-emerald-500/35 bg-emerald-500/12 px-2 py-0.5 font-semibold text-emerald-300">
              Zero-API Sample
            </span>
          )}
          {pack?.source === 'ai' && (
            <span className="inline-flex items-center gap-1 rounded-md border border-indigo-400/40 bg-indigo-500/15 px-2 py-0.5 font-semibold text-indigo-200">
              <Sparkles className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>AI Recovery Plan</span>
            </span>
          )}
        </div>

        {/* 3-Tone Switcher (Instant on Sample Pack; select + tap Regenerate on AI Pack) */}
        <div className="space-y-1.5 pt-1.5 border-t border-red-500/20">
          <div
            className="grid grid-cols-3 gap-1"
            role="group"
            aria-label="Switch MC script tone"
          >
            {RECOVERY_TONES.map((option) => {
              const isActive = activeDisruption.tone === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={isActive}
                  disabled={isGenerating}
                  onClick={() => onChangeActiveTone(option.value)}
                  className={`min-h-[34px] rounded-md border px-2 py-1 text-[11px] font-semibold transition-colors disabled:opacity-50 cursor-pointer ${
                    isActive
                      ? 'border-cyan-400/70 bg-cyan-500/20 text-cyan-100'
                      : 'border-slate-800 bg-[#0B0F17] text-slate-400 hover:border-slate-700 hover:text-slate-200'
                  }`}
                >
                  {option.shortLabel}
                </button>
              );
            })}
          </div>
          {pack?.source === 'ai' && !isGenerating && (
            <p className="text-[10px] text-slate-400">
              Switch tone anytime, then tap{' '}
              <button
                type="button"
                onClick={onRegeneratePlan}
                className="font-semibold text-indigo-300 underline decoration-indigo-400/50 underline-offset-2 hover:text-indigo-200 cursor-pointer"
              >
                Regenerate Plan
              </button>{' '}
              for a fresh AI script.
            </p>
          )}
        </div>
      </div>

      {/* Broadcast-Style Live AI Skeleton Loading State */}
      {isGenerating && (
        <div
          role="status"
          aria-live="polite"
          data-testid="recovery-loading-skeleton"
          className="rounded-xl border border-cyan-500/40 bg-gradient-to-b from-cyan-950/25 to-[#0D131F] p-4 space-y-3.5"
        >
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-9 w-9 items-center justify-center rounded-lg border border-cyan-400/45 bg-cyan-500/15 text-cyan-300 shrink-0">
              <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h4 className="text-sm font-bold text-slate-50">
                Drafting crew recovery pack &amp; schedule reflow...
              </h4>
              <p className="mt-1 text-xs leading-relaxed text-slate-300">
                Your live timeline shift is already active. Building executable Schedule Fix trims,
                MC holding script in{' '}
                <strong className="text-cyan-200">
                  {getRecoveryToneLabel(activeDisruption.tone)}
                </strong>
                , camera pivot shots, and backstage checklist.
              </p>
            </div>
          </div>

          {/* 4-Card Dark Broadcast Shimmer Skeletons */}
          <div className="space-y-2.5" aria-hidden="true">
            {[
              { title: '1. Schedule Fix', accent: 'border-amber-500/30', lines: 2 },
              { title: '2. MC Emergency Script', accent: 'border-cyan-500/30', lines: 3 },
              { title: '3. Videographer / Media Pivot', accent: 'border-violet-500/30', lines: 2 },
              { title: '4. Backstage Lead Checklist', accent: 'border-emerald-500/30', lines: 2 },
            ].map((card) => (
              <div
                key={card.title}
                className={`rounded-lg border ${card.accent} bg-[#090D15] p-3 space-y-2`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    {card.title}
                  </span>
                  <div className="h-3 w-14 rounded animate-broadcast-shimmer" />
                </div>
                {Array.from({ length: card.lines }).map((_, i) => (
                  <div
                    key={i}
                    className={`h-3 rounded animate-broadcast-shimmer ${
                      i === card.lines - 1 ? 'w-3/4 opacity-70' : 'w-full'
                    }`}
                  />
                ))}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Calm Plain-Language Error State (keeps applied timeline shift intact) */}
      {!isGenerating && generationError && (
        <div
          role="alert"
          className="rounded-xl border border-amber-500/45 bg-[#171216] p-4 space-y-3"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle
              className="mt-0.5 h-4.5 w-4.5 text-amber-300 shrink-0"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <h4 className="text-xs sm:text-sm font-bold text-amber-100">
                AI recovery plan unavailable right now
              </h4>
              <p className="mt-1 text-xs leading-relaxed text-slate-300">{generationError}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onRegeneratePlan}
              className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-cyan-400/60 bg-cyan-500/18 px-3 py-1.5 text-xs font-bold text-cyan-100 transition-colors hover:border-cyan-300 hover:bg-cyan-500/28 whitespace-nowrap cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Retry AI Plan</span>
            </button>

            <button
              type="button"
              onClick={onLoadSamplePackIntoActive}
              className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-amber-400/60 bg-amber-500/15 px-3 py-1.5 text-xs font-bold text-amber-100 transition-colors hover:border-amber-300 hover:bg-amber-500/25 whitespace-nowrap cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Load Zero-API Sample Pack</span>
            </button>
          </div>
        </div>
      )}

      {/* Fallback Empty Pack Card (if hydrated without pack and not currently loading/errored) */}
      {!isGenerating && !pack && !generationError && (
        <div className="rounded-xl border border-amber-500/35 bg-[#12141E] p-4 space-y-3.5">
          <div className="flex items-start gap-2.5">
            <div className="mt-0.5 flex h-8 w-8 items-center justify-center rounded-lg border border-amber-500/40 bg-amber-500/15 text-amber-300 shrink-0">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h4 className="text-sm font-bold text-slate-100">
                {activeDisruption.delayMinutes > 0
                  ? `+${activeDisruption.delayMinutes}m shift applied to live timeline`
                  : 'Segment swap alert logged on live desk'}
              </h4>
              <p className="mt-1 text-xs leading-relaxed text-slate-300">
                Generate a live AI crew recovery pack for this disruption or load the instant
                Zero-API sample pack.
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={onRegeneratePlan}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-cyan-400/65 bg-cyan-500/18 px-3.5 py-2 text-xs font-bold text-cyan-100 transition-colors hover:border-cyan-300 hover:bg-cyan-500/28 cursor-pointer"
            >
              <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Generate AI Recovery Pack</span>
            </button>

            <button
              type="button"
              onClick={onLoadSamplePackIntoActive}
              className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg border border-amber-400/55 bg-amber-500/15 px-3.5 py-2 text-xs font-bold text-amber-100 transition-colors hover:border-amber-300 hover:bg-amber-500/25 cursor-pointer"
            >
              <Play className="h-3.5 w-3.5 fill-current shrink-0" aria-hidden="true" />
              <span>Load Zero-API Sample Pack</span>
            </button>
          </div>
        </div>
      )}

      {/* Complete 4-Part Crew Recovery Pack (Role-Smart Prioritized Order) */}
      {!isGenerating && pack && (() => {
        const cardOrder = getRecoveryCardOrder(roleFilter);
        const focusedKey = getFocusedRecoveryCard(roleFilter);

        const renderFocusedBadge = (cardKey: RecoveryCardKey) => {
          if (focusedKey !== cardKey) return null;
          const badgeClass =
            roleFilter === 'mc'
              ? 'border-cyan-400/55 bg-cyan-500/18 text-cyan-200'
              : roleFilter === 'video'
                ? 'border-violet-400/55 bg-violet-500/20 text-violet-200'
                : 'border-amber-400/55 bg-amber-500/18 text-amber-200';
          return (
            <div className="mb-2 flex items-center justify-between gap-2">
              <span
                data-testid={`focused-recovery-badge-${cardKey}`}
                className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${badgeClass}`}
              >
                <Sparkles className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>Focused for Your Role</span>
              </span>
            </div>
          );
        };

        const cardNodes: Record<RecoveryCardKey, ReactNode> = {
          scheduleFix: (
            <section
              key="scheduleFix"
              data-recovery-card="scheduleFix"
              aria-label="Schedule Fix"
              className={`rounded-xl border p-3.5 space-y-3 ${
                roleFilter === 'av'
                  ? 'border-amber-400/55 bg-[#121622]'
                  : 'border-amber-500/40 bg-[#10141E]'
              }`}
            >
              {renderFocusedBadge('scheduleFix')}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Wrench className="h-4 w-4 text-amber-400 shrink-0" aria-hidden="true" />
                  <h4 className="text-xs font-bold uppercase tracking-wider text-amber-300">
                    1. Schedule Fix
                  </h4>
                </div>
                <span
                  className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                    pack.scheduleFix.recoversInsideHardStop
                      ? 'bg-emerald-500/15 text-emerald-300'
                      : 'bg-amber-500/15 text-amber-200'
                  }`}
                >
                  {pack.scheduleFix.recoversInsideHardStop ? 'Hard-Stop Safe' : 'Mitigation Plan'}
                </span>
              </div>

              {/* Before -> After Readout */}
              <div className="rounded-lg border border-emerald-500/30 bg-[#091213] px-3 py-2.5">
                <div className="flex flex-wrap items-center gap-1.5 text-sm font-bold">
                  <span className="tabular-clock text-red-300">
                    {pack.scheduleFix.beforeEndTime}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-slate-500 shrink-0" aria-hidden="true" />
                  <span className="tabular-clock text-emerald-300">
                    {pack.scheduleFix.afterEndTime}
                  </span>
                  <span className="text-slate-600" aria-hidden="true">
                    •
                  </span>
                  <span className="text-xs font-semibold text-emerald-200">
                    {pack.scheduleFix.recoversInsideHardStop
                      ? `Back inside ${pack.scheduleFix.hardStopTime} hard stop`
                      : `Closest to ${pack.scheduleFix.hardStopTime} cutoff`}
                  </span>
                </div>
                <p className="mt-1 text-[11px] leading-snug text-slate-400">
                  {pack.scheduleFix.summary}
                </p>
              </div>

              <ul className="space-y-1.5 text-xs leading-relaxed text-slate-200">
                {pack.scheduleFix.adjustments.map((step, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span
                      aria-hidden="true"
                      className="mt-1.5 h-1.5 w-1.5 rounded-full bg-amber-400 shrink-0"
                    />
                    <span>{step}</span>
                  </li>
                ))}
              </ul>

              {isReflowApplied ? (
                <div className="flex flex-wrap items-center gap-2">
                  <div
                    role="status"
                    className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-emerald-400/50 bg-emerald-500/18 px-3 py-2 text-xs font-bold text-emerald-200 whitespace-nowrap"
                  >
                    <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Reflow Applied</span>
                  </div>

                  <button
                    type="button"
                    onClick={onUndoReflow}
                    className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-amber-400/60 bg-amber-500/15 px-3.5 py-2 text-xs font-bold text-amber-200 transition-colors hover:border-amber-300 hover:bg-amber-500/25 hover:text-white whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
                  >
                    <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Undo Reflow</span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={executableOpsCount === 0}
                  onClick={onApplyReflowClick}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-emerald-400/60 bg-emerald-500/18 px-3.5 py-2 text-xs font-bold text-emerald-100 transition-colors hover:border-emerald-300 hover:bg-emerald-500/28 hover:text-white disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400"
                >
                  <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    {executableOpsCount > 0
                      ? `One-Click Apply Reflow (${executableOpsCount} ${executableOpsCount === 1 ? 'change' : 'changes'})`
                      : 'No Automatic Reflow Changes Needed'}
                  </span>
                </button>
              )}
            </section>
          ),

          mcScript: (
            <section
              key="mcScript"
              data-recovery-card="mcScript"
              aria-label="MC Emergency Script"
              className={`rounded-xl border p-3.5 space-y-3 ${
                focusedKey === 'mcScript'
                  ? 'border-cyan-400/75 bg-[#0D1724] ring-1 ring-cyan-400/35'
                  : 'border-cyan-500/40 bg-[#0D141F]'
              }`}
            >
              {renderFocusedBadge('mcScript')}
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <Mic className="h-4 w-4 text-cyan-400 shrink-0" aria-hidden="true" />
                    <h4 className="text-xs font-bold uppercase tracking-wider text-cyan-300">
                      2. MC Emergency Script
                    </h4>
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-400 truncate">
                    {pack.mcScriptTitle} · {pack.mcScriptDurationLabel}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => handleCopyScript(pack.mcScript)}
                  className={`inline-flex min-h-[44px] sm:min-h-[38px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400 ${
                    copiedScript
                      ? 'border-emerald-400/70 bg-emerald-500/20 text-emerald-200'
                      : 'border-cyan-500/50 bg-cyan-500/15 text-cyan-200 hover:border-cyan-400 hover:bg-cyan-500/25 hover:text-white'
                  }`}
                >
                  {copiedScript ? (
                    <>
                      <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Copied!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Copy Script</span>
                    </>
                  )}
                </button>
              </div>

              <div className="rounded-lg border border-slate-800/90 bg-[#070B12] px-3.5 py-3.5 space-y-3">
                {renderScriptParagraphs(pack.mcScript)}
              </div>
            </section>
          ),

          videographer: (
            <section
              key="videographer"
              data-recovery-card="videographer"
              aria-label="Videographer and Media Pivot"
              className={`rounded-xl border p-3.5 space-y-2.5 ${
                focusedKey === 'videographer'
                  ? 'border-violet-400/75 bg-[#141328] ring-1 ring-violet-400/35'
                  : 'border-violet-400/40 bg-[#101222]'
              }`}
            >
              {renderFocusedBadge('videographer')}
              <div className="flex items-center gap-2">
                <Camera className="h-4 w-4 text-violet-300 shrink-0" aria-hidden="true" />
                <h4 className="text-xs font-bold uppercase tracking-wider text-violet-300">
                  3. Videographer / Media Pivot
                </h4>
              </div>

              <ul className="space-y-2 text-xs leading-relaxed text-slate-200">
                {pack.videographerShots.map((shot, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2.5 rounded-lg border border-violet-500/25 bg-[#0A0D18] px-3 py-2"
                  >
                    <span className="tabular-clock mt-0.5 text-[11px] font-bold text-violet-300 shrink-0">
                      0{idx + 1}
                    </span>
                    <span>{shot}</span>
                  </li>
                ))}
              </ul>
            </section>
          ),

          checklist: (
            <section
              key="checklist"
              data-recovery-card="checklist"
              aria-label="Backstage Lead Checklist"
              className={`rounded-xl border p-3.5 space-y-2.5 ${
                focusedKey === 'checklist'
                  ? 'border-amber-400/70 bg-[#121622] ring-1 ring-amber-400/35'
                  : 'border-slate-700/85 bg-[#0E141E]'
              }`}
            >
              {renderFocusedBadge('checklist')}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ClipboardCheck className="h-4 w-4 text-emerald-400 shrink-0" aria-hidden="true" />
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-200">
                    4. Backstage Lead Checklist
                  </h4>
                </div>
                <span
                  data-testid="recovery-checklist-progress"
                  className={`tabular-clock rounded-md border px-2 py-0.5 text-[11px] font-bold ${
                    completedTasks === totalTasks && totalTasks > 0
                      ? 'border-emerald-500/50 bg-emerald-500/18 text-emerald-200'
                      : 'border-slate-700 bg-[#0A0E16] text-slate-300'
                  }`}
                >
                  {completedTasks}/{totalTasks} done
                </span>
              </div>

              <div className="space-y-2">
                {pack.backstageChecklist.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    role="checkbox"
                    aria-checked={item.done}
                    onClick={() => onToggleChecklistItem(item.id)}
                    className={`flex min-h-[46px] w-full items-start gap-2.5 rounded-lg border px-3 py-2.5 text-left text-xs leading-snug transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400 ${
                      item.done
                        ? 'border-emerald-500/40 bg-emerald-950/25 text-slate-400'
                        : 'border-slate-800 bg-[#090D15] text-slate-100 hover:border-slate-700'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`mt-0.5 flex h-4.5 w-4.5 items-center justify-center rounded border shrink-0 transition-colors ${
                        item.done
                          ? 'border-emerald-400 bg-emerald-500 text-slate-950'
                          : 'border-slate-600 bg-[#0E131D]'
                      }`}
                    >
                      {item.done && <Check className="h-3 w-3 stroke-[3]" />}
                    </span>
                    <span className={item.done ? 'line-through text-slate-400' : 'text-slate-100'}>
                      {item.text}
                    </span>
                  </button>
                ))}
              </div>

              {completedTasks === totalTasks && totalTasks > 0 && (
                <div className="flex items-center gap-1.5 pt-1 text-[11px] font-semibold text-emerald-300">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>All backstage recovery actions checked off.</span>
                </div>
              )}
            </section>
          ),
        };

        return <div className="space-y-3.5">{cardOrder.map((key) => cardNodes[key])}</div>;
      })()}
    </div>
  );
}
