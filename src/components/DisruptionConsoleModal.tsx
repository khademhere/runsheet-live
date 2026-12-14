import { FormEvent, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  MicOff,
  Play,
  ShieldAlert,
  Sparkles,
  UserX,
  X,
  ZapOff,
} from 'lucide-react';
import {
  ActiveDisruption,
  DisruptionPresetId,
  EventTimingSummary,
  RecoveryTone,
} from '../types/runsheet';
import {
  DISRUPTION_PRESETS,
  DisruptionPreset,
  getRecoveryToneLabel,
  RECOVERY_TONES,
} from '../utils/disruption';

interface DisruptionConsoleModalProps {
  isOpen: boolean;
  activeEventTitle: string;
  summary: EventTimingSummary;
  recoveryTone: RecoveryTone;
  activeDisruption: ActiveDisruption | null;
  onClose: () => void;
  onSelectTone: (tone: RecoveryTone) => void;
  onSimulateSampleCrisis: () => void;
  onTriggerDisruption: (params: {
    presetId: DisruptionPresetId;
    title: string;
    delayMinutes: number;
  }) => void;
  onOpenRecoveryDrawer: () => void;
}

const DELAY_QUICK_PILLS = [0, 5, 10, 15, 30];

function renderPresetIcon(id: DisruptionPreset['id']) {
  switch (id) {
    case 'chief-guest-late':
      return <Clock className="h-4.5 w-4.5 text-amber-300 shrink-0" aria-hidden="true" />;
    case 'mic-av-issue':
      return <MicOff className="h-4.5 w-4.5 text-rose-300 shrink-0" aria-hidden="true" />;
    case 'performer-no-show':
      return <UserX className="h-4.5 w-4.5 text-amber-300 shrink-0" aria-hidden="true" />;
    case 'power-cut':
      return <ZapOff className="h-4.5 w-4.5 text-red-300 shrink-0" aria-hidden="true" />;
  }
}

export function DisruptionConsoleModal({
  isOpen,
  activeEventTitle,
  summary,
  recoveryTone,
  activeDisruption,
  onClose,
  onSelectTone,
  onSimulateSampleCrisis,
  onTriggerDisruption,
  onOpenRecoveryDrawer,
}: DisruptionConsoleModalProps) {
  const [customTitle, setCustomTitle] = useState('');
  const [customDelay, setCustomDelay] = useState<number>(10);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const handleCustomSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = customTitle.trim();
    if (!trimmed) return;
    onTriggerDisruption({
      presetId: 'custom',
      title: trimmed,
      delayMinutes: Math.max(0, Math.round(customDelay)),
    });
    setCustomTitle('');
    onClose();
  };

  const handlePresetClick = (preset: DisruptionPreset) => {
    onTriggerDisruption({
      presetId: preset.id,
      title: preset.title,
      delayMinutes: preset.delayMinutes,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="disruption-console-title"
    >
      <button
        type="button"
        aria-label="Close disruption console backdrop"
        onClick={onClose}
        className="fixed inset-0 bg-black/75"
      />

      <div className="relative z-10 flex max-h-[92vh] w-full sm:max-w-2xl flex-col overflow-hidden rounded-t-2xl sm:rounded-2xl border border-red-500/35 bg-[#0C1019] shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-800/90 bg-gradient-to-r from-red-950/35 via-[#101522] to-[#0C1019] px-4 py-3.5 sm:px-5 sm:py-4">
          <div className="flex items-start gap-2.5 min-w-0">
            <div className="mt-0.5 flex h-9 w-9 items-center justify-center rounded-lg border border-red-500/45 bg-red-500/15 text-red-300 shrink-0">
              <AlertTriangle className="h-4.5 w-4.5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2
                id="disruption-console-title"
                className="text-base font-bold text-slate-50 leading-snug"
              >
                Live Disruption Console
              </h2>
              <p className="mt-0.5 text-xs text-slate-400 truncate">
                {activeEventTitle || 'Active Show'} · Hard stop{' '}
                <span className="tabular-clock font-semibold text-amber-300">
                  {summary.hardStopTime}
                </span>{' '}
                (currently ends{' '}
                <span
                  className={`tabular-clock font-semibold ${
                    summary.isOverHardStop ? 'text-red-300' : 'text-slate-200'
                  }`}
                >
                  {summary.projectedEndTime}
                </span>
                )
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close disruption console"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-800 bg-[#121825] text-slate-300 transition-colors hover:border-slate-700 hover:text-white cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400 shrink-0"
          >
            <X className="h-4.5 w-4.5" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-4 pt-4 pb-6 sm:px-5 space-y-5">
          {/* Existing Active Crisis Shortcut Banner */}
          {activeDisruption && (
            <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-red-500/45 bg-red-950/30 px-3.5 py-2.5">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  aria-hidden="true"
                  className="h-2 w-2 rounded-full bg-red-400 animate-broadcast-pulse shrink-0"
                />
                <span className="text-xs font-semibold text-red-100 truncate">
                  Active Crisis: {activeDisruption.title}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenRecoveryDrawer();
                }}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-red-400/50 bg-red-500/20 px-2.5 py-1 text-xs font-bold text-red-100 transition-colors hover:bg-red-500/30 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Open Recovery Pack</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          {/* Top Highlight Banner — Preloaded Zero-API Sample Crisis */}
          <section
            aria-label="Try Sample Crisis"
            className="rounded-xl border border-amber-400/45 bg-gradient-to-br from-amber-500/14 via-[#151722] to-emerald-500/10 p-4"
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-300">
                  <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Try Sample Crisis (Instant • No API Call)</span>
                </div>
                <p className="mt-1.5 text-xs sm:text-[13px] leading-relaxed text-slate-200">
                  Cascade a live +30m delay across the schedule and preview the complete 4-Part Crew
                  Recovery Pack in{' '}
                  <strong className="text-cyan-200">{getRecoveryToneLabel(recoveryTone)}</strong>.
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  onSimulateSampleCrisis();
                  onClose();
                }}
                className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-lg border border-amber-300/70 bg-gradient-to-r from-amber-500 to-orange-600 px-4 py-2.5 text-xs sm:text-sm font-bold text-slate-950 shadow-sm transition-colors hover:from-amber-400 hover:to-orange-500 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
              >
                <Play className="h-4 w-4 fill-current shrink-0" aria-hidden="true" />
                <span>Simulate: Chief Guest +30m Late</span>
              </button>
            </div>
          </section>

          {/* Four High-Visibility Quick-Trigger Campus Emergency Presets */}
          <section aria-label="Quick-trigger campus emergency presets">
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                Quick-Trigger Campus Emergencies
              </h3>
              <span className="text-[11px] text-cyan-300/90">
                Shifts timeline + live AI recovery pack
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {DISRUPTION_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handlePresetClick(preset)}
                  className="group flex min-h-[76px] flex-col justify-between rounded-xl border border-red-500/30 bg-[#141118] px-3.5 py-3 text-left transition-colors hover:border-amber-400/60 hover:bg-[#1B151D] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
                >
                  <div className="flex items-start justify-between gap-2 w-full">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-red-500/35 bg-red-500/12 shrink-0">
                        {renderPresetIcon(preset.id)}
                      </div>
                      <span className="text-sm font-bold text-slate-100 group-hover:text-white leading-snug">
                        {preset.title}
                      </span>
                    </div>
                    <span className="tabular-clock rounded-md border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 text-[11px] font-bold text-amber-200 whitespace-nowrap shrink-0">
                      {preset.badgeText}
                    </span>
                  </div>
                  <p className="mt-2 text-[11px] leading-snug text-slate-400 group-hover:text-slate-300">
                    {preset.subtitle}
                  </p>
                </button>
              ))}
            </div>
          </section>

          {/* Custom Disruption Form */}
          <section
            aria-label="Custom disruption log"
            className="rounded-xl border border-slate-800/90 bg-[#090D15] p-4"
          >
            <div className="flex items-center gap-2 mb-3">
              <ShieldAlert className="h-4 w-4 text-amber-400 shrink-0" aria-hidden="true" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-200">
                Custom Disruption &amp; Tone
              </h3>
            </div>

            <form onSubmit={handleCustomSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="custom-disruption-title"
                  className="block text-xs font-semibold text-slate-300"
                >
                  What went wrong?
                </label>
                <input
                  id="custom-disruption-title"
                  type="text"
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  placeholder="e.g., Soundboard rebooting, Dance troupe stuck in traffic"
                  className="mt-1.5 h-11 w-full rounded-lg border border-slate-700/85 bg-[#0D121C] px-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none focus:ring-1 focus:ring-amber-400"
                />
              </div>

              {/* Optional Delay Duration + Quick Pills */}
              <div>
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="custom-disruption-delay"
                    className="text-xs font-semibold text-slate-300"
                  >
                    Delay Duration (minutes)
                  </label>
                  <span className="tabular-clock text-[11px] text-slate-400">
                    {customDelay > 0
                      ? `+${customDelay}m cascade shift`
                      : '0m • Alert without time shift'}
                  </span>
                </div>

                <div className="mt-1.5 flex flex-wrap items-center gap-2">
                  <input
                    id="custom-disruption-delay"
                    type="number"
                    min={0}
                    max={180}
                    value={customDelay}
                    onChange={(e) => {
                      const val = Number.parseInt(e.target.value, 10);
                      setCustomDelay(Number.isNaN(val) ? 0 : Math.max(0, Math.min(180, val)));
                    }}
                    className="tabular-clock h-10 w-20 rounded-lg border border-slate-700/85 bg-[#0D121C] px-2.5 text-center text-sm font-bold text-slate-100 focus:border-amber-400 focus:outline-none focus:ring-1 focus:ring-amber-400"
                  />

                  <div className="flex flex-wrap items-center gap-1.5">
                    {DELAY_QUICK_PILLS.map((mins) => {
                      const isActive = customDelay === mins;
                      return (
                        <button
                          key={mins}
                          type="button"
                          onClick={() => setCustomDelay(mins)}
                          aria-pressed={isActive}
                          className={`tabular-clock min-h-[38px] rounded-lg border px-2.5 py-1 text-xs font-bold transition-colors cursor-pointer ${
                            isActive
                              ? 'border-amber-400/75 bg-amber-500/20 text-amber-200'
                              : 'border-slate-700/80 bg-[#121825] text-slate-300 hover:border-slate-600 hover:text-white'
                          }`}
                        >
                          {mins === 0 ? '0m' : `+${mins}m`}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Language / Tone Selector Pills */}
              <div>
                <span className="block text-xs font-semibold text-slate-300">
                  MC Script Language &amp; Tone
                </span>
                <div
                  className="mt-1.5 grid grid-cols-1 gap-1.5 sm:grid-cols-3"
                  role="group"
                  aria-label="Recovery script language and tone"
                >
                  {RECOVERY_TONES.map((option) => {
                    const isActive = recoveryTone === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        aria-pressed={isActive}
                        onClick={() => onSelectTone(option.value)}
                        className={`min-h-[42px] rounded-lg border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400 ${
                          isActive
                            ? 'border-cyan-400/75 bg-cyan-500/18 text-cyan-100'
                            : 'border-slate-800 bg-[#0D121C] text-slate-400 hover:border-slate-700 hover:text-slate-200'
                        }`}
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:items-center sm:justify-end">
                <button
                  type="button"
                  onClick={onClose}
                  className="inline-flex min-h-[42px] items-center justify-center rounded-lg border border-slate-700 bg-[#121825] px-4 py-2 text-xs font-semibold text-slate-300 transition-colors hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={customTitle.trim().length === 0}
                  className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg border border-red-400/70 bg-gradient-to-r from-amber-600 to-red-600 px-4 py-2 text-xs sm:text-sm font-bold text-white shadow-sm transition-colors hover:from-amber-500 hover:to-red-500 disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
                >
                  <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    {customDelay > 0
                      ? `Shift +${customDelay}m & Generate AI Plan`
                      : 'Log Alert & Generate AI Plan'}
                  </span>
                </button>
              </div>
            </form>
          </section>
        </div>
      </div>
    </div>
  );
}
