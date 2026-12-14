import {
  ActiveDisruption,
  ComputedCue,
  CountdownDisplay,
  CrewRoleFilter,
  EventTimingSummary,
  RunSheetEvent,
  ScheduleDriftInfo,
} from '../types/runsheet';
import { getRecoveryToneLabel } from './disruption';
import { formatTimeWithDayOffset } from './schedule';

export interface CrewRoleOption {
  value: CrewRoleFilter;
  label: string;
  shortLabel: string;
  accent: 'slate' | 'cyan' | 'amber' | 'violet';
  noteLabel: string;
  emptyNoteText: string;
}

export const CREW_ROLE_OPTIONS: CrewRoleOption[] = [
  {
    value: 'all',
    label: 'All Crew',
    shortLabel: 'All Crew',
    accent: 'slate',
    noteLabel: 'All Crew Notes',
    emptyNoteText: 'No notes yet',
  },
  {
    value: 'mc',
    label: 'MC / Host',
    shortLabel: 'MC / Host',
    accent: 'cyan',
    noteLabel: 'MC Cue',
    emptyNoteText: 'No MC cue written for this segment yet.',
  },
  {
    value: 'av',
    label: 'AV & Stage',
    shortLabel: 'AV & Stage',
    accent: 'amber',
    noteLabel: 'Stage & AV Note',
    emptyNoteText: 'No Stage & AV note written for this segment yet.',
  },
  {
    value: 'video',
    label: 'Videographer / Media',
    shortLabel: 'Videographer',
    accent: 'violet',
    noteLabel: 'Videographer Shot Note',
    emptyNoteText: 'No camera shot note written for this segment yet.',
  },
];

export type RecoveryCardKey = 'scheduleFix' | 'mcScript' | 'videographer' | 'checklist';

export function getRoleOption(role: CrewRoleFilter): CrewRoleOption {
  return CREW_ROLE_OPTIONS.find((opt) => opt.value === role) ?? CREW_ROLE_OPTIONS[0];
}

export function getRoleLabel(role: CrewRoleFilter): string {
  return getRoleOption(role).label;
}

export function getPrintSheetTitle(role: CrewRoleFilter, eventTitle: string): string {
  const safeTitle = eventTitle.trim() || 'Untitled Event';
  switch (role) {
    case 'mc':
      return `MC / Host Cue Sheet — ${safeTitle}`;
    case 'av':
      return `AV & Stage Cue Sheet — ${safeTitle}`;
    case 'video':
      return `Videographer / Media Shot Sheet — ${safeTitle}`;
    default:
      return `Backstage Run-Sheet — ${safeTitle}`;
  }
}

export function getRecoveryCardOrder(role: CrewRoleFilter): RecoveryCardKey[] {
  switch (role) {
    case 'mc':
      return ['mcScript', 'scheduleFix', 'videographer', 'checklist'];
    case 'video':
      return ['videographer', 'scheduleFix', 'mcScript', 'checklist'];
    case 'av':
      return ['checklist', 'scheduleFix', 'mcScript', 'videographer'];
    default:
      return ['scheduleFix', 'mcScript', 'videographer', 'checklist'];
  }
}

export function getFocusedRecoveryCard(role: CrewRoleFilter): RecoveryCardKey | null {
  switch (role) {
    case 'mc':
      return 'mcScript';
    case 'video':
      return 'videographer';
    case 'av':
      return 'checklist';
    default:
      return null;
  }
}

export function getCueNoteForRole(cue: Pick<ComputedCue, 'stageAvNote' | 'mcCue' | 'videographerNote'>, role: CrewRoleFilter): string {
  switch (role) {
    case 'mc':
      return cue.mcCue.trim();
    case 'av':
      return cue.stageAvNote.trim();
    case 'video':
      return cue.videographerNote.trim();
    default:
      return cue.stageAvNote.trim() || cue.mcCue.trim() || cue.videographerNote.trim();
  }
}

function truncateText(text: string, maxLength: number): string {
  const singleLine = text.replace(/\s+/g, ' ').trim();
  if (singleLine.length <= maxLength) return singleLine;
  return `${singleLine.slice(0, maxLength - 1).trimEnd()}…`;
}

function buildRoleCueHighlight(cue: ComputedCue, role: CrewRoleFilter): string {
  if (role === 'mc') {
    return cue.mcCue.trim() ? `MC: ${truncateText(cue.mcCue, 95)}` : '';
  }
  if (role === 'av') {
    return cue.stageAvNote.trim() ? `AV: ${truncateText(cue.stageAvNote, 95)}` : '';
  }
  if (role === 'video') {
    return cue.videographerNote.trim() ? `Cam: ${truncateText(cue.videographerNote, 95)}` : '';
  }
  const parts: string[] = [];
  if (cue.stageAvNote.trim()) {
    parts.push(`AV: ${truncateText(cue.stageAvNote, 62)}`);
  }
  if (cue.mcCue.trim()) {
    parts.push(`MC: ${truncateText(cue.mcCue, 62)}`);
  }
  if (parts.length === 0 && cue.videographerNote.trim()) {
    parts.push(`Cam: ${truncateText(cue.videographerNote, 72)}`);
  }
  return parts.join(' | ');
}

export interface CrewAlertParams {
  event: RunSheetEvent;
  computedCues: ComputedCue[];
  summary: EventTimingSummary;
  drift: ScheduleDriftInfo;
  onAirCue: ComputedCue | null;
  countdown: CountdownDisplay | null;
  isPaused: boolean;
  showClockText: string;
  demoMode: boolean;
  roleFilter: CrewRoleFilter;
  activeDisruption: ActiveDisruption | null;
}

/**
 * Generates a crisp, plain-text WhatsApp/Messenger crew alert pulled directly
 * from the live cascaded schedule (zero Markdown syntax that breaks in chat apps).
 */
export function buildCrewAlertMessage({
  event,
  computedCues,
  summary,
  drift,
  onAirCue,
  countdown,
  isPaused,
  showClockText,
  demoMode,
  roleFilter,
  activeDisruption,
}: CrewAlertParams): string {
  const eventTitle = event.title.trim() || 'Untitled Event';
  const isUrgent =
    summary.isOverHardStop ||
    drift.severity === 'behind-warn' ||
    drift.severity === 'behind-critical' ||
    activeDisruption !== null;

  const headerIcon = isUrgent ? '🚨' : '✅';
  const roleSuffix = roleFilter !== 'all' ? ` · ${getRoleLabel(roleFilter)}` : '';
  const lines: string[] = [];

  const projectedEndDisplay = formatTimeWithDayOffset(
    summary.projectedEndTime,
    summary.projectedEndDayOffset
  );

  lines.push(`${headerIcon} SHOW UPDATE — ${eventTitle} (${drift.label})${roleSuffix}`);

  if (summary.isOverHardStop) {
    lines.push(
      `⚠️ HARD STOP OVERRUN: Projected finish ${projectedEndDisplay} is +${summary.overrunMinutes}m past ${summary.hardStopTime} venue cutoff!`
    );
  }

  if (activeDisruption) {
    const reflowNote = activeDisruption.reflowApplied ? ' (Schedule Reflow Applied)' : '';
    lines.push(`⚡ Active Incident: ${activeDisruption.title}${reflowNote}`);
  }

  lines.push('');

  if (onAirCue) {
    const timerStatus = countdown
      ? countdown.isOvertime
        ? `OVERTIME ${countdown.display}`
        : `${countdown.display} left`
      : `${onAirCue.durationMinutes}m`;
    const pauseTag = isPaused ? ' · PAUSED' : '';
    const onAirEnd = formatTimeWithDayOffset(onAirCue.endTime, onAirCue.endDayOffset);
    lines.push(
      `🔴 ON AIR: ${onAirCue.title} (${onAirCue.startTime}–${onAirEnd} | ${timerStatus}${pauseTag})`
    );
    const onAirHighlight = buildRoleCueHighlight(onAirCue, roleFilter);
    if (onAirHighlight) {
      lines.push(`   ${onAirHighlight}`);
    }
  } else if (computedCues.length === 0) {
    lines.push('📋 ON AIR: No cues scheduled yet');
  } else {
    lines.push('🏁 ON AIR: No active segment (show completed or standby)');
  }

  const onAirIdx = onAirCue ? computedCues.findIndex((c) => c.id === onAirCue.id) : -1;
  const upcomingPool = computedCues.filter((cue, idx) => {
    if (cue.status === 'DONE' || cue.status === 'CUT' || cue.status === 'ON AIR') return false;
    if (onAirIdx >= 0) return idx > onAirIdx;
    return true;
  });

  const nextUpcoming = upcomingPool.slice(0, 3);
  if (nextUpcoming.length > 0) {
    lines.push('');
    lines.push('⏭️ UP NEXT:');
    nextUpcoming.forEach((cue, i) => {
      const marker = i === 0 ? 'NEXT' : `#${String(cue.index).padStart(2, '0')}`;
      const pastStopFlag = cue.isPastHardStop ? ' [PAST HARD STOP]' : '';
      const cueEnd = formatTimeWithDayOffset(cue.endTime, cue.endDayOffset);
      lines.push(
        `• [${marker}] ${cue.startTime}–${cueEnd} — ${cue.title} (${cue.durationMinutes}m)${pastStopFlag}`
      );
      const highlight = buildRoleCueHighlight(cue, roleFilter);
      if (highlight) {
        lines.push(`  ${highlight}`);
      }
    });
  }

  lines.push('');
  const finishComparison = summary.isOverHardStop
    ? `Projected Finish: ${projectedEndDisplay} (Hard Stop: ${summary.hardStopTime} — OVER by +${summary.overrunMinutes}m)`
    : `Projected Finish: ${projectedEndDisplay} (Hard Stop: ${summary.hardStopTime} — ${summary.bufferMinutes}m buffer)`;
  lines.push(`⏱️ ${finishComparison}`);

  const clockTag = demoMode ? `${showClockText} SIM` : showClockText;
  lines.push(`📍 ${event.venue.trim() || 'Campus Venue'} · Desk Time ${clockTag}`);

  return lines.join('\n');
}

export function buildRunSheetFilename(eventTitle: string): string {
  const slug = eventTitle
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);

  return `${slug || 'runsheet-live'}-runsheet.md`;
}

function escapeMarkdownCell(value: string): string {
  const cleaned = value.replace(/\r?\n/g, ' ').replace(/\|/g, '\\|').trim();
  return cleaned || '—';
}

export function formatExportTimestamp(date: Date = new Date()): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const min = String(date.getMinutes()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd} ${hh}:${min}`;
}

export interface RunSheetMarkdownParams {
  event: RunSheetEvent;
  computedCues: ComputedCue[];
  summary: EventTimingSummary;
  drift: ScheduleDriftInfo;
  roleFilter: CrewRoleFilter;
  activeDisruption: ActiveDisruption | null;
  exportedAt?: Date;
}

/**
 * Generates an offline-ready Markdown backup of the live cascaded run-sheet,
 * including any active Disruption & 4-Part Crew Recovery Pack.
 */
export function buildRunSheetMarkdown({
  event,
  computedCues,
  summary,
  drift,
  roleFilter,
  activeDisruption,
  exportedAt = new Date(),
}: RunSheetMarkdownParams): string {
  const title = event.title.trim() || 'Untitled Event';
  const venue = event.venue.trim() || 'Venue not specified';
  const hardStopStatus = summary.isOverHardStop
    ? `OVER HARD STOP (+${summary.overrunMinutes}m)`
    : `${summary.bufferMinutes}m buffer`;

  const projectedEndDisplay = formatTimeWithDayOffset(
    summary.projectedEndTime,
    summary.projectedEndDayOffset
  );

  const lines: string[] = [];
  lines.push(`# ${title}`);
  lines.push('');
  lines.push(`- **Venue:** ${venue}`);
  lines.push(`- **Start Time:** ${summary.startTime}`);
  lines.push(`- **Venue Hard Stop:** ${summary.hardStopTime}`);
  lines.push(`- **Projected End Time:** ${projectedEndDisplay} (${hardStopStatus})`);
  lines.push(`- **Schedule Drift:** ${drift.label}`);
  lines.push(`- **Active Crew View:** ${getRoleLabel(roleFilter)}`);
  lines.push(`- **Exported:** ${formatExportTimestamp(exportedAt)}`);
  lines.push('');
  lines.push('## Live Run-Sheet Timeline');
  lines.push('');
  lines.push(
    '| # | Time | Dur | Status | Segment | Stage & AV Note | MC Cue | Videographer Shot Note |'
  );
  lines.push('| --- | --- | --- | --- | --- | --- | --- | --- |');

  for (const cue of computedCues) {
    const num = String(cue.index).padStart(2, '0');
    const startDisplay = formatTimeWithDayOffset(cue.startTime, cue.startDayOffset);
    const endDisplay = formatTimeWithDayOffset(cue.endTime, cue.endDayOffset);
    const timeRange =
      cue.status === 'CUT'
        ? `Cut @ ${startDisplay}`
        : `${cue.startTime}–${endDisplay}`;
    const statusLabel = cue.isPastHardStop ? `${cue.status} (PAST HARD STOP)` : cue.status;
    lines.push(
      `| ${num} | ${timeRange} | ${cue.durationMinutes} min | ${escapeMarkdownCell(statusLabel)} | ${escapeMarkdownCell(cue.title || 'Untitled Segment')} | ${escapeMarkdownCell(cue.stageAvNote)} | ${escapeMarkdownCell(cue.mcCue)} | ${escapeMarkdownCell(cue.videographerNote)} |`
    );
  }

  if (activeDisruption) {
    lines.push('');
    lines.push('## Active Disruption & Recovery Pack');
    lines.push('');
    lines.push(`- **Incident:** ${activeDisruption.title}`);
    lines.push(
      `- **Delay Applied:** ${activeDisruption.delayMinutes > 0 ? `+${activeDisruption.delayMinutes}m` : '0m (Swap / Recovery)'}`
    );
    lines.push(`- **MC Script Tone:** ${getRecoveryToneLabel(activeDisruption.tone)}`);
    lines.push(
      `- **Schedule Reflow Status:** ${activeDisruption.reflowApplied ? 'Applied to Live Timeline' : 'Pending / Not Applied'}`
    );

    const pack = activeDisruption.pack;
    if (pack) {
      lines.push('');
      lines.push('### 1. Schedule Fix');
      lines.push(
        `**Projected End:** ${pack.scheduleFix.beforeEndTime} -> ${pack.scheduleFix.afterEndTime} (Hard Stop: ${pack.scheduleFix.hardStopTime})`
      );
      lines.push('');
      lines.push(pack.scheduleFix.summary);
      lines.push('');
      for (const adj of pack.scheduleFix.adjustments) {
        lines.push(`- ${adj}`);
      }

      lines.push('');
      lines.push(`### 2. MC Emergency Script (${pack.mcScriptTitle} — ${pack.mcScriptDurationLabel})`);
      lines.push('');
      lines.push(pack.mcScript.trim());

      lines.push('');
      lines.push('### 3. Videographer / Media Pivot');
      lines.push('');
      pack.videographerShots.forEach((shot, idx) => {
        lines.push(`${idx + 1}. ${shot}`);
      });

      lines.push('');
      lines.push('### 4. Backstage Lead Checklist');
      lines.push('');
      for (const item of pack.backstageChecklist) {
        lines.push(`- [${item.done ? 'x' : ' '}] ${item.text}`);
      }
    }
  }

  lines.push('');
  return lines.join('\n');
}
