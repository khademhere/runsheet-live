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

function mapGeminiError(error: unknown): { status: number; message: string } {
  const errObj = error as { status?: number; code?: number; message?: string } | null;
  const rawMessage = typeof errObj?.message === 'string' ? errObj.message : String(error ?? '');
  const statusCode = Number(errObj?.status ?? errObj?.code ?? 0);

  if (
    statusCode === 429 ||
    /429|RESOURCE_EXHAUSTED|quota|rate limit/i.test(rawMessage)
  ) {
    return {
      status: 429,
      message:
        'Gemini is temporarily rate-limited right now. Your pasted schedule is still intact—wait a few seconds and try parsing again.',
    };
  }

  if (
    statusCode === 401 ||
    statusCode === 403 ||
    /API_KEY_INVALID|PERMISSION_DENIED|UNAUTHENTICATED|invalid api key/i.test(rawMessage)
  ) {
    return {
      status: 401,
      message:
        'Gemini API authentication failed. Please check that GEMINI_API_KEY is valid in Settings > Secrets and try again.',
    };
  }

  if (statusCode === 400) {
    return {
      status: 400,
      message:
        'The schedule parser could not process that request. Try shortening or simplifying the pasted text and parse again.',
    };
  }

  return {
    status: 502,
    message:
      'Could not reach the AI schedule parser right now. Your pasted text is safe—please check your connection and try again.',
  };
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

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Parse the following raw event schedule into a structured backstage run-sheet:\n\n"""\n${rawText}\n"""`,
        config: {
          systemInstruction: SMART_IMPORT_SYSTEM_INSTRUCTION,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: SMART_IMPORT_SCHEMA,
        },
      });

      const text = response.text?.trim();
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
      const mapped = mapGeminiError(error);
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
