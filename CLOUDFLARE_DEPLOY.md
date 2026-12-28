# Deploying ArchGenius to Cloudflare Pages

This repo includes:
- Synchronized `package.json` and `bun.lock` (so `bun install --frozen-lockfile` passes on Cloudflare)
- `wrangler.toml` configured for `dist` output
- Native Cloudflare Pages Functions under `/functions/api/*` (`/api/health`, `/api/generate`, `/api/refine`, `/api/critique`)

## Build Settings in Cloudflare Pages
- **Framework preset**: `Vite`
- **Build command**: `npm run build`
- **Build output directory**: `dist`

## Environment Variable Secrets (with `wrangler.toml`)
Because `wrangler.toml` is present in the repo, Cloudflare Pages manages plain variables in `wrangler.toml` and encrypted keys as **Secrets** in the Dashboard. Never paste API keys into `wrangler.toml` or Git.

Under **Pages → Your Project → Settings → Variables and Secrets → Add**, set **Type: Secret**:
- **Required (Primary)**: `GEMINI_API_KEY` — Your Google Gemini API key
  - The backend uses the fast `gemini-3.5-flash-lite` model first and automatically falls back across `gemini-helium` → `gemini-4-hydrogen` with strict per-model timeouts so requests never hang.
- **Optional (Fallback)**: `OPENROUTER_API_KEY` — Your OpenRouter API key
  - Automatically kicks in if `GEMINI_API_KEY` is omitted, hits a free-tier quota limit (`429`), or experiences high demand (`503`).
- **Optional (Model Override)**: `OPENROUTER_MODEL` — Defaults to `openrouter/free` (automatically picks an available free model). Since this is not a secret, you can set it either in the Dashboard or under `[vars]` in `wrangler.toml`.

Alternatively, add secrets via the Wrangler CLI:
```bash
npx wrangler pages secret put GEMINI_API_KEY
npx wrangler pages secret put OPENROUTER_API_KEY
```

After saving secrets, trigger a new deployment (or push to GitHub) so the updated configuration takes effect.

