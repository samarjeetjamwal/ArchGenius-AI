import {
  ARCH_GENIUS_SYSTEM_INSTRUCTION,
  generationResponseSchema,
  buildGeneratePrompt,
} from '../../shared/archPrompts';
import type { UserRequirements } from '../../types';
import {
  CORS_HEADERS,
  Env,
  callGeminiInteractions,
  jsonResponse,
  safeEqual,
} from '../_shared/gemini';

const ADMIN_EMAIL = 'samarjeetjamwal@gmail.com';

interface GenerateRequestBody extends UserRequirements {
  email?: string;
  accessCode?: string;
}

export async function onRequestOptions() {
  return new Response(null, {
    status: 204,
    headers: {
      ...CORS_HEADERS,
      'Access-Control-Max-Age': '86400',
    },
  });
}

export async function onRequestPost(context: { request: Request; env: Env }) {
  let body: GenerateRequestBody;
  try {
    body = (await context.request.json()) as GenerateRequestBody;
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body.' }, 400);
  }

  if (!body || typeof body !== 'object') {
    return jsonResponse({ error: 'Invalid request payload.' }, 400);
  }

  // Gatekeeper: read email & accessCode before calling Gemini API
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const accessCode = typeof body.accessCode === 'string' ? body.accessCode.trim() : '';
  const adminMasterCode = context.env.ADMIN_MASTER_CODE?.trim() || '';
  const isAdmin =
    email === ADMIN_EMAIL &&
    adminMasterCode.length > 0 &&
    safeEqual(accessCode, adminMasterCode);

  let remainingCredits: number | undefined;
  let normalizedCode = '';
  let creditsBefore = 0;

  if (!isAdmin) {
    if (!accessCode) {
      return jsonResponse(
        { error: 'Please enter a valid access code to generate floor plans.' },
        401
      );
    }

    if (!context.env.CREDITS_KV) {
      return jsonResponse(
        {
          error:
            'Credit database (CREDITS_KV) is not configured yet. Bind CREDITS_KV in Cloudflare Pages settings.',
        },
        503
      );
    }

    normalizedCode = accessCode.toUpperCase();
    const rawCredits = await context.env.CREDITS_KV.get(normalizedCode);
    const parsed = rawCredits !== null ? Number.parseInt(rawCredits, 10) : 0;
    creditsBefore = Number.isFinite(parsed) ? parsed : 0;

    if (creditsBefore <= 0) {
      return jsonResponse(
        { error: 'Invalid access code or 0 credits remaining. Please purchase a credit pack.' },
        403
      );
    }
  }

  // Validate project specifications before deducting a credit so invalid input does not waste credits
  if (typeof body.plotWidth !== 'number' || typeof body.plotDepth !== 'number') {
    return jsonResponse({ error: 'Invalid project specifications.' }, 400);
  }
  if (body.plotWidth < 14 || body.plotWidth > 300 || body.plotDepth < 18 || body.plotDepth > 300) {
    return jsonResponse({ error: 'Plot dimensions must be between 14×18 ft and 300×300 ft.' }, 400);
  }

  // Deduct 1 credit immediately before calling Gemini so double-clicks cannot drain tokens
  if (!isAdmin && context.env.CREDITS_KV) {
    remainingCredits = creditsBefore - 1;
    await context.env.CREDITS_KV.put(normalizedCode, String(remainingCredits));
  }

  try {
    const prompt = buildGeneratePrompt(body);
    const data = await callGeminiInteractions<Record<string, unknown>>(
      context.env,
      ARCH_GENIUS_SYSTEM_INSTRUCTION,
      prompt,
      generationResponseSchema
    );

    if (isAdmin) {
      return jsonResponse({ ...data, isAdmin: true });
    }
    return jsonResponse({ ...data, remainingCredits });
  } catch (err) {
    const e = err as { status?: number; message?: string };
    return jsonResponse({ error: e?.message || 'Generation failed.' }, e?.status || 500);
  }
}

