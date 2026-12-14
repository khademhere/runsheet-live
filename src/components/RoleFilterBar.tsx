import { Check, Megaphone, Mic, SlidersHorizontal, Users, Video } from 'lucide-react';
import { CrewRoleFilter } from '../types/runsheet';
import { CREW_ROLE_OPTIONS } from '../utils/crewTools';

interface RoleFilterBarProps {
  roleFilter: CrewRoleFilter;
  justCopiedAlert: boolean;
  onSelectRole: (role: CrewRoleFilter) => void;
  onCopyCrewAlert: () => void;
}

const ROLE_ICONS: Record<CrewRoleFilter, typeof Users> = {
  all: Users,
  mc: Mic,
  av: SlidersHorizontal,
  video: Video,
};

const ACTIVE_PILL_STYLES: Record<CrewRoleFilter, string> = {
  all: 'border-emerald-400/65 bg-emerald-500/18 text-emerald-100 shadow-[0_0_12px_rgba(16,185,129,0.16)]',
  mc: 'border-cyan-400/75 bg-cyan-500/20 text-cyan-100 shadow-[0_0_12px_rgba(34,211,238,0.18)]',
  av: 'border-amber-400/75 bg-amber-500/20 text-amber-100 shadow-[0_0_12px_rgba(245,158,11,0.18)]',
  video:
    'border-violet-400/75 bg-violet-500/22 text-violet-100 shadow-[0_0_12px_rgba(167,139,250,0.2)]',
};

const ACTIVE_ICON_STYLES: Record<CrewRoleFilter, string> = {
  all: 'text-emerald-300',
  mc: 'text-cyan-300',
  av: 'text-amber-300',
  video: 'text-violet-300',
};

export function RoleFilterBar({
  roleFilter,
  justCopiedAlert,
  onSelectRole,
  onCopyCrewAlert,
}: RoleFilterBarProps) {
  return (
    <div
      data-testid="role-filter-bar"
      className="sticky top-[148px] lg:top-[64px] z-20 -mx-1 rounded-xl border border-slate-800/95 bg-[#0A0F18]/95 px-2.5 py-2 backdrop-blur-md shadow-lg shadow-black/40 sm:mx-0 sm:px-3 print:hidden"
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        {/* Horizontal Role Pill Strip (never overflows page) */}
        <div
          role="group"
          aria-label="Filter timeline by crew role"
          className="flex min-w-0 items-center gap-1.5 overflow-x-auto pb-0.5 sm:pb-0 no-scrollbar"
        >
          {CREW_ROLE_OPTIONS.map((option) => {
            const Icon = ROLE_ICONS[option.value];
            const isActive = roleFilter === option.value;
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={isActive}
                onClick={() => onSelectRole(option.value)}
                className={`inline-flex min-h-[44px] sm:min-h-[40px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold whitespace-nowrap shrink-0 transition-all active:scale-[0.98] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400 ${
                  isActive
                    ? ACTIVE_PILL_STYLES[option.value]
                    : 'border-slate-800 bg-[#0E1420] text-slate-400 hover:border-slate-700 hover:text-slate-100'
                }`}
              >
                <Icon
                  className={`h-3.5 w-3.5 shrink-0 ${
                    isActive ? ACTIVE_ICON_STYLES[option.value] : 'text-slate-500'
                  }`}
                  aria-hidden="true"
                />
                <span className="sm:hidden">{option.shortLabel}</span>
                <span className="hidden sm:inline">{option.label}</span>
              </button>
            );
          })}
        </div>

        {/* One-Tap Copy Crew Alert CTA */}
        <button
          type="button"
          onClick={onCopyCrewAlert}
          data-testid="copy-crew-alert-btn"
          className={`inline-flex min-h-[44px] sm:min-h-[40px] items-center justify-center gap-1.5 rounded-lg border px-3.5 py-1.5 text-xs font-bold whitespace-nowrap shrink-0 transition-all active:scale-[0.98] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400 ${
            justCopiedAlert
              ? 'border-emerald-400/75 bg-emerald-500/20 text-emerald-200'
              : 'border-cyan-400/55 bg-cyan-500/15 text-cyan-100 hover:border-cyan-300 hover:bg-cyan-500/25 hover:text-white'
          }`}
        >
          {justCopiedAlert ? (
            <>
              <Check className="h-3.5 w-3.5 text-emerald-300 shrink-0" aria-hidden="true" />
              <span>Alert Copied</span>
            </>
          ) : (
            <>
              <Megaphone className="h-3.5 w-3.5 text-cyan-300 shrink-0" aria-hidden="true" />
              <span>Copy Crew Alert</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
