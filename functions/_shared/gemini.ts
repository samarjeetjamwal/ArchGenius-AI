export interface Env {
  GEMINI_API_KEY?: string;
}

const MODEL = 'gemini-helium';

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

export async function callGeminiInteractions<T>(
  env: Env,
  systemInstruction: string,
  prompt: string,
  schema: Record<string, unknown>
): Promise<T> {
  if (!env.GEMINI_API_KEY) {
    const err = new Error(
      'GEMINI_API_KEY is not configured in Cloudflare. Add it under Pages > Settings > Environment variables (Secret).'
    ) as Error & { status?: number };
    err.status = 503;
    throw err;
  }

  const endpoint = 'https://generativelanguage.googleapis.com/v1beta/interactions';
  const payload = {
    model: MODEL,
    system_instruction: systemInstruction,
    input: prompt,
    store: false,
    generation_config: { thinking_level: 'medium' },
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema,
    },
  };

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': env.GEMINI_API_KEY,
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    const err = new Error(
      res.status === 401 || res.status === 403
        ? 'API key rejected. Check your GEMINI_API_KEY secret in Cloudflare.'
        : res.status === 429
          ? 'API usage limit reached temporarily. Please try again in a moment.'
          : `Upstream API error (${res.status}): ${text.slice(0, 200)}`
    ) as Error & { status?: number };
    err.status = res.status;
    throw err;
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
    throw new Error('Empty response returned by Gemini API.');
  }

  const cleaned = raw.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();
  return JSON.parse(cleaned) as T;
}
