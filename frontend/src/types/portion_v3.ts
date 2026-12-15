/**
 * frontend/src/types/portion_v3.ts
 * Type definitions for FoodVision AI Phase 6C Portion Estimation & Volume Intelligence.
 */

export interface VisibleAreaMetrics {
  pixel_count: number;
  percentage_of_image: number;
  metric_area_cm2?: number | null;
}

export interface EstimatedVolumeMetrics {
  volume_cm3?: number | null;
  geometric_model?: string | null;
  assumed_thickness_cm?: number | null;
  is_depth_modeled: boolean;
}

export interface UncertaintyRange {
  min_value: number;
  max_value: number;
  margin_percentage: number;
}

export interface PortionNutrientItem {
  calories_kcal: number;
  protein_g?: number | null;
  carbohydrates_g?: number | null;
  fat_g?: number | null;
  fiber_g?: number | null;
  sodium_mg?: number | null;
}

export interface PortionItem {
  item_id: string;
  label: string;
  food_key?: string | null;
  detection_id?: string | null;
  region_id?: string | null;
  estimation_method: 'area_based' | 'reference_calibrated' | 'geometric_volume' | 'user_confirmed' | string;
  visible_area: VisibleAreaMetrics;
  estimated_volume: EstimatedVolumeMetrics;
  estimated_weight_g?: number | null;
  confirmed_weight_g?: number | null;
  is_user_confirmed: boolean;
  confirmation_source: 'visual_estimation' | 'user_manual_entry' | 'user_scale_weighed' | string;
  density_g_per_cm3?: number | null;
  density_source?: string | null;
  uncertainty?: UncertaintyRange | null;
  calibration_assumptions: string[];
  nutrition_preview?: PortionNutrientItem | null;
}

export interface PortionEstimationResponse {
  model_name: string;
  model_version: string;
  image_dimensions: { width: number; height: number };
  reference_object_used?: string | null;
  pixels_per_cm?: number | null;
  portions_count: number;
  portions: PortionItem[];
  processing_time_ms: number;
  disclaimer: string;
}

export interface PortionCorrectionRequest {
  item_id: string;
  label: string;
  corrected_weight_g: number;
  food_key?: string | null;
  notes?: string | null;
}

export interface PortionCorrectionResponse {
  success: boolean;
  item_id: string;
  label: string;
  food_key?: string | null;
  confirmed_weight_g: number;
  is_user_confirmed: boolean;
  confirmation_source: string;
  scaling_formula_applied: string;
  recalculated_nutrition?: PortionNutrientItem | null;
  timestamp: number;
  notes?: string | null;
}

export interface FoodDensityProfile {
  food_category: string;
  density_g_cm3: number;
  typical_thickness_cm: number;
  geometric_model: string;
  source: string;
  description: string;
}

export interface ReferenceObjectSpec {
  reference_id: string;
  name: string;
  known_dimension_cm: number;
  dimension_type: string;
  description: string;
}

export interface PortionProfilesResponse {
  reference_objects: ReferenceObjectSpec[];
  density_profiles: FoodDensityProfile[];
  disclaimer: string;
}
