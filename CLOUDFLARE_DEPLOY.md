# Deploying ArchGenius to Cloudflare Pages

This repo includes:
- Synchronized `package.json` and `bun.lock` (so `bun install --frozen-lockfile` passes on Cloudflare)
- `wrangler.toml` configured for `dist` output
- Native Cloudflare Pages Functions under `/functions/api/*` (`/api/health`, `/api/generate`, `/api/refine`, `/api/critique`)

## Build Settings in Cloudflare Pages
- **Framework preset**: `Vite`
- **Build command**: `npm run build`
- **Build output directory**: `dist`

## Environment Variable Secret
Under **Settings → Environment variables**, add:
- **Name**: `GEMINI_API_KEY`
- **Value**: Your Gemini API key
- **Type**: **Encrypt (Secret)**
