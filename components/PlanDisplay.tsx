import React, { useMemo, useRef, useState } from 'react';
import type {
  CritiqueReport,
  DraftingTheme,
  FixtureType,
  PlanOption,
  RoomPolygon,
  RoomZone,
  UserRequirements,
} from '../types';
import { computeMetrics, formatArea, formatCurrency, formatLengthShort, normalizePlan } from '../utils/geometry';
import { exportArchitecturalPdf, exportDxf, exportSvg, exportViralSharePoster, formatBriefText } from '../utils/exportService';
import { critiqueFloorPlan, refineFloorPlan } from '../services/geminiService';
import DraftingCanvas from './DraftingCanvas';
import { ArrowLeft, Bookmark, Check, Copy, Download, FileCode2, FileText, Image as ImageIcon, Loader2, Plus, Redo2, Trash2, Undo2, Wand2 } from 'lucide-react';

interface PlanDisplayProps {
  plans: PlanOption[];
  activePlanId: number;
  onSelectPlanId: (id: number) => void;
  requirements: UserRequirements;
  onUpdatePlan: (updated: PlanOption) => void;
  onSaveProject: () => void;
  onReset: () => void;
  onOpenCompare: () => void;
  isExample?: boolean;
  remainingCredits?: number | null;
  onNotify: (msg: string) => void;
}

const ZONE_OPTIONS: RoomZone[] = ['social', 'private', 'service', 'circulation', 'outdoor', 'garage'];
const FIXTURE_OPTIONS: FixtureType[] = ['living', 'dining', 'kitchen', 'master-bed', 'bed', 'bath', 'powder', 'office', 'stair', 'garage', 'courtyard', 'patio', 'laundry', 'foyer', 'walkin', 'pantry', 'prayer', 'media', 'gym', 'none'];
const QUICK_REVISIONS = [
  'Enlarge the primary suite and add a walk-in closet',
  'Add a powder room near the living area',
  'Improve cross-ventilation between kitchen and dining',
  'Make the home office larger with exterior windows',
];

const PlanDisplay: React.FC<PlanDisplayProps> = ({
  plans,
  activePlanId,
  onSelectPlanId,
  requirements,
  onUpdatePlan,
  onSaveProject,
  onReset,
  onOpenCompare,
  isExample = false,
  remainingCredits = null,
  onNotify,
}) => {
  const activePlan = plans.find((p) => p.id === activePlanId) || plans[0];
  const [viewMode, setViewMode] = useState<'2d' | 'iso'>('2d');
  const [theme, setTheme] = useState<DraftingTheme>('vellum');
  const [floor, setFloor] = useState(1);
  const [showDimensions, setShowDimensions] = useState(true);
  const [showFurniture, setShowFurniture] = useState(true);
  const [showSunPath, setShowSunPath] = useState(false);
  const [showVastu, setShowVastu] = useState(requirements.includeVastu);
  const [showAirflow, setShowAirflow] = useState(false);
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);
  const [detailTab, setDetailTab] = useState<'overview' | 'schedule' | 'critique'>('overview');
  const [undoStack, setUndoStack] = useState<Record<number, PlanOption[]>>({});
  const [redoStack, setRedoStack] = useState<Record<number, PlanOption[]>>({});
  const [revisionPrompt, setRevisionPrompt] = useState('');
  const [isRefining, setIsRefining] = useState(false);
  const [refineError, setRefineError] = useState<string | null>(null);
  const [critiques, setCritiques] = useState<Record<number, CritiqueReport>>({});
  const [isCritiquing, setIsCritiquing] = useState(false);
  const [critiqueError, setCritiqueError] = useState<string | null>(null);
  const [isExportingPoster, setIsExportingPoster] = useState(false);
  const [copied, setCopied] = useState(false);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const metrics = useMemo(() => computeMetrics(activePlan.rooms, requirements), [activePlan.rooms, requirements]);
  const selectedRoom = activePlan.rooms.find((r) => r.id === selectedRoomId) || null;
  const currentUndo = undoStack[activePlan.id] || [];
  const currentRedo = redoStack[activePlan.id] || [];
  const activeCritique = critiques[activePlan.id];

  const pushAndUpdate = (nextPlan: PlanOption) => {
    setUndoStack((prev) => ({ ...prev, [activePlan.id]: [...(prev[activePlan.id] || []).slice(-19), activePlan] }));
    setRedoStack((prev) => ({ ...prev, [activePlan.id]: [] }));
    onUpdatePlan(normalizePlan(nextPlan, requirements));
  };

  const handleUndo = () => {
    if (currentUndo.length === 0) return;
    const prevPlan = currentUndo[currentUndo.length - 1];
    setUndoStack((u) => ({ ...u, [activePlan.id]: currentUndo.slice(0, -1) }));
    setRedoStack((r) => ({ ...r, [activePlan.id]: [...(r[activePlan.id] || []), activePlan] }));
    onUpdatePlan(prevPlan);
  };

  const handleRedo = () => {
    if (currentRedo.length === 0) return;
    const nextPlan = currentRedo[currentRedo.length - 1];
    setRedoStack((r) => ({ ...r, [activePlan.id]: currentRedo.slice(0, -1) }));
    setUndoStack((u) => ({ ...u, [activePlan.id]: [...(u[activePlan.id] || []), activePlan] }));
    onUpdatePlan(nextPlan);
  };

  const updateSelectedRoom = <K extends keyof RoomPolygon>(field: K, val: RoomPolygon[K]) => {
    if (!selectedRoom) return;
    pushAndUpdate({ ...activePlan, rooms: activePlan.rooms.map((r) => (r.id === selectedRoom.id ? { ...r, [field]: val } : r)) });
  };

  const handleRefine = async (text: string) => {
    if (!text.trim()) return;
    setRefineError(null);
    setIsRefining(true);
    try {
      const { option } = await refineFloorPlan(requirements, activePlan, text.trim());
      pushAndUpdate({ ...option, id: activePlan.id, code: activePlan.code });
      setRevisionPrompt('');
      onNotify(`Updated ${activePlan.name} with your revision.`);
    } catch (err) {
      setRefineError(err instanceof Error ? err.message : 'Unable to revise plan.');
    } finally {
      setIsRefining(false);
    }
  };

  const handleRunCritique = async () => {
    setCritiqueError(null);
    setIsCritiquing(true);
    setDetailTab('critique');
    try {
      const { report } = await critiqueFloorPlan(requirements, activePlan);
      setCritiques((prev) => ({ ...prev, [activePlan.id]: report }));
    } catch (err) {
      setCritiqueError(err instanceof Error ? err.message : 'Unable to generate peer review.');
    } finally {
      setIsCritiquing(false);
    }
  };

  const floorList = Array.from({ length: requirements.floors }, (_, i) => i + 1);
  const effectiveFloor = Math.min(floor, requirements.floors);

  return (
    <div className="w-full space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[#DFD9CC] pb-5">
        <div className="space-y-1.5">
          <p className="text-xs font-mono text-[#575B61]">
            {isExample ? 'Interactive Example Commission' : 'Active Commission'} · {formatLengthShort(requirements.plotWidth, requirements.units)} × {formatLengthShort(requirements.plotDepth, requirements.units)} · {requirements.facing} Facing · {requirements.bedrooms} BR / {requirements.bathrooms} BA
          </p>
          <h2 className="font-serif text-3xl lg:text-4xl font-semibold text-[#14181F]">{requirements.projectName}</h2>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {typeof remainingCredits === 'number' && (
            <span className="inline-flex items-center px-2.5 py-1.5 rounded bg-[#EFECE3] border border-[#DFD9CC] text-xs font-mono font-medium text-[#14181F] tabular-nums whitespace-nowrap shrink-0">
              Credits left: {remainingCredits}
            </span>
          )}
          <button type="button" onClick={onReset} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-[#DFD9CC] bg-white text-xs font-medium text-[#575B61] hover:text-[#14181F] cursor-pointer whitespace-nowrap shrink-0"><ArrowLeft className="w-3.5 h-3.5" />Edit Brief</button>
          <button type="button" onClick={onOpenCompare} className="px-3.5 py-2 rounded-md border border-[#DFD9CC] bg-white text-xs font-medium text-[#14181F] hover:border-[#1E3A8A] cursor-pointer whitespace-nowrap shrink-0">Compare All 4</button>
          <button type="button" onClick={onSaveProject} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#14181F] text-white text-xs font-medium hover:bg-[#1E3A8A] cursor-pointer whitespace-nowrap shrink-0"><Bookmark className="w-3.5 h-3.5" />Save Project</button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        {plans.map((p) => {
          const active = p.id === activePlan.id;
          return (
            <button key={p.id} type="button" onClick={() => { onSelectPlanId(p.id); setSelectedRoomId(null); }} className={`text-left px-4 py-3 rounded-lg border transition-colors cursor-pointer ${active ? 'bg-[#14181F] text-white border-[#14181F]' : 'bg-white text-[#14181F] border-[#DFD9CC] hover:border-[#14181F]'}`}>
              <div className={`text-[11px] font-mono ${active ? 'text-[#CBD5E1]' : 'text-[#575B61]'}`}>{p.code} · {p.archetype}</div>
              <div className="font-serif text-lg font-semibold leading-tight mt-0.5 truncate">{p.name}</div>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 py-4 px-5 bg-white border border-[#DFD9CC] rounded-lg">
        <div><div className="text-[11px] font-mono text-[#575B61]">Gross Built-Up</div><div className="text-lg font-semibold font-mono tabular-nums mt-0.5">{formatArea(metrics.grossBuiltSqFt, requirements.units)}</div></div>
        <div><div className="text-[11px] font-mono text-[#575B61]">Net Efficiency</div><div className="text-lg font-semibold font-mono tabular-nums mt-0.5">{metrics.efficiencyRatio.toFixed(1)}%</div></div>
        <div><div className="text-[11px] font-mono text-[#575B61]">Plot Coverage</div><div className="text-lg font-semibold font-mono tabular-nums mt-0.5">{metrics.plotCoveragePct.toFixed(1)}%</div></div>
        <div><div className="text-[11px] font-mono text-[#575B61]">Daylight Reach</div><div className="text-lg font-semibold font-mono tabular-nums mt-0.5">{metrics.daylightRoomsCount} / {metrics.totalEnclosedRooms}</div></div>
        <div><div className="text-[11px] font-mono text-[#575B61]">Wet-Wall Groups</div><div className="text-lg font-semibold font-mono tabular-nums mt-0.5">{metrics.wetWallClusters}</div></div>
        <div><div className="text-[11px] font-mono text-[#575B61]">Est. Build Cost</div><div className="text-lg font-semibold font-mono tabular-nums mt-0.5">{formatCurrency(metrics.estimatedCostLow, requirements.currency)}–{formatCurrency(metrics.estimatedCostHigh, requirements.currency)}</div></div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-8 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 bg-white border border-[#DFD9CC] rounded-lg px-3 py-2">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center p-0.5 rounded bg-[#EFECE3]">
                <button type="button" onClick={() => setViewMode('2d')} className={`px-3 py-1.5 text-xs font-medium rounded cursor-pointer whitespace-nowrap shrink-0 ${viewMode === '2d' ? 'bg-white text-[#14181F] shadow-sm' : 'text-[#575B61]'}`}>2D Plan</button>
                <button type="button" onClick={() => setViewMode('iso')} className={`px-3 py-1.5 text-xs font-medium rounded cursor-pointer whitespace-nowrap shrink-0 ${viewMode === 'iso' ? 'bg-white text-[#14181F] shadow-sm' : 'text-[#575B61]'}`}>Isometric 2.5D</button>
              </div>
              {floorList.length > 1 && (
                <div className="inline-flex items-center p-0.5 rounded bg-[#EFECE3]">
                  {floorList.map((f) => (<button key={f} type="button" onClick={() => setFloor(f)} className={`px-2.5 py-1.5 text-xs font-mono font-medium rounded cursor-pointer ${effectiveFloor === f ? 'bg-white text-[#14181F] shadow-sm' : 'text-[#575B61]'}`}>F{f}</button>))}
                </div>
              )}
              <select aria-label="Drafting paper theme" value={theme} onChange={(e) => setTheme(e.target.value as DraftingTheme)} className="px-2.5 py-1.5 text-xs font-medium rounded border border-[#DFD9CC] bg-[#FBF9F4] cursor-pointer">
                <option value="vellum">Vellum Paper</option>
                <option value="blueprint">Cyan Blueprint</option>
                <option value="gallery">Gallery White</option>
                <option value="obsidian">Obsidian Dark</option>
              </select>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {([['Dims', showDimensions, setShowDimensions], ['Furniture', showFurniture, setShowFurniture], ['Sun', showSunPath, setShowSunPath], ['Air', showAirflow, setShowAirflow], ['Vastu', showVastu, setShowVastu]] as const).map(([label, state, setter]) => (
                <button key={label} type="button" onClick={() => setter(!state)} className={`px-2.5 py-1.5 text-[11px] font-medium rounded border cursor-pointer whitespace-nowrap shrink-0 ${state ? 'bg-[#1E3A8A] text-white border-[#1E3A8A]' : 'bg-white text-[#575B61] border-[#DFD9CC]'}`}>{label}</button>
              ))}
              <div className="flex items-center border-l border-[#DFD9CC] pl-1.5 ml-0.5 gap-1">
                <button type="button" onClick={handleUndo} disabled={currentUndo.length === 0} title="Undo" className="p-1.5 rounded hover:bg-[#EFECE3] disabled:opacity-35 cursor-pointer"><Undo2 className="w-3.5 h-3.5" /></button>
                <button type="button" onClick={handleRedo} disabled={currentRedo.length === 0} title="Redo" className="p-1.5 rounded hover:bg-[#EFECE3] disabled:opacity-35 cursor-pointer"><Redo2 className="w-3.5 h-3.5" /></button>
                <button type="button" onClick={() => {
                  const newRoom: RoomPolygon = { id: `custom-${Date.now()}`, name: 'New Room', zone: 'social', floor: effectiveFloor, x: requirements.setbackSide, y: requirements.setbackFront, width: 10, height: 10, fixture: 'none' };
                  pushAndUpdate({ ...activePlan, rooms: [...activePlan.rooms, newRoom] });
                  setSelectedRoomId(newRoom.id);
                }} title="Add room" className="p-1.5 rounded hover:bg-[#EFECE3] cursor-pointer"><Plus className="w-3.5 h-3.5" /></button>
              </div>
            </div>
          </div>

          <div className="aspect-[1040/720] w-full rounded-lg border border-[#DFD9CC] overflow-hidden bg-white">
            <DraftingCanvas plan={activePlan} requirements={requirements} floor={effectiveFloor} viewMode={viewMode} theme={theme} showDimensions={showDimensions} showFurniture={showFurniture} showSunPath={showSunPath} showVastu={showVastu} showAirflow={showAirflow} selectedRoomId={selectedRoomId} onSelectRoom={setSelectedRoomId} svgRef={svgRef} />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-[#DFD9CC] rounded-lg px-4 py-3">
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" disabled={isExportingPoster} onClick={async () => { setIsExportingPoster(true); try { await exportViralSharePoster(svgRef.current, activePlan, requirements, metrics); onNotify('Downloaded 1600×2000 poster PNG.'); } finally { setIsExportingPoster(false); } }} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#1E3A8A] text-white text-xs font-medium hover:bg-[#172E6E] cursor-pointer whitespace-nowrap shrink-0">
                {isExportingPoster ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ImageIcon className="w-3.5 h-3.5" />}Share Poster PNG
              </button>
              <button type="button" onClick={() => exportArchitecturalPdf(activePlan, requirements, metrics)} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-[#DFD9CC] bg-[#FBF9F4] text-xs font-medium hover:border-[#14181F] cursor-pointer whitespace-nowrap shrink-0"><FileText className="w-3.5 h-3.5" />Vector PDF Set</button>
              <button type="button" onClick={() => exportDxf(activePlan, requirements, effectiveFloor)} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-[#DFD9CC] bg-[#FBF9F4] text-xs font-medium hover:border-[#14181F] cursor-pointer whitespace-nowrap shrink-0"><FileCode2 className="w-3.5 h-3.5" />AutoCAD DXF</button>
              <button type="button" onClick={() => exportSvg(svgRef.current, activePlan, requirements)} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-[#DFD9CC] bg-[#FBF9F4] text-xs font-medium hover:border-[#14181F] cursor-pointer whitespace-nowrap shrink-0"><Download className="w-3.5 h-3.5" />SVG</button>
              <button type="button" onClick={async () => { try { await navigator.clipboard.writeText(formatBriefText(activePlan, requirements, metrics)); setCopied(true); onNotify('Copied design brief.'); setTimeout(() => setCopied(false), 1800); } catch { onNotify('Clipboard unavailable.'); } }} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-[#DFD9CC] bg-white text-xs font-medium text-[#575B61] cursor-pointer whitespace-nowrap shrink-0">
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}{copied ? 'Copied' : 'Copy Brief'}
              </button>
            </div>
            {metrics.overlapCount > 0 && <span className="text-xs font-medium text-red-700">{metrics.overlapCount} overlapping room pair(s)</span>}
          </div>

          <div className="bg-white border border-[#DFD9CC] rounded-lg p-4 space-y-3">
            <h3 className="text-sm font-semibold text-[#14181F]">Revise {activePlan.code} in plain language</h3>
            <form onSubmit={(e) => { e.preventDefault(); handleRefine(revisionPrompt); }} className="flex flex-col sm:flex-row gap-2.5">
              <input type="text" value={revisionPrompt} onChange={(e) => setRevisionPrompt(e.target.value)} placeholder="e.g. Make the kitchen wider with a walk-in pantry..." className="flex-1 px-3.5 py-2.5 text-sm border border-[#DFD9CC] rounded-md bg-[#FBF9F4]" />
              <button type="submit" disabled={isRefining || revisionPrompt.trim().length < 3} className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-md bg-[#14181F] hover:bg-[#1E3A8A] disabled:bg-[#9CA3AF] text-white text-sm font-medium cursor-pointer whitespace-nowrap shrink-0">
                {isRefining ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wand2 className="w-4 h-4" />}Apply Revision
              </button>
            </form>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_REVISIONS.map((item) => (<button key={item} type="button" disabled={isRefining} onClick={() => handleRefine(item)} className="px-2.5 py-1 text-[11px] rounded border border-[#EFECE3] bg-[#FBF9F4] text-[#575B61] hover:border-[#1E3A8A] cursor-pointer">{item}</button>))}
            </div>
            {refineError && <p className="text-xs text-red-700">{refineError}</p>}
          </div>
        </div>

        <div className="xl:col-span-4 space-y-5">
          {selectedRoom && (
            <div className="bg-white border border-[#1E3A8A] rounded-lg p-5 space-y-4">
              <div className="flex items-start justify-between">
                <div><p className="text-[11px] font-mono text-[#1E3A8A]">Room Inspector · F{selectedRoom.floor}</p><h3 className="font-serif text-2xl font-semibold text-[#14181F]">{selectedRoom.name}</h3></div>
                <button type="button" onClick={() => setSelectedRoomId(null)} className="text-xs text-[#575B61] cursor-pointer">Close</button>
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <label className="col-span-2 space-y-1"><span className="text-[#575B61]">Room Name</span><input type="text" value={selectedRoom.name} onChange={(e) => updateSelectedRoom('name', e.target.value)} className="w-full px-3 py-2 border border-[#DFD9CC] rounded bg-[#FBF9F4]" /></label>
                <label className="space-y-1"><span className="text-[#575B61]">Width (ft)</span><input type="number" step="0.5" min="3" value={selectedRoom.width} onChange={(e) => updateSelectedRoom('width', Math.max(3, Number(e.target.value)))} className="w-full px-3 py-2 font-mono tabular-nums border border-[#DFD9CC] rounded bg-[#FBF9F4]" /></label>
                <label className="space-y-1"><span className="text-[#575B61]">Depth (ft)</span><input type="number" step="0.5" min="3" value={selectedRoom.height} onChange={(e) => updateSelectedRoom('height', Math.max(3, Number(e.target.value)))} className="w-full px-3 py-2 font-mono tabular-nums border border-[#DFD9CC] rounded bg-[#FBF9F4]" /></label>
                <label className="space-y-1"><span className="text-[#575B61]">Origin X (ft)</span><input type="number" step="0.5" min="0" value={selectedRoom.x} onChange={(e) => updateSelectedRoom('x', Math.max(0, Number(e.target.value)))} className="w-full px-3 py-2 font-mono tabular-nums border border-[#DFD9CC] rounded bg-[#FBF9F4]" /></label>
                <label className="space-y-1"><span className="text-[#575B61]">Origin Y (ft)</span><input type="number" step="0.5" min="0" value={selectedRoom.y} onChange={(e) => updateSelectedRoom('y', Math.max(0, Number(e.target.value)))} className="w-full px-3 py-2 font-mono tabular-nums border border-[#DFD9CC] rounded bg-[#FBF9F4]" /></label>
                <label className="space-y-1"><span className="text-[#575B61]">Zone</span><select value={selectedRoom.zone} onChange={(e) => updateSelectedRoom('zone', e.target.value as RoomZone)} className="w-full px-2.5 py-2 border border-[#DFD9CC] rounded bg-[#FBF9F4]">{ZONE_OPTIONS.map((z) => (<option key={z} value={z}>{z}</option>))}</select></label>
                <label className="space-y-1"><span className="text-[#575B61]">Fixture</span><select value={selectedRoom.fixture || 'none'} onChange={(e) => updateSelectedRoom('fixture', e.target.value as FixtureType)} className="w-full px-2.5 py-2 border border-[#DFD9CC] rounded bg-[#FBF9F4]">{FIXTURE_OPTIONS.map((fx) => (<option key={fx} value={fx}>{fx}</option>))}</select></label>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-[#EFECE3] text-xs">
                <span className="font-mono tabular-nums text-[#575B61]">Area: {formatArea(selectedRoom.width * selectedRoom.height, requirements.units)}</span>
                <button type="button" onClick={() => { pushAndUpdate({ ...activePlan, rooms: activePlan.rooms.filter((r) => r.id !== selectedRoom.id) }); setSelectedRoomId(null); }} className="inline-flex items-center gap-1 text-red-700 hover:underline cursor-pointer"><Trash2 className="w-3.5 h-3.5" />Delete</button>
              </div>
            </div>
          )}

          <div className="bg-white border border-[#DFD9CC] rounded-lg overflow-hidden">
            <div className="grid grid-cols-3 border-b border-[#DFD9CC] bg-[#FBF9F4]">
              {([['overview', 'Concept'], ['schedule', 'Rooms'], ['critique', 'Peer Review']] as const).map(([id, label]) => (
                <button key={id} type="button" onClick={() => setDetailTab(id)} className={`py-2.5 text-xs font-medium cursor-pointer ${detailTab === id ? 'bg-white text-[#14181F] border-b-2 border-[#1E3A8A]' : 'text-[#575B61]'}`}>{label}</button>
              ))}
            </div>
            <div className="p-5 space-y-5 max-h-[680px] overflow-y-auto">
              {detailTab === 'overview' && (
                <>
                  <div>
                    <h3 className="font-serif text-2xl font-semibold text-[#14181F]">{activePlan.name}</h3>
                    <p className="font-serif italic text-[15px] text-[#575B61] mt-1">{activePlan.tagline}</p>
                    <p className="text-sm leading-relaxed text-[#2F3339] mt-3">{activePlan.concept}</p>
                  </div>
                  <div className="border-t border-[#EFECE3] pt-4 space-y-1.5"><h4 className="text-xs font-semibold text-[#14181F]">Principal Architect’s Note</h4><p className="text-sm leading-relaxed text-[#575B61]">{activePlan.architectsNote}</p></div>
                  <dl className="border-t border-[#EFECE3] pt-4 space-y-3 text-xs">
                    <div><dt className="text-[#575B61] font-medium">Structural Grid</dt><dd className="text-[#14181F] mt-0.5">{activePlan.structuralGrid}</dd></div>
                    <div><dt className="text-[#575B61] font-medium">Orientation &amp; Climate</dt><dd className="text-[#14181F] mt-0.5 leading-relaxed">{activePlan.orientationNotes}</dd></div>
                  </dl>
                  <div className="border-t border-[#EFECE3] pt-4 space-y-3 text-xs">
                    <div><h4 className="font-semibold mb-1.5">Strengths</h4><ul className="space-y-1 text-[#3F454D]">{activePlan.pros.map((pro, idx) => (<li key={idx}>+ {pro}</li>))}</ul></div>
                    <div><h4 className="font-semibold mb-1.5">Trade-offs</h4><ul className="space-y-1 text-[#575B61]">{activePlan.cons.map((con, idx) => (<li key={idx}>− {con}</li>))}</ul></div>
                  </div>
                </>
              )}
              {detailTab === 'schedule' && (
                <div className="divide-y divide-[#EFECE3]">
                  {activePlan.rooms.map((r) => (
                    <button key={r.id} type="button" onClick={() => { setFloor(r.floor); setSelectedRoomId(r.id); }} className="w-full py-2.5 px-2 flex items-center justify-between text-left text-xs hover:bg-[#FBF9F4] cursor-pointer">
                      <div><div className="font-medium text-[#14181F]">{r.name}</div><div className="text-[11px] text-[#575B61] font-mono">F{r.floor} · {r.zone}</div></div>
                      <div className="text-right font-mono tabular-nums"><div>{formatArea(r.width * r.height, requirements.units)}</div><div className="text-[11px] text-[#575B61]">{formatLengthShort(r.width, requirements.units)} × {formatLengthShort(r.height, requirements.units)}</div></div>
                    </button>
                  ))}
                </div>
              )}
              {detailTab === 'critique' && (
                <div className="space-y-4">
                  {!activeCritique && !isCritiquing && (
                    <div className="space-y-3 py-4 text-center">
                      <p className="text-sm text-[#575B61]">Run a structural, daylight, acoustic, egress, and plumbing review of <strong>{activePlan.name}</strong>.</p>
                      <button type="button" onClick={handleRunCritique} className="px-5 py-2.5 rounded-md bg-[#14181F] text-white text-xs font-medium hover:bg-[#1E3A8A] cursor-pointer">Run Architect’s Peer Review</button>
                    </div>
                  )}
                  {isCritiquing && <div className="py-10 flex flex-col items-center gap-2 text-sm text-[#575B61]"><Loader2 className="w-5 h-5 animate-spin text-[#1E3A8A]" />Reviewing layout...</div>}
                  {critiqueError && <div className="p-3 rounded border border-red-200 bg-red-50 text-xs text-red-900">{critiqueError}</div>}
                  {activeCritique && !isCritiquing && (
                    <div className="space-y-4 text-xs">
                      <div><h4 className="font-serif text-xl font-semibold text-[#14181F]">{activeCritique.headline}</h4><p className="text-[#575B61] leading-relaxed mt-1.5">{activeCritique.summary}</p></div>
                      <div className="border-t border-[#EFECE3] pt-3 divide-y divide-[#EFECE3]">
                        {activeCritique.codeChecklist.map((c, idx) => (
                          <div key={idx} className="py-2 flex items-start justify-between gap-2">
                            <div><div className="font-medium text-[#14181F]">{c.item}</div><div className="text-[#575B61] mt-0.5">{c.note}</div></div>
                            <span className={`font-mono text-[10px] shrink-0 ${c.status === 'pass' ? 'text-emerald-700' : 'text-amber-700'}`}>{c.status === 'pass' ? 'Pass' : 'Review'}</span>
                          </div>
                        ))}
                      </div>
                      <button type="button" onClick={handleRunCritique} className="w-full py-2 rounded border border-[#DFD9CC] cursor-pointer">Re-run Review</button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PlanDisplay;