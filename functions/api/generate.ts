import {
  ARCH_GENIUS_SYSTEM_INSTRUCTION,
  generationResponseSchema,
  buildGeneratePrompt,
} from '../../shared/archPrompts';
import type { UserRequirements } from '../../types';
import { Env, callGeminiInteractions, jsonResponse } from '../_shared/gemini';

export async function onRequestPost(context: { request: Request; env: Env }) {
  try {
    const body = (await context.request.json()) as UserRequirements;
    if (!body || typeof body.plotWidth !== 'number' || typeof body.plotDepth !== 'number') {
      return jsonResponse({ error: 'Invalid project specifications.' }, 400);
    }
    if (body.plotWidth < 14 || body.plotWidth > 300 || body.plotDepth < 18 || body.plotDepth > 300) {
      return jsonResponse({ error: 'Plot dimensions must be between 14×18 ft and 300×300 ft.' }, 400);
    }
    const prompt = buildGeneratePrompt(body);
    const data = await callGeminiInteractions(
      context.env,
      ARCH_GENIUS_SYSTEM_INSTRUCTION,
      prompt,
      generationResponseSchema
    );
    return jsonResponse(data);
  } catch (err) {
    const e = err as { status?: number; message?: string };
    return jsonResponse({ error: e?.message || 'Generation failed.' }, e?.status || 500);
  }
}
