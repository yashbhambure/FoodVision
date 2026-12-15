/**
 * frontend/src/services/discoveryApi.ts
 * Dedicated API Client for Visual Similarity Search and Food Discovery (Phase 4D).
 */

import {
  type DiscoveryCatalogResponse,
  type DiscoveryDishDetails,
  type DiscoveryHealthResponse,
  type DiscoverySearchParams,
  type DiscoverySearchResponse,
  type DiscoverySuggestionsResponse,
  type VisualSimilarityResponse,
  isDiscoveryCatalogResponse,
  isDiscoveryDishDetails,
  isDiscoveryHealthResponse,
  isDiscoverySearchResponse,
  isDiscoverySuggestionsResponse,
  isVisualSimilarityResponse,
} from '../types/discovery';
import { ApiError, getApiBase } from './api';

export const MAX_DISCOVERY_UPLOAD_BYTES = 10 * 1024 * 1024; // 10MB
export const SUPPORTED_DISCOVERY_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
];

/**
 * Resolves relative discovery asset URLs to absolute URLs.
 */
export function resolveDiscoveryAssetUrl(pathOrUrl: string): string {
  if (!pathOrUrl) return '';
  if (pathOrUrl.startsWith('http://') || pathOrUrl.startsWith('https://') || pathOrUrl.startsWith('data:')) {
    return pathOrUrl;
  }
  const base = getApiBase();
  const cleanBase = base.endsWith('/') ? base.slice(0, -1) : base;
  const cleanPath = pathOrUrl.startsWith('/') ? pathOrUrl : `/${pathOrUrl}`;
  return `${cleanBase}${cleanPath}`;
}

/**
 * Validates a client-side image file before upload.
 */
export function validateDiscoveryUploadFile(file: File | Blob): { valid: boolean; error?: string } {
  if (!file) {
    return { valid: false, error: 'No image file provided.' };
  }
  if (file.size > MAX_DISCOVERY_UPLOAD_BYTES) {
    const sizeMb = (file.size / (1024 * 1024)).toFixed(2);
    return {
      valid: false,
      error: `Image size (${sizeMb} MB) exceeds maximum allowed limit of 10 MB.`,
    };
  }
  if (file.type && !SUPPORTED_DISCOVERY_MIME_TYPES.includes(file.type.toLowerCase())) {
    return {
      valid: false,
      error: `Unsupported image format '${file.type}'. Allowed formats: JPEG, PNG, WebP.`,
    };
  }
  return { valid: true };
}

/**
 * Fetches discovery service health and readiness diagnostics.
 */
export async function fetchDiscoveryHealth(timeoutMs: number = 5000): Promise<DiscoveryHealthResponse> {
  const base = getApiBase();
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(`${base}/api/discovery/health`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    clearTimeout(timeoutId);

    if (!res.ok) {
      let detail = res.statusText;
      try {
        const body = await res.json();
        if (body?.detail) detail = typeof body.detail === 'string' ? body.detail : JSON.stringify(body.detail);
      } catch {}
      throw new ApiError(res.status, detail);
    }

    const data = await res.json();
    if (!isDiscoveryHealthResponse(data)) {
      throw new ApiError(502, 'Malformed discovery health response.');
    }
    return data;
  } catch (err: unknown) {
    clearTimeout(timeoutId);
    if (err instanceof ApiError) throw err;
    const msg = err instanceof Error ? err.message : 'Discovery health check failed';
    throw new ApiError(500, msg);
  }
}

/**
 * Fetches paginated dishes from the 160-dish reference gallery catalog.
 */
export async function fetchDiscoveryCatalog(options: {
  page?: number;
  pageSize?: number;
  cuisine?: string;
  category?: string;
  signal?: AbortSignal;
} = {}): Promise<DiscoveryCatalogResponse> {
  const { page = 1, pageSize = 20, cuisine, category, signal } = options;
  const base = getApiBase();

  const params = new URLSearchParams();
  params.set('page', String(Math.max(1, page)));
  params.set('page_size', String(Math.min(50, Math.max(1, pageSize))));
  if (cuisine && cuisine.trim()) {
    params.set('cuisine', cuisine.trim());
  }
  if (category && category.trim()) {
    params.set('category', category.trim());
  }

  try {
    const res = await fetch(`${base}/api/discovery/catalog?${params.toString()}`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal,
    });

    if (!res.ok) {
      let detail = res.statusText;
      try {
        const body = await res.json();
        if (body?.detail) detail = typeof body.detail === 'string' ? body.detail : JSON.stringify(body.detail);
      } catch {}
      throw new ApiError(res.status, detail);
    }

    const data = await res.json();
    if (!isDiscoveryCatalogResponse(data)) {
      throw new ApiError(502, 'Malformed discovery catalog response.');
    }
    return data;
  } catch (err: unknown) {
    if (err instanceof ApiError) throw err;
    const msg = err instanceof Error ? err.message : 'Failed to fetch discovery catalog';
    throw new ApiError(500, msg);
  }
}

/**
 * Performs visual similarity search against reference gallery using ConvNeXt-Tiny embeddings.
 */
export async function searchVisualSimilarity(
  image: File | Blob,
  topK: number = 5,
  similarityThreshold?: number | null,
  signal?: AbortSignal
): Promise<VisualSimilarityResponse> {
  const validation = validateDiscoveryUploadFile(image);
  if (!validation.valid) {
    throw new ApiError(400, validation.error || 'Invalid image file.');
  }

  const base = getApiBase();
  const formData = new FormData();
  formData.append('image', image);
  formData.append('top_k', String(Math.min(20, Math.max(1, topK))));
  if (similarityThreshold !== undefined && similarityThreshold !== null) {
    const clamped = Math.max(-1.0, Math.min(1.0, similarityThreshold));
    formData.append('similarity_threshold', String(clamped));
  }

  try {
    const res = await fetch(`${base}/api/discovery/similar`, {
      method: 'POST',
      body: formData,
      signal,
    });

    if (!res.ok) {
      let detail = res.statusText;
      try {
        const body = await res.json();
        if (body?.detail) detail = typeof body.detail === 'string' ? body.detail : JSON.stringify(body.detail);
      } catch {}
      throw new ApiError(res.status, detail);
    }

    const data = await res.json();
    if (!isVisualSimilarityResponse(data)) {
      throw new ApiError(502, 'Malformed visual similarity response.');
    }
    return data;
  } catch (err: unknown) {
    if (err instanceof ApiError) throw err;
    const msg = err instanceof Error ? err.message : 'Visual similarity search failed';
    throw new ApiError(500, msg);
  }
}

/**
 * Fetches comprehensive metadata for a single reference gallery dish.
 */
export async function fetchDiscoveryDishDetails(
  dishId: string,
  signal?: AbortSignal
): Promise<DiscoveryDishDetails> {
  if (!dishId || !dishId.trim()) {
    throw new ApiError(400, 'Invalid or empty dishId specification.');
  }

  const base = getApiBase();
  try {
    const res = await fetch(`${base}/api/discovery/dishes/${encodeURIComponent(dishId.trim())}`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal,
    });

    if (!res.ok) {
      let detail = res.statusText;
      try {
        const body = await res.json();
        if (body?.detail) detail = typeof body.detail === 'string' ? body.detail : JSON.stringify(body.detail);
      } catch {}
      throw new ApiError(res.status, detail);
    }

    const data = await res.json();
    if (!isDiscoveryDishDetails(data)) {
      throw new ApiError(502, 'Malformed dish details response.');
    }
    return data;
  } catch (err: unknown) {
    if (err instanceof ApiError) throw err;
    const msg = err instanceof Error ? err.message : 'Failed to fetch dish details';
    throw new ApiError(500, msg);
  }
}

/**
 * Searches the reference catalog using deterministic keyword scoring and multi-dimensional filters.
 */
export async function searchDiscoveryCatalog(
  params: DiscoverySearchParams = {}
): Promise<DiscoverySearchResponse> {
  const base = getApiBase();
  const searchParams = new URLSearchParams();

  if (params.q && params.q.trim()) searchParams.set('q', params.q.trim());
  if (params.cuisine && params.cuisine.trim()) searchParams.set('cuisine', params.cuisine.trim());
  if (params.category && params.category.trim()) searchParams.set('category', params.category.trim());
  if (params.meal_type && params.meal_type.trim()) searchParams.set('meal_type', params.meal_type.trim());
  if (params.is_vegetarian !== undefined) searchParams.set('is_vegetarian', String(params.is_vegetarian));
  if (params.is_vegan !== undefined) searchParams.set('is_vegan', String(params.is_vegan));
  if (params.is_gluten_free !== undefined) searchParams.set('is_gluten_free', String(params.is_gluten_free));
  if (params.is_dairy_free !== undefined) searchParams.set('is_dairy_free', String(params.is_dairy_free));
  if (params.is_nut_free !== undefined) searchParams.set('is_nut_free', String(params.is_nut_free));

  if (params.include_ingredients) {
    const inc = Array.isArray(params.include_ingredients)
      ? params.include_ingredients.join(',')
      : params.include_ingredients;
    if (inc.trim()) searchParams.set('include_ingredients', inc.trim());
  }
  if (params.exclude_ingredients) {
    const exc = Array.isArray(params.exclude_ingredients)
      ? params.exclude_ingredients.join(',')
      : params.exclude_ingredients;
    if (exc.trim()) searchParams.set('exclude_ingredients', exc.trim());
  }

  if (params.min_calories !== undefined && params.min_calories !== null) {
    searchParams.set('min_calories', String(params.min_calories));
  }
  if (params.max_calories !== undefined && params.max_calories !== null) {
    searchParams.set('max_calories', String(params.max_calories));
  }
  if (params.min_protein !== undefined && params.min_protein !== null) {
    searchParams.set('min_protein', String(params.min_protein));
  }
  if (params.max_protein !== undefined && params.max_protein !== null) {
    searchParams.set('max_protein', String(params.max_protein));
  }
  if (params.min_carbs !== undefined && params.min_carbs !== null) {
    searchParams.set('min_carbs', String(params.min_carbs));
  }
  if (params.max_carbs !== undefined && params.max_carbs !== null) {
    searchParams.set('max_carbs', String(params.max_carbs));
  }
  if (params.min_fat !== undefined && params.min_fat !== null) {
    searchParams.set('min_fat', String(params.min_fat));
  }
  if (params.max_fat !== undefined && params.max_fat !== null) {
    searchParams.set('max_fat', String(params.max_fat));
  }

  if (params.tag && params.tag.trim()) searchParams.set('tag', params.tag.trim());
  if (params.sort) searchParams.set('sort', params.sort.trim());

  searchParams.set('page', String(Math.max(1, params.page || 1)));
  searchParams.set('page_size', String(Math.min(50, Math.max(1, params.pageSize || 20))));

  try {
    const res = await fetch(`${base}/api/discovery/search?${searchParams.toString()}`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: params.signal,
    });

    if (!res.ok) {
      let detail = res.statusText;
      try {
        const body = await res.json();
        if (body?.detail) detail = typeof body.detail === 'string' ? body.detail : JSON.stringify(body.detail);
      } catch {}
      throw new ApiError(res.status, detail);
    }

    const data = await res.json();
    if (!isDiscoverySearchResponse(data)) {
      throw new ApiError(502, 'Malformed discovery search response.');
    }
    return data;
  } catch (err: unknown) {
    if (err instanceof ApiError) throw err;
    const msg = err instanceof Error ? err.message : 'Discovery search failed';
    throw new ApiError(500, msg);
  }
}

/**
 * Fetches keyword autocomplete suggestions based on catalog dish names and ingredients.
 */
export async function fetchSearchSuggestions(
  query: string,
  limit: number = 8,
  signal?: AbortSignal
): Promise<DiscoverySuggestionsResponse> {
  const cleanQ = query.trim();
  if (!cleanQ) {
    return { query, suggestions: [] };
  }

  const base = getApiBase();
  const searchParams = new URLSearchParams();
  searchParams.set('q', cleanQ);
  searchParams.set('limit', String(Math.min(20, Math.max(1, limit))));

  try {
    const res = await fetch(`${base}/api/discovery/search/suggestions?${searchParams.toString()}`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal,
    });

    if (!res.ok) {
      let detail = res.statusText;
      try {
        const body = await res.json();
        if (body?.detail) detail = typeof body.detail === 'string' ? body.detail : JSON.stringify(body.detail);
      } catch {}
      throw new ApiError(res.status, detail);
    }

    const data = await res.json();
    if (!isDiscoverySuggestionsResponse(data)) {
      throw new ApiError(502, 'Malformed search suggestions response.');
    }
    return data;
  } catch (err: unknown) {
    if (err instanceof ApiError) throw err;
    const msg = err instanceof Error ? err.message : 'Failed to fetch suggestions';
    throw new ApiError(500, msg);
  }
}

