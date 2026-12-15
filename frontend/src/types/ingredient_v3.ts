/**
 * frontend/src/types/ingredient_v3.ts
 * Type definitions for FoodVision AI Phase 6D:
 * Ingredient Intelligence & Recipe Understanding.
 */

export interface DietaryCompliance {
  vegetarian?: boolean | null;
  vegan?: boolean | null;
  gluten_free?: boolean | null;
  dairy_free?: boolean | null;
  nut_free?: boolean | null;
  evidence_status: 'verified_compliant' | 'incompatible' | 'recipe_dependent' | 'unverified' | string;
  notes?: string | null;
}

export type IngredientSource = 'visually_detected' | 'model_inferred' | 'recipe_reference' | 'user_confirmed';

export interface IngredientItemV3 {
  ingredient_id: string;
  name: string;
  display_name: string;
  category: string;
  source: IngredientSource;
  confidence?: number | null;
  confidence_percentage?: string | null;
  is_visible: boolean;
  region_id?: string | null;
  area_percentage?: number | null;
  dietary_attributes?: DietaryCompliance | null;
  common_allergens: string[];
  color_hex?: string | null;
  provenance?: string | null;
}

export interface RecipeVariationV3 {
  variation_id: string;
  variation_name: string;
  description: string;
  added_ingredients: string[];
  substituted_ingredients: Record<string, string>;
  dietary_impact?: DietaryCompliance | null;
}

export interface RecipeReferenceV3 {
  dish_id: string;
  display_name: string;
  cuisine: string;
  primary_category: string;
  canonical_ingredients: IngredientItemV3[];
  variations: RecipeVariationV3[];
  dietary_profile: DietaryCompliance;
  allergens_present: string[];
  source_citation: string;
  notes?: string | null;
}

export interface IngredientAnalysisV3Response {
  success: boolean;
  dish_detected?: string | null;
  dish_display_name?: string | null;
  dish_confidence?: number | null;
  ingredients_count: number;
  visually_detected_count: number;
  recipe_inferred_count: number;
  ingredients: IngredientItemV3[];
  recipe_reference?: RecipeReferenceV3 | null;
  dietary_summary: DietaryCompliance;
  potential_allergens: string[];
  overlay_png_base64?: string | null;
  model_metadata: Record<string, any>;
  processing_time_ms: number;
  disclaimers: string[];
}

export interface IngredientCatalogItem {
  ingredient_id: string;
  name: string;
  display_name: string;
  category: string;
  common_aliases: string[];
  common_allergens: string[];
  dietary_flags: DietaryCompliance;
  color_hex: string;
  reference_source: string;
}

export interface IngredientCatalogResponse {
  total_count: number;
  categories: string[];
  ingredients: IngredientCatalogItem[];
  disclaimer: string;
}

