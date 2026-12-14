import { CheckCircle2, Eye, RotateCcw, X } from 'lucide-react';

interface UndoToastProps {
  message: string;
  tone?: 'default' | 'success';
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

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-1/2 z-50 w-[calc(100%-24px)] max-w-lg -translate-x-1/2 print:hidden"
    >
      <div
        className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 shadow-2xl shadow-black/70 ${
          isSuccess
            ? 'border-emerald-500/50 bg-[#0D1A18]'
            : 'border-slate-700/90 bg-[#111827]'
        }`}
      >
        <div className="flex min-w-0 flex-1 items-center gap-2">
          {isSuccess && (
            <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" aria-hidden="true" />
          )}
          <p className="min-w-0 flex-1 text-xs sm:text-sm font-medium text-slate-100 truncate">
            {message}
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {onAction && actionLabel && (
            <button
              type="button"
              onClick={onAction}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-cyan-500/50 bg-cyan-500/15 px-3 py-1.5 text-xs font-bold text-cyan-200 transition-colors hover:bg-cyan-500/25 hover:text-white cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
            >
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{actionLabel}</span>
            </button>
          )}

          {onUndo && (
            <button
              type="button"
              onClick={onUndo}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-cyan-500/50 bg-cyan-500/15 px-3 py-1.5 text-xs font-bold text-cyan-200 transition-colors hover:bg-cyan-500/25 hover:text-white cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Undo</span>
            </button>
          )}

          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss notification"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-800 hover:text-slate-100 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}

