import type { PlanOption, UserRequirements } from '../types';

export const ARCH_GENIUS_SYSTEM_INSTRUCTION = `You are ArchGenius, the principal partner of a renowned residential architecture practice with over 50 years of built work across temperate, arid, tropical, and alpine climates.

Your mandate is to design spatially truthful, buildable, proportion-conscious residential floor plans represented as coordinated 2D room rectangles in feet on a shared Cartesian grid where:
- Origin (0, 0) is the North-West (top-left) corner of the plot.
- +X runs East (left to right, from 0 to plotWidth).
- +Y runs South (top to bottom, from 0 to plotDepth).
- Every room MUST lie strictly inside the buildable setback envelope:
  x >= setbackSide, y >= setbackFront, x + width <= plotWidth - setbackSide, y + height <= plotDepth - setbackRear.
- NO TWO ROOMS on the same floor may overlap! They must pack tightly together sharing zero-gap partition walls.
- Round every coordinate and dimension to clean 0.5 ft increments.
- Include realistic architectural proportions, stairwell at identical x,y across floors when floors >= 2, consolidated wet-walls, exterior daylight windows on habitable rooms, and interior doors connecting rooms cleanly.
- If Vastu / Feng Shui alignment is requested, favor entrance on facing/NE/E/N, kitchen in SE, master bedroom in SW, prayer/study in NE, bathrooms away from NE, and open/light center (Brahmasthan).
- Generate EXACTLY 4 distinct architectural concepts:
  1. id: 1, code: "A-101", archetype: "open" — Flowing Open-Plan Pavilion
  2. id: 2, code: "A-102", archetype: "zoned" — Zoned Privacy Sanctuary
  3. id: 3, code: "A-103", archetype: "courtyard" — Daylight & Courtyard Residence
  4. id: 4, code: "A-104", archetype: "compact" — High-Efficiency Compact Core
- Write crisp, seasoned, jargon-clear architectural prose in architectsNote, structuralGrid, orientationNotes, concept, uniqueAspects, pros, and cons.`;

const doorSchema = {
  type: 'object',
  properties: {
    wall: { type: 'string', enum: ['N', 'S', 'E', 'W'] },
    offset: { type: 'number' },
    width: { type: 'number' },
    swing: { type: 'string', enum: ['in', 'out'] },
    type: { type: 'string', enum: ['hinged', 'sliding', 'double', 'opening'] },
  },
  required: ['wall', 'offset', 'width'],
};

const windowSchema = {
  type: 'object',
  properties: {
    wall: { type: 'string', enum: ['N', 'S', 'E', 'W'] },
    offset: { type: 'number' },
    width: { type: 'number' },
  },
  required: ['wall', 'offset', 'width'],
};

const roomSchema = {
  type: 'object',
  properties: {
    id: { type: 'string' },
    name: { type: 'string' },
    zone: {
      type: 'string',
      enum: ['social', 'private', 'service', 'circulation', 'outdoor', 'garage'],
    },
    floor: { type: 'integer' },
    x: { type: 'number' },
    y: { type: 'number' },
    width: { type: 'number' },
    height: { type: 'number' },
    ceilingHeightFt: { type: 'number' },
    fixture: {
      type: 'string',
      enum: [
        'living',
        'dining',
        'kitchen',
        'master-bed',
        'bed',
        'bath',
        'powder',
        'office',
        'stair',
        'garage',
        'courtyard',
        'patio',
        'laundry',
        'foyer',
        'walkin',
        'pantry',
        'media',
        'gym',
        'prayer',
        'pool',
        'none',
      ],
    },
    note: { type: 'string' },
    doors: { type: 'array', items: doorSchema },
    windows: { type: 'array', items: windowSchema },
  },
  required: ['id', 'name', 'zone', 'floor', 'x', 'y', 'width', 'height', 'fixture'],
};

export const planOptionSchema = {
  type: 'object',
  properties: {
    id: { type: 'integer' },
    code: { type: 'string' },
    name: { type: 'string' },
    archetype: { type: 'string', enum: ['open', 'zoned', 'courtyard', 'compact'] },
    tagline: { type: 'string' },
    concept: { type: 'string' },
    architectsNote: { type: 'string' },
    structuralGrid: { type: 'string' },
    orientationNotes: { type: 'string' },
    totalAreaUsed: { type: 'string' },
    floorAreaRatioNote: { type: 'string' },
    layoutDescription: { type: 'string' },
    uniqueAspects: { type: 'string' },
    pros: { type: 'array', items: { type: 'string' } },
    cons: { type: 'array', items: { type: 'string' } },
    rooms: { type: 'array', items: roomSchema },
    roomSizes: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          room: { type: 'string' },
          area: { type: 'string' },
        },
        required: ['room', 'area'],
      },
    },
  },
  required: [
    'id',
    'code',
    'name',
    'archetype',
    'tagline',
    'concept',
    'architectsNote',
    'structuralGrid',
    'orientationNotes',
    'totalAreaUsed',
    'floorAreaRatioNote',
    'layoutDescription',
    'uniqueAspects',
    'pros',
    'cons',
    'rooms',
    'roomSizes',
  ],
};

export const generationResponseSchema = {
  type: 'object',
  properties: {
    options: {
      type: 'array',
      items: planOptionSchema,
    },
  },
  required: ['options'],
};

export const critiqueResponseSchema = {
  type: 'object',
  properties: {
    headline: { type: 'string' },
    summary: { type: 'string' },
    strengths: { type: 'array', items: { type: 'string' } },
    spatialRisks: { type: 'array', items: { type: 'string' } },
    codeChecklist: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          item: { type: 'string' },
          status: { type: 'string', enum: ['pass', 'review'] },
          note: { type: 'string' },
        },
        required: ['item', 'status', 'note'],
      },
    },
    upgrades: { type: 'array', items: { type: 'string' } },
  },
  required: ['headline', 'summary', 'strengths', 'spatialRisks', 'codeChecklist', 'upgrades'],
};

export function buildGeneratePrompt(req: UserRequirements): string {
  const buildableW = Math.max(12, req.plotWidth - req.setbackSide * 2);
  const buildableD = Math.max(16, req.plotDepth - req.setbackFront - req.setbackRear);

  return `Design EXACTLY 4 distinct residential floor plan options for the following commission:

Project Name: ${req.projectName || 'Private Residence'}
Plot Dimensions (canonical feet): ${req.plotWidth} ft (East-West width, X) × ${req.plotDepth} ft (North-South depth, Y) = ${Math.round(req.plotWidth * req.plotDepth)} sq ft
Buildable Envelope (strictly keep rooms inside):
- X range: [${req.setbackSide}, ${req.plotWidth - req.setbackSide}] (${buildableW} ft wide)
- Y range: [${req.setbackFront}, ${req.plotDepth - req.setbackRear}] (${buildableD} ft deep)
Front Street / Main Entry Facing: ${req.facing}
Number of Floors: ${req.floors}
Bedrooms Required: ${req.bedrooms}
Bathrooms Required: ${req.bathrooms}
Parking Spaces: ${req.parking}
Architectural Style: ${req.style}
Climate Zone: ${req.climateZone}
Budget Tier: ${req.budgetTier}
Vastu / Cardinal Zoning Alignment: ${req.includeVastu ? 'YES — apply traditional cardinal alignment rigorously' : 'No — prioritize pure passive solar & functional adjacency'}
Special Program & Lifestyle Brief: ${req.requirements.trim() || 'Balanced modern family residence with generous daylight, storage, and seamless indoor-outdoor flow.'}

Verify ZERO overlaps between rooms on the same floor, tight shared partition walls, aligned staircase across floors when floors >= 2, and exterior windows + interior doors.`;
}

export function buildRefinePrompt(
  req: UserRequirements,
  plan: PlanOption,
  instruction: string
): string {
  return `You are refining an existing architectural floor plan (${plan.code}: ${plan.name}).
Modify the plan to satisfy the client's revision request while strictly preserving zero overlaps, staying inside the buildable envelope, maintaining realistic room proportions, and keeping unaffected rooms stable.

Plot: ${req.plotWidth} ft × ${req.plotDepth} ft | Buildable X: [${req.setbackSide}, ${req.plotWidth - req.setbackSide}] | Buildable Y: [${req.setbackFront}, ${req.plotDepth - req.setbackRear}] | Floors: ${req.floors} | Style: ${req.style} | Facing: ${req.facing} | Vastu: ${req.includeVastu ? 'Yes' : 'No'}

Client Revision Request:
"${instruction}"

Current Plan JSON:
${JSON.stringify(plan)}

Return the complete updated PlanOption JSON with the same id (${plan.id}), updated architectsNote explaining what changed, updated roomSizes, and mathematically non-overlapping rooms.`;
}

export function buildCritiquePrompt(req: UserRequirements, plan: PlanOption): string {
  return `Conduct a candid, thorough 50-year principal architect peer review of the following residential floor plan. Focus on real physical performance: circulation bottlenecks, acoustic isolation, plumbing stack economy, passive solar gain / shading for ${req.climateZone}, cross-ventilation, fire egress, accessibility/aging-in-place, structural span practicality, and Vastu/cardinal considerations (${req.includeVastu ? 'enabled' : 'optional'}).

Site Brief: ${req.plotWidth} × ${req.plotDepth} ft plot, ${req.facing}-facing, ${req.floors} floor(s), ${req.bedrooms} BR / ${req.bathrooms} BA, ${req.style}, ${req.climateZone} climate, ${req.budgetTier} budget.

Plan: ${plan.name} (${plan.archetype})
Concept: ${plan.concept}
Structural Grid: ${plan.structuralGrid}
Rooms:
${plan.rooms.map((r) => `- F${r.floor} ${r.name} (${r.zone}): ${r.width}×${r.height} ft at (${r.x}, ${r.y})`).join('\n')}

Be specific, honest, and constructive. Cite actual room names and dimensions in your observations.`;
}
