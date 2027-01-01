/**
 * frontend/src/services/api.ts
 * API client for FoodVision FastAPI backend.
 * Full coverage for prediction, explainability (Grad-CAM), and taught dishes.
 */

import {
  isMetricsResponse,
  isModelInfoResponse,
  isPredictionResponse,
  type BenchmarkResponse,
  type DeleteDishResponse,
  type ExplainResponse,
  type ExplainRegionsResponse,
  type ExplainNeighborsResponse,
  type ExplainFeaturesResponse,
  type ExplainContrastResponse,
  type ExportDishesResponse,
  type HealthResponse,
  type ImportDishesResponse,
  type IngredientAnalysisResponse,
  type MetricsResponse,
  type ModelInfoResponse,
  type NutritionEstimateRequest,
  type NutritionEstimateResponse,
  type NutritionReferenceRecord,
  type PatchDishRequest,
  type PredictionResponse,
  type SupportedFood,
  type SubstitutionCompareRequest,
  type SubstitutionCompareResponse,
  type SubstitutionPreferencesConfigResponse,
  type SubstitutionRecommendationRequest,
  type SubstitutionRecommendationResponse,
  type TaughtDishListResponse,
  type TeachDishResponse,
  type TaughtDishItem,
  type CustomDishRecipe,
  type SaveRecipeResponse,
  type GenerateRecipeRequest,
  type GenerateRecipeResponse,
  type CalculateNutritionRequest,
  type CalculateNutritionResponse,
  type MultiFoodDetectionResponse,
  type V3ClassifyResponse,
  type RecognitionModelsResponse,
  type FoodSegmentationResponse,
  type SegmentationModelsResponse,
  type PortionEstimationResponse,
  type PortionCorrectionRequest,
  type PortionCorrectionResponse,
  type PortionProfilesResponse,
  type IngredientAnalysisV3Response,
  type IngredientCatalogResponse,
  type RecipeReferenceV3,
  type AssistantChatRequest,
  type AssistantChatResponse,
  type AssistantResetResponse,
  type AssistantStatusResponse,
  type AssistantContextInput,
  type AdvancedNutritionInsightsResponse,
  type PersonalizedRecommendationsResponse,
  type ContextualSubstitutionsResponse,
} from '../types';

export const getApiBase = (): string => {
  if (typeof window !== 'undefined') {
    if (window.__FOODVISION_API_BASE__) {
      return window.__FOODVISION_API_BASE__;
    }
    if (process.env.NEXT_PUBLIC_API_BASE_URL) return process.env.NEXT_PUBLIC_API_BASE_URL;
    if (window.location.port === '3000') {
      return 'http://127.0.0.1:8000';
    }
    return ''; // Static export served by FastAPI, including custom ports.
  }
  return process.env.NEXT_PUBLIC_API_BASE_URL || 'http://127.0.0.1:8000';
};

export const API_BASE = getApiBase();

export const API_ROUTES = {
  HEALTH: '/api/health',
  MODEL_INFO: '/api/model-info',
  METRICS: '/api/metrics',
  BENCHMARKS: '/api/benchmarks',
  CONFUSION: '/api/confusion',
  PREDICT: '/api/predict',
  RANDOM_TEST_SAMPLE: '/api/random-test-sample',
  EXPLAIN: '/api/explain',
  EXPLAIN_REGIONS: '/api/explain/regions',
  EXPLAIN_NEIGHBORS: '/api/explain/neighbors',
  EXPLAIN_FEATURES: '/api/explain/features',
  EXPLAIN_CONTRAST: '/api/explain/contrast',
  DISHES: '/api/dishes',
  DISH_ITEM: (dishId: string) => `/api/dishes/${encodeURIComponent(dishId)}`,
  DISH_RECIPE: (dishId: string) => `/api/dishes/${encodeURIComponent(dishId)}/recipe`,
  DISH_THUMBNAIL: (dishId: string) => `/api/dishes/${encodeURIComponent(dishId)}/thumbnail`,
  DISH_EXAMPLES: (dishId: string) => `/api/dishes/${encodeURIComponent(dishId)}/examples`,
  DISHES_IMPORT: '/api/dishes/import',
  DISHES_EXPORT: '/api/dishes/export',
  RECIPE_GENERATE: '/api/dishes/recipe/generate',
  RECIPE_CALCULATE_NUTRITION: '/api/dishes/recipe/calculate-nutrition',
  INGREDIENTS_ANALYZE: '/api/ingredients/analyze',
  NUTRITION_ESTIMATE: '/api/nutrition/estimate',
  NUTRITION_REFERENCE: (foodKey: string) => `/api/nutrition/reference/${encodeURIComponent(foodKey)}`,
  NUTRITION_FOODS: '/api/nutrition/foods',
  SUBSTITUTIONS_RECOMMEND: '/api/substitutions/recommend',
  SUBSTITUTIONS_COMPARE: '/api/substitutions/compare',
  SUBSTITUTIONS_PREFERENCES: '/api/substitutions/preferences',
  V3_RECOGNITION_DETECT: '/api/v3/recognition/detect',
  V3_RECOGNITION_CLASSIFY: '/api/v3/recognition/classify',
  V3_RECOGNITION_MODELS: '/api/v3/recognition/models',
  V3_SEGMENTATION_SEGMENT: '/api/v3/segmentation/segment',
  V3_PORTION_ESTIMATE: '/api/v3/portion/estimate',
  V3_INGREDIENTS_ANALYZE: '/api/v3/ingredients/analyze',
  V3_ASSISTANT_CHAT: '/api/v3/assistant/chat',
  V3_NUTRITION_INSIGHTS: '/api/v3/nutrition/insights',
} as const;

export class ApiError extends Error {
  status: number;
  detail: string;

  constructor(status: number, detail: string) {
    super(`API Error (${status}): ${detail}`);
    this.name = 'ApiError';
    this.status = status;
    this.detail = detail;
  }
}

async function handleResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let errorDetail = res.statusText;
    try {
      const data = await res.json();
      if (data && data.detail) {
        errorDetail = typeof data.detail === 'string' ? data.detail : JSON.stringify(data.detail);
      }
    } catch {
      // Use statusText fallback
    }
    throw new ApiError(res.status, errorDetail);
  }
  return res.json() as Promise<T>;
}

export async function fetchHealth(timeoutMs: number = 4000): Promise<HealthResponse> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${getApiBase()}/api/health`, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    return await handleResponse<HealthResponse>(res);
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchModelInfo(timeoutMs: number = 5000): Promise<ModelInfoResponse> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${getApiBase()}/api/model-info`, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    const data = await handleResponse<unknown>(res);
    if (!isModelInfoResponse(data)) {
      throw new ApiError(500, 'Malformed model-info response from server');
    }
    return data;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchMetrics(timeoutMs: number = 5000): Promise<MetricsResponse> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${getApiBase()}/api/metrics`, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    const data = await handleResponse<unknown>(res);
    if (!isMetricsResponse(data)) {
      throw new ApiError(500, 'Malformed metrics response from server');
    }
    return data;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchBenchmarks(timeoutMs: number = 5000): Promise<BenchmarkResponse> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${getApiBase()}/api/benchmarks`, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    return await handleResponse<BenchmarkResponse>(res);
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchConfusion(timeoutMs: number = 8000): Promise<any> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${getApiBase()}/api/confusion`, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    return await handleResponse<any>(res);
  } finally {
    clearTimeout(timer);
  }
}


export async function predictImage(
  file: File,
  useTta: boolean = false,
  signal?: AbortSignal
): Promise<PredictionResponse> {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('use_tta', useTta ? 'true' : 'false');

  const res = await fetch(`${getApiBase()}/api/predict`, {
    method: 'POST',
    body: formData,
    signal,
  });

  const data = await handleResponse<unknown>(res);
  if (!isPredictionResponse(data)) {
    throw new ApiError(500, 'Malformed prediction response from server');
  }
  return data;
}

export async function explainImage(
  file: File,
  layer: string = 'features[7]',
  targetClassIdx?: number,
  signal?: AbortSignal
): Promise<ExplainResponse> {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('layer', layer);
  if (typeof targetClassIdx === 'number') {
    formData.append('target_class_idx', targetClassIdx.toString());
  }

  const res = await fetch(`${getApiBase()}/api/explain`, {
    method: 'POST',
    body: formData,
    signal,
  });

  return await handleResponse<ExplainResponse>(res);
}

export async function listTaughtDishes(signal?: AbortSignal): Promise<TaughtDishListResponse> {
  const res = await fetch(`${getApiBase()}/api/dishes`, {
    headers: { Accept: 'application/json' },
    signal,
  });
  return await handleResponse<TaughtDishListResponse>(res);
}

export interface TeachDishOptions {
  estimatedCalories?: number;
  description?: string;
  cuisine?: string;
  servings?: number;
  recipeJson?: string;
}

export async function teachDish(
  name: string,
  files: File[],
  optionsOrCalories?: number | TeachDishOptions,
  signal?: AbortSignal
): Promise<TeachDishResponse> {
  const formData = new FormData();
  formData.append('name', name);

  if (typeof optionsOrCalories === 'number') {
    if (!isNaN(optionsOrCalories)) {
      formData.append('estimated_calories', optionsOrCalories.toString());
    }
  } else if (optionsOrCalories) {
    if (optionsOrCalories.estimatedCalories !== undefined && !isNaN(optionsOrCalories.estimatedCalories)) {
      formData.append('estimated_calories', optionsOrCalories.estimatedCalories.toString());
    }
    if (optionsOrCalories.description) {
      formData.append('description', optionsOrCalories.description);
    }
    if (optionsOrCalories.cuisine) {
      formData.append('cuisine', optionsOrCalories.cuisine);
    }
    if (optionsOrCalories.servings) {
      formData.append('servings', optionsOrCalories.servings.toString());
    }
    if (optionsOrCalories.recipeJson) {
      formData.append('recipe_json', optionsOrCalories.recipeJson);
    }
  }

  for (const f of files) {
    formData.append('files', f);
  }

  const res = await fetch(`${getApiBase()}/api/dishes/teach`, {
    method: 'POST',
    body: formData,
    signal,
  });

  return await handleResponse<TeachDishResponse>(res);
}

export async function patchDish(
  dishId: string,
  payload: PatchDishRequest,
  signal?: AbortSignal
): Promise<TeachDishResponse> {
  const res = await fetch(`${getApiBase()}/api/dishes/${encodeURIComponent(dishId)}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(payload),
    signal,
  });

  return await handleResponse<TeachDishResponse>(res);
}

export async function addExamplesToDish(
  dishId: string,
  files: File[],
  signal?: AbortSignal
): Promise<TeachDishResponse> {
  const formData = new FormData();
  for (const f of files) {
    formData.append('files', f);
  }

  const res = await fetch(`${getApiBase()}/api/dishes/${encodeURIComponent(dishId)}/examples`, {
    method: 'POST',
    body: formData,
    signal,
  });

  return await handleResponse<TeachDishResponse>(res);
}

export async function deleteDish(
  dishId: string,
  signal?: AbortSignal
): Promise<DeleteDishResponse> {
  const res = await fetch(`${getApiBase()}/api/dishes/${encodeURIComponent(dishId)}`, {
    method: 'DELETE',
    headers: { Accept: 'application/json' },
    signal,
  });

  return await handleResponse<DeleteDishResponse>(res);
}

export async function exportDishes(signal?: AbortSignal): Promise<ExportDishesResponse> {
  const res = await fetch(`${getApiBase()}/api/dishes/export`, {
    headers: { Accept: 'application/json' },
    signal,
  });

  return await handleResponse<ExportDishesResponse>(res);
}

export async function importDishes(
  payload: Record<string, unknown>,
  signal?: AbortSignal
): Promise<ImportDishesResponse> {
  const res = await fetch(`${getApiBase()}/api/dishes/import`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(payload),
    signal,
  });

  return await handleResponse<ImportDishesResponse>(res);
}

export async function getTaughtDishDetails(
  dishId: string,
  signal?: AbortSignal
): Promise<TaughtDishItem> {
  const res = await fetch(`${getApiBase()}/api/dishes/${encodeURIComponent(dishId)}`, {
    headers: { Accept: 'application/json' },
    signal,
  });
  return await handleResponse<TaughtDishItem>(res);
}

export async function getDishRecipe(
  dishId: string,
  signal?: AbortSignal
): Promise<{ success: boolean; dish_id: string; recipe: CustomDishRecipe }> {
  const res = await fetch(`${getApiBase()}${API_ROUTES.DISH_RECIPE(dishId)}`, {
    headers: { Accept: 'application/json' },
    signal,
  });
  return await handleResponse<{ success: boolean; dish_id: string; recipe: CustomDishRecipe }>(res);
}

export async function saveDishRecipe(
  dishId: string,
  recipe: CustomDishRecipe,
  signal?: AbortSignal
): Promise<SaveRecipeResponse> {
  const res = await fetch(`${getApiBase()}${API_ROUTES.DISH_RECIPE(dishId)}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({ recipe }),
    signal,
  });
  return await handleResponse<SaveRecipeResponse>(res);
}

export async function deleteDishRecipe(
  dishId: string,
  signal?: AbortSignal
): Promise<{ success: boolean; dish_id: string; message: string }> {
  const res = await fetch(`${getApiBase()}${API_ROUTES.DISH_RECIPE(dishId)}`, {
    method: 'DELETE',
    headers: { Accept: 'application/json' },
    signal,
  });
  return await handleResponse<{ success: boolean; dish_id: string; message: string }>(res);
}

export async function generateRecipeSuggestion(
  request: GenerateRecipeRequest,
  signal?: AbortSignal
): Promise<GenerateRecipeResponse> {
  const res = await fetch(`${getApiBase()}${API_ROUTES.RECIPE_GENERATE}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(request),
    signal,
  });
  const data = await handleResponse<GenerateRecipeResponse>(res);
  const activeRecipe = data.recipe || data.suggested_recipe;
  return {
    ...data,
    recipe: activeRecipe!,
    suggested_recipe: activeRecipe,
  };
}

export async function calculateRecipeNutrition(
  request: CalculateNutritionRequest,
  signal?: AbortSignal
): Promise<CalculateNutritionResponse> {
  const res = await fetch(`${getApiBase()}${API_ROUTES.RECIPE_CALCULATE_NUTRITION}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(request),
    signal,
  });
  return await handleResponse<CalculateNutritionResponse>(res);
}

export function getDishThumbnailUrl(dishId: string): string {
  return `${getApiBase()}${API_ROUTES.DISH_THUMBNAIL(dishId)}`;
}

export interface RandomTestSample {
  index: number;
  image_rel_path: string;
  true_class: string;
  predicted_class: string;
  confidence: number;
  confidence_pct: string;
  is_correct: boolean;
  status_label: string;
  split: string;
  note: string;
}

export async function fetchRandomTestSample(seed?: number, signal?: AbortSignal): Promise<RandomTestSample> {
  const url = new URL(`${getApiBase()}/api/random-test-sample`, window.location.origin);
  if (seed !== undefined) url.searchParams.set('seed', seed.toString());
  const res = await fetch(url.toString(), {
    headers: { Accept: 'application/json' },
    signal,
  });
  return await handleResponse<RandomTestSample>(res);
}

export async function fetchExplainRegions(
  file: File,
  targetClassIdx?: number,
  signal?: AbortSignal
): Promise<ExplainRegionsResponse> {
  const formData = new FormData();
  formData.append('file', file);
  if (typeof targetClassIdx === 'number') {
    formData.append('target_class_idx', targetClassIdx.toString());
  }

  const res = await fetch(`${getApiBase()}/api/explain/regions`, {
    method: 'POST',
    body: formData,
    signal,
  });

  return await handleResponse<ExplainRegionsResponse>(res);
}

export async function fetchExplainNeighbors(
  file: File,
  signal?: AbortSignal
): Promise<ExplainNeighborsResponse> {
  const formData = new FormData();
  formData.append('file', file);

  const res = await fetch(`${getApiBase()}/api/explain/neighbors`, {
    method: 'POST',
    body: formData,
    signal,
  });

  return await handleResponse<ExplainNeighborsResponse>(res);
}

export async function fetchExplainFeatures(
  file: File,
  targetClassIdx?: number,
  signal?: AbortSignal
): Promise<ExplainFeaturesResponse> {
  const formData = new FormData();
  formData.append('file', file);
  if (typeof targetClassIdx === 'number') {
    formData.append('target_class_idx', targetClassIdx.toString());
  }

  const res = await fetch(`${getApiBase()}/api/explain/features`, {
    method: 'POST',
    body: formData,
    signal,
  });

  return await handleResponse<ExplainFeaturesResponse>(res);
}

export async function fetchExplainContrast(
  file: File,
  alternativeClassIdx: number,
  targetClassIdx?: number,
  signal?: AbortSignal
): Promise<ExplainContrastResponse> {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('alternative_class_idx', alternativeClassIdx.toString());
  if (typeof targetClassIdx === 'number') {
    formData.append('target_class_idx', targetClassIdx.toString());
  }

  const res = await fetch(`${getApiBase()}/api/explain/contrast`, {
    method: 'POST',
    body: formData,
    signal,
  });

  return await handleResponse<ExplainContrastResponse>(res);
}

export function getReferenceThumbnailUrl(referenceId: number): string {
  return `${getApiBase()}/api/reference/${encodeURIComponent(referenceId)}`;
}

export async function analyzeIngredients(
  file: File,
  signal?: AbortSignal
): Promise<IngredientAnalysisResponse> {
  const formData = new FormData();
  formData.append('file', file);

  const res = await fetch(`${getApiBase()}/api/ingredients/analyze`, {
    method: 'POST',
    body: formData,
    signal,
  });

  return await handleResponse<IngredientAnalysisResponse>(res);
}

// ---- Phase 2: Smart Nutrition Intelligence API Client ----

export async function estimateNutrition(
  req: NutritionEstimateRequest,
  signal?: AbortSignal
): Promise<NutritionEstimateResponse> {
  const res = await fetch(`${getApiBase()}/api/nutrition/estimate`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(req),
    signal,
  });

  return await handleResponse<NutritionEstimateResponse>(res);
}

export async function fetchNutritionReference(
  foodKey: string,
  signal?: AbortSignal
): Promise<NutritionReferenceRecord> {
  const res = await fetch(`${getApiBase()}/api/nutrition/reference/${encodeURIComponent(foodKey)}`, {
    method: 'GET',
    signal,
  });

  return await handleResponse<NutritionReferenceRecord>(res);
}

export async function fetchSupportedFoods(
  signal?: AbortSignal
): Promise<{ foods: SupportedFood[] }> {
  const res = await fetch(`${getApiBase()}/api/nutrition/foods`, {
    method: 'GET',
    signal,
  });

  return await handleResponse<{ foods: SupportedFood[] }>(res);
}

// ---- Phase 3: Smart Food Substitution Engine API Client ----

export async function getSubstitutionRecommendations(
  req: SubstitutionRecommendationRequest,
  signal?: AbortSignal
): Promise<SubstitutionRecommendationResponse> {
  const res = await fetch(`${getApiBase()}/api/substitutions/recommend`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(req),
    signal,
  });

  return await handleResponse<SubstitutionRecommendationResponse>(res);
}

export async function compareSubstitutions(
  req: SubstitutionCompareRequest,
  signal?: AbortSignal
): Promise<SubstitutionCompareResponse> {
  const res = await fetch(`${getApiBase()}/api/substitutions/compare`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(req),
    signal,
  });

  return await handleResponse<SubstitutionCompareResponse>(res);
}

export async function getSubstitutionPreferences(
  signal?: AbortSignal
): Promise<SubstitutionPreferencesConfigResponse> {
  const res = await fetch(`${getApiBase()}/api/substitutions/preferences`, {
    method: 'GET',
    headers: {
      Accept: 'application/json',
    },
    signal,
  });

  return await handleResponse<SubstitutionPreferencesConfigResponse>(res);
}

// ==========================================
// Phase 6: Multi-Food Recognition & Detection
// ==========================================

export async function detectMultiFood(
  file: File,
  confidenceThreshold: number = 0.25,
  classifyCrops: boolean = true,
  signal?: AbortSignal
): Promise<MultiFoodDetectionResponse> {
  const formData = new FormData();
  formData.append('file', file);

  const params = new URLSearchParams({
    confidence_threshold: confidenceThreshold.toString(),
    classify_crops: classifyCrops.toString(),
  });

  const res = await fetch(`${getApiBase()}/api/v3/recognition/detect?${params.toString()}`, {
    method: 'POST',
    body: formData,
    signal,
  });

  return await handleResponse<MultiFoodDetectionResponse>(res);
}

export async function classifyV3(
  file: File,
  signal?: AbortSignal
): Promise<V3ClassifyResponse> {
  const formData = new FormData();
  formData.append('file', file);

  const res = await fetch(`${getApiBase()}/api/v3/recognition/classify`, {
    method: 'POST',
    body: formData,
    signal,
  });

  return await handleResponse<V3ClassifyResponse>(res);
}

export async function fetchRecognitionModels(
  signal?: AbortSignal
): Promise<RecognitionModelsResponse> {
  const res = await fetch(`${getApiBase()}/api/v3/recognition/models`, {
    headers: { Accept: 'application/json' },
    signal,
  });

  return await handleResponse<RecognitionModelsResponse>(res);
}

// ==========================================
// Phase 6B: Food Segmentation & Visual Isolation
// ==========================================

export async function segmentFood(
  file: File,
  confidenceThreshold: number = 0.25,
  classifyCrops: boolean = true,
  generatePngOverlay: boolean = false,
  signal?: AbortSignal
): Promise<FoodSegmentationResponse> {
  const formData = new FormData();
  formData.append('file', file);

  const params = new URLSearchParams({
    confidence_threshold: confidenceThreshold.toString(),
    classify_crops: classifyCrops.toString(),
    generate_png_overlay: generatePngOverlay.toString(),
  });

  const res = await fetch(`${getApiBase()}/api/v3/segmentation/predict?${params.toString()}`, {
    method: 'POST',
    body: formData,
    signal,
  });

  return await handleResponse<FoodSegmentationResponse>(res);
}

export async function fetchSegmentationModels(
  signal?: AbortSignal
): Promise<SegmentationModelsResponse> {
  const res = await fetch(`${getApiBase()}/api/v3/segmentation/models`, {
    headers: { Accept: 'application/json' },
    signal,
  });

  return await handleResponse<SegmentationModelsResponse>(res);
}

// ==========================================
// Phase 6C: Portion Estimation & Volume Intelligence
// ==========================================

export async function estimatePortion(
  file: File,
  confidenceThreshold: number = 0.25,
  referenceObjectId?: string,
  customPixelsPerCm?: number,
  allowGeometricHeuristics: boolean = true,
  signal?: AbortSignal
): Promise<PortionEstimationResponse> {
  const formData = new FormData();
  formData.append('file', file);

  const params = new URLSearchParams({
    confidence_threshold: confidenceThreshold.toString(),
    allow_geometric_heuristics: allowGeometricHeuristics.toString(),
  });

  if (referenceObjectId) {
    params.append('reference_object_id', referenceObjectId);
  }
  if (customPixelsPerCm !== undefined && customPixelsPerCm > 0) {
    params.append('custom_pixels_per_cm', customPixelsPerCm.toString());
  }

  const res = await fetch(`${getApiBase()}/api/v3/portion/estimate?${params.toString()}`, {
    method: 'POST',
    body: formData,
    signal,
  });

  return await handleResponse<PortionEstimationResponse>(res);
}

export async function correctPortion(
  request: PortionCorrectionRequest,
  signal?: AbortSignal
): Promise<PortionCorrectionResponse> {
  const res = await fetch(`${getApiBase()}/api/v3/portion/correct`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(request),
    signal,
  });

  return await handleResponse<PortionCorrectionResponse>(res);
}

export async function fetchPortionProfiles(
  signal?: AbortSignal
): Promise<PortionProfilesResponse> {
  const res = await fetch(`${getApiBase()}/api/v3/portion/profiles`, {
    headers: { Accept: 'application/json' },
    signal,
  });

  return await handleResponse<PortionProfilesResponse>(res);
}

// ==========================================
// Phase 6D: Ingredient Intelligence & Recipe Understanding
// ==========================================

export async function analyzeIngredientsV3(
  file: File,
  dishHint?: string,
  confidenceThreshold: number = 0.20,
  includeRecipeReference: boolean = true,
  signal?: AbortSignal
): Promise<IngredientAnalysisV3Response> {
  const formData = new FormData();
  formData.append('file', file);

  const params = new URLSearchParams({
    confidence_threshold: confidenceThreshold.toString(),
    include_recipe_reference: includeRecipeReference.toString(),
  });

  if (dishHint) {
    params.append('dish_hint', dishHint);
  }

  const res = await fetch(`${getApiBase()}/api/v3/ingredients/analyze?${params.toString()}`, {
    method: 'POST',
    body: formData,
    signal,
  });

  return await handleResponse<IngredientAnalysisV3Response>(res);
}

export async function fetchIngredientCatalog(
  signal?: AbortSignal
): Promise<IngredientCatalogResponse> {
  const res = await fetch(`${getApiBase()}/api/v3/ingredients/catalog`, {
    headers: { Accept: 'application/json' },
    signal,
  });

  return await handleResponse<IngredientCatalogResponse>(res);
}

export async function fetchRecipeReference(
  dishId: string,
  signal?: AbortSignal
): Promise<RecipeReferenceV3> {
  const res = await fetch(`${getApiBase()}/api/v3/recipes/${encodeURIComponent(dishId)}`, {
    headers: { Accept: 'application/json' },
    signal,
  });

  return await handleResponse<RecipeReferenceV3>(res);
}

// ==========================================
// Phase 6E: Multimodal Food Intelligence Assistant
// ==========================================

export async function sendAssistantMessageV3(params: {
  message: string;
  file?: File | null;
  conversationId?: string | null;
  context?: AssistantContextInput | null;
  includeUserContext?: boolean;
  signal?: AbortSignal;
}): Promise<AssistantChatResponse> {
  const { message, file, conversationId, context, includeUserContext = false, signal } = params;

  if (file) {
    const formData = new FormData();
    formData.append('message', message);
    formData.append('file', file);
    if (conversationId) formData.append('conversation_id', conversationId);
    if (context) formData.append('context_json', JSON.stringify(context));
    formData.append('include_user_context', includeUserContext.toString());

    const res = await fetch(`${getApiBase()}/api/v3/assistant/chat`, {
      method: 'POST',
      body: formData,
      signal,
    });
    return await handleResponse<AssistantChatResponse>(res);
  } else {
    const payload: AssistantChatRequest = {
      message,
      conversation_id: conversationId,
      context,
      include_user_context: includeUserContext,
    };

    const res = await fetch(`${getApiBase()}/api/v3/assistant/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(payload),
      signal,
    });
    return await handleResponse<AssistantChatResponse>(res);
  }
}

export async function resetAssistantConversationV3(
  conversationId: string,
  signal?: AbortSignal
): Promise<AssistantResetResponse> {
  const res = await fetch(`${getApiBase()}/api/v3/assistant/reset`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({ conversation_id: conversationId }),
    signal,
  });
  return await handleResponse<AssistantResetResponse>(res);
}

export async function fetchAssistantStatusV3(
  signal?: AbortSignal
): Promise<AssistantStatusResponse> {
  const res = await fetch(`${getApiBase()}/api/v3/assistant/status`, {
    headers: { Accept: 'application/json' },
    signal,
  });
  return await handleResponse<AssistantStatusResponse>(res);
}

// ==========================================
// Phase 6F: Advanced Personalized Nutrition Intelligence
// ==========================================

export async function fetchAdvancedNutritionInsights(params?: {
  endDate?: string;
  days?: number;
  timezone?: string;
  profileId?: string;
  signal?: AbortSignal;
}): Promise<AdvancedNutritionInsightsResponse> {
  const searchParams = new URLSearchParams();
  if (params?.endDate) searchParams.set('end_date', params.endDate);
  if (params?.days) searchParams.set('days', params.days.toString());
  if (params?.timezone) searchParams.set('timezone', params.timezone);
  if (params?.profileId) searchParams.set('profile_id', params.profileId);

  const query = searchParams.toString();
  const url = `${getApiBase()}/api/v3/nutrition/insights${query ? `?${query}` : ''}`;
  const res = await fetch(url, {
    headers: { Accept: 'application/json' },
    signal: params?.signal,
  });
  return await handleResponse<AdvancedNutritionInsightsResponse>(res);
}

export async function fetchPersonalizedRecommendations(params?: {
  limit?: number;
  timezone?: string;
  profileId?: string;
  signal?: AbortSignal;
}): Promise<PersonalizedRecommendationsResponse> {
  const searchParams = new URLSearchParams();
  if (params?.limit) searchParams.set('limit', params.limit.toString());
  if (params?.timezone) searchParams.set('timezone', params.timezone);
  if (params?.profileId) searchParams.set('profile_id', params.profileId);

  const query = searchParams.toString();
  const url = `${getApiBase()}/api/v3/nutrition/recommendations${query ? `?${query}` : ''}`;
  const res = await fetch(url, {
    headers: { Accept: 'application/json' },
    signal: params?.signal,
  });
  return await handleResponse<PersonalizedRecommendationsResponse>(res);
}

export async function fetchNutritionPatterns(params?: {
  days?: number;
  timezone?: string;
  profileId?: string;
  signal?: AbortSignal;
}): Promise<AdvancedNutritionInsightsResponse> {
  const searchParams = new URLSearchParams();
  if (params?.days) searchParams.set('days', params.days.toString());
  if (params?.timezone) searchParams.set('timezone', params.timezone);
  if (params?.profileId) searchParams.set('profile_id', params.profileId);

  const query = searchParams.toString();
  const url = `${getApiBase()}/api/v3/nutrition/patterns${query ? `?${query}` : ''}`;
  const res = await fetch(url, {
    headers: { Accept: 'application/json' },
    signal: params?.signal,
  });
  return await handleResponse<AdvancedNutritionInsightsResponse>(res);
}

export async function fetchContextualSubstitutions(params: {
  foodId: string;
  profileId?: string;
  signal?: AbortSignal;
}): Promise<ContextualSubstitutionsResponse> {
  const searchParams = new URLSearchParams({ food_id: params.foodId });
  if (params.profileId) searchParams.set('profile_id', params.profileId);

  const url = `${getApiBase()}/api/v3/nutrition/substitutions?${searchParams.toString()}`;
  const res = await fetch(url, {
    headers: { Accept: 'application/json' },
    signal: params.signal,
  });
  return await handleResponse<ContextualSubstitutionsResponse>(res);
}









