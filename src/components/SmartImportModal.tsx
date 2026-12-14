import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Camera,
  CheckCircle2,
  Clock,
  FileText,
  Loader2,
  Mic,
  PlusCircle,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';
import { computeEventSchedule, computeEventSummary } from '../utils/schedule';
import {
  draftToPreviewEvent,
  normalizeParsedSchedule,
  ParsedScheduleDraft,
  RawParsedScheduleInput,
  SAMPLE_MESSY_SCHEDULE,
} from '../utils/smartImport';

interface SmartImportModalProps {
  isOpen: boolean;
  activeEventTitle: string;
  onClose: () => void;
  onCreateNewEvent: (draft: ParsedScheduleDraft) => void;
  onReplaceCurrentEvent: (draft: ParsedScheduleDraft) => void;
}

type ImportStep = 'input' | 'preview';

export function SmartImportModal({
  isOpen,
  activeEventTitle,
  onClose,
  onCreateNewEvent,
  onReplaceCurrentEvent,
}: SmartImportModalProps) {
  const [step, setStep] = useState<ImportStep>('input');
  const [rawText, setRawText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [draft, setDraft] = useState<ParsedScheduleDraft | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isLoading) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isLoading, onClose]);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen]);

  const previewData = useMemo(() => {
    if (!draft) return null;
    const previewEvent = draftToPreviewEvent(draft);
    const computedCues = computeEventSchedule(previewEvent);
    const summary = computeEventSummary(previewEvent, computedCues);
    return { computedCues, summary };
  }, [draft]);

  if (!isOpen) return null;

  const handleLoadSample = () => {
    setRawText(SAMPLE_MESSY_SCHEDULE);
    setErrorMessage(null);
  };

  const handleParseSchedule = async () => {
    const trimmed = rawText.trim();
    if (!trimmed || isLoading) return;

    setIsLoading(true);
    setErrorMessage(null);

    try {
      const response = await fetch('/api/smart-import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rawText: trimmed }),
      });

      let payload: (RawParsedScheduleInput & { error?: string }) | null = null;
      try {
        payload = (await response.json()) as RawParsedScheduleInput & { error?: string };
      } catch {
        payload = null;
      }

      if (!response.ok) {
        setErrorMessage(
          payload?.error ||
            'Could not parse that schedule right now. Your text is safe—please check it and try again.'
        );
        return;
      }

      const normalized = normalizeParsedSchedule(payload ?? {});
      if (normalized.cues.length === 0) {
        setErrorMessage(
          'No valid cues could be extracted from that text. Try pasting segment names or times and parse again.'
        );
        return;
      }

      setDraft(normalized);
      setStep('preview');
    } catch {
      setErrorMessage(
        'Network error while reaching the schedule parser. Your pasted text is intact—please try again.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleRemovePreviewCue = (cueId: string) => {
    setDraft((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        cues: prev.cues.filter((c) => c.id !== cueId),
      };
    });
  };

  const handleConfirmCreateNew = () => {
    if (!draft || draft.cues.length === 0) return;
    onCreateNewEvent(draft);
    setStep('input');
    setDraft(null);
    setRawText('');
    setErrorMessage(null);
    onClose();
  };

  const handleConfirmReplaceCurrent = () => {
    if (!draft || draft.cues.length === 0) return;
    onReplaceCurrentEvent(draft);
    setStep('input');
    setDraft(null);
    setRawText('');
    setErrorMessage(null);
    onClose();
  };

  const handleCloseSafe = () => {
    if (isLoading) return;
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="smart-import-modal-title"
    >
      <button
        type="button"
        aria-label="Close smart import backdrop"
        onClick={handleCloseSafe}
        className="fixed inset-0 bg-black/75"
      />

      <div className="relative z-10 flex max-h-[92vh] w-full sm:max-w-2xl flex-col overflow-hidden rounded-t-2xl sm:rounded-2xl border border-slate-700/85 bg-[#0D121C] shadow-2xl">
        {/* Modal Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-800/90 px-4 py-3.5 sm:px-5 sm:py-4">
          <div className="flex items-start gap-2.5 min-w-0">
            <div className="mt-0.5 flex h-9 w-9 items-center justify-center rounded-lg border border-cyan-500/40 bg-cyan-500/12 text-cyan-300 shrink-0">
              <Sparkles className="h-4.5 w-4.5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2
                id="smart-import-modal-title"
                className="text-base font-bold text-slate-50 leading-snug"
              >
                {step === 'input' ? 'Smart Schedule Import' : 'Review & Confirm Run-Sheet'}
              </h2>
              <p className="mt-0.5 text-xs text-slate-400 leading-relaxed">
                {step === 'input'
                  ? 'Paste any messy event plan from WhatsApp, Messenger, Facebook, or notes — RunSheet Live will structure it into timed backstage cues.'
                  : 'Verify the parsed timing and cues below before creating a new show or replacing the current one.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleCloseSafe}
            disabled={isLoading}
            aria-label="Close smart import modal"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-800 bg-[#121825] text-slate-300 transition-colors hover:border-slate-700 hover:text-white disabled:opacity-40 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400 shrink-0"
          >
            <X className="h-4.5 w-4.5" aria-hidden="true" />
          </button>
        </div>

        {/* STEP 1: RAW TEXT INPUT */}
        {step === 'input' && (
          <>
            <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-5 space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="smart-import-raw-textarea"
                  className="text-xs font-semibold text-slate-300"
                >
                  Raw Schedule / Notes
                </label>

                <button
                  type="button"
                  onClick={handleLoadSample}
                  disabled={isLoading}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-cyan-500/45 bg-cyan-500/12 px-3 py-1.5 text-xs font-semibold text-cyan-200 transition-colors hover:border-cyan-400/75 hover:bg-cyan-500/20 hover:text-white disabled:opacity-45 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
                >
                  <FileText className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Load Sample Messy Schedule</span>
                </button>
              </div>

              <textarea
                id="smart-import-raw-textarea"
                value={rawText}
                onChange={(e) => {
                  setRawText(e.target.value);
                  if (errorMessage) setErrorMessage(null);
                }}
                disabled={isLoading}
                rows={10}
                placeholder={`Paste raw messages or bullet points here...\nExample:\n- Doors open 6:00pm, chill lobby playlist\n- Chief guest speech ~15 mins (crest ready?)\n- Band set 7:45ish, sound check laptop backing track\n- Auditorium closes sharp 9:30pm!`}
                className="w-full min-h-[210px] sm:min-h-[245px] resize-y rounded-xl border border-slate-700/85 bg-[#080B12] px-3.5 py-3 text-sm leading-relaxed text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none focus:ring-1 focus:ring-cyan-400 disabled:opacity-60"
              />

              {errorMessage && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-xl border border-red-500/45 bg-red-950/35 px-3.5 py-3 text-xs sm:text-[13px] text-red-200"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 text-red-400 shrink-0" aria-hidden="true" />
                  <p className="leading-relaxed">{errorMessage}</p>
                </div>
              )}

              {isLoading && (
                <div
                  role="status"
                  aria-live="polite"
                  data-testid="smart-import-loading-skeleton"
                  className="rounded-xl border border-cyan-500/35 bg-gradient-to-b from-cyan-950/25 to-[#090D15] p-4 space-y-3.5"
                >
                  <div className="flex items-start gap-3">
                    <div className="mt-0.5 flex h-9 w-9 items-center justify-center rounded-lg border border-cyan-400/45 bg-cyan-500/15 text-cyan-300 shrink-0">
                      <Loader2 className="h-4.5 w-4.5 animate-spin" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-bold text-cyan-100">
                        Analyzing schedule structure...
                      </p>
                      <p className="mt-0.5 text-[11px] text-cyan-200/75 leading-relaxed">
                        Extracting segment timings, venue hard stop, and crew cues for Stage/AV, MC, and Videographer.
                      </p>
                    </div>
                  </div>

                  {/* Dark-Mode Broadcast Skeleton Cue Cards */}
                  <div className="space-y-2" aria-hidden="true">
                    {[0, 1, 2].map((idx) => (
                      <div
                        key={idx}
                        className="rounded-lg border border-slate-800/90 bg-[#0C121D] p-3 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <div className="h-3.5 w-24 rounded animate-broadcast-shimmer" />
                            <div className="h-3.5 w-11 rounded animate-broadcast-shimmer" />
                          </div>
                          <div className="h-4 w-14 rounded animate-broadcast-shimmer" />
                        </div>
                        <div className="h-4 w-3/5 rounded animate-broadcast-shimmer" />
                        <div className="h-3 w-11/12 rounded animate-broadcast-shimmer opacity-75" />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-col gap-2.5 border-t border-slate-800/90 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:px-5">
              <p className="text-[11px] text-slate-400">
                Uses 1 fast Gemini Flash call · Everything else runs 100% locally.
              </p>

              <div className="flex items-center justify-end gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleCloseSafe}
                  disabled={isLoading}
                  className="inline-flex min-h-[42px] items-center justify-center rounded-lg border border-slate-700 bg-[#121825] px-4 py-2 text-xs font-semibold text-slate-300 transition-colors hover:text-white disabled:opacity-45 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleParseSchedule}
                  disabled={rawText.trim().length === 0 || isLoading}
                  className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg border border-cyan-400/70 bg-cyan-600 px-4 py-2 text-xs sm:text-sm font-bold text-white shadow-sm transition-colors hover:bg-cyan-500 disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />
                      <span>Parsing...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>Parse Schedule with AI</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </>
        )}

        {/* STEP 2: INTERACTIVE PREVIEW & CONFIRMATION */}
        {step === 'preview' && draft && previewData && (
          <>
            <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-5 space-y-4">
              {/* Editable Event Summary Header */}
              <div className="rounded-xl border border-slate-800 bg-[#090D15] p-3.5 space-y-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="import-preview-title"
                      className="block text-[11px] font-semibold uppercase tracking-wide text-slate-400"
                    >
                      Event Title
                    </label>
                    <input
                      id="import-preview-title"
                      type="text"
                      value={draft.eventTitle}
                      onChange={(e) =>
                        setDraft((prev) => (prev ? { ...prev, eventTitle: e.target.value } : prev))
                      }
                      className="mt-1 h-10 w-full rounded-lg border border-slate-700/85 bg-[#0D121C] px-3 text-sm font-semibold text-slate-100 focus:border-cyan-400 focus:outline-none focus:ring-1 focus:ring-cyan-400"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="import-preview-venue"
                      className="block text-[11px] font-semibold uppercase tracking-wide text-slate-400"
                    >
                      Venue
                    </label>
                    <input
                      id="import-preview-venue"
                      type="text"
                      value={draft.venue}
                      onChange={(e) =>
                        setDraft((prev) => (prev ? { ...prev, venue: e.target.value } : prev))
                      }
                      className="mt-1 h-10 w-full rounded-lg border border-slate-700/85 bg-[#0D121C] px-3 text-sm text-slate-200 focus:border-cyan-400 focus:outline-none focus:ring-1 focus:ring-cyan-400"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="import-preview-start"
                      className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400"
                    >
                      <Clock className="h-3.5 w-3.5 text-cyan-400" aria-hidden="true" />
                      <span>Start Time</span>
                    </label>
                    <input
                      id="import-preview-start"
                      type="time"
                      value={draft.startTime}
                      onChange={(e) => {
                        if (e.target.value) {
                          setDraft((prev) =>
                            prev ? { ...prev, startTime: e.target.value } : prev
                          );
                        }
                      }}
                      className="tabular-clock mt-1 h-10 w-full rounded-lg border border-slate-700/85 bg-[#0D121C] px-3 text-sm font-semibold text-slate-100 focus:border-cyan-400 focus:outline-none focus:ring-1 focus:ring-cyan-400"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="import-preview-hard-stop"
                      className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400"
                    >
                      <ShieldAlert className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                      <span>Venue Hard Stop</span>
                    </label>
                    <input
                      id="import-preview-hard-stop"
                      type="time"
                      value={draft.hardStopTime}
                      onChange={(e) => {
                        if (e.target.value) {
                          setDraft((prev) =>
                            prev ? { ...prev, hardStopTime: e.target.value } : prev
                          );
                        }
                      }}
                      className="tabular-clock mt-1 h-10 w-full rounded-lg border border-slate-700/85 bg-[#0D121C] px-3 text-sm font-semibold text-amber-300 focus:border-amber-400 focus:outline-none focus:ring-1 focus:ring-amber-400"
                    />
                  </div>
                </div>

                {/* Live Parsed Schedule Metrics & Hard-Stop Alert */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-2.5 text-xs">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-slate-300">
                    <span className="tabular-clock font-semibold text-slate-100">
                      {previewData.summary.totalSegments}{' '}
                      {previewData.summary.totalSegments === 1 ? 'segment' : 'segments'}
                    </span>
                    <span className="text-slate-600">·</span>
                    <span className="tabular-clock text-slate-300">
                      {previewData.summary.startTime} – {previewData.summary.projectedEndTime} (
                      {previewData.summary.totalDurationMinutes} min)
                    </span>
                  </div>

                  {previewData.summary.isOverHardStop ? (
                    <span className="inline-flex items-center gap-1.5 font-semibold text-red-300">
                      <AlertTriangle className="h-3.5 w-3.5 text-red-400 shrink-0" aria-hidden="true" />
                      <span className="tabular-clock">
                        Overruns hard stop by {previewData.summary.overrunMinutes}m
                      </span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 font-medium text-emerald-300">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
                      <span className="tabular-clock">
                        {previewData.summary.bufferMinutes}m buffer before hard stop
                      </span>
                    </span>
                  )}
                </div>
              </div>

              {previewData.summary.isOverHardStop && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-xl border border-red-500/45 bg-red-950/30 px-3.5 py-2.5 text-xs text-red-200"
                >
                  <AlertTriangle className="mt-0.5 h-4 w-4 text-red-400 shrink-0" aria-hidden="true" />
                  <p className="leading-relaxed">
                    This parsed schedule finishes at{' '}
                    <strong className="tabular-clock text-red-100">
                      {previewData.summary.projectedEndTime}
                    </strong>{' '}
                    —{' '}
                    <strong className="tabular-clock text-red-100">
                      {previewData.summary.overrunMinutes} minutes
                    </strong>{' '}
                    past the{' '}
                    <strong className="tabular-clock text-red-100">
                      {previewData.summary.hardStopTime}
                    </strong>{' '}
                    hard stop. You can remove cues below or trim durations after importing.
                  </p>
                </div>
              )}

              {/* Parsed Cues Preview List */}
              {previewData.computedCues.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-700 bg-[#0A0E16] px-4 py-8 text-center">
                  <p className="text-sm font-semibold text-slate-200">
                    All parsed cues were removed
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    Go back to edit your raw text and re-parse to import cues.
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  {previewData.computedCues.map((cue) => (
                    <div
                      key={cue.id}
                      className={`rounded-xl border px-3.5 py-3 transition-colors ${
                        cue.isPastHardStop
                          ? 'border-red-500/45 bg-red-950/18'
                          : 'border-slate-800/90 bg-[#0A0F18]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="tabular-clock text-[11px] font-bold text-slate-500">
                              #{String(cue.index).padStart(2, '0')}
                            </span>
                            <span className="tabular-clock text-xs font-semibold text-cyan-300">
                              {cue.startTime} – {cue.endTime}
                            </span>
                            <span className="tabular-clock rounded border border-slate-700/80 bg-[#121927] px-1.5 py-0.5 text-[11px] font-semibold text-slate-200">
                              {cue.durationMinutes}m
                            </span>
                            {cue.index === 1 && (
                              <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                                Starts On Air
                              </span>
                            )}
                            {cue.index === 2 && (
                              <span className="rounded bg-cyan-500/15 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-cyan-300">
                                Next Up
                              </span>
                            )}
                            {cue.isPastHardStop && (
                              <span className="rounded bg-red-500/20 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-red-300">
                                Past Hard Stop
                              </span>
                            )}
                          </div>

                          <h3 className="mt-1.5 text-sm font-bold text-slate-100 leading-snug">
                            {cue.title}
                          </h3>

                          <div className="mt-2 grid grid-cols-1 gap-1 text-[11px] text-slate-400">
                            <p className="flex items-start gap-1.5">
                              <Wrench
                                className="mt-0.5 h-3 w-3 text-amber-400/85 shrink-0"
                                aria-hidden="true"
                              />
                              <span className="line-clamp-2">
                                <strong className="text-slate-300">Stage/AV:</strong>{' '}
                                {cue.stageAvNote}
                              </span>
                            </p>
                            <p className="flex items-start gap-1.5">
                              <Mic
                                className="mt-0.5 h-3 w-3 text-cyan-400/85 shrink-0"
                                aria-hidden="true"
                              />
                              <span className="line-clamp-2">
                                <strong className="text-slate-300">MC:</strong> {cue.mcCue}
                              </span>
                            </p>
                            <p className="flex items-start gap-1.5">
                              <Camera
                                className="mt-0.5 h-3 w-3 text-emerald-400/85 shrink-0"
                                aria-hidden="true"
                              />
                              <span className="line-clamp-2">
                                <strong className="text-slate-300">Video:</strong>{' '}
                                {cue.videographerNote}
                              </span>
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleRemovePreviewCue(cue.id)}
                          aria-label={`Remove cue ${cue.title}`}
                          title="Remove cue before importing"
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-800 bg-[#121826] text-slate-400 transition-colors hover:border-rose-500/50 hover:bg-rose-950/30 hover:text-rose-300 cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-400"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Preview Confirmation Footer */}
            <div className="border-t border-slate-800/90 px-4 py-3.5 sm:px-5 space-y-2.5">
              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
                <button
                  type="button"
                  onClick={() => {
                    setStep('input');
                    setErrorMessage(null);
                  }}
                  className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-[#121825] px-3.5 py-2 text-xs font-semibold text-slate-300 transition-colors hover:border-slate-600 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Back to Edit Text</span>
                </button>

                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <button
                    type="button"
                    onClick={handleConfirmReplaceCurrent}
                    disabled={draft.cues.length === 0}
                    className="inline-flex min-h-[44px] flex-col items-center justify-center rounded-lg border border-amber-500/45 bg-amber-500/12 px-3.5 py-1.5 text-center transition-colors hover:border-amber-400/75 hover:bg-amber-500/20 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
                  >
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-200 whitespace-nowrap">
                      <RefreshCw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Replace Current Event</span>
                    </span>
                    <span className="text-[10px] text-amber-300/80 max-w-[200px] truncate">
                      Overwrites &ldquo;{activeEventTitle || 'active show'}&rdquo;
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={handleConfirmCreateNew}
                    disabled={draft.cues.length === 0}
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-cyan-400/70 bg-cyan-600 px-4 py-2 text-xs sm:text-sm font-bold text-white shadow-sm transition-colors hover:bg-cyan-500 disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
                  >
                    <PlusCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Create New Event</span>
                  </button>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
