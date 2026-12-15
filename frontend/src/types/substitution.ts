/**
 * frontend/src/types/substitution.ts
 * ===================================
 * Strict TypeScript type contracts for Smart Food Substitution Engine (Phase 3D).
 * Synchronized with backend Pydantic models in backend/schemas/substitution.py.
 *
 * Specification Baseline:
 * - Phase 3A Architecture Audit Revision 2.3
 * - Phase 3B Recommendation Engine + Corrective Audit
 * - Phase 3C API Contracts
 *
 * Integrity Invariants:
 * - Three-state boolean flags (true, false, null) preserved without coercion.
 * - Nullable scores (composite_score, rank, goal_alignment_score) distinguish
 *   genuine numeric 0.0 from unassayed/unevaluable null.
 * - Ranking status literals: "ranked" | "unevaluable_goals".
 * - Trade-off directional classification: "favorable" | "neutral" | "adverse" | "uncomparable".
 * - Data completeness tier: "HIGH" | "MODERATE" | "LIMITED".
 */

import type { NutrientValues } from './index';

export type DietaryRestriction = 'vegan' | 'vegetarian' | 'dairy_free' | 'gluten_free';

export type WellnessGoal =
  | 'calorie_reduction'
  | 'high_protein'
  | 'low_sodium'
  | 'low_saturated_fat'
  | 'high_fiber';

export type EvidenceStatus =
  | 'verified_authoritative'
  | 'verified_canonical'
  | 'canonical_basis'
  | 'recipe_dependent';

export type CompletenessBadge = 'HIGH' | 'MODERATE' | 'LIMITED';

export type TradeOffType = 'favorable' | 'neutral' | 'adverse' | 'uncomparable';

export type RankingStatus = 'ranked' | 'unevaluable_goals';

export type SuggestionActionType = 'TOGGLE_FILTER' | 'REMOVE_EXCLUSION' | 'DESELECT_GOAL';

export interface DietaryFlags {
  vegan: boolean | null;
  vegetarian: boolean | null;
  dairy_free: boolean | null;
  gluten_free: boolean | null;
}

export interface DietaryProfile {
  food_key: string;
  display_name: string;
  food_id: string;
  fdc_id: string;
  dietary_flags: DietaryFlags;
  common_allergens: string[];
  evidence_status: EvidenceStatus;
  canonical_recipe_assumptions: string;
  audit_notes: string;
  primary_category: string;
  specific_role: string;
  secondary_role: string;
  cuisine: string;
  cuisines: string[];
}

export interface UserPreferences {
  preferred_categories: string[];
  preferred_cuisines: string[];
  excluded_food_keys: string[];
}

export interface DataCompletenessInfo {
  coverage_ratio: number;
  evaluated_nutrients_count: number;
  total_nutrients_count: number;
  badge: CompletenessBadge;
  missing_nutrients: string[];
}

export interface NutrientDelta {
  nutrient_name: string;
  unit: string;
  base_value: number | null;
  candidate_value: number | null;
  absolute_delta: number | null;
  percentage_delta: number | null;
  trade_off_type: TradeOffType;
}

export interface NutritionalComparison {
  mode: 'per_100g' | 'per_serving';
  base_serving_weight_g?: number | null;
  candidate_serving_weight_g?: number | null;
  deltas: Record<string, NutrientDelta>;
  key_trade_offs: string[];
}

export interface ScoringBreakdown {
  macronutrient_distance: number | null;
  macronutrient_similarity: number | null;
  culinary_compatibility: number;
  goal_alignment_score: number | null;
  individual_goal_scores: Record<string, number | null>;
  preference_score: number;
  raw_composite_score: number | null;
  composite_score: number | null;
  active_goals_evaluated: string[];
  unevaluable_goals: string[];
  ranking_status: RankingStatus;
  unevaluable_reason?: string | null;
}

export interface SubstitutionCandidate {
  rank: number | null;
  food_key: string;
  display_name: string;
  food_id: string;
  food_category: string;
  cuisine: string;
  composite_score: number | null;
  ranking_status: RankingStatus;
  is_rankable: boolean;
  scoring_breakdown: ScoringBreakdown;
  nutritional_comparison: NutritionalComparison;
  data_completeness: DataCompletenessInfo;
  dietary_flags: DietaryFlags;
  common_allergens: string[];
  dominant_trade_off: string;
}

export interface RejectionBreakdown {
  rejected_by_dietary_filter: number;
  rejected_by_user_exclusion: number;
  rejected_by_self_substitution: number;
  rejected_by_insufficient_macro_data: number;
}

export interface InformationalSuggestion {
  action_type: SuggestionActionType;
  filter_name?: string | null;
  food_key?: string | null;
  description: string;
  projected_eligible_count: number;
}

export interface ZeroMatchContext {
  reason: string;
  summary: string;
  rejection_breakdown: RejectionBreakdown;
  active_filters: Record<string, unknown>;
  informational_suggestions: InformationalSuggestion[];
}

export interface SubstitutionRecommendationRequest {
  base_food_key: string;
  dietary_restrictions?: DietaryRestriction[];
  wellness_goals?: WellnessGoal[];
  preferences?: UserPreferences | null;
  serving_size?: 'small' | 'medium' | 'large' | 'custom' | null;
  custom_weight_g?: number | null;
  max_results?: number;
}

export interface SubstitutionRecommendationResponse {
  success: boolean;
  base_food_key: string;
  base_display_name: string;
  total_candidates_evaluated: number;
  eligible_candidates_count: number;
  ranked_candidates_count: number;
  unevaluable_candidates_count: number;
  recommendations: SubstitutionCandidate[];
  unevaluable_candidates: SubstitutionCandidate[];
  zero_match_context?: ZeroMatchContext | null;
  source_type?: 'verified_catalog' | 'custom_recipe' | 'partial_data' | 'unsupported_food' | 'no_recommendations';
  catalog_availability?: boolean;
  recipe_availability?: boolean;
  available_nutrition?: NutrientValues | null;
  data_completeness_status?: string;
  explicit_limitations?: string | null;
  disclaimer: string;
}

export interface CandidateComparisonItem {
  food_key: string;
  display_name: string;
  food_id: string;
  food_category: string;
  cuisine: string;
  culinary_compatibility: number;
  nutritional_comparison: NutritionalComparison;
  data_completeness: DataCompletenessInfo;
  dietary_flags: DietaryFlags;
  common_allergens: string[];
  dominant_trade_off: string;
}

export interface SubstitutionCompareRequest {
  base_food_key: string;
  candidate_food_keys: string[];
  serving_size?: 'small' | 'medium' | 'large' | 'custom' | null;
  custom_weight_g?: number | null;
}

export interface SubstitutionCompareResponse {
  success: boolean;
  base_food_key: string;
  base_display_name: string;
  base_food_id: string;
  base_food_category: string;
  base_cuisine: string;
  base_serving_weight_g?: number | null;
  base_nutrients: NutrientValues;
  comparisons: CandidateComparisonItem[];
  disclaimer: string;
}

export interface SubstitutionPreferencesConfigResponse {
  success: boolean;
  supported_categories: string[];
  supported_cuisines: string[];
  supported_dietary_restrictions: string[];
  supported_wellness_goals: string[];
  default_preferences: UserPreferences;
  storage_notice: string;
  disclaimer: string;
}

/**
 * Type guards for runtime contract validation
 */
export function isSubstitutionRecommendationResponse(
  obj: unknown
): obj is SubstitutionRecommendationResponse {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    'success' in obj &&
    'base_food_key' in obj &&
    'eligible_candidates_count' in obj &&
    'recommendations' in obj &&
    Array.isArray((obj as SubstitutionRecommendationResponse).recommendations)
  );
}

export function isSubstitutionCompareResponse(
  obj: unknown
): obj is SubstitutionCompareResponse {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    'success' in obj &&
    'base_food_key' in obj &&
    'comparisons' in obj &&
    Array.isArray((obj as SubstitutionCompareResponse).comparisons)
  );
}

export function isSubstitutionPreferencesConfigResponse(
  obj: unknown
): obj is SubstitutionPreferencesConfigResponse {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    'success' in obj &&
    'supported_categories' in obj &&
    'supported_cuisines' in obj &&
    'supported_dietary_restrictions' in obj &&
    'supported_wellness_goals' in obj &&
    'default_preferences' in obj
  );
}

