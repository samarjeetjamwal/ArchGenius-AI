import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import { createServer as createViteServer } from 'vite';
import {
  ARCH_GENIUS_SYSTEM_INSTRUCTION,
  generationResponseSchema,
  planOptionSchema,
  critiqueResponseSchema,
  buildGeneratePrompt,
  buildRefinePrompt,
  buildCritiquePrompt,
} from './shared/archPrompts.ts';
import type { PlanOption, UserRequirements } from './types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL = 'gemini-helium';

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '256kb' }));

app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

const rateBuckets = new Map<string, number[]>();
const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQ = 18;

function checkRateLimit(req: express.Request, res: express.Response, next: express.NextFunction) {
  const ip =
    (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ||
    req.socket.remoteAddress ||
    'local';
  const now = Date.now();
  const recent = (rateBuckets.get(ip) ?? []).filter((t) => now - t < RATE_WINDOW_MS);
  if (recent.length >= RATE_MAX_REQ) {
    return res.status(429).json({ error: 'Too many requests. Please wait a moment and try again.' });
  }
  recent.push(now);
  rateBuckets.set(ip, recent);
  next();
}

const requirementsSchema = z.object({
  projectName: z.string().max(120).default('Private Residence'),
  plotWidth: z.number().min(14).max(300),
  plotDepth: z.number().min(18).max(300),
  units: z.enum(['imperial', 'metric']),
  facing: z.enum(['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']),
  floors: z.number().int().min(1).max(4),
  bedrooms: z.number().int().min(1).max(10),
  bathrooms: z.number().int().min(1).max(10),
  parking: z.number().int().min(0).max(4),
  style: z.string().min(1).max(80),
  budgetTier: z.enum(['standard', 'architectural', 'bespoke']),
  climateZone: z.enum(['temperate', 'hot-arid', 'tropical-humid', 'cold-alpine']),
  currency: z.enum(['USD', 'INR', 'EUR', 'GBP', 'AUD']),
  includeVastu: z.boolean(),
  setbackFront: z.number().min(0).max(60),
  setbackRear: z.number().min(0).max(60),
  setbackSide: z.number().min(0).max(40),
  requirements: z.string().max(1500).default(''),
});

const refineBodySchema = z.object({
  requirements: requirementsSchema,
  plan: z.any(),
  instruction: z.string().trim().min(3).max(600),
});

const critiqueBodySchema = z.object({
  requirements: requirementsSchema,
  plan: z.any(),
});

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    const err = new Error(
      'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets (or your Cloudflare environment variables).'
    ) as Error & { status?: number };
    err.status = 503;
    throw err;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function mapApiError(error: unknown): { status: number; message: string } {
  const e = error as { status?: number; message?: string };
  const msg = e?.message ?? 'Unexpected error while contacting the drafting engine.';
  if (e?.status === 503) return { status: 503, message: msg };
  if (e?.status === 401 || e?.status === 403 || /api key|permission_denied/i.test(msg)) {
    return {
      status: 403,
      message: 'API key was rejected or lacks permission. Please verify GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (e?.status === 429 || /quota|resource_exhausted/i.test(msg)) {
    return {
      status: 429,
      message: 'Usage limit reached temporarily. Please wait a minute and try again.',
    };
  }
  if (e?.status === 404) {
    return { status: 502, message: 'Configured model was unavailable. Please retry shortly.' };
  }
  return { status: e?.status && e.status >= 400 && e.status < 600 ? e.status : 500, message: msg };
}

async function callGeminiJson<T>(
  prompt: string,
  schema: Record<string, unknown>,
  thinkingLevel: 'medium' | 'high' = 'medium'
): Promise<T> {
  const ai = getGeminiClient();
  let lastError: unknown;

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const interaction = await ai.interactions.create({
        model: MODEL,
        system_instruction: ARCH_GENIUS_SYSTEM_INSTRUCTION,
        input: prompt,
        store: false,
        generation_config: { thinking_level: thinkingLevel },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema,
        },
      });

      const raw = interaction.output_text?.trim();
      if (!raw) throw new Error('Empty response received from the architectural engine.');
      const cleaned = raw.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();
      return JSON.parse(cleaned) as T;
    } catch (err) {
      lastError = err;
      const status = (err as { status?: number })?.status;
      if (status && status >= 400 && status < 500 && status !== 429) {
        throw err;
      }
      if (attempt === 0) {
        await new Promise((r) => setTimeout(r, 700));
      }
    }
  }
  throw lastError;
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, configured: Boolean(process.env.GEMINI_API_KEY) });
});

app.post('/api/generate', checkRateLimit, async (req, res) => {
  const parsed = requirementsSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid project specifications.', details: parsed.error.flatten() });
  }
  try {
    const prompt = buildGeneratePrompt(parsed.data as UserRequirements);
    const data = await callGeminiJson(prompt, generationResponseSchema, 'medium');
    return res.json(data);
  } catch (error) {
    console.error('[api/generate]', error);
    const { status, message } = mapApiError(error);
    return res.status(status).json({ error: message });
  }
});

app.post('/api/refine', checkRateLimit, async (req, res) => {
  const parsed = refineBodySchema.safeParse(req.body);
  if (!parsed.success || !parsed.data.plan?.rooms) {
    return res.status(400).json({ error: 'Invalid refinement request.' });
  }
  try {
    const prompt = buildRefinePrompt(
      parsed.data.requirements as UserRequirements,
      parsed.data.plan as PlanOption,
      parsed.data.instruction
    );
    const updated = await callGeminiJson(prompt, planOptionSchema, 'medium');
    return res.json({ option: updated });
  } catch (error) {
    console.error('[api/refine]', error);
    const { status, message } = mapApiError(error);
    return res.status(status).json({ error: message });
  }
});

app.post('/api/critique', checkRateLimit, async (req, res) => {
  const parsed = critiqueBodySchema.safeParse(req.body);
  if (!parsed.success || !parsed.data.plan?.rooms) {
    return res.status(400).json({ error: 'Invalid critique request.' });
  }
  try {
    const prompt = buildCritiquePrompt(
      parsed.data.requirements as UserRequirements,
      parsed.data.plan as PlanOption
    );
    const report = await callGeminiJson(prompt, critiqueResponseSchema, 'medium');
    return res.json({ report });
  } catch (error) {
    console.error('[api/critique]', error);
    const { status, message } = mapApiError(error);
    return res.status(status).json({ error: message });
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.use((req, res) => {
      if (req.path.startsWith('/api/')) {
        return res.status(404).json({ error: 'API endpoint not found' });
      }
      return res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ArchGenius studio server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
