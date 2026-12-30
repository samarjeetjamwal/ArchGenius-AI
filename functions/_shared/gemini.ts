export interface KVNamespaceLike {
  get(key: string): Promise<string | null>;
  put(key: string, value: string): Promise<void>;
}

export interface Env {
  GEMINI_API_KEY?: string;
  OPENROUTER_API_KEY?: string;
  OPENROUTER_MODEL?: string;
  ADMIN_MASTER_CODE?: string;
  CREDITS_KV?: KVNamespaceLike;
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

type HttpError = Error & { status?: number; code?: string };

function createHttpError(message: string, status: number, code?: string): HttpError {
  const err = new Error(message) as HttpError;
  err.status = status;
  if (code) err.code = code;
  return err;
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
      throw createHttpError(
        `${label} timed out after ${Math.round(timeoutMs / 1000)}s.`,
        504,
        'timeout'
      );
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

export const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

export function safeEqual(a: string, b: string): boolean {
  const maxLen = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < maxLen; i++) {
    diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  }
  return diff === 0;
}

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      ...CORS_HEADERS,
    },
  });
}

async function callSingleGeminiModel<T>(
  apiKey: string,
  spec: ModelSpec,
  systemInstruction: string,
  prompt: string,
  schema: Record<string, unknown>,
  timeoutMs: number
): Promise<T> {
  const endpoint = 'https://generativelanguage.googleapis.com/v1beta/interactions';
  const payload: Record<string, unknown> = {
    model: spec.model,
    system_instruction: systemInstruction,
    input: prompt,
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema,
    },
  };

  if (spec.thinkingLevel) {
    payload.generation_config = { thinking_level: spec.thinkingLevel };
  }

  const res = await fetchWithTimeout(
    endpoint,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify(payload),
    },
    timeoutMs,
    spec.model
  );

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    const shortDetail = text.replace(/\s+/g, ' ').slice(0, 160);
    if (res.status === 401 || res.status === 403) {
      throw createHttpError(
        'Gemini API key was rejected. Check your GEMINI_API_KEY secret in Cloudflare.',
        403,
        'auth_error'
      );
    }
    if (res.status === 429) {
      throw createHttpError(
        'Gemini API rate or quota limit reached temporarily.',
        429,
        'quota_exceeded'
      );
    }
    if (res.status === 503) {
      throw createHttpError(
        `${spec.model} is temporarily experiencing high demand.`,
        503,
        'service_unavailable'
      );
    }
    throw createHttpError(
      `Gemini model ${spec.model} returned an error (${res.status})${shortDetail ? ': ' + shortDetail : '.'}`,
      res.status
    );
  }

  const data = (await res.json()) as {
    output_text?: string;
    steps?: { type?: string; content?: { type?: string; text?: string }[] }[];
  };

  let raw = data.output_text?.trim();
  if (!raw && Array.isArray(data.steps)) {
    raw = data.steps
      .filter((s) => s.type === 'model_output')
      .flatMap((s) => s.content ?? [])
      .filter((c) => c.type === 'text' && typeof c.text === 'string')
      .map((c) => c.text!)
      .join('')
      .trim();
  }

  if (!raw) {
    throw createHttpError('Empty response returned by Gemini API.', 502, 'empty_response');
  }

  return parseJsonObject<T>(raw);
}

async function callOpenRouterJson<T>(
  env: Env,
  systemInstruction: string,
  prompt: string,
  schema: Record<string, unknown>,
  timeoutMs: number
): Promise<T> {
  const apiKey = env.OPENROUTER_API_KEY?.trim();
  if (!apiKey) {
    throw createHttpError('OPENROUTER_API_KEY is not configured.', 503, 'missing_key');
  }

  const model = env.OPENROUTER_MODEL?.trim() || DEFAULT_OPENROUTER_MODEL;
  const fullSystem = `${systemInstruction}\n\nIMPORTANT: Return ONLY a valid raw JSON object (no markdown fences, no commentary outside JSON) that strictly matches this JSON Schema:\n${JSON.stringify(schema)}`;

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
        'OpenRouter API key was rejected. Check your OPENROUTER_API_KEY secret in Cloudflare.',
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
    throw createHttpError(
      `OpenRouter fallback returned an error (${res.status}).`,
      res.status
    );
  }

  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string | null } }>;
  };
  const raw = data.choices?.[0]?.message?.content?.trim();
  if (!raw) {
    throw createHttpError('Empty response returned by OpenRouter fallback.', 502, 'empty_response');
  }
  return parseJsonObject<T>(raw);
}

function summarizeFailure(err: HttpError | undefined, hadOpenRouter: boolean): HttpError {
  if (!err) {
    return createHttpError('Drafting service is temporarily unavailable. Please retry shortly.', 503);
  }
  if (err.status === 401 || err.status === 403) {
    return createHttpError(
      'API key was rejected or lacks permission. Verify your GEMINI_API_KEY or OPENROUTER_API_KEY secret in Cloudflare.',
      403
    );
  }
  if (err.status === 429) {
    return createHttpError(
      hadOpenRouter
        ? 'Both Gemini and OpenRouter rate/quota limits were reached. Please wait a minute and retry.'
        : 'API free-tier quota or rate limit reached. Wait a moment, enable billing, or add an OPENROUTER_API_KEY secret as a fallback.',
      429
    );
  }
  if (err.status === 504 || err.code === 'timeout') {
    return createHttpError(
      hadOpenRouter
        ? 'All configured AI models timed out under heavy load. Please retry in a few moments.'
        : 'The AI drafting request timed out under heavy server load. Please try again in a few seconds.',
      504
    );
  }
  if (err.status === 503) {
    return createHttpError(
      hadOpenRouter
        ? 'All configured AI models are temporarily experiencing high demand. Please retry in a few seconds.'
        : 'Gemini models are temporarily experiencing high demand (HTTP 503). This is usually brief — please retry in a few seconds.',
      503
    );
  }
  return createHttpError(
    err.message || 'Drafting service encountered a temporary error. Please retry.',
    err.status && err.status >= 400 && err.status < 600 ? err.status : 502
  );
}

export async function callGeminiInteractions<T>(
  env: Env,
  systemInstruction: string,
  prompt: string,
  schema: Record<string, unknown>
): Promise<T> {
  const hasGemini = Boolean(env.GEMINI_API_KEY?.trim());
  const hasOpenRouter = Boolean(env.OPENROUTER_API_KEY?.trim());

  if (!hasGemini && !hasOpenRouter) {
    throw createHttpError(
      'No AI API key is configured in Cloudflare. Add GEMINI_API_KEY (or OPENROUTER_API_KEY) as an encrypted Secret under Settings > Variables and Secrets.',
      503,
      'missing_key'
    );
  }

  const deadline = Date.now() + TOTAL_BUDGET_MS;
  let lastError: HttpError | undefined;

  if (hasGemini) {
    const geminiKey = env.GEMINI_API_KEY!.trim();
    for (const spec of GEMINI_MODEL_CHAIN) {
      const remaining = deadline - Date.now();
      if (remaining < 4_000) break;

      try {
        return await callSingleGeminiModel<T>(
          geminiKey,
          spec,
          systemInstruction,
          prompt,
          schema,
          Math.min(spec.timeoutMs, remaining)
        );
      } catch (err) {
        const e = err as HttpError;
        lastError = e;

        // Bad key: stop trying other Gemini models immediately
        if (e?.status === 401 || e?.status === 403) {
          break;
        }
      }
    }
  }

  if (hasOpenRouter) {
    const remaining = deadline - Date.now();
    if (remaining >= 5_000) {
      try {
        return await callOpenRouterJson<T>(
          env,
          systemInstruction,
          prompt,
          schema,
          Math.min(OPENROUTER_TIMEOUT_MS, remaining)
        );
      } catch (err) {
        lastError = err as HttpError;
      }
    }
  }

  throw summarizeFailure(lastError, hasOpenRouter);
}

