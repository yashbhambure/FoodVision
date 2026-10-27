/**
 * frontend/src/services/api.ts
 * API client for FoodVision AI FastAPI backend.
 * Full coverage for prediction, explainability (Grad-CAM), and taught dishes.
 */

import {
  isMetricsResponse,
  isModelInfoResponse,
  isPredictionResponse,
  type BenchmarkResponse,
  type DeleteDishResponse,
  type ExplainResponse,
  type ExportDishesResponse,
  type HealthResponse,
  type ImportDishesResponse,
  type MetricsResponse,
  type ModelInfoResponse,
  type PatchDishRequest,
  type PredictionResponse,
  type TaughtDishListResponse,
  type TeachDishResponse,
} from '../types';

export const getApiBase = (): string => {
  if (typeof window !== 'undefined') {
    if (window.__FOODVISION_API_BASE__) {
      return window.__FOODVISION_API_BASE__;
    }
    if (window.location.port === '8000') {
      return '';
    }
    if (window.location.port === '3000') {
      return 'http://127.0.0.1:8000';
    }
  }
  return process.env.NEXT_PUBLIC_API_BASE_URL || 'http://127.0.0.1:8000';
};

export const API_BASE = getApiBase();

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

export async function teachDish(
  name: string,
  files: File[],
  estimatedCalories?: number,
  signal?: AbortSignal
): Promise<TeachDishResponse> {
  const formData = new FormData();
  formData.append('name', name);
  if (estimatedCalories !== undefined && estimatedCalories !== null && !isNaN(estimatedCalories)) {
    formData.append('estimated_calories', estimatedCalories.toString());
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
