import { Env, jsonResponse } from '../_shared/gemini';

export async function onRequestGet(context: { env: Env }) {
  const gemini = Boolean(context.env.GEMINI_API_KEY?.trim());
  const openrouter = Boolean(context.env.OPENROUTER_API_KEY?.trim());
  return jsonResponse({
    ok: true,
    configured: gemini || openrouter,
    providers: {
      gemini,
      openrouter,
    },
    runtime: 'cloudflare-pages',
  });
}

