import { jsPDF } from 'jspdf';
import type { ArchitecturalMetrics, PlanOption, UserRequirements } from '../types';
import { formatArea, formatCurrency, formatLengthShort } from './geometry';

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function safeName(raw: string): string {
  return raw.replace(/[^a-z0-9]+/gi, '_').replace(/^_|_$/g, '') || 'ArchGenius_Plan';
}

export function exportSvg(svgElement: SVGSVGElement | null, plan: PlanOption, req: UserRequirements) {
  if (!svgElement) return;
  const clone = svgElement.cloneNode(true) as SVGSVGElement;
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  const source = new XMLSerializer().serializeToString(clone);
  const blob = new Blob([source], { type: 'image/svg+xml;charset=utf-8' });
  triggerDownload(blob, `${safeName(req.projectName)}_${safeName(plan.code)}.svg`);
}

export function exportDxf(plan: PlanOption, req: UserRequirements, floor: number) {
  const lines: string[] = [];
  const push = (code: number, value: string | number) => {
    lines.push(String(code));
    lines.push(String(value));
  };

  const addLine = (layer: string, x1: number, y1: number, x2: number, y2: number) => {
    push(0, 'LINE');
    push(8, layer);
    push(10, x1.toFixed(3));
    push(20, (req.plotDepth - y1).toFixed(3));
    push(30, '0.0');
    push(11, x2.toFixed(3));
    push(21, (req.plotDepth - y2).toFixed(3));
    push(31, '0.0');
  };

  const addRect = (layer: string, x: number, y: number, w: number, h: number) => {
    addLine(layer, x, y, x + w, y);
    addLine(layer, x + w, y, x + w, y + h);
    addLine(layer, x + w, y + h, x, y + h);
    addLine(layer, x, y + h, x, y);
  };

  const addText = (layer: string, x: number, y: number, text: string, height = 1.0) => {
    push(0, 'TEXT');
    push(8, layer);
    push(10, x.toFixed(3));
    push(20, (req.plotDepth - y).toFixed(3));
    push(30, '0.0');
    push(40, height.toFixed(2));
    push(1, text);
  };

  push(0, 'SECTION');
  push(2, 'ENTITIES');

  addRect('PLOT_BOUNDARY', 0, 0, req.plotWidth, req.plotDepth);
  addRect(
    'SETBACKS',
    req.setbackSide,
    req.setbackFront,
    req.plotWidth - req.setbackSide * 2,
    req.plotDepth - req.setbackFront - req.setbackRear
  );

  const floorRooms = plan.rooms.filter((r) => r.floor === floor);
  for (const r of floorRooms) {
    const layer = r.zone === 'outdoor' ? 'OUTDOOR' : 'WALLS_MAIN';
    addRect(layer, r.x, r.y, r.width, r.height);
    addText('ROOM_LABELS', r.x + r.width * 0.15, r.y + r.height * 0.5, r.name, 0.9);
    addText(
      'ROOM_LABELS',
      r.x + r.width * 0.15,
      r.y + r.height * 0.5 + 1.5,
      `${r.width}x${r.height} ft (${Math.round(r.width * r.height)} sf)`,
      0.65
    );

    for (const w of r.windows || []) {
      if (w.wall === 'N') addLine('WINDOWS', r.x + w.offset, r.y, r.x + w.offset + w.width, r.y);
      if (w.wall === 'S')
        addLine('WINDOWS', r.x + w.offset, r.y + r.height, r.x + w.offset + w.width, r.y + r.height);
      if (w.wall === 'W') addLine('WINDOWS', r.x, r.y + w.offset, r.x, r.y + w.offset + w.width);
      if (w.wall === 'E')
        addLine('WINDOWS', r.x + r.width, r.y + w.offset, r.x + r.width, r.y + w.offset + w.width);
    }

    for (const d of r.doors || []) {
      if (d.wall === 'N') addLine('DOORS', r.x + d.offset, r.y, r.x + d.offset + d.width, r.y);
      if (d.wall === 'S')
        addLine('DOORS', r.x + d.offset, r.y + r.height, r.x + d.offset + d.width, r.y + r.height);
      if (d.wall === 'W') addLine('DOORS', r.x, r.y + d.offset, r.x, r.y + d.offset + d.width);
      if (d.wall === 'E')
        addLine('DOORS', r.x + r.width, r.y + d.offset, r.x + r.width, r.y + d.offset + d.width);
    }
  }

  push(0, 'ENDSEC');
  push(0, 'EOF');

  const blob = new Blob([lines.join('\n')], { type: 'application/dxf' });
  triggerDownload(blob, `${safeName(req.projectName)}_${safeName(plan.code)}_F${floor}.dxf`);
}

export function exportArchitecturalPdf(
  plan: PlanOption,
  req: UserRequirements,
  metrics: ArchitecturalMetrics
) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const m = 14;

  const drawBorder = (sheetCode: string, sheetTitle: string) => {
    doc.setFillColor(251, 249, 244);
    doc.rect(0, 0, W, H, 'F');
    doc.setDrawColor(28, 25, 23);
    doc.setLineWidth(0.5);
    doc.rect(m, m, W - m * 2, H - m * 2);
    doc.setLineWidth(0.2);
    doc.line(m, H - 28, W - m, H - 28);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(28, 25, 23);
    doc.text(`${req.projectName} — ${plan.name}`, m + 4, H - 20);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(90, 86, 80);
    doc.text(
      `${plan.code}  |  ${sheetTitle}  |  ${formatLengthShort(req.plotWidth, req.units)} × ${formatLengthShort(req.plotDepth, req.units)} Plot (${req.facing} Facing)  |  ${req.style}`,
      m + 4,
      H - 16
    );
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(30, 58, 138);
    doc.text(sheetCode, W - m - 4, H - 19, { align: 'right' });
  };

  drawBorder('A-01', 'ARCHITECTURAL CONCEPT & SUMMARY');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(30, 58, 138);
  doc.text('ARCHGENIUS ARCHITECTURAL STUDIO  ·  CONCEPTUAL DRAWING SET', m + 10, m + 16);

  doc.setFont('times', 'bold');
  doc.setFontSize(30);
  doc.setTextColor(20, 24, 31);
  doc.text(plan.name, m + 10, m + 31);

  doc.setFont('times', 'italic');
  doc.setFontSize(13);
  doc.setTextColor(87, 91, 97);
  const tagLines = doc.splitTextToSize(plan.tagline, 165);
  doc.text(tagLines, m + 10, m + 40);

  doc.setDrawColor(215, 208, 194);
  doc.line(m + 10, m + 52, W - m - 10, m + 52);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(20, 24, 31);
  doc.text('DESIGN CONCEPT', m + 10, m + 62);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(60, 64, 70);
  const conceptLines = doc.splitTextToSize(plan.concept, 152);
  doc.text(conceptLines, m + 10, m + 69);

  const yAfterConcept = m + 74 + conceptLines.length * 4.6;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(20, 24, 31);
  doc.text("PRINCIPAL ARCHITECT'S NOTE", m + 10, yAfterConcept);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(60, 64, 70);
  const noteLines = doc.splitTextToSize(plan.architectsNote, 152);
  doc.text(noteLines, m + 10, yAfterConcept + 6);

  const yAfterNote = yAfterConcept + 12 + noteLines.length * 4.4;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(20, 24, 31);
  doc.text('STRUCTURAL SYSTEM', m + 10, yAfterNote);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(60, 64, 70);
  doc.text(plan.structuralGrid, m + 10, yAfterNote + 5);

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(20, 24, 31);
  doc.text('ORIENTATION & CLIMATE STRATEGY', m + 10, yAfterNote + 14);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(60, 64, 70);
  const oriLines = doc.splitTextToSize(plan.orientationNotes, 152);
  doc.text(oriLines, m + 10, yAfterNote + 19);

  const rx = 192;
  doc.setDrawColor(215, 208, 194);
  doc.rect(rx, m + 58, W - m - 10 - rx, 102);
  const kv: [string, string][] = [
    ['Plot Area', formatArea(metrics.plotAreaSqFt, req.units)],
    ['Gross Built-Up', formatArea(metrics.grossBuiltSqFt, req.units)],
    ['Net Livable', formatArea(metrics.netLivableSqFt, req.units)],
    ['Efficiency Ratio', `${metrics.efficiencyRatio.toFixed(1)}%`],
    ['Ground Coverage', `${metrics.plotCoveragePct.toFixed(1)}%`],
    ['Daylight Reach', `${metrics.daylightRoomsCount} / ${metrics.totalEnclosedRooms} rooms`],
    ['Plumbing Risers', `${metrics.wetWallClusters} consolidated group(s)`],
    ['Est. Build Cost', `${formatCurrency(metrics.estimatedCostLow, req.currency)} – ${formatCurrency(metrics.estimatedCostHigh, req.currency)}`],
  ];
  let ky = m + 67;
  kv.forEach(([k, v]) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 100, 105);
    doc.text(k, rx + 6, ky);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(20, 24, 31);
    doc.text(v, W - m - 15, ky, { align: 'right' });
    doc.setDrawColor(235, 230, 220);
    doc.line(rx + 6, ky + 2.6, W - m - 15, ky + 2.6);
    ky += 11.2;
  });

  for (let fl = 1; fl <= req.floors; fl++) {
    const flRooms = plan.rooms.filter((r) => r.floor === fl);
    if (flRooms.length === 0) continue;
    doc.addPage();
    drawBorder(`A-0${fl + 1}`, `DIMENSIONED FLOOR PLAN — LEVEL ${fl}`);

    const drawW = W - m * 2 - 44;
    const drawH = H - m - 44 - (m + 14);
    const sc = Math.min(drawW / req.plotWidth, drawH / req.plotDepth);
    const ox = m + 22 + (drawW - req.plotWidth * sc) / 2;
    const oy = m + 16 + (drawH - req.plotDepth * sc) / 2;

    doc.setDrawColor(100, 100, 100);
    doc.setLineWidth(0.35);
    doc.rect(ox, oy, req.plotWidth * sc, req.plotDepth * sc);

    flRooms.forEach((r) => {
      const rxp = ox + r.x * sc;
      const ryp = oy + r.y * sc;
      const rwp = r.width * sc;
      const rhp = r.height * sc;
      if (r.zone === 'outdoor') {
        doc.setFillColor(232, 242, 232);
        doc.setDrawColor(120, 140, 120);
        doc.setLineWidth(0.25);
      } else if (r.zone === 'service') {
        doc.setFillColor(234, 240, 246);
        doc.setDrawColor(28, 25, 23);
        doc.setLineWidth(0.55);
      } else if (r.zone === 'private') {
        doc.setFillColor(240, 236, 229);
        doc.setDrawColor(28, 25, 23);
        doc.setLineWidth(0.55);
      } else {
        doc.setFillColor(247, 244, 238);
        doc.setDrawColor(28, 25, 23);
        doc.setLineWidth(0.6);
      }
      doc.rect(rxp, ryp, rwp, rhp, 'FD');

      doc.setDrawColor(30, 58, 138);
      doc.setLineWidth(1.1);
      (r.windows || []).forEach((w) => {
        if (w.wall === 'N') doc.line(rxp + w.offset * sc, ryp, rxp + (w.offset + w.width) * sc, ryp);
        if (w.wall === 'S') doc.line(rxp + w.offset * sc, ryp + rhp, rxp + (w.offset + w.width) * sc, ryp + rhp);
        if (w.wall === 'W') doc.line(rxp, ryp + w.offset * sc, rxp, ryp + (w.offset + w.width) * sc);
        if (w.wall === 'E') doc.line(rxp + rwp, ryp + w.offset * sc, rxp + rwp, ryp + (w.offset + w.width) * sc);
      });

      if (rwp > 14 && rhp > 10) {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.2);
        doc.setTextColor(20, 24, 31);
        doc.text(r.name, rxp + rwp / 2, ryp + rhp / 2 - 1, { align: 'center' });
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(6.2);
        doc.setTextColor(95, 95, 95);
        doc.text(
          `${formatLengthShort(r.width, req.units)} × ${formatLengthShort(r.height, req.units)} (${Math.round(r.width * r.height)} sf)`,
          rxp + rwp / 2,
          ryp + rhp / 2 + 2.6,
          { align: 'center' }
        );
      }
    });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(80, 80, 80);
    doc.text(
      `Plot Width: ${formatLengthShort(req.plotWidth, req.units)} (${req.facing} Street Facing)`,
      ox + (req.plotWidth * sc) / 2,
      oy - 3.5,
      { align: 'center' }
    );
  }

  doc.addPage();
  drawBorder(`A-0${req.floors + 2}`, 'ROOM SCHEDULE & ARCHITECTURAL NOTES');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(20, 24, 31);
  doc.text('ROOM AREA SCHEDULE', m + 8, m + 14);

  let ty = m + 22;
  doc.setFontSize(7.5);
  doc.setTextColor(90, 90, 95);
  doc.text('ROOM', m + 8, ty);
  doc.text('FLOOR', m + 76, ty);
  doc.text('ZONE', m + 98, ty);
  doc.text('DIMENSIONS', m + 128, ty);
  doc.text('AREA', m + 172, ty, { align: 'right' });
  doc.setDrawColor(28, 25, 23);
  doc.setLineWidth(0.35);
  doc.line(m + 8, ty + 2, m + 172, ty + 2);
  ty += 6.5;

  plan.rooms.slice(0, 22).forEach((r) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(20, 24, 31);
    doc.text(r.name, m + 8, ty);
    doc.text(`F${r.floor}`, m + 76, ty);
    doc.text(r.zone, m + 98, ty);
    doc.text(`${formatLengthShort(r.width, req.units)} × ${formatLengthShort(r.height, req.units)}`, m + 128, ty);
    doc.text(formatArea(r.width * r.height, req.units), m + 172, ty, { align: 'right' });
    doc.setDrawColor(232, 227, 217);
    doc.line(m + 8, ty + 2, m + 172, ty + 2);
    ty += 6.2;
  });

  const pxCol = 196;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(20, 24, 31);
  doc.text('KEY STRENGTHS', pxCol, m + 14);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(40, 80, 50);
  let pyCol = m + 21;
  plan.pros.forEach((p) => {
    const ls = doc.splitTextToSize(`+  ${p}`, W - m - 8 - pxCol);
    doc.text(ls, pxCol, pyCol);
    pyCol += ls.length * 4.5 + 1.5;
  });

  pyCol += 6;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(20, 24, 31);
  doc.text('TRADE-OFFS TO REVIEW', pxCol, pyCol);
  pyCol += 7;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(120, 50, 40);
  plan.cons.forEach((c) => {
    const ls = doc.splitTextToSize(`−  ${c}`, W - m - 8 - pxCol);
    doc.text(ls, pxCol, pyCol);
    pyCol += ls.length * 4.5 + 1.5;
  });

  doc.save(`${safeName(req.projectName)}_${safeName(plan.code)}_DrawingSet.pdf`);
}

export async function exportViralSharePoster(
  svgElement: SVGSVGElement | null,
  plan: PlanOption,
  req: UserRequirements,
  metrics: ArchitecturalMetrics
) {
  if (!svgElement) return;
  const W = 1600;
  const H = 2000;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.fillStyle = '#F8F6F1';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#1C1917';
  ctx.lineWidth = 3;
  ctx.strokeRect(56, 56, W - 112, H - 112);

  ctx.fillStyle = '#1E3A8A';
  ctx.font = '600 22px "IBM Plex Mono", monospace';
  ctx.fillText(`ARCHGENIUS MONOGRAPH  ·  ${plan.code}  ·  ${req.style.toUpperCase()}`, 108, 132);

  ctx.fillStyle = '#14181F';
  ctx.font = '700 84px "Cormorant Garamond", Georgia, serif';
  ctx.fillText(plan.name, 108, 232);

  ctx.fillStyle = '#575B61';
  ctx.font = '400 28px "Plus Jakarta Sans", sans-serif';
  const sub = `${req.projectName} · ${formatLengthShort(req.plotWidth, req.units)} × ${formatLengthShort(req.plotDepth, req.units)} (${req.facing} Facing) · ${req.bedrooms} BR / ${req.bathrooms} BA · ${req.floors} Floor${req.floors > 1 ? 's' : ''}`;
  ctx.fillText(sub, 108, 286);

  ctx.strokeStyle = '#D6CEBE';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(108, 326);
  ctx.lineTo(W - 108, 326);
  ctx.stroke();

  const clone = svgElement.cloneNode(true) as SVGSVGElement;
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('width', '1384');
  clone.setAttribute('height', '960');
  const svgStr = new XMLSerializer().serializeToString(clone);
  const svgBlob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
  const svgUrl = URL.createObjectURL(svgBlob);

  await new Promise<void>((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      ctx.save();
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(108, 370, 1384, 960);
      ctx.drawImage(img, 108, 370, 1384, 960);
      ctx.strokeStyle = '#D6CEBE';
      ctx.lineWidth = 2;
      ctx.strokeRect(108, 370, 1384, 960);
      ctx.restore();
      URL.revokeObjectURL(svgUrl);
      resolve();
    };
    img.onerror = (e) => {
      URL.revokeObjectURL(svgUrl);
      reject(e);
    };
    img.src = svgUrl;
  });

  const stripY = 1410;
  const cols = [
    ['GROSS BUILT-UP', formatArea(metrics.grossBuiltSqFt, req.units)],
    ['NET EFFICIENCY', `${metrics.efficiencyRatio.toFixed(1)}%`],
    ['PLOT COVERAGE', `${metrics.plotCoveragePct.toFixed(1)}%`],
    ['EST. BUILD COST', `${formatCurrency(metrics.estimatedCostLow, req.currency)}–${formatCurrency(metrics.estimatedCostHigh, req.currency)}`],
  ];
  const colW = (W - 216) / cols.length;
  cols.forEach(([label, val], idx) => {
    const x = 108 + idx * colW;
    ctx.fillStyle = '#686259';
    ctx.font = '600 18px "IBM Plex Mono", monospace';
    ctx.fillText(label, x, stripY);
    ctx.fillStyle = '#14181F';
    ctx.font = '700 34px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(val, x, stripY + 46);
  });

  ctx.strokeStyle = '#D6CEBE';
  ctx.beginPath();
  ctx.moveTo(108, 1510);
  ctx.lineTo(W - 108, 1510);
  ctx.stroke();

  ctx.fillStyle = '#292524';
  ctx.font = 'italic 30px "Cormorant Garamond", Georgia, serif';
  const words = `"${plan.tagline}"`.split(' ');
  let line = '';
  let ly = 1585;
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > W - 240) {
      ctx.fillText(line, 108, ly);
      line = w;
      ly += 42;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, 108, ly);

  ctx.fillStyle = '#575B61';
  ctx.font = '400 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(`Structure: ${plan.structuralGrid}`, 108, 1740);
  ctx.fillText(`Orientation: ${plan.orientationNotes.slice(0, 105)}${plan.orientationNotes.length > 105 ? '…' : ''}`, 108, 1782);

  ctx.fillStyle = '#14181F';
  ctx.font = '600 20px "IBM Plex Mono", monospace';
  ctx.fillText('ARCHGENIUS STUDIO  ·  INTERACTIVE ARCHITECTURAL BLUEPRINT', 108, 1892);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#686259';
  ctx.fillText(new Date().toLocaleDateString('en-US', { month: 'short', year: 'numeric' }).toUpperCase(), W - 108, 1892);

  canvas.toBlob((blob) => {
    if (blob) triggerDownload(blob, `${safeName(req.projectName)}_${safeName(plan.code)}_Poster.png`);
  }, 'image/png');
}

export function formatBriefText(plan: PlanOption, req: UserRequirements, metrics: ArchitecturalMetrics): string {
  return [
    `${req.projectName} — ${plan.name} (${plan.code})`,
    `${plan.tagline}`,
    ``,
    `Site: ${formatLengthShort(req.plotWidth, req.units)} × ${formatLengthShort(req.plotDepth, req.units)} (${req.facing}-facing) · ${req.floors} Floor(s) · ${req.style}`,
    `Built-Up Area: ${formatArea(metrics.grossBuiltSqFt, req.units)} | Efficiency: ${metrics.efficiencyRatio.toFixed(1)}% | Coverage: ${metrics.plotCoveragePct.toFixed(1)}%`,
    `Est. Build Cost: ${formatCurrency(metrics.estimatedCostLow, req.currency)} – ${formatCurrency(metrics.estimatedCostHigh, req.currency)}`,
    ``,
    `Concept: ${plan.concept}`,
    `Principal Architect's Note: ${plan.architectsNote}`,
  ].join('\n');
}
