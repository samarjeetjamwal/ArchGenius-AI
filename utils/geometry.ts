import type {
  ArchitecturalMetrics,
  BudgetTier,
  CurrencyCode,
  DoorSpec,
  PlanOption,
  RoomPolygon,
  UnitSystem,
  UserRequirements,
  WallSide,
  WindowSpec,
} from '../types';

const FT_TO_M = 0.3048;
const SQFT_TO_SQM = 0.092903;

export const CURRENCY_CONFIG: Record<
  CurrencyCode,
  { symbol: string; label: string; costPerSqFt: Record<BudgetTier, [number, number]> }
> = {
  USD: {
    symbol: '$',
    label: 'USD ($)',
    costPerSqFt: { standard: [155, 210], architectural: [245, 340], bespoke: [390, 560] },
  },
  INR: {
    symbol: '₹',
    label: 'INR (₹)',
    costPerSqFt: { standard: [1850, 2400], architectural: [2750, 3800], bespoke: [4400, 6800] },
  },
  EUR: {
    symbol: '€',
    label: 'EUR (€)',
    costPerSqFt: { standard: [165, 225], architectural: [260, 360], bespoke: [410, 590] },
  },
  GBP: {
    symbol: '£',
    label: 'GBP (£)',
    costPerSqFt: { standard: [195, 265], architectural: [305, 420], bespoke: [480, 690] },
  },
  AUD: {
    symbol: 'A$',
    label: 'AUD (A$)',
    costPerSqFt: { standard: [215, 290], architectural: [340, 470], bespoke: [520, 760] },
  },
};

export function snapHalf(n: number): number {
  return Math.round(n * 2) / 2;
}

export function formatLengthShort(feet: number, units: UnitSystem): string {
  if (units === 'metric') {
    return `${(feet * FT_TO_M).toFixed(1)}m`;
  }
  return Number.isInteger(feet) ? `${feet}'` : `${feet.toFixed(1)}'`;
}

export function formatArea(sqFt: number, units: UnitSystem): string {
  if (units === 'metric') {
    return `${(sqFt * SQFT_TO_SQM).toFixed(1)} m²`;
  }
  return `${Math.round(sqFt).toLocaleString()} sq ft`;
}

export function formatCurrency(amount: number, currency: CurrencyCode): string {
  const { symbol } = CURRENCY_CONFIG[currency];
  if (currency === 'INR') {
    if (amount >= 10_000_000) return `${symbol}${(amount / 10_000_000).toFixed(2)} Cr`;
    if (amount >= 100_000) return `${symbol}${(amount / 100_000).toFixed(1)} L`;
    return `${symbol}${Math.round(amount).toLocaleString('en-IN')}`;
  }
  if (amount >= 1_000_000) return `${symbol}${(amount / 1_000_000).toFixed(2)}M`;
  if (amount >= 1_000) return `${symbol}${Math.round(amount / 1_000)}k`;
  return `${symbol}${Math.round(amount).toLocaleString()}`;
}

export function getWallLength(room: RoomPolygon, wall: WallSide): number {
  return wall === 'N' || wall === 'S' ? room.width : room.height;
}

export function isRoomOnExteriorEdge(
  room: RoomPolygon,
  floorRooms: RoomPolygon[],
  wall: WallSide
): boolean {
  const eps = 0.75;
  const rx1 = room.x;
  const ry1 = room.y;
  const rx2 = room.x + room.width;
  const ry2 = room.y + room.height;

  const isBlockedByOther = floorRooms.some((other) => {
    if (other.id === room.id || other.zone === 'outdoor') return false;
    const ox1 = other.x;
    const oy1 = other.y;
    const ox2 = other.x + other.width;
    const oy2 = other.y + other.height;

    if (wall === 'N') {
      return Math.abs(oy2 - ry1) <= eps && Math.min(rx2, ox2) - Math.max(rx1, ox1) >= 2.5;
    }
    if (wall === 'S') {
      return Math.abs(oy1 - ry2) <= eps && Math.min(rx2, ox2) - Math.max(rx1, ox1) >= 2.5;
    }
    if (wall === 'W') {
      return Math.abs(ox2 - rx1) <= eps && Math.min(ry2, oy2) - Math.max(ry1, oy1) >= 2.5;
    }
    return Math.abs(ox1 - rx2) <= eps && Math.min(ry2, oy2) - Math.max(ry1, oy1) >= 2.5;
  });

  return !isBlockedByOther;
}

function clampOpening<T extends { wall: WallSide; offset: number; width: number }>(
  room: RoomPolygon,
  opening: T
): T | null {
  const len = getWallLength(room, opening.wall);
  if (len < 3) return null;
  const width = Math.max(2, Math.min(opening.width, len - 1));
  const offset = Math.max(0.5, Math.min(opening.offset, len - width - 0.5));
  return { ...opening, offset: snapHalf(offset), width: snapHalf(width) };
}

function inferFixture(name: string, zone: RoomPolygon['zone']): RoomPolygon['fixture'] {
  const n = name.toLowerCase();
  if (zone === 'outdoor') {
    if (n.includes('pool')) return 'pool';
    if (n.includes('courtyard') || n.includes('garden') || n.includes('atrium')) return 'courtyard';
    return 'patio';
  }
  if (zone === 'garage' || n.includes('garage') || n.includes('parking') || n.includes('carport')) return 'garage';
  if (n.includes('stair')) return 'stair';
  if (n.includes('master')) return 'master-bed';
  if (n.includes('bed')) return 'bed';
  if (n.includes('powder') || n.includes('half bath') || n.includes('wc')) return 'powder';
  if (n.includes('bath') || n.includes('ensuite') || n.includes('toilet')) return 'bath';
  if (n.includes('kitchen')) return 'kitchen';
  if (n.includes('dining')) return 'dining';
  if (n.includes('living') || n.includes('great room') || n.includes('lounge') || n.includes('family')) return 'living';
  if (n.includes('office') || n.includes('study') || n.includes('library')) return 'office';
  if (n.includes('laundry') || n.includes('utility') || n.includes('mudroom')) return 'laundry';
  if (n.includes('foyer') || n.includes('entry') || n.includes('vestibule')) return 'foyer';
  if (n.includes('walk-in') || n.includes('closet') || n.includes('wardrobe') || n.includes('dress')) return 'walkin';
  if (n.includes('pantry') || n.includes('store')) return 'pantry';
  if (n.includes('prayer') || n.includes('pooja') || n.includes('meditat')) return 'prayer';
  if (n.includes('media') || n.includes('theater') || n.includes('cinema')) return 'media';
  if (n.includes('gym') || n.includes('fitness')) return 'gym';
  return 'none';
}

export function normalizePlan(plan: PlanOption, req: UserRequirements): PlanOption {
  const maxW = req.plotWidth;
  const maxD = req.plotDepth;

  const rawRooms: RoomPolygon[] = (plan.rooms || [])
    .filter((r) => r && Number.isFinite(r.x) && Number.isFinite(r.y) && r.width > 0 && r.height > 0)
    .map((r, idx) => {
      const width = snapHalf(Math.max(3, Math.min(r.width, maxW)));
      const height = snapHalf(Math.max(3, Math.min(r.height, maxD)));
      const x = snapHalf(Math.max(0, Math.min(r.x, maxW - width)));
      const y = snapHalf(Math.max(0, Math.min(r.y, maxD - height)));
      const floor = Math.max(1, Math.min(req.floors, Math.round(r.floor || 1)));
      const zone = r.zone || 'social';
      const fixture = r.fixture && r.fixture !== 'none' ? r.fixture : inferFixture(r.name || '', zone);

      return {
        ...r,
        id: r.id || `r-${plan.id}-${floor}-${idx}`,
        name: (r.name || `Room ${idx + 1}`).trim(),
        zone,
        floor,
        x,
        y,
        width,
        height,
        ceilingHeightFt: r.ceilingHeightFt || (zone === 'outdoor' ? 0 : 10),
        fixture,
      };
    });

  const roomsWithOpenings = rawRooms.map((room) => {
    const floorRooms = rawRooms.filter((o) => o.floor === room.floor);
    const validDoors: DoorSpec[] = (room.doors || [])
      .map((d) => clampOpening(room, d))
      .filter((d): d is DoorSpec => Boolean(d));

    const validWindows: WindowSpec[] = (room.windows || [])
      .map((w) => clampOpening(room, w))
      .filter((w): w is WindowSpec => Boolean(w));

    if (
      validWindows.length === 0 &&
      room.zone !== 'outdoor' &&
      room.zone !== 'circulation' &&
      room.zone !== 'garage' &&
      room.fixture !== 'walkin' &&
      room.fixture !== 'pantry' &&
      room.fixture !== 'powder'
    ) {
      (['N', 'S', 'E', 'W'] as WallSide[]).forEach((wall) => {
        if (validWindows.length >= 2) return;
        if (!isRoomOnExteriorEdge(room, floorRooms, wall)) return;
        const len = getWallLength(room, wall);
        if (len >= 5) {
          const wWidth = snapHalf(
            Math.min(room.fixture === 'bath' ? 3 : len * 0.48, room.fixture === 'bath' ? 3.5 : 8)
          );
          validWindows.push({
            wall,
            offset: snapHalf((len - wWidth) / 2),
            width: wWidth,
          });
        }
      });
    }

    if (validDoors.length === 0 && room.zone !== 'outdoor') {
      const len = room.width;
      if (len >= 4) {
        const dWidth = room.zone === 'garage' ? Math.min(9, len - 2) : 3;
        validDoors.push({
          wall: 'S',
          offset: snapHalf((len - dWidth) / 2),
          width: dWidth,
          swing: 'in',
          type: room.zone === 'garage' ? 'opening' : 'hinged',
        });
      }
    }

    return {
      ...room,
      doors: validDoors,
      windows: validWindows,
    };
  });

  const roomSizes = roomsWithOpenings
    .filter((r) => r.zone !== 'circulation')
    .map((r) => ({
      room: req.floors > 1 ? `F${r.floor} ${r.name}` : r.name,
      area: `${Math.round(r.width * r.height)} sq ft (${r.width}'×${r.height}')`,
    }));

  const metrics = computeMetrics(roomsWithOpenings, req);

  return {
    ...plan,
    rooms: roomsWithOpenings,
    roomSizes,
    totalAreaUsed: formatArea(metrics.grossBuiltSqFt, req.units),
  };
}

export function roomsOverlap(a: RoomPolygon, b: RoomPolygon, tolerance = 0.25): boolean {
  if (a.floor !== b.floor || a.id === b.id) return false;
  const overlapX = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const overlapY = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  return overlapX > tolerance && overlapY > tolerance;
}

export function computeMetrics(rooms: RoomPolygon[], req: UserRequirements): ArchitecturalMetrics {
  const plotAreaSqFt = req.plotWidth * req.plotDepth;
  let grossBuiltSqFt = 0;
  let netLivableSqFt = 0;
  let circulationSqFt = 0;
  let outdoorSqFt = 0;
  let garageSqFt = 0;
  let perimeterFt = 0;
  let daylightRoomsCount = 0;
  let totalEnclosedRooms = 0;
  let outOfBoundsCount = 0;
  let overlapCount = 0;
  const floorFootprintSqFt: Record<number, number> = {};

  const wetRooms: RoomPolygon[] = [];

  for (let i = 0; i < rooms.length; i++) {
    const r = rooms[i];
    const area = r.width * r.height;
    const floorRooms = rooms.filter((o) => o.floor === r.floor);

    if (r.zone === 'outdoor') {
      outdoorSqFt += area;
    } else {
      grossBuiltSqFt += area;
      floorFootprintSqFt[r.floor] = (floorFootprintSqFt[r.floor] || 0) + area;
      if (r.zone === 'circulation') circulationSqFt += area;
      else if (r.zone === 'garage') garageSqFt += area;
      else netLivableSqFt += area;

      if (r.zone !== 'circulation' && r.zone !== 'garage') {
        totalEnclosedRooms++;
        const hasExt = (['N', 'S', 'E', 'W'] as WallSide[]).some((w) =>
          isRoomOnExteriorEdge(r, floorRooms, w)
        );
        if (hasExt) daylightRoomsCount++;
      }

      if (
        r.fixture === 'bath' ||
        r.fixture === 'powder' ||
        r.fixture === 'kitchen' ||
        r.fixture === 'laundry'
      ) {
        wetRooms.push(r);
      }
    }

    if (r.zone !== 'outdoor') {
      (['N', 'S', 'E', 'W'] as WallSide[]).forEach((w) => {
        if (isRoomOnExteriorEdge(r, floorRooms, w)) {
          perimeterFt += getWallLength(r, w);
        }
      });
    }

    if (r.x < -0.1 || r.y < -0.1 || r.x + r.width > req.plotWidth + 0.1 || r.y + r.height > req.plotDepth + 0.1) {
      outOfBoundsCount++;
    }

    for (let j = i + 1; j < rooms.length; j++) {
      if (roomsOverlap(r, rooms[j])) overlapCount++;
    }
  }

  const visited = new Set<string>();
  let wetWallClusters = 0;
  for (const w of wetRooms) {
    if (visited.has(w.id)) continue;
    wetWallClusters++;
    const queue = [w];
    visited.add(w.id);
    while (queue.length > 0) {
      const cur = queue.pop()!;
      const cx1 = cur.x + cur.width / 2;
      const cy1 = cur.y + cur.height / 2;
      for (const other of wetRooms) {
        if (visited.has(other.id) || other.floor !== cur.floor) continue;
        const cx2 = other.x + other.width / 2;
        const cy2 = other.y + other.height / 2;
        if (Math.hypot(cx2 - cx1, cy2 - cy1) <= 13) {
          visited.add(other.id);
          queue.push(other);
        }
      }
    }
  }

  const groundFootprint = floorFootprintSqFt[1] || 0;
  const plotCoveragePct = plotAreaSqFt > 0 ? Math.min(100, (groundFootprint / plotAreaSqFt) * 100) : 0;
  const efficiencyRatio = grossBuiltSqFt > 0 ? (netLivableSqFt / grossBuiltSqFt) * 100 : 0;
  const formFactor =
    grossBuiltSqFt > 0 ? perimeterFt / Math.sqrt(Math.max(1, grossBuiltSqFt)) : 0;

  const ratePair = CURRENCY_CONFIG[req.currency].costPerSqFt[req.budgetTier];
  const costBasis = grossBuiltSqFt + outdoorSqFt * 0.25;

  return {
    plotAreaSqFt,
    grossBuiltSqFt,
    netLivableSqFt,
    circulationSqFt,
    outdoorSqFt,
    garageSqFt,
    efficiencyRatio,
    plotCoveragePct,
    perimeterFt,
    formFactor,
    daylightRoomsCount,
    totalEnclosedRooms,
    wetWallClusters,
    estimatedCostLow: costBasis * ratePair[0],
    estimatedCostHigh: costBasis * ratePair[1],
    overlapCount,
    outOfBoundsCount,
    floorFootprintSqFt,
  };
}
