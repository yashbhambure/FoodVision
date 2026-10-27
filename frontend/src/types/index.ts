/**
 * frontend/src/types/index.ts
 * Strict TypeScript type definitions for FoodVision AI.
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
  disclaimer: string;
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
    headline_metrics?: {
      v2_top1_test?: { value: number; unit: string; source: string };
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
}

export type Theme = 'system' | 'light' | 'dark';
export type NavigationTab = 'overview' | 'analyzer' | 'history' | 'insights' | 'settings';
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
