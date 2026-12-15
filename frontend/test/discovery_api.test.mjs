import test from 'node:test';
import assert from 'node:assert/strict';

// Constants matching frontend/src/services/discoveryApi.ts
const MAX_DISCOVERY_UPLOAD_BYTES = 10 * 1024 * 1024; // 10MB
const SUPPORTED_DISCOVERY_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

function validateDiscoveryUploadFile(file) {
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

function resolveDiscoveryAssetUrl(pathOrUrl, apiBase = 'http://127.0.0.1:8000') {
  if (!pathOrUrl) return '';
  if (pathOrUrl.startsWith('http://') || pathOrUrl.startsWith('https://') || pathOrUrl.startsWith('data:')) {
    return pathOrUrl;
  }
  const cleanBase = apiBase.endsWith('/') ? apiBase.slice(0, -1) : apiBase;
  const cleanPath = pathOrUrl.startsWith('/') ? pathOrUrl : `/${pathOrUrl}`;
  return `${cleanBase}${cleanPath}`;
}

// Type Guards matching frontend/src/types/discovery.ts
function isDiscoveryCatalogResponse(obj) {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    'items' in obj &&
    Array.isArray(obj.items) &&
    'total' in obj &&
    'page' in obj &&
    'page_size' in obj &&
    'total_pages' in obj
  );
}

function isVisualSimilarityResponse(obj) {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    'query' in obj &&
    'results' in obj &&
    Array.isArray(obj.results) &&
    'total_results' in obj &&
    'processing_time_ms' in obj
  );
}

function isDiscoveryDishDetails(obj) {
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

function isDiscoveryHealthResponse(obj) {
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

test('validateDiscoveryUploadFile accepts valid JPEG, PNG, and WebP under 10MB', () => {
  const validJpeg = { size: 2 * 1024 * 1024, type: 'image/jpeg' };
  const validPng = { size: 5 * 1024 * 1024, type: 'image/png' };
  const validWebp = { size: 8 * 1024 * 1024, type: 'image/webp' };

  assert.equal(validateDiscoveryUploadFile(validJpeg).valid, true);
  assert.equal(validateDiscoveryUploadFile(validPng).valid, true);
  assert.equal(validateDiscoveryUploadFile(validWebp).valid, true);
});

test('validateDiscoveryUploadFile rejects files exceeding 10MB', () => {
  const oversizedFile = { size: 10 * 1024 * 1024 + 1, type: 'image/jpeg' };
  const result = validateDiscoveryUploadFile(oversizedFile);

  assert.equal(result.valid, false);
  assert.match(result.error, /exceeds maximum allowed limit of 10 MB/);
});

test('validateDiscoveryUploadFile rejects unsupported MIME types', () => {
  const gifFile = { size: 500 * 1024, type: 'image/gif' };
  const pdfFile = { size: 500 * 1024, type: 'application/pdf' };
  const svgFile = { size: 500 * 1024, type: 'image/svg+xml' };

  assert.equal(validateDiscoveryUploadFile(gifFile).valid, false);
  assert.match(validateDiscoveryUploadFile(gifFile).error, /Unsupported image format/);

  assert.equal(validateDiscoveryUploadFile(pdfFile).valid, false);
  assert.equal(validateDiscoveryUploadFile(svgFile).valid, false);
});

test('validateDiscoveryUploadFile rejects null or undefined file', () => {
  assert.equal(validateDiscoveryUploadFile(null).valid, false);
  assert.equal(validateDiscoveryUploadFile(undefined).valid, false);
});

test('resolveDiscoveryAssetUrl handles relative and absolute paths safely', () => {
  assert.equal(
    resolveDiscoveryAssetUrl('/api/discovery/assets/images/dish_001.webp', 'http://127.0.0.1:8000'),
    'http://127.0.0.1:8000/api/discovery/assets/images/dish_001.webp'
  );
  assert.equal(
    resolveDiscoveryAssetUrl('api/discovery/assets/thumbnails/dish_001.webp', 'http://127.0.0.1:8000'),
    'http://127.0.0.1:8000/api/discovery/assets/thumbnails/dish_001.webp'
  );
  assert.equal(
    resolveDiscoveryAssetUrl('https://upload.wikimedia.org/test.jpg', 'http://127.0.0.1:8000'),
    'https://upload.wikimedia.org/test.jpg'
  );
  assert.equal(
    resolveDiscoveryAssetUrl('data:image/webp;base64,AAA', 'http://127.0.0.1:8000'),
    'data:image/webp;base64,AAA'
  );
  assert.equal(resolveDiscoveryAssetUrl('', 'http://127.0.0.1:8000'), '');
});

test('isDiscoveryCatalogResponse validates schema structure correctly', () => {
  const validCatalog = {
    items: [
      {
        dish_id: 'dish_masala_dosa_001',
        food_id: 'dish_masala_dosa_001',
        name: 'Masala Dosa',
        aliases: ['Dosa'],
        cuisine: 'indian',
        category: 'breakfast',
        ingredients: ['rice', 'lentils', 'potato'],
        culinary_tags: ['crispy', 'savory'],
        nutrition_provenance: 'verified_usda_match',
        image_url: '/api/discovery/assets/images/dish_masala_dosa_001.webp',
        thumbnail_url: '/api/discovery/assets/thumbnails/dish_masala_dosa_001.webp',
      },
    ],
    total: 160,
    page: 1,
    page_size: 20,
    total_pages: 8,
  };

  assert.equal(isDiscoveryCatalogResponse(validCatalog), true);
  assert.equal(isDiscoveryCatalogResponse({ items: 'not an array' }), false);
  assert.equal(isDiscoveryCatalogResponse(null), false);
});

test('isVisualSimilarityResponse validates similarity envelope structure correctly', () => {
  const validSimilarity = {
    query: {
      model: 'ConvNeXt-Tiny',
      embedding_dimension: 768,
      search_method: 'cosine_similarity',
    },
    results: [
      {
        dish_id: 'dish_pizza_margherita_001',
        food_id: 'dish_pizza_margherita_001',
        name: 'Pizza Margherita',
        cuisine: 'italian',
        category: 'pizza',
        visual_similarity_score: 0.8924,
        image_url: '/api/discovery/assets/images/dish_pizza_margherita_001.webp',
        thumbnail_url: '/api/discovery/assets/thumbnails/dish_pizza_margherita_001.webp',
        nutrition_provenance: 'verified_usda_match',
      },
    ],
    total_results: 1,
    processing_time_ms: 124.5,
  };

  assert.equal(isVisualSimilarityResponse(validSimilarity), true);
  assert.equal(isVisualSimilarityResponse({ query: {} }), false);
  assert.equal(isVisualSimilarityResponse(null), false);
});

test('isDiscoveryDishDetails validates full metadata record correctly', () => {
  const validDetails = {
    dish_id: 'dish_sushi_nigiri_001',
    food_id: 'dish_sushi_nigiri_001',
    name: 'Sushi Nigiri',
    aliases: ['Nigirizushi'],
    description: 'Vinegared rice topped with fresh fish',
    cuisine: 'japanese',
    category: 'main',
    meal_type: 'dinner',
    ingredients: ['sushi rice', 'salmon', 'wasabi'],
    culinary_tags: ['raw', 'traditional'],
    nutrition_provenance: 'verified_usda_match',
    image_url: '/api/discovery/assets/images/dish_sushi_nigiri_001.webp',
    thumbnail_url: '/api/discovery/assets/thumbnails/dish_sushi_nigiri_001.webp',
  };

  assert.equal(isDiscoveryDishDetails(validDetails), true);
  assert.equal(isDiscoveryDishDetails({ name: 'Incomplete' }), false);
  assert.equal(isDiscoveryDishDetails(null), false);
});

test('isDiscoveryHealthResponse validates health diagnostics correctly', () => {
  const validHealth = {
    status: 'ok',
    service: 'visual_discovery',
    model_loaded: true,
    gallery_loaded: true,
    catalog_loaded: true,
    gallery_size: 160,
    embedding_dimension: 768,
    checkpoint_sha256_verified: true,
    search_engine_status: 'operational',
  };

  assert.equal(isDiscoveryHealthResponse(validHealth), true);
  assert.equal(isDiscoveryHealthResponse({ status: 'ok' }), false);
  assert.equal(isDiscoveryHealthResponse(null), false);
});

