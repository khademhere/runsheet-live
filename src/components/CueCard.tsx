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
import { ComputedCue } from '../types/runsheet';
import { StatusBadge } from './StatusBadge';

interface CueCardProps {
  cue: ComputedCue;
  totalCues: number;
  isSelected: boolean;
  isDragging: boolean;
  isDragOver: boolean;
  onSelect: (cueId: string) => void;
  onMove: (fromIndex: number, direction: -1 | 1) => void;
  onDragStart: (index: number) => void;
  onDragOver: (index: number) => void;
  onDrop: (toIndex: number) => void;
  onDragEnd: () => void;
}

export function CueCard({
  cue,
  totalCues,
  isSelected,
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

  const timeRangeLabel = isCut ? `Cut @ ${cue.startTime}` : `${cue.startTime} – ${cue.endTime}`;
  const displayTitle = cue.title.trim() || 'Untitled Segment';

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
      className={`group flex items-stretch overflow-hidden rounded-xl border transition-all duration-150 ${surfaceClass} ${selectedRingClass} ${dragClass}`}
    >
      {/* Left Rail: Desktop Drag Handle + One-Thumb Move Up / Down Controls */}
      <div className="flex w-10 sm:w-11 shrink-0 flex-col items-center justify-between border-r border-slate-800/75 bg-[#090D15]/70 py-1.5">
        <button
          type="button"
          disabled={!canMoveUp}
          onClick={() => onMove(zeroBasedIndex, -1)}
          aria-label={`Move ${displayTitle} up`}
          title="Move up"
          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-slate-800/90 hover:text-cyan-200 disabled:opacity-25 disabled:cursor-not-allowed cursor-pointer focus-visible:outline-2 focus-visible:outline-cyan-400"
        >
          <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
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
          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-slate-800/90 hover:text-cyan-200 disabled:opacity-25 disabled:cursor-not-allowed cursor-pointer focus-visible:outline-2 focus-visible:outline-cyan-400"
        >
          <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* Main Clickable Cue Body */}
      <button
        type="button"
        onClick={() => onSelect(cue.id)}
        aria-pressed={isSelected}
        aria-label={`Cue ${cueNumber}, ${timeRangeLabel}, ${displayTitle}, ${cue.durationMinutes} minutes, status ${cue.status}${isPastHardStop ? ', past hard stop' : ''}`}
        className="block min-w-0 flex-1 p-3.5 sm:p-4 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-cyan-400"
      >
        {/* Top Row: Time Window + Duration Pill + Hard-Stop Flag + Status Badge */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span className="tabular-clock text-xs font-semibold text-slate-500">{cueNumber}</span>
            <span
              className={`tabular-clock text-sm sm:text-[15px] font-bold tracking-tight whitespace-nowrap ${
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
            <span className="tabular-clock inline-flex items-center rounded-md border border-slate-700/80 bg-[#080B12] px-2 py-0.5 text-[11px] font-medium text-slate-300 whitespace-nowrap">
              {cue.durationMinutes} min
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 shrink-0">
            {isPastHardStop && (
              <span className="inline-flex items-center gap-1 rounded-md border border-red-500/65 bg-red-600/20 px-2 py-0.5 text-[10px] font-bold tracking-wide text-red-200 whitespace-nowrap">
                <AlertTriangle className="h-3 w-3 text-amber-300 shrink-0" aria-hidden="true" />
                <span>PAST HARD STOP</span>
              </span>
            )}
            <StatusBadge status={cue.status} />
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
          className={`mt-2 text-[15px] sm:text-base font-semibold leading-snug tracking-tight ${
            isCut
              ? 'text-slate-400 line-through decoration-slate-500'
              : isDone
                ? 'text-slate-300'
                : 'text-slate-50'
          }`}
        >
          {displayTitle}
        </h2>

        {/* Three Compact Role Note Rows */}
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
              <Video className="h-3.5 w-3.5 text-emerald-400/90 shrink-0" aria-hidden="true" />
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
      </button>
    </article>
  );
}
