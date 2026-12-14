import { Check, CheckCircle2, Compass, Play, X } from 'lucide-react';
import { QuickTourProgress, QuickTourStepId } from '../types/runsheet';
import {
  countCompletedTourSteps,
  isQuickTourComplete,
  QUICK_TOUR_STEPS,
} from '../utils/quickTour';

interface QuickTourBannerProps {
  progress: QuickTourProgress;
  onRunStepAction: (stepId: QuickTourStepId) => void;
  onDismiss: () => void;
}

export function QuickTourBanner({
  progress,
  onRunStepAction,
  onDismiss,
}: QuickTourBannerProps) {
  const completedCount = countCompletedTourSteps(progress);
  const totalSteps = QUICK_TOUR_STEPS.length;
  const allDone = isQuickTourComplete(progress);

  return (
    <section
      data-testid="quick-tour-banner"
      aria-label="Quick Demo Walkthrough"
      className="rounded-xl border border-cyan-500/30 bg-gradient-to-br from-[#0D1624] via-[#0B121D] to-[#0A0F18] px-3.5 py-3.5 sm:px-4 sm:py-4 shadow-lg shadow-black/30 print:hidden"
    >
      {/* Compact Header Row */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0">
          <div
            className={`mt-0.5 flex h-8 w-8 items-center justify-center rounded-lg border shrink-0 ${
              allDone
                ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-300'
                : 'border-cyan-500/40 bg-cyan-500/12 text-cyan-300'
            }`}
          >
            {allDone ? (
              <CheckCircle2 className="h-4.5 w-4.5" aria-hidden="true" />
            ) : (
              <Compass className="h-4.5 w-4.5" aria-hidden="true" />
            )}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xs sm:text-sm font-bold text-slate-50 leading-snug">
                New to RunSheet Live? Try the 30-Second Backstage Walkthrough (No API Needed)
              </h2>
              <span
                data-testid="quick-tour-progress-badge"
                className={`tabular-clock inline-flex items-center rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider whitespace-nowrap ${
                  allDone
                    ? 'border-emerald-400/55 bg-emerald-500/18 text-emerald-200'
                    : 'border-cyan-500/40 bg-cyan-500/12 text-cyan-200'
                }`}
              >
                {allDone ? '5/5 Complete' : `${completedCount}/${totalSteps} Done`}
              </span>
            </div>
            <p className="mt-0.5 text-[11px] text-slate-400">
              {allDone
                ? 'You have tried every live backstage flow—dismiss anytime or keep exploring.'
                : 'Steps check off automatically as you try them, or tap any step to jump right in.'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onDismiss}
          data-testid="dismiss-quick-tour-btn"
          className="inline-flex min-h-[44px] sm:min-h-[34px] items-center gap-1 rounded-lg border border-slate-700/85 bg-[#121927] px-3 py-1.5 text-xs font-semibold text-slate-300 transition-colors hover:border-slate-500 hover:text-white whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
        >
          <X className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Dismiss</span>
        </button>
      </div>

      {/* 5 Interactive / Auto-Checkable Micro-Steps */}
      <ol className="mt-2.5 grid grid-cols-1 gap-1.5 sm:mt-3 sm:grid-cols-2 sm:gap-2 xl:grid-cols-5">
        {QUICK_TOUR_STEPS.map((step) => {
          const isDone = progress[step.id];
          return (
            <li key={step.id} className="flex">
              <button
                type="button"
                data-testid={`quick-tour-step-${step.id}`}
                aria-pressed={isDone}
                onClick={() => onRunStepAction(step.id)}
                className={`group flex min-h-[44px] w-full items-center xl:items-start gap-2.5 rounded-lg border px-2.5 py-2 sm:px-3 text-left transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400 ${
                  isDone
                    ? 'border-emerald-500/40 bg-emerald-950/25 text-slate-300 hover:border-emerald-400/60'
                    : 'border-slate-800/95 bg-[#090E16]/90 text-slate-200 hover:border-cyan-500/55 hover:bg-[#0E1624]'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`flex h-5 w-5 items-center justify-center rounded-full border text-[10px] font-bold tabular-clock shrink-0 transition-colors xl:mt-0.5 ${
                    isDone
                      ? 'border-emerald-400 bg-emerald-500 text-slate-950'
                      : 'border-slate-600 bg-[#101724] text-cyan-300 group-hover:border-cyan-400'
                  }`}
                >
                  {isDone ? <Check className="h-3 w-3 stroke-[3]" /> : step.number}
                </span>

                <div className="min-w-0 flex-1 flex items-center justify-between gap-2 xl:block">
                  <p
                    className={`text-[11px] leading-snug font-medium ${
                      isDone ? 'text-slate-400 line-through decoration-emerald-500/50' : 'text-slate-200'
                    }`}
                  >
                    {step.label}
                  </p>
                  {!isDone && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-cyan-300 group-hover:text-cyan-200 whitespace-nowrap shrink-0 xl:mt-1">
                      <Play className="h-2.5 w-2.5 fill-current" aria-hidden="true" />
                      <span>{step.actionLabel}</span>
                    </span>
                  )}
                </div>
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
