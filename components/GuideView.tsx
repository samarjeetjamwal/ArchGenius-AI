import React from 'react';
import materialPaletteImg from '../src/assets/images/material_palette_stone_1798443594702.jpg';

const STEPS = [
  {
    num: '01',
    title: 'Push Updated Code & bun.lock to GitHub',
    body: 'Use the GitHub button to push both package.json and the synchronized bun.lock file together (plus wrangler.toml and functions/api/*). This immediately resolves Cloudflare’s frozen lockfile check.',
  },
  {
    num: '02',
    title: 'Configure Cloudflare Pages Build Settings',
    body: 'In Workers & Pages → your project → Settings → Builds & deployments, confirm Framework preset is Vite, Build command is npm run build, and Build output directory is dist.',
  },
  {
    num: '03',
    title: 'Add GEMINI_API_KEY as an Encrypted Secret',
    body: 'Open Settings → Environment variables → Production (and Preview). Add GEMINI_API_KEY, paste your key from Google AI Studio, and choose Encrypt (Secret). It stays strictly on Cloudflare edge servers.',
  },
  {
    num: '04',
    title: 'Redeploy & Verify',
    body: 'Trigger a new deployment from the Deployments tab (or push to main). Once complete, visit /api/health on your pages.dev URL to confirm ok: true and configured: true.',
  },
];

const GuideView: React.FC = () => (
  <div className="space-y-10 max-w-5xl">
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
      <div className="lg:col-span-7 flex flex-col justify-center space-y-3">
        <p className="text-xs font-mono text-[#575B61]">Deployment &amp; Architecture</p>
        <h2 className="font-serif text-4xl font-semibold text-[#14181F]">Ship to GitHub &amp; Cloudflare Pages</h2>
        <p className="text-[15px] leading-relaxed text-[#575B61]">
          ArchGenius ships with synchronized package.json and bun.lock, wrangler.toml, and native Cloudflare Pages Functions under /functions/api/*.
        </p>
      </div>
      <div className="lg:col-span-5 rounded-lg overflow-hidden border border-[#DFD9CC]">
        <img src={materialPaletteImg} alt="Architectural material board with honed travertine, oak veneer, bronze, and fluted glass" referrerPolicy="no-referrer" className="w-full h-56 lg:h-full object-cover" />
      </div>
    </div>

    <div className="bg-white border border-[#DFD9CC] rounded-lg divide-y divide-[#EFECE3]">
      {STEPS.map((s) => (
        <div key={s.num} className="p-6 lg:p-7 grid grid-cols-1 md:grid-cols-12 gap-4">
          <div className="md:col-span-1 font-mono text-sm font-semibold text-[#1E3A8A]">{s.num}.</div>
          <div className="md:col-span-4 font-serif text-xl font-semibold text-[#14181F]">{s.title}</div>
          <div className="md:col-span-7 text-sm leading-relaxed text-[#575B61]">{s.body}</div>
        </div>
      ))}
    </div>
  </div>
);

export default GuideView;
