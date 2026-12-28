import {
  ARCH_GENIUS_SYSTEM_INSTRUCTION,
  planOptionSchema,
  buildRefinePrompt,
} from '../../shared/archPrompts';
import type { PlanOption, UserRequirements } from '../../types';
import { Env, callGeminiInteractions, jsonResponse } from '../_shared/gemini';

export async function onRequestPost(context: { request: Request; env: Env }) {
  try {
    const body = (await context.request.json()) as {
      requirements?: UserRequirements;
      plan?: PlanOption;
      instruction?: string;
    };
    if (!body?.requirements || !body?.plan?.rooms || !body?.instruction || body.instruction.trim().length < 3) {
      return jsonResponse({ error: 'Invalid refinement request.' }, 400);
    }
    const prompt = buildRefinePrompt(body.requirements, body.plan, body.instruction.trim().slice(0, 600));
    const option = await callGeminiInteractions<PlanOption>(
      context.env,
      ARCH_GENIUS_SYSTEM_INSTRUCTION,
      prompt,
      planOptionSchema
    );
    return jsonResponse({ option });
  } catch (err) {
    const e = err as { status?: number; message?: string };
    return jsonResponse({ error: e?.message || 'Refinement failed.' }, e?.status || 500);
  }
}
