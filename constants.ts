import type { CompassDirection, SavedProject, UserRequirements } from './types';
import { normalizePlan } from './utils/geometry';

export const STYLE_OPTIONS = [
  'Modern & Minimalist',
  'Contemporary Courtyard',
  'Japanese Timber Pavilion',
  'Scandinavian Warm',
  'Mid-Century Modern',
  'Mediterranean Stone',
  'Tropical Verandah',
  'Neo-Classical / Traditional',
  'Industrial Loft',
  'Modern Farmhouse',
];

export const COMPASS_ANGLES: Record<CompassDirection, number> = {
  N: 0,
  NE: 45,
  E: 90,
  SE: 135,
  S: 180,
  SW: 225,
  W: 270,
  NW: 315,
};

export interface PlotPreset {
  id: string;
  label: string;
  summary: string;
  req: Partial<UserRequirements>;
}

export const PLOT_PRESETS: PlotPreset[] = [
  {
    id: 'family-villa',
    label: 'Family Villa',
    summary: '40 × 60 ft · 3 BR · North',
    req: {
      projectName: 'Cedar Courtyard Residence',
      plotWidth: 40,
      plotDepth: 60,
      floors: 1,
      bedrooms: 3,
      bathrooms: 3,
      parking: 1,
      facing: 'N',
      setbackFront: 6,
      setbackRear: 4,
      setbackSide: 3,
      style: 'Contemporary Courtyard',
      includeVastu: true,
    },
  },
  {
    id: 'compact-urban',
    label: 'Urban Infill',
    summary: '30 × 45 ft · 3 BR · East',
    req: {
      projectName: 'Atelier 30 Townhouse',
      plotWidth: 30,
      plotDepth: 45,
      floors: 2,
      bedrooms: 3,
      bathrooms: 3,
      parking: 1,
      facing: 'E',
      setbackFront: 5,
      setbackRear: 3,
      setbackSide: 2,
      style: 'Japanese Timber Pavilion',
      includeVastu: false,
    },
  },
  {
    id: 'estate',
    label: 'Courtyard Estate',
    summary: '60 × 80 ft · 4 BR · South',
    req: {
      projectName: 'Solstice Garden House',
      plotWidth: 60,
      plotDepth: 80,
      floors: 2,
      bedrooms: 4,
      bathrooms: 4,
      parking: 2,
      facing: 'S',
      setbackFront: 10,
      setbackRear: 6,
      setbackSide: 5,
      style: 'Mediterranean Stone',
      includeVastu: false,
    },
  },
  {
    id: 'narrow-lot',
    label: 'Narrow Plot',
    summary: '25 × 55 ft · 3 BR · North',
    req: {
      projectName: 'Monolith 25',
      plotWidth: 25,
      plotDepth: 55,
      floors: 2,
      bedrooms: 3,
      bathrooms: 2,
      parking: 1,
      facing: 'N',
      setbackFront: 6,
      setbackRear: 4,
      setbackSide: 1.5,
      style: 'Modern & Minimalist',
      includeVastu: true,
    },
  },
];

export const DEFAULT_REQUIREMENTS: UserRequirements = {
  projectName: 'Cedar Courtyard Residence',
  plotWidth: 40,
  plotDepth: 60,
  units: 'imperial',
  facing: 'N',
  floors: 1,
  bedrooms: 3,
  bathrooms: 3,
  parking: 1,
  style: 'Contemporary Courtyard',
  budgetTier: 'architectural',
  climateZone: 'temperate',
  currency: 'USD',
  includeVastu: true,
  setbackFront: 6,
  setbackRear: 4,
  setbackSide: 3,
  requirements:
    'Open-concept living and dining overlooking a private landscaped court, generous kitchen island, quiet home study, and cross-ventilated primary suite.',
};

export function buildShowcaseProject(): SavedProject {
  const req: UserRequirements = { ...DEFAULT_REQUIREMENTS };

  const rawPlans = [
    {
      id: 1,
      code: 'A-101',
      name: 'The Pavilion Axis',
      archetype: 'open' as const,
      tagline: 'Unbroken north-to-south sightlines anchoring social life beside a framed entry court.',
      concept:
        'A generous central spine links the front garden portico directly through the great room and dining pavilion to the rear kitchen terrace. Private suites tuck quietly along the west and southwest quadrants, shielded by a compact plumbing service band.',
      architectsNote:
        'Notice the 34 ft clear structural span broken down into a disciplined 11\'-4" rhythm. All three wet areas cluster along the east-south service wall to cut plumbing riser lengths by roughly 35% and reduce acoustic bleed into the primary bedroom.',
      structuralGrid: '11\'-4" × 12\'-0" Reinforced Concrete & Exposed Timber Frame',
      orientationNotes:
        'Main glazing faces North for glare-free diffused daylight all day; kitchen sits in the South-East quadrant with morning sun; Primary Suite anchors the calm South-West corner.',
      totalAreaUsed: '',
      floorAreaRatioNote: 'Single-level footprint keeps 43% of the site unbuilt for drainage and trees.',
      layoutDescription:
        'Enter via the North portico into a calm foyer flanking a dedicated study and car bay. Beyond, the living room opens directly to dining and a chef kitchen with an L-shaped counter. A short central hall serves two secondary bedrooms, shared bath, and the generous SW primary suite.',
      uniqueAspects:
        'Continuous 30-foot sightline from front foyer glazing directly to the garden verandah.',
      pros: [
        'Generous open-plan living and dining ideal for entertaining.',
        'Primary suite isolated in the quietest South-West quadrant.',
        'Tight wet-wall alignment between kitchen, utility, and baths.',
        'Minimal wasted corridor area (under 8% circulation).',
      ],
      cons: [
        'Open dining and living share acoustic energy during gatherings.',
        'Single-car bay sits adjacent to the front study window.',
      ],
      roomSizes: [],
      rooms: [
        { id: 'o-gar', name: 'Car Port / Garage', zone: 'garage' as const, floor: 1, x: 3, y: 6, width: 12, height: 18, fixture: 'garage' as const, doors: [{ wall: 'N' as const, offset: 1, width: 10, type: 'opening' as const }, { wall: 'E' as const, offset: 12, width: 3, type: 'hinged' as const, swing: 'in' as const }] },
        { id: 'o-foy', name: 'Entry Foyer', zone: 'circulation' as const, floor: 1, x: 15, y: 6, width: 10, height: 9, fixture: 'foyer' as const, doors: [{ wall: 'N' as const, offset: 3, width: 4, type: 'double' as const, swing: 'in' as const }, { wall: 'S' as const, offset: 2.5, width: 5, type: 'opening' as const }], windows: [{ wall: 'N' as const, offset: 0.5, width: 2 }] },
        { id: 'o-std', name: 'Study / Office', zone: 'social' as const, floor: 1, x: 25, y: 6, width: 12, height: 9, fixture: 'office' as const, doors: [{ wall: 'W' as const, offset: 3, width: 3, type: 'hinged' as const, swing: 'in' as const }], windows: [{ wall: 'N' as const, offset: 2.5, width: 7 }, { wall: 'E' as const, offset: 2, width: 5 }] },
        { id: 'o-liv', name: 'Living Room', zone: 'social' as const, floor: 1, x: 15, y: 15, width: 22, height: 14, fixture: 'living' as const, doors: [{ wall: 'S' as const, offset: 8, width: 6, type: 'opening' as const }], windows: [{ wall: 'E' as const, offset: 2.5, width: 9 }] },
        { id: 'o-bed3', name: 'Guest Bedroom', zone: 'private' as const, floor: 1, x: 3, y: 24, width: 12, height: 12, fixture: 'bed' as const, doors: [{ wall: 'E' as const, offset: 7, width: 3, type: 'hinged' as const, swing: 'in' as const }], windows: [{ wall: 'W' as const, offset: 3, width: 6 }] },
        { id: 'o-din', name: 'Dining Hall', zone: 'social' as const, floor: 1, x: 15, y: 29, width: 12, height: 12, fixture: 'dining' as const, doors: [{ wall: 'E' as const, offset: 4, width: 4, type: 'opening' as const }], windows: [] },
        { id: 'o-kit', name: 'Kitchen', zone: 'service' as const, floor: 1, x: 27, y: 29, width: 10, height: 12, fixture: 'kitchen' as const, doors: [{ wall: 'S' as const, offset: 3.5, width: 3, type: 'hinged' as const, swing: 'out' as const }], windows: [{ wall: 'E' as const, offset: 3, width: 6 }] },
        { id: 'o-hal', name: 'Bedroom Hall', zone: 'circulation' as const, floor: 1, x: 3, y: 36, width: 12, height: 5, fixture: 'none' as const, doors: [{ wall: 'E' as const, offset: 1, width: 3, type: 'opening' as const }] },
        { id: 'o-mb', name: 'Primary Suite', zone: 'private' as const, floor: 1, x: 3, y: 41, width: 14, height: 15, fixture: 'master-bed' as const, doors: [{ wall: 'N' as const, offset: 8, width: 3, type: 'hinged' as const, swing: 'in' as const }, { wall: 'E' as const, offset: 3, width: 3, type: 'hinged' as const, swing: 'in' as const }], windows: [{ wall: 'W' as const, offset: 3.5, width: 8 }, { wall: 'S' as const, offset: 3.5, width: 7 }] },
        { id: 'o-mbt', name: 'Primary Bath', zone: 'service' as const, floor: 1, x: 17, y: 41, width: 7, height: 8, fixture: 'bath' as const, doors: [{ wall: 'W' as const, offset: 2.5, width: 2.5, type: 'hinged' as const, swing: 'in' as const }], windows: [] },
        { id: 'o-wic', name: 'Walk-in Closet', zone: 'service' as const, floor: 1, x: 17, y: 49, width: 7, height: 7, fixture: 'walkin' as const, doors: [{ wall: 'W' as const, offset: 2, width: 2.5, type: 'hinged' as const, swing: 'out' as const }] },
        { id: 'o-bed2', name: 'Bedroom 2', zone: 'private' as const, floor: 1, x: 24, y: 41, width: 13, height: 10, fixture: 'bed' as const, doors: [{ wall: 'N' as const, offset: 1, width: 3, type: 'hinged' as const, swing: 'in' as const }], windows: [{ wall: 'E' as const, offset: 2.5, width: 5 }] },
        { id: 'o-bth2', name: 'Bath 2 / Powder', zone: 'service' as const, floor: 1, x: 24, y: 51, width: 7, height: 5, fixture: 'bath' as const, doors: [{ wall: 'N' as const, offset: 1.5, width: 2.5, type: 'hinged' as const, swing: 'in' as const }], windows: [{ wall: 'S' as const, offset: 2, width: 3 }] },
        { id: 'o-lau', name: 'Utility / Wash', zone: 'service' as const, floor: 1, x: 31, y: 51, width: 6, height: 5, fixture: 'laundry' as const, doors: [{ wall: 'N' as const, offset: 1.5, width: 2.5, type: 'hinged' as const, swing: 'out' as const }], windows: [{ wall: 'S' as const, offset: 1.5, width: 3 }] },
        { id: 'o-pat', name: 'North Garden Deck', zone: 'outdoor' as const, floor: 1, x: 15, y: 1, width: 22, height: 5, fixture: 'patio' as const },
      ],
    },
    {
      id: 2,
      code: 'A-102',
      name: 'The Courtyard Sanctuary',
      archetype: 'courtyard' as const,
      tagline: 'Every primary room wraps around a planted central atrium for cross-ventilation.',
      concept:
        'Inspired by classic tropical and Mediterranean courtyard houses, the plan carves an open 9 × 16 ft sky-lit garden at the heart of the plot. Living, dining, and the bedroom corridor borrow filtered green light from two directions simultaneously.',
      architectsNote:
        'A central void immediately drops indoor cooling loads by creating a natural thermal chimney. Every habitable room gains direct exterior or courtyard frontage.',
      structuralGrid: '12\'-0" Perimeter Ring Frame Around Open Atrium',
      orientationNotes:
        'Atrium centers on the Brahmasthan. Street-facing facade stays understated while interior rooms open generously onto the planted court.',
      totalAreaUsed: '',
      floorAreaRatioNote: 'Balanced indoor-outdoor courtyard scheme with 100% daylight room reach.',
      layoutDescription:
        'Enter along the North-East verandah into a serene living room wrapping west to the landscaped courtyard. Across the court sit the kitchen and dining pavilion. The rear south zone hosts two calm bedrooms, shared bath, and a generous South-West primary suite.',
      uniqueAspects:
        'Planted 144 sq ft central courtyard bringing sky, rain, and cross-breezes deep into the home.',
      pros: [
        'Every single habitable room receives natural daylight and airflow.',
        'Natural acoustic buffer between entertaining zone and bedrooms.',
        'Timeless courtyard microclimate cuts mechanical cooling costs.',
      ],
      cons: [
        'Slightly higher exterior wall perimeter to waterproof and glaze.',
        'Requires dedicated rainwater drainage plan for the internal court.',
      ],
      roomSizes: [],
      rooms: [
        { id: 'c-gar', name: 'Car Port', zone: 'garage' as const, floor: 1, x: 3, y: 6, width: 11, height: 18, fixture: 'garage' as const, doors: [{ wall: 'N' as const, offset: 1, width: 9, type: 'opening' as const }] },
        { id: 'c-foy', name: 'Foyer & Gallery', zone: 'circulation' as const, floor: 1, x: 14, y: 6, width: 9, height: 8, fixture: 'foyer' as const, doors: [{ wall: 'N' as const, offset: 2.5, width: 4, type: 'double' as const, swing: 'in' as const }] },
        { id: 'c-liv', name: 'Living Pavilion', zone: 'social' as const, floor: 1, x: 23, y: 6, width: 14, height: 18, fixture: 'living' as const, doors: [{ wall: 'W' as const, offset: 2, width: 4, type: 'opening' as const }], windows: [{ wall: 'N' as const, offset: 2, width: 10 }, { wall: 'E' as const, offset: 3, width: 11 }] },
        { id: 'c-crt', name: 'Central Courtyard', zone: 'outdoor' as const, floor: 1, x: 14, y: 14, width: 9, height: 16, fixture: 'courtyard' as const },
        { id: 'c-std', name: 'Study / Guest Room', zone: 'private' as const, floor: 1, x: 3, y: 24, width: 11, height: 12, fixture: 'bed' as const, doors: [{ wall: 'E' as const, offset: 4, width: 3, type: 'hinged' as const, swing: 'in' as const }], windows: [{ wall: 'W' as const, offset: 3, width: 6 }] },
        { id: 'c-din', name: 'Dining Gallery', zone: 'social' as const, floor: 1, x: 23, y: 24, width: 14, height: 10, fixture: 'dining' as const, doors: [{ wall: 'W' as const, offset: 1, width: 6, type: 'sliding' as const }], windows: [{ wall: 'E' as const, offset: 2, width: 6 }] },
        { id: 'c-hal', name: 'Atrium Passage', zone: 'circulation' as const, floor: 1, x: 14, y: 30, width: 9, height: 6, fixture: 'none' as const, doors: [{ wall: 'N' as const, offset: 2, width: 5, type: 'sliding' as const }] },
        { id: 'c-kit', name: 'Kitchen (SE)', zone: 'service' as const, floor: 1, x: 23, y: 34, width: 14, height: 10, fixture: 'kitchen' as const, doors: [{ wall: 'N' as const, offset: 4, width: 4, type: 'opening' as const }], windows: [{ wall: 'E' as const, offset: 2, width: 6 }] },
        { id: 'c-mb', name: 'Primary Suite (SW)', zone: 'private' as const, floor: 1, x: 3, y: 36, width: 14, height: 14, fixture: 'master-bed' as const, doors: [{ wall: 'N' as const, offset: 11, width: 3, type: 'hinged' as const, swing: 'in' as const }], windows: [{ wall: 'W' as const, offset: 3, width: 8 }] },
        { id: 'c-mbt', name: 'Primary Bath', zone: 'service' as const, floor: 1, x: 3, y: 50, width: 14, height: 6, fixture: 'bath' as const, doors: [{ wall: 'N' as const, offset: 6, width: 3, type: 'hinged' as const, swing: 'in' as const }], windows: [{ wall: 'S' as const, offset: 5, width: 4 }] },
        { id: 'c-bth', name: 'Shared Bath', zone: 'service' as const, floor: 1, x: 17, y: 36, width: 6, height: 8, fixture: 'bath' as const, doors: [{ wall: 'N' as const, offset: 1.5, width: 2.5, type: 'hinged' as const, swing: 'in' as const }] },
        { id: 'c-bed2', name: 'Bedroom 2', zone: 'private' as const, floor: 1, x: 17, y: 44, width: 12, height: 12, fixture: 'bed' as const, doors: [{ wall: 'N' as const, offset: 4, width: 3, type: 'hinged' as const, swing: 'in' as const }], windows: [{ wall: 'S' as const, offset: 3, width: 6 }] },
        { id: 'c-lau', name: 'Utility & Bath 3', zone: 'service' as const, floor: 1, x: 29, y: 44, width: 8, height: 12, fixture: 'laundry' as const, doors: [{ wall: 'N' as const, offset: 2.5, width: 3, type: 'hinged' as const, swing: 'in' as const }], windows: [{ wall: 'E' as const, offset: 3, width: 4 }, { wall: 'S' as const, offset: 2, width: 4 }] },
      ],
    },
    {
      id: 3,
      code: 'A-103',
      name: 'The Zoned Split-Wing',
      archetype: 'zoned' as const,
      tagline: 'Clear east–west acoustic separation between lively social quarters and quiet bedrooms.',
      concept:
        'A clean longitudinal bar splits the house down the center: the East Wing celebrates hosting (living, dining, kitchen) while the West Wing locks down complete peace for all three bedrooms and private baths.',
      architectsNote:
        'For multigenerational families or hosts who entertain late, one solid acoustic spine wall separating TV noise from every sleeping room makes daily life remarkably calm.',
      structuralGrid: '15\'-0" Twin-Bay Longitudinal Load-Bearing Spine',
      orientationNotes:
        'Morning light wakes the kitchen and dining wing along the east edge; deep west setbacks shade bedroom walls from harsh afternoon heat.',
      totalAreaUsed: '',
      floorAreaRatioNote: 'Twin parallel bays simplify roof framing and eliminate complex trusses.',
      layoutDescription:
        'A dramatic central entry hall divides the home cleanly: step right for open living, dining, and kitchen, or step left down a private gallery serving the front guest suite, middle bedroom, and generous rear master suite.',
      uniqueAspects:
        'Full 44 ft structural acoustic spine wall separating day life from night life.',
      pros: [
        'Unmatched acoustic privacy between bedrooms and living areas.',
        'Simple two-bay roof geometry lowers structural construction cost.',
        'All bedrooms align neatly along one shaded west garden facade.',
      ],
      cons: [
        'Long linear spine hall uses slightly more circulation footage.',
        'Car bay integrates into the front-east setback zone.',
      ],
      roomSizes: [],
      rooms: [
        { id: 'z-bed3', name: 'Front Bedroom', zone: 'private' as const, floor: 1, x: 3, y: 6, width: 13, height: 12, fixture: 'bed' as const, doors: [{ wall: 'E' as const, offset: 7, width: 3, type: 'hinged' as const, swing: 'in' as const }], windows: [{ wall: 'N' as const, offset: 3, width: 7 }, { wall: 'W' as const, offset: 3, width: 5 }] },
        { id: 'z-gar', name: 'Garage Bay', zone: 'garage' as const, floor: 1, x: 24, y: 6, width: 13, height: 17, fixture: 'garage' as const, doors: [{ wall: 'N' as const, offset: 1.5, width: 10, type: 'opening' as const }] },
        { id: 'z-foy', name: 'Entry Spine', zone: 'circulation' as const, floor: 1, x: 16, y: 6, width: 8, height: 12, fixture: 'foyer' as const, doors: [{ wall: 'N' as const, offset: 2, width: 4, type: 'double' as const, swing: 'in' as const }] },
        { id: 'z-bth2', name: 'Bath 2', zone: 'service' as const, floor: 1, x: 3, y: 18, width: 13, height: 7, fixture: 'bath' as const, doors: [{ wall: 'E' as const, offset: 2, width: 2.5, type: 'hinged' as const, swing: 'in' as const }], windows: [{ wall: 'W' as const, offset: 2, width: 3 }] },
        { id: 'z-gal', name: 'Gallery Hall', zone: 'circulation' as const, floor: 1, x: 16, y: 18, width: 5, height: 24, fixture: 'none' as const },
        { id: 'z-liv', name: 'Living Room', zone: 'social' as const, floor: 1, x: 21, y: 23, width: 16, height: 13, fixture: 'living' as const, doors: [{ wall: 'W' as const, offset: 3, width: 5, type: 'opening' as const }], windows: [{ wall: 'E' as const, offset: 2.5, width: 8 }] },
        { id: 'z-bed2', name: 'Bedroom 2', zone: 'private' as const, floor: 1, x: 3, y: 25, width: 13, height: 12, fixture: 'bed' as const, doors: [{ wall: 'E' as const, offset: 5, width: 3, type: 'hinged' as const, swing: 'in' as const }], windows: [{ wall: 'W' as const, offset: 3, width: 6 }] },
        { id: 'z-din', name: 'Dining Hall', zone: 'social' as const, floor: 1, x: 21, y: 36, width: 16, height: 9, fixture: 'dining' as const, windows: [{ wall: 'E' as const, offset: 2, width: 5 }] },
        { id: 'z-mb', name: 'Primary Suite', zone: 'private' as const, floor: 1, x: 3, y: 37, width: 13, height: 13, fixture: 'master-bed' as const, doors: [{ wall: 'E' as const, offset: 3, width: 3, type: 'hinged' as const, swing: 'in' as const }], windows: [{ wall: 'W' as const, offset: 3, width: 7 }] },
        { id: 'z-mbt', name: 'Primary Bath', zone: 'service' as const, floor: 1, x: 3, y: 50, width: 13, height: 6, fixture: 'bath' as const, doors: [{ wall: 'N' as const, offset: 5, width: 2.5, type: 'hinged' as const, swing: 'in' as const }], windows: [{ wall: 'S' as const, offset: 4, width: 4 }] },
        { id: 'z-pow', name: 'Powder / Laundry', zone: 'service' as const, floor: 1, x: 16, y: 42, width: 5, height: 14, fixture: 'laundry' as const, doors: [{ wall: 'N' as const, offset: 1, width: 2.5, type: 'hinged' as const, swing: 'in' as const }], windows: [{ wall: 'S' as const, offset: 1, width: 3 }] },
        { id: 'z-kit', name: 'Chef Kitchen', zone: 'service' as const, floor: 1, x: 21, y: 45, width: 16, height: 11, fixture: 'kitchen' as const, doors: [{ wall: 'N' as const, offset: 4, width: 6, type: 'opening' as const }], windows: [{ wall: 'E' as const, offset: 2.5, width: 6 }, { wall: 'S' as const, offset: 4, width: 6 }] },
      ],
    },
    {
      id: 4,
      code: 'A-104',
      name: 'The Economy Core',
      archetype: 'compact' as const,
      tagline: 'Tightest thermal envelope and highest buildable efficiency per dollar spent.',
      concept:
        'A disciplined square-proportioned footprint leaves generous open lawn at both front and rear of the plot. Every square foot works twice: zero dead corners, a compact back-to-back plumbing core, and crisp modular spans.',
      architectsNote:
        'Whenever a client wants to stretch construction budget toward richer stone, timber joinery, and glazing quality instead of excess corridor floor area, this compact footprint is my first recommendation.',
      structuralGrid: '11\'-0" × 11\'-0" Economic Modular Grid',
      orientationNotes:
        'Low surface-to-volume form factor reduces winter heating loss and summer envelope gain across temperate and alpine sites.',
      totalAreaUsed: '',
      floorAreaRatioNote: 'Leaves a deep 10 ft private rear orchard terrace untouched.',
      layoutDescription:
        'Compact 34 × 40 ft living block tucked neatly toward the front half of the plot. Social rooms claim the cool north face, plumbing anchors the central core, and all three bedrooms sit across the serene southern garden edge.',
      uniqueAspects:
        'Saves ~18% in exterior envelope wall cost while preserving a private rear garden.',
      pros: [
        'Lowest estimated construction cost per habitable room.',
        'Generous private rear garden for future terrace or ADU.',
        'Exceptional thermal compactness and lowest envelope losses.',
      ],
      cons: [
        'Tighter individual room widths than the Pavilion Axis option.',
        'Less dramatic grand foyer entry sequence.',
      ],
      roomSizes: [],
      rooms: [
        { id: 'e-gar', name: 'Car Port', zone: 'garage' as const, floor: 1, x: 3, y: 6, width: 11, height: 18, fixture: 'garage' as const, doors: [{ wall: 'N' as const, offset: 1, width: 9, type: 'opening' as const }] },
        { id: 'e-liv', name: 'Living & Dining', zone: 'social' as const, floor: 1, x: 14, y: 6, width: 23, height: 15, fixture: 'living' as const, doors: [{ wall: 'N' as const, offset: 3, width: 4, type: 'double' as const, swing: 'in' as const }], windows: [{ wall: 'N' as const, offset: 9, width: 11 }, { wall: 'E' as const, offset: 3, width: 8 }] },
        { id: 'e-b3', name: 'Bedroom 3', zone: 'private' as const, floor: 1, x: 3, y: 24, width: 11, height: 11, fixture: 'bed' as const, doors: [{ wall: 'E' as const, offset: 2, width: 3, type: 'hinged' as const, swing: 'in' as const }], windows: [{ wall: 'W' as const, offset: 3, width: 5 }] },
        { id: 'e-din', name: 'Dining Alcove', zone: 'social' as const, floor: 1, x: 14, y: 21, width: 12, height: 9, fixture: 'dining' as const },
        { id: 'e-kit', name: 'Kitchen (SE)', zone: 'service' as const, floor: 1, x: 26, y: 21, width: 11, height: 9, fixture: 'kitchen' as const, windows: [{ wall: 'E' as const, offset: 2, width: 5 }] },
        { id: 'e-bth', name: 'Bath 1 & 2 Core', zone: 'service' as const, floor: 1, x: 14, y: 30, width: 12, height: 5, fixture: 'bath' as const, doors: [{ wall: 'S' as const, offset: 2, width: 2.5, type: 'hinged' as const, swing: 'in' as const }, { wall: 'S' as const, offset: 7.5, width: 2.5, type: 'hinged' as const, swing: 'in' as const }] },
        { id: 'e-lau', name: 'Utility', zone: 'service' as const, floor: 1, x: 26, y: 30, width: 11, height: 5, fixture: 'laundry' as const, windows: [{ wall: 'E' as const, offset: 1, width: 3 }] },
        { id: 'e-mb', name: 'Primary Suite', zone: 'private' as const, floor: 1, x: 3, y: 35, width: 15, height: 11, fixture: 'master-bed' as const, doors: [{ wall: 'E' as const, offset: 2, width: 3, type: 'hinged' as const, swing: 'in' as const }], windows: [{ wall: 'W' as const, offset: 2.5, width: 6 }, { wall: 'S' as const, offset: 3, width: 7 }] },
        { id: 'e-mbt', name: 'Bath 3 / Ensuite', zone: 'service' as const, floor: 1, x: 18, y: 35, width: 7, height: 11, fixture: 'bath' as const, doors: [{ wall: 'W' as const, offset: 4, width: 2.5, type: 'hinged' as const, swing: 'in' as const }], windows: [{ wall: 'S' as const, offset: 2, width: 3 }] },
        { id: 'e-b2', name: 'Bedroom 2', zone: 'private' as const, floor: 1, x: 25, y: 35, width: 12, height: 11, fixture: 'bed' as const, doors: [{ wall: 'N' as const, offset: 2, width: 3, type: 'hinged' as const, swing: 'in' as const }], windows: [{ wall: 'S' as const, offset: 3, width: 6 }, { wall: 'E' as const, offset: 3, width: 5 }] },
        { id: 'e-grn', name: 'Rear Garden Terrace', zone: 'outdoor' as const, floor: 1, x: 3, y: 46, width: 34, height: 10, fixture: 'patio' as const },
      ],
    },
  ];

  return {
    id: 'showcase-cedar-courtyard',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    requirements: req,
    plans: rawPlans.map((p) => normalizePlan(p, req)),
    activePlanId: 1,
    isExample: true,
  };
}
