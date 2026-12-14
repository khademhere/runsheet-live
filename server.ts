import 'dotenv/config';
import express, { Request, Response } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MAX_RAW_SCHEDULE_LENGTH = 15000;

const SMART_IMPORT_SYSTEM_INSTRUCTION = `You are a backstage stage manager and live event producer assistant for university cultural nights, hackathons, and campus club shows.
Your job is to parse raw, messy pasted schedules (from WhatsApp, Messenger, Facebook posts, or rough notes) into a clean, ordered live run-sheet JSON object.

Rules:
1. First decide if the input text is a recognizable event schedule, program plan, or sequence of segments/activities.
   - If the text is random gibberish, keyboard mash, unrelated chatter with no event segments, or impossible to turn into an event run-sheet, set "isValidSchedule" to false and provide a brief, friendly plain-language "rejectionReason".
   - Otherwise set "isValidSchedule" to true and "rejectionReason" to "".
2. Extract a clean, readable "eventTitle" inferred from the text.
3. Extract "venue" if mentioned; otherwise use "Main Campus Auditorium".
4. Extract "startTime" in strict 24-hour "HH:MM" format (e.g. "18:00" for 6:00 PM). If no start time is given, return "18:00".
5. Extract "hardStopTime" in strict 24-hour "HH:MM" format ONLY if a closing time, curfew, or hard-stop cutoff is mentioned (e.g. "21:30" for 9:30 PM). If none is mentioned, return "".
6. Build an ordered array of "cues":
   - "title": clean, concise segment title.
   - "durationMinutes": positive integer in minutes. Calculate from explicit durations, approximate ranges (pick a sensible whole number), or gaps between timestamps. If missing, infer a realistic campus event duration (typically 5 to 25 minutes).
   - "stageAvNote": short, practical lighting/audio/stage setup cue based on the input.
   - "mcCue": short, practical host/MC transition cue based on the input.
   - "videographerNote": short, practical camera/photo coverage cue based on the input.
7. NEVER invent fake guest names, professor names, sponsor names, or band names that do not appear in the user's pasted text. Only reference specific people or acts that are explicitly mentioned in the input.`;

const SMART_IMPORT_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    isValidSchedule: {
      type: Type.BOOLEAN,
      description: 'True if the input contains a parseable event schedule or program outline; false for gibberish or non-schedule text.',
    },
    rejectionReason: {
      type: Type.STRING,
      description: 'Short plain-language reason when isValidSchedule is false; empty string otherwise.',
    },
    eventTitle: {
      type: Type.STRING,
      description: 'Clean readable event title inferred from the pasted text.',
    },
    venue: {
      type: Type.STRING,
      description: 'Venue or auditorium name if present, otherwise Main Campus Auditorium.',
    },
    startTime: {
      type: Type.STRING,
      description: 'Event start time in 24-hour HH:MM format. Default to 18:00 if omitted.',
    },
    hardStopTime: {
      type: Type.STRING,
      description: 'Venue hard-stop/closing time in 24-hour HH:MM format if mentioned, otherwise empty string.',
    },
    cues: {
      type: Type.ARRAY,
      description: 'Ordered sequence of backstage run-sheet segments.',
      items: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          durationMinutes: { type: Type.INTEGER },
          stageAvNote: { type: Type.STRING },
          mcCue: { type: Type.STRING },
          videographerNote: { type: Type.STRING },
        },
        required: ['title', 'durationMinutes', 'stageAvNote', 'mcCue', 'videographerNote'],
      },
    },
  },
  required: [
    'isValidSchedule',
    'rejectionReason',
    'eventTitle',
    'venue',
    'startTime',
    'hardStopTime',
    'cues',
  ],
};

const RECOVERY_PACK_SYSTEM_INSTRUCTION = `You are a veteran live backstage show caller and university event producer assisting a live campus crew during an unexpected disruption.
Given the live run-sheet JSON, venue hard stop, projected overrun, active disruption, and requested MC tone, generate ONE coordinated, practical 4-part Crew Recovery Pack as strict JSON.

CRITICAL SCHEDULE REFLOW RULES:
1. Inspect the provided cues array carefully. Each cue has an exact "id", "title", "status", "durationMinutes", "startTime", and "endTime".
2. NEVER target any cue whose status is "DONE" or "CUT" in "scheduleFix.operations".
3. NEVER use "cut" or "swap" on the cue whose status is "ON AIR". You may "trim" the "ON AIR" cue slightly if helpful, or "trim", "cut", or "swap" cues with status "NEXT UP" or "UPCOMING".
4. ONLY reference exact "id" strings from the provided cues array.
5. For each operation in "scheduleFix.operations":
   - If type is "trim": set "cueId" to the exact cue ID, "newDurationMinutes" to the NEW shorter positive integer duration (minimum 1, realistically 3+ minutes), and "cueIdB" to "".
   - If type is "cut": set "cueId" to the exact cue ID, "newDurationMinutes" to 0, and "cueIdB" to "".
   - If type is "swap": set "cueId" to the first cue ID (e.g., ready performer moving forward), "cueIdB" to the second cue ID (e.g., delayed slot moving back), and "newDurationMinutes" to 0.
6. If "overrunMinutes" > 0, choose practical trims, swaps, or optional cuts on lower-priority filler/buffer segments (like intermissions, remarks, clear-outs, or optional breaks) to reclaim at least "overrunMinutes" minutes and finish at or before "hardStopTime" whenever realistic. If delayMinutes is 0 (e.g. Performer No-Show), propose a smart "swap" or "cut" + pacing adjustments so the stage never goes dead.
7. Make "scheduleFix.adjustments" concise, crystal-clear bullet items (2 to 4 items) describing the exact operations you chose.

MC EMERGENCY SCRIPT RULES:
- Write a crisp, ready-to-read 1 to 2 minute live stage script (around 110–160 words) tailored to the exact event, venue, and disruption.
- Put short bracketed stage directions on their own lines like [WARM SMILE — CENTER MIC], [CROWD CLAP PROMPT], or [STAGE-LEFT CUE], separated by blank lines (\n\n) between beats so an MC can glance and read smoothly in a dark auditorium.
- Tone matching:
  - "formal-english": Dignified, composed university ceremony English suitable for faculty, VIPs, and formal campus halls.
  - "casual-campus": Energetic, warm university club MC English with interactive crowd claps and department shoutouts.
  - "bilingual-banglish": Authentic, natural Bangladeshi university campus host voice smoothly mixing conversational English and romanized Bangla (Banglish) — e.g., "Assalamu Alaikum everyone", "chhoto ekta backstage update dichhi", "shobai ekbar jore haat-tali", "stage ready hote hote". Sound natural like a real Dhaka/university student host, never stiff or robotic.

VIDEOGRAPHER & BACKSTAGE CHECKLIST RULES:
- "videographerShots": 3 to 4 concrete, actionable camera/B-roll shots tailored to THIS disruption and event so the media team stays productive during the recovery.
- "backstageChecklist": Exactly 3 concrete, immediately actionable operational tasks for the stage manager / AV lead (e.g., mic checks, wing standby, holding audio level, generator/projector check).`;

const RECOVERY_PACK_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    scheduleFix: {
      type: Type.OBJECT,
      properties: {
        summary: {
          type: Type.STRING,
          description: 'Concise 1-sentence strategy summary of how the schedule recovers.',
        },
        adjustments: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: '2 to 4 plain-language bullet lines matching the structured operations.',
        },
        operations: {
          type: Type.ARRAY,
          description: 'Executable schedule reflow operations targeting only non-DONE cues.',
          items: {
            type: Type.OBJECT,
            properties: {
              type: {
                type: Type.STRING,
                enum: ['trim', 'cut', 'swap'],
              },
              cueId: { type: Type.STRING },
              cueIdB: { type: Type.STRING },
              newDurationMinutes: { type: Type.INTEGER },
              description: { type: Type.STRING },
            },
            required: ['type', 'cueId', 'cueIdB', 'newDurationMinutes', 'description'],
          },
        },
      },
      required: ['summary', 'adjustments', 'operations'],
    },
    mcScriptTitle: {
      type: Type.STRING,
      description: 'Short label for the MC emergency holding script.',
    },
    mcScriptDurationLabel: {
      type: Type.STRING,
      description: 'Estimated read duration, e.g. "90 sec hold" or "2 min stage hold".',
    },
    mcScript: {
      type: Type.STRING,
      description: 'Ready-to-read live MC script with [STAGE DIRECTION] cues on separate lines.',
    },
    videographerShots: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: '3 to 4 concrete camera/B-roll pivot shots tailored to the disruption.',
    },
    backstageChecklist: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Exactly 3 concrete operational tasks for backstage and AV leads.',
    },
  },
  required: [
    'scheduleFix',
    'mcScriptTitle',
    'mcScriptDurationLabel',
    'mcScript',
    'videographerShots',
    'backstageChecklist',
  ],
};

function mapGeminiError(
  error: unknown,
  context: 'smart-import' | 'recovery-pack' = 'smart-import'
): { status: number; message: string } {
  const errObj = error as { status?: number; code?: number; message?: string } | null;
  const rawMessage = typeof errObj?.message === 'string' ? errObj.message : String(error ?? '');
  const statusCode = Number(errObj?.status ?? errObj?.code ?? 0);

  const isRecovery = context === 'recovery-pack';

  if (
    statusCode === 429 ||
    /429|RESOURCE_EXHAUSTED|quota|rate limit/i.test(rawMessage)
  ) {
    return {
      status: 429,
      message: isRecovery
        ? 'Gemini is temporarily rate-limited right now. Your timeline shift is already active—wait a few seconds to retry, or load the Zero-API Sample Pack.'
        : 'Gemini is temporarily rate-limited right now. Your pasted schedule is still intact—wait a few seconds and try parsing again.',
    };
  }

  if (
    statusCode === 401 ||
    statusCode === 403 ||
    /API_KEY_INVALID|PERMISSION_DENIED|UNAUTHENTICATED|invalid api key/i.test(rawMessage)
  ) {
    return {
      status: 401,
      message: isRecovery
        ? 'Gemini API authentication failed. Your timeline shift is active—check GEMINI_API_KEY in Settings > Secrets, or load the Zero-API Sample Pack.'
        : 'Gemini API authentication failed. Please check that GEMINI_API_KEY is valid in Settings > Secrets and try again.',
    };
  }

  if (statusCode === 400) {
    return {
      status: 400,
      message: isRecovery
        ? 'Could not process the live recovery request. Try regenerating or load the Zero-API Sample Pack.'
        : 'The schedule parser could not process that request. Try shortening or simplifying the pasted text and parse again.',
    };
  }

  if (
    statusCode === 503 ||
    /503|UNAVAILABLE|high demand|overloaded/i.test(rawMessage)
  ) {
    return {
      status: 503,
      message: isRecovery
        ? 'Gemini is experiencing temporary high demand. Your timeline shift is safely applied—retry in a moment or load the Zero-API Sample Pack.'
        : 'Gemini is experiencing temporary high demand. Your pasted schedule is still intact—please try parsing again in a moment.',
    };
  }

  return {
    status: 502,
    message: isRecovery
      ? 'Could not reach the AI recovery engine right now. Your timeline shift is safely applied—retry in a moment or load the Zero-API Sample Pack.'
      : 'Could not reach the AI schedule parser right now. Your pasted text is safe—please check your connection and try again.',
  };
}

function isTransientHighDemandError(error: unknown): boolean {
  const errObj = error as { status?: number; code?: number; message?: string } | null;
  const statusCode = Number(errObj?.status ?? errObj?.code ?? 0);
  const rawMessage = typeof errObj?.message === 'string' ? errObj.message : String(error ?? '');
  return (
    statusCode === 503 ||
    statusCode === 504 ||
    /503|UNAVAILABLE|high demand|overloaded/i.test(rawMessage)
  );
}

async function generateStructuredJson(
  ai: GoogleGenAI,
  params: {
    contents: string;
    systemInstruction: string;
    responseSchema: Record<string, unknown>;
  }
): Promise<string> {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: params.contents,
      config: {
        systemInstruction: params.systemInstruction,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: params.responseSchema,
      },
    });
    return response.text?.trim() ?? '';
  } catch (primaryError) {
    if (!isTransientHighDemandError(primaryError)) {
      throw primaryError;
    }
    const fallbackResponse = await ai.models.generateContent({
      model: 'gemini-3.5-flash-lite',
      contents: params.contents,
      config: {
        systemInstruction: params.systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: params.responseSchema,
      },
    });
    return fallbackResponse.text?.trim() ?? '';
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.post('/api/smart-import', async (req: Request, res: Response) => {
    const rawText = typeof req.body?.rawText === 'string' ? req.body.rawText.trim() : '';

    if (!rawText) {
      res.status(400).json({
        error: 'Please paste an event schedule or rough notes before parsing.',
      });
      return;
    }

    if (rawText.length > MAX_RAW_SCHEDULE_LENGTH) {
      res.status(400).json({
        error: `Schedule text is too long (${rawText.length.toLocaleString()} characters). Please keep it under ${MAX_RAW_SCHEDULE_LENGTH.toLocaleString()} characters.`,
      });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
      res.status(503).json({
        error:
          'Smart Schedule Import requires GEMINI_API_KEY to be configured in Settings > Secrets. Your live cue desk and manual editor continue working offline.',
      });
      return;
    }

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const text = await generateStructuredJson(ai, {
        contents: `Parse the following raw event schedule into a structured backstage run-sheet:\n\n"""\n${rawText}\n"""`,
        systemInstruction: SMART_IMPORT_SYSTEM_INSTRUCTION,
        responseSchema: SMART_IMPORT_SCHEMA,
      });
      if (!text) {
        res.status(502).json({
          error:
            'The AI returned an empty response. Your pasted text is still intact—please try parsing again.',
        });
        return;
      }

      let parsed: Record<string, unknown>;
      try {
        parsed = JSON.parse(text) as Record<string, unknown>;
      } catch {
        res.status(502).json({
          error:
            'The AI returned an unreadable format. Your pasted text is still intact—please try parsing again.',
        });
        return;
      }

      const isValidSchedule = parsed.isValidSchedule !== false;
      const cues = Array.isArray(parsed.cues) ? parsed.cues : [];

      if (!isValidSchedule || cues.length === 0) {
        const reason =
          typeof parsed.rejectionReason === 'string' && parsed.rejectionReason.trim().length > 0
            ? parsed.rejectionReason.trim()
            : 'We could not recognize any event segments in that text. Paste a list of activities, performances, or timestamps and try again.';
        res.status(422).json({ error: reason });
        return;
      }

      res.json({
        eventTitle: parsed.eventTitle,
        venue: parsed.venue,
        startTime: parsed.startTime,
        hardStopTime: parsed.hardStopTime,
        cues,
      });
    } catch (error) {
      console.error('[smart-import] Gemini error:', error);
      const mapped = mapGeminiError(error, 'smart-import');
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  app.post('/api/recovery-pack', async (req: Request, res: Response) => {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const eventTitle =
      typeof body.eventTitle === 'string' && body.eventTitle.trim()
        ? body.eventTitle.trim().slice(0, 180)
        : 'Campus Live Event';
    const venue =
      typeof body.venue === 'string' && body.venue.trim()
        ? body.venue.trim().slice(0, 180)
        : 'Main Campus Auditorium';
    const hardStopTime =
      typeof body.hardStopTime === 'string' && /^\d{1,2}:\d{2}$/.test(body.hardStopTime)
        ? body.hardStopTime
        : '21:00';
    const projectedEndTime =
      typeof body.projectedEndTime === 'string' && /^\d{1,2}:\d{2}$/.test(body.projectedEndTime)
        ? body.projectedEndTime
        : hardStopTime;
    const overrunMinutes =
      typeof body.overrunMinutes === 'number' && Number.isFinite(body.overrunMinutes)
        ? Math.max(0, Math.round(body.overrunMinutes))
        : 0;
    const disruptionTitle =
      typeof body.disruptionTitle === 'string' && body.disruptionTitle.trim()
        ? body.disruptionTitle.trim().slice(0, 220)
        : '';
    const delayMinutes =
      typeof body.delayMinutes === 'number' && Number.isFinite(body.delayMinutes)
        ? Math.max(0, Math.min(240, Math.round(body.delayMinutes)))
        : 0;
    const tone =
      body.tone === 'formal-english' ||
      body.tone === 'casual-campus' ||
      body.tone === 'bilingual-banglish'
        ? body.tone
        : 'bilingual-banglish';

    const rawCues = Array.isArray(body.cues) ? body.cues : [];
    const sanitizedCues = rawCues
      .filter((c: unknown): c is Record<string, unknown> => Boolean(c && typeof c === 'object'))
      .slice(0, 80)
      .map((c: Record<string, unknown>) => ({
        id: typeof c.id === 'string' ? c.id.slice(0, 80) : '',
        title: typeof c.title === 'string' ? c.title.slice(0, 160) : 'Segment',
        status: typeof c.status === 'string' ? c.status : 'UPCOMING',
        durationMinutes:
          typeof c.durationMinutes === 'number' && Number.isFinite(c.durationMinutes)
            ? Math.max(1, Math.round(c.durationMinutes))
            : 10,
        startTime: typeof c.startTime === 'string' ? c.startTime : '',
        endTime: typeof c.endTime === 'string' ? c.endTime : '',
      }))
      .filter((c: { id: string }) => c.id.length > 0);

    if (!disruptionTitle) {
      res.status(400).json({ error: 'Please provide a disruption description.' });
      return;
    }

    if (sanitizedCues.length === 0) {
      res.status(400).json({
        error: 'Add at least one cue to the run-sheet before generating a recovery pack.',
      });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
      res.status(503).json({
        error:
          'Live AI Crew Recovery requires GEMINI_API_KEY in Settings > Secrets. Your timeline shift is already active—you can also load the Zero-API Sample Pack.',
      });
      return;
    }

    const onAirCue = sanitizedCues.find((c: { status: string }) => c.status === 'ON AIR') ?? null;

    const promptPayload = {
      eventTitle,
      venue,
      hardStopTime,
      projectedEndTime,
      overrunMinutes,
      onAirCue: onAirCue ? { id: onAirCue.id, title: onAirCue.title } : null,
      disruptionTitle,
      delayMinutes,
      requestedTone: tone,
      cues: sanitizedCues,
    };

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const text = await generateStructuredJson(ai, {
        contents: `Generate a coordinated 4-part Crew Recovery Pack for this live campus show disruption:\n\n${JSON.stringify(promptPayload, null, 2)}`,
        systemInstruction: RECOVERY_PACK_SYSTEM_INSTRUCTION,
        responseSchema: RECOVERY_PACK_SCHEMA,
      });
      if (!text) {
        res.status(502).json({
          error:
            'The AI returned an empty recovery plan. Your timeline shift is intact—please retry or load the Zero-API Sample Pack.',
        });
        return;
      }

      let parsed: Record<string, unknown>;
      try {
        parsed = JSON.parse(text) as Record<string, unknown>;
      } catch {
        res.status(502).json({
          error:
            'The AI returned an unreadable recovery format. Please retry or load the Zero-API Sample Pack.',
        });
        return;
      }

      res.json(parsed);
    } catch (error) {
      console.error('[recovery-pack] Gemini error:', error);
      const mapped = mapGeminiError(error, 'recovery-pack');
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`RunSheet Live server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start RunSheet Live server:', err);
  process.exit(1);
});
