import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import type {
  AiSummaryCardData,
  BinCategory6,
  BinVerificationStatus,
  CampusBin,
  DatabaseSummary,
  RecyclingPossibility,
  SuggestionStatus,
  UserRole,
  WasteCategory,
  WasteItem,
  WasteSuggestion,
} from '../src/types.ts';

export const GLA_CAMPUS_CENTER = {
  name: 'GLA University, Mathura',
  latitude: 27.605837,
  longitude: 77.594537,
};

export const GLA_CAMPUS_BOUNDS = {
  minLat: 27.6015,
  maxLat: 27.6105,
  minLng: 77.5895,
  maxLng: 77.6005,
};

export function isInsideGlaCampusBounds(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= GLA_CAMPUS_BOUNDS.minLat &&
    lat <= GLA_CAMPUS_BOUNDS.maxLat &&
    lng >= GLA_CAMPUS_BOUNDS.minLng &&
    lng <= GLA_CAMPUS_BOUNDS.maxLng
  );
}

export const ALL_CATEGORIES: WasteCategory[] = [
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

export const DAILY_ECO_TIPS: string[] = [
  'Rinse and crush PET bottles before placing them in campus recycling bins to triple bin capacity.',
  'Never mix grease-soaked pizza trays with clean notebook paper—one oily sheet can spoil a whole paper bale.',
  'Tape over AA/AAA battery terminals before dropping them at the Admin Block or Dispensary e-waste box.',
  'Empty tea leaves and fruit peels loose into Organic bins—avoid tying compostable scraps inside plastic bags.',
  'Keep old lab cables and broken chargers out of hostel dustbins; copper and PVC require authorized e-waste recovery.',
  'Wrap sharp broken glass or ceramic tightly in thick newspaper and label it so housekeeping staff stay safe.',
];

const DB_PATH = path.resolve(process.cwd(), 'ecoguide.db');
const db = new DatabaseSync(DB_PATH);

export function initDatabase(): void {
  const cols = db.prepare("PRAGMA table_info('waste_items')").all() as Array<{ name: string }>;
  const hasRichSchema = cols.some((c) => c.name === 'dustbin_type');

  if (cols.length > 0 && !hasRichSchema) {
    // Upgrade waste_items table cleanly while preserving existing bins and suggestions
    db.exec('DROP TABLE IF EXISTS waste_items;');
  }

  const binCols = db.prepare("PRAGMA table_info('bins')").all() as Array<{ name: string }>;
  const hasUpdatedBinsSchema = binCols.some((c) => c.name === 'location_name');

  if (binCols.length > 0 && !hasUpdatedBinsSchema) {
    db.exec('DROP TABLE IF EXISTS bins;');
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS waste_items (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      dustbin_type TEXT NOT NULL,
      keywords TEXT NOT NULL,
      alternative_names TEXT NOT NULL,
      short_summary TEXT NOT NULL,
      instructions TEXT NOT NULL,
      reuse_suggestions TEXT NOT NULL,
      recycling_possibility TEXT NOT NULL,
      environmental_impact TEXT NOT NULL,
      eco_alternative TEXT NOT NULL,
      warnings TEXT NOT NULL,
      clarification_question TEXT NOT NULL,
      source TEXT NOT NULL,
      verification_status TEXT NOT NULL,
      icon TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS bins (
      id TEXT PRIMARY KEY,
      location_name TEXT NOT NULL,
      campus_area TEXT NOT NULL,
      bin_category TEXT NOT NULL,
      bin_type TEXT NOT NULL DEFAULT 'Dual-Stream Bin',
      accepted_waste_types TEXT NOT NULL,
      accepted_materials TEXT NOT NULL DEFAULT '',
      disposal_instructions TEXT NOT NULL,
      latitude REAL,
      longitude REAL,
      source TEXT NOT NULL,
      verification_status TEXT NOT NULL,
      is_test_data INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS suggestions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL DEFAULT 'Anonymous Campus User',
      role TEXT NOT NULL,
      item_name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      photo TEXT,
      status TEXT NOT NULL DEFAULT 'Pending',
      verification_status TEXT NOT NULL DEFAULT 'Unverified – Pending Review',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  // Non-destructive column migrations if bins table already existed before test-pin fields
  const refreshedBinCols = db.prepare("PRAGMA table_info('bins')").all() as Array<{ name: string }>;
  const binColNames = new Set(refreshedBinCols.map((c) => c.name));
  if (!binColNames.has('bin_type')) {
    db.exec("ALTER TABLE bins ADD COLUMN bin_type TEXT NOT NULL DEFAULT 'Dual-Stream Bin';");
  }
  if (!binColNames.has('accepted_materials')) {
    db.exec("ALTER TABLE bins ADD COLUMN accepted_materials TEXT NOT NULL DEFAULT '';");
  }
  if (!binColNames.has('is_test_data')) {
    db.exec('ALTER TABLE bins ADD COLUMN is_test_data INTEGER NOT NULL DEFAULT 1;');
  }

  const itemCount = (db.prepare('SELECT COUNT(*) AS count FROM waste_items').get() as { count: number }).count;
  if (itemCount === 0) {
    seedWasteItems();
  }

  const binCount = (db.prepare('SELECT COUNT(*) AS count FROM bins').get() as { count: number }).count;
  if (binCount === 0) {
    seedBins();
  } else {
    ensureExtraCampusZones();
  }

  const suggestionCount = (db.prepare('SELECT COUNT(*) AS count FROM suggestions').get() as { count: number }).count;
  if (suggestionCount === 0) {
    seedSuggestions();
  }
}

interface RawSeedItem {
  id: string;
  name: string;
  category: WasteCategory;
  dustbin_type: string;
  keywords: string[];
  alternative_names: string[];
  short_summary: string;
  instructions: string;
  reuse_suggestions: string;
  recycling_possibility: RecyclingPossibility;
  environmental_impact: string;
  eco_alternative: string;
  warnings: string;
  clarification_question?: string;
  icon: string;
}

function defaultDustbinForCategory(cat: WasteCategory): string {
  switch (cat) {
    case 'Organic':
      return 'Green Wet Waste Bin';
    case 'Plastic':
    case 'Paper':
    case 'Cardboard':
    case 'Metal':
      return 'Cyan / Teal Recyclable Bin';
    case 'Glass':
      return 'Teal Glass Bin (or Wrapped Dry Bin if Broken)';
    case 'Electronic':
    case 'Hazardous':
      return 'Red Hazardous / E-Waste Drop';
    case 'Sanitary':
      return 'Covered Washroom Sanitary Bin';
    case 'Textile':
      return 'Hostel Textile / Donation Drop';
    case 'Garden':
      return 'Campus Horticulture Compost Pit';
    case 'Construction':
      return 'Estate Civil Maintenance Yard';
    case 'Medical':
      return 'Aarogyam Yellow Biomedical Bin';
  }
}

function seedWasteItems(): void {
  const sourceLabel = 'Demo Seed – Campus Waste Guidelines';
  const verifiedStatus = 'Verified (Demo Seed)';

  const rawItems: RawSeedItem[] = [
    // 1. Organic
    {
      id: 'banana-peel',
      name: 'Banana Peel',
      category: 'Organic',
      dustbin_type: 'Green Wet Waste Bin',
      keywords: ['fruit', 'peel', 'compost', 'wet waste', 'hostel snack'],
      alternative_names: ['Kela chilka', 'Fruit skin', 'Banana skin'],
      short_summary: 'Place loose into the Green Organic / Wet Waste bin for campus composting.',
      instructions:
        'Remove any small plastic fruit sticker if attached, then drop the banana peel directly into the Green Organic / Wet Waste bin for campus composting.',
      reuse_suggestions: 'Can be chopped for hostel balcony plant compost or natural fertilizer water.',
      recycling_possibility: 'Yes',
      environmental_impact: 'Composting turns peels into nutrient-rich soil instead of landfill methane.',
      eco_alternative: 'Buy unpackaged fresh campus fruit to avoid plastic cling wrap.',
      warnings: 'Do not tie organic fruit peels inside polythene bags before disposing.',
      clarification_question: '',
      icon: 'banana',
    },
    {
      id: 'leftover-mess-food',
      name: 'Leftover Mess Food',
      category: 'Organic',
      dustbin_type: 'Green Wet Waste Bin',
      keywords: ['food', 'rice', 'roti', 'dal', 'plate scrap', 'wet waste'],
      alternative_names: ['Mess plate waste', 'Cooked food scraps', 'Canteen leftovers'],
      short_summary: 'Drain excess curry and scrape food scraps into the Green Wet Waste bin.',
      instructions:
        'Drain watery broth if a liquid trap is available, separate spoons or napkins, and scrape cooked food directly into the Green Organic / Wet Waste bin.',
      reuse_suggestions: 'Take smaller first servings at hostel mess to prevent edible surplus.',
      recycling_possibility: 'Yes',
      environmental_impact: 'Diverting wet food into campus composting cuts methane emissions and odors.',
      eco_alternative: 'Serve portion sizes you can finish cleanly.',
      warnings: 'Keep foil wrappers, wooden stirrers, and plastic sachets out of Organic bins.',
      clarification_question: 'Are foil pouches, tissues, or wooden spoons removed from the food?',
      icon: 'food',
    },
    {
      id: 'tea-leaves-coffee-grounds',
      name: 'Used Tea Leaves & Coffee Grounds',
      category: 'Organic',
      dustbin_type: 'Green Wet Waste Bin',
      keywords: ['chai patti', 'coffee', 'tea bag', 'compost', 'wet waste'],
      alternative_names: ['Chai patti', 'Spent coffee grounds', 'Paper tea bag'],
      short_summary: 'Empty loose tea leaves or plastic-free tea bags into the Organic bin.',
      instructions:
        'Shake excess liquid out and deposit loose tea leaves or paper tea bags (staple removed) into the Green Organic bin.',
      reuse_suggestions: 'Dried coffee grounds work as natural deodorizer or potted plant mulch.',
      recycling_possibility: 'Yes',
      environmental_impact: 'Organic nitrogen-rich leaves enrich campus compost soil.',
      eco_alternative: 'Brew loose-leaf tea in a reusable metal infuser instead of nylon tea bags.',
      warnings: 'Silky pyramid tea bags often contain plastic mesh and belong in Dry Waste.',
      clarification_question: 'Is this loose tea leaf / paper bag, or a silky nylon pyramid tea bag?',
      icon: 'tea',
    },
    {
      id: 'apple-core-citrus',
      name: 'Apple Core & Orange Peels',
      category: 'Organic',
      dustbin_type: 'Green Wet Waste Bin',
      keywords: ['fruit scraps', 'citrus', 'peel', 'wet waste', 'compost'],
      alternative_names: ['Mosambi peel', 'Fruit pulp', 'Core'],
      short_summary: 'Drop fruit cores and citrus peels directly into the Green Organic bin.',
      instructions:
        'Ensure plastic juice straws or cling film are removed, then place fruit cores and peels into the Green Organic bin.',
      reuse_suggestions: 'Citrus peels can simmer into natural room scent or cleaner infusion.',
      recycling_possibility: 'Yes',
      environmental_impact: 'Biodegrades rapidly in aerobic campus compost pits.',
      eco_alternative: 'Eat whole fresh fruit over packaged juice bottles.',
      warnings: 'Avoid tossing whole sealed juice cartons into Organic bins.',
      icon: 'apple',
    },

    // 2. Plastic
    {
      id: 'plastic-water-bottle',
      name: 'Plastic Water Bottle',
      category: 'Plastic',
      dustbin_type: 'Cyan Recyclable Bin',
      keywords: ['pet', 'bottle', 'bisleri', 'water', 'beverage', 'recyclable'],
      alternative_names: ['PET bottle', 'Mineral water bottle', 'Cold drink bottle'],
      short_summary: 'Empty, crush flat, cap on, and place in the Cyan Recyclable bin.',
      instructions:
        'Pour out leftover water, crush the empty PET bottle lengthwise, screw the cap back on, and place it into the Recyclable / Plastic bin.',
      reuse_suggestions: 'Refill cleanly for short-term desk use or DIY self-watering hostel planter.',
      recycling_possibility: 'Yes',
      environmental_impact: 'Unrecycled PET takes 400+ years to fragment into microplastics.',
      eco_alternative: 'Carry a reusable stainless steel water bottle across GLA blocks.',
      warnings: 'Rinse lightly if the bottle contained sugary soda, milk, or energy drink.',
      clarification_question: 'Is the bottle completely empty and free of sugary/dairy residue?',
      icon: 'bottle',
    },
    {
      id: 'milk-curd-pouch',
      name: 'Clean Plastic Milk Pouch',
      category: 'Plastic',
      dustbin_type: 'Cyan Recyclable Bin (or Blue Dry if Unwashed)',
      keywords: ['ldpe', 'milk packet', 'dairy pouch', 'polythene'],
      alternative_names: ['Doodh packet', 'LDPE sachet', 'Curd pouch'],
      short_summary: 'Rinse out dairy residue, dry briefly, and place in the Plastic recycling stream.',
      instructions:
        'Snip open cleanly without detaching tiny plastic corners, rinse inside with water, let drain, and place into the dry Plastic / Recyclable stream.',
      reuse_suggestions: 'Clean thick pouches can line small dry storage bins.',
      recycling_possibility: 'Conditional',
      environmental_impact: 'Clean LDPE film can be pelletized; unwashed dairy film attracts pests.',
      eco_alternative: 'Buy bulk refill dairy packs or glass-bottled milk where available.',
      warnings: 'Unwashed dairy pouches spoil dry recycling loads.',
      clarification_question: 'Has the pouch been rinsed clean of milk or curd residue?',
      icon: 'wrapper',
    },
    {
      id: 'chip-wrapper',
      name: 'Foil-Lined Chip Wrapper',
      category: 'Plastic',
      dustbin_type: 'Blue Dry Waste Bin',
      keywords: ['mlp', 'snack packet', 'lays', 'kurkure', 'biscuit wrapper'],
      alternative_names: ['Multi-layer plastic packet', 'Namkeen pouch', 'Snack wrapper'],
      short_summary: 'Empty crumbs and dispose in the Blue Dry Waste bin (non-PET).',
      instructions:
        'Shake out remaining crumbs and place the dry multi-layer plastic snack packet into the Blue Dry Waste bin.',
      reuse_suggestions: 'Clean flattened packets can be stuffed into eco-brick projects.',
      recycling_possibility: 'No',
      environmental_impact: 'Multi-layer plastic-aluminum laminates persist indefinitely in landfills.',
      eco_alternative: 'Choose canteen snacks served on washable plates or paper cones.',
      warnings: 'Do not mix multi-layer foil pouches with rigid PET bottle recycling.',
      icon: 'wrapper',
    },
    {
      id: 'plastic-food-container',
      name: 'Takeaway Plastic Food Container',
      category: 'Plastic',
      dustbin_type: 'Cyan Recyclable Bin (Clean) / Blue Dry (Greasy)',
      keywords: ['tiffin box', 'pp container', 'takeout', 'canteen box'],
      alternative_names: ['Delivery box', 'PP tub', 'Disposable lunch box'],
      short_summary: 'Scrape food into Organic, wash oil away, and place clean PP tub in Recyclable.',
      instructions:
        'Scrape leftover food into the Organic bin, wash away oil/gravy with water, and place the clean polypropylene container in the Plastic / Recyclable bin.',
      reuse_suggestions: 'Sturdy PP takeaway tubs make great hostel desk organizers or stationery trays.',
      recycling_possibility: 'Conditional',
      environmental_impact: 'Food-stained plastic contaminates recycling batches and gets landfilled.',
      eco_alternative: 'Bring a personal steel tiffin box for canteen or hostel takeaways.',
      warnings: 'Heavily oil-coated containers that cannot be rinsed belong in Blue Dry Waste.',
      clarification_question: 'Is the container washed clean of oil and curry stains?',
      icon: 'container',
    },

    // 3. Paper
    {
      id: 'notebook-paper',
      name: 'Used Notebook Paper',
      category: 'Paper',
      dustbin_type: 'Cyan Recyclable Bin',
      keywords: ['register', 'assignment', 'notes', 'A4 sheet', 'exam copy'],
      alternative_names: ['Rough sheets', 'Lab manual pages', 'Printed A4 paper'],
      short_summary: 'Remove plastic covers or spiral coils and place dry sheets in Paper recycling.',
      instructions:
        'Detach metal spiral rings or laminated plastic covers, keep sheets dry and flat, and place in the Paper / Recyclable bin.',
      reuse_suggestions: 'Use blank backs of single-sided printouts for math scratch work.',
      recycling_possibility: 'Yes',
      environmental_impact: 'Recycling 1 ton of clean paper saves ~17 mature trees and water.',
      eco_alternative: 'Submit digital lab assignments and print double-sided when required.',
      warnings: 'Never include food-stained or wet tissue paper with clean paper.',
      clarification_question: 'Is the paper clean, dry, and free of plastic lamination or spiral bindings?',
      icon: 'paper',
    },
    {
      id: 'newspaper-flyers',
      name: 'Old Newspapers & Campus Flyers',
      category: 'Paper',
      dustbin_type: 'Cyan Recyclable Bin',
      keywords: ['akhbar', 'pamphlet', 'notice', 'brochure', 'magazine'],
      alternative_names: ['Newspaper', 'Event flyer', 'Study printout'],
      short_summary: 'Keep dry and bundle into the Cyan Recyclable collection bin.',
      instructions:
        'Ensure staples or plastic sleeves are removed and place clean, dry newspapers or notices in the Paper / Recyclable bin.',
      reuse_suggestions: 'Ideal for wrapping sharp broken glass safely or lining hostel shelves.',
      recycling_possibility: 'Yes',
      environmental_impact: 'High-grade newsprint repulps efficiently with lower energy than virgin pulp.',
      eco_alternative: 'Share campus event notices via QR posters and digital boards.',
      warnings: 'Glossy plastic-laminated posters belong in Dry Waste rather than paper pulp.',
      icon: 'paper',
    },
    {
      id: 'paper-coffee-cup',
      name: 'Disposable Paper Coffee Cup',
      category: 'Paper',
      dustbin_type: 'Blue Dry Waste Bin',
      keywords: ['chai cup', 'coffee', 'canteen cup', 'lined paper'],
      alternative_names: ['Tea paper cup', 'Takeaway hot cup'],
      short_summary: 'Empty liquid, separate plastic lid, and place PE-lined cup in Blue Dry Waste.',
      instructions:
        'Empty remaining tea or coffee into a drain, remove any clean plastic lid for Plastic recycling, and place the PE-lined paper cup in the Blue Dry bin.',
      reuse_suggestions: 'Rinse and reuse as a temporary seedling cup for campus gardening.',
      recycling_possibility: 'No',
      environmental_impact: 'Polyethylene inner moisture lining prevents standard paper repulping.',
      eco_alternative: 'Use a reusable steel tumbler or ceramic mug at campus chai stalls.',
      warnings: 'Do not place liquid-filled or plastic-lined cups inside clean Paper recycling.',
      icon: 'cup',
    },

    // 4. Cardboard
    {
      id: 'clean-delivery-carton',
      name: 'Clean Corrugated Delivery Box',
      category: 'Cardboard',
      dustbin_type: 'Cyan Recyclable Bin',
      keywords: ['amazon box', 'parcel', 'flipkart carton', 'packing box'],
      alternative_names: ['Shipping carton', 'Corrugated box', 'Parcel cardboard'],
      short_summary: 'Flatten the dry box, remove packing tape, and place in Cardboard recycling.',
      instructions:
        'Remove bubble wrap and thick plastic tape, flatten the corrugated cardboard box completely, and place beside or inside the Recyclable bin.',
      reuse_suggestions: 'Reuse sturdy cartons for hostel semester packing and book storage.',
      recycling_possibility: 'Yes',
      environmental_impact: 'Corrugated fibers can be recycled 5–7 times, cutting deforestation.',
      eco_alternative: 'Consolidate online orders to minimize single-item shipping boxes.',
      warnings: 'Keep dry; rain-soaked cardboard loses fiber strength.',
      clarification_question: 'Is the cardboard box dry and free of food grease or packing foam?',
      icon: 'cardboard',
    },
    {
      id: 'greasy-pizza-box',
      name: 'Greasy Pizza Box',
      category: 'Cardboard',
      dustbin_type: 'Blue Dry Waste Bin (Clean Top Lid -> Recyclable)',
      keywords: ['pizza', 'oil stain', 'canteen', 'gd subway', 'contaminated cardboard'],
      alternative_names: ['Soiled pizza carton', 'Cheesy pizza box'],
      short_summary: 'Tear off clean top lid for recycling; place grease-soaked bottom in Dry Waste.',
      instructions:
        'Separate the clean, oil-free top lid for Cardboard recycling, and place the cheese- or oil-soaked bottom half into the Blue Dry Waste bin.',
      reuse_suggestions: 'Clean cardboard lids work well as painting palettes or under-desk pads.',
      recycling_possibility: 'Conditional',
      environmental_impact: 'Cooking oil separates cardboard fibers in water and ruins entire paper bales.',
      eco_alternative: 'Dine in at GD Subway or campus canteen on reusable trays.',
      warnings: 'Oil ruins paper recycling—never put grease-soaked cardboard in Recyclable.',
      clarification_question: 'Is part of the lid clean and grease-free, or is the entire box oil-stained?',
      icon: 'pizza-box',
    },
    {
      id: 'cereal-medicine-carton',
      name: 'Dry Paperboard Product Box',
      category: 'Cardboard',
      dustbin_type: 'Cyan Recyclable Bin',
      keywords: ['toothpaste box', 'biscuit box', 'thin cardboard', 'carton'],
      alternative_names: ['Folding carton', 'Shoe box', 'Dry goods box'],
      short_summary: 'Flatten dry paperboard cartons and place in Cardboard / Recyclable bins.',
      instructions:
        'Empty any inner foil bags or plastic trays, flatten the paperboard box, and place in the Recyclable / Cardboard stream.',
      reuse_suggestions: 'Cut into desk drawer dividers or flashcard stock.',
      recycling_possibility: 'Yes',
      environmental_impact: 'Reduces landfill volume when flattened and kept dry.',
      eco_alternative: 'Prefer larger refill packs to cut outer carton waste.',
      warnings: 'Remove inner plastic blister packs before recycling the outer carton.',
      icon: 'cardboard',
    },

    // 5. Glass
    {
      id: 'glass-beverage-bottle',
      name: 'Intact Glass Juice Bottle',
      category: 'Glass',
      dustbin_type: 'Teal Glass / Recyclable Bin',
      keywords: ['kach', 'glass jar', 'sauce bottle', 'jar'],
      alternative_names: ['Jam jar', 'Glass cold coffee bottle', 'Sauce bottle'],
      short_summary: 'Rinse clean, remove metal lid, and place gently in Glass / Recyclable bin.',
      instructions:
        'Empty and rinse the glass bottle or jar, separate any metal cap, and place gently into the Glass / Recyclable collection point without shattering.',
      reuse_suggestions: 'Great for storing dry snacks, coffee, or desk stationery in hostel rooms.',
      recycling_possibility: 'Yes',
      environmental_impact: 'Glass is 100% endlessly recyclable without quality loss.',
      eco_alternative: 'Reuse glass jars before discarding.',
      warnings: 'Never throw intact glass forcefully where it may shatter and injure collectors.',
      clarification_question: 'Is the glass bottle intact, or is it cracked/shattered?',
      icon: 'glass',
    },
    {
      id: 'broken-drinking-glass',
      name: 'Broken Glass Tumbler',
      category: 'Glass',
      dustbin_type: 'Blue Dry Waste Bin (Wrapped & Labelled)',
      keywords: ['shattered glass', 'sharp', 'broken mirror', 'shards'],
      alternative_names: ['Broken glass shards', 'Cracked tumbler'],
      short_summary: 'Wrap tightly in thick newspaper, label "Broken Glass", and place in Dry bin.',
      instructions:
        'Sweep fragments with dustpan (never bare hands), wrap in multiple layers of newspaper or cardboard, tape shut, mark "Sharp Glass", and place in Dry Waste.',
      reuse_suggestions: 'Do not attempt to reuse cracked drinking glass.',
      recycling_possibility: 'No',
      environmental_impact: 'Safe containment prevents worker injuries and keeps sorting streams clean.',
      eco_alternative: 'Use stainless steel or tempered tumblers in hostel rooms.',
      warnings: 'Loose glass shards cause severe injuries to housekeeping staff; never mix with loose paper.',
      icon: 'glass',
    },
    {
      id: 'empty-jam-pickle-jar',
      name: 'Empty Glass Pickle or Jam Jar',
      category: 'Glass',
      dustbin_type: 'Teal Glass / Recyclable Bin',
      keywords: ['glass container', 'jar', 'pickle', 'food jar'],
      alternative_names: ['Achar jar', 'Glass storage jar'],
      short_summary: 'Wash oil/sugar residue, keep metal lid separate, and recycle in Glass stream.',
      instructions:
        'Wash with warm water to remove sticky jam or oil, dry briefly, and place in the Glass / Recyclable bin.',
      reuse_suggestions: 'Wash thoroughly and reuse as a hostel spice or brush holder.',
      recycling_possibility: 'Yes',
      environmental_impact: 'Recycling glass saves up to 30% furnace energy compared to raw sand melting.',
      eco_alternative: 'Refill glass jars at bulk stores.',
      warnings: 'Do not include Pyrex/borosilicate lab glassware in standard bottle recycling.',
      icon: 'glass',
    },

    // 6. Metal
    {
      id: 'aluminum-soda-can',
      name: 'Aluminum Soda Can',
      category: 'Metal',
      dustbin_type: 'Cyan Recyclable Bin',
      keywords: ['cold drink can', 'tin', 'coke can', 'aluminum', 'recyclable'],
      alternative_names: ['Beverage can', 'Soft drink tin', 'Energy drink can'],
      short_summary: 'Empty, rinse lightly, and drop into the Cyan Recyclable / Metal bin.',
      instructions:
        'Pour out remaining drink, rinse quickly, keep the pull-tab attached, and place the aluminum can into the Recyclable / Metal bin.',
      reuse_suggestions: 'DIY pen holder if cut edge is safely folded smooth.',
      recycling_possibility: 'Yes',
      environmental_impact: 'Recycling aluminum uses 95% less energy than mining virgin bauxite ore.',
      eco_alternative: 'Choose refillable glass bottles or fresh canteen beverages.',
      warnings: 'Avoid jagged torn edges on opened cans.',
      icon: 'can',
    },
    {
      id: 'clean-aluminum-foil',
      name: 'Clean Aluminum Foil Wrap',
      category: 'Metal',
      dustbin_type: 'Cyan Recyclable (Clean) / Blue Dry (Food-Soiled)',
      keywords: ['silver foil', 'roti wrap', 'foil ball', 'metal'],
      alternative_names: ['Food foil', 'Aluminum tray', 'Foil container'],
      short_summary: 'Wipe clean of food, ball up tightly, and place in Metal recycling.',
      instructions:
        'Scrape away food crumbs, rinse if lightly soiled, scrunch clean foil into a tennis-ball-sized sphere so sorting machines catch it, and recycle.',
      reuse_suggestions: 'Wipe dry clean foil sheets and reuse for wrapping dry rotis.',
      recycling_possibility: 'Conditional',
      environmental_impact: 'Flat tiny foil shreds get lost in sorting; balling clean foil enables recovery.',
      eco_alternative: 'Wrap rotis in reusable cotton cloth or stainless steel tiffin boxes.',
      warnings: 'Heavily cheese- or curry-soaked foil belongs in Blue Dry Waste.',
      clarification_question: 'Is the foil wiped clean of curry/oil, or heavily food-soiled?',
      icon: 'can',
    },
    {
      id: 'steel-food-tin',
      name: 'Empty Metal Tin Can',
      category: 'Metal',
      dustbin_type: 'Cyan Recyclable Bin',
      keywords: ['tin can', 'steel', 'condensed milk tin', 'metal container'],
      alternative_names: ['Steel can', 'Food tin'],
      short_summary: 'Rinse empty food tins, tuck sharp lid inside, and place in Metal recycling.',
      instructions:
        'Wash out remaining contents, bend or tuck any detached sharp lid safely inside the tin, and deposit into the Metal / Recyclable bin.',
      reuse_suggestions: 'Clean tin cans make durable desk organizers or small succulent pots.',
      recycling_possibility: 'Yes',
      environmental_impact: 'Steel is magnetically separated and endlessly recyclable.',
      eco_alternative: 'Buy fresh ingredients over tinned goods when possible.',
      warnings: 'Pressurized aerosol cans with leftover propellant belong in Hazardous, not Metal.',
      icon: 'can',
    },

    // 7. Electronic
    {
      id: 'broken-usb-cable',
      name: 'Broken USB Charging Cable',
      category: 'Electronic',
      dustbin_type: 'Red Hazardous / E-Waste Drop',
      keywords: ['wire', 'charger', 'data cable', 'e-waste', 'copper'],
      alternative_names: ['Damaged phone wire', 'Frayed USB cord', 'Type-C cable'],
      short_summary: 'Coil neatly and drop at the Admin Block or AB1 E-Waste box.',
      instructions:
        'Coil the frayed cable securely and deposit it inside the designated Red E-Waste / Hazardous drop box near Admin Block or AB1.',
      reuse_suggestions: 'Keep intact power bricks even if the detachable USB cable breaks.',
      recycling_possibility: 'Yes',
      environmental_impact: 'Recovers valuable copper while preventing toxic PVC/lead burning.',
      eco_alternative: 'Use braided strain-relieved cables to extend lifespan.',
      warnings: 'Never throw copper/PVC cables into hostel Wet or Dry trash.',
      icon: 'cable',
    },
    {
      id: 'old-earphones-mouse',
      name: 'Dead Wired Earphones or Computer Mouse',
      category: 'Electronic',
      dustbin_type: 'Red Hazardous / E-Waste Drop',
      keywords: ['headphones', 'mouse', 'peripheral', 'e-waste', 'gadget'],
      alternative_names: ['Broken headphones', 'Faulty mouse', 'Keyboard'],
      short_summary: 'Drop faulty small IT peripherals at the Admin Block E-Waste collection desk.',
      instructions:
        'Wrap cables neatly and deposit broken earphones, mice, or keyboards at the campus E-Waste drop point in Admin Block or AB1.',
      reuse_suggestions: 'Check if campus electronics club can salvage working switches or speakers.',
      recycling_possibility: 'Yes',
      environmental_impact: 'Circuit boards contain solder lead and brominated flame retardants.',
      eco_alternative: 'Repair loose jacks or buy modular wired peripherals.',
      warnings: 'Never discard electronic gadgets in general hostel dustbins.',
      icon: 'electronic',
    },
    {
      id: 'dead-power-bank',
      name: 'Swollen or Dead Power Bank',
      category: 'Electronic',
      dustbin_type: 'Red Hazardous / E-Waste Drop (Safety Desk)',
      keywords: ['lithium', 'charger', 'powerbank', 'battery pack', 'e-waste'],
      alternative_names: ['Portable charger', 'Laptop battery pack'],
      short_summary: 'Do NOT crush or bin; hand over to Admin Block E-Waste / Lab Safety Desk.',
      instructions:
        'Keep the dead or swollen power bank upright in a dry bag, tape exposed ports, and hand directly to the Admin Block E-Waste / Safety Desk.',
      reuse_suggestions: 'Never attempt to pry open swollen lithium cells.',
      recycling_possibility: 'Yes',
      environmental_impact: 'Lithium and cobalt recovery reduces mining and prevents thermal fires.',
      eco_alternative: 'Charge devices using genuine adapters to preserve battery health.',
      warnings: 'Punctured lithium-ion cells can ignite violently—never put in dustbins or compactors.',
      icon: 'battery',
    },

    // 8. Hazardous
    {
      id: 'aa-battery',
      name: 'Used AA / AAA Battery',
      category: 'Hazardous',
      dustbin_type: 'Red Hazardous / E-Waste Drop',
      keywords: ['cell', 'duracell', 'remote battery', 'toxic', 'heavy metal'],
      alternative_names: ['Dry cell', 'Pencil cell', 'Button cell'],
      short_summary: 'Tape terminals and deposit at the Red Hazardous / E-Waste station.',
      instructions:
        'Cover positive and negative battery ends with adhesive tape and deposit in the Red Hazardous / E-Waste bin at Admin Block or Dispensary.',
      reuse_suggestions: 'Cannot be reused once depleted; switch to rechargeable NiMH cells.',
      recycling_possibility: 'Yes',
      environmental_impact: 'Prevents toxic zinc, manganese, and heavy metals from leaching into groundwater.',
      eco_alternative: 'Use rechargeable AA/AAA NiMH batteries for calculators and remotes.',
      warnings: 'Never burn or discard cells in regular Wet or Dry bins.',
      icon: 'battery',
    },
    {
      id: 'expired-spray-paint-cleaner',
      name: 'Chemical Cleaner or Aerosol Bottle',
      category: 'Hazardous',
      dustbin_type: 'Red Hazardous Collection (Housekeeping Desk)',
      keywords: ['bleach', 'acid', 'paint', 'spray can', 'solvent', 'toxic'],
      alternative_names: ['Toilet cleaner bottle', 'Insecticide spray', 'Lab solvent'],
      short_summary: 'Keep sealed in original container and hand to Housekeeping Hazardous collection.',
      instructions:
        'Tighten the cap on the original labelled bottle without mixing chemicals, and turn it in to the Housekeeping Supervisor or Admin Block safety desk.',
      reuse_suggestions: 'Use up remaining household cleaner safely or share with hostel block.',
      recycling_possibility: 'No',
      environmental_impact: 'Prevents chemical burns to staff and toxic runoff in campus drains.',
      eco_alternative: 'Choose biodegradable plant-based cleaners.',
      warnings: 'Never puncture aerosol cans or pour concentrated solvents into hostel drains.',
      icon: 'hazardous',
    },
    {
      id: 'cfl-tube-light',
      name: 'Fused CFL Bulb or Fluorescent Tube',
      category: 'Hazardous',
      dustbin_type: 'Red Hazardous Collection (Maintenance Desk)',
      keywords: ['mercury', 'tube light', 'bulb', 'cfl', 'lamp'],
      alternative_names: ['CFL lamp', 'Tubelight', 'Mercury bulb'],
      short_summary: 'Place unbroken in original sleeve and hand to Campus Maintenance / Admin Block.',
      instructions:
        'Slip the fused CFL or tube into a cardboard sleeve so it does not break, and hand over to Hostel Maintenance or Admin Block Hazardous collection.',
      reuse_suggestions: 'Replace with long-life mercury-free LED bulbs.',
      recycling_possibility: 'Yes',
      environmental_impact: 'Each CFL holds trace mercury that vaporizes if shattered.',
      eco_alternative: 'Switch hostel desk lamps to energy-efficient LED bulbs.',
      warnings: 'If a CFL breaks, ventilate the room for 15 minutes before sweeping with damp paper.',
      icon: 'hazardous',
    },

    // 9. Sanitary
    {
      id: 'sanitary-pad-diaper',
      name: 'Used Sanitary Napkin',
      category: 'Sanitary',
      dustbin_type: 'Covered Washroom Sanitary Bin',
      keywords: ['hygiene', 'pad', 'washroom', 'bio-sanitary', 'wrap'],
      alternative_names: ['Menstrual pad', 'Sanitary waste', 'Tampon'],
      short_summary: 'Wrap in newspaper or disposal bag and place in washroom Sanitary bin.',
      instructions:
        'Fold and wrap securely in paper or a biodegradable disposal pouch, then place inside the covered washroom Sanitary disposal bin or incinerator unit.',
      reuse_suggestions: 'Single-use sanitary items cannot be reused.',
      recycling_possibility: 'No',
      environmental_impact: 'Proper containment prevents sewage blockages and hygienic exposure.',
      eco_alternative: 'Consider medical-grade reusable menstrual cups or cloth pads.',
      warnings: 'Never flush sanitary pads down campus toilets—they cause severe plumbing blockages.',
      icon: 'sanitary',
    },
    {
      id: 'wet-wipes-tissues',
      name: 'Soiled Facial Tissues & Wet Wipes',
      category: 'Sanitary',
      dustbin_type: 'Covered Sanitary / Blue Dry Bin',
      keywords: ['napkin', 'tissue', 'wipe', 'nose tissue', 'hygiene'],
      alternative_names: ['Paper tissue', 'Cleaning wipe', 'Sanitizing wipe'],
      short_summary: 'Dispose of used tissues and synthetic wet wipes in covered Dry / Sanitary bin.',
      instructions:
        'Place soiled paper tissues and polyester wet wipes into a lined Dry / Sanitary washroom bin rather than Paper recycling.',
      reuse_suggestions: 'Single-use hygienic wipes cannot be reused.',
      recycling_possibility: 'No',
      environmental_impact: 'Synthetic wipes contain plastic microfibers that clog pipes and persist in water.',
      eco_alternative: 'Carry a washable cotton handkerchief instead of disposable tissues.',
      warnings: 'Wet wipes contain plastic fibers and must never be flushed.',
      icon: 'sanitary',
    },

    // 10. Textile
    {
      id: 'worn-cotton-tshirt',
      name: 'Torn or Unusable Cotton T-Shirt',
      category: 'Textile',
      dustbin_type: 'Hostel Textile / Donation Drop',
      keywords: ['clothes', 'rag', 'fabric', 'hostel cloth', 'apparel'],
      alternative_names: ['Old shirt', 'Torn jeans', 'Worn hostel clothes'],
      short_summary: 'Donate wearable clothes cleanly; send torn fabric to Hostel Textile drop.',
      instructions:
        'Wash clean before sorting: donate wearable garments to campus NGO drives, or bag torn non-wearable rags for Hostel Textile reuse/recycling.',
      reuse_suggestions: 'Cut worn cotton shirts into reusable hostel room dusting cloths.',
      recycling_possibility: 'Conditional',
      environmental_impact: 'Textile manufacturing consumes massive water; reuse cuts fast-fashion waste.',
      eco_alternative: 'Mend minor tears and swap/donate clean clothes at semester end.',
      warnings: 'Keep damp or moldy clothes separate so they do not ruin dry donation bags.',
      clarification_question: 'Is the garment clean and wearable for donation, or torn/stained?',
      icon: 'textile',
    },
    {
      id: 'old-canvas-shoes',
      name: 'Worn-Out Sports Shoes or Socks',
      category: 'Textile',
      dustbin_type: 'Hostel Textile Drop / Blue Dry Bin',
      keywords: ['sneakers', 'footwear', 'socks', 'rubber sole'],
      alternative_names: ['Old sneakers', 'Torn socks', 'Canvas shoes'],
      short_summary: 'Tie pairs together if wearable for donation; otherwise place in Dry / Textile.',
      instructions:
        'Clean mud off wearable footwear and tie laces together for campus charity collection; unusable torn shoes go into Dry / Textile recovery.',
      reuse_suggestions: 'Donate gently used shoes during winter campus drives.',
      recycling_possibility: 'No',
      environmental_impact: 'Mixed foam-rubber soles rarely recycle locally, so extending wear is best.',
      eco_alternative: 'Re-sole or mend durable canvas shoes before replacing.',
      warnings: 'Do not toss muddy wet shoes into paper or plastic recycling bins.',
      icon: 'textile',
    },

    // 11. Garden
    {
      id: 'dry-fallen-leaves',
      name: 'Dry Fallen Leaves & Twigs',
      category: 'Garden',
      dustbin_type: 'Campus Horticulture Compost Pit',
      keywords: ['neem leaves', 'twigs', 'lawn clippings', 'mulch', 'compost'],
      alternative_names: ['Garden trimmings', 'Dried leaves', 'Tree twigs'],
      short_summary: 'Collect loose for Campus Horticulture Compost Pit—never burn leaves.',
      instructions:
        'Gather fallen leaves, grass trimmings, and small twigs free of plastic litter and deliver to the campus Horticulture Compost Pit or Green Garden heap.',
      reuse_suggestions: 'Makes ideal brown carbon mulch for campus flower beds.',
      recycling_possibility: 'Yes',
      environmental_impact: 'Composting leaves restores topsoil carbon instead of creating toxic smoke.',
      eco_alternative: 'Leave thin leaf mulch under campus trees to retain soil moisture.',
      warnings: 'Never burn dry leaves on campus—leaf burning creates toxic PM2.5 smoke.',
      icon: 'garden',
    },
    {
      id: 'coconut-shell-husk',
      name: 'Green Coconut Shell (Nariyal)',
      category: 'Garden',
      dustbin_type: 'Campus Horticulture / Woody Compost Pit',
      keywords: ['coconut', 'husk', 'woody', 'slow compost'],
      alternative_names: ['Nariyal shell', 'Coconut husk', 'Woody plant waste'],
      short_summary: 'Separate from soft kitchen scraps and route to Garden/Woody shredder pit.',
      instructions:
        'Drain leftover water, remove plastic straws, and place tough coconut husks into the Garden / Woody biomass pile rather than kitchen composters.',
      reuse_suggestions: 'Hard inner coconut shells can be sanded into desk bowls or planter cups.',
      recycling_possibility: 'Yes',
      environmental_impact: 'Shredded coir fiber retains water in campus nursery beds.',
      eco_alternative: 'Drink without single-use plastic straws.',
      warnings: 'Hard coconut shells jam indoor food-waste shredders if mixed with soft Organic waste.',
      icon: 'garden',
    },

    // 12. Construction
    {
      id: 'broken-ceramic-tile-brick',
      name: 'Broken Ceramic Tile or Concrete Rubble',
      category: 'Construction',
      dustbin_type: 'Estate Civil Maintenance Yard (C&D)',
      keywords: ['malba', 'bricks', 'cement', 'plaster', 'renovation'],
      alternative_names: ['C&D debris', 'Brick pieces', 'Broken floor tile'],
      short_summary: 'Keep out of dustbins; report to Campus Estate / Civil Maintenance for C&D collection.',
      instructions:
        'Do not place heavy bricks, tile shards, or cement chunks into plastic campus bins. Stack neatly in a corner and notify Campus Estate Maintenance.',
      reuse_suggestions: 'Clean crushed brick aggregate can fill campus pathway sub-bases.',
      recycling_possibility: 'Conditional',
      environmental_impact: 'Proper C&D recovery prevents illegal dumping and dust pollution.',
      eco_alternative: 'Reuse intact spare tiles for minor hostel repairs.',
      warnings: 'Heavy rubble tears bin liners and damages housekeeping trolleys.',
      icon: 'construction',
    },
    {
      id: 'scrap-wood-plywood',
      name: 'Scrap Plywood & Broken Wooden Plank',
      category: 'Construction',
      dustbin_type: 'Estate Civil / Carpentry Yard',
      keywords: ['timber', 'carpentry', 'nails', 'plywood', 'furniture scrap'],
      alternative_names: ['Wooden plank', 'Broken desk wood', 'Timber offcut'],
      short_summary: 'Bend protruding nails flat and route via Campus Estate Maintenance.',
      instructions:
        'Hammer down or remove exposed rusty nails for safety, then hand over scrap timber or broken furniture planks to the Estate Carpentry Yard.',
      reuse_suggestions: 'Clean wood offcuts can be repurposed for lab project stands.',
      recycling_possibility: 'Conditional',
      environmental_impact: 'Reclaiming timber saves fresh wood and keeps nails out of trash.',
      eco_alternative: 'Repair loose desk joints promptly instead of discarding furniture.',
      warnings: 'Exposed nails on scrap wood pose serious puncture hazards.',
      icon: 'construction',
    },

    // 13. Medical
    {
      id: 'expired-tablets-blister',
      name: 'Expired Medicines & Blister Strips',
      category: 'Medical',
      dustbin_type: 'Aarogyam Medical Take-Back Box',
      keywords: ['pills', 'tablets', 'syrup', 'pharmacy', 'aarogyam'],
      alternative_names: ['Expired pills', 'Medicine strip', 'Cough syrup bottle'],
      short_summary: 'Return expired medicines to Aarogyam Campus Dispensary take-back box.',
      instructions:
        'Keep expired tablets in their original blister strips or bottles and drop them at the Aarogyam Dispensary Medical Take-Back counter.',
      reuse_suggestions: 'Never reuse or share expired medications.',
      recycling_possibility: 'No',
      environmental_impact: 'Prevents active pharmaceuticals and antibiotics from entering local groundwater.',
      eco_alternative: 'Buy only prescribed quantities and check expiry dates quarterly.',
      warnings: 'Never flush antibiotics or prescription pills into drains.',
      icon: 'medical',
    },
    {
      id: 'used-bandage-cotton',
      name: 'Used Bandage, Gauze & Medical Swab',
      category: 'Medical',
      dustbin_type: 'Aarogyam Yellow Biomedical Bin',
      keywords: ['dressing', 'blood', 'first aid', 'biohazard', 'dispensary'],
      alternative_names: ['First aid dressing', 'Used cotton swab', 'Medical mask'],
      short_summary: 'Dispose exclusively in the Yellow Biomedical / Dispensary bin at Aarogyam.',
      instructions:
        'Place blood-stained bandages, dressings, or clinic swabs inside the lined Biomedical Waste bin at the Aarogyam Campus Dispensary.',
      reuse_suggestions: 'Single-use clinical dressings must never be reused.',
      recycling_possibility: 'No',
      environmental_impact: 'Authorized biomedical incineration prevents pathogen transmission.',
      eco_alternative: 'Use washable cloth wraps only for non-bleeding outer support.',
      warnings: 'Bio-contaminated dressings must never enter hostel Dry Waste or Paper bins.',
      icon: 'medical',
    },
    {
      id: 'syringe-needle-lancet',
      name: 'Used Insulin Syringe or Lancet',
      category: 'Medical',
      dustbin_type: 'Aarogyam Puncture-Proof Sharps Container',
      keywords: ['sharp', 'needle', 'injection', 'puncture', 'clinical'],
      alternative_names: ['Medical needle', 'Injection syringe', 'Blood lancet'],
      short_summary: 'Place in a rigid puncture-proof container and hand directly to Aarogyam Dispensary.',
      instructions:
        'Do not recap loosely or drop into plastic bags; seal needles inside a rigid puncture-proof bottle/sharps box and hand to Aarogyam Dispensary staff.',
      reuse_suggestions: 'Needles and syringes are strictly single-use.',
      recycling_possibility: 'No',
      environmental_impact: 'Locked sharps containers protect housekeeping and waste handlers from blood-borne infection.',
      eco_alternative: 'Ask Aarogyam Dispensary for a personal mini sharps container if self-injecting.',
      warnings: 'Loose needles in regular trash pose critical needle-stick infection risks.',
      icon: 'medical',
    },
  ];

  const stmt = db.prepare(`
    INSERT INTO waste_items (
      id, name, category, dustbin_type, keywords, alternative_names,
      short_summary, instructions, reuse_suggestions, recycling_possibility,
      environmental_impact, eco_alternative, warnings, clarification_question,
      source, verification_status, icon
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (const item of rawItems) {
    stmt.run(
      item.id,
      item.name,
      item.category,
      item.dustbin_type || defaultDustbinForCategory(item.category),
      JSON.stringify(item.keywords),
      JSON.stringify(item.alternative_names),
      item.short_summary,
      item.instructions,
      item.reuse_suggestions,
      item.recycling_possibility,
      item.environmental_impact,
      item.eco_alternative,
      item.warnings,
      item.clarification_question ?? '',
      sourceLabel,
      verifiedStatus,
      item.icon
    );
  }
}

const DEFAULT_CAMPUS_ZONES: Array<{
  id: string;
  location_name: string;
  campus_area: string;
  bin_category: BinCategory6;
  bin_type: string;
  accepted_waste_types: WasteCategory[];
  accepted_materials: string;
  disposal_instructions: string;
  latitude: number;
  longitude: number;
}> = [
  {
    id: 'bin-main-gate',
    location_name: 'Main University Gate',
    campus_area: 'NH-19 Campus Entry & Security Plaza',
    bin_category: 'Dry Waste',
    bin_type: 'Blue Dry Waste Bin',
    accepted_waste_types: ['Sanitary', 'Textile', 'Construction'],
    accepted_materials:
      'Snack wrappers, non-recyclable dry packaging, wrapped sanitary waste, dry textile scraps',
    disposal_instructions:
      'Keep visitor snack wrappers and dry non-recyclable packaging in the Blue Dry Waste bin near the Main Gate security booth.',
    latitude: 27.6026,
    longitude: 77.5944,
  },
  {
    id: 'bin-canteen',
    location_name: 'GLA Canteen / GD Subway',
    campus_area: 'Central Food Court & GD Subway Walkway',
    bin_category: 'Wet Waste',
    bin_type: 'Green Compostable Wet Bin',
    accepted_waste_types: ['Organic', 'Garden'],
    accepted_materials:
      'Fruit peels, leftover mess food, tea leaves, coffee grounds, dry garden trimmings',
    disposal_instructions:
      'Empty leftover mess food and fruit peels loose into the Green Wet Waste bin without polythene bags.',
    latitude: 27.6057,
    longitude: 77.5964,
  },
  {
    id: 'bin-ab1',
    location_name: 'AB1 – Academic Block I',
    campus_area: 'AB1 Ground Floor Atrium & East Stairwell',
    bin_category: 'E-Waste',
    bin_type: 'Purple E-Waste Drop Box',
    accepted_waste_types: ['Electronic'],
    accepted_materials:
      'USB cables, broken earphones, mice, keyboards, dead power banks, small PC lab scrap',
    disposal_instructions:
      'Coil frayed USB cables, broken earphones, and mice into the Purple E-Waste box; dry bottles and paper go in adjacent bins.',
    latitude: 27.6054,
    longitude: 77.5934,
  },
  {
    id: 'bin-library',
    location_name: 'Central Library',
    campus_area: 'Central Library Main Entrance Porch',
    bin_category: 'Paper Waste',
    bin_type: 'Orange Paper Recycling Bin',
    accepted_waste_types: ['Paper', 'Cardboard'],
    accepted_materials:
      'Clean notebook sheets, printed assignments, newspapers, flattened cardboard cartons',
    disposal_instructions:
      'Keep assignment sheets, newspapers, and flattened cartons dry inside the Orange Paper Waste bin; lined coffee cups belong in Dry Waste.',
    latitude: 27.6061,
    longitude: 77.5951,
  },
  {
    id: 'bin-boys-hostel',
    location_name: 'Boys Hostel Wings',
    campus_area: 'Boys Hostel Courtyard & Mess Exit',
    bin_category: 'Dry Waste',
    bin_type: 'Blue Dry & Glass/Metal Bin',
    accepted_waste_types: ['Glass', 'Metal', 'Sanitary', 'Textile'],
    accepted_materials:
      'Rinsed aluminum cans, tin lids, newspaper-wrapped glass shards, dry wrappers, old textiles',
    disposal_instructions:
      'Deposit clean dry wrappers, wrapped broken glass, and rinsed cans in the Blue Dry Waste stream; place mess scraps in Green Wet Waste.',
    latitude: 27.6079,
    longitude: 77.5924,
  },
  {
    id: 'bin-girls-hostel',
    location_name: 'Girls Hostel',
    campus_area: 'Girls Hostel Main Gate & Mess Bay',
    bin_category: 'Plastic Waste',
    bin_type: 'Yellow Plastic Recycling Bin',
    accepted_waste_types: ['Plastic'],
    accepted_materials:
      'Empty & crushed PET water bottles, rinsed HDPE containers, clean plastic tubs',
    disposal_instructions:
      'Empty and crush clean PET water bottles before dropping into the Yellow Plastic Waste bin; keep sanitary items wrapped in washroom bins.',
    latitude: 27.6081,
    longitude: 77.5968,
  },
  {
    id: 'bin-sports',
    location_name: 'Sports Complex',
    campus_area: 'University Cricket & Athletics Ground Pavilion',
    bin_category: 'Plastic Waste',
    bin_type: 'Yellow Hydration Plastic & Can Bin',
    accepted_waste_types: ['Plastic', 'Metal'],
    accepted_materials:
      'Crushed sports drink PET bottles, rinsed aluminum beverage cans, clean plastic cups',
    disposal_instructions:
      'Empty and crush sports hydration PET bottles into the Yellow Plastic Waste bin; keep fruit peels in Wet Waste.',
    latitude: 27.6089,
    longitude: 77.5945,
  },
  {
    id: 'bin-admin',
    location_name: 'Admin Block',
    campus_area: 'Administrative Block Reception & Safety Desk',
    bin_category: 'Hazardous Waste',
    bin_type: 'Red Hazardous / Safety Desk',
    accepted_waste_types: ['Hazardous', 'Construction'],
    accepted_materials:
      'Used AA/AAA batteries, taped lithium cells, fused CFL bulbs, paint/lab safety scrap',
    disposal_instructions:
      'Tape battery terminals and hand sealed AA/AAA cells, fused CFLs, or chemical scrap directly to the Red Hazardous / Safety Desk.',
    latitude: 27.6042,
    longitude: 77.5945,
  },
  {
    id: 'bin-dispensary',
    location_name: 'Dispensary / Aarogyam',
    campus_area: 'Aarogyam Campus Health Centre Entrance',
    bin_category: 'Hazardous Waste',
    bin_type: 'Red Bio-Medical / Hazardous Bin',
    accepted_waste_types: ['Medical', 'Hazardous', 'Sanitary'],
    accepted_materials:
      'Expired medicine strips, sealed syringes/sharps, dressings, clinical waste containers',
    disposal_instructions:
      'Hand expired medicine strips, dressings, and rigid sharps containers exclusively to Aarogyam Red Hazardous / Biomedical staff.',
    latitude: 27.6046,
    longitude: 77.5973,
  },
];

function ensureExtraCampusZones(): void {
  const insertStmt = db.prepare(`
    INSERT OR IGNORE INTO bins (
      id, location_name, campus_area, bin_category, bin_type, accepted_waste_types,
      accepted_materials, disposal_instructions, latitude, longitude, source,
      verification_status, is_test_data
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
  `);

  // Only backfill unverified zones that previously had NULL coordinates—never overwrite Admin-verified or custom pins
  const backfillUnpinnedTestStmt = db.prepare(`
    UPDATE bins
    SET bin_type = ?,
        accepted_waste_types = ?,
        accepted_materials = ?,
        latitude = ?,
        longitude = ?,
        source = 'Demo Test Pin – Unverified',
        verification_status = 'Test Data – Unverified',
        is_test_data = 1
    WHERE id = ?
      AND latitude IS NULL
      AND verification_status != 'Verified by Admin'
  `);

  const backfillMetadataStmt = db.prepare(`
    UPDATE bins
    SET bin_type = CASE WHEN bin_type = '' OR bin_type = 'Dual-Stream Bin' THEN ? ELSE bin_type END,
        accepted_materials = CASE WHEN accepted_materials = '' THEN ? ELSE accepted_materials END
    WHERE id = ?
  `);

  for (const bin of DEFAULT_CAMPUS_ZONES) {
    insertStmt.run(
      bin.id,
      bin.location_name,
      bin.campus_area,
      bin.bin_category,
      bin.bin_type,
      JSON.stringify(bin.accepted_waste_types),
      bin.accepted_materials,
      bin.disposal_instructions,
      bin.latitude,
      bin.longitude,
      'Demo Test Pin – Unverified',
      'Test Data – Unverified'
    );

    backfillUnpinnedTestStmt.run(
      bin.bin_type,
      JSON.stringify(bin.accepted_waste_types),
      bin.accepted_materials,
      bin.latitude,
      bin.longitude,
      bin.id
    );

    backfillMetadataStmt.run(bin.bin_type, bin.accepted_materials, bin.id);
  }
}

function seedBins(): void {
  ensureExtraCampusZones();
}

function seedSuggestions(): void {
  const stmt = db.prepare(`
    INSERT INTO suggestions (user_id, role, item_name, description, photo, status, verification_status)
    VALUES (?, ?, ?, ?, NULL, ?, ?)
  `);

  stmt.run(
    'Aarav S. (B.Tech CSE)',
    'Campus Resident',
    'Broken Ceramic Mug',
    'Chipped mug from hostel room—unsure whether wrapped ceramic goes in Construction or Dry Waste.',
    'Pending',
    'Unverified – Pending Review'
  );
  stmt.run(
    'Ramesh K. (Housekeeping)',
    'Housekeeping Volunteer',
    'Tetra Pak Juice Carton',
    'Collected empty laminated juice cartons near Central Library and GD Subway.',
    'Reviewed',
    'Under Housekeeping Review'
  );
}

function parseJsonStringArray(val: unknown): string[] {
  try {
    const arr = JSON.parse(String(val || '[]'));
    return Array.isArray(arr) ? arr.map(String) : [];
  } catch {
    return [];
  }
}

function parseWasteItemRow(row: Record<string, unknown>): WasteItem {
  return {
    id: String(row.id),
    name: String(row.name),
    category: String(row.category) as WasteCategory,
    dustbin_type: String(row.dustbin_type),
    keywords: parseJsonStringArray(row.keywords),
    alternative_names: parseJsonStringArray(row.alternative_names),
    short_summary: String(row.short_summary),
    instructions: String(row.instructions),
    reuse_suggestions: String(row.reuse_suggestions),
    recycling_possibility: String(row.recycling_possibility) as RecyclingPossibility,
    environmental_impact: String(row.environmental_impact),
    eco_alternative: String(row.eco_alternative),
    warnings: String(row.warnings),
    clarification_question: String(row.clarification_question || ''),
    source: String(row.source),
    verification_status: String(row.verification_status),
    icon: String(row.icon),
  };
}

function parseBinRow(row: Record<string, unknown>): CampusBin {
  const acceptedWasteTypes = parseJsonStringArray(row.accepted_waste_types) as WasteCategory[];
  const binCategory = String(row.bin_category) as BinCategory6;
  const acceptedMaterials =
    typeof row.accepted_materials === 'string' && row.accepted_materials.trim()
      ? row.accepted_materials.trim()
      : acceptedWasteTypes.join(', ');
  const binType =
    typeof row.bin_type === 'string' && row.bin_type.trim()
      ? row.bin_type.trim()
      : `${binCategory} Bin`;

  const latNum =
    row.latitude === null || row.latitude === undefined ? null : Number(row.latitude);
  const lngNum =
    row.longitude === null || row.longitude === undefined ? null : Number(row.longitude);

  return {
    id: String(row.id),
    location_name: String(row.location_name),
    campus_area: String(row.campus_area),
    bin_category: binCategory,
    bin_type: binType,
    accepted_waste_types: acceptedWasteTypes,
    accepted_materials: acceptedMaterials,
    disposal_instructions: String(row.disposal_instructions),
    latitude: latNum !== null && Number.isFinite(latNum) ? latNum : null,
    longitude: lngNum !== null && Number.isFinite(lngNum) ? lngNum : null,
    source: String(row.source),
    verification_status: String(row.verification_status),
    is_test_data: Boolean(row.is_test_data),
  };
}

export function getWasteItems(q?: string, category?: string): WasteItem[] {
  const clauses: string[] = [];
  const params: string[] = [];

  if (q && q.trim()) {
    const pattern = `%${q.trim().toLowerCase()}%`;
    clauses.push(
      '(LOWER(name) LIKE ? OR LOWER(category) LIKE ? OR LOWER(keywords) LIKE ? OR LOWER(alternative_names) LIKE ? OR LOWER(instructions) LIKE ?)'
    );
    params.push(pattern, pattern, pattern, pattern, pattern);
  }

  if (category && category !== 'All') {
    clauses.push('category = ?');
    params.push(category);
  }

  const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
  const sql = `SELECT * FROM waste_items ${whereSql} ORDER BY CASE WHEN id = 'banana-peel' THEN 0 ELSE 1 END, name ASC`;
  const rows = db.prepare(sql).all(...params) as Array<Record<string, unknown>>;
  return rows.map(parseWasteItemRow);
}

export function getWasteItemById(id: string): { item: WasteItem; matching_bins: CampusBin[] } | null {
  const row = db.prepare('SELECT * FROM waste_items WHERE id = ?').get(id) as
    | Record<string, unknown>
    | undefined;
  if (!row) return null;
  const item = parseWasteItemRow(row);
  const matching_bins = findSuitableBinsForCategory(item.category);
  return { item, matching_bins };
}

export const ALL_BIN_CATEGORIES_6: BinCategory6[] = [
  'Wet Waste',
  'Dry Waste',
  'Plastic Waste',
  'Paper Waste',
  'Hazardous Waste',
  'E-Waste',
];

function matchesBinCategory6Server(bin: CampusBin, category: string): boolean {
  const target = category.trim().toLowerCase();
  if (bin.bin_category.toLowerCase() === target) return true;
  const acceptedLower = bin.accepted_waste_types.map((t) => t.toLowerCase());
  switch (target) {
    case 'wet waste':
      return acceptedLower.some((t) => t === 'organic' || t === 'garden' || t.includes('wet'));
    case 'dry waste':
      return acceptedLower.some((t) =>
        ['glass', 'metal', 'sanitary', 'textile', 'construction', 'dry'].includes(t)
      );
    case 'plastic waste':
      return acceptedLower.some((t) => t === 'plastic');
    case 'paper waste':
      return acceptedLower.some((t) => t === 'paper' || t === 'cardboard');
    case 'hazardous waste':
      return acceptedLower.some((t) => t === 'hazardous' || t === 'medical');
    case 'e-waste':
      return acceptedLower.some((t) => t === 'electronic' || t.includes('e-waste'));
    default:
      return acceptedLower.some((t) => t === target);
  }
}

export function getBins(category?: string, query?: string): CampusBin[] {
  const rows = db.prepare('SELECT * FROM bins ORDER BY location_name ASC').all() as Array<
    Record<string, unknown>
  >;
  let parsed = rows.map(parseBinRow);

  if (category && category !== 'All') {
    parsed = parsed.filter((b) => matchesBinCategory6Server(b, category));
  }

  if (query && query.trim()) {
    const q = query.trim().toLowerCase();
    parsed = parsed.filter(
      (b) =>
        b.location_name.toLowerCase().includes(q) ||
        b.campus_area.toLowerCase().includes(q) ||
        b.bin_category.toLowerCase().includes(q) ||
        b.bin_type.toLowerCase().includes(q) ||
        b.accepted_materials.toLowerCase().includes(q) ||
        b.disposal_instructions.toLowerCase().includes(q) ||
        b.accepted_waste_types.some((t) => t.toLowerCase().includes(q))
    );
  }

  return parsed;
}

function mapWasteCategoryToBinCategory6(category: WasteCategory): BinCategory6 {
  switch (category) {
    case 'Organic':
    case 'Garden':
      return 'Wet Waste';
    case 'Plastic':
      return 'Plastic Waste';
    case 'Paper':
    case 'Cardboard':
      return 'Paper Waste';
    case 'Electronic':
      return 'E-Waste';
    case 'Hazardous':
    case 'Medical':
      return 'Hazardous Waste';
    default:
      return 'Dry Waste';
  }
}

export function findSuitableBinsForCategory(category: WasteCategory): CampusBin[] {
  const allBins = getBins();
  const preferredBinCategory = mapWasteCategoryToBinCategory6(category);

  const matching = allBins.filter(
    (b) => b.bin_category === preferredBinCategory || b.accepted_waste_types.includes(category)
  );

  return matching.sort((a, b) => {
    const aPrimary = a.bin_category === preferredBinCategory ? 0 : 1;
    const bPrimary = b.bin_category === preferredBinCategory ? 0 : 1;
    if (aPrimary !== bPrimary) return aPrimary - bPrimary;

    const aVerified = a.verification_status === 'Verified by Admin' ? 0 : 1;
    const bVerified = b.verification_status === 'Verified by Admin' ? 0 : 1;
    if (aVerified !== bVerified) return aVerified - bVerified;

    return a.location_name.localeCompare(b.location_name);
  });
}

export function createBin(payload: {
  location_name: string;
  campus_area: string;
  bin_category: BinCategory6;
  bin_type?: string;
  accepted_waste_types: WasteCategory[];
  accepted_materials?: string;
  disposal_instructions: string;
  latitude?: number | null;
  longitude?: number | null;
  verification_status?: BinVerificationStatus;
  source?: string;
  is_test_data?: boolean;
}): CampusBin {
  const slug = payload.location_name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 28);
  const id = `bin-${slug || 'campus'}-${Date.now().toString(36)}`;
  const accepted =
    payload.accepted_waste_types.length > 0
      ? payload.accepted_waste_types
      : ([
          payload.bin_category === 'Wet Waste'
            ? 'Organic'
            : payload.bin_category === 'Plastic Waste'
            ? 'Plastic'
            : payload.bin_category === 'Paper Waste'
            ? 'Paper'
            : payload.bin_category === 'E-Waste'
            ? 'Electronic'
            : payload.bin_category === 'Hazardous Waste'
            ? 'Hazardous'
            : 'Plastic',
        ] as WasteCategory[]);

  const isVerified = payload.verification_status === 'Verified by Admin';
  const isTestData = isVerified ? 0 : payload.is_test_data ? 1 : 0;
  const status: BinVerificationStatus = isVerified
    ? 'Verified by Admin'
    : payload.verification_status || 'Unverified – Pending Admin Confirmation';

  const lat =
    typeof payload.latitude === 'number' && Number.isFinite(payload.latitude)
      ? Number(payload.latitude.toFixed(6))
      : null;
  const lng =
    typeof payload.longitude === 'number' && Number.isFinite(payload.longitude)
      ? Number(payload.longitude.toFixed(6))
      : null;

  const binType =
    typeof payload.bin_type === 'string' && payload.bin_type.trim()
      ? payload.bin_type.trim()
      : `${payload.bin_category} Bin`;
  const acceptedMaterials =
    typeof payload.accepted_materials === 'string' && payload.accepted_materials.trim()
      ? payload.accepted_materials.trim()
      : accepted.join(', ');

  db.prepare(`
    INSERT INTO bins (
      id, location_name, campus_area, bin_category, bin_type, accepted_waste_types,
      accepted_materials, disposal_instructions, latitude, longitude, source,
      verification_status, is_test_data
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    payload.location_name.trim(),
    payload.campus_area.trim(),
    payload.bin_category,
    binType,
    JSON.stringify(accepted),
    acceptedMaterials,
    payload.disposal_instructions.trim() || 'Follow posted bin signage at this campus location.',
    lat,
    lng,
    (payload.source && payload.source.trim()) ||
      (isVerified ? 'Verified via Campus Admin Panel' : 'Admin Panel Entry'),
    status,
    isTestData
  );

  const created = db.prepare('SELECT * FROM bins WHERE id = ?').get(id) as Record<string, unknown>;
  return parseBinRow(created);
}

export function updateBin(
  id: string,
  payload: {
    location_name?: string;
    campus_area?: string;
    bin_category?: BinCategory6;
    bin_type?: string;
    accepted_waste_types?: WasteCategory[];
    accepted_materials?: string;
    disposal_instructions?: string;
    latitude?: number | null;
    longitude?: number | null;
    verification_status?: BinVerificationStatus;
    source?: string;
    is_test_data?: boolean;
  }
): CampusBin | null {
  const existingRow = db.prepare('SELECT * FROM bins WHERE id = ?').get(id) as
    | Record<string, unknown>
    | undefined;
  if (!existingRow) return null;

  const existing = parseBinRow(existingRow);

  const nextLocationName =
    typeof payload.location_name === 'string' && payload.location_name.trim()
      ? payload.location_name.trim()
      : existing.location_name;
  const nextCampusArea =
    typeof payload.campus_area === 'string' && payload.campus_area.trim()
      ? payload.campus_area.trim()
      : existing.campus_area;
  const nextBinCategory = payload.bin_category || existing.bin_category;
  const nextBinType =
    typeof payload.bin_type === 'string' && payload.bin_type.trim()
      ? payload.bin_type.trim()
      : existing.bin_type;
  const nextAccepted =
    Array.isArray(payload.accepted_waste_types) && payload.accepted_waste_types.length > 0
      ? payload.accepted_waste_types
      : existing.accepted_waste_types;
  const nextAcceptedMaterials =
    typeof payload.accepted_materials === 'string' && payload.accepted_materials.trim()
      ? payload.accepted_materials.trim()
      : existing.accepted_materials;
  const nextInstructions =
    typeof payload.disposal_instructions === 'string' && payload.disposal_instructions.trim()
      ? payload.disposal_instructions.trim()
      : existing.disposal_instructions;
  const nextLat =
    payload.latitude === null
      ? null
      : typeof payload.latitude === 'number' && Number.isFinite(payload.latitude)
      ? Number(payload.latitude.toFixed(6))
      : existing.latitude;
  const nextLng =
    payload.longitude === null
      ? null
      : typeof payload.longitude === 'number' && Number.isFinite(payload.longitude)
      ? Number(payload.longitude.toFixed(6))
      : existing.longitude;
  const nextStatus = payload.verification_status || existing.verification_status;
  const nextIsTestData =
    nextStatus === 'Verified by Admin'
      ? 0
      : typeof payload.is_test_data === 'boolean'
      ? payload.is_test_data
        ? 1
        : 0
      : nextStatus === 'Test Data – Unverified'
      ? 1
      : existing.is_test_data
      ? 1
      : 0;
  const nextSource =
    typeof payload.source === 'string' && payload.source.trim()
      ? payload.source.trim()
      : nextStatus === 'Verified by Admin'
      ? 'Verified via Campus Admin Panel'
      : existing.source;

  db.prepare(`
    UPDATE bins
    SET location_name = ?, campus_area = ?, bin_category = ?, bin_type = ?,
        accepted_waste_types = ?, accepted_materials = ?, disposal_instructions = ?,
        latitude = ?, longitude = ?, source = ?, verification_status = ?, is_test_data = ?
    WHERE id = ?
  `).run(
    nextLocationName,
    nextCampusArea,
    nextBinCategory,
    nextBinType,
    JSON.stringify(nextAccepted),
    nextAcceptedMaterials,
    nextInstructions,
    nextLat,
    nextLng,
    nextSource,
    nextStatus,
    nextIsTestData,
    id
  );

  const updated = db.prepare('SELECT * FROM bins WHERE id = ?').get(id) as Record<string, unknown>;
  return parseBinRow(updated);
}

export function verifyBin(id: string, status?: BinVerificationStatus): CampusBin | null {
  const existingRow = db.prepare('SELECT * FROM bins WHERE id = ?').get(id) as
    | Record<string, unknown>
    | undefined;
  if (!existingRow) return null;

  const currentStatus = String(existingRow.verification_status);
  const nextStatus: BinVerificationStatus =
    status ||
    (currentStatus === 'Verified by Admin' ? 'Test Data – Unverified' : 'Verified by Admin');

  const nextIsTest = nextStatus === 'Verified by Admin' ? 0 : nextStatus === 'Test Data – Unverified' ? 1 : Number(existingRow.is_test_data || 0);
  const nextSource =
    nextStatus === 'Verified by Admin'
      ? 'Verified via Campus Admin Panel'
      : nextStatus === 'Test Data – Unverified'
      ? 'Demo Test Pin – Unverified'
      : String(existingRow.source);

  db.prepare(`UPDATE bins SET verification_status = ?, is_test_data = ?, source = ? WHERE id = ?`).run(
    nextStatus,
    nextIsTest,
    nextSource,
    id
  );

  const updated = db.prepare('SELECT * FROM bins WHERE id = ?').get(id) as Record<string, unknown>;
  return parseBinRow(updated);
}

export function findWasteItemForQuery(query: string): WasteItem | null {
  const normalized = query.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').trim();
  if (!normalized) return null;

  const allItems = getWasteItems();

  for (const item of allItems) {
    if (normalized.includes(item.name.toLowerCase()) || item.name.toLowerCase().includes(normalized)) {
      return item;
    }
    for (const alt of item.alternative_names) {
      const altLower = alt.toLowerCase();
      if (normalized.includes(altLower) || (normalized.length >= 4 && altLower.includes(normalized))) {
        return item;
      }
    }
  }

  const stopWords = new Set([
    'where', 'do', 'i', 'throw', 'dispose', 'of', 'a', 'an', 'the', 'how',
    'should', 'what', 'can', 'put', 'my', 'is', 'this', 'in', 'into', 'bin',
    'campus', 'gla', 'please', 'tell', 'me', 'about', 'used', 'old', 'with',
    'waste', 'item', 'clean', 'empty', 'broken', 'damaged', 'recycle', 'wet', 'if',
  ]);
  const tokens = normalized.split(/\s+/).filter((t) => t.length > 2 && !stopWords.has(t));
  if (tokens.length === 0) return null;

  let bestItem: WasteItem | null = null;
  let bestScore = 0;

  for (const item of allItems) {
    const haystack = [
      item.name,
      ...item.alternative_names,
      ...item.keywords,
      item.id.replace(/-/g, ' '),
    ]
      .join(' ')
      .toLowerCase();
    const words = haystack.split(/\s+/);
    let score = 0;
    for (const token of tokens) {
      if (words.some((w) => w === token || (token.length >= 4 && w.includes(token)))) {
        score += 1;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestItem = item;
    }
  }

  return bestScore > 0 ? bestItem : null;
}

export function buildRuleBasedSummary(text: string): AiSummaryCardData {
  const clean = text.trim();
  const sentences = clean
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const shortSummary =
    sentences[0] || 'Sort cleanly and place in the designated campus bin.';
  const detailedExplanation = clean;
  const warnings =
    clean.toLowerCase().includes('never') || clean.toLowerCase().includes('avoid')
      ? sentences.find((s) => /never|avoid|do not/i.test(s)) ||
        'Keep contaminated liquids or plastics separated before disposal.'
      : 'Ensure the item is empty and free of hazardous contamination before placing in a bin.';

  return {
    short_summary: shortSummary,
    detailed_explanation: detailedExplanation,
    warnings,
    mode: 'Rule-Based Mock Summarizer',
  };
}

export function getSuggestions(): WasteSuggestion[] {
  return db
    .prepare('SELECT * FROM suggestions ORDER BY id DESC')
    .all() as unknown as WasteSuggestion[];
}

export function createSuggestion(input: {
  user_id?: string;
  role?: UserRole;
  item_name: string;
  description?: string;
  photo?: string | null;
}): WasteSuggestion {
  const userId = (input.user_id && input.user_id.trim()) || 'Anonymous Campus User';
  const role: UserRole =
    input.role === 'Housekeeping Volunteer' ? 'Housekeeping Volunteer' : 'Campus Resident';
  const description = (input.description && input.description.trim()) || '';
  const photo = input.photo || null;

  const result = db
    .prepare(`
      INSERT INTO suggestions (user_id, role, item_name, description, photo, status, verification_status)
      VALUES (?, ?, ?, ?, ?, 'Pending', 'Unverified – Pending Review')
    `)
    .run(userId, role, input.item_name.trim(), description, photo);

  return db
    .prepare('SELECT * FROM suggestions WHERE id = ?')
    .get(Number(result.lastInsertRowid)) as unknown as WasteSuggestion;
}

export function updateSuggestionStatus(id: number, status: SuggestionStatus): WasteSuggestion | null {
  const existing = db.prepare('SELECT * FROM suggestions WHERE id = ?').get(id);
  if (!existing) return null;

  let verificationStatus = 'Unverified – Pending Review';
  if (status === 'Reviewed') {
    verificationStatus = 'Under Housekeeping Review';
  } else if (status === 'Approved') {
    verificationStatus = 'Verified by Housekeeping';
  }

  db.prepare(`
    UPDATE suggestions
    SET status = ?, verification_status = ?
    WHERE id = ?
  `).run(status, verificationStatus, id);

  return db.prepare('SELECT * FROM suggestions WHERE id = ?').get(id) as unknown as WasteSuggestion;
}

export function getDatabaseSummary(): DatabaseSummary {
  const allItems = getWasteItems();
  const categoryCounts = ALL_CATEGORIES.reduce((acc, cat) => {
    acc[cat] = 0;
    return acc;
  }, {} as Record<WasteCategory, number>);

  for (const item of allItems) {
    if (categoryCounts[item.category] !== undefined) {
      categoryCounts[item.category] += 1;
    }
  }

  const binCount = (db.prepare('SELECT COUNT(*) AS count FROM bins').get() as { count: number }).count;
  const verifiedBinsCount = (
    db
      .prepare(
        "SELECT COUNT(*) AS count FROM bins WHERE verification_status = 'Verified by Admin' AND is_test_data = 0"
      )
      .get() as { count: number }
  ).count;
  const testBinsCount = (
    db
      .prepare(
        "SELECT COUNT(*) AS count FROM bins WHERE is_test_data = 1 OR verification_status = 'Test Data – Unverified'"
      )
      .get() as { count: number }
  ).count;
  const suggestionCount = (db.prepare('SELECT COUNT(*) AS count FROM suggestions').get() as { count: number }).count;

  const tipIndex = new Date().getDate() % DAILY_ECO_TIPS.length;

  return {
    waste_items_count: allItems.length,
    categories_count: ALL_CATEGORIES.length,
    category_counts: categoryCounts,
    bins_count: binCount,
    verified_bins_count: verifiedBinsCount,
    unverified_bins_count: Math.max(0, binCount - verifiedBinsCount),
    test_bins_count: testBinsCount,
    suggestions_count: suggestionCount,
    campus_center: GLA_CAMPUS_CENTER,
    daily_eco_tip: DAILY_ECO_TIPS[tipIndex],
    eco_tips: DAILY_ECO_TIPS,
  };
}
