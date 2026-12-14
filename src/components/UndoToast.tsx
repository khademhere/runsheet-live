import { AlertTriangle, CheckCircle2, Eye, RotateCcw, X } from 'lucide-react';

interface UndoToastProps {
  message: string;
  tone?: 'default' | 'success' | 'warning';
  onUndo?: () => void;
  actionLabel?: string;
  onAction?: () => void;
  onDismiss: () => void;
}

export function UndoToast({
  message,
  tone = 'default',
  onUndo,
  actionLabel,
  onAction,
  onDismiss,
}: UndoToastProps) {
  const isSuccess = tone === 'success';
  const isWarning = tone === 'warning';

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="status-toast"
      className="pointer-events-none fixed bottom-4 left-1/2 z-50 w-[calc(100%-24px)] max-w-md -translate-x-1/2 sm:left-auto sm:right-5 sm:bottom-5 sm:translate-x-0 print:hidden"
    >
      <div
        className={`pointer-events-auto flex items-center justify-between gap-2.5 rounded-xl border px-3.5 py-2.5 shadow-2xl shadow-black/75 backdrop-blur-md ${
          isWarning
            ? 'border-amber-500/55 bg-[#1B150E]/95'
            : isSuccess
              ? 'border-emerald-500/50 bg-[#0D1A18]/95'
              : 'border-slate-700/90 bg-[#111827]/95'
        }`}
      >
        <div className="flex min-w-0 flex-1 items-center gap-2">
          {isSuccess && (
            <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" aria-hidden="true" />
          )}
          {isWarning && (
            <AlertTriangle className="h-4 w-4 text-amber-300 shrink-0" aria-hidden="true" />
          )}
          <p className="min-w-0 flex-1 text-xs sm:text-[13px] font-medium text-slate-100 leading-snug">
            {message}
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {onAction && actionLabel && (
            <button
              type="button"
              onClick={onAction}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-cyan-500/50 bg-cyan-500/15 px-3 py-1.5 text-xs font-bold text-cyan-200 transition-colors hover:bg-cyan-500/25 hover:text-white cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
            >
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{actionLabel}</span>
            </button>
          )}

          {onUndo && (
            <button
              type="button"
              onClick={onUndo}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-cyan-500/50 bg-cyan-500/15 px-3 py-1.5 text-xs font-bold text-cyan-200 transition-colors hover:bg-cyan-500/25 hover:text-white cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Undo</span>
            </button>
          )}

          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss notification"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-800 hover:text-slate-100 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}

