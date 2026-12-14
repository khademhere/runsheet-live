import {
  ActiveDisruption,
  ComputedCue,
  CrewRoleFilter,
  EventTimingSummary,
  RunSheetEvent,
  ScheduleDriftInfo,
} from '../types/runsheet';
import {
  formatExportTimestamp,
  getCueNoteForRole,
  getPrintSheetTitle,
  getRoleLabel,
  getRoleOption,
} from '../utils/crewTools';
import { getRecoveryToneLabel } from '../utils/disruption';
import { formatTimeWithDayOffset } from '../utils/schedule';

interface PrintRunSheetProps {
  event: RunSheetEvent;
  computedCues: ComputedCue[];
  summary: EventTimingSummary;
  drift: ScheduleDriftInfo;
  roleFilter: CrewRoleFilter;
  activeDisruption: ActiveDisruption | null;
}

export function PrintRunSheet({
  event,
  computedCues,
  summary,
  drift,
  roleFilter,
  activeDisruption,
}: PrintRunSheetProps) {
  const sheetTitle = getPrintSheetTitle(roleFilter, event.title);
  const roleOption = getRoleOption(roleFilter);
  const isSingleRole = roleFilter !== 'all';
  const printedAt = formatExportTimestamp(new Date());

  return (
    <div
      data-testid="print-runsheet-container"
      className="hidden print:block bg-white text-slate-950 font-sans text-[11px] leading-snug"
    >
      {/* Print Header */}
      <header className="border-b-2 border-slate-900 pb-3 mb-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-widest text-slate-600">
              RunSheet Live · {getRoleLabel(roleFilter)}
            </div>
            <h1 className="mt-0.5 text-xl font-bold text-slate-950">{sheetTitle}</h1>
            <p className="mt-0.5 text-xs text-slate-700">
              {event.venue.trim() || 'Venue not specified'}
            </p>
          </div>
          <div className="text-right text-[10px] text-slate-600 shrink-0">
            <div>Printed: {printedAt}</div>
            <div className="mt-0.5 font-semibold text-slate-900">
              Drift: {drift.label}
            </div>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-4 gap-2 border-t border-slate-300 pt-2 text-[11px]">
          <div>
            <span className="text-slate-600">Show Start: </span>
            <span className="tabular-clock font-bold text-slate-950">{summary.startTime}</span>
          </div>
          <div>
            <span className="text-slate-600">Projected End: </span>
            <span className="tabular-clock font-bold text-slate-950">
              {formatTimeWithDayOffset(summary.projectedEndTime, summary.projectedEndDayOffset)}
            </span>
          </div>
          <div>
            <span className="text-slate-600">Venue Hard Stop: </span>
            <span className="tabular-clock font-bold text-slate-950">{summary.hardStopTime}</span>
          </div>
          <div>
            <span className="text-slate-600">Status: </span>
            <span className="font-bold text-slate-950">
              {summary.isOverHardStop
                ? `OVER +${summary.overrunMinutes}m`
                : `${summary.bufferMinutes}m buffer`}
            </span>
          </div>
        </div>
      </header>

      {/* Main Cue Table */}
      <table className="w-full border-collapse border border-slate-400">
        <thead>
          <tr className="bg-slate-100 text-left text-[10px] font-bold uppercase tracking-wider text-slate-800">
            <th className="border border-slate-400 px-2 py-1.5 w-8">#</th>
            <th className="border border-slate-400 px-2 py-1.5 w-24">Time</th>
            <th className="border border-slate-400 px-2 py-1.5 w-14">Dur</th>
            <th className="border border-slate-400 px-2 py-1.5 w-20">Status</th>
            <th className="border border-slate-400 px-2 py-1.5">Segment</th>
            {isSingleRole ? (
              <th className="border border-slate-400 px-2 py-1.5 w-[44%]">
                {roleOption.noteLabel}
              </th>
            ) : (
              <>
                <th className="border border-slate-400 px-2 py-1.5 w-[20%]">Stage &amp; AV</th>
                <th className="border border-slate-400 px-2 py-1.5 w-[20%]">MC Cue</th>
                <th className="border border-slate-400 px-2 py-1.5 w-[18%]">Videographer</th>
              </>
            )}
          </tr>
        </thead>
        <tbody>
          {computedCues.map((cue) => {
            const isCut = cue.status === 'CUT';
            const isDone = cue.status === 'DONE';
            const startLabel = formatTimeWithDayOffset(cue.startTime, cue.startDayOffset);
            const endLabel = formatTimeWithDayOffset(cue.endTime, cue.endDayOffset);
            const timeLabel = isCut ? `Cut @ ${startLabel}` : `${startLabel}–${endLabel}`;

            return (
              <tr
                key={cue.id}
                className={`break-inside-avoid align-top ${
                  isCut ? 'text-slate-500 line-through' : isDone ? 'text-slate-600' : 'text-slate-950'
                }`}
              >
                <td className="border border-slate-300 px-2 py-1.5 tabular-clock font-semibold">
                  {String(cue.index).padStart(2, '0')}
                </td>
                <td className="border border-slate-300 px-2 py-1.5 tabular-clock font-bold whitespace-nowrap">
                  {timeLabel}
                </td>
                <td className="border border-slate-300 px-2 py-1.5 tabular-clock whitespace-nowrap">
                  {cue.durationMinutes}m
                </td>
                <td className="border border-slate-300 px-2 py-1.5 font-bold whitespace-nowrap">
                  {cue.status}
                  {cue.isPastHardStop && (
                    <div className="text-[9px] font-bold uppercase text-red-700">
                      PAST HARD STOP
                    </div>
                  )}
                </td>
                <td className="border border-slate-300 px-2 py-1.5 font-semibold">
                  {cue.title.trim() || 'Untitled Segment'}
                </td>
                {isSingleRole ? (
                  <td className="border border-slate-300 px-2 py-1.5 text-[11.5px] leading-relaxed">
                    {getCueNoteForRole(cue, roleFilter) || '—'}
                  </td>
                ) : (
                  <>
                    <td className="border border-slate-300 px-2 py-1.5">
                      {cue.stageAvNote || '—'}
                    </td>
                    <td className="border border-slate-300 px-2 py-1.5">{cue.mcCue || '—'}</td>
                    <td className="border border-slate-300 px-2 py-1.5">
                      {cue.videographerNote || '—'}
                    </td>
                  </>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>

      {/* Active Disruption & Recovery Pack Appendix (if active) */}
      {activeDisruption && (
        <section className="mt-5 break-inside-avoid border-t-2 border-slate-900 pt-3">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-950">
            Active Disruption &amp; Crew Recovery Pack
          </h2>
          <p className="mt-1 text-xs text-slate-800">
            <strong>Incident:</strong> {activeDisruption.title} ·{' '}
            <strong>Delay:</strong>{' '}
            {activeDisruption.delayMinutes > 0 ? `+${activeDisruption.delayMinutes}m` : '0m'} ·{' '}
            <strong>MC Tone:</strong> {getRecoveryToneLabel(activeDisruption.tone)} ·{' '}
            <strong>Reflow:</strong> {activeDisruption.reflowApplied ? 'Applied' : 'Pending'}
          </p>

          {activeDisruption.pack && (
            <div className="mt-3 grid grid-cols-2 gap-3">
              <div className="border border-slate-400 p-2.5">
                <h3 className="text-[11px] font-bold uppercase text-slate-900">
                  1. Schedule Fix ({activeDisruption.pack.scheduleFix.beforeEndTime} →{' '}
                  {activeDisruption.pack.scheduleFix.afterEndTime})
                </h3>
                <p className="mt-1 text-[11px] text-slate-700">
                  {activeDisruption.pack.scheduleFix.summary}
                </p>
                <ul className="mt-1.5 list-disc pl-4 space-y-0.5">
                  {activeDisruption.pack.scheduleFix.adjustments.map((adj, idx) => (
                    <li key={idx}>{adj}</li>
                  ))}
                </ul>
              </div>

              <div className="border border-slate-400 p-2.5">
                <h3 className="text-[11px] font-bold uppercase text-slate-900">
                  4. Backstage Lead Checklist
                </h3>
                <ul className="mt-1.5 space-y-1">
                  {activeDisruption.pack.backstageChecklist.map((item) => (
                    <li key={item.id}>
                      {item.done ? '☑' : '☐'} {item.text}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="border border-slate-400 p-2.5">
                <h3 className="text-[11px] font-bold uppercase text-slate-900">
                  2. MC Emergency Script ({activeDisruption.pack.mcScriptDurationLabel})
                </h3>
                <p className="mt-1 whitespace-pre-line text-[11px] leading-relaxed text-slate-900">
                  {activeDisruption.pack.mcScript}
                </p>
              </div>

              <div className="border border-slate-400 p-2.5">
                <h3 className="text-[11px] font-bold uppercase text-slate-900">
                  3. Videographer / Media Pivot
                </h3>
                <ol className="mt-1.5 list-decimal pl-4 space-y-1">
                  {activeDisruption.pack.videographerShots.map((shot, idx) => (
                    <li key={idx}>{shot}</li>
                  ))}
                </ol>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
