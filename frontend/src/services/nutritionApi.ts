/**
 * frontend/src/services/nutritionApi.ts
 * =====================================
 * Centralized, typed API Client for FoodVision AI Phase 5:
 * Personalized Nutrition Intelligence & Smart Meal Planning.
 *
 * Provides full typed coverage for:
 *   - Profile & Target Management (GET / PUT / Acknowledge Disclaimer)
 *   - Dynamic Portion-Scaled Calculation (POST /api/nutrition/calculate)
 *   - Meal Logging & Daily Aggregations (POST / GET / PUT / DELETE /api/nutrition/logs)
 *   - Smart Meal Planning Engine (POST /api/nutrition/plan/generate)
 *   - Individual Slot Replacement (POST /api/nutrition/plan/replace-item)
 *   - Saved Meal Plans Persistence (POST / GET / DELETE /api/nutrition/plans)
 */

import {
  type CuisineInsightsRequest,
  type CuisineInsightsResponse,
  type DailyAnalyticsRequest,
  type DailyAnalyticsResponse,
  type DailyLogsResponse,
  type DeleteAllUserDataResponse,
  type DeleteLogResponse,
  type DeleteSavedPlanResponse,
  type ExportNutritionDataRequest,
  type FrequentFoodsRequest,
  type FrequentFoodsResponse,
  type GenerateMealPlanRequest,
  type LoggedMealRecord,
  type LogMealRequest,
  type MealHistoryRequest,
  type MealHistoryResponse,
  type MealPlanResponse,
  type NutritionDataExportJSON,
  type PlanDetailProgressResponse,
  type PlansProgressResponse,
  type PortionCalculationItem,
  type PortionCalculationResponse,
  type PrivacyInventoryResponse,
  type ReplaceSlotItemRequest,
  type ReplaceSlotItemResponse,
  type ResetProfileResponse,
  type SavedPlanMetadata,
  type SavedPlansListResponse,
  type UpdateMealLogRequest,
  type UpdateProfileRequest,
  type UserNutritionProfile,
  type WeeklyAnalyticsRequest,
  type WeeklyAnalyticsResponse,
  isCuisineInsightsResponse,
  isDailyAnalyticsResponse,
  isDailyLogsResponse,
  isDeleteAllUserDataResponse,
  isFrequentFoodsResponse,
  isMealHistoryResponse,
  isMealPlanResponse,
  isNutritionDataExportJSON,
  isPlanDetailProgressResponse,
  isPlansProgressResponse,
  isPrivacyInventoryResponse,
  isResetProfileResponse,
  isSavedPlansListResponse,
  isUserNutritionProfile,
  isWeeklyAnalyticsResponse,
} from '../types/nutrition';
import { ApiError, getApiBase } from './api';

export const MIN_PORTION_WEIGHT_G = 1.0;
export const MAX_PORTION_WEIGHT_G = 2000.0;

/**
 * Resolves a thumbnail or asset URL to an absolute URL based on the active backend base.
 */
export function resolveNutritionAssetUrl(pathOrUrl?: string | null): string {
  if (!pathOrUrl) return '';
  // Plans saved before the thumbnail fix may include the catalog's disk path.
  pathOrUrl = pathOrUrl.replace(
    /^\/api\/discovery\/assets\/thumbnails\/backend\/data\/discovery_assets\/thumbnails\//,
    '/api/discovery/assets/thumbnails/',
  );
  if (pathOrUrl.startsWith('http://') || pathOrUrl.startsWith('https://') || pathOrUrl.startsWith('data:')) {
    return pathOrUrl;
  }
  const base = getApiBase();
  const cleanBase = base.endsWith('/') ? base.slice(0, -1) : base;
  const cleanPath = pathOrUrl.startsWith('/') ? pathOrUrl : `/${pathOrUrl}`;
  return `${cleanBase}${cleanPath}`;
}

/**
 * Validates a portion weight in grams against the authoritative 1.0g - 2000.0g boundary.
 */
export function validatePortionInput(input: string | number): {
  valid: boolean;
  value?: number;
  error?: string;
} {
  const num = typeof input === 'number' ? input : parseFloat(String(input).trim());
  if (isNaN(num)) {
    return { valid: false, error: 'Portion weight must be a valid number.' };
  }
  if (num < MIN_PORTION_WEIGHT_G) {
    return {
      valid: false,
      error: `Portion weight must be at least ${MIN_PORTION_WEIGHT_G}g.`,
    };
  }
  if (num > MAX_PORTION_WEIGHT_G) {
    return {
      valid: false,
      error: `Portion weight cannot exceed ${MAX_PORTION_WEIGHT_G}g.`,
    };
  }
  return { valid: true, value: Math.round(num * 100) / 100 };
}

// ---------------------------------------------------------------------------
// Profile & Target Endpoints
// ---------------------------------------------------------------------------

/**
 * Retrieves the active user nutrition profile. Auto-initializes if not yet created.
 */
export async function fetchNutritionProfile(signal?: AbortSignal): Promise<UserNutritionProfile> {
  const base = getApiBase();
  const res = await fetch(`${base}/api/nutrition/profile`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal,
  });

  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new ApiError(res.status, errorBody.detail || 'Failed to retrieve nutrition profile.');
  }

  const data = await res.json();
  if (!isUserNutritionProfile(data)) {
    throw new ApiError(500, 'Malformed nutrition profile received from server.');
  }
  return data;
}

/**
 * Updates daily targets, dietary restrictions, or preferences for the active profile.
 */
export async function updateNutritionProfile(
  payload: UpdateProfileRequest,
  signal?: AbortSignal
): Promise<UserNutritionProfile> {
  const base = getApiBase();
  const res = await fetch(`${base}/api/nutrition/profile`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(payload),
    signal,
  });

  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new ApiError(res.status, errorBody.detail || 'Failed to update nutrition profile.');
  }

  return res.json();
}

/**
 * Explicitly acknowledges the nutrition and dietary advisory disclaimer.
 */
export async function acknowledgeDisclaimer(signal?: AbortSignal): Promise<UserNutritionProfile> {
  const base = getApiBase();
  const res = await fetch(`${base}/api/nutrition/profile/acknowledge-disclaimer`, {
    method: 'POST',
    headers: { Accept: 'application/json' },
    signal,
  });

  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new ApiError(res.status, errorBody.detail || 'Failed to acknowledge disclaimer.');
  }

  return res.json();
}

// ---------------------------------------------------------------------------
// Dynamic Portion-Scaled Calculation Endpoint
// ---------------------------------------------------------------------------

/**
 * Calculates exact portion-scaled nutrient values for catalog dishes.
 */
export async function calculatePortionNutrients(
  items: PortionCalculationItem[],
  signal?: AbortSignal
): Promise<PortionCalculationResponse> {
  const base = getApiBase();
  const res = await fetch(`${base}/api/nutrition/calculate`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({ items }),
    signal,
  });

  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new ApiError(res.status, errorBody.detail || 'Portion calculation failed.');
  }

  return res.json();
}

// ---------------------------------------------------------------------------
// Meal Logging Endpoints
// ---------------------------------------------------------------------------

/**
 * Logs a consumed meal record.
 */
export async function logMeal(
  payload: LogMealRequest,
  signal?: AbortSignal
): Promise<LoggedMealRecord> {
  const base = getApiBase();
  const res = await fetch(`${base}/api/nutrition/logs`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(payload),
    signal,
  });

  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new ApiError(res.status, errorBody.detail || 'Failed to log consumed meal.');
  }

  return res.json();
}

/**
 * Retrieves all meal logs and aggregated target progress for a specific date (YYYY-MM-DD).
 */
export async function fetchDailyLogs(
  date?: string,
  signal?: AbortSignal
): Promise<DailyLogsResponse> {
  const base = getApiBase();
  const url = date
    ? `${base}/api/nutrition/logs/daily?date=${encodeURIComponent(date)}`
    : `${base}/api/nutrition/logs/daily`;

  const res = await fetch(url, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal,
  });

  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new ApiError(res.status, errorBody.detail || 'Failed to fetch daily meal logs.');
  }

  const data = await res.json();
  if (!isDailyLogsResponse(data)) {
    throw new ApiError(500, 'Malformed daily logs payload received from server.');
  }
  return data;
}

/**
 * Retrieves paginated meal history with optional date range, category, food search query, and timezone.
 */
export async function fetchMealHistory(
  params?: MealHistoryRequest,
  signal?: AbortSignal
): Promise<MealHistoryResponse> {
  const base = getApiBase();
  const searchParams = new URLSearchParams();
  if (params?.start_date) searchParams.set('start_date', params.start_date);
  if (params?.end_date) searchParams.set('end_date', params.end_date);
  if (params?.meal_category && params.meal_category !== 'all') {
    searchParams.set('meal_category', params.meal_category);
  }
  if (params?.query && params.query.trim()) {
    searchParams.set('query', params.query.trim());
  }
  if (params?.timezone) {
    searchParams.set('timezone', params.timezone);
  }
  if (typeof params?.limit === 'number') {
    searchParams.set('limit', String(params.limit));
  }
  if (typeof params?.offset === 'number') {
    searchParams.set('offset', String(params.offset));
  }

  const queryStr = searchParams.toString();
  const url = `${base}/api/nutrition/logs/history${queryStr ? `?${queryStr}` : ''}`;
  const res = await fetch(url, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal,
  });

  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new ApiError(res.status, errorBody.detail || 'Failed to fetch meal history.');
  }

  const data = await res.json();
  if (!isMealHistoryResponse(data)) {
    throw new ApiError(500, 'Malformed meal history payload received from server.');
  }
  return data;
}

/**
 * Updates portion weight, category, timestamp, or notes on an existing meal log.
 */
export async function updateMealLog(
  logId: string,
  payload: UpdateMealLogRequest,
  signal?: AbortSignal
): Promise<LoggedMealRecord> {
  const base = getApiBase();
  const res = await fetch(`${base}/api/nutrition/logs/${encodeURIComponent(logId)}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(payload),
    signal,
  });

  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new ApiError(res.status, errorBody.detail || 'Failed to update meal log.');
  }

  return res.json();
}

/**
 * Deletes a meal log record.
 */
export async function deleteMealLog(
  logId: string,
  signal?: AbortSignal
): Promise<DeleteLogResponse> {
  const base = getApiBase();
  const res = await fetch(`${base}/api/nutrition/logs/${encodeURIComponent(logId)}`, {
    method: 'DELETE',
    headers: { Accept: 'application/json' },
    signal,
  });

  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new ApiError(res.status, errorBody.detail || 'Failed to delete meal log entry.');
  }

  return res.json();
}

// ---------------------------------------------------------------------------
// Smart Meal Planning Engine Endpoints
// ---------------------------------------------------------------------------

/**
 * Generates a deterministic, personalized meal plan for single_meal, 1_day, 3_day, or 7_day horizons.
 */
export async function generateMealPlan(
  payload: GenerateMealPlanRequest,
  signal?: AbortSignal
): Promise<MealPlanResponse> {
  const base = getApiBase();
  const res = await fetch(`${base}/api/nutrition/plan/generate`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(payload),
    signal,
  });

  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new ApiError(res.status, errorBody.detail || 'Meal plan generation failed.');
  }

  const data = await res.json();
  if (!isMealPlanResponse(data)) {
    throw new ApiError(500, 'Malformed meal plan payload received from server.');
  }
  return data;
}

/**
 * Replaces an individual dish in a meal plan slot with the next-best deterministic candidate.
 */
export async function replaceSlotItem(
  payload: ReplaceSlotItemRequest,
  signal?: AbortSignal
): Promise<ReplaceSlotItemResponse> {
  const base = getApiBase();
  const res = await fetch(`${base}/api/nutrition/plan/replace-item`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(payload),
    signal,
  });

  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new ApiError(res.status, errorBody.detail || 'Slot replacement failed.');
  }

  return res.json();
}

// ---------------------------------------------------------------------------
// Saved Meal Plans Endpoints
// ---------------------------------------------------------------------------

/**
 * Persists a generated meal plan with a custom plan name.
 */
export async function saveMealPlan(
  plan: MealPlanResponse,
  planName: string,
  signal?: AbortSignal
): Promise<SavedPlanMetadata> {
  const base = getApiBase();
  const res = await fetch(`${base}/api/nutrition/plans`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({ plan_name: planName, plan }),
    signal,
  });

  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new ApiError(res.status, errorBody.detail || 'Failed to save meal plan.');
  }

  return res.json();
}

/**
 * Lists all saved meal plan metadata for the active user.
 */
export async function fetchSavedMealPlans(signal?: AbortSignal): Promise<SavedPlansListResponse> {
  const base = getApiBase();
  const res = await fetch(`${base}/api/nutrition/plans`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal,
  });

  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new ApiError(res.status, errorBody.detail || 'Failed to list saved meal plans.');
  }

  const data = await res.json();
  if (!isSavedPlansListResponse(data)) {
    throw new ApiError(500, 'Malformed saved plans list payload.');
  }
  return data;
}

/**
 * Retrieves the full MealPlanResponse of a saved meal plan by plan_id.
 */
export async function fetchSavedMealPlan(
  planId: string,
  signal?: AbortSignal
): Promise<MealPlanResponse> {
  const base = getApiBase();
  const res = await fetch(`${base}/api/nutrition/plans/${encodeURIComponent(planId)}`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal,
  });

  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new ApiError(res.status, errorBody.detail || `Saved meal plan '${planId}' not found.`);
  }

  const data = await res.json();
  if (!isMealPlanResponse(data)) {
    throw new ApiError(500, 'Malformed saved meal plan payload.');
  }
  return data;
}

/**
 * Deletes a saved meal plan from the database.
 */
export async function deleteSavedMealPlan(
  planId: string,
  signal?: AbortSignal
): Promise<DeleteSavedPlanResponse> {
  const base = getApiBase();
  const res = await fetch(`${base}/api/nutrition/plans/${encodeURIComponent(planId)}`, {
    method: 'DELETE',
    headers: { Accept: 'application/json' },
    signal,
  });

  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new ApiError(res.status, errorBody.detail || 'Failed to delete saved meal plan.');
  }

  return res.json();
}

/**
 * Retrieves daily nutrition analytics for a specific calendar date and timezone.
 */
export async function fetchDailyAnalytics(
  params?: DailyAnalyticsRequest,
  signal?: AbortSignal
): Promise<DailyAnalyticsResponse> {
  const base = getApiBase();
  const queryParams = new URLSearchParams();
  if (params?.date) queryParams.set('date', params.date);
  if (params?.timezone) queryParams.set('timezone', params.timezone);

  const qs = queryParams.toString();
  const url = `${base}/api/nutrition/analytics/daily${qs ? `?${qs}` : ''}`;
  const res = await fetch(url, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal,
  });

  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new ApiError(
      res.status,
      errorBody.detail || 'Failed to fetch daily nutrition analytics.'
    );
  }

  const data = await res.json();
  if (!isDailyAnalyticsResponse(data)) {
    throw new ApiError(500, 'Malformed daily analytics payload.');
  }
  return data;
}

/**
 * Retrieves multi-day / weekly nutrition analytics, trends, category breakdowns,
 * and logged-day averages.
 */
export async function fetchWeeklyAnalytics(
  params?: WeeklyAnalyticsRequest,
  signal?: AbortSignal
): Promise<WeeklyAnalyticsResponse> {
  const base = getApiBase();
  const queryParams = new URLSearchParams();
  if (params?.end_date) queryParams.set('end_date', params.end_date);
  if (params?.days !== undefined) queryParams.set('days', String(params.days));
  if (params?.timezone) queryParams.set('timezone', params.timezone);

  const qs = queryParams.toString();
  const url = `${base}/api/nutrition/analytics/weekly${qs ? `?${qs}` : ''}`;
  const res = await fetch(url, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal,
  });

  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new ApiError(
      res.status,
      errorBody.detail || 'Failed to fetch weekly nutrition analytics.'
    );
  }

  const data = await res.json();
  if (!isWeeklyAnalyticsResponse(data)) {
    throw new ApiError(500, 'Malformed weekly analytics payload.');
  }
  return data;
}

/**
 * Retrieves progress summaries for all saved meal plans, including completion status,
 * linked slots count, and planned vs. logged summaries.
 */
export async function fetchSavedPlansProgress(
  signal?: AbortSignal
): Promise<PlansProgressResponse> {
  const base = getApiBase();
  const url = `${base}/api/nutrition/analytics/plans`;
  const res = await fetch(url, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal,
  });

  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new ApiError(
      res.status,
      errorBody.detail || 'Failed to fetch saved plans progress.'
    );
  }

  const data = await res.json();
  if (!isPlansProgressResponse(data)) {
    throw new ApiError(500, 'Malformed saved plans progress payload.');
  }
  return data;
}

/**
 * Retrieves detailed progress breakdown and slot comparisons for a single saved meal plan.
 */
export async function fetchPlanProgressDetail(
  planId: string,
  signal?: AbortSignal
): Promise<PlanDetailProgressResponse> {
  const base = getApiBase();
  const url = `${base}/api/nutrition/analytics/plans/${encodeURIComponent(planId)}`;
  const res = await fetch(url, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal,
  });

  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new ApiError(
      res.status,
      errorBody.detail || 'Failed to fetch plan progress detail.'
    );
  }

  const data = await res.json();
  if (!isPlanDetailProgressResponse(data)) {
    throw new ApiError(500, 'Malformed plan progress detail payload.');
  }
  return data;
}

/**
 * Retrieves frequently logged foods and portion metrics aggregated across a selected period.
 */
export async function fetchFrequentFoods(
  params?: FrequentFoodsRequest,
  signal?: AbortSignal
): Promise<FrequentFoodsResponse> {
  const base = getApiBase();
  const queryParams = new URLSearchParams();
  if (params?.period) queryParams.set('period', params.period);
  if (params?.limit !== undefined) queryParams.set('limit', String(params.limit));
  if (params?.timezone) queryParams.set('timezone', params.timezone);

  const qs = queryParams.toString();
  const url = `${base}/api/nutrition/analytics/foods${qs ? `?${qs}` : ''}`;
  const res = await fetch(url, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal,
  });

  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new ApiError(
      res.status,
      errorBody.detail || 'Failed to fetch frequently logged foods.'
    );
  }

  const data = await res.json();
  if (!isFrequentFoodsResponse(data)) {
    throw new ApiError(500, 'Malformed frequent foods payload.');
  }
  return data;
}

/**
 * Retrieves cuisine distribution and diversity insights based on actual logged meals,
 * with separate views for profile preferences and planned plan cuisines.
 */
export async function fetchCuisineInsights(
  params?: CuisineInsightsRequest,
  signal?: AbortSignal
): Promise<CuisineInsightsResponse> {
  const base = getApiBase();
  const queryParams = new URLSearchParams();
  if (params?.period) queryParams.set('period', params.period);
  if (params?.timezone) queryParams.set('timezone', params.timezone);

  const qs = queryParams.toString();
  const url = `${base}/api/nutrition/analytics/cuisines${qs ? `?${qs}` : ''}`;
  const res = await fetch(url, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal,
  });

  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new ApiError(
      res.status,
      errorBody.detail || 'Failed to fetch cuisine insights.'
    );
  }

  const data = await res.json();
  if (!isCuisineInsightsResponse(data)) {
    throw new ApiError(500, 'Malformed cuisine insights payload.');
  }
  return data;
}

// ---------------------------------------------------------------------------
// Phase 5E Stage 6: Privacy Management, Data Export & Deletion
// ---------------------------------------------------------------------------

/**
 * Retrieves the personal data inventory and transparency metrics across all user tables.
 */
export async function fetchPrivacyInventory(
  signal?: AbortSignal
): Promise<PrivacyInventoryResponse> {
  const base = getApiBase();
  const url = `${base}/api/nutrition/privacy/inventory`;
  const res = await fetch(url, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal,
  });

  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new ApiError(
      res.status,
      errorBody.detail || 'Failed to fetch privacy inventory.'
    );
  }

  const data = await res.json();
  if (!isPrivacyInventoryResponse(data)) {
    throw new ApiError(500, 'Malformed privacy inventory payload.');
  }
  return data;
}

/**
 * Exports personal nutrition data snapshot as structured JSON.
 */
export async function exportNutritionDataJson(
  params?: ExportNutritionDataRequest,
  signal?: AbortSignal
): Promise<NutritionDataExportJSON> {
  const base = getApiBase();
  const queryParams = new URLSearchParams({ format: 'json' });
  if (params?.include_profile !== undefined) queryParams.set('include_profile', String(params.include_profile));
  if (params?.include_meal_logs !== undefined) queryParams.set('include_meal_logs', String(params.include_meal_logs));
  if (params?.include_saved_plans !== undefined) queryParams.set('include_saved_plans', String(params.include_saved_plans));
  if (params?.include_analytics !== undefined) queryParams.set('include_analytics', String(params.include_analytics));

  const url = `${base}/api/nutrition/privacy/export?${queryParams.toString()}`;
  const res = await fetch(url, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal,
  });

  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new ApiError(
      res.status,
      errorBody.detail || 'Failed to export nutrition data.'
    );
  }

  const data = await res.json();
  if (!isNutritionDataExportJSON(data)) {
    throw new ApiError(500, 'Malformed export JSON payload.');
  }
  return data;
}

/**
 * Exports personal nutrition data and downloads as a file blob (JSON or CSV).
 */
export async function exportNutritionDataBlob(
  params?: ExportNutritionDataRequest,
  signal?: AbortSignal
): Promise<{ blob: Blob; filename: string }> {
  const base = getApiBase();
  const queryParams = new URLSearchParams();
  const fmt = params?.format || 'json';
  queryParams.set('format', fmt);
  if (fmt === 'csv' && params?.section) queryParams.set('section', params.section);
  if (params?.include_profile !== undefined) queryParams.set('include_profile', String(params.include_profile));
  if (params?.include_meal_logs !== undefined) queryParams.set('include_meal_logs', String(params.include_meal_logs));
  if (params?.include_saved_plans !== undefined) queryParams.set('include_saved_plans', String(params.include_saved_plans));
  if (params?.include_analytics !== undefined) queryParams.set('include_analytics', String(params.include_analytics));

  const url = `${base}/api/nutrition/privacy/export?${queryParams.toString()}`;
  const res = await fetch(url, {
    method: 'GET',
    headers: {
      Accept: fmt === 'csv' ? 'text/csv' : 'application/json',
    },
    signal,
  });

  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new ApiError(
      res.status,
      errorBody.detail || 'Failed to export personal data.'
    );
  }

  // Extract filename from Content-Disposition if present
  let filename = fmt === 'csv' ? `foodvision_${params?.section || 'meal_logs'}.csv` : 'foodvision_nutrition_export.json';
  const cd = res.headers.get('content-disposition');
  if (cd) {
    const match = cd.match(/filename="?([^";]+)"?/i);
    if (match && match[1]) {
      filename = match[1];
    }
  }

  const blob = await res.blob();
  return { blob, filename };
}

/**
 * Resets nutrition profile to documented application defaults while preserving meal logs and saved plans.
 */
export async function resetNutritionProfile(
  signal?: AbortSignal
): Promise<ResetProfileResponse> {
  const base = getApiBase();
  const url = `${base}/api/nutrition/privacy/reset-profile`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { Accept: 'application/json' },
    signal,
  });

  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new ApiError(
      res.status,
      errorBody.detail || 'Failed to reset nutrition profile.'
    );
  }

  const data = await res.json();
  if (!isResetProfileResponse(data)) {
    throw new ApiError(500, 'Malformed reset profile payload.');
  }
  return data;
}

/**
 * Permanently deletes all personal user records (meal logs, saved plans, profile reset)
 * within an ACID database transaction. Requires explicit confirmation phrase.
 */
export async function deleteAllUserData(
  confirmationPhrase: string,
  signal?: AbortSignal
): Promise<DeleteAllUserDataResponse> {
  const base = getApiBase();
  const url = `${base}/api/nutrition/privacy/user-data`;
  const res = await fetch(url, {
    method: 'DELETE',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({ confirmation_phrase: confirmationPhrase }),
    signal,
  });

  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    throw new ApiError(
      res.status,
      errorBody.detail || 'Failed to delete personal user data.'
    );
  }

  const data = await res.json();
  if (!isDeleteAllUserDataResponse(data)) {
    throw new ApiError(500, 'Malformed delete all user data payload.');
  }
  return data;
}




