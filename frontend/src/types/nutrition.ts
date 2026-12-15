/**
 * frontend/src/types/nutrition.ts
 * ===============================
 * TypeScript contracts for FoodVision AI Phase 5: Personalized Nutrition Intelligence & Smart Meal Planning.
 * Strict synchronization with backend/schemas/nutrition_intelligence.py.
 */

// ---------------------------------------------------------------------------
// Core Nutrient Values & Progress Tracking
// ---------------------------------------------------------------------------

export interface DailyNutrientValues {
  calories_kcal: number;
  protein_g: number;
  carbohydrates_g: number;
  fat_g: number;
  fiber_g?: number | null;
  sodium_mg?: number | null;
}

export interface TargetProgress {
  target_value: number;
  consumed_value: number;
  remaining_value: number;
  progress_pct: number | null;
  is_exceeded: boolean;
  surplus_value: number;
}

export interface DailyNutrientSummary {
  consumed_totals: DailyNutrientValues;
  target_progress: Record<string, TargetProgress>;
  meal_distribution: Record<string, DailyNutrientValues>;
  incomplete_nutrients: string[];
}

// ---------------------------------------------------------------------------
// Nutrition Profile & Preferences
// ---------------------------------------------------------------------------

export interface NutritionTargets {
  calories_kcal: number;
  protein_g: number;
  carbohydrates_g: number;
  fat_g: number;
  fiber_g?: number | null;
  sodium_mg?: number | null;
}

export interface DietaryPreferences {
  is_vegetarian: boolean;
  is_vegan: boolean;
  is_gluten_free: boolean;
  is_dairy_free: boolean;
  is_nut_free: boolean;
  excluded_ingredients: string[];
  preferred_cuisines: string[];
  meal_frequency: 3 | 4;
}

export interface UserNutritionProfile {
  profile_id: string;
  created_at: string;
  updated_at: string;
  targets: NutritionTargets;
  dietary: DietaryPreferences;
  preferred_meal_categories: string[];
  nutrition_goals: string[];
  disclaimer_acknowledged: boolean;
}

export interface UpdateProfileRequest {
  targets?: Partial<NutritionTargets>;
  dietary?: Partial<DietaryPreferences>;
  preferred_meal_categories?: string[];
  nutrition_goals?: string[];
  disclaimer_acknowledged?: boolean;
}

// ---------------------------------------------------------------------------
// Portion Dynamic Calculation
// ---------------------------------------------------------------------------

export interface PortionCalculationItem {
  food_id: string;
  consumed_weight_g: number;
}

export interface PortionCalculationRequest {
  items: PortionCalculationItem[];
}

export interface PortionCalculationResultItem {
  food_id: string;
  dish_name: string;
  consumed_weight_g: number;
  reference_portion_g: number;
  nutrients: DailyNutrientValues;
  nutrition_provenance: 'verified_reference_match' | 'estimated_reference_match';
  incomplete_nutrients: string[];
}

export interface PortionCalculationResponse {
  success: boolean;
  items: PortionCalculationResultItem[];
  aggregated_nutrients: DailyNutrientValues;
  incomplete_nutrients: string[];
  disclaimer: string;
}

// ---------------------------------------------------------------------------
// Meal Logging
// ---------------------------------------------------------------------------

export type MealCategory = 'breakfast' | 'lunch' | 'snack' | 'dinner';

export interface LogMealRequest {
  food_id: string;
  meal_category: MealCategory;
  consumed_weight_g: number;
  consumed_at?: string;
  notes?: string;
  plan_id?: string | null;
  slot_id?: string | null;
}

export interface UpdateMealLogRequest {
  consumed_weight_g?: number;
  meal_category?: MealCategory;
  consumed_at?: string;
  notes?: string;
  plan_id?: string | null;
  slot_id?: string | null;
}

export interface LoggedMealRecord {
  log_id: string;
  profile_id: string;
  food_id: string;
  dish_name: string;
  meal_category: MealCategory;
  consumed_weight_g: number;
  reference_portion_g: number;
  consumed_at: string;
  nutrients: DailyNutrientValues;
  nutrition_provenance: 'verified_reference_match' | 'estimated_reference_match';
  notes?: string | null;
  plan_id?: string | null;
  slot_id?: string | null;
  created_at: string;
  updated_at: string;
}

export interface DailyLogsResponse {
  success: boolean;
  date: string;
  total_meals_logged: number;
  logs: LoggedMealRecord[];
  daily_summary: DailyNutrientSummary;
}

export interface DeleteLogResponse {
  success: boolean;
  deleted: boolean;
  log_id: string;
  message: string;
}

export interface MealHistoryRequest {
  start_date?: string;
  end_date?: string;
  meal_category?: string;
  query?: string;
  timezone?: string;
  limit?: number;
  offset?: number;
}

export interface MealHistoryResponse {
  success: boolean;
  total_count: number;
  limit: number;
  offset: number;
  has_more: boolean;
  timezone: string;
  start_date?: string | null;
  end_date?: string | null;
  meal_category?: string | null;
  query?: string | null;
  items: LoggedMealRecord[];
}

// ---------------------------------------------------------------------------
// Smart Meal Planning
// ---------------------------------------------------------------------------

export type PlanningPeriod = 'single_meal' | '1_day' | '3_day' | '7_day';

export interface MealPlanDishItem {
  food_id: string;
  name: string;
  cuisine: string;
  category: string;
  meal_type: string;
  portion_weight_g: number;
  reference_portion_g: number;
  nutrients: DailyNutrientValues;
  score: number; // strictly bounded in [0.0, 70.0]
  caloric_fitness_score: number; // 0.0 to 50.0
  cuisine_bonus: number; // 0.0 or 15.0
  provenance_bonus: number; // 0.0 or 5.0
  variety_penalty: number; // 0.0, 10.0, 20.0, or 40.0
  selection_reasons: string[];
  nutrition_provenance: 'verified_reference_match' | 'estimated_reference_match';
  media_thumbnail_url?: string | null;
}

export interface MealPlanSlot {
  slot_id: string;
  day_number: number;
  meal_category: MealCategory;
  target_calories_kcal: number;
  is_locked: boolean;
  dish?: MealPlanDishItem | null;
  diagnostics?: string | null;
}

export interface MealPlanDaySummary {
  day_number: number;
  slots: MealPlanSlot[];
  total_nutrients: DailyNutrientValues;
  target_progress: Record<string, TargetProgress>;
}

export interface MealPlanDiversityStats {
  unique_dishes_count: number;
  unique_cuisines_count: number;
  cuisines_distribution: Record<string, number>;
  repetition_count: number;
}

export interface GenerateMealPlanRequest {
  period: PlanningPeriod;
  meal_category?: MealCategory;
  locked_slots?: MealPlanSlot[];
  custom_targets?: Partial<NutritionTargets>;
  custom_dietary?: Partial<DietaryPreferences>;
}

export interface MealPlanResponse {
  plan_id: string;
  plan_name: string;
  planning_period: PlanningPeriod;
  total_slots: number;
  days: MealPlanDaySummary[];
  plan_nutrition_summary: DailyNutrientValues;
  daily_averages: DailyNutrientValues;
  diversity_stats: MealPlanDiversityStats;
  disclaimer: string;
  created_at: string;
}

export interface ReplaceSlotItemRequest {
  slot_id: string;
  current_food_id: string;
  exclude_food_ids?: string[];
  existing_slots?: MealPlanSlot[];
  custom_targets?: Partial<NutritionTargets>;
  custom_dietary?: Partial<DietaryPreferences>;
}

export interface ReplaceSlotItemResponse {
  success: boolean;
  slot_id: string;
  new_dish: MealPlanDishItem;
  recalculated_day_nutrients: DailyNutrientValues;
  message: string;
}

// ---------------------------------------------------------------------------
// Saved Meal Plans
// ---------------------------------------------------------------------------

export interface SaveMealPlanRequest {
  plan_name: string;
  plan: MealPlanResponse;
}

export interface SavedPlanMetadata {
  plan_id: string;
  plan_name: string;
  planning_period: string;
  total_slots: number;
  daily_calories_avg: number;
  created_at: string;
  updated_at: string;
}

export interface SavedPlansListResponse {
  success: boolean;
  total_saved: number;
  plans: SavedPlanMetadata[];
}

export interface DeleteSavedPlanResponse {
  success: boolean;
  deleted: boolean;
  plan_id: string;
  message: string;
}

export interface ExhaustionDiagnostics {
  slot_id: string;
  meal_category: string;
  candidate_count: number;
  reason: string;
  conflicting_constraints: string[];
}

// ---------------------------------------------------------------------------
// Phase 5E Stage 4: Daily & Weekly Nutrition Analytics
// ---------------------------------------------------------------------------

export type DayStatus = 'logged' | 'partial' | 'no_data';

export interface DailyNutrientTotals {
  calories_kcal?: number | null;
  protein_g?: number | null;
  carbohydrates_g?: number | null;
  fat_g?: number | null;
  fiber_g?: number | null;
  sodium_mg?: number | null;
}

export interface DailyNutrientRemaining {
  calories_kcal?: number | null;
  protein_g?: number | null;
  carbohydrates_g?: number | null;
  fat_g?: number | null;
  fiber_g?: number | null;
  sodium_mg?: number | null;
}

export interface CategoryDistributionItem {
  logged_meal_count: number;
  calories_kcal?: number | null;
  calorie_percentage?: number | null;
  is_complete: boolean;
}

export interface MealCategoryDistribution {
  breakfast: CategoryDistributionItem;
  lunch: CategoryDistributionItem;
  snack: CategoryDistributionItem;
  dinner: CategoryDistributionItem;
  is_overall_complete: boolean;
}

export interface ProvenanceSummary {
  total_logged_meals: number;
  verified_reference_count: number;
  estimated_reference_count: number;
  incomplete_nutrient_record_count: number;
}

export interface DataCompletenessSummary {
  is_calories_complete: boolean;
  is_protein_complete: boolean;
  is_carbs_complete: boolean;
  is_fat_complete: boolean;
  is_fiber_complete: boolean;
  is_sodium_complete: boolean;
  missing_nutrients: string[];
  status_description: string;
}

export interface DailyAnalyticsResponse {
  success: boolean;
  date: string;
  timezone: string;
  day_status: DayStatus;
  logged_meal_count: number;
  nutrients: DailyNutrientTotals;
  targets: NutritionTargets;
  remaining: DailyNutrientRemaining;
  progress: Record<string, TargetProgress | null>;
  meal_distribution: MealCategoryDistribution;
  provenance_summary: ProvenanceSummary;
  data_completeness: DataCompletenessSummary;
}

export interface NutrientAverageMetric {
  average_value: number | null;
  included_days_count: number;
  excluded_no_data_days_count: number;
  excluded_incomplete_days_count: number;
  is_eligible: boolean;
  explanation: string;
}

export interface WeeklyNutrientAverages {
  calories_kcal: NutrientAverageMetric;
  protein_g: NutrientAverageMetric;
  carbohydrates_g: NutrientAverageMetric;
  fat_g: NutrientAverageMetric;
  fiber_g: NutrientAverageMetric;
  sodium_mg: NutrientAverageMetric;
}

export interface WeeklyCompletenessSummary {
  total_days: number;
  days_with_data: number;
  days_with_partial_data: number;
  days_without_data: number;
  complete_nutrient_days_count: number;
  provenance_summary: ProvenanceSummary;
}

export interface WeeklyAnalyticsResponse {
  success: boolean;
  start_date: string;
  end_date: string;
  timezone: string;
  daily_breakdown: DailyAnalyticsResponse[];
  days_with_data: number;
  days_with_partial_data: number;
  days_without_data: number;
  averages: WeeklyNutrientAverages;
  targets: NutritionTargets;
  data_completeness: WeeklyCompletenessSummary;
  generated_at: string;
}

export interface DailyAnalyticsRequest {
  date?: string;
  timezone?: string;
}

export interface WeeklyAnalyticsRequest {
  end_date?: string;
  days?: number;
  timezone?: string;
}

// ---------------------------------------------------------------------------
// Phase 5E Stage 5: Saved Meal Plan & Meal Progress Insights
// ---------------------------------------------------------------------------

export type PlanCompletionStatus = 'completed' | 'in_progress' | 'not_started' | 'unavailable';

export interface NutrientDifferenceValues {
  calories_kcal?: number | null;
  protein_g?: number | null;
  carbohydrates_g?: number | null;
  fat_g?: number | null;
  fiber_g?: number | null;
  sodium_mg?: number | null;
}

export interface SlotNutrientComparison {
  slot_id: string;
  day_number: number;
  meal_category: string;
  food_id?: string | null;
  dish_name?: string | null;
  portion_weight_g?: number | null;
  is_eligible: boolean;
  is_linked: boolean;
  linked_log_id?: string | null;
  planned_nutrients?: DailyNutrientValues | null;
  logged_nutrients?: DailyNutrientValues | null;
  nutrient_differences?: NutrientDifferenceValues | null;
  is_comparison_available: boolean;
  status_note?: string | null;
}

export interface DayPlanProgress {
  day_number: number;
  slots: SlotNutrientComparison[];
  planned_totals: DailyNutrientValues;
  logged_totals?: DailyNutrientValues | null;
  is_day_complete: boolean;
}

export interface PlanProgressSummary {
  plan_id: string;
  plan_name: string;
  planning_period: string;
  created_at: string;
  total_days: number;
  total_slots: number;
  eligible_slots_count: number;
  linked_slots_count: number;
  unlinked_slots_count: number;
  completion_status: PlanCompletionStatus;
  completion_percentage?: number | null;
  planned_nutrition_summary: DailyNutrientValues;
  logged_nutrition_summary?: DailyNutrientValues | null;
  is_comparison_available: boolean;
  observations: string[];
}

export interface PlansProgressResponse {
  success: boolean;
  total_plans: number;
  plans: PlanProgressSummary[];
}

export interface PlanDetailProgressResponse {
  success: boolean;
  plan_id: string;
  plan_name: string;
  planning_period: string;
  created_at: string;
  completion_status: PlanCompletionStatus;
  completion_percentage?: number | null;
  total_slots: number;
  eligible_slots_count: number;
  linked_slots_count: number;
  unlinked_slots_count: number;
  daily_breakdown: DayPlanProgress[];
  planned_totals: DailyNutrientValues;
  logged_totals?: DailyNutrientValues | null;
  nutrient_differences?: NutrientDifferenceValues | null;
  is_comparison_available: boolean;
  observations: string[];
}

export interface FrequentFoodItem {
  food_id: string;
  dish_name: string;
  logged_count: number;
  last_logged_at: string;
  total_weight_g: number;
  average_portion_g: number;
  total_calories_kcal?: number | null;
  average_calories_kcal?: number | null;
  average_nutrients: DailyNutrientValues;
  nutrition_provenance: string;
  cuisine?: string | null;
  category?: string | null;
}

export interface FrequentFoodsResponse {
  success: boolean;
  period: string;
  start_date?: string | null;
  end_date?: string | null;
  timezone: string;
  total_unique_foods: number;
  total_logged_meals: number;
  items: FrequentFoodItem[];
  observations: string[];
}

export interface FrequentFoodsRequest {
  period?: '7d' | '30d' | '90d' | 'all';
  limit?: number;
  timezone?: string;
}

export interface CuisineDistributionItem {
  cuisine: string;
  display_name: string;
  logged_count: number;
  percentage: number;
  is_unclassified: boolean;
}

export interface CuisineInsightsResponse {
  success: boolean;
  period: string;
  start_date?: string | null;
  end_date?: string | null;
  timezone: string;
  total_logged_meals: number;
  total_identified_meals: number;
  unclassified_count: number;
  distribution: CuisineDistributionItem[];
  explicit_profile_cuisines: string[];
  planned_plan_cuisines: string[];
  observations: string[];
}

export interface CuisineInsightsRequest {
  period?: '7d' | '30d' | '90d' | 'all';
  timezone?: string;
}

// ---------------------------------------------------------------------------
// Phase 5E Stage 6: Data Export, Deletion & Privacy Management
// ---------------------------------------------------------------------------

export interface PrivacyInventoryItem {
  category: string;
  display_name: string;
  description: string;
  record_count: number;
  is_exportable: boolean;
  is_deletable: boolean;
  last_updated?: string | null;
}

export interface PrivacyInventoryResponse {
  success: boolean;
  profile_id: string;
  storage_type: string;
  database_path: string;
  items: PrivacyInventoryItem[];
  total_user_records: number;
  architecture_notice: string;
}

export interface ExportMetadata {
  format: string;
  schema_version: string;
  application: string;
  export_timestamp_utc: string;
  profile_id: string;
  record_counts: Record<string, number>;
  included_sections: string[];
  excluded_sections: string[];
  data_provenance: string;
}

export interface NutritionDataExportJSON {
  export_metadata: ExportMetadata;
  profile?: UserNutritionProfile | null;
  meal_logs?: LoggedMealRecord[] | null;
  saved_meal_plans?: Array<Record<string, unknown>> | null;
  nutrition_analytics?: Record<string, unknown> | null;
  data_dictionary: Record<string, string>;
  export_warnings: string[];
}

export type ExportFormat = 'json' | 'csv';
export type CsvExportSection = 'meal_logs' | 'saved_plans' | 'profile';

export interface ExportNutritionDataRequest {
  format?: ExportFormat;
  section?: CsvExportSection;
  include_profile?: boolean;
  include_meal_logs?: boolean;
  include_saved_plans?: boolean;
  include_analytics?: boolean;
}

export interface ResetProfileResponse {
  success: boolean;
  profile_id: string;
  message: string;
  profile: UserNutritionProfile;
}

export interface DeleteAllUserDataRequest {
  confirmation_phrase: string;
}

export interface DeleteAllUserDataResponse {
  success: boolean;
  profile_id: string;
  meal_logs_deleted: number;
  saved_plans_deleted: number;
  profile_reset: boolean;
  personal_records_remaining: number;
  message: string;
}

// ---------------------------------------------------------------------------
// Type Guards
// ---------------------------------------------------------------------------

export function isUserNutritionProfile(obj: unknown): obj is UserNutritionProfile {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    'profile_id' in obj &&
    'targets' in obj &&
    'dietary' in obj &&
    'disclaimer_acknowledged' in obj
  );
}

export function isDailyLogsResponse(obj: unknown): obj is DailyLogsResponse {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    'success' in obj &&
    'logs' in obj &&
    'daily_summary' in obj
  );
}

export function isMealPlanResponse(obj: unknown): obj is MealPlanResponse {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    'plan_id' in obj &&
    'planning_period' in obj &&
    'days' in obj &&
    'plan_nutrition_summary' in obj
  );
}

export function isSavedPlansListResponse(obj: unknown): obj is SavedPlansListResponse {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    'success' in obj &&
    'total_saved' in obj &&
    'plans' in obj &&
    Array.isArray((obj as SavedPlansListResponse).plans)
  );
}

export function isMealHistoryResponse(obj: unknown): obj is MealHistoryResponse {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    'success' in obj &&
    'total_count' in obj &&
    'items' in obj &&
    Array.isArray((obj as MealHistoryResponse).items)
  );
}

export function isDailyAnalyticsResponse(obj: unknown): obj is DailyAnalyticsResponse {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    'success' in obj &&
    'date' in obj &&
    'day_status' in obj &&
    'nutrients' in obj &&
    'targets' in obj &&
    'meal_distribution' in obj
  );
}

export function isWeeklyAnalyticsResponse(obj: unknown): obj is WeeklyAnalyticsResponse {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    'success' in obj &&
    'start_date' in obj &&
    'end_date' in obj &&
    'daily_breakdown' in obj &&
    'averages' in obj &&
    Array.isArray((obj as WeeklyAnalyticsResponse).daily_breakdown)
  );
}

export function isPlansProgressResponse(obj: unknown): obj is PlansProgressResponse {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    'success' in obj &&
    'total_plans' in obj &&
    'plans' in obj &&
    Array.isArray((obj as PlansProgressResponse).plans)
  );
}

export function isPlanDetailProgressResponse(obj: unknown): obj is PlanDetailProgressResponse {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    'success' in obj &&
    'plan_id' in obj &&
    'completion_status' in obj &&
    'daily_breakdown' in obj &&
    Array.isArray((obj as PlanDetailProgressResponse).daily_breakdown)
  );
}

export function isFrequentFoodsResponse(obj: unknown): obj is FrequentFoodsResponse {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    'success' in obj &&
    'items' in obj &&
    'period' in obj &&
    Array.isArray((obj as FrequentFoodsResponse).items)
  );
}

export function isCuisineInsightsResponse(obj: unknown): obj is CuisineInsightsResponse {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    'success' in obj &&
    'distribution' in obj &&
    'explicit_profile_cuisines' in obj &&
    'planned_plan_cuisines' in obj &&
    Array.isArray((obj as CuisineInsightsResponse).distribution)
  );
}

export function isPrivacyInventoryResponse(obj: unknown): obj is PrivacyInventoryResponse {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    'success' in obj &&
    'profile_id' in obj &&
    'items' in obj &&
    Array.isArray((obj as PrivacyInventoryResponse).items)
  );
}

export function isNutritionDataExportJSON(obj: unknown): obj is NutritionDataExportJSON {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    'export_metadata' in obj &&
    'data_dictionary' in obj
  );
}

export function isResetProfileResponse(obj: unknown): obj is ResetProfileResponse {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    'success' in obj &&
    'profile_id' in obj &&
    'profile' in obj
  );
}

export function isDeleteAllUserDataResponse(obj: unknown): obj is DeleteAllUserDataResponse {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    'success' in obj &&
    'meal_logs_deleted' in obj &&
    'saved_plans_deleted' in obj &&
    'profile_reset' in obj
  );
}



