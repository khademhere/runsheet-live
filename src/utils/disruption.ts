import {
  ActiveDisruption,
  DisruptionPresetId,
  RecoveryChecklistItem,
  RecoveryPack,
  RecoveryTone,
  RunSheetEvent,
} from '../types/runsheet';
import { syncNextUpStatuses } from './liveEngine';
import {
  computeEventSchedule,
  computeEventSummary,
  formatMinutesToHHMM,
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

/**
 * Builds the zero-API preloaded 4-Part Crew Recovery Pack for the
 * "Chief Guest +30m Late" sample crisis, dynamically anchoring its Before -> After
 * end times to the currently active event.
 */
export function buildSampleChiefGuestRecoveryPack(
  event: RunSheetEvent,
  tone: RecoveryTone,
  existingChecklist?: RecoveryChecklistItem[]
): RecoveryPack {
  const computed = computeEventSchedule(event);
  const summary = computeEventSummary(event, computed);

  const beforeEndTime = summary.projectedEndTime;
  const startMinutes = parseTimeToMinutes(event.startTime);
  const hardStopMinutes = getEffectiveHardStopMinutes(event.startTime, event.hardStopTime);
  const projectedEndMinutes = startMinutes + summary.totalDurationMinutes;

  // Fixed 30m recovery pull-back matching the exact 5m + 10m + 15m trims listed below
  const targetRecoveryMinutes = 30;
  const afterEndMinutes = Math.max(
    startMinutes + 15,
    projectedEndMinutes - targetRecoveryMinutes
  );
  const afterEndTime = formatMinutesToHHMM(afterEndMinutes);
  const recoversInsideHardStop = afterEndMinutes <= hardStopMinutes;

  const isDiuCultural =
    event.id === 'diu-cultural-night' ||
    event.cues.some((c) => /folk dance/i.test(c.title));

  const nextPerformanceCue =
    event.cues.find(
      (c) =>
        c.status !== 'DONE' &&
        c.status !== 'CUT' &&
        c.status !== 'ON AIR' &&
        !/chief guest|speech/i.test(c.title)
    ) ?? null;

  const adjustments = isDiuCultural
    ? [
        'Trim Opening Welcome & National Anthem by 5m to release the stage early',
        'Swap Classical Folk Dance Ensemble ahead of Chief Guest Speech',
        'Trim Intermission & Sponsor Shoutout by 10m (15m → 5m tight changeover)',
        'Trim Vote of Thanks & Group Photo by 15m via rapid backstage lineup',
      ]
    : [
        'Trim active segment by 5m and release stage immediately on cue',
        nextPerformanceCue
          ? `Pull "${nextPerformanceCue.title}" forward ahead of the delayed VIP slot`
          : 'Swap the next ready stage performance ahead of the delayed guest slot',
        'Compress mid-show transition / break buffer by 10m',
        'Trim closing remarks and group photo staging by 15m',
      ];

  const scriptData = getSampleMcScript(tone);

  const defaultChecklist: RecoveryChecklistItem[] = [
    {
      id: 'chk-holding-music',
      text: 'Cue upbeat instrumental holding music at -12 dB during MC crowd break',
      done: false,
    },
    {
      id: 'chk-wings-standby',
      text: isDiuCultural
        ? 'Move Classical Folk Dance Ensemble to stage-left wings on 2-minute standby'
        : nextPerformanceCue
          ? `Move "${nextPerformanceCue.title}" crew to stage-left wings on 2-minute standby`
          : 'Stage next ready act in stage-left wings on 2-minute standby',
      done: false,
    },
    {
      id: 'chk-mic-battery',
      text: 'Confirm cordless mic #2 battery level and lectern check with sound desk',
      done: false,
    },
  ];

  // Preserve checked state when switching tones on an active sample pack
  const mergedChecklist = defaultChecklist.map((item) => {
    const prev = existingChecklist?.find((e) => e.id === item.id);
    return prev ? { ...item, done: prev.done } : item;
  });

  return {
    source: 'sample',
    scheduleFix: {
      summary: recoversInsideHardStop
        ? `Reclaims ${targetRecoveryMinutes}m across trims & stage swap to finish back inside the ${summary.hardStopTime} hard stop.`
        : `Reclaims ${targetRecoveryMinutes}m across trims & stage swap to minimize overrun against ${summary.hardStopTime}.`,
      adjustments,
      beforeEndTime,
      afterEndTime,
      hardStopTime: summary.hardStopTime,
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
  };
}

export function switchDisruptionTone(
  disruption: ActiveDisruption,
  event: RunSheetEvent,
  nextTone: RecoveryTone
): ActiveDisruption {
  if (disruption.pack?.source === 'sample') {
    return {
      ...disruption,
      tone: nextTone,
      pack: buildSampleChiefGuestRecoveryPack(
        event,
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
