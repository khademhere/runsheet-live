import { CueStatus } from '../types/runsheet';

interface StatusBadgeProps {
  status: CueStatus;
  size?: 'sm' | 'md';
}

const STATUS_STYLES: Record<CueStatus, string> = {
  'ON AIR':
    'bg-emerald-500/15 text-emerald-300 border-emerald-500/45 shadow-[0_0_12px_rgba(16,185,129,0.18)]',
  'NEXT UP': 'bg-cyan-500/15 text-cyan-300 border-cyan-500/40',
  UPCOMING: 'bg-slate-800/85 text-slate-300 border-slate-700/80',
  DONE: 'bg-slate-900/90 text-slate-400 border-slate-800',
  CUT: 'bg-rose-950/60 text-rose-300/85 border-rose-800/60',
};

export function StatusBadge({ status, size = 'sm' }: StatusBadgeProps) {
  const paddingClass = size === 'md' ? 'px-2.5 py-1 text-xs' : 'px-2 py-0.5 text-[11px]';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border font-semibold tracking-wide whitespace-nowrap shrink-0 ${paddingClass} ${STATUS_STYLES[status]}`}
    >
      {status === 'ON AIR' && (
        <span
          aria-hidden="true"
          className="h-2 w-2 rounded-full bg-emerald-400 animate-broadcast-pulse"
        />
      )}
      {status}
    </span>
  );
}
