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
const ADMIN_EMAIL = 'samarjeetjamwal@gmail.com';

function safeEqual(a: string, b: string): boolean {
  const maxLen = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < maxLen; i++) {
    diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  }
  return diff === 0;
}

interface ModelSpec {
  model: string;
  thinkingLevel?: 'low' | 'medium';
  timeoutMs: number;
}

const GEMINI_MODEL_CHAIN: ModelSpec[] = [
  { model: 'gemini-3.5-flash-lite', timeoutMs: 50_000 },
  { model: 'gemini-helium', thinkingLevel: 'low', timeoutMs: 20_000 },
  { model: 'gemini-4-hydrogen', thinkingLevel: 'low', timeoutMs: 20_000 },
];
const DEFAULT_OPENROUTER_MODEL = 'openrouter/free';
const OPENROUTER_TIMEOUT_MS = 35_000;
const TOTAL_BUDGET_MS = 85_000;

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

type HttpError = Error & { status?: number; code?: string };

function createHttpError(message: string, status: number, code?: string): HttpError {
  const err = new Error(message) as HttpError;
  err.status = status;
  if (code) err.code = code;
  return err;
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => {
      reject(createHttpError(`${label} timed out after ${Math.round(timeoutMs / 1000)}s.`, 504, 'timeout'));
    }, Math.max(1000, timeoutMs));
  });
  return Promise.race([promise, timeoutPromise]).finally(() => {
    if (timer) clearTimeout(timer);
    // Avoid unhandled rejection if the underlying request finishes after timeout
    promise.catch(() => {});
  });
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number,
  label: string
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), Math.max(1000, timeoutMs));
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch (err) {
    if ((err as Error)?.name === 'AbortError') {
      throw createHttpError(`${label} timed out after ${Math.round(timeoutMs / 1000)}s.`, 504, 'timeout');
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

function parseJsonObject<T>(raw: string): T {
  const trimmed = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();

  try {
    const parsed = JSON.parse(trimmed);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('Model returned a non-object JSON payload.');
    }
    return parsed as T;
  } catch {
    const start = trimmed.indexOf('{');
    const end = trimmed.lastIndexOf('}');
    if (start !== -1 && end > start) {
      const sliced = JSON.parse(trimmed.slice(start, end + 1));
      if (sliced && typeof sliced === 'object' && !Array.isArray(sliced)) {
        return sliced as T;
      }
    }
    throw createHttpError('The AI model returned malformed JSON. Please retry.', 502, 'bad_json');
  }
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function mapApiError(error: unknown): { status: number; message: string } {
  const e = error as HttpError;
  const msg = e?.message ?? 'Unexpected error while contacting the drafting engine.';
  if (e?.status === 401 || e?.status === 403 || /api key|permission_denied/i.test(msg)) {
    return {
      status: 403,
      message: 'API key was rejected or lacks permission. Please verify GEMINI_API_KEY or OPENROUTER_API_KEY in Settings > Secrets.',
    };
  }
  if (e?.status === 429 || /quota|resource_exhausted/i.test(msg)) {
    return {
      status: 429,
      message: msg.includes('OpenRouter')
        ? msg
        : 'API free-tier quota or rate limit reached. Wait a moment, enable billing, or configure OPENROUTER_API_KEY as a server fallback.',
    };
  }
  if (e?.status === 504 || e?.code === 'timeout') {
    return {
      status: 504,
      message: 'The AI drafting request timed out under heavy server load. Please try again in a few seconds.',
    };
  }
  if (e?.status === 503) {
    return { status: 503, message: msg };
  }
  if (e?.status === 404) {
    return { status: 502, message: 'Configured model was unavailable. Please retry shortly.' };
  }
  return { status: e?.status && e.status >= 400 && e.status < 600 ? e.status : 500, message: msg };
}

async function callOpenRouterJson<T>(
  prompt: string,
  schema: Record<string, unknown>,
  timeoutMs: number
): Promise<T> {
  const apiKey = process.env.OPENROUTER_API_KEY?.trim();
  if (!apiKey) {
    throw createHttpError('OPENROUTER_API_KEY is not configured.', 503, 'missing_key');
  }

  const model = process.env.OPENROUTER_MODEL?.trim() || DEFAULT_OPENROUTER_MODEL;
  const fullSystem = `${ARCH_GENIUS_SYSTEM_INSTRUCTION}\n\nIMPORTANT: Return ONLY a valid raw JSON object (no markdown fences, no commentary outside JSON) that strictly matches this JSON Schema:\n${JSON.stringify(schema)}`;

  const res = await fetchWithTimeout(
    'https://openrouter.ai/api/v1/chat/completions',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
        'X-Title': 'ArchGenius AI Architect',
      },
      body: JSON.stringify({
        model,
        response_format: { type: 'json_object' },
        temperature: 0.4,
        max_tokens: 8192,
        messages: [
          { role: 'system', content: fullSystem },
          { role: 'user', content: prompt },
        ],
      }),
    },
    timeoutMs,
    'OpenRouter fallback'
  );

  if (!res.ok) {
    if (res.status === 401 || res.status === 403) {
      throw createHttpError(
        'OpenRouter API key was rejected. Check OPENROUTER_API_KEY in Settings > Secrets.',
        403,
        'auth_error'
      );
    }
    if (res.status === 429) {
      throw createHttpError(
        'OpenRouter rate or free-tier limit reached temporarily. Please wait a moment and try again.',
        429,
        'quota_exceeded'
      );
    }
    throw createHttpError(`OpenRouter fallback returned an error (${res.status}).`, res.status);
  }

  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string | null } }>;
  };
  const raw = data.choices?.[0]?.message?.content?.trim();
  if (!raw) {
    throw createHttpError('Empty response received from OpenRouter fallback.', 502, 'empty_response');
  }
  return parseJsonObject<T>(raw);
}

async function callGeminiJson<T>(
  prompt: string,
  schema: Record<string, unknown>,
  preferredThinking: 'low' | 'medium' = 'low'
): Promise<T> {
  const ai = getGeminiClient();
  const hasOpenRouter = Boolean(process.env.OPENROUTER_API_KEY?.trim());

  if (!ai && !hasOpenRouter) {
    throw createHttpError(
      'No AI API key is configured on the server. Add GEMINI_API_KEY (or OPENROUTER_API_KEY) in Settings > Secrets.',
      503,
      'missing_key'
    );
  }

  const deadline = Date.now() + TOTAL_BUDGET_MS;
  let lastError: HttpError | undefined;

  if (ai) {
    for (const spec of GEMINI_MODEL_CHAIN) {
      const remaining = deadline - Date.now();
      if (remaining < 4_000) break;

      try {
        const requestPayload: {
          model: string;
          system_instruction: string;
          input: string;
          store: boolean;
          generation_config?: { thinking_level: 'low' | 'medium' };
          response_format: {
            type: 'text';
            mime_type: 'application/json';
            schema: Record<string, unknown>;
          };
        } = {
          model: spec.model,
          system_instruction: ARCH_GENIUS_SYSTEM_INSTRUCTION,
          input: prompt,
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema,
          },
        };

        if (spec.thinkingLevel) {
          requestPayload.generation_config = { thinking_level: spec.thinkingLevel ?? preferredThinking };
        }

        const interaction = await withTimeout(
          ai.interactions.create(requestPayload),
          Math.min(spec.timeoutMs, remaining),
          spec.model
        );
        const raw = interaction.output_text?.trim();
        if (!raw) {
          throw createHttpError('Empty response received from the architectural engine.', 502, 'empty_response');
        }
        return parseJsonObject<T>(raw);
      } catch (err) {
        const e = err as HttpError;
        lastError = e;
        if (e?.status === 401 || e?.status === 403 || /api key|permission_denied/i.test(e?.message ?? '')) {
          break;
        }
      }
    }
  }

  if (hasOpenRouter) {
    const remaining = deadline - Date.now();
    if (remaining >= 5_000) {
      try {
        return await callOpenRouterJson<T>(prompt, schema, Math.min(OPENROUTER_TIMEOUT_MS, remaining));
      } catch (err) {
        lastError = err as HttpError;
      }
    }
  }

  if (lastError?.status === 503) {
    throw createHttpError(
      hasOpenRouter
        ? 'All configured AI models are temporarily experiencing high demand. Please retry in a few seconds.'
        : 'Gemini models are temporarily experiencing high demand (HTTP 503). This is usually brief — please retry in a few seconds.',
      503
    );
  }

  throw lastError ?? createHttpError('Drafting service is temporarily unavailable.', 503);
}

app.get('/api/health', (_req, res) => {
  const gemini = Boolean(process.env.GEMINI_API_KEY?.trim());
  const openrouter = Boolean(process.env.OPENROUTER_API_KEY?.trim());
  res.json({
    ok: true,
    configured: gemini || openrouter,
    providers: { gemini, openrouter },
  });
});

app.post('/api/generate', checkRateLimit, async (req, res) => {
  const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const accessCode = typeof body.accessCode === 'string' ? body.accessCode.trim() : '';
  const adminMasterCode = process.env.ADMIN_MASTER_CODE?.trim() || '';
  const isAdmin =
    email === ADMIN_EMAIL &&
    adminMasterCode.length > 0 &&
    safeEqual(accessCode, adminMasterCode);

  if (!isAdmin) {
    if (!accessCode) {
      return res.status(401).json({
        error: 'Please enter a valid access code to generate floor plans.',
      });
    }
    return res.status(403).json({
      error: 'Invalid access code or 0 credits remaining. Please purchase a credit pack.',
    });
  }

  const parsed = requirementsSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid project specifications.', details: parsed.error.flatten() });
  }
  try {
    const prompt = buildGeneratePrompt(parsed.data as UserRequirements);
    const data = await callGeminiJson<Record<string, unknown>>(prompt, generationResponseSchema, 'medium');
    return res.json({ ...data, isAdmin: true });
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
