/**
 * frontend/src/types/recognition_v3.ts
 * Type definitions for FoodVision AI Phase 6A Multi-Food Recognition & Detection.
 */

export interface BoundingBoxNormalized {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface BoundingBoxPixels {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  width: number;
  height: number;
}

export interface FoodDetectionItem {
  detection_id: string;
  label: string;
  confidence: number;
  box_normalized: BoundingBoxNormalized;
  box_pixels: BoundingBoxPixels;
  fine_grained_class?: string | null;
  fine_grained_confidence?: number | null;
  area_percentage: number;
}

export interface MultiFoodDetectionResponse {
  model_name: string;
  model_version: string;
  checkpoint_sha256: string;
  image_dimensions: { width: number; height: number };
  detections_count: number;
  detections: FoodDetectionItem[];
  food_inventory: string[];
  processing_time_ms: number;
  is_fallback: boolean;
  fallback_reason?: string | null;
}

export interface V3ClassifyResponse {
  model_name: string;
  predicted_class: string;
  confidence_percentage: number;
  top_predictions: Array<{
    rank: number;
    class_name: string;
    confidence: number;
    percentage: string;
  }>;
  processing_time_ms: number;
}

export interface RecognitionModelInfo {
  model_id: string;
  name: string;
  role: string;
  version: string;
  checkpoint_sha256: string;
  device: string;
  classes_count: number;
  status: string;
}

export interface RecognitionModelsResponse {
  detector: RecognitionModelInfo;
  classifier: RecognitionModelInfo;
}

