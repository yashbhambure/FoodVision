/**
 * frontend/src/types/discovery.ts
 * TypeScript contracts for Visual Similarity Search and Food Discovery (Phase 4D).
 * Synchronized with backend/schemas/discovery.py.
 */

export interface NutritionSummary {
  calories_kcal?: number | null;
  protein_g?: number | null;
  carbohydrates_g?: number | null;
  fat_g?: number | null;
  fiber_g?: number | null;
  sodium_mg?: number | null;
}

export interface ServingAssumptions {
  standard_portion_desc?: string | null;
  portion_weight_g?: number | null;
}

export interface DiscoveryDietaryFlags {
  is_vegetarian?: boolean | null;
  is_vegan?: boolean | null;
  is_gluten_free?: boolean | null;
  is_dairy_free?: boolean | null;
  is_nut_free?: boolean | null;
}

export interface AssetAttribution {
  photographer?: string | null;
  license_name: string;
  license_version?: string | null;
  license_url?: string | null;
  source_name: string;
  source_url: string;
  attribution_text: string;
  attribution_required: boolean;
}

export interface DiscoveryCatalogItem {
  dish_id: string;
  food_id: string;
  name: string;
  aliases: string[];
  description?: string | null;
  cuisine: string;
  category: string;
  meal_type?: string | null;
  ingredients: string[];
  dietary_flags?: DiscoveryDietaryFlags | null;
  culinary_tags: string[];
  serving_assumptions?: ServingAssumptions | null;
  nutrition_summary?: NutritionSummary | null;
  nutrition_provenance: 'verified_usda_match' | 'estimated_reference_match' | string;
  image_url: string;
  thumbnail_url: string;
  attribution?: AssetAttribution | null;
}

export interface DiscoveryCatalogResponse {
  items: DiscoveryCatalogItem[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface VisualSimilarityQuery {
  model: string;
  embedding_dimension: number;
  search_method: string;
}

export interface VisualSimilarityResult {
  dish_id: string;
  food_id: string;
  name: string;
  cuisine: string;
  category: string;
  visual_similarity_score: number;
  image_url: string;
  thumbnail_url: string;
  nutrition_summary?: NutritionSummary | null;
  nutrition_provenance: string;
  attribution?: AssetAttribution | null;
}

export interface VisualSimilarityResponse {
  query: VisualSimilarityQuery;
  results: VisualSimilarityResult[];
  total_results: number;
  processing_time_ms: number;
}

export interface DiscoveryDishDetails {
  dish_id: string;
  food_id: string;
  name: string;
  aliases: string[];
  description?: string | null;
  cuisine: string;
  category: string;
  meal_type?: string | null;
  ingredients: string[];
  dietary_flags?: DiscoveryDietaryFlags | null;
  culinary_tags: string[];
  serving_assumptions?: ServingAssumptions | null;
  nutrition_summary?: NutritionSummary | null;
  nutrition_provenance: 'verified_usda_match' | 'estimated_reference_match' | string;
  image_url: string;
  thumbnail_url: string;
  attribution?: AssetAttribution | null;
  embedding_row?: number | null;
}

export interface DiscoveryHealthResponse {
  status: 'ok' | 'degraded' | 'unavailable' | string;
  service: string;
  model_loaded: boolean;
  gallery_loaded: boolean;
  catalog_loaded: boolean;
  gallery_size: number;
  embedding_dimension: number;
  checkpoint_sha256_verified: boolean;
  search_engine_status: string;
}

export interface DiscoveryErrorResponse {
  detail: string;
  error_type: string;
}

export interface DiscoverySearchResultItem extends DiscoveryCatalogItem {
  relevance_score?: number | null;
  match_reasons?: string[];
}

export interface DiscoverySearchResponse {
  items: DiscoverySearchResultItem[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
  query?: string | null;
  applied_filters?: Record<string, unknown>;
  sort_applied?: string;
}

export interface SearchSuggestionItem {
  text: string;
  suggestion_type: 'dish' | 'ingredient' | 'cuisine' | 'category' | string;
  matched_field: string;
}

export interface DiscoverySuggestionsResponse {
  query: string;
  suggestions: SearchSuggestionItem[];
}

export interface DiscoverySearchParams {
  q?: string;
  cuisine?: string;
  category?: string;
  meal_type?: string;
  is_vegetarian?: boolean;
  is_vegan?: boolean;
  is_gluten_free?: boolean;
  is_dairy_free?: boolean;
  is_nut_free?: boolean;
  include_ingredients?: string[] | string;
  exclude_ingredients?: string[] | string;
  min_calories?: number;
  max_calories?: number;
  min_protein?: number;
  max_protein?: number;
  min_carbs?: number;
  max_carbs?: number;
  min_fat?: number;
  max_fat?: number;
  tag?: string;
  sort?: string;
  page?: number;
  pageSize?: number;
  signal?: AbortSignal;
}

export interface DiscoveryPreferences {
  preferred_cuisines: string[];
  preferred_categories: string[];
  dietary_preferences: string[]; // e.g. 'vegetarian', 'vegan', 'gluten_free', 'dairy_free', 'nut_free'
  preferred_ingredients: string[];
  excluded_ingredients: string[];
  min_calories?: number | null;
  max_calories?: number | null;
  min_protein?: number | null;
}

// Runtime Type Guards
export function isDiscoveryCatalogResponse(obj: unknown): obj is DiscoveryCatalogResponse {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    'items' in obj &&
    Array.isArray((obj as DiscoveryCatalogResponse).items) &&
    'total' in obj &&
    'page' in obj &&
    'page_size' in obj &&
    'total_pages' in obj
  );
}

export function isVisualSimilarityResponse(obj: unknown): obj is VisualSimilarityResponse {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    'query' in obj &&
    'results' in obj &&
    Array.isArray((obj as VisualSimilarityResponse).results) &&
    'total_results' in obj &&
    'processing_time_ms' in obj
  );
}

export function isDiscoveryDishDetails(obj: unknown): obj is DiscoveryDishDetails {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    'dish_id' in obj &&
    'food_id' in obj &&
    'name' in obj &&
    'cuisine' in obj &&
    'category' in obj &&
    'image_url' in obj
  );
}

export function isDiscoveryHealthResponse(obj: unknown): obj is DiscoveryHealthResponse {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    'status' in obj &&
    'service' in obj &&
    'model_loaded' in obj &&
    'gallery_loaded' in obj &&
    'catalog_loaded' in obj
  );
}

export function isDiscoverySearchResponse(obj: unknown): obj is DiscoverySearchResponse {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    'items' in obj &&
    Array.isArray((obj as DiscoverySearchResponse).items) &&
    'total' in obj &&
    'page' in obj &&
    'page_size' in obj &&
    'total_pages' in obj
  );
}

export function isDiscoverySuggestionsResponse(obj: unknown): obj is DiscoverySuggestionsResponse {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    'query' in obj &&
    'suggestions' in obj &&
    Array.isArray((obj as DiscoverySuggestionsResponse).suggestions)
  );
}
