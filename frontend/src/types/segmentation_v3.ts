/**
 * frontend/src/types/segmentation_v3.ts
 * Type definitions for FoodVision AI Phase 6B Food Segmentation & Visual Isolation.
 */

import { BoundingBoxNormalized, BoundingBoxPixels } from './recognition_v3';

export interface SegmentedRegionItem {
  region_id: string;
  detection_id: string;
  label: string;
  confidence: number;
  box_normalized: BoundingBoxNormalized;
  box_pixels: BoundingBoxPixels;
  polygon_normalized: number[][];
  polygon_svg_points: string;
  points_count: number;
  area_percentage: number;
  fine_grained_class?: string | null;
  fine_grained_confidence?: number | null;
  color_hex: string;
}

export interface FoodSegmentationResponse {
  model_name: string;
  model_version: string;
  checkpoint_sha256: string;
  image_dimensions: { width: number; height: number };
  regions_count: number;
  regions: SegmentedRegionItem[];
  food_inventory: string[];
  overlay_png_base64?: string | null;
  processing_time_ms: number;
  is_fallback: boolean;
  fallback_reason?: string | null;
}

export interface SegmentationModelInfo {
  model_id: string;
  name: string;
  role: string;
  version: string;
  checkpoint_sha256: string;
  device: string;
  classes_count: number;
  quality_classification: 'validated_instance_segmenter' | 'initialized_baseline' | string;
  status: string;
}

export interface SegmentationModelsResponse {
  instance_segmenter: SegmentationModelInfo;
  ingredient_baseline: SegmentationModelInfo;
}

