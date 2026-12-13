import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Camera,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Mic,
  Play,
  ShieldCheck,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { ActiveDisruption, RecoveryTone } from '../types/runsheet';
import { getRecoveryToneLabel, RECOVERY_TONES } from '../utils/disruption';

interface RecoveryPackPanelProps {
  activeDisruption: ActiveDisruption | null;
  hardStopTime: string;
  onOpenDisruptionConsole: () => void;
  onSimulateSampleCrisis: () => void;
  onLoadSamplePackIntoActive: () => void;
  onChangeActiveTone: (tone: RecoveryTone) => void;
  onToggleChecklistItem: (itemId: string) => void;
  onApplyReflowClick: () => void;
  onDismissCrisis: () => void;
}

function renderScriptParagraphs(script: string) {
  return script.split('\n\n').map((block, idx) => {
    const lines = block.split('\n');
    return (
      <div key={idx} className="space-y-1">
        {lines.map((line, lineIdx) => {
          const isDirection = /^\[.+\]$/.test(line.trim());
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
  onOpenDisruptionConsole,
  onSimulateSampleCrisis,
  onLoadSamplePackIntoActive,
  onChangeActiveTone,
  onToggleChecklistItem,
  onApplyReflowClick,
  onDismissCrisis,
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

          <button
            type="button"
            onClick={onDismissCrisis}
            className="inline-flex min-h-[34px] items-center rounded-lg border border-slate-700/90 bg-[#121826] px-2.5 py-1 text-[11px] font-semibold text-slate-300 transition-colors hover:border-emerald-500/50 hover:text-emerald-200 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Dismiss / Resolve Crisis
          </button>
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
        </div>

        {/* Instant 3-Tone Switcher for Sample Pack */}
        {pack?.source === 'sample' && (
          <div
            className="grid grid-cols-3 gap-1 pt-1 border-t border-red-500/20"
            role="group"
            aria-label="Switch sample MC script tone"
          >
            {RECOVERY_TONES.map((option) => {
              const isActive = activeDisruption.tone === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => onChangeActiveTone(option.value)}
                  className={`min-h-[34px] rounded-md border px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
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
        )}
      </div>

      {/* Case B: Preset/Custom logged without sample pack yet */}
      {!pack ? (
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
                Live AI Recovery Pack will connect in the next step — click{' '}
                <strong className="text-amber-200">&lsquo;Load Zero-API Sample Pack&rsquo;</strong>{' '}
                to preview the full 4-part crew layout now.
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={onLoadSamplePackIntoActive}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-amber-400/65 bg-amber-500/18 px-3.5 py-2 text-xs font-bold text-amber-100 transition-colors hover:border-amber-300 hover:bg-amber-500/28 cursor-pointer"
            >
              <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Load Zero-API Sample Pack</span>
            </button>

            <button
              type="button"
              onClick={onOpenDisruptionConsole}
              className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-lg border border-slate-700/80 bg-[#0D121C] px-3 py-1.5 text-xs font-semibold text-slate-300 transition-colors hover:border-slate-600 hover:text-white cursor-pointer"
            >
              <AlertTriangle className="h-3.5 w-3.5 text-amber-400 shrink-0" aria-hidden="true" />
              <span>Log Another Disruption</span>
            </button>
          </div>
        </div>
      ) : (
        /* Case A: Complete 4-Part Crew Recovery Pack */
        <div className="space-y-3.5">
          {/* CARD 1: SCHEDULE FIX CARD (Amber/Emerald accent) */}
          <section
            aria-label="Schedule Fix"
            className="rounded-xl border border-amber-500/40 bg-[#10141E] p-3.5 space-y-3"
          >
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

            <button
              type="button"
              onClick={onApplyReflowClick}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-emerald-400/60 bg-emerald-500/15 px-3.5 py-2 text-xs font-bold text-emerald-200 transition-colors hover:border-emerald-300 hover:bg-emerald-500/25 hover:text-white cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400"
            >
              <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>One-Click Apply Reflow</span>
            </button>
          </section>

          {/* CARD 2: MC EMERGENCY SCRIPT CARD (Cyan accent) */}
          <section
            aria-label="MC Emergency Script"
            className="rounded-xl border border-cyan-500/40 bg-[#0D141F] p-3.5 space-y-3"
          >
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
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400 ${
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

          {/* CARD 3: VIDEOGRAPHER / MEDIA PIVOT CARD (Violet/Indigo accent) */}
          <section
            aria-label="Videographer and Media Pivot"
            className="rounded-xl border border-indigo-400/40 bg-[#101222] p-3.5 space-y-2.5"
          >
            <div className="flex items-center gap-2">
              <Camera className="h-4 w-4 text-indigo-300 shrink-0" aria-hidden="true" />
              <h4 className="text-xs font-bold uppercase tracking-wider text-indigo-300">
                3. Videographer / Media Pivot
              </h4>
            </div>

            <ul className="space-y-2 text-xs leading-relaxed text-slate-200">
              {pack.videographerShots.map((shot, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2.5 rounded-lg border border-indigo-500/20 bg-[#0A0D18] px-3 py-2"
                >
                  <span className="tabular-clock mt-0.5 text-[11px] font-bold text-indigo-300 shrink-0">
                    0{idx + 1}
                  </span>
                  <span>{shot}</span>
                </li>
              ))}
            </ul>
          </section>

          {/* CARD 4: BACKSTAGE LEAD CHECKLIST CARD (Slate/Emerald accent) */}
          <section
            aria-label="Backstage Lead Checklist"
            className="rounded-xl border border-slate-700/85 bg-[#0E141E] p-3.5 space-y-2.5"
          >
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
        </div>
      )}
    </div>
  );
}
