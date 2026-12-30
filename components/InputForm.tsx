import React, { useEffect, useState } from 'react';
import type {
  BudgetTier,
  ClimateZone,
  CompassDirection,
  CurrencyCode,
  UserRequirements,
} from '../types';
import { PLOT_PRESETS, STYLE_OPTIONS } from '../constants';
import { CURRENCY_CONFIG, formatArea, formatLengthShort } from '../utils/geometry';
import { ArrowRight, Compass, ExternalLink, Loader2 } from 'lucide-react';
import heroStudioImg from '../src/assets/images/hero_architect_studio_1798443590808.jpg';
import draftingDeskImg from '../src/assets/images/drafting_vellum_desk_1798443592716.jpg';

const RAZORPAY_PAYMENT_URL = 'https://rzp.io/l/REPLACE_WITH_YOUR_LINK';

interface InputFormProps {
  value: UserRequirements;
  onChange: (next: UserRequirements) => void;
  userEmail: string;
  onUserEmailChange: (email: string) => void;
  accessCode: string;
  onAccessCodeChange: (code: string) => void;
  remainingCredits?: number | null;
  onSubmit: (data: UserRequirements) => void;
  onCancel?: () => void;
  onLoadShowcase: () => void;
  isLoading: boolean;
  errorMessage?: string | null;
  errorStatus?: number | null;
}

const COMPASS_DIRS: CompassDirection[] = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

const InputForm: React.FC<InputFormProps> = ({
  value,
  onChange,
  userEmail,
  onUserEmailChange,
  accessCode,
  onAccessCodeChange,
  remainingCredits = null,
  onSubmit,
  onCancel,
  onLoadShowcase,
  isLoading,
  errorMessage,
  errorStatus = null,
}) => {
  const [elapsedSec, setElapsedSec] = useState(0);

  useEffect(() => {
    if (!isLoading) {
      setElapsedSec(0);
      return;
    }
    const started = Date.now();
    const id = setInterval(() => {
      setElapsedSec(Math.floor((Date.now() - started) / 1000));
    }, 500);
    return () => clearInterval(id);
  }, [isLoading]);
  const update = <K extends keyof UserRequirements>(key: K, val: UserRequirements[K]) => {
    onChange({ ...value, [key]: val });
  };

  const plotArea = value.plotWidth * value.plotDepth;
  const buildW = Math.max(8, value.plotWidth - value.setbackSide * 2);
  const buildD = Math.max(10, value.plotDepth - value.setbackFront - value.setbackRear);
  const buildArea = buildW * buildD;

  const pScale = Math.min(160 / value.plotWidth, 110 / value.plotDepth);
  const pw = value.plotWidth * pScale;
  const ph = value.plotDepth * pScale;
  const ox = (200 - pw) / 2;
  const oy = (140 - ph) / 2;

  const isMetric = value.units === 'metric';
  const dimFactor = isMetric ? 0.3048 : 1;
  const toDisplay = (ft: number) => Number((ft * dimFactor).toFixed(isMetric ? 1 : 0));
  const fromDisplay = (disp: number) =>
    Math.max(1, Math.min(300, Math.round((disp / dimFactor) * 2) / 2));

  return (
    <div className="w-full space-y-12">
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
        <div className="lg:col-span-6 flex flex-col justify-between py-2 space-y-6">
          <div className="space-y-5">
            <p className="text-xs font-mono text-[#575B61] tracking-wide">
              Residential Architecture Studio · 2D CAD &amp; Axonometric Massing
            </p>
            <h1 className="font-serif text-[clamp(2.5rem,4.4vw,4rem)] leading-[1.06] font-semibold text-[#14181F] tracking-tight">
              Draft buildable floor plans with architectural rigor.
            </h1>
            <p className="text-[16px] leading-[1.68] text-[#575B61] max-w-xl">
              Specify your plot, setbacks, orientation, and lifestyle program. ArchGenius generates
              four distinct residential schemes with coordinated room geometry, interactive 2D and
              isometric views, real efficiency metrics, and AutoCAD DXF and vector PDF drawing sets.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-2">
            <a
              href="#commission-brief"
              className="inline-flex items-center gap-2 bg-[#14181F] text-white px-6 py-3 rounded-md text-sm font-medium hover:bg-[#1E3A8A] transition-colors whitespace-nowrap shrink-0"
            >
              Start a Brief
              <ArrowRight className="w-4 h-4" />
            </a>
            <button
              type="button"
              onClick={onLoadShowcase}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-md text-sm font-medium text-[#14181F] border border-[#D6CEBE] bg-white hover:border-[#14181F] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Open Interactive Example
            </button>
          </div>
        </div>

        <div className="lg:col-span-6 relative min-h-[280px] lg:min-h-[380px] rounded-lg overflow-hidden border border-[#DFD9CC] bg-[#EAE4D7]">
          <img
            src={heroStudioImg}
            alt="Sunlit contemporary courtyard residence with concrete and oak detailing"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/35 to-transparent p-6 text-white">
            <p className="font-serif italic text-lg leading-snug">
              Four distinct spatial archetypes per brief — open pavilion, courtyard sanctuary,
              zoned split-wing, and compact economy core.
            </p>
          </div>
        </div>
      </section>

      <div className="border-t border-[#DFD9CC]" />

      <section id="commission-brief" className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h2 className="font-serif text-3xl font-semibold text-[#14181F]">Commission Brief</h2>
            <p className="text-sm text-[#575B61] mt-1">
              Start from a standard residential plot template or enter exact site dimensions.
            </p>
          </div>
          <div className="inline-flex items-center gap-1 p-1 rounded-md bg-[#EFECE3] border border-[#DFD9CC] self-start">
            <button
              type="button"
              onClick={() => update('units', 'imperial')}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                value.units === 'imperial' ? 'bg-white text-[#14181F] shadow-sm' : 'text-[#575B61] hover:text-[#14181F]'
              }`}
            >
              Imperial (ft)
            </button>
            <button
              type="button"
              onClick={() => update('units', 'metric')}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                value.units === 'metric' ? 'bg-white text-[#14181F] shadow-sm' : 'text-[#575B61] hover:text-[#14181F]'
              }`}
            >
              Metric (m)
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {PLOT_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => onChange({ ...value, ...preset.req })}
              className="text-left p-4 rounded-lg border border-[#DFD9CC] bg-white hover:border-[#1E3A8A] transition-colors cursor-pointer"
            >
              <div className="font-medium text-sm text-[#14181F]">{preset.label}</div>
              <div className="text-xs font-mono text-[#575B61] mt-1 tabular-nums">{preset.summary}</div>
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSubmit(value);
          }}
          className="grid grid-cols-1 lg:grid-cols-12 gap-8 bg-white border border-[#DFD9CC] rounded-lg p-6 lg:p-10"
        >
          <div className="lg:col-span-8 space-y-7">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
              <div className="sm:col-span-3 space-y-1.5">
                <label htmlFor="projectName" className="block text-xs font-medium text-[#575B61]">Project Title</label>
                <input id="projectName" type="text" value={value.projectName} onChange={(e) => update('projectName', e.target.value)} className="w-full px-3.5 py-2.5 text-sm border border-[#DFD9CC] rounded-md bg-[#FBF9F4] focus:bg-white focus:border-[#1E3A8A] outline-none" />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="plotWidth" className="block text-xs font-medium text-[#575B61]">Plot Width ({isMetric ? 'm' : 'ft'})</label>
                <input id="plotWidth" type="number" step={isMetric ? '0.5' : '1'} min={isMetric ? 4.5 : 15} max={isMetric ? 90 : 300} value={toDisplay(value.plotWidth)} onChange={(e) => update('plotWidth', fromDisplay(Number(e.target.value) || 40))} className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums border border-[#DFD9CC] rounded-md bg-[#FBF9F4] focus:bg-white focus:border-[#1E3A8A] outline-none" />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="plotDepth" className="block text-xs font-medium text-[#575B61]">Plot Depth ({isMetric ? 'm' : 'ft'})</label>
                <input id="plotDepth" type="number" step={isMetric ? '0.5' : '1'} min={isMetric ? 6 : 20} max={isMetric ? 90 : 300} value={toDisplay(value.plotDepth)} onChange={(e) => update('plotDepth', fromDisplay(Number(e.target.value) || 60))} className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums border border-[#DFD9CC] rounded-md bg-[#FBF9F4] focus:bg-white focus:border-[#1E3A8A] outline-none" />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="floors" className="block text-xs font-medium text-[#575B61]">Levels / Floors</label>
                <select id="floors" value={value.floors} onChange={(e) => update('floors', Number(e.target.value))} className="w-full px-3.5 py-2.5 text-sm border border-[#DFD9CC] rounded-md bg-[#FBF9F4] focus:bg-white focus:border-[#1E3A8A] outline-none">
                  {[1, 2, 3, 4].map((n) => (
                    <option key={n} value={n}>{n} Floor{n > 1 ? 's' : ''}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-5">
              <div className="space-y-1.5">
                <label htmlFor="setbackFront" className="block text-xs font-medium text-[#575B61]">Front Setback ({isMetric ? 'm' : 'ft'})</label>
                <input id="setbackFront" type="number" step="0.5" min="0" max={isMetric ? 15 : 40} value={toDisplay(value.setbackFront)} onChange={(e) => update('setbackFront', Math.max(0, Number(e.target.value) / dimFactor))} className="w-full px-3.5 py-2 text-sm font-mono tabular-nums border border-[#DFD9CC] rounded-md bg-[#FBF9F4]" />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="setbackRear" className="block text-xs font-medium text-[#575B61]">Rear Setback ({isMetric ? 'm' : 'ft'})</label>
                <input id="setbackRear" type="number" step="0.5" min="0" max={isMetric ? 15 : 40} value={toDisplay(value.setbackRear)} onChange={(e) => update('setbackRear', Math.max(0, Number(e.target.value) / dimFactor))} className="w-full px-3.5 py-2 text-sm font-mono tabular-nums border border-[#DFD9CC] rounded-md bg-[#FBF9F4]" />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="setbackSide" className="block text-xs font-medium text-[#575B61]">Side Setback ({isMetric ? 'm' : 'ft'})</label>
                <input id="setbackSide" type="number" step="0.5" min="0" max={isMetric ? 10 : 30} value={toDisplay(value.setbackSide)} onChange={(e) => update('setbackSide', Math.max(0, Number(e.target.value) / dimFactor))} className="w-full px-3.5 py-2 text-sm font-mono tabular-nums border border-[#DFD9CC] rounded-md bg-[#FBF9F4]" />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
              {([['bedrooms', 'Bedrooms', 1, 8], ['bathrooms', 'Bathrooms', 1, 8], ['parking', 'Parking Bays', 0, 4]] as const).map(([key, label, min, max]) => (
                <div key={key} className="space-y-1.5">
                  <span className="block text-xs font-medium text-[#575B61]">{label}</span>
                  <div className="flex items-center justify-between border border-[#DFD9CC] rounded-md bg-[#FBF9F4] px-2 py-1.5">
                    <button type="button" onClick={() => update(key, Math.max(min, value[key] - 1))} className="w-8 h-8 rounded hover:bg-white text-sm font-mono cursor-pointer">−</button>
                    <span className="font-mono text-sm font-semibold tabular-nums">{value[key]}</span>
                    <button type="button" onClick={() => update(key, Math.min(max, value[key] + 1))} className="w-8 h-8 rounded hover:bg-white text-sm font-mono cursor-pointer">+</button>
                  </div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              <div className="sm:col-span-2 space-y-1.5">
                <label htmlFor="style" className="block text-xs font-medium text-[#575B61]">Architectural Style</label>
                <select id="style" value={value.style} onChange={(e) => update('style', e.target.value)} className="w-full px-3.5 py-2.5 text-sm border border-[#DFD9CC] rounded-md bg-[#FBF9F4]">
                  {STYLE_OPTIONS.map((opt) => (<option key={opt} value={opt}>{opt}</option>))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label htmlFor="climateZone" className="block text-xs font-medium text-[#575B61]">Climate Zone</label>
                <select id="climateZone" value={value.climateZone} onChange={(e) => update('climateZone', e.target.value as ClimateZone)} className="w-full px-3.5 py-2.5 text-sm border border-[#DFD9CC] rounded-md bg-[#FBF9F4]">
                  <option value="temperate">Temperate</option>
                  <option value="hot-arid">Hot &amp; Arid</option>
                  <option value="tropical-humid">Tropical Humid</option>
                  <option value="cold-alpine">Cold &amp; Alpine</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <label htmlFor="budgetTier" className="block text-xs font-medium text-[#575B61]">Build Specification</label>
                <select id="budgetTier" value={value.budgetTier} onChange={(e) => update('budgetTier', e.target.value as BudgetTier)} className="w-full px-3.5 py-2.5 text-sm border border-[#DFD9CC] rounded-md bg-[#FBF9F4]">
                  <option value="standard">Standard Build</option>
                  <option value="architectural">Architectural Grade</option>
                  <option value="bespoke">Bespoke Monograph</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-1 border-t border-[#EFECE3]">
              <div className="flex items-center gap-3">
                <label htmlFor="currency" className="text-xs font-medium text-[#575B61]">Estimate Currency</label>
                <select id="currency" value={value.currency} onChange={(e) => update('currency', e.target.value as CurrencyCode)} className="px-3 py-1.5 text-xs font-mono border border-[#DFD9CC] rounded-md bg-[#FBF9F4]">
                  {(Object.keys(CURRENCY_CONFIG) as CurrencyCode[]).map((code) => (
                    <option key={code} value={code}>{CURRENCY_CONFIG[code].label}</option>
                  ))}
                </select>
              </div>
              <label className="inline-flex items-center gap-2.5 cursor-pointer text-sm text-[#14181F]">
                <input type="checkbox" checked={value.includeVastu} onChange={(e) => update('includeVastu', e.target.checked)} className="w-4 h-4 accent-[#1E3A8A]" />
                Apply Vastu &amp; cardinal zoning discipline
              </label>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="requirements" className="block text-xs font-medium text-[#575B61]">Lifestyle &amp; Spatial Notes</label>
              <textarea id="requirements" rows={3} value={value.requirements} onChange={(e) => update('requirements', e.target.value)} className="w-full px-3.5 py-2.5 text-sm border border-[#DFD9CC] rounded-md bg-[#FBF9F4] focus:bg-white focus:border-[#1E3A8A] outline-none resize-y" />
            </div>

            <div className="space-y-4 pt-4 border-t border-[#EFECE3]">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="userEmail" className="block text-xs font-medium text-[#575B61]">
                    Email
                  </label>
                  <input
                    id="userEmail"
                    type="email"
                    autoComplete="email"
                    value={userEmail}
                    onChange={(e) => onUserEmailChange(e.target.value)}
                    placeholder="Enter your email"
                    className="w-full px-3.5 py-2.5 text-sm border border-[#DFD9CC] rounded-md bg-[#FBF9F4] focus:bg-white focus:border-[#1E3A8A] outline-none"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="accessCode" className="block text-xs font-medium text-[#575B61]">
                    Access Code
                  </label>
                  <input
                    id="accessCode"
                    type="text"
                    autoComplete="off"
                    value={accessCode}
                    onChange={(e) => onAccessCodeChange(e.target.value)}
                    placeholder="Enter access code"
                    className="w-full px-3.5 py-2.5 text-sm font-mono border border-[#DFD9CC] rounded-md bg-[#FBF9F4] focus:bg-white focus:border-[#1E3A8A] outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <a
                  href={RAZORPAY_PAYMENT_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-md border border-[#1E3A8A]/30 bg-[#FBF9F4] hover:border-[#1E3A8A] hover:bg-white text-xs font-semibold text-[#1E3A8A] transition-colors whitespace-nowrap shrink-0"
                >
                  Buy Credits (₹199 for 5 Plans)
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
                {typeof remainingCredits === 'number' && (
                  <span className="inline-flex items-center px-2.5 py-1 rounded bg-[#EFECE3] border border-[#DFD9CC] text-xs font-mono font-medium text-[#14181F] tabular-nums">
                    Credits left: {remainingCredits}
                  </span>
                )}
              </div>
            </div>

            {errorMessage && (
              <div
                role="alert"
                className={`p-4 rounded-md border text-sm space-y-3 ${
                  errorStatus === 401 || errorStatus === 403
                    ? 'border-amber-300 bg-amber-50 text-amber-950'
                    : 'border-red-200 bg-red-50 text-red-900'
                }`}
              >
                <p className="font-medium leading-relaxed">{errorMessage}</p>
                {(errorStatus === 401 || errorStatus === 403) && (
                  <a
                    href={RAZORPAY_PAYMENT_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-[#14181F] hover:bg-[#1E3A8A] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                  >
                    Buy Credits (₹199 for 5 Plans)
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <button type="submit" disabled={isLoading} className="inline-flex items-center justify-center gap-2.5 px-7 py-3.5 rounded-md bg-[#1E3A8A] hover:bg-[#172E6E] disabled:bg-[#9CA3AF] text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0">
                {isLoading ? (<><Loader2 className="w-4 h-4 animate-spin" />Drafting 4 Schemes… {elapsedSec}s</>) : (<>Generate 4 Floor Plans<ArrowRight className="w-4 h-4" /></>)}
              </button>
              {isLoading && onCancel && (
                <button type="button" onClick={onCancel} className="px-4 py-3 rounded-md border border-[#D6CEBE] bg-white hover:border-[#14181F] text-xs font-semibold text-[#14181F] transition-colors cursor-pointer whitespace-nowrap shrink-0">
                  Cancel
                </button>
              )}
              <span className="text-xs text-[#575B61]">
                {isLoading
                  ? elapsedSec >= 25
                    ? 'Still drafting — automatically trying backup models if busy…'
                    : 'Generating 2D geometry, metrics & notes (~15–30 seconds)'
                  : 'Takes ~15–30 seconds · Generates 2D geometry, metrics & notes'}
              </span>
            </div>
          </div>

          <div className="lg:col-span-4 flex flex-col justify-between space-y-6 lg:border-l lg:border-[#EFECE3] lg:pl-8">
            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-[#14181F]">Site Envelope Preview</h3>
                <p className="text-xs text-[#575B61] mt-0.5 tabular-nums font-mono">
                  {formatArea(plotArea, value.units)} plot · {formatArea(buildArea, value.units)} buildable
                </p>
              </div>
              <div className="rounded-md border border-[#DFD9CC] bg-[#FBF9F4] p-3">
                <svg viewBox="0 0 200 140" className="w-full h-36">
                  <rect x={ox} y={oy} width={pw} height={ph} fill="#F2EDE2" stroke="#44403C" strokeWidth={1.2} />
                  <rect x={ox + value.setbackSide * pScale} y={oy + value.setbackFront * pScale} width={Math.max(4, buildW * pScale)} height={Math.max(4, buildD * pScale)} fill="#FFFFFF" stroke="#1E3A8A" strokeWidth={1} strokeDasharray="4 3" />
                  <text x={100} y={oy - 6} textAnchor="middle" fontSize={8.5} fontFamily="IBM Plex Mono, monospace" fill="#575B61">
                    {formatLengthShort(value.plotWidth, value.units)} · {value.facing} STREET
                  </text>
                  <text x={100} y={oy + ph / 2 + 3} textAnchor="middle" fontSize={8} fontFamily="IBM Plex Mono, monospace" fill="#1E3A8A">
                    {formatLengthShort(buildW, value.units)} × {formatLengthShort(buildD, value.units)}
                  </text>
                </svg>
              </div>
              <div className="space-y-2.5">
                <div className="flex items-center gap-1.5 text-xs font-medium text-[#575B61]">
                  <Compass className="w-3.5 h-3.5" />
                  Street / Main Entrance Facing
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {COMPASS_DIRS.map((dir) => (
                    <button key={dir} type="button" onClick={() => update('facing', dir)} className={`py-2 text-xs font-mono font-semibold rounded border transition-colors cursor-pointer ${value.facing === dir ? 'bg-[#14181F] text-white border-[#14181F]' : 'bg-[#FBF9F4] text-[#575B61] border-[#DFD9CC] hover:border-[#14181F]'}`}>
                      {dir}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <div className="rounded-md overflow-hidden border border-[#DFD9CC]">
              <img src={draftingDeskImg} alt="Hand-inked residential blueprint on translucent vellum paper with brass scale ruler" referrerPolicy="no-referrer" className="w-full h-36 object-cover" />
              <p className="p-3 bg-[#FBF9F4] text-xs text-[#575B61] leading-relaxed">
                Every generated layout is normalized against your setbacks, auto-fitted with doors and daylight glazing, and ready for AutoCAD DXF export.
              </p>
            </div>
          </div>
        </form>
      </section>
    </div>
  );
};

export default InputForm;
