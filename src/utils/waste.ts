import type {
  BinCategory6,
  CampusBin,
  SuggestionStatus,
  WasteCategory,
} from '../types.ts';

export const GLA_CENTER = {
  latitude: 27.605837,
  longitude: 77.594537,
  name: 'GLA University, Mathura',
};

export const GLA_CAMPUS_BOUNDS = {
  minLat: 27.6015,
  maxLat: 27.6105,
  minLng: 77.5895,
  maxLng: 77.6005,
};

export function isInsideGlaCampus(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= GLA_CAMPUS_BOUNDS.minLat &&
    lat <= GLA_CAMPUS_BOUNDS.maxLat &&
    lng >= GLA_CAMPUS_BOUNDS.minLng &&
    lng <= GLA_CAMPUS_BOUNDS.maxLng
  );
}

export interface GlaFacilityInfo {
  id: string;
  name: string;
  zoneType: string;
  details: string;
}

export const GLA_CAMPUS_FACILITIES: GlaFacilityInfo[] = [
  {
    id: 'fac-gate',
    name: 'Main University Gate',
    zoneType: 'Entry & Security Plaza',
    details: 'NH-19 Chaumuhan primary campus entrance with Dry & Plastic visitor bins.',
  },
  {
    id: 'fac-admin',
    name: 'Administrative Block',
    zoneType: 'Administration & Safety Desk',
    details: 'University reception, Estate Office, and Hazardous / E-Waste collection desk.',
  },
  {
    id: 'fac-ab1',
    name: 'Academic Blocks (AB-I & Wings)',
    zoneType: 'Academic Zone',
    details: 'Lecture halls, CSE labs, and atrium Paper / Plastic / E-Waste stations.',
  },
  {
    id: 'fac-library',
    name: 'Central Library',
    zoneType: 'Academic Resource Zone',
    details: 'Main reading hall porch with dry Paper & Cardboard recycling bins.',
  },
  {
    id: 'fac-hostels',
    name: 'Boys & Girls Hostels',
    zoneType: 'Residential & Mess Zone',
    details: 'Hostel blocks and dining halls with Wet, Dry, Plastic, and Sanitary bins.',
  },
  {
    id: 'fac-sports',
    name: 'Sports Facilities & Grounds',
    zoneType: 'Athletics & Recreation',
    details: 'Campus sports complex and courts with hydration Plastic bottle bins.',
  },
  {
    id: 'fac-canteen',
    name: 'Cafeteria / GD Subway',
    zoneType: 'Food Court',
    details: 'Central food court & GD Subway walkway with Wet & Plastic segregation bins.',
  },
];

export const BIN_CATEGORIES_6: BinCategory6[] = [
  'Wet Waste',
  'Dry Waste',
  'Plastic Waste',
  'Paper Waste',
  'Hazardous Waste',
  'E-Waste',
];

export const WASTE_CATEGORIES: Array<'All' | WasteCategory> = [
  'All',
  'Organic',
  'Plastic',
  'Paper',
  'Cardboard',
  'Glass',
  'Metal',
  'Electronic',
  'Hazardous',
  'Sanitary',
  'Textile',
  'Garden',
  'Construction',
  'Medical',
];

export const THIRTEEN_CATEGORIES: WasteCategory[] = [
  'Organic',
  'Plastic',
  'Paper',
  'Cardboard',
  'Glass',
  'Metal',
  'Electronic',
  'Hazardous',
  'Sanitary',
  'Textile',
  'Garden',
  'Construction',
  'Medical',
];

export interface CategoryMeta {
  label: WasteCategory;
  binStream: string;
  textClass: string;
  accentDotClass: string;
  surfaceClass: string;
  borderClass: string;
  iconKey: string;
  shortRule: string;
}

export const CATEGORY_META: Record<WasteCategory, CategoryMeta> = {
  Organic: {
    label: 'Organic',
    binStream: 'Green Bin (Wet)',
    textClass: 'text-[#39FF88]',
    accentDotClass: 'bg-[#39FF88]',
    surfaceClass: 'bg-[#39FF88]/8',
    borderClass: 'border-[#39FF88]/30',
    iconKey: 'banana',
    shortRule: 'Fruit peels, leftover mess food, and tea leaves loose without plastic bags.',
  },
  Plastic: {
    label: 'Plastic',
    binStream: 'Yellow Plastic / Blue Dry',
    textClass: 'text-[#00D9FF]',
    accentDotClass: 'bg-[#00D9FF]',
    surfaceClass: 'bg-[#00D9FF]/8',
    borderClass: 'border-[#00D9FF]/30',
    iconKey: 'bottle',
    shortRule: 'Empty rinsed PET bottles and containers; keep multi-layer chip bags dry.',
  },
  Paper: {
    label: 'Paper',
    binStream: 'Orange Paper Waste',
    textClass: 'text-sky-300',
    accentDotClass: 'bg-sky-400',
    surfaceClass: 'bg-sky-500/10',
    borderClass: 'border-sky-400/30',
    iconKey: 'paper',
    shortRule: 'Dry notebook sheets and newspapers; soiled or lined cups go to Dry Waste.',
  },
  Cardboard: {
    label: 'Cardboard',
    binStream: 'Orange Paper / Recyclable',
    textClass: 'text-teal-300',
    accentDotClass: 'bg-teal-400',
    surfaceClass: 'bg-teal-500/10',
    borderClass: 'border-teal-400/30',
    iconKey: 'cardboard',
    shortRule: 'Flatten dry boxes; tear off greasy pizza bottoms for Dry Waste.',
  },
  Glass: {
    label: 'Glass',
    binStream: 'Blue Dry (Wrapped)',
    textClass: 'text-cyan-300',
    accentDotClass: 'bg-cyan-400',
    surfaceClass: 'bg-cyan-500/10',
    borderClass: 'border-cyan-400/30',
    iconKey: 'glass',
    shortRule: 'Rinse intact bottles gently; wrap broken glass tightly in newspaper.',
  },
  Metal: {
    label: 'Metal',
    binStream: 'Blue Dry / Recyclable',
    textClass: 'text-indigo-300',
    accentDotClass: 'bg-indigo-400',
    surfaceClass: 'bg-indigo-500/10',
    borderClass: 'border-indigo-400/30',
    iconKey: 'can',
    shortRule: 'Rinse aluminum soda cans, food tins, and clean foil balls.',
  },
  Electronic: {
    label: 'Electronic',
    binStream: 'Purple E-Waste Drop',
    textClass: 'text-purple-300',
    accentDotClass: 'bg-purple-400',
    surfaceClass: 'bg-purple-500/10',
    borderClass: 'border-purple-400/30',
    iconKey: 'cable',
    shortRule: 'USB cables, earphones, mice, and power banks go to Admin Block / AB1.',
  },
  Hazardous: {
    label: 'Hazardous',
    binStream: 'Red Hazardous',
    textClass: 'text-rose-300',
    accentDotClass: 'bg-rose-400',
    surfaceClass: 'bg-rose-500/10',
    borderClass: 'border-rose-400/30',
    iconKey: 'battery',
    shortRule: 'AA/AAA cells, CFL bulbs, and chemicals—keep sealed and hand to Safety Desk.',
  },
  Sanitary: {
    label: 'Sanitary',
    binStream: 'Covered Sanitary',
    textClass: 'text-fuchsia-300',
    accentDotClass: 'bg-fuchsia-400',
    surfaceClass: 'bg-fuchsia-500/10',
    borderClass: 'border-fuchsia-400/30',
    iconKey: 'sanitary',
    shortRule: 'Wrap securely in paper/pouch and place in washroom Sanitary bins—never flush.',
  },
  Textile: {
    label: 'Textile',
    binStream: 'Hostel Textile Drop',
    textClass: 'text-violet-300',
    accentDotClass: 'bg-violet-400',
    surfaceClass: 'bg-violet-500/10',
    borderClass: 'border-violet-400/30',
    iconKey: 'textile',
    shortRule: 'Donate clean wearable garments; bag torn rags for textile recovery.',
  },
  Garden: {
    label: 'Garden',
    binStream: 'Horticulture Pit',
    textClass: 'text-lime-300',
    accentDotClass: 'bg-lime-400',
    surfaceClass: 'bg-lime-500/10',
    borderClass: 'border-lime-400/30',
    iconKey: 'garden',
    shortRule: 'Dry leaves, twigs, and coconut husks go to Horticulture Compost—never burn.',
  },
  Construction: {
    label: 'Construction',
    binStream: 'Estate Civil Yard',
    textClass: 'text-orange-300',
    accentDotClass: 'bg-orange-400',
    surfaceClass: 'bg-orange-500/10',
    borderClass: 'border-orange-400/30',
    iconKey: 'construction',
    shortRule: 'Keep rubble, tiles, and scrap wood out of plastic bins; notify Estate Office.',
  },
  Medical: {
    label: 'Medical',
    binStream: 'Aarogyam Bio-Bin',
    textClass: 'text-red-300',
    accentDotClass: 'bg-red-400',
    surfaceClass: 'bg-red-500/10',
    borderClass: 'border-red-400/30',
    iconKey: 'medical',
    shortRule: 'Expired pills, bandages, and needles go exclusively to Aarogyam Dispensary.',
  },
};

export function getBinPinColor(binCategory: BinCategory6): {
  fill: string;
  label: string;
  colorName: string;
  textClass: string;
  badgeClass: string;
} {
  switch (binCategory) {
    case 'Wet Waste':
      return {
        fill: '#22c55e',
        label: 'Wet Waste',
        colorName: 'Green',
        textClass: 'text-green-400',
        badgeClass: 'border-green-500/40 bg-green-500/15 text-green-300',
      };
    case 'Dry Waste':
      return {
        fill: '#3b82f6',
        label: 'Dry Waste',
        colorName: 'Blue',
        textClass: 'text-blue-400',
        badgeClass: 'border-blue-500/40 bg-blue-500/15 text-blue-300',
      };
    case 'Plastic Waste':
      return {
        fill: '#eab308',
        label: 'Plastic Waste',
        colorName: 'Yellow',
        textClass: 'text-yellow-400',
        badgeClass: 'border-yellow-500/40 bg-yellow-500/15 text-yellow-300',
      };
    case 'Paper Waste':
      return {
        fill: '#f97316',
        label: 'Paper Waste',
        colorName: 'Orange',
        textClass: 'text-orange-400',
        badgeClass: 'border-orange-500/40 bg-orange-500/15 text-orange-300',
      };
    case 'Hazardous Waste':
      return {
        fill: '#ef4444',
        label: 'Hazardous Waste',
        colorName: 'Red',
        textClass: 'text-red-400',
        badgeClass: 'border-red-500/40 bg-red-500/15 text-red-300',
      };
    case 'E-Waste':
      return {
        fill: '#a855f7',
        label: 'E-Waste',
        colorName: 'Purple',
        textClass: 'text-purple-400',
        badgeClass: 'border-purple-500/40 bg-purple-500/15 text-purple-300',
      };
  }
}

export function isAdminVerifiedBin(bin: CampusBin): boolean {
  return bin.verification_status === 'Verified by Admin' && !bin.is_test_data;
}

export function matchesBinCategoryFilter(
  bin: CampusBin,
  filter: 'All' | BinCategory6
): boolean {
  if (filter === 'All') return true;
  const target = filter.toLowerCase();
  if (bin.bin_category.toLowerCase() === target) return true;

  const acceptedLower = bin.accepted_waste_types.map((t) => t.toLowerCase());
  switch (filter) {
    case 'Wet Waste':
      return acceptedLower.some((t) => t === 'organic' || t === 'garden' || t.includes('wet'));
    case 'Dry Waste':
      return acceptedLower.some((t) =>
        ['glass', 'metal', 'sanitary', 'textile', 'construction', 'dry'].includes(t)
      );
    case 'Plastic Waste':
      return acceptedLower.some((t) => t === 'plastic');
    case 'Paper Waste':
      return acceptedLower.some((t) => t === 'paper' || t === 'cardboard');
    case 'Hazardous Waste':
      return acceptedLower.some((t) => t === 'hazardous' || t === 'medical');
    case 'E-Waste':
      return acceptedLower.some((t) => t === 'electronic' || t.includes('e-waste'));
  }
}

export function getNextSuggestionStatus(current: SuggestionStatus): SuggestionStatus {
  if (current === 'Pending') return 'Reviewed';
  if (current === 'Reviewed') return 'Approved';
  return 'Pending';
}
