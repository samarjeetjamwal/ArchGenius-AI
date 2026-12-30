export type UnitSystem = 'imperial' | 'metric';

export type CompassDirection = 'N' | 'NE' | 'E' | 'SE' | 'S' | 'SW' | 'W' | 'NW';

export type RoomZone =
  | 'social'
  | 'private'
  | 'service'
  | 'circulation'
  | 'outdoor'
  | 'garage';

export type FixtureType =
  | 'living'
  | 'dining'
  | 'kitchen'
  | 'master-bed'
  | 'bed'
  | 'bath'
  | 'powder'
  | 'office'
  | 'stair'
  | 'garage'
  | 'courtyard'
  | 'patio'
  | 'laundry'
  | 'foyer'
  | 'walkin'
  | 'pantry'
  | 'media'
  | 'gym'
  | 'prayer'
  | 'pool'
  | 'none';

export type BudgetTier = 'standard' | 'architectural' | 'bespoke';

export type ClimateZone = 'temperate' | 'hot-arid' | 'tropical-humid' | 'cold-alpine';

export type CurrencyCode = 'USD' | 'INR' | 'EUR' | 'GBP' | 'AUD';

export type DraftingTheme = 'vellum' | 'blueprint' | 'gallery' | 'obsidian';

export type WallSide = 'N' | 'S' | 'E' | 'W';

export interface DoorSpec {
  wall: WallSide;
  offset: number;
  width: number;
  swing?: 'in' | 'out';
  type?: 'hinged' | 'sliding' | 'double' | 'opening';
}

export interface WindowSpec {
  wall: WallSide;
  offset: number;
  width: number;
}

export interface RoomPolygon {
  id: string;
  name: string;
  zone: RoomZone;
  floor: number;
  x: number;
  y: number;
  width: number;
  height: number;
  ceilingHeightFt?: number;
  fixture?: FixtureType;
  note?: string;
  doors?: DoorSpec[];
  windows?: WindowSpec[];
}

export interface RoomSize {
  room: string;
  area: string;
}

export interface PlanOption {
  id: number;
  code: string;
  name: string;
  archetype: 'open' | 'zoned' | 'courtyard' | 'compact';
  tagline: string;
  concept: string;
  architectsNote: string;
  structuralGrid: string;
  orientationNotes: string;
  totalAreaUsed: string;
  floorAreaRatioNote: string;
  layoutDescription: string;
  uniqueAspects: string;
  pros: string[];
  cons: string[];
  rooms: RoomPolygon[];
  roomSizes: RoomSize[];
}

export interface GenerationResponse {
  options: PlanOption[];
  remainingCredits?: number;
  isAdmin?: boolean;
}

export interface CritiqueReport {
  headline: string;
  summary: string;
  strengths: string[];
  spatialRisks: string[];
  codeChecklist: { item: string; status: 'pass' | 'review'; note: string }[];
  upgrades: string[];
}

export interface UserRequirements {
  projectName: string;
  plotWidth: number;
  plotDepth: number;
  units: UnitSystem;
  facing: CompassDirection;
  floors: number;
  bedrooms: number;
  bathrooms: number;
  parking: number;
  style: string;
  budgetTier: BudgetTier;
  climateZone: ClimateZone;
  currency: CurrencyCode;
  includeVastu: boolean;
  setbackFront: number;
  setbackRear: number;
  setbackSide: number;
  requirements: string;
}

export interface ArchitecturalMetrics {
  plotAreaSqFt: number;
  grossBuiltSqFt: number;
  netLivableSqFt: number;
  circulationSqFt: number;
  outdoorSqFt: number;
  garageSqFt: number;
  efficiencyRatio: number;
  plotCoveragePct: number;
  perimeterFt: number;
  formFactor: number;
  daylightRoomsCount: number;
  totalEnclosedRooms: number;
  wetWallClusters: number;
  estimatedCostLow: number;
  estimatedCostHigh: number;
  overlapCount: number;
  outOfBoundsCount: number;
  floorFootprintSqFt: Record<number, number>;
}

export interface SavedProject {
  id: string;
  createdAt: string;
  updatedAt: string;
  requirements: UserRequirements;
  plans: PlanOption[];
  activePlanId: number;
  isExample?: boolean;
}
