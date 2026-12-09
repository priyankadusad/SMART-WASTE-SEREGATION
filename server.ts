import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ALL_BIN_CATEGORIES_6,
  buildRuleBasedSummary,
  createBin,
  createSuggestion,
  findSuitableBinsForCategory,
  findWasteItemForQuery,
  getBins,
  getDatabaseSummary,
  getSuggestions,
  getWasteItemById,
  getWasteItems,
  initDatabase,
  isInsideGlaCampusBounds,
  updateBin,
  updateSuggestionStatus,
  verifyBin,
} from './server/db.ts';
import type {
  AiAssistantResponse,
  AiScanResponse,
  BinCategory6,
  BinVerificationStatus,
  SuggestionStatus,
  WasteCategory,
} from './src/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

initDatabase();

const app = express();
const PORT = 3000;

app.use(express.json({ limit: '6mb' }));

// 1. GET /api/database/summary
app.get('/api/database/summary', (_req, res) => {
  res.json(getDatabaseSummary());
});

// 2. GET /api/waste-items — supports ?q= and ?category=
app.get('/api/waste-items', (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q : undefined;
  const category = typeof req.query.category === 'string' ? req.query.category : undefined;
  res.json(getWasteItems(q, category));
});

// 3. GET /api/waste-items/:id — item details + matching campus bins
app.get('/api/waste-items/:id', (req, res) => {
  const result = getWasteItemById(req.params.id);
  if (!result) {
    res.status(404).json({ error: `Waste item '${req.params.id}' not found.` });
    return;
  }
  res.json(result);
});

// 4. POST /api/ai-scan — Live Camera & Photo Upload Mock AI Vision Service (No GPS required)
app.post('/api/ai-scan', (req, res) => {
  const hint = typeof req.body?.hint === 'string' ? req.body.hint.trim() : '';
  const filename = typeof req.body?.filename === 'string' ? req.body.filename.trim() : '';
  const imageData = typeof req.body?.image_data === 'string' ? req.body.image_data : '';

  const cleanFilename = filename.replace(/\.[a-z0-9]+$/i, '').replace(/[_-]+/g, ' ').trim();
  const lookupText = hint || cleanFilename;

  if (!lookupText && !imageData) {
    res.status(400).json({ error: 'Provide image_data, filename, or sample hint to scan.' });
    return;
  }

  const matched = lookupText ? findWasteItemForQuery(lookupText) : null;

  if (matched) {
    const suitableBins = findSuitableBinsForCategory(matched.category);
    const needsClarification = Boolean(matched.clarification_question);
    const confidenceScore = needsClarification ? 84 : 92;

    const payload: AiScanResponse = {
      mode: 'Mock AI Vision – Unverified until confirmed',
      verified: true,
      detected_item: matched.name,
      category: matched.category,
      dustbin_type: matched.dustbin_type,
      confidence: `${confidenceScore}% High`,
      confidence_score: confidenceScore,
      is_uncertain: false,
      needs_clarification: needsClarification,
      clarification_question: matched.clarification_question,
      short_summary: matched.short_summary,
      instructions: matched.instructions,
      recycling_possibility: matched.recycling_possibility,
      reuse_suggestions: matched.reuse_suggestions,
      environmental_impact: matched.environmental_impact,
      eco_alternative: matched.eco_alternative,
      warnings: matched.warnings,
      verification_status: matched.verification_status,
      suitable_bins: suitableBins,
      suitable_bins_message:
        suitableBins.length > 0
          ? `${suitableBins.length} campus collection zone(s) accept ${matched.category}`
          : 'Open Campus Bin Map to add a collection zone for this category.',
      item: matched,
      summary_card: {
        short_summary: matched.short_summary,
        detailed_explanation: matched.instructions,
        warnings: matched.warnings,
        mode: 'Rule-Based Campus Summary',
      },
    };
    res.json(payload);
    return;
  }

  const detectedLabel = lookupText || 'Unverified Camera Frame Object';
  const uncertainCategory: WasteCategory = 'Plastic';
  const suitableBins = findSuitableBinsForCategory(uncertainCategory);

  const fallbackInstructions =
    'Visual recognition is uncertain for this snapshot. Keep the object dry, inspect for food or oil contamination, and confirm using Manual Correction or campus housekeeping before placing into any recycling bin.';

  const uncertainPayload: AiScanResponse = {
    mode: 'Mock AI Vision – Unverified until confirmed',
    verified: false,
    detected_item: detectedLabel,
    category: uncertainCategory,
    dustbin_type: 'Pending Confirmation · Use Dry Bin if Soiled',
    confidence: '54% Uncertain – Needs Confirmation',
    confidence_score: 54,
    is_uncertain: true,
    needs_clarification: true,
    clarification_question: 'Is this item completely clean and dry, or stained with food/oil?',
    short_summary: 'Uncertain scan — confirm cleanliness or select exact item manually before binning.',
    instructions: fallbackInstructions,
    recycling_possibility: 'Conditional',
    reuse_suggestions: 'Only reuse if the material is intact, clean, and food-safe.',
    environmental_impact: 'Misclassifying soiled items into recycling bins can contaminate an entire batch.',
    eco_alternative: 'Switch to reusable steel or cloth campus items where possible.',
    warnings: 'Unverified visual estimate — never assume an unknown item is recyclable without checking.',
    verification_status: 'Unverified – Mock AI Vision Mode',
    suitable_bins: suitableBins,
    suitable_bins_message:
      suitableBins.length > 0
        ? 'Showing tentative Dry / Plastic campus zones — confirm item first.'
        : 'Open Campus Bin Map to view collection points.',
    summary_card: buildRuleBasedSummary(fallbackInstructions),
  };

  res.json(uncertainPayload);
});

// 5. POST /api/ai-assistant — Conversational Voice & Text Assistant (supports context_item)
app.post('/api/ai-assistant', (req, res) => {
  const rawInput =
    typeof req.body?.message === 'string'
      ? req.body.message
      : typeof req.body?.query === 'string'
      ? req.body.query
      : '';
  const contextItemName = typeof req.body?.context_item === 'string' ? req.body.context_item.trim() : '';
  const rawQuery = rawInput.trim();

  if (!rawQuery) {
    res.status(400).json({ error: 'Please provide a non-empty message or query.' });
    return;
  }

  const matchedItem =
    findWasteItemForQuery(rawQuery) || (contextItemName ? findWasteItemForQuery(contextItemName) : null);

  if (matchedItem) {
    const matchingBins = findSuitableBinsForCategory(matchedItem.category);
    const lowerQ = rawQuery.toLowerCase();

    let spokenReply = `${matchedItem.name} goes in the ${matchedItem.dustbin_type}. ${matchedItem.short_summary}`;

    if (/(wet|dirty|soil|oil|grease|food|recycle|clean)/.test(lowerQ)) {
      spokenReply = `Recycling status for ${matchedItem.name}: ${matchedItem.recycling_possibility}. ${matchedItem.warnings} If soiled or wet with food/oil, do not put it in clean recycling—use the Blue Dry Waste bin.`;
    } else if (/(warning|danger|safe|hazard)/.test(lowerQ)) {
      spokenReply = `Safety note for ${matchedItem.name}: ${matchedItem.warnings}`;
    } else if (/(reuse|alternative|eco)/.test(lowerQ)) {
      spokenReply = `Reuse idea: ${matchedItem.reuse_suggestions} Better alternative: ${matchedItem.eco_alternative}`;
    }

    const stepByStep = matchedItem.instructions
      .split(/(?<=[.,;])\s+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 4);

    const payload: AiAssistantResponse = {
      verified: true,
      mode: 'Verified Campus Knowledge Base',
      query: rawQuery,
      spoken_reply: spokenReply,
      step_by_step: stepByStep.length > 0 ? stepByStep : [matchedItem.instructions],
      follow_up_questions: [
        `Can I recycle ${matchedItem.name} if it's wet or soiled?`,
        `Any safety warnings for ${matchedItem.name}?`,
        `What is an eco-friendly alternative to ${matchedItem.name}?`,
      ],
      source: matchedItem.source,
      confidence: '100% – Verified Campus Record',
      verification_status: 'Verified Campus Data',
      warnings: matchedItem.warnings,
      item: matchedItem,
      matching_bins: matchingBins,
    };
    res.json(payload);
    return;
  }

  const lower = rawQuery.toLowerCase();
  let suggestedCategory: WasteCategory = 'Plastic';
  let confidence = 'Low Confidence – 52%';
  let spokenReply =
    'No verified campus record found for that item. As an unverified estimate, keep it dry and confirm with housekeeping before binning.';
  let stepByStep = [
    'Keep the item dry and separate from wet food waste.',
    'Confirm the correct campus bin stream with your hostel or block housekeeping supervisor.',
    'Submit this item using Suggest an Item so EcoGuide AI can add an official rule.',
  ];
  let warnings = 'No verified campus record found – verify with housekeeping or suggest this item.';

  if (/(ceramic|mug|porcelain|crockery|glass|mirror)/.test(lower)) {
    suggestedCategory = 'Glass';
    confidence = 'Low Confidence – 52%';
    spokenReply =
      'No verified campus record found. Broken ceramic or glass should be wrapped tightly in thick newspaper, labelled Sharp, and verified with housekeeping before Dry disposal.';
    stepByStep = [
      'Pick up fragments carefully using a dustpan—never bare hands.',
      'Wrap tightly in layered newspaper or cardboard and tape shut.',
      'Confirm with housekeeping before placing in Dry / Glass waste.',
    ];
    warnings = 'Sharp fragments pose injury hazards to sanitation staff—never toss loose.';
  } else if (/(battery|charger|laptop|phone|bulb|cfl|led|wire|circuit|earphone|electronic)/.test(lower)) {
    suggestedCategory = 'Electronic';
    confidence = 'Medium Confidence – 64%';
    spokenReply =
      'No verified campus record found, though electronics never go in regular bins. Hold for the Admin Block or AB1 e-waste drop-off after checking with housekeeping.';
    stepByStep = [
      'Keep electronic scrap dry and away from hostel wet bins.',
      'Tape any exposed battery ports if damaged.',
      'Check with Admin Block or AB1 E-Waste collection desk.',
    ];
  } else if (/(fruit|peel|vegetable|leaf|leaves|tea|coffee|salad|bread|rice|roti)/.test(lower)) {
    suggestedCategory = 'Organic';
    confidence = 'Medium Confidence – 62%';
    spokenReply =
      'No verified campus record found, though organic food scraps normally belong in the Green Organic bin without plastic bags.';
    stepByStep = [
      'Remove all foil, wrappers, or plastic cutlery.',
      'Place loose organic scraps into the Green Organic bin.',
    ];
  }

  const matchingBins = findSuitableBinsForCategory(suggestedCategory);
  const fallbackPayload: AiAssistantResponse = {
    verified: false,
    mode: 'Mock AI Mode – Unverified',
    query: rawQuery,
    spoken_reply: spokenReply,
    step_by_step: stepByStep,
    follow_up_questions: [
      'Suggest this item to campus database',
      `Where are ${suggestedCategory} bins on campus?`,
      'Why is this marked Unverified?',
    ],
    source: 'Mock AI Estimate – Unverified',
    confidence,
    verification_status: 'Unverified – Mock AI Mode',
    warnings,
    suggested_category: suggestedCategory,
    matching_bins: matchingBins,
  };
  res.json(fallbackPayload);
});

// 6. POST /api/ai-summarize
app.post('/api/ai-summarize', (req, res) => {
  const itemId = typeof req.body?.item_id === 'string' ? req.body.item_id.trim() : '';
  const rawText =
    typeof req.body?.instructions === 'string'
      ? req.body.instructions
      : typeof req.body?.text === 'string'
      ? req.body.text
      : '';

  if (itemId) {
    const found = getWasteItemById(itemId);
    if (!found) {
      res.status(404).json({ error: `Waste item '${itemId}' not found.` });
      return;
    }
    res.json({
      short_summary: found.item.short_summary,
      detailed_explanation: found.item.instructions,
      warnings: found.item.warnings,
      mode: 'Rule-Based Campus Summary',
    });
    return;
  }

  if (!rawText.trim()) {
    res.status(400).json({ error: 'Provide either item_id or non-empty instructions text.' });
    return;
  }

  res.json(buildRuleBasedSummary(rawText));
});

// 7. Campus Waste Bin REST APIs (No Live GPS Required — Admin Add / Edit / Verify)
app.get('/api/bins', (req, res) => {
  const category = typeof req.query.category === 'string' ? req.query.category : undefined;
  const q =
    typeof req.query.q === 'string'
      ? req.query.q
      : typeof req.query.location === 'string'
      ? req.query.location
      : undefined;
  res.json(getBins(category, q));
});

app.post('/api/bins', (req, res) => {
  const locationName = typeof req.body?.location_name === 'string' ? req.body.location_name.trim() : '';
  const campusArea = typeof req.body?.campus_area === 'string' ? req.body.campus_area.trim() : '';
  const binCategory = req.body?.bin_category as BinCategory6;
  const disposalInstructions =
    typeof req.body?.disposal_instructions === 'string' ? req.body.disposal_instructions.trim() : '';

  if (!locationName || !campusArea) {
    res.status(400).json({ error: 'Both location_name and campus_area are required.' });
    return;
  }

  if (!ALL_BIN_CATEGORIES_6.includes(binCategory)) {
    res.status(400).json({
      error: `bin_category must be one of: ${ALL_BIN_CATEGORIES_6.join(', ')}.`,
    });
    return;
  }

  const latRaw = req.body?.latitude;
  const lngRaw = req.body?.longitude;
  const latitude =
    latRaw !== null && latRaw !== undefined && latRaw !== '' ? Number(latRaw) : null;
  const longitude =
    lngRaw !== null && lngRaw !== undefined && lngRaw !== '' ? Number(lngRaw) : null;

  if (
    (latitude !== null && (!Number.isFinite(latitude) || latitude < -90 || latitude > 90)) ||
    (longitude !== null && (!Number.isFinite(longitude) || longitude < -180 || longitude > 180))
  ) {
    res.status(400).json({ error: 'Invalid latitude or longitude coordinates.' });
    return;
  }

  if ((latitude === null) !== (longitude === null)) {
    res.status(400).json({
      error: 'Provide both latitude and longitude inside GLA Campus bounds, or leave both blank.',
    });
    return;
  }

  if (latitude !== null && longitude !== null && !isInsideGlaCampusBounds(latitude, longitude)) {
    res.status(400).json({
      error: 'Coordinates must be inside the GLA University Mathura campus boundary.',
    });
    return;
  }

  const acceptedWasteTypes = Array.isArray(req.body?.accepted_waste_types)
    ? (req.body.accepted_waste_types as WasteCategory[])
    : [];

  const isTestData = req.body?.is_test_data === true;
  const verificationStatus: BinVerificationStatus =
    req.body?.verification_status === 'Verified by Admin'
      ? 'Verified by Admin'
      : req.body?.verification_status === 'Test Data – Unverified' || isTestData
      ? 'Test Data – Unverified'
      : 'Unverified – Pending Admin Confirmation';

  const created = createBin({
    location_name: locationName,
    campus_area: campusArea,
    bin_category: binCategory,
    bin_type: typeof req.body?.bin_type === 'string' ? req.body.bin_type : undefined,
    accepted_waste_types: acceptedWasteTypes,
    accepted_materials:
      typeof req.body?.accepted_materials === 'string' ? req.body.accepted_materials : undefined,
    disposal_instructions: disposalInstructions,
    latitude,
    longitude,
    verification_status: verificationStatus,
    source: typeof req.body?.source === 'string' ? req.body.source : undefined,
    is_test_data: isTestData,
  });

  res.status(201).json(created);
});

app.put('/api/bins/:id', (req, res) => {
  const binCategory = req.body?.bin_category as BinCategory6 | undefined;
  if (binCategory && !ALL_BIN_CATEGORIES_6.includes(binCategory)) {
    res.status(400).json({
      error: `bin_category must be one of: ${ALL_BIN_CATEGORIES_6.join(', ')}.`,
    });
    return;
  }

  const latRaw = req.body?.latitude;
  const lngRaw = req.body?.longitude;
  let latitude: number | null | undefined = undefined;
  let longitude: number | null | undefined = undefined;

  if (latRaw === null || latRaw === '') {
    latitude = null;
  } else if (latRaw !== undefined) {
    const parsed = Number(latRaw);
    if (!Number.isFinite(parsed) || parsed < -90 || parsed > 90) {
      res.status(400).json({ error: 'Invalid latitude (-90..90).' });
      return;
    }
    latitude = parsed;
  }

  if (lngRaw === null || lngRaw === '') {
    longitude = null;
  } else if (lngRaw !== undefined) {
    const parsed = Number(lngRaw);
    if (!Number.isFinite(parsed) || parsed < -180 || parsed > 180) {
      res.status(400).json({ error: 'Invalid longitude (-180..180).' });
      return;
    }
    longitude = parsed;
  }

  if ((latitude !== undefined && latitude !== null) || (longitude !== undefined && longitude !== null)) {
    if (latitude === null || longitude === null || latitude === undefined || longitude === undefined) {
      res.status(400).json({
        error: 'Provide both latitude and longitude inside GLA Campus bounds, or clear both.',
      });
      return;
    }
    if (!isInsideGlaCampusBounds(latitude, longitude)) {
      res.status(400).json({
        error: 'Coordinates must be inside the GLA University Mathura campus boundary.',
      });
      return;
    }
  }

  const validStatuses: BinVerificationStatus[] = [
    'Verified by Admin',
    'Test Data – Unverified',
    'Unverified – Pending Admin Confirmation',
    'Unverified – Coordinates Pending Admin Confirmation',
  ];
  const requestedStatus = validStatuses.includes(req.body?.verification_status)
    ? (req.body.verification_status as BinVerificationStatus)
    : undefined;

  const updated = updateBin(req.params.id, {
    location_name: typeof req.body?.location_name === 'string' ? req.body.location_name : undefined,
    campus_area: typeof req.body?.campus_area === 'string' ? req.body.campus_area : undefined,
    bin_category: binCategory,
    bin_type: typeof req.body?.bin_type === 'string' ? req.body.bin_type : undefined,
    accepted_waste_types: Array.isArray(req.body?.accepted_waste_types)
      ? (req.body.accepted_waste_types as WasteCategory[])
      : undefined,
    accepted_materials:
      typeof req.body?.accepted_materials === 'string' ? req.body.accepted_materials : undefined,
    disposal_instructions:
      typeof req.body?.disposal_instructions === 'string'
        ? req.body.disposal_instructions
        : undefined,
    latitude,
    longitude,
    verification_status: requestedStatus,
    source: typeof req.body?.source === 'string' ? req.body.source : undefined,
    is_test_data:
      typeof req.body?.is_test_data === 'boolean' ? req.body.is_test_data : undefined,
  });

  if (!updated) {
    res.status(404).json({ error: `Campus bin zone '${req.params.id}' not found.` });
    return;
  }

  res.json(updated);
});

app.patch('/api/bins/:id/verify', (req, res) => {
  const validStatuses: BinVerificationStatus[] = [
    'Verified by Admin',
    'Test Data – Unverified',
    'Unverified – Pending Admin Confirmation',
    'Unverified – Coordinates Pending Admin Confirmation',
  ];
  const requestedStatus = req.body?.verification_status as BinVerificationStatus | undefined;
  if (requestedStatus && !validStatuses.includes(requestedStatus)) {
    res.status(400).json({
      error:
        "verification_status must be 'Verified by Admin', 'Test Data – Unverified', or 'Unverified – Pending Admin Confirmation'.",
    });
    return;
  }

  const updated = verifyBin(req.params.id, requestedStatus);
  if (!updated) {
    res.status(404).json({ error: `Campus bin zone '${req.params.id}' not found.` });
    return;
  }

  res.json(updated);
});

// 8. GET / POST / PATCH /api/suggestions
app.get('/api/suggestions', (_req, res) => {
  res.json(getSuggestions());
});

app.post('/api/suggestions', (req, res) => {
  const itemName = typeof req.body?.item_name === 'string' ? req.body.item_name.trim() : '';
  if (!itemName) {
    res.status(400).json({ error: 'Item Name is required.' });
    return;
  }

  const photo =
    typeof req.body?.photo === 'string' && req.body.photo.startsWith('data:image/')
      ? req.body.photo
      : null;

  const created = createSuggestion({
    user_id: typeof req.body?.user_id === 'string' ? req.body.user_id : undefined,
    role: req.body?.role,
    item_name: itemName,
    description: typeof req.body?.description === 'string' ? req.body.description : '',
    photo,
  });

  res.status(201).json(created);
});

app.patch('/api/suggestions/:id', (req, res) => {
  const id = Number(req.params.id);
  const status = req.body?.status as SuggestionStatus;
  const validStatuses: SuggestionStatus[] = ['Pending', 'Reviewed', 'Approved'];

  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid suggestion ID.' });
    return;
  }
  if (!validStatuses.includes(status)) {
    res.status(400).json({ error: 'Status must be Pending, Reviewed, or Approved.' });
    return;
  }

  const updated = updateSuggestionStatus(id, status);
  if (!updated) {
    res.status(404).json({ error: `Suggestion #${id} not found.` });
    return;
  }

  res.json(updated);
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`EcoGuide AI server listening on http://localhost:${PORT}`);
  });
}

startServer();
