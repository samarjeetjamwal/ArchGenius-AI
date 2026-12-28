import {
  ARCH_GENIUS_SYSTEM_INSTRUCTION,
  critiqueResponseSchema,
  buildCritiquePrompt,
} from '../../shared/archPrompts';
import type { PlanOption, UserRequirements } from '../../types';
import { Env, callGeminiInteractions, jsonResponse } from '../_shared/gemini';

export async function onRequestPost(context: { request: Request; env: Env }) {
  try {
    const body = (await context.request.json()) as {
      requirements?: UserRequirements;
      plan?: PlanOption;
    };
    if (!body?.requirements || !body?.plan?.rooms) {
      return jsonResponse({ error: 'Invalid critique request.' }, 400);
    }
    const prompt = buildCritiquePrompt(body.requirements, body.plan);
    const report = await callGeminiInteractions(
      context.env,
      ARCH_GENIUS_SYSTEM_INSTRUCTION,
      prompt,
      critiqueResponseSchema
    );
    return jsonResponse({ report });
  } catch (err) {
    const e = err as { status?: number; message?: string };
    return jsonResponse({ error: e?.message || 'Critique failed.' }, e?.status || 500);
  }
}
