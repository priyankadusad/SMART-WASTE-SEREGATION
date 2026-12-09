export type WasteCategory =
  | 'Organic'
  | 'Plastic'
  | 'Paper'
  | 'Cardboard'
  | 'Glass'
  | 'Metal'
  | 'Electronic'
  | 'Hazardous'
  | 'Sanitary'
  | 'Textile'
  | 'Garden'
  | 'Construction'
  | 'Medical';

export type BinCategory6 =
  | 'Wet Waste'
  | 'Dry Waste'
  | 'Plastic Waste'
  | 'Paper Waste'
  | 'Hazardous Waste'
  | 'E-Waste';

export type BinVerificationStatus =
  | 'Verified by Admin'
  | 'Test Data – Unverified'
  | 'Unverified – Pending Admin Confirmation'
  | 'Unverified – Coordinates Pending Admin Confirmation';

export type RecyclingPossibility = 'Yes' | 'Conditional' | 'No';

export type SuggestionStatus = 'Pending' | 'Reviewed' | 'Approved';

export type UserRole = 'Campus Resident' | 'Housekeeping Volunteer';

export interface WasteItem {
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
  clarification_question: string;
  source: string;
  verification_status: string;
  icon: string;
}

export interface CampusBin {
  id: string;
  location_name: string;
  campus_area: string;
  bin_category: BinCategory6;
  bin_type: string;
  accepted_waste_types: WasteCategory[];
  accepted_materials: string;
  disposal_instructions: string;
  latitude: number | null;
  longitude: number | null;
  source: string;
  verification_status: string;
  is_test_data: boolean;
}

export interface WasteSuggestion {
  id: number;
  user_id: string;
  role: UserRole;
  item_name: string;
  description: string;
  photo: string | null;
  status: SuggestionStatus;
  verification_status: string;
  created_at: string;
}

export interface DatabaseSummary {
  waste_items_count: number;
  categories_count: number;
  category_counts: Record<WasteCategory, number>;
  bins_count: number;
  verified_bins_count: number;
  unverified_bins_count: number;
  test_bins_count: number;
  suggestions_count: number;
  campus_center: {
    name: string;
    latitude: number;
    longitude: number;
  };
  daily_eco_tip: string;
  eco_tips: string[];
}

export interface AiSummaryCardData {
  short_summary: string;
  detailed_explanation: string;
  warnings: string;
  mode: string;
}

export interface AiAssistantResponse {
  verified: boolean;
  mode: string;
  query: string;
  spoken_reply: string;
  step_by_step: string[];
  follow_up_questions: string[];
  source: string;
  confidence: string;
  verification_status: string;
  warnings: string;
  item?: WasteItem;
  suggested_category?: WasteCategory;
  matching_bins: CampusBin[];
}

export interface AiScanResponse {
  mode: string;
  verified: boolean;
  detected_item: string;
  category: WasteCategory;
  dustbin_type: string;
  confidence: string;
  confidence_score: number;
  is_uncertain: boolean;
  needs_clarification: boolean;
  clarification_question: string;
  short_summary: string;
  instructions: string;
  recycling_possibility: RecyclingPossibility;
  reuse_suggestions: string;
  environmental_impact: string;
  eco_alternative: string;
  warnings: string;
  verification_status: string;
  suitable_bins: CampusBin[];
  suitable_bins_message: string;
  item?: WasteItem;
  summary_card: AiSummaryCardData;
}
