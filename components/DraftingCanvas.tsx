import React, { useMemo, useRef, useState } from 'react';
import type {
  DraftingTheme,
  PlanOption,
  RoomPolygon,
  RoomZone,
  UserRequirements,
} from '../types';
import { formatLengthShort, roomsOverlap } from '../utils/geometry';
import { COMPASS_ANGLES } from '../constants';

interface DraftingCanvasProps {
  plan: PlanOption;
  requirements: UserRequirements;
  floor: number;
  viewMode: '2d' | 'iso';
  theme: DraftingTheme;
  showDimensions: boolean;
  showFurniture: boolean;
  showSunPath: boolean;
  showVastu: boolean;
  showAirflow: boolean;
  selectedRoomId: string | null;
  onSelectRoom?: (id: string | null) => void;
  compact?: boolean;
  svgRef?: React.RefObject<SVGSVGElement | null>;
}

interface ThemePalette {
  bg: string;
  sheet: string;
  grid: string;
  plotBorder: string;
  setback: string;
  wallExt: string;
  wallInt: string;
  windowFill: string;
  windowStroke: string;
  doorStroke: string;
  text: string;
  textMuted: string;
  dimLine: string;
  accent: string;
  furniture: string;
  furnitureFill: string;
  zones: Record<RoomZone, string>;
  isoSideLeft: string;
  isoSideRight: string;
  isoCap: string;
}

export const THEME_PALETTES: Record<DraftingTheme, ThemePalette> = {
  vellum: {
    bg: '#F2EDE2',
    sheet: '#FBF9F4',
    grid: 'rgba(28, 25, 23, 0.055)',
    plotBorder: '#44403C',
    setback: '#A8A29E',
    wallExt: '#1C1917',
    wallInt: '#3F3B37',
    windowFill: '#DBEAFE',
    windowStroke: '#1E3A8A',
    doorStroke: '#57534E',
    text: '#1C1917',
    textMuted: '#686259',
    dimLine: '#78716C',
    accent: '#1E3A8A',
    furniture: '#78716C',
    furnitureFill: 'rgba(255,255,255,0.55)',
    zones: {
      social: '#F3EFE4',
      private: '#EDE9E1',
      service: '#E8ECF0',
      circulation: '#F5F2EB',
      outdoor: '#E6EFE6',
      garage: '#E7E5E0',
    },
    isoSideLeft: '#D6CFC2',
    isoSideRight: '#B8B0A0',
    isoCap: '#1C1917',
  },
  blueprint: {
    bg: '#091E36',
    sheet: '#0D2B4E',
    grid: 'rgba(255, 255, 255, 0.075)',
    plotBorder: '#93C5FD',
    setback: 'rgba(147, 197, 253, 0.45)',
    wallExt: '#FFFFFF',
    wallInt: '#E0F2FE',
    windowFill: '#38BDF8',
    windowStroke: '#FFFFFF',
    doorStroke: 'rgba(224, 242, 254, 0.85)',
    text: '#FFFFFF',
    textMuted: '#BAE6FD',
    dimLine: '#7DD3FC',
    accent: '#FDE68A',
    furniture: 'rgba(224, 242, 254, 0.6)',
    furnitureFill: 'rgba(15, 52, 96, 0.4)',
    zones: {
      social: 'rgba(255,255,255,0.06)',
      private: 'rgba(186,230,253,0.08)',
      service: 'rgba(125,211,252,0.1)',
      circulation: 'rgba(255,255,255,0.03)',
      outdoor: 'rgba(134,239,172,0.09)',
      garage: 'rgba(255,255,255,0.04)',
    },
    isoSideLeft: '#1E4E80',
    isoSideRight: '#12365C',
    isoCap: '#E0F2FE',
  },
  gallery: {
    bg: '#F3F4F6',
    sheet: '#FFFFFF',
    grid: 'rgba(15, 23, 42, 0.045)',
    plotBorder: '#111827',
    setback: '#9CA3AF',
    wallExt: '#0F172A',
    wallInt: '#334155',
    windowFill: '#E0F2FE',
    windowStroke: '#0284C7',
    doorStroke: '#64748B',
    text: '#0F172A',
    textMuted: '#64748B',
    dimLine: '#64748B',
    accent: '#1E3A8A',
    furniture: '#64748B',
    furnitureFill: 'rgba(248, 250, 252, 0.8)',
    zones: {
      social: '#F8FAFC',
      private: '#F1F5F9',
      service: '#EFF6FF',
      circulation: '#FFFFFF',
      outdoor: '#ECFDF5',
      garage: '#F3F4F6',
    },
    isoSideLeft: '#E2E8F0',
    isoSideRight: '#CBD5E1',
    isoCap: '#0F172A',
  },
  obsidian: {
    bg: '#0E1116',
    sheet: '#151921',
    grid: 'rgba(226, 232, 240, 0.055)',
    plotBorder: '#94A3B8',
    setback: 'rgba(148, 163, 184, 0.4)',
    wallExt: '#F1F5F9',
    wallInt: '#CBD5E1',
    windowFill: '#3B82F6',
    windowStroke: '#93C5FD',
    doorStroke: '#94A3B8',
    text: '#F8FAFC',
    textMuted: '#94A3B8',
    dimLine: '#64748B',
    accent: '#60A5FA',
    furniture: '#64748B',
    furnitureFill: 'rgba(30, 41, 59, 0.5)',
    zones: {
      social: 'rgba(248,250,252,0.04)',
      private: 'rgba(148,163,184,0.06)',
      service: 'rgba(59,130,246,0.09)',
      circulation: 'rgba(255,255,255,0.02)',
      outdoor: 'rgba(52,211,153,0.08)',
      garage: 'rgba(255,255,255,0.03)',
    },
    isoSideLeft: '#334155',
    isoSideRight: '#1E293B',
    isoCap: '#E2E8F0',
  },
};

function renderFixture(
  room: RoomPolygon,
  px: (x: number) => number,
  py: (y: number) => number,
  scale: number,
  p: ThemePalette
) {
  const rx = px(room.x);
  const ry = py(room.y);
  const rw = room.width * scale;
  const rh = room.height * scale;
  const s = p.furniture;
  const f = p.furnitureFill;
  const sw = Math.max(0.7, scale * 0.06);

  if (rw < 30 || rh < 30) return null;

  switch (room.fixture) {
    case 'living': {
      const sofaW = Math.min(rw * 0.55, 8.5 * scale);
      const sofaH = Math.min(rh * 0.24, 3 * scale);
      const sx = rx + (rw - sofaW) / 2;
      const sy = ry + rh * 0.16;
      const sideH = Math.min(rh * 0.36, 4.8 * scale);
      const tblW = sofaW * 0.52;
      const tblH = Math.min(rh * 0.16, 2.2 * scale);
      return (
        <g stroke={s} strokeWidth={sw} fill={f}>
          <rect
            x={sx - 0.6 * scale}
            y={sy + sofaH * 0.4}
            width={sofaW + 1.2 * scale}
            height={sideH + 1.2 * scale}
            rx={2}
            fill="none"
            strokeDasharray={`${2 * sw * 2} ${2 * sw * 1.5}`}
            opacity={0.55}
          />
          <rect x={sx} y={sy} width={sofaW} height={sofaH} rx={2} />
          <line x1={sx} y1={sy + sofaH * 0.35} x2={sx + sofaW} y2={sy + sofaH * 0.35} />
          <rect x={sx} y={sy + sofaH} width={sofaH * 0.9} height={sideH - sofaH * 0.3} rx={2} />
          <rect x={sx + sofaW * 0.28} y={sy + sofaH + 0.9 * scale} width={tblW} height={tblH} rx={2} />
        </g>
      );
    }
    case 'dining': {
      const tw = Math.min(rw * 0.52, 7.2 * scale);
      const th = Math.min(rh * 0.32, 3.6 * scale);
      const tx = rx + (rw - tw) / 2;
      const ty = ry + (rh - th) / 2;
      const ch = Math.max(4, Math.min(1.3 * scale, tw * 0.18));
      return (
        <g stroke={s} strokeWidth={sw} fill={f}>
          <rect x={tx} y={ty} width={tw} height={th} rx={2} />
          {[0.22, 0.5, 0.78].map((t, i) => (
            <React.Fragment key={i}>
              <rect x={tx + tw * t - ch / 2} y={ty - ch * 0.95} width={ch} height={ch * 0.7} rx={1} />
              <rect x={tx + tw * t - ch / 2} y={ty + th + ch * 0.25} width={ch} height={ch * 0.7} rx={1} />
            </React.Fragment>
          ))}
        </g>
      );
    }
    case 'kitchen': {
      const depth = Math.min(2.1 * scale, rh * 0.26, rw * 0.26);
      const showIsland = rw >= 9.5 * scale && rh >= 9.5 * scale;
      return (
        <g stroke={s} strokeWidth={sw} fill={f}>
          <path d={`M ${rx + sw} ${ry + rh - depth} L ${rx + sw} ${ry + sw} L ${rx + rw - sw} ${ry + sw} L ${rx + rw - sw} ${ry + depth} L ${rx + depth} ${ry + depth} L ${rx + depth} ${ry + rh - depth} Z`} />
          {[0, 1].map((r) =>
            [0, 1].map((c) => (
              <circle
                key={`${r}-${c}`}
                cx={rx + rw * 0.62 + c * depth * 0.35}
                cy={ry + depth * (0.34 + r * 0.32)}
                r={depth * 0.11}
                fill="none"
              />
            ))
          )}
          <rect x={rx + depth * 0.22} y={ry + rh * 0.44} width={depth * 0.56} height={depth * 0.95} rx={1.5} />
          <line x1={rx + depth * 0.22} y1={ry + rh * 0.44 + depth * 0.475} x2={rx + depth * 0.78} y2={ry + rh * 0.44 + depth * 0.475} />
          {showIsland && (
            <rect x={rx + rw * 0.38} y={ry + rh * 0.52} width={rw * 0.42} height={Math.min(2.6 * scale, rh * 0.24)} rx={2} />
          )}
        </g>
      );
    }
    case 'master-bed':
    case 'bed': {
      const isMaster = room.fixture === 'master-bed';
      const bw = Math.min(rw * (isMaster ? 0.54 : 0.48), (isMaster ? 6.4 : 4.8) * scale);
      const bh = Math.min(rh * 0.58, 6.8 * scale);
      const bx = rx + (rw - bw) / 2;
      const by = ry + rh * 0.1;
      const pw = bw * 0.36;
      const ph = bh * 0.16;
      return (
        <g stroke={s} strokeWidth={sw} fill={f}>
          <rect x={bx} y={by} width={bw} height={bh} rx={2} />
          <rect x={bx + bw * 0.08} y={by + bh * 0.06} width={pw} height={ph} rx={2} />
          <rect x={bx + bw - bw * 0.08 - pw} y={by + bh * 0.06} width={pw} height={ph} rx={2} />
          <line x1={bx} y1={by + bh * 0.32} x2={bx + bw} y2={by + bh * 0.32} />
          <line x1={bx} y1={by + bh * 0.38} x2={bx + bw} y2={by + bh * 0.38} strokeDasharray="3 2" />
          <rect x={bx - bw * 0.22} y={by + 1} width={bw * 0.17} height={bw * 0.17} rx={1} />
          <rect x={bx + bw + bw * 0.05} y={by + 1} width={bw * 0.17} height={bw * 0.17} rx={1} />
        </g>
      );
    }
    case 'bath':
    case 'powder': {
      const isPowder = room.fixture === 'powder';
      const wcW = Math.min(1.6 * scale, rw * 0.26);
      const wcH = Math.min(2.3 * scale, rh * 0.35);
      return (
        <g stroke={s} strokeWidth={sw} fill={f}>
          <rect x={rx + 2} y={ry + 2} width={Math.min(rw * 0.45, 3.2 * scale)} height={Math.min(1.7 * scale, rh * 0.26)} />
          <circle cx={rx + 2 + Math.min(rw * 0.45, 3.2 * scale) / 2} cy={ry + 2 + Math.min(1.7 * scale, rh * 0.26) / 2} r={Math.min(0.45 * scale, rh * 0.08)} fill="none" />
          <ellipse cx={rx + rw - wcW * 0.72} cy={ry + wcH * 0.72 + 2} rx={wcW * 0.38} ry={wcH * 0.42} />
          {!isPowder && rw >= 4.5 * scale && rh >= 5.5 * scale && (
            <g>
              <rect x={rx + 2} y={ry + rh - Math.min(rh * 0.42, 3.2 * scale) - 2} width={Math.min(rw * 0.56, 3.4 * scale)} height={Math.min(rh * 0.42, 3.2 * scale)} fill="none" />
              <line x1={rx + 2} y1={ry + rh - Math.min(rh * 0.42, 3.2 * scale) - 2} x2={rx + 2 + Math.min(rw * 0.56, 3.4 * scale)} y2={ry + rh - 2} opacity={0.6} />
              <line x1={rx + 2 + Math.min(rw * 0.56, 3.4 * scale)} y1={ry + rh - Math.min(rh * 0.42, 3.2 * scale) - 2} x2={rx + 2} y2={ry + rh - 2} opacity={0.6} />
            </g>
          )}
        </g>
      );
    }
    case 'office': {
      const dw = Math.min(rw * 0.58, 5.2 * scale);
      const dh = Math.min(rh * 0.24, 2.3 * scale);
      return (
        <g stroke={s} strokeWidth={sw} fill={f}>
          <rect x={rx + (rw - dw) / 2} y={ry + rh * 0.14} width={dw} height={dh} rx={1.5} />
          <circle cx={rx + rw / 2} cy={ry + rh * 0.14 + dh + 1.05 * scale} r={0.85 * scale} fill="none" />
        </g>
      );
    }
    case 'stair': {
      const horizontal = rw >= rh;
      return (
        <g stroke={s} strokeWidth={sw} fill="none">
          {Array.from({ length: 9 }).map((_, i) => {
            const t = (i + 1) / 10;
            return horizontal ? (
              <line key={i} x1={rx + rw * t} y1={ry + 2} x2={rx + rw * t} y2={ry + rh - 2} />
            ) : (
              <line key={i} x1={rx + 2} y1={ry + rh * t} x2={rx + rw - 2} y2={ry + rh * t} />
            );
          })}
          {horizontal ? (
            <line x1={rx + rw * 0.12} y1={ry + rh / 2} x2={rx + rw * 0.88} y2={ry + rh / 2} strokeWidth={sw * 1.4} />
          ) : (
            <line x1={rx + rw / 2} y1={ry + rh * 0.88} x2={rx + rw / 2} y2={ry + rh * 0.12} strokeWidth={sw * 1.4} />
          )}
        </g>
      );
    }
    case 'garage': {
      const cw = Math.min(rw * 0.54, 6.2 * scale);
      const ch = Math.min(rh * 0.72, 13.5 * scale);
      const cars = rw >= 17 * scale ? 2 : 1;
      return (
        <g stroke={s} strokeWidth={sw} fill={f}>
          {Array.from({ length: cars }).map((_, idx) => {
            const w = cars === 1 ? cw : cw * 0.82;
            const cx = cars === 1 ? rx + (rw - cw) / 2 : rx + (rw / 2) * idx + (rw / 2 - w) / 2;
            const cy = ry + (rh - ch) / 2;
            return (
              <g key={idx}>
                <rect x={cx} y={cy} width={w} height={ch} rx={w * 0.18} />
                <rect x={cx + w * 0.13} y={cy + ch * 0.22} width={w * 0.74} height={ch * 0.17} rx={2} fill="none" />
                <rect x={cx + w * 0.13} y={cy + ch * 0.64} width={w * 0.74} height={ch * 0.14} rx={2} fill="none" />
              </g>
            );
          })}
        </g>
      );
    }
    case 'courtyard':
    case 'patio': {
      const rTree = Math.min(rw, rh) * 0.24;
      return (
        <g stroke={s} strokeWidth={sw} fill="none" opacity={0.75}>
          {[0.25, 0.5, 0.75].map((t, i) => (
            <rect key={i} x={rx + rw * t - 0.8 * scale} y={ry + rh * 0.74} width={1.6 * scale} height={1.1 * scale} rx={1} fill={f} />
          ))}
          <circle cx={rx + rw * 0.32} cy={ry + rh * 0.36} r={rTree} strokeDasharray="3 2" />
          <circle cx={rx + rw * 0.32} cy={ry + rh * 0.36} r={rTree * 0.22} fill={s} />
        </g>
      );
    }
    default:
      return null;
  }
}

export const DraftingCanvas: React.FC<DraftingCanvasProps> = ({
  plan,
  requirements,
  floor,
  viewMode,
  theme,
  showDimensions,
  showFurniture,
  showSunPath,
  showVastu,
  showAirflow,
  selectedRoomId,
  onSelectRoom,
  compact = false,
  svgRef,
}) => {
  const palette = THEME_PALETTES[theme];
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const dragRef = useRef<{ startX: number; startY: number; ox: number; oy: number } | null>(null);

  const floorRooms = useMemo(
    () => plan.rooms.filter((r) => r.floor === floor),
    [plan.rooms, floor]
  );

  const overlappingIds = useMemo(() => {
    const ids = new Set<string>();
    for (let i = 0; i < floorRooms.length; i++) {
      for (let j = i + 1; j < floorRooms.length; j++) {
        if (roomsOverlap(floorRooms[i], floorRooms[j])) {
          ids.add(floorRooms[i].id);
          ids.add(floorRooms[j].id);
        }
      }
    }
    return ids;
  }, [floorRooms]);

  const vbW = compact ? 520 : 1040;
  const vbH = compact ? 420 : 720;
  const margin = compact ? 36 : 92;

  const plotW = requirements.plotWidth;
  const plotD = requirements.plotDepth;
  const scale = Math.min((vbW - margin * 2) / plotW, (vbH - margin * 2 - (compact ? 0 : 44)) / plotD);
  const originX = (vbW - plotW * scale) / 2;
  const originY = (vbH - plotD * scale - (compact ? 0 : 40)) / 2;

  const px = (x: number) => originX + x * scale;
  const py = (y: number) => originY + y * scale;

  const extWallPx = Math.max(2.6, scale * 0.45);
  const intWallPx = Math.max(1.2, scale * 0.22);

  const iso = (x: number, y: number, z = 0) => [
    (x - y) * 0.866,
    (x + y) * 0.5 - z,
  ] as const;

  const isoMetrics = useMemo(() => {
    const pts = [
      iso(0, 0, 0),
      iso(plotW, 0, 0),
      iso(plotW, plotD, 0),
      iso(0, plotD, 0),
      iso(0, 0, 10),
      iso(plotW, 0, 10),
    ];
    const minX = Math.min(...pts.map((pt) => pt[0]));
    const maxX = Math.max(...pts.map((pt) => pt[0]));
    const minY = Math.min(...pts.map((pt) => pt[1]));
    const maxY = Math.max(...pts.map((pt) => pt[1]));
    const s = Math.min((vbW - margin * 1.4) / (maxX - minX), (vbH - margin * 1.4) / (maxY - minY));
    return {
      s,
      ox: vbW / 2 - ((minX + maxX) / 2) * s,
      oy: vbH / 2 - ((minY + maxY) / 2) * s - (compact ? 0 : 14),
    };
  }, [plotW, plotD, vbW, vbH, margin, compact]);

  const toIso = (x: number, y: number, z = 0) => {
    const [rx, ry] = iso(x, y, z);
    return `${(isoMetrics.ox + rx * isoMetrics.s).toFixed(1)},${(isoMetrics.oy + ry * isoMetrics.s).toFixed(1)}`;
  };

  const sortedIsoRooms = useMemo(
    () => [...floorRooms].sort((a, b) => a.x + a.y - (b.x + b.y)),
    [floorRooms]
  );

  const northAngle = COMPASS_ANGLES[requirements.facing];

  return (
    <div
      className="relative w-full h-full select-none overflow-hidden rounded-lg"
      style={{ backgroundColor: palette.bg }}
    >
      <svg
        ref={svgRef}
        viewBox={`0 0 ${vbW} ${vbH}`}
        className={`w-full h-full block ${!compact && zoom > 1 ? 'cursor-grab active:cursor-grabbing' : ''}`}
        onPointerDown={(e) => {
          if (compact || zoom <= 1) return;
          if ((e.target as Element).closest('[data-room-hit]')) return;
          dragRef.current = { startX: e.clientX, startY: e.clientY, ox: pan.x, oy: pan.y };
        }}
        onPointerMove={(e) => {
          if (!dragRef.current) return;
          setPan({
            x: dragRef.current.ox + (e.clientX - dragRef.current.startX),
            y: dragRef.current.oy + (e.clientY - dragRef.current.startY),
          });
        }}
        onPointerUp={() => { dragRef.current = null; }}
        onPointerLeave={() => { dragRef.current = null; }}
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <pattern
            id={`grid-${theme}-${compact ? 'c' : 'f'}`}
            width={compact ? 20 : scale * 4}
            height={compact ? 20 : scale * 4}
            patternUnits="userSpaceOnUse"
          >
            <path d={`M ${compact ? 20 : scale * 4} 0 L 0 0 0 ${compact ? 20 : scale * 4}`} fill="none" stroke={palette.grid} strokeWidth="0.8" />
          </pattern>
          <marker id={`arrow-${theme}`} viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
            <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill={palette.accent} />
          </marker>
        </defs>

        <rect width={vbW} height={vbH} fill={palette.sheet} />
        <rect width={vbW} height={vbH} fill={`url(#grid-${theme}-${compact ? 'c' : 'f'})`} />

        <g transform={`translate(${pan.x}, ${pan.y}) translate(${vbW / 2}, ${vbH / 2}) scale(${zoom}) translate(${-vbW / 2}, ${-vbH / 2})`}>
          {viewMode === '2d' ? (
            <g>
              <rect x={px(0)} y={py(0)} width={plotW * scale} height={plotD * scale} fill={palette.sheet} stroke={palette.plotBorder} strokeWidth={1.6} />

              {!compact && (
                <rect
                  x={px(requirements.setbackSide)}
                  y={py(requirements.setbackFront)}
                  width={Math.max(4, plotW - requirements.setbackSide * 2) * scale}
                  height={Math.max(4, plotD - requirements.setbackFront - requirements.setbackRear) * scale}
                  fill="none"
                  stroke={palette.setback}
                  strokeWidth={1}
                  strokeDasharray="6 5"
                />
              )}

              {showVastu && !compact && (
                <g opacity={0.78}>
                  {[1, 2].map((i) => (
                    <React.Fragment key={i}>
                      <line x1={px((plotW / 3) * i)} y1={py(0)} x2={px((plotW / 3) * i)} y2={py(plotD)} stroke={palette.accent} strokeWidth={0.9} strokeDasharray="4 4" />
                      <line x1={px(0)} y1={py((plotD / 3) * i)} x2={px(plotW)} y2={py((plotD / 3) * i)} stroke={palette.accent} strokeWidth={0.9} strokeDasharray="4 4" />
                    </React.Fragment>
                  ))}
                  {[
                    ['NW · Air', 0, 0],
                    ['N · Entry', 1, 0],
                    ['NE · Light', 2, 0],
                    ['W · Rest', 0, 1],
                    ['Brahmasthan', 1, 1],
                    ['E · Solar', 2, 1],
                    ['SW · Master', 0, 2],
                    ['S · Buffer', 1, 2],
                    ['SE · Fire', 2, 2],
                  ].map(([label, cx, cy]) => (
                    <text key={label as string} x={px(((cx as number) + 0.5) * (plotW / 3))} y={py((cy as number) * (plotD / 3)) + 14} textAnchor="middle" fill={palette.accent} fontSize={9.5} fontFamily="IBM Plex Mono, monospace" fontWeight={600}>
                      {label}
                    </text>
                  ))}
                </g>
              )}

              {floorRooms.map((room) => {
                const isSelected = room.id === selectedRoomId;
                const isOverlap = overlappingIds.has(room.id);
                return (
                  <g key={room.id} data-room-hit="true" className={onSelectRoom ? 'cursor-pointer' : ''} onClick={() => onSelectRoom?.(room.id === selectedRoomId ? null : room.id)}>
                    <rect x={px(room.x)} y={py(room.y)} width={room.width * scale} height={room.height * scale} fill={palette.zones[room.zone]} stroke={isOverlap ? '#DC2626' : isSelected ? palette.accent : 'none'} strokeWidth={isSelected || isOverlap ? 2.5 : 0} />
                    {showFurniture && renderFixture(room, px, py, scale, palette)}
                  </g>
                );
              })}

              {floorRooms.map((room) => {
                const isOutdoor = room.zone === 'outdoor';
                return (
                  <rect
                    key={`wall-${room.id}`}
                    x={px(room.x)}
                    y={py(room.y)}
                    width={room.width * scale}
                    height={room.height * scale}
                    fill="none"
                    stroke={isOutdoor ? palette.setback : palette.wallExt}
                    strokeWidth={isOutdoor ? 1.1 : room.zone === 'garage' ? intWallPx * 1.4 : extWallPx * 0.72}
                    strokeDasharray={isOutdoor ? '5 4' : undefined}
                    pointerEvents="none"
                  />
                );
              })}

              {floorRooms.map((room) => (
                <g key={`openings-${room.id}`} pointerEvents="none">
                  {(room.windows || []).map((win, idx) => {
                    const isHoriz = win.wall === 'N' || win.wall === 'S';
                    const wx = win.wall === 'E' ? px(room.x + room.width) : win.wall === 'W' ? px(room.x) : px(room.x + win.offset);
                    const wy = win.wall === 'S' ? py(room.y + room.height) : win.wall === 'N' ? py(room.y) : py(room.y + win.offset);
                    const len = win.width * scale;
                    const t = Math.max(3.6, extWallPx * 1.15);
                    return (
                      <g key={idx}>
                        <rect x={isHoriz ? wx : wx - t / 2} y={isHoriz ? wy - t / 2 : wy} width={isHoriz ? len : t} height={isHoriz ? t : len} fill={palette.windowFill} stroke={palette.windowStroke} strokeWidth={1} />
                        {isHoriz ? (
                          <line x1={wx} y1={wy} x2={wx + len} y2={wy} stroke={palette.windowStroke} strokeWidth={0.8} />
                        ) : (
                          <line x1={wx} y1={wy} x2={wx} y2={wy + len} stroke={palette.windowStroke} strokeWidth={0.8} />
                        )}
                      </g>
                    );
                  })}

                  {(room.doors || []).map((door, idx) => {
                    const len = door.width * scale;
                    const isHoriz = door.wall === 'N' || door.wall === 'S';
                    const dx = door.wall === 'E' ? px(room.x + room.width) : door.wall === 'W' ? px(room.x) : px(room.x + door.offset);
                    const dy = door.wall === 'S' ? py(room.y + room.height) : door.wall === 'N' ? py(room.y) : py(room.y + door.offset);
                    const gap = Math.max(4, extWallPx * 1.25);
                    return (
                      <g key={idx}>
                        <rect x={isHoriz ? dx : dx - gap / 2} y={isHoriz ? dy - gap / 2 : dy} width={isHoriz ? len : gap} height={isHoriz ? gap : len} fill={palette.zones[room.zone]} />
                        {!compact && (door.type === 'hinged' || !door.type) && len <= 45 && (
                          <g stroke={palette.doorStroke} strokeWidth={0.9} fill="none">
                            {door.wall === 'N' && (<><line x1={dx} y1={dy} x2={dx} y2={dy + len} strokeWidth={1.3} /><path d={`M ${dx + len} ${dy} A ${len} ${len} 0 0 1 ${dx} ${dy + len}`} strokeDasharray="2 2" /></>)}
                            {door.wall === 'S' && (<><line x1={dx} y1={dy} x2={dx} y2={dy - len} strokeWidth={1.3} /><path d={`M ${dx + len} ${dy} A ${len} ${len} 0 0 0 ${dx} ${dy - len}`} strokeDasharray="2 2" /></>)}
                            {door.wall === 'W' && (<><line x1={dx} y1={dy} x2={dx + len} y2={dy} strokeWidth={1.3} /><path d={`M ${dx} ${dy + len} A ${len} ${len} 0 0 0 ${dx + len} ${dy}`} strokeDasharray="2 2" /></>)}
                            {door.wall === 'E' && (<><line x1={dx} y1={dy} x2={dx - len} y2={dy} strokeWidth={1.3} /><path d={`M ${dx} ${dy + len} A ${len} ${len} 0 0 1 ${dx - len} ${dy}`} strokeDasharray="2 2" /></>)}
                          </g>
                        )}
                      </g>
                    );
                  })}
                </g>
              ))}

              {!compact &&
                floorRooms.map((room) => {
                  const cx = px(room.x + room.width / 2);
                  const cy = py(room.y + room.height / 2);
                  const rw = room.width * scale;
                  const rh = room.height * scale;
                  if (rw < 42 || rh < 28) return null;
                  const fontSize = Math.max(8.5, Math.min(11.5, rw / 12));
                  return (
                    <g key={`lbl-${room.id}`} pointerEvents="none" textAnchor="middle">
                      <rect x={cx - Math.min(rw * 0.45, 58)} y={cy - 13} width={Math.min(rw * 0.9, 116)} height={showDimensions ? 28 : 17} rx={3} fill={palette.sheet} fillOpacity={theme === 'blueprint' ? 0.55 : 0.78} />
                      <text x={cx} y={cy - 1} fill={palette.text} fontSize={fontSize} fontWeight={600} fontFamily="Plus Jakarta Sans, sans-serif">
                        {room.name.length > 18 ? `${room.name.slice(0, 16)}…` : room.name}
                      </text>
                      {showDimensions && (
                        <text x={cx} y={cy + 11.5} fill={palette.textMuted} fontSize={8.5} fontFamily="IBM Plex Mono, monospace">
                          {formatLengthShort(room.width, requirements.units)} × {formatLengthShort(room.height, requirements.units)} · {Math.round(room.width * room.height)} sf
                        </text>
                      )}
                    </g>
                  );
                })}

              {showDimensions && !compact && (
                <g stroke={palette.dimLine} strokeWidth={0.9} fill={palette.textMuted} fontFamily="IBM Plex Mono, monospace" fontSize={10}>
                  <line x1={px(0)} y1={py(0) - 24} x2={px(plotW)} y2={py(0) - 24} />
                  <line x1={px(0)} y1={py(0) - 30} x2={px(0)} y2={py(0) - 6} />
                  <line x1={px(plotW)} y1={py(0) - 30} x2={px(plotW)} y2={py(0) - 6} />
                  <text x={px(plotW / 2)} y={py(0) - 31} textAnchor="middle" stroke="none">
                    {formatLengthShort(plotW, requirements.units)} · STREET / {requirements.facing} FACE
                  </text>
                  <line x1={px(0) - 24} y1={py(0)} x2={px(0) - 24} y2={py(plotD)} />
                  <line x1={px(0) - 30} y1={py(0)} x2={px(0) - 6} y2={py(0)} />
                  <line x1={px(0) - 30} y1={py(plotD)} x2={px(0) - 6} y2={py(plotD)} />
                  <text x={px(0) - 32} y={py(plotD / 2)} textAnchor="middle" stroke="none" transform={`rotate(-90 ${px(0) - 32} ${py(plotD / 2)})`}>
                    {formatLengthShort(plotD, requirements.units)}
                  </text>
                </g>
              )}

              {showSunPath && !compact && (
                <g opacity={0.85} pointerEvents="none">
                  <path d={`M ${px(plotW * 1.12)} ${py(plotD * 0.25)} Q ${px(plotW * 1.24)} ${py(plotD * 0.55)} ${px(plotW * 0.5)} ${py(plotD * 1.07)} Q ${px(-plotW * 0.14)} ${py(plotD * 0.85)} ${px(-plotW * 0.12)} ${py(plotD * 0.35)}`} fill="none" stroke="#D97706" strokeWidth={1.6} strokeDasharray="6 4" />
                  {[
                    [plotW * 1.12, plotD * 0.25, '07:30 E'],
                    [plotW * 0.5, plotD * 1.07, '12:30 S'],
                    [-plotW * 0.12, plotD * 0.35, '18:00 W'],
                  ].map(([sx, sy, lbl]) => (
                    <g key={lbl as string}>
                      <circle cx={px(sx as number)} cy={py(sy as number)} r={5.5} fill="#F59E0B" stroke="#FFFFFF" strokeWidth={1.2} />
                      <text x={px(sx as number)} y={py(sy as number) - 10} textAnchor="middle" fontSize={8.5} fontFamily="IBM Plex Mono, monospace" fill="#B45309" fontWeight={600}>
                        {lbl}
                      </text>
                    </g>
                  ))}
                </g>
              )}

              {showAirflow && !compact && (
                <g pointerEvents="none" opacity={0.8}>
                  {[0.25, 0.52, 0.78].map((t, i) => (
                    <path key={i} d={`M ${px(-3.5)} ${py(plotD * t)} Q ${px(plotW * 0.35)} ${py(plotD * (t - 0.04))} ${px(plotW * 0.68)} ${py(plotD * (t + 0.03))} T ${px(plotW + 3.5)} ${py(plotD * t)}`} fill="none" stroke={palette.accent} strokeWidth={1.5} strokeDasharray="5 4" markerEnd={`url(#arrow-${theme})`} />
                  ))}
                </g>
              )}
            </g>
          ) : (
            <g>
              <polygon points={`${toIso(0, 0, -0.3)} ${toIso(plotW, 0, -0.3)} ${toIso(plotW, plotD, -0.3)} ${toIso(0, plotD, -0.3)}`} fill={palette.zones.outdoor} stroke={palette.plotBorder} strokeWidth={1.4} />
              <polygon points={`${toIso(0, plotD, -0.3)} ${toIso(plotW, plotD, -0.3)} ${toIso(plotW, plotD, -1.6)} ${toIso(0, plotD, -1.6)}`} fill={palette.isoSideRight} stroke={palette.plotBorder} strokeWidth={0.8} />
              <polygon points={`${toIso(plotW, 0, -0.3)} ${toIso(plotW, plotD, -0.3)} ${toIso(plotW, plotD, -1.6)} ${toIso(plotW, 0, -1.6)}`} fill={palette.isoSideLeft} stroke={palette.plotBorder} strokeWidth={0.8} />
              {sortedIsoRooms.map((room) => {
                const isSelected = room.id === selectedRoomId;
                const h = room.zone === 'outdoor' ? 0.3 : room.zone === 'garage' ? 8.5 : 10;
                const { x: x1, y: y1 } = room;
                const x2 = x1 + room.width;
                const y2 = y1 + room.height;
                return (
                  <g key={`iso-${room.id}`} data-room-hit="true" className={onSelectRoom ? 'cursor-pointer' : ''} onClick={() => onSelectRoom?.(room.id === selectedRoomId ? null : room.id)}>
                    <polygon points={`${toIso(x1, y1, 0)} ${toIso(x2, y1, 0)} ${toIso(x2, y2, 0)} ${toIso(x1, y2, 0)}`} fill={isSelected ? `${palette.accent}22` : palette.zones[room.zone]} stroke={palette.wallInt} strokeWidth={0.6} />
                    {room.zone !== 'outdoor' && (
                      <>
                        <polygon points={`${toIso(x1, y2, 0)} ${toIso(x2, y2, 0)} ${toIso(x2, y2, h)} ${toIso(x1, y2, h)}`} fill={palette.isoSideLeft} fillOpacity={0.82} stroke={palette.wallExt} strokeWidth={0.7} />
                        <polygon points={`${toIso(x2, y1, 0)} ${toIso(x2, y2, 0)} ${toIso(x2, y2, h)} ${toIso(x2, y1, h)}`} fill={palette.isoSideRight} fillOpacity={0.86} stroke={palette.wallExt} strokeWidth={0.7} />
                        <polygon points={`${toIso(x1, y1, h)} ${toIso(x2, y1, h)} ${toIso(x2, y2, h)} ${toIso(x1, y2, h)}`} fill="none" stroke={isSelected ? palette.accent : palette.isoCap} strokeWidth={isSelected ? 2.4 : 1.5} />
                      </>
                    )}
                    {!compact && room.width * room.height >= 55 && (
                      <text x={toIso(x1 + room.width / 2, y1 + room.height / 2, h + 1.2).split(',')[0]} y={toIso(x1 + room.width / 2, y1 + room.height / 2, h + 1.2).split(',')[1]} textAnchor="middle" fontSize={9} fontWeight={600} fill={palette.text} fontFamily="Plus Jakarta Sans, sans-serif" pointerEvents="none">
                        {room.name.length > 14 ? `${room.name.slice(0, 12)}…` : room.name}
                      </text>
                    )}
                  </g>
                );
              })}
            </g>
          )}
        </g>

        {!compact && (
          <g transform={`translate(${vbW - 62}, 48)`}>
            <circle r={22} fill={palette.sheet} stroke={palette.plotBorder} strokeWidth={1} opacity={0.92} />
            <g transform={`rotate(${northAngle})`}>
              <polygon points="0,-16 5,4 0,0 -5,4" fill={palette.wallExt} />
              <polygon points="0,16 5,4 0,0 -5,4" fill="none" stroke={palette.wallExt} strokeWidth={0.9} />
            </g>
            <text y={34} textAnchor="middle" fontSize={9} fontFamily="IBM Plex Mono, monospace" fill={palette.textMuted} fontWeight={600}>
              N · {requirements.facing}
            </text>
          </g>
        )}

        {!compact && (
          <g transform={`translate(28, ${vbH - 42})`}>
            <line x1={0} y1={-6} x2={vbW - 56} y2={-6} stroke={palette.plotBorder} strokeWidth={1} opacity={0.35} />
            <text x={0} y={11} fontFamily="Cormorant Garamond, Georgia, serif" fontSize={16} fontWeight={700} fill={palette.text}>
              {requirements.projectName || 'Private Residence'} — {plan.name}
            </text>
            <text x={0} y={26} fontFamily="IBM Plex Mono, monospace" fontSize={9.5} fill={palette.textMuted}>
              {plan.code} · FLOOR {floor} OF {requirements.floors} · {viewMode === '2d' ? 'ORTHOGONAL PLAN' : 'AXONOMETRIC MASSING'} · {formatLengthShort(plotW, requirements.units)} × {formatLengthShort(plotD, requirements.units)} PLOT
            </text>
            <text x={vbW - 56} y={18} textAnchor="end" fontFamily="IBM Plex Mono, monospace" fontSize={9.5} fill={palette.textMuted}>
              ARCHGENIUS STUDIO · NTS
            </text>
          </g>
        )}
      </svg>

      {!compact && (
        <div
          className="no-print absolute bottom-14 right-4 flex items-center gap-1 rounded-md border px-1 py-1 text-xs font-mono shadow-sm"
          style={{
            backgroundColor: palette.sheet,
            borderColor: theme === 'blueprint' || theme === 'obsidian' ? 'rgba(255,255,255,0.18)' : 'rgba(20,24,31,0.14)',
            color: palette.text,
          }}
        >
          <button type="button" onClick={() => setZoom((z) => Math.max(0.75, +(z - 0.15).toFixed(2)))} className="h-7 w-7 rounded hover:opacity-75 cursor-pointer" title="Zoom out">−</button>
          <span className="w-11 text-center tabular-nums text-[11px]">{Math.round(zoom * 100)}%</span>
          <button type="button" onClick={() => setZoom((z) => Math.min(2.4, +(z + 0.15).toFixed(2)))} className="h-7 w-7 rounded hover:opacity-75 cursor-pointer" title="Zoom in">+</button>
          {(zoom !== 1 || pan.x !== 0 || pan.y !== 0) && (
            <button type="button" onClick={() => { setZoom(1); setPan({ x: 0, y: 0 }); }} className="px-2 h-7 rounded border-l hover:opacity-75 text-[11px] cursor-pointer" style={{ borderColor: theme === 'blueprint' || theme === 'obsidian' ? 'rgba(255,255,255,0.18)' : 'rgba(20,24,31,0.14)' }}>
              Reset
            </button>
          )}
        </div>
      )}
    </div>
  );
};

export default DraftingCanvas;
