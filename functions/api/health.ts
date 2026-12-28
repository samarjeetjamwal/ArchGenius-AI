import { Env, jsonResponse } from '../_shared/gemini';

export async function onRequestGet(context: { env: Env }) {
  return jsonResponse({
    ok: true,
    configured: Boolean(context.env.GEMINI_API_KEY),
    runtime: 'cloudflare-pages',
  });
}
