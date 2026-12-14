import {
  ActiveDisruption,
  CueItem,
  DisruptionPresetId,
  RecoveryChecklistItem,
  RecoveryPack,
  RecoveryTone,
  RunSheetEvent,
  ScheduleFixOperation,
} from '../types/runsheet';
import { syncNextUpStatuses } from './liveEngine';
import {
  computeEventSchedule,
  computeEventSummary,
  getEffectiveHardStopMinutes,
  parseTimeToMinutes,
} from './schedule';

export interface RecoveryToneOption {
  value: RecoveryTone;
  label: string;
  shortLabel: string;
}

export const RECOVERY_TONES: RecoveryToneOption[] = [
  {
    value: 'formal-english',
    label: 'Formal English',
    shortLabel: 'Formal English',
  },
  {
    value: 'casual-campus',
    label: 'Casual Campus English',
    shortLabel: 'Casual Campus',
  },
  {
    value: 'bilingual-banglish',
    label: 'Bilingual English + Banglish',
    shortLabel: 'EN + Banglish',
  },
];

export const DEFAULT_RECOVERY_TONE: RecoveryTone = 'bilingual-banglish';

export interface DisruptionPreset {
  id: Exclude<DisruptionPresetId, 'custom'>;
  title: string;
  delayMinutes: number;
  subtitle: string;
  badgeText: string;
}

export const DISRUPTION_PRESETS: DisruptionPreset[] = [
  {
    id: 'chief-guest-late',
    title: 'Chief Guest +30m Late',
    delayMinutes: 30,
    subtitle: 'VIP convoy delayed — reorder stage & hold crowd energy',
    badgeText: '+30m delay',
  },
  {
    id: 'mic-av-issue',
    title: 'Mic / AV Issue (+10m)',
    delayMinutes: 10,
    subtitle: 'Wireless drop, feedback loop, or FOH mixer reset',
    badgeText: '+10m delay',
  },
  {
    id: 'performer-no-show',
    title: 'Performer No-Show',
    delayMinutes: 0,
    subtitle: 'Immediate segment swap alert without auto-adding delay',
    badgeText: '0m • Swap Alert',
  },
  {
    id: 'power-cut',
    title: 'Power Cut (+15m)',
    delayMinutes: 15,
    subtitle: 'Generator changeover, dimmer rack & projector reboot',
    badgeText: '+15m delay',
  },
];

export function getRecoveryToneLabel(tone: RecoveryTone): string {
  return RECOVERY_TONES.find((t) => t.value === tone)?.label ?? 'Bilingual English + Banglish';
}

/**
 * Applies a disruption delay (in whole minutes) to the currently ON AIR cue
 * so the live countdown extends, Drift shifts immediately, and all downstream cues cascade.
 * If no cue is ON AIR, applies to the first remaining non-DONE, non-CUT cue.
 */
export function applyDisruptionDelayToEvent(
  event: RunSheetEvent,
  delayMinutes: number
): RunSheetEvent {
  const safeDelay = Math.max(0, Math.round(delayMinutes));
  if (safeDelay <= 0 || event.cues.length === 0) {
    return event;
  }

  let targetIndex = event.cues.findIndex((c) => c.status === 'ON AIR');
  if (targetIndex === -1) {
    targetIndex = event.cues.findIndex((c) => c.status !== 'DONE' && c.status !== 'CUT');
  }
  if (targetIndex === -1) {
    return event;
  }

  const updatedCues = event.cues.map((cue, idx) =>
    idx === targetIndex
      ? { ...cue, durationMinutes: Math.max(1, cue.durationMinutes + safeDelay) }
      : cue
  );

  return {
    ...event,
    cues: syncNextUpStatuses(updatedCues),
  };
}

export interface ReflowExecutionResult {
  event: RunSheetEvent;
  modifiedCueIds: string[];
  appliedCount: number;
  reclaimedMinutes: number;
}

/**
 * Atomically executes structured schedule fix operations (trim, cut, swap) against an event.
 * Strict guardrails:
 * - NEVER modifies any cue with status 'DONE'.
 * - NEVER cuts or swaps the currently 'ON AIR' cue.
 * - Clamps trimmed durations to a safe minimum of 1 minute.
 * - Re-syncs NEXT UP status after reordering/cutting.
 */
export function applyScheduleFixOperations(
  event: RunSheetEvent,
  operations: ScheduleFixOperation[]
): ReflowExecutionResult {
  const beforeSummary = computeEventSummary(event);
  const cues: CueItem[] = event.cues.map((cue) => ({ ...cue }));
  const modifiedCueIds = new Set<string>();
  let appliedCount = 0;

  for (const op of operations) {
    if (op.type === 'trim') {
      const target = cues.find((c) => c.id === op.cueId);
      if (!target || target.status === 'DONE' || target.status === 'CUT') {
        continue;
      }
      const nextDuration = Math.max(1, Math.min(480, Math.round(op.newDurationMinutes)));
      if (nextDuration !== target.durationMinutes) {
        target.durationMinutes = nextDuration;
        modifiedCueIds.add(target.id);
        appliedCount += 1;
      }
    } else if (op.type === 'cut') {
      const target = cues.find((c) => c.id === op.cueId);
      if (
        !target ||
        target.status === 'DONE' ||
        target.status === 'ON AIR' ||
        target.status === 'CUT'
      ) {
        continue;
      }
      target.status = 'CUT';
      modifiedCueIds.add(target.id);
      appliedCount += 1;
    } else if (op.type === 'swap') {
      const idxA = cues.findIndex((c) => c.id === op.cueIdA);
      const idxB = cues.findIndex((c) => c.id === op.cueIdB);
      if (idxA === -1 || idxB === -1 || idxA === idxB) {
        continue;
      }
      const cueA = cues[idxA];
      const cueB = cues[idxB];
      if (
        cueA.status === 'DONE' ||
        cueB.status === 'DONE' ||
        cueA.status === 'ON AIR' ||
        cueB.status === 'ON AIR'
      ) {
        continue;
      }
      cues[idxA] = cueB;
      cues[idxB] = cueA;
      modifiedCueIds.add(cueA.id);
      modifiedCueIds.add(cueB.id);
      appliedCount += 1;
    }
  }

  const nextEvent: RunSheetEvent = {
    ...event,
    cues: syncNextUpStatuses(cues),
  };
  const afterSummary = computeEventSummary(nextEvent);
  const reclaimedMinutes = Math.max(
    0,
    beforeSummary.totalDurationMinutes - afterSummary.totalDurationMinutes
  );

  return {
    event: nextEvent,
    modifiedCueIds: Array.from(modifiedCueIds),
    appliedCount,
    reclaimedMinutes,
  };
}

function getSampleMcScript(tone: RecoveryTone): {
  title: string;
  durationLabel: string;
  script: string;
} {
  switch (tone) {
    case 'formal-english':
      return {
        title: 'Formal Auditorium Holding Bridge',
        durationLabel: '2 min stage hold',
        script: `[WARM SMILE — CENTER SPOTLIGHT]
Good evening once again, respected faculty members, distinguished guests, and dear students.

[PAUSE FOR ATTENTION]
We have just received word that our Chief Guest is moments away from arriving at the auditorium gate after navigating evening city traffic. Rather than keeping this vibrant hall waiting, we are bringing forward one of tonight's most anticipated cultural performances right now!

[CROWD CLAP PROMPT]
Before the curtains open, let us give a warm round of applause to the backstage crew, lighting engineers, and student volunteers who have been preparing for weeks to make tonight unforgettable.

[INTERACTIVE AUDIENCE PROMPT]
Quick show of hands across the balcony and main floor — how many departments are represented in this auditorium tonight? Let us hear the loudest cheer from the upper gallery first... and now the front rows!

[STAGE-LEFT CUE — STEP TO WING]
Our performers are locked in and ready behind the curtain. Ladies and gentlemen, put your hands together as we welcome our next cultural showcase to the stage!`,
      };

    case 'casual-campus':
      return {
        title: 'High-Energy Campus Crowd Bridge',
        durationLabel: '2 min stage hold',
        script: `[STEP FORWARD — HIGH ENERGY]
Alright auditorium, quick backstage update — our Chief Guest is stuck in classic evening traffic just outside campus! Good news? We are NOT slowing this night down — we're swapping the lineup so the stage stays lit right now!

[CLAP PROMPT]
First off, quick sound check on the crowd: left side of the hall, make some noise! Right side, don't let them beat you — let's hear it! Balcony crew, wave your phone flashlights for five seconds so our camera team grabs that shot!

[QUICK CAMPUS SHOUTOUT]
Massive shoutout to every club volunteer running back and forth behind that curtain right now and our AV crew keeping the sound crisp.

[INTERACTIVE QUESTION]
Real talk while the stage crew clears the lectern — shout out your department name on three! One, two, THREE!

[TRANSITION CUE — BACK UP TO STAGE RIGHT]
The lights are dropping and the performers are in position. Put your hands together and keep that energy all the way up for our next act!`,
      };

    case 'bilingual-banglish':
    default:
      return {
        title: 'Bilingual Campus Crowd Hold (EN + Banglish)',
        durationLabel: '2 min stage hold',
        script: `[HIGH ENERGY — CENTER MIC]
Assalamu Alaikum and good evening again, everyone! Auditorium-er front row theke ekdom back balcony porjonto — shobai ekbar jore haat-tali diye janai amra still 100% awake!

[CROWD CLAP PROMPT]
Chhoto ekta backstage update dichhi — amader Chief Guest ektu traffic-e atke gechen, almost campus gate-e chole ashchen. Kintu program thamar kono question-i ashe na! Amra lineup-ta smartly swap kore ekhoni next cultural performance stage-e niye ashchhi!

[INTERACTIVE SHOUTOUT]
Stage ready hote hote ekta quick vibe check hoye jak — camera team, crowd-er dike ghuran! Left side, let's hear your loudest cheer! Right side, ektu boro kore! Ar balcony-te jara bose achen, phone-er flashlight-gulo on kore 5 second wave koren — aajker aftermovie-te ei shot-ta iconic hobe!

[BACKSTAGE NOD — PREPARE EXIT]
Huge shoutout to our club volunteers, sound desk, ar backstage team — ora literally 30 second-e puro stage flip korche. So everyone, keep those hands together — let's welcome our next performance onto the stage!`,
      };
  }
}

function buildSampleOperationsForEvent(event: RunSheetEvent): {
  operations: ScheduleFixOperation[];
  adjustments: string[];
  swappedPerformanceTitle: string | null;
} {
  const byId = new Map(event.cues.map((c) => [c.id, c]));
  const diu02 = byId.get('diu-02');
  const diu03 = byId.get('diu-03');
  const diu04 = byId.get('diu-04');
  const diu07 = byId.get('diu-07');
  const diu09 = byId.get('diu-09');
  const diu10 = byId.get('diu-10');

  const canUseDiuPreset =
    diu02 &&
    diu02.status !== 'DONE' &&
    diu02.status !== 'CUT' &&
    diu03 &&
    diu03.status !== 'DONE' &&
    diu03.status !== 'ON AIR' &&
    diu04 &&
    diu04.status !== 'DONE' &&
    diu04.status !== 'ON AIR' &&
    diu07 &&
    diu07.status !== 'DONE' &&
    diu07.status !== 'CUT' &&
    diu09 &&
    diu09.status !== 'DONE' &&
    diu09.status !== 'CUT' &&
    diu10 &&
    diu10.status !== 'DONE' &&
    diu10.status !== 'CUT';

  if (canUseDiuPreset) {
    const operations: ScheduleFixOperation[] = [];
    const adjustments: string[] = [];

    if (diu02.durationMinutes > 5) {
      const nextDur = Math.max(1, diu02.durationMinutes - 5);
      operations.push({
        type: 'trim',
        cueId: diu02.id,
        newDurationMinutes: nextDur,
        description: `Trim ${diu02.title} by 5m (${diu02.durationMinutes}m → ${nextDur}m) to release the stage early`,
      });
      adjustments.push(
        `Trim ${diu02.title} by 5m (${diu02.durationMinutes}m → ${nextDur}m) to release the stage early`
      );
    }

    const idx03 = event.cues.findIndex((c) => c.id === diu03.id);
    const idx04 = event.cues.findIndex((c) => c.id === diu04.id);
    if (idx03 !== -1 && idx04 !== -1 && idx03 < idx04) {
      operations.push({
        type: 'swap',
        cueIdA: diu04.id,
        cueIdB: diu03.id,
        description: `Swap ${diu04.title} ahead of ${diu03.title}`,
      });
      adjustments.push(`Swap ${diu04.title} ahead of ${diu03.title}`);
    }

    const trimSpecs: { cue: CueItem; cutBy: number; reason: string }[] = [
      { cue: diu07, cutBy: 10, reason: 'tight changeover' },
      { cue: diu09, cutBy: 10, reason: 'rapid backstage lineup' },
      { cue: diu10, cutBy: 5, reason: 'fast auditorium clear-out' },
    ];

    for (const spec of trimSpecs) {
      if (spec.cue.durationMinutes > 1) {
        const nextDur = Math.max(1, spec.cue.durationMinutes - spec.cutBy);
        const saved = spec.cue.durationMinutes - nextDur;
        if (saved > 0) {
          operations.push({
            type: 'trim',
            cueId: spec.cue.id,
            newDurationMinutes: nextDur,
            description: `Trim ${spec.cue.title} by ${saved}m (${spec.cue.durationMinutes}m → ${nextDur}m, ${spec.reason})`,
          });
          adjustments.push(
            `Trim ${spec.cue.title} by ${saved}m (${spec.cue.durationMinutes}m → ${nextDur}m, ${spec.reason})`
          );
        }
      }
    }

    return {
      operations,
      adjustments,
      swappedPerformanceTitle: diu04.title,
    };
  }

  // Generic dynamic executable operations for any other campus event or imported run-sheet
  const operations: ScheduleFixOperation[] = [];
  const adjustments: string[] = [];

  const upcomingCues = event.cues.filter(
    (c) => c.status === 'NEXT UP' || c.status === 'UPCOMING'
  );
  let swappedPerformanceTitle: string | null = null;

  if (upcomingCues.length >= 2) {
    const delayedSlot = upcomingCues[0];
    const readySlot = upcomingCues[1];
    operations.push({
      type: 'swap',
      cueIdA: readySlot.id,
      cueIdB: delayedSlot.id,
      description: `Swap "${readySlot.title}" ahead of "${delayedSlot.title}"`,
    });
    adjustments.push(`Swap "${readySlot.title}" ahead of "${delayedSlot.title}"`);
    swappedPerformanceTitle = readySlot.title;
  }

  // Reclaim up to 30 minutes across remaining non-DONE, non-CUT cues while keeping min 5m where possible
  const trimCandidates = event.cues.filter(
    (c) => c.status !== 'DONE' && c.status !== 'CUT' && c.durationMinutes > 5
  );
  let remainingToSave = 30;
  for (const cue of trimCandidates) {
    if (remainingToSave <= 0) break;
    const maxSafeCut = Math.min(10, cue.durationMinutes - 5);
    const cutBy = Math.min(remainingToSave, maxSafeCut);
    if (cutBy > 0) {
      const nextDur = cue.durationMinutes - cutBy;
      operations.push({
        type: 'trim',
        cueId: cue.id,
        newDurationMinutes: nextDur,
        description: `Trim "${cue.title}" by ${cutBy}m (${cue.durationMinutes}m → ${nextDur}m)`,
      });
      adjustments.push(`Trim "${cue.title}" by ${cutBy}m (${cue.durationMinutes}m → ${nextDur}m)`);
      remainingToSave -= cutBy;
    }
  }

  return {
    operations,
    adjustments,
    swappedPerformanceTitle,
  };
}

/**
 * Builds the zero-API preloaded 4-Part Crew Recovery Pack for the
 * "Chief Guest +30m Late" sample crisis, with real executable ScheduleFixOperations
 * dynamically matched to the currently active event's cue IDs.
 */
export function buildSampleChiefGuestRecoveryPack(
  event: RunSheetEvent,
  tone: RecoveryTone,
  existingChecklist?: RecoveryChecklistItem[]
): RecoveryPack {
  const beforeComputed = computeEventSchedule(event);
  const beforeSummary = computeEventSummary(event, beforeComputed);

  const { operations, adjustments, swappedPerformanceTitle } =
    buildSampleOperationsForEvent(event);

  const simulated = applyScheduleFixOperations(event, operations);
  const afterSummary = computeEventSummary(simulated.event);

  const beforeEndTime = beforeSummary.projectedEndTime;
  const afterEndTime = afterSummary.projectedEndTime;
  const hardStopMinutes = getEffectiveHardStopMinutes(event.startTime, event.hardStopTime);
  const afterEndMinutes =
    parseTimeToMinutes(event.startTime) + afterSummary.totalDurationMinutes;
  const recoversInsideHardStop = afterEndMinutes <= hardStopMinutes;

  const isDiuCultural =
    event.id === 'diu-cultural-night' ||
    event.cues.some((c) => /folk dance/i.test(c.title));

  const scriptData = getSampleMcScript(tone);

  const defaultChecklist: RecoveryChecklistItem[] = [
    {
      id: 'chk-holding-music',
      text: 'Cue upbeat instrumental holding music at -12 dB during MC crowd break',
      done: false,
    },
    {
      id: 'chk-wings-standby',
      text: swappedPerformanceTitle
        ? `Move "${swappedPerformanceTitle}" crew to stage-left wings on 2-minute standby`
        : 'Stage next ready act in stage-left wings on 2-minute standby',
      done: false,
    },
    {
      id: 'chk-mic-battery',
      text: 'Confirm cordless mic #2 battery level and lectern check with sound desk',
      done: false,
    },
  ];

  const mergedChecklist = defaultChecklist.map((item) => {
    const prev = existingChecklist?.find((e) => e.id === item.id);
    return prev ? { ...item, done: prev.done } : item;
  });

  const reclaimed = simulated.reclaimedMinutes;

  return {
    source: 'sample',
    scheduleFix: {
      summary: recoversInsideHardStop
        ? reclaimed > 0
          ? `Reclaims ${reclaimed}m across trims & stage swap to finish back inside the ${beforeSummary.hardStopTime} hard stop.`
          : `Reorders stage lineup while keeping projected finish inside the ${beforeSummary.hardStopTime} hard stop.`
        : reclaimed > 0
          ? `Reclaims ${reclaimed}m across trims & stage swap to minimize overrun against ${beforeSummary.hardStopTime}.`
          : `Reorders stage lineup to keep momentum while managing overrun against ${beforeSummary.hardStopTime}.`,
      adjustments:
        adjustments.length > 0
          ? adjustments
          : ['No remaining adjustable cues found — review event timeline manually.'],
      operations,
      beforeEndTime,
      afterEndTime,
      hardStopTime: beforeSummary.hardStopTime,
      recoversInsideHardStop,
    },
    mcScriptTitle: scriptData.title,
    mcScriptDurationLabel: scriptData.durationLabel,
    mcScript: scriptData.script,
    videographerShots: [
      'Wide auditorium crowd-energy pan from FOH riser while MC runs the flashlight & clap check',
      isDiuCultural
        ? 'Backstage wings B-roll: Folk Dance performers warming up and adjusting costumes'
        : 'Backstage wings B-roll: next performers prepping props, instruments, and stage entrance',
      'Tight detail inserts of the velvet Chief Guest crest tray, podium mic, and warm stage wash',
      'Quick 15-second vertical student hype reaction clip in aisle for club Instagram Reels',
    ],
    backstageChecklist: mergedChecklist,
  };
}

interface RawAiOperation {
  type?: unknown;
  cueId?: unknown;
  cueIdB?: unknown;
  newDurationMinutes?: unknown;
  description?: unknown;
}

interface RawAiRecoveryPayload {
  scheduleFix?: {
    summary?: unknown;
    adjustments?: unknown;
    operations?: unknown;
  };
  mcScriptTitle?: unknown;
  mcScriptDurationLabel?: unknown;
  mcScript?: unknown;
  videographerShots?: unknown;
  backstageChecklist?: unknown;
}

function describeOperation(op: ScheduleFixOperation, cueMap: Map<string, CueItem>): string {
  if (op.description && op.description.trim().length > 0) {
    return op.description.trim();
  }
  if (op.type === 'trim') {
    const cue = cueMap.get(op.cueId);
    const title = cue?.title || op.cueId;
    return cue
      ? `Trim "${title}" (${cue.durationMinutes}m → ${op.newDurationMinutes}m)`
      : `Trim "${title}" to ${op.newDurationMinutes}m`;
  }
  if (op.type === 'cut') {
    const cue = cueMap.get(op.cueId);
    return `Cut "${cue?.title || op.cueId}" to protect venue hard stop`;
  }
  const cueA = cueMap.get(op.cueIdA);
  const cueB = cueMap.get(op.cueIdB);
  return `Swap "${cueA?.title || op.cueIdA}" with "${cueB?.title || op.cueIdB}"`;
}

/**
 * Validates and normalizes structured JSON from /api/recovery-pack against the live event,
 * discarding any operation targeting DONE cues or invalid IDs, and computing exact Before -> After
 * end times locally using applyScheduleFixOperations.
 */
export function normalizeAiRecoveryPack(
  raw: unknown,
  event: RunSheetEvent
): RecoveryPack {
  const payload = (raw && typeof raw === 'object' ? raw : {}) as RawAiRecoveryPayload;
  const cueMap = new Map(event.cues.map((c) => [c.id, c]));

  const rawOps = Array.isArray(payload.scheduleFix?.operations)
    ? (payload.scheduleFix?.operations as RawAiOperation[])
    : [];

  const validOperations: ScheduleFixOperation[] = [];
  for (const item of rawOps) {
    if (!item || typeof item !== 'object') continue;
    const type = typeof item.type === 'string' ? item.type.toLowerCase().trim() : '';
    const desc =
      typeof item.description === 'string' && item.description.trim().length > 0
        ? item.description.trim()
        : undefined;

    if (type === 'trim') {
      const cueId = typeof item.cueId === 'string' ? item.cueId.trim() : '';
      const cue = cueMap.get(cueId);
      const rawDur = Number(item.newDurationMinutes);
      if (
        !cue ||
        cue.status === 'DONE' ||
        cue.status === 'CUT' ||
        !Number.isFinite(rawDur)
      ) {
        continue;
      }
      const nextDuration = Math.max(1, Math.min(480, Math.round(rawDur)));
      if (nextDuration !== cue.durationMinutes) {
        validOperations.push({
          type: 'trim',
          cueId,
          newDurationMinutes: nextDuration,
          description: desc,
        });
      }
    } else if (type === 'cut') {
      const cueId = typeof item.cueId === 'string' ? item.cueId.trim() : '';
      const cue = cueMap.get(cueId);
      if (!cue || cue.status === 'DONE' || cue.status === 'ON AIR' || cue.status === 'CUT') {
        continue;
      }
      validOperations.push({
        type: 'cut',
        cueId,
        description: desc,
      });
    } else if (type === 'swap') {
      const cueIdA = typeof item.cueId === 'string' ? item.cueId.trim() : '';
      const cueIdB = typeof item.cueIdB === 'string' ? item.cueIdB.trim() : '';
      const cueA = cueMap.get(cueIdA);
      const cueB = cueMap.get(cueIdB);
      if (
        !cueA ||
        !cueB ||
        cueIdA === cueIdB ||
        cueA.status === 'DONE' ||
        cueB.status === 'DONE' ||
        cueA.status === 'ON AIR' ||
        cueB.status === 'ON AIR'
      ) {
        continue;
      }
      validOperations.push({
        type: 'swap',
        cueIdA,
        cueIdB,
        description: desc,
      });
    }
  }

  const beforeSummary = computeEventSummary(event);
  const simulated = applyScheduleFixOperations(event, validOperations);
  const afterSummary = computeEventSummary(simulated.event);

  const hardStopMinutes = getEffectiveHardStopMinutes(event.startTime, event.hardStopTime);
  const afterEndMinutes =
    parseTimeToMinutes(event.startTime) + afterSummary.totalDurationMinutes;
  const recoversInsideHardStop = afterEndMinutes <= hardStopMinutes;

  const rawAdjustments = Array.isArray(payload.scheduleFix?.adjustments)
    ? payload.scheduleFix!.adjustments
        .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
        .map((s) => s.trim())
    : [];

  const adjustments =
    rawAdjustments.length > 0
      ? rawAdjustments
      : validOperations.length > 0
        ? validOperations.map((op) => describeOperation(op, cueMap))
        : ['Hold current cue timing and coordinate transitions tightly backstage.'];

  const rawSummary =
    typeof payload.scheduleFix?.summary === 'string' && payload.scheduleFix.summary.trim().length > 0
      ? payload.scheduleFix.summary.trim()
      : recoversInsideHardStop
        ? `Reclaims ${simulated.reclaimedMinutes}m to bring the show back inside the ${beforeSummary.hardStopTime} hard stop.`
        : `Reclaims ${simulated.reclaimedMinutes}m to reduce overrun against the ${beforeSummary.hardStopTime} cutoff.`;

  const mcScriptTitle =
    typeof payload.mcScriptTitle === 'string' && payload.mcScriptTitle.trim().length > 0
      ? payload.mcScriptTitle.trim()
      : 'Live Stage Holding Bridge';

  const mcScriptDurationLabel =
    typeof payload.mcScriptDurationLabel === 'string' &&
    payload.mcScriptDurationLabel.trim().length > 0
      ? payload.mcScriptDurationLabel.trim()
      : '1–2 min stage hold';

  const mcScript =
    typeof payload.mcScript === 'string' && payload.mcScript.trim().length > 0
      ? payload.mcScript.trim()
      : 'Keep audience energy warm and announce a brief stage transition while the crew resets backstage.';

  const videographerShots = Array.isArray(payload.videographerShots)
    ? payload.videographerShots
        .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
        .map((s) => s.trim())
        .slice(0, 4)
    : [];

  const checklistRaw = Array.isArray(payload.backstageChecklist)
    ? payload.backstageChecklist
        .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
        .map((s) => s.trim())
        .slice(0, 5)
    : [];

  const backstageChecklist: RecoveryChecklistItem[] = (
    checklistRaw.length > 0
      ? checklistRaw
      : [
          'Confirm updated cue order with stage manager and sound desk',
          'Brief next performers in stage-left wings on revised start time',
          'Check wireless mics and stage props before curtain cue',
        ]
  ).map((text, idx) => ({
    id: `ai-chk-${idx + 1}`,
    text,
    done: false,
  }));

  return {
    source: 'ai',
    scheduleFix: {
      summary: rawSummary,
      adjustments,
      operations: validOperations,
      beforeEndTime: beforeSummary.projectedEndTime,
      afterEndTime: afterSummary.projectedEndTime,
      hardStopTime: beforeSummary.hardStopTime,
      recoversInsideHardStop,
    },
    mcScriptTitle,
    mcScriptDurationLabel,
    mcScript,
    videographerShots:
      videographerShots.length > 0
        ? videographerShots
        : [
            'Wide auditorium crowd reaction shot while MC holds the room',
            'Backstage crew reset and performer warm-up B-roll',
            'Tight stage detail inserts of lectern, lighting rig, and FOH desk',
          ],
    backstageChecklist,
  };
}

export function createActiveDisruption(params: {
  presetId: DisruptionPresetId;
  title: string;
  delayMinutes: number;
  tone: RecoveryTone;
  pack: RecoveryPack | null;
  nowIso?: string;
}): ActiveDisruption {
  return {
    id: `disruption-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    presetId: params.presetId,
    title: params.title.trim() || 'Live Stage Disruption',
    delayMinutes: Math.max(0, Math.round(params.delayMinutes)),
    tone: params.tone,
    triggeredAtIso: params.nowIso ?? new Date().toISOString(),
    pack: params.pack,
    reflowApplied: false,
    preReflowCues: null,
    reflowedCueIds: [],
  };
}

export function switchDisruptionTone(
  disruption: ActiveDisruption,
  event: RunSheetEvent,
  nextTone: RecoveryTone
): ActiveDisruption {
  if (disruption.pack?.source === 'sample') {
    const baseEventForSample: RunSheetEvent =
      disruption.reflowApplied && disruption.preReflowCues && disruption.preReflowCues.length > 0
        ? { ...event, cues: disruption.preReflowCues }
        : event;
    return {
      ...disruption,
      tone: nextTone,
      pack: buildSampleChiefGuestRecoveryPack(
        baseEventForSample,
        nextTone,
        disruption.pack.backstageChecklist
      ),
    };
  }
  return {
    ...disruption,
    tone: nextTone,
  };
}

export function toggleDisruptionChecklistItem(
  disruption: ActiveDisruption,
  itemId: string
): ActiveDisruption {
  if (!disruption.pack) return disruption;
  return {
    ...disruption,
    pack: {
      ...disruption.pack,
      backstageChecklist: disruption.pack.backstageChecklist.map((item) =>
        item.id === itemId ? { ...item, done: !item.done } : item
      ),
    },
  };
}
