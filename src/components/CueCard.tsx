import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ChevronRight,
  GripVertical,
  Mic,
  SlidersHorizontal,
  Video,
} from 'lucide-react';
import { ComputedCue, CrewRoleFilter } from '../types/runsheet';
import { getRoleOption } from '../utils/crewTools';
import { formatTimeWithDayOffset } from '../utils/schedule';
import { StatusBadge } from './StatusBadge';

interface CueCardProps {
  cue: ComputedCue;
  totalCues: number;
  roleFilter: CrewRoleFilter;
  isSelected: boolean;
  isReflowed?: boolean;
  isReflowFlash?: boolean;
  isDragging: boolean;
  isDragOver: boolean;
  onSelect: (cueId: string) => void;
  onMove: (fromIndex: number, direction: -1 | 1) => void;
  onDragStart: (index: number) => void;
  onDragOver: (index: number) => void;
  onDrop: (toIndex: number) => void;
  onDragEnd: () => void;
}

const SINGLE_ROLE_CALLOUT_STYLES: Record<
  Exclude<CrewRoleFilter, 'all'>,
  { box: string; label: string; icon: string; badge: string }
> = {
  mc: {
    box: 'border-cyan-500/35 bg-cyan-950/20',
    label: 'text-cyan-300',
    icon: 'text-cyan-300',
    badge: 'border-cyan-500/45 bg-cyan-500/15 text-cyan-200',
  },
  av: {
    box: 'border-amber-500/35 bg-amber-950/20',
    label: 'text-amber-300',
    icon: 'text-amber-300',
    badge: 'border-amber-500/45 bg-amber-500/15 text-amber-200',
  },
  video: {
    box: 'border-violet-500/40 bg-violet-950/22',
    label: 'text-violet-300',
    icon: 'text-violet-300',
    badge: 'border-violet-500/45 bg-violet-500/15 text-violet-200',
  },
};

export function CueCard({
  cue,
  totalCues,
  roleFilter,
  isSelected,
  isReflowed = false,
  isReflowFlash = false,
  isDragging,
  isDragOver,
  onSelect,
  onMove,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
}: CueCardProps) {
  const zeroBasedIndex = cue.index - 1;
  const cueNumber = String(cue.index).padStart(2, '0');
  const isOnAir = cue.status === 'ON AIR';
  const isNextUp = cue.status === 'NEXT UP';
  const isDone = cue.status === 'DONE';
  const isCut = cue.status === 'CUT';
  const isPastHardStop = cue.isPastHardStop;
  const canMoveUp = zeroBasedIndex > 0;
  const canMoveDown = zeroBasedIndex < totalCues - 1;
  const isSingleRole = roleFilter !== 'all';

  let surfaceClass =
    'bg-[#0E131D] border-slate-800/90 hover:border-slate-700 hover:bg-[#111723]';
  if (isPastHardStop) {
    surfaceClass =
      'bg-red-950/20 border-red-500/60 hover:border-red-400/80 hover:bg-red-950/30';
  } else if (isOnAir) {
    surfaceClass =
      'bg-emerald-950/20 border-emerald-500/45 hover:border-emerald-400/65 hover:bg-emerald-950/30';
  } else if (isNextUp) {
    surfaceClass =
      'bg-[#0F1622] border-cyan-500/35 hover:border-cyan-400/55 hover:bg-[#121B2A]';
  } else if (isDone) {
    surfaceClass =
      'bg-[#0A0E16] border-slate-800/60 opacity-65 hover:opacity-85 hover:border-slate-700/80';
  } else if (isCut) {
    surfaceClass =
      'bg-[#090C13] border-slate-800/50 opacity-55 hover:opacity-75 hover:border-slate-700/70';
  }

  const reflowHighlightClass = isReflowFlash
    ? 'ring-2 ring-emerald-400/85 border-emerald-400/85 bg-emerald-950/25 shadow-[0_0_24px_rgba(16,185,129,0.18)]'
    : isReflowed && !isSelected && !isPastHardStop
      ? 'border-emerald-500/50 bg-[#0E1819]'
      : '';

  const selectedRingClass = isSelected
    ? isPastHardStop
      ? 'ring-2 ring-red-400/80 border-red-400/90 bg-red-950/30 opacity-100'
      : isOnAir
        ? 'ring-2 ring-emerald-400/80 border-emerald-400/90 bg-emerald-950/30 opacity-100'
        : 'ring-2 ring-cyan-400/80 border-cyan-400/80 bg-[#131C2B] opacity-100'
    : '';

  const dragClass = isDragging
    ? 'opacity-45 scale-[0.99]'
    : isDragOver
      ? 'ring-2 ring-cyan-300 border-cyan-400'
      : '';

  const startDisplay = formatTimeWithDayOffset(cue.startTime, cue.startDayOffset);
  const endDisplay = formatTimeWithDayOffset(cue.endTime, cue.endDayOffset);
  const timeRangeLabel = isCut ? `Cut @ ${startDisplay}` : `${startDisplay} – ${endDisplay}`;
  const displayTitle = cue.title.trim() || 'Untitled Segment';
  const activeRoleMeta = getRoleOption(roleFilter);

  const focusedNoteText =
    roleFilter === 'mc'
      ? cue.mcCue
      : roleFilter === 'av'
        ? cue.stageAvNote
        : roleFilter === 'video'
          ? cue.videographerNote
          : '';

  const FocusedRoleIcon =
    roleFilter === 'mc' ? Mic : roleFilter === 'av' ? SlidersHorizontal : Video;

  return (
    <article
      draggable
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', String(zeroBasedIndex));
        onDragStart(zeroBasedIndex);
      }}
      onDragOver={(e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        onDragOver(zeroBasedIndex);
      }}
      onDrop={(e) => {
        e.preventDefault();
        onDrop(zeroBasedIndex);
      }}
      onDragEnd={onDragEnd}
      className={`group flex items-stretch overflow-hidden rounded-xl border transition-all duration-300 ${surfaceClass} ${reflowHighlightClass} ${selectedRingClass} ${dragClass}`}
    >
      {/* Left Rail: Desktop Drag Handle + One-Thumb 44px Move Up / Down Controls */}
      <div className="flex w-11 shrink-0 flex-col items-center justify-between border-r border-slate-800/75 bg-[#090D15]/70 py-1 gap-1">
        <button
          type="button"
          disabled={!canMoveUp}
          onClick={() => onMove(zeroBasedIndex, -1)}
          aria-label={`Move ${displayTitle} up`}
          title="Move up"
          className="inline-flex h-11 w-11 sm:h-9 sm:w-9 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-slate-800/90 hover:text-cyan-200 active:bg-slate-800 disabled:opacity-25 disabled:cursor-not-allowed cursor-pointer focus-visible:outline-2 focus-visible:outline-cyan-400"
        >
          <ArrowUp className="h-4 w-4 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
        </button>

        <div
          aria-hidden="true"
          title="Drag to reorder"
          className="hidden sm:flex h-6 w-6 items-center justify-center text-slate-600 group-hover:text-slate-400 cursor-grab active:cursor-grabbing"
        >
          <GripVertical className="h-4 w-4" />
        </div>

        <button
          type="button"
          disabled={!canMoveDown}
          onClick={() => onMove(zeroBasedIndex, 1)}
          aria-label={`Move ${displayTitle} down`}
          title="Move down"
          className="inline-flex h-11 w-11 sm:h-9 sm:w-9 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-slate-800/90 hover:text-cyan-200 active:bg-slate-800 disabled:opacity-25 disabled:cursor-not-allowed cursor-pointer focus-visible:outline-2 focus-visible:outline-cyan-400"
        >
          <ArrowDown className="h-4 w-4 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* Main Clickable Cue Body */}
      <button
        type="button"
        onClick={() => onSelect(cue.id)}
        aria-pressed={isSelected}
        aria-label={`Cue ${cueNumber}, ${timeRangeLabel}, ${displayTitle}, ${cue.durationMinutes} minutes, status ${cue.status}${isPastHardStop ? ', past hard stop' : ''}${isReflowed ? ', reflowed' : ''}`}
        className={`block min-w-0 flex-1 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-cyan-400 ${
          isSingleRole ? 'p-4 sm:p-5' : 'p-3.5 sm:p-4'
        }`}
      >
        {/* Top Row: Time Window + Duration Pill + Hard-Stop Flag + Reflowed Tag + Status Badge */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span className="tabular-clock text-xs font-semibold text-slate-500">{cueNumber}</span>
            <span
              className={`tabular-clock font-bold tracking-tight whitespace-nowrap ${
                isSingleRole ? 'text-base sm:text-lg' : 'text-sm sm:text-[15px]'
              } ${
                isPastHardStop
                  ? 'text-red-300'
                  : isOnAir
                    ? 'text-emerald-300'
                    : isNextUp
                      ? 'text-cyan-300'
                      : isCut
                        ? 'text-slate-400 line-through'
                        : 'text-slate-100'
              }`}
            >
              {timeRangeLabel}
            </span>
            <span
              className={`tabular-clock inline-flex items-center rounded-md border px-2 py-0.5 font-semibold whitespace-nowrap ${
                roleFilter === 'av'
                  ? 'border-amber-500/45 bg-amber-500/14 text-xs text-amber-200'
                  : isSingleRole
                    ? 'border-slate-700/80 bg-[#080B12] text-xs text-slate-200'
                    : 'border-slate-700/80 bg-[#080B12] text-[11px] font-medium text-slate-300'
              }`}
            >
              {cue.durationMinutes} min
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 shrink-0">
            {isReflowed && (
              <span className="inline-flex items-center rounded-md border border-emerald-400/55 bg-emerald-500/18 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-emerald-200 whitespace-nowrap">
                Reflowed
              </span>
            )}
            {isPastHardStop && (
              <span className="inline-flex items-center gap-1 rounded-md border border-red-500/65 bg-red-600/20 px-2 py-0.5 text-[10px] font-bold tracking-wide text-red-200 whitespace-nowrap">
                <AlertTriangle className="h-3 w-3 text-amber-300 shrink-0" aria-hidden="true" />
                <span>PAST HARD STOP</span>
              </span>
            )}
            <StatusBadge status={cue.status} size={roleFilter === 'av' ? 'md' : 'sm'} />
            <ChevronRight
              aria-hidden="true"
              className={`h-4 w-4 transition-transform duration-150 ${
                isSelected
                  ? 'text-cyan-300 translate-x-0.5'
                  : 'text-slate-600 group-hover:text-slate-400 group-hover:translate-x-0.5'
              }`}
            />
          </div>
        </div>

        {/* Segment Title */}
        <h2
          className={`leading-snug tracking-tight ${
            isSingleRole
              ? 'mt-2.5 text-base sm:text-[18px] font-bold'
              : 'mt-2 text-[15px] sm:text-base font-semibold'
          } ${
            isCut
              ? 'text-slate-400 line-through decoration-slate-500'
              : isDone
                ? 'text-slate-300'
                : 'text-slate-50'
          }`}
        >
          {displayTitle}
        </h2>

        {/* Role-Filtered View: Single Enlarged High-Contrast Cue Block OR All Crew 3-Row Grid */}
        {isSingleRole ? (
          <div
            data-testid={`focused-role-note-${roleFilter}`}
            className={`mt-3.5 rounded-lg border px-3.5 py-3 ${SINGLE_ROLE_CALLOUT_STYLES[roleFilter].box}`}
          >
            <div className="flex items-center gap-1.5">
              <FocusedRoleIcon
                className={`h-4 w-4 shrink-0 ${SINGLE_ROLE_CALLOUT_STYLES[roleFilter].icon}`}
                aria-hidden="true"
              />
              <span
                className={`text-[11px] font-bold uppercase tracking-wider ${SINGLE_ROLE_CALLOUT_STYLES[roleFilter].label}`}
              >
                {activeRoleMeta.noteLabel}
              </span>
            </div>
            <p
              className={`mt-1.5 text-sm sm:text-[15px] leading-[1.6] ${
                focusedNoteText ? 'font-medium text-slate-50' : 'text-slate-400 italic'
              }`}
            >
              {focusedNoteText || activeRoleMeta.emptyNoteText}
            </p>
          </div>
        ) : (
          <div className="mt-3 divide-y divide-slate-800/70 border-t border-slate-800/75 text-xs sm:text-[13px]">
            <div className="grid grid-cols-[96px_minmax(0,1fr)] sm:grid-cols-[118px_minmax(0,1fr)] items-start gap-2 py-2">
              <span className="inline-flex items-center gap-1.5 font-medium text-slate-400 whitespace-nowrap">
                <SlidersHorizontal
                  className="h-3.5 w-3.5 text-amber-400/90 shrink-0"
                  aria-hidden="true"
                />
                <span>Stage &amp; AV</span>
              </span>
              <span
                className={`leading-relaxed line-clamp-2 ${
                  cue.stageAvNote ? 'text-slate-300' : 'text-slate-500 italic'
                }`}
              >
                {cue.stageAvNote || 'No stage or AV note yet'}
              </span>
            </div>

            <div className="grid grid-cols-[96px_minmax(0,1fr)] sm:grid-cols-[118px_minmax(0,1fr)] items-start gap-2 py-2">
              <span className="inline-flex items-center gap-1.5 font-medium text-slate-400 whitespace-nowrap">
                <Mic className="h-3.5 w-3.5 text-cyan-400/90 shrink-0" aria-hidden="true" />
                <span>MC Cue</span>
              </span>
              <span
                className={`leading-relaxed line-clamp-2 ${
                  cue.mcCue ? 'text-slate-300' : 'text-slate-500 italic'
                }`}
              >
                {cue.mcCue || 'No MC cue yet'}
              </span>
            </div>

            <div className="grid grid-cols-[96px_minmax(0,1fr)] sm:grid-cols-[118px_minmax(0,1fr)] items-start gap-2 pt-2">
              <span className="inline-flex items-center gap-1.5 font-medium text-slate-400 whitespace-nowrap">
                <Video className="h-3.5 w-3.5 text-violet-400/90 shrink-0" aria-hidden="true" />
                <span>Videographer</span>
              </span>
              <span
                className={`leading-relaxed line-clamp-2 ${
                  cue.videographerNote ? 'text-slate-300' : 'text-slate-500 italic'
                }`}
              >
                {cue.videographerNote || 'No camera shot note yet'}
              </span>
            </div>
          </div>
        )}
      </button>
    </article>
  );
}
