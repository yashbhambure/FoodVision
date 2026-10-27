/**
 * frontend/src/services/api.ts
 * API client for FoodVision AI FastAPI backend.
 */

import {
  isMetricsResponse,
  isModelInfoResponse,
  isPredictionResponse,
  type BenchmarkResponse,
  type HealthResponse,
  type MetricsResponse,
  type ModelInfoResponse,
  type PredictionResponse,
} from '../types';

export const getApiBase = (): string => {
  if (typeof window !== 'undefined') {
    if (window.__FOODVISION_API_BASE__) {
      return window.__FOODVISION_API_BASE__;
    }
    // When served via FastAPI directly at port 8000, use relative paths
    if (window.location.port === '8000') {
      return '';
    }
    // Next.js dev server on port 3000 proxies to 8000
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
      // Use status text if JSON parse fails
    }
    throw new ApiError(res.status, errorDetail);
  }
  return res.json();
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

