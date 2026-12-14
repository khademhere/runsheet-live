import { useEffect, useRef, useState } from 'react';
import { AlertCircle, Check, Copy, Megaphone, X } from 'lucide-react';

interface CrewAlertModalProps {
  isOpen: boolean;
  message: string;
  clipboardBlocked: boolean;
  onClose: () => void;
  onCopyAgain: () => Promise<boolean>;
}

export function CrewAlertModal({
  isOpen,
  message,
  clipboardBlocked,
  onClose,
  onCopyAgain,
}: CrewAlertModalProps) {
  const [copiedHere, setCopiedHere] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setCopiedHere(false);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (isOpen && clipboardBlocked && textareaRef.current) {
      textareaRef.current.focus();
      textareaRef.current.select();
    }
  }, [isOpen, clipboardBlocked]);

  if (!isOpen) return null;

  const handleCopyClick = async () => {
    const ok = await onCopyAgain();
    if (ok) {
      setCopiedHere(true);
      window.setTimeout(() => setCopiedHere(false), 2200);
    } else if (textareaRef.current) {
      textareaRef.current.focus();
      textareaRef.current.select();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 print:hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby="crew-alert-modal-title"
    >
      <button
        type="button"
        aria-label="Close Crew Alert preview"
        onClick={onClose}
        className="fixed inset-0 bg-black/75 backdrop-blur-xs"
      />

      <div className="relative z-10 flex max-h-[88vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-slate-700/90 bg-[#0D131E] shadow-2xl shadow-black/80">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-800 px-4 py-3.5 sm:px-5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-cyan-500/45 bg-cyan-500/15 text-cyan-300 shrink-0">
              <Megaphone className="h-4.5 w-4.5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2
                id="crew-alert-modal-title"
                className="text-sm sm:text-base font-bold text-slate-50 truncate"
              >
                Crew Broadcast Alert
              </h2>
              <p className="text-[11px] text-slate-400">
                Plain-text format ready for WhatsApp &amp; Messenger groups
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-800 bg-[#121826] text-slate-300 transition-colors hover:border-slate-700 hover:text-white cursor-pointer shrink-0"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-5 space-y-3">
          {clipboardBlocked && (
            <div className="flex items-start gap-2 rounded-lg border border-amber-500/45 bg-amber-950/35 px-3 py-2.5 text-xs text-amber-200">
              <AlertCircle className="mt-0.5 h-4 w-4 text-amber-300 shrink-0" aria-hidden="true" />
              <span>
                Automatic clipboard copy was blocked by your browser. Tap <strong>Select All</strong>{' '}
                below or press Ctrl+C / Cmd+C to copy.
              </span>
            </div>
          )}

          <label htmlFor="crew-alert-preview-text" className="sr-only">
            Crew alert message text
          </label>
          <textarea
            ref={textareaRef}
            id="crew-alert-preview-text"
            readOnly
            rows={13}
            value={message}
            className="w-full resize-none rounded-xl border border-slate-800 bg-[#070B12] p-3.5 font-mono text-xs sm:text-[13px] leading-relaxed text-slate-100 focus:border-cyan-400 focus:outline-none"
          />
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-800 px-4 py-3 sm:px-5">
          <button
            type="button"
            onClick={() => {
              if (textareaRef.current) {
                textareaRef.current.focus();
                textareaRef.current.select();
              }
            }}
            className="inline-flex min-h-[42px] items-center justify-center rounded-lg border border-slate-700/85 bg-[#121826] px-3.5 py-2 text-xs font-semibold text-slate-200 transition-colors hover:border-slate-600 hover:text-white cursor-pointer"
          >
            Select All
          </button>

          <button
            type="button"
            onClick={handleCopyClick}
            className={`inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg border px-4 py-2 text-xs font-bold transition-colors cursor-pointer ${
              copiedHere
                ? 'border-emerald-400/70 bg-emerald-500/20 text-emerald-200'
                : 'border-cyan-400/70 bg-cyan-600 text-white hover:bg-cyan-500'
            }`}
          >
            {copiedHere ? (
              <>
                <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Copied to Clipboard</span>
              </>
            ) : (
              <>
                <Copy className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Copy Alert</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
