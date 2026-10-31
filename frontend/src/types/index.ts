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

export type Theme = 'system' | 'light' | 'dark';
export type NavigationTab = 'analyzer' | 'dishes' | 'history' | 'insights' | 'settings';
export type PipelineState = 'idle' | 'running' | 'complete' | 'low_confidence' | 'error';

export function isModelInfoResponse(obj: unknown): obj is ModelInfoResponse {
  return typeof obj === 'object' && obj !== null && 'architecture' in obj && 'num_classes' in obj;
}

export function isPredictionResponse(obj: unknown): obj is PredictionResponse {
  return typeof obj === 'object' && obj !== null && 'predicted_class' in obj && 'confidence' in obj;
}

export function isMetricsResponse(obj: unknown): obj is MetricsResponse {
  return typeof obj === 'object' && obj !== null && 'available' in obj;
}

declare global {
  interface Window {
    __FOODVISION_API_BASE__?: string;
  }
}
