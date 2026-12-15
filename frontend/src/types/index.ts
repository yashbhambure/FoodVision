/**
 * frontend/src/types/index.ts
 * Strict TypeScript type definitions for FoodVision.
 */

export interface HealthResponse {
  status: string;
  model_loaded: boolean;
  architecture: string;
  num_classes: number;
  tta_supported: boolean;
  device: string;
}

export interface PredictionItem {
  rank: number;
  class_name: string;
  raw_class: string;
  confidence: number;
  percentage: string;
}

export interface CalorieInfo {
  serving: string;
  calories: number;
  source?: string;
  disclaimer: string;
}

export interface ReliabilityInfo {
  empirical_accuracy: number;
  sample_size: number;
  ci_low: number;
  ci_high: number;
  display_string: string;
  bin_index?: number | null;
}

export interface UnfamiliarInfo {
  is_unfamiliar: boolean;
  max_logit: number;
  max_logit_threshold: number;
  message?: string | null;
}

export interface MatchedTaughtDish {
  dish_id: string;
  name: string;
  similarity: number;
  tau: number;
  delta: number;
  nearest_known_similarity: number;
  nearest_known_class?: string | null;
  margin: number;
  example_count: number;
  estimated_calories?: number | null;
  calories_label?: string | null;
  has_recipe?: boolean;
}

export interface PredictionResponse {
  success: boolean;
  predicted_class: string;
  raw_class: string;
  confidence: number;
  confidence_percentage: string;
  is_low_confidence: boolean;
  warning?: string | null;
  top_predictions: PredictionItem[];
  best_known_guess?: PredictionItem | null;
  calorie_info?: CalorieInfo | null;
  inference_time_ms: number;
  inference_mode: string;
  architecture: string;
  stage_timings_ms?: {
    preprocess: number;
    forward: number;
    postprocess: number;
    total: number;
  } | null;
  preprocessed_preview?: string | null;
  tensor_shapes?: Array<{
    stage: string;
    shape: number[];
    name: string;
  }> | null;
  reliability?: ReliabilityInfo | null;
  unfamiliar?: UnfamiliarInfo | null;
  matched_taught_dish?: MatchedTaughtDish | null;
}

export interface ExplainResponse {
  success: boolean;
  layer: string;
  target_class: string;
  raw_class: string;
  target_class_idx: number;
  heatmap: number[][];
  heatmap_size: number[];
  explanation_text: string;
  latency_ms: number;
}

export interface NearestDishItem {
  class_name: string;
  raw_class: string;
  similarity: number;
}

export interface TaughtDishItem {
  id: string;
  name: string;
  example_count: number;
  created_at?: string | null;
  updated_at?: string | null;
  checkpoint_sha256: string;
  is_active: boolean;
  status_message: string;
  nearest_known_dishes: NearestDishItem[];
  risk_note?: string | null;
  estimated_calories?: number | null;
  calories_label?: string | null;
  has_recipe?: boolean;
  ingredient_count?: number;
  step_count?: number;
  cuisine?: string | null;
  servings?: number | null;
  category?: string | null;
  prep_time_minutes?: number | null;
  cook_time_minutes?: number | null;
  dietary_flags?: string[];
  has_thumbnail?: boolean;
  description?: string | null;
  recipe?: CustomDishRecipe | null;
}

export interface TaughtDishListResponse {
  total_dishes: number;
  max_dishes: number;
  max_examples_per_dish: number;
  active_checkpoint_sha256: string;
  dishes: TaughtDishItem[];
}

export interface TeachDishResponse {
  success: boolean;
  dish: TaughtDishItem;
  message: string;
}

export interface PatchDishRequest {
  name?: string;
  estimated_calories?: number | null;
  cuisine?: string | null;
  description?: string | null;
  servings?: number | null;
}

// ---------------------------------------------------------------------------
// Custom Dish Learning & Recipe Intelligence Types (FoodVision AI v3.0)
// ---------------------------------------------------------------------------

export type RecipeMeasurementUnit =
  | 'g'
  | 'kg'
  | 'ml'
  | 'litre'
  | 'teaspoon'
  | 'tablespoon'
  | 'cup'
  | 'piece'
  | 'slice'
  | 'pinch'
  | 'to taste';

export const SUPPORTED_RECIPE_UNITS: RecipeMeasurementUnit[] = [
  'g',
  'kg',
  'ml',
  'litre',
  'teaspoon',
  'tablespoon',
  'cup',
  'piece',
  'slice',
  'pinch',
  'to taste',
];

export interface RecipeIngredient {
  id?: string;
  name: string;
  quantity: number;
  unit: RecipeMeasurementUnit | string;
  preparation_notes?: string | null;
  order?: number;
}

export interface RecipeStep {
  step_number: number;
  title?: string | null;
  instructions: string;
  duration_minutes?: number | null;
  cooking_temperature?: string | null;
  cooking_notes?: string | null;
  stage: 'preparation' | 'cooking';
}

export interface RecipeProvenance {
  source_type: 'manual' | 'ai_suggested' | 'verified_reference';
  source_name?: string | null;
  source_url?: string | null;
  retrieval_date?: string | null;
  attribution?: string | null;
  is_ai_generated: boolean;
  model_name?: string | null;
}

export interface RecipeNutritionEstimate {
  calories_kcal?: number | null;
  protein_g?: number | null;
  carbohydrates_g?: number | null;
  fat_g?: number | null;
  fiber_g?: number | null;
  sodium_mg?: number | null;
  servings: number;
  completeness: 'complete' | 'partial' | 'unassayed';
  assayed_ingredients_count: number;
  total_ingredients_count: number;
  disclaimer: string;
}

export interface CustomDishRecipe {
  dish_name: string;
  description?: string | null;
  cuisine?: string | null;
  category?: string | null;
  prep_time_minutes?: number | null;
  cook_time_minutes?: number | null;
  servings: number;
  ingredients: RecipeIngredient[];
  preparation_steps: RecipeStep[];
  cooking_steps: RecipeStep[];
  steps?: RecipeStep[];
  cooking_tips?: string[];
  dietary_flags?: string[];
  dietary_info?: Record<string, boolean | null> | null;
  provenance?: RecipeProvenance;
  nutrition?: RecipeNutritionEstimate | null;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface SaveRecipeRequest {
  recipe: CustomDishRecipe;
}

export interface SaveRecipeResponse {
  success: boolean;
  dish_id: string;
  dish_name?: string | null;
  recipe: CustomDishRecipe;
  message: string;
}

export interface GenerateRecipeRequest {
  dish_name: string;
  cuisine?: string | null;
  description?: string | null;
  servings?: number;
  key_ingredients?: string[];
  dietary_preferences?: string[];
}

export interface GenerateRecipeResponse {
  success: boolean;
  recipe?: CustomDishRecipe;
  suggested_recipe?: CustomDishRecipe;
  provider_name?: string;
  model_name?: string | null;
  message?: string;
}

export interface CalculateNutritionRequest {
  ingredients: RecipeIngredient[];
  servings?: number;
}

export interface CalculateNutritionResponse {
  success: boolean;
  nutrition: RecipeNutritionEstimate;
  servings: number;
}

export interface DeleteDishResponse {
  success: boolean;
  dish_id: string;
  message: string;
}

export interface ExportDishesResponse {
  schema_version: string;
  checkpoint_sha256: string;
  exported_at: string;
  dish_count: int_number;
  dishes: Record<string, unknown>[];
}

type int_number = number;

export interface ImportDishesResponse {
  success: boolean;
  imported_count: number;
  checkpoint_sha256: string;
}

export interface FieldTestFeedback {
  kind: 'agree' | 'disagree';
  id: string;
  name_snapshot: string;
  timestamp: number;
}

export interface ModelStageInfo {
  stage_index: number;
  name: string;
  module_name: string;
  depth?: number | null;
  channels: number;
  output_shape: number[];
  description: string;
}

export interface ModelInfoResponse {
  architecture: string;
  dataset: string;
  num_classes: number;
  classes: string[];
  input_size: number[];
  mean: number[];
  std: number[];
  low_confidence_threshold: number;
  tta_supported: boolean;
  active_preprocess: string;
  checkpoint_file?: string;
  checkpoint_size_mb?: number;
  checkpoint_size_display?: string;
  parameter_count?: number;
  device?: string;
  stages?: ModelStageInfo[];
  max_upload_size_mb?: number;
  benchmark_top1_accuracy?: number | null;
  benchmark_top5_accuracy?: number | null;
  benchmark_split?: string | null;
}

export interface MetricsTrainingEpoch {
  epoch: number;
  train_acc: number;
  val_top1: number;
  val_top5: number;
  duration_s: number;
  stage: string;
}

export interface MetricsResponse {
  available: boolean;
  source?: string | null;
  sample_size?: number | null;
  message?: string | null;
  metrics?: {
    source?: string;
    sample_size?: number;
    latency_cpu_ms?: number;
    headline_metrics?: {
      v2_top1_test?: {
        value: number;
        unit: string;
        source: string;
        correct_count?: number;
        total_count?: number;
        headline?: string;
      };
      v2_top5_test?: { value: number; unit: string; source: string };
      v1_top1_baseline?: { value: number; unit: string; source: string };
    };
    training_progression?: MetricsTrainingEpoch[];
    training_settings?: Record<string, unknown>;
    dataset?: {
      name: string;
      total_classes: number;
      total_images: number;
      official_split: { train: number; test: number };
      v2_split: { train: number; val: number; test: number };
      validation_gap_rationale: string;
    };
    full_test_eval?: {
      top1_accuracy?: number | null;
      top5_accuracy?: number | null;
      macro_precision?: number | null;
      macro_recall?: number | null;
      macro_f1?: number | null;
      sample_size?: number;
      device?: string;
    } | null;
    full_test_status?: string;
    best_10_classes?: Array<{ class_name: string; accuracy: number }>;
    weakest_10_classes?: Array<{ class_name: string; accuracy: number }>;
    top_10_confusions?: Array<{ true_class: string; predicted_class: string; count: number }>;
    confidence_analysis?: {
      avg_confidence_correct: number;
      avg_confidence_wrong: number;
      guardrail_threshold: number;
      thresholds: Array<{ threshold: number; coverage_pct: number; accuracy_pct: number }>;
    };
    per_class_metrics?: BenchmarkItem[];
    confusion_matrix_url?: string;
    cached_logits_sha256?: string;
    headline_statement?: string;
    reliability_summary?: {
      raw_ece_pct: string;
      raw_brier: number;
      temperature_scaled_ece_pct: string;
      temperature_scaled_brier: number;
      temperature: number;
      bins_count: number;
      sample_display_string?: string;
    };
    explainability_summary?: {
      chosen_layer: string;
      features7_drop_pct: string;
      features7_ci: string;
      features7_flips_pct: string;
      control_least_drop_pct: string;
      control_least_flips_pct: string;
      random_drop_pct: string;
      caption: string;
    };
    architecture_specs?: {
      total_parameters: number;
      checkpoint_file: string;
      checkpoint_size_mb: number;
      checkpoint_size_display?: string;
      input_shape: string;
      embedding_dim: number;
      classifier_layer: string;
    };
  } | null;
}

export interface BenchmarkItem {
  class_name: string;
  precision: number;
  recall: number;
  f1: number;
  support: number;
}

export interface BenchmarkResponse {
  baseline_top1_accuracy?: number | null;
  official_split_images: number;
  total_classes_evaluated: number;
  average_f1: number;
  top_performing_dishes: BenchmarkItem[];
  challenging_dishes: BenchmarkItem[];
  per_class_metrics: BenchmarkItem[];
  dataset_notes: string;
}

export interface HistoryItem {
  id: string;
  timestamp: number;
  imageBlobUrl?: string;
  preview_url?: string;
  predicted_class: string;
  raw_class: string;
  confidence: number;
  confidence_percentage: string;
  calories?: number | null;
  serving?: string | null;
  calorie_info?: CalorieInfo | null;
  top_predictions?: PredictionItem[];
  inference_mode: string;
  inference_time_ms: number;
  is_low_confidence: boolean;
  reliability_str?: string | null;
  unfamiliar_warning?: string | null;
  matched_taught_dish_name?: string | null;
  candidate_guess?: string | null;
  feedback?: 'agree' | 'disagree' | null;
}

// ============================================================================
// Phase F2 / F3 Additive Explanation Types
// ============================================================================

export interface RegionItem {
  id: number;
  cell_count: number;
  area_share: number;
  area_percentage: string;
  location_word: string;
  bbox: number[]; // [ymin, xmin, ymax, xmax] in [0, 1]
  sum_influence: number;
  crop_top3: PredictionItem[];
  crop_disclaimer: string;
}

export interface AblatedPredictionInfo {
  hidden_region_id: number;
  area_percentage: string;
  original_predicted_class: string;
  original_confidence: number;
  new_confidence: number;
  probability_drop_pp: number;
  probability_drop_percentage: string;
  new_predicted_class: string;
  is_prediction_flipped: boolean;
  new_top3: PredictionItem[];
}

export interface ExplainRegionsResponse {
  success: boolean;
  target_class: string;
  raw_class: string;
  target_class_idx: number;
  grid_size: number[];
  heatmap: number[][];
  regions: RegionItem[];
  ablated_prediction?: AblatedPredictionInfo | null;
  disclaimer: string;
  latency_ms: number;
}

export interface NeighborItem {
  id: number;
  class_name: string;
  raw_class: string;
  similarity: number;
  similarity_percentage: string;
  thumbnail_url: string;
}

export interface VoteItem {
  class_name: string;
  raw_class: string;
  votes: number;
  percentage: string;
}

export interface ExplainNeighborsResponse {
  success: boolean;
  neighbors: NeighborItem[];
  vote_distribution: VoteItem[];
  plurality_class: string;
  model_agrees_with_vote: boolean;
  benchmark_qualification: string;
  latency_ms: number;
}

export interface ExemplarImageItem {
  id: number;
  class_name: string;
  feature_value: number;
  thumbnail_url: string;
}

export interface ClassDistributionItem {
  class_name: string;
  count: number;
  share_pct: string;
}

export interface LearnedFeatureItem {
  feature_idx: number;
  contribution: number;
  share_of_positive_evidence: number;
  share_percentage: string;
  purity: number;
  purity_percentage: string;
  top_class: string;
  class_distribution_top50: ClassDistributionItem[];
  exemplars: ExemplarImageItem[];
}

export interface ExplainFeaturesResponse {
  success: boolean;
  target_class: string;
  raw_class: string;
  target_class_idx: number;
  total_positive_evidence: number;
  features: LearnedFeatureItem[];
  disclaimer: string;
  latency_ms: number;
}

export interface DifferentialFeatureItem {
  feature_idx: number;
  differential_contribution: number;
  favors_target: boolean;
  top_class: string;
  purity_percentage: string;
  exemplars: ExemplarImageItem[];
}

export interface ExplainContrastResponse {
  success: boolean;
  target_class: string;
  target_class_idx: number;
  alternative_class: string;
  alternative_class_idx: number;
  target_logit: number;
  alternative_logit: number;
  logit_difference: number;
  contrast_heatmap: number[][];
  contrast_heatmap_size: number[];
  features_favoring_target: DifferentialFeatureItem[];
  features_favoring_alternative: DifferentialFeatureItem[];
  disclaimer: string;
  latency_ms: number;
}

// ---- Phase 1: Ingredient Intelligence Interfaces ----

export interface BoundingBox {
  ymin: number;
  xmin: number;
  ymax: number;
  xmax: number;
}

export interface DetectedIngredient {
  id: number;
  name: string;
  display_name: string;
  category: string;
  color: string;
  confidence: number;
  confidence_percentage: string;
  pixel_count: number;
  area_share: number;
  area_percentage: string;
  bbox: BoundingBox;
}

export interface IngredientAnalysisResponse {
  success: boolean;
  checkpoint_available: boolean;
  training_required: boolean;
  message: string;
  detected_ingredients: DetectedIngredient[];
  overlay_png_base64: string | null;
  total_detected_count: number;
  inference_time_ms: number;
  stage_timings_ms?: Record<string, number>;
  disclaimer: string;
}

export function isIngredientAnalysisResponse(obj: unknown): obj is IngredientAnalysisResponse {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    'success' in obj &&
    'checkpoint_available' in obj &&
    'detected_ingredients' in obj
  );
}

export type Theme = 'system' | 'light' | 'dark';
export type NavigationTab = 'analyzer' | 'dishes' | 'history' | 'insights' | 'settings';
export type PipelineState = 'idle' | 'running' | 'complete' | 'low_confidence' | 'error';

// ---- Phase 2: Smart Nutrition Intelligence Types ----

export type ServingSize = 'small' | 'medium' | 'large' | 'custom';

export interface NutrientValues {
  calories_kcal: number;
  protein_g: number;
  carbohydrates_g: number;
  fat_g: number;
  fiber_g: number | null;
  sodium_mg: number | null;
  potassium_mg: number | null;
  calcium_mg: number | null;
  iron_mg: number | null;
  magnesium_mg: number | null;
  vitamin_a_rae_ug: number | null;
  vitamin_c_mg: number | null;
  cholesterol_mg: number | null;
  saturated_fat_g: number | null;
}

export interface ProvenanceInfo {
  source_name: string;
  source_id: string;
  source_url: string;
  data_type: string;
  verification_status: 'verified_authoritative' | 'provisional_reference' | 'unverified_baseline';
  retrieval_date: string;
  citation_notes?: string | null;
  licensing_notes?: string | null;
}

export interface ServingAssumptions {
  standard_unit: string;
  weights_g: {
    small: number;
    medium: number;
    large: number;
    [key: string]: number;
  };
  density_notes?: string | null;
}

export interface NutritionReferenceRecord {
  food_id: string;
  food_key: string;
  display_name: string;
  food_category: string;
  reference_description: string;
  preparation_type: string;
  serving_assumptions: ServingAssumptions;
  nutrients_per_100g: NutrientValues;
  provenance: ProvenanceInfo;
  limitations: Record<string, string>;
}

export interface NutritionEstimateRequest {
  food_key: string;
  serving_size: ServingSize;
  custom_weight_g?: number | null;
  preparation_id?: string | null;
}

export interface NutritionEstimateResponse {
  success: boolean;
  food_key: string;
  food_id: string;
  display_name: string;
  reference_description: string;
  preparation_type: string;
  serving_size: ServingSize;
  serving_weight_g: number;
  serving_label: string;
  nutrients_per_100g: NutrientValues;
  nutrients_per_serving: NutrientValues;
  available_micronutrients: string[];
  missing_micronutrients: string[];
  provenance: ProvenanceInfo;
  serving_assumptions?: ServingAssumptions;
  disclaimer: string;
  limitations: Record<string, string>;
}

export interface SupportedFood {
  food_key: string;
  display_name: string;
  food_category: string;
  standard_unit: string;
  source_name: string;
}

export function isNutritionEstimateResponse(obj: unknown): obj is NutritionEstimateResponse {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    'success' in obj &&
    'food_key' in obj &&
    'nutrients_per_serving' in obj &&
    'serving_weight_g' in obj
  );
}

export function isModelInfoResponse(obj: unknown): obj is ModelInfoResponse {
  return typeof obj === 'object' && obj !== null && 'architecture' in obj && 'num_classes' in obj;
}

export function isPredictionResponse(obj: unknown): obj is PredictionResponse {
  return typeof obj === 'object' && obj !== null && 'predicted_class' in obj && 'confidence' in obj;
}

export function isMetricsResponse(obj: unknown): obj is MetricsResponse {
  return typeof obj === 'object' && obj !== null && 'available' in obj;
}

// Phase 3: Smart Food Substitution Engine Contracts
export * from './substitution';

// Phase 4: Unified Visual Food Discovery Contracts
export * from './discovery';

// Phase 5: Personalized Nutrition Intelligence & Smart Meal Planning Contracts
export * from './nutrition';

// Phase 6: Multi-Food Recognition & Detection Contracts
export * from './recognition_v3';
export * from './segmentation_v3';
export * from './portion_v3';
export * from './ingredient_v3';
export * from './assistant_v3';
export * from './nutrition_v3';

declare global {
  interface Window {
    __FOODVISION_API_BASE__?: string;
  }
}
