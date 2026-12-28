export interface Env {
  GEMINI_API_KEY?: string;
  OPENROUTER_API_KEY?: string;
  OPENROUTER_MODEL?: string;
}

interface ModelSpec {
  model: string;
  thinkingLevel?: 'medium';
}

const GEMINI_MODEL_CHAIN: ModelSpec[] = [
  { model: 'gemini-helium', thinkingLevel: 'medium' },
  { model: 'gemini-3.5-flash-lite' },
  { model: 'gemini-4-hydrogen', thinkingLevel: 'medium' },
];

const DEFAULT_OPENROUTER_MODEL = 'openrouter/free';
const MAX_ATTEMPTS_PER_MODEL = 2;

type HttpError = Error & { status?: number; code?: string };

function createHttpError(message: string, status: number, code?: string): HttpError {
  const err = new Error(message) as HttpError;
  err.status = status;
  if (code) err.code = code;
  return err;
}

function isTransientStatus(status?: number): boolean {
  return status === 429 || status === 500 || status === 502 || status === 503 || status === 504;
}

function delayWithJitter(baseMs: number): Promise<void> {
  const jitter = Math.floor(Math.random() * 300);
  return new Promise((resolve) => setTimeout(resolve, baseMs + jitter));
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

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
    },
  });
}

async function callSingleGeminiModel<T>(
  apiKey: string,
  spec: ModelSpec,
  systemInstruction: string,
  prompt: string,
  schema: Record<string, unknown>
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

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey,
    },
    body: JSON.stringify(payload),
  });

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
  schema: Record<string, unknown>
): Promise<T> {
  const apiKey = env.OPENROUTER_API_KEY?.trim();
  if (!apiKey) {
    throw createHttpError('OPENROUTER_API_KEY is not configured.', 503, 'missing_key');
  }

  const model = env.OPENROUTER_MODEL?.trim() || DEFAULT_OPENROUTER_MODEL;
  const fullSystem = `${systemInstruction}\n\nIMPORTANT: Return ONLY a valid raw JSON object (no markdown fences, no commentary outside JSON) that strictly matches this JSON Schema:\n${JSON.stringify(schema)}`;

  let lastError: HttpError | undefined;

  for (let attempt = 0; attempt < MAX_ATTEMPTS_PER_MODEL; attempt++) {
    try {
      const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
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
          messages: [
            { role: 'system', content: fullSystem },
            { role: 'user', content: prompt },
          ],
        }),
      });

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
    } catch (err) {
      const e = err as HttpError;
      lastError = e;
      if (e?.status === 401 || e?.status === 403) {
        throw e;
      }
      const canRetry = !e?.status || isTransientStatus(e.status) || e.code === 'bad_json' || e.code === 'empty_response';
      if (!canRetry || attempt >= MAX_ATTEMPTS_PER_MODEL - 1) {
        throw e;
      }
      await delayWithJitter(700 * (attempt + 1));
    }
  }

  throw lastError ?? createHttpError('OpenRouter fallback failed.', 502);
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

  let lastError: HttpError | undefined;

  if (hasGemini) {
    const geminiKey = env.GEMINI_API_KEY!.trim();
    outer: for (const spec of GEMINI_MODEL_CHAIN) {
      for (let attempt = 0; attempt < MAX_ATTEMPTS_PER_MODEL; attempt++) {
        try {
          return await callSingleGeminiModel<T>(geminiKey, spec, systemInstruction, prompt, schema);
        } catch (err) {
          const e = err as HttpError;
          lastError = e;

          // Bad key: stop trying other Gemini models immediately
          if (e?.status === 401 || e?.status === 403) {
            break outer;
          }

          // Model unavailable / parameter mismatch: immediately try next model
          if (e?.status === 400 || e?.status === 404) {
            break;
          }

          const shouldRetrySameModel =
            !e?.status ||
            isTransientStatus(e.status) ||
            e.code === 'bad_json' ||
            e.code === 'empty_response';

          if (!shouldRetrySameModel || attempt >= MAX_ATTEMPTS_PER_MODEL - 1) {
            break;
          }

          await delayWithJitter(600 * (attempt + 1));
        }
      }
    }
  }

  if (hasOpenRouter) {
    try {
      return await callOpenRouterJson<T>(env, systemInstruction, prompt, schema);
    } catch (err) {
      lastError = err as HttpError;
    }
  }

  throw summarizeFailure(lastError, hasOpenRouter);
}

