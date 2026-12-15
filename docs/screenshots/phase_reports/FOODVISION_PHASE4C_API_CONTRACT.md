# FOODVISION AI — PHASE 4C API CONTRACT SPECIFICATION
## Visual Similarity Search & Reference Food Discovery Interface

**Specification Version:** 1.0.0  
**Status:** **AUTHORITATIVE PRODUCTION SPECIFICATION**  
**Base URL:** `/api/discovery`  
**Phase:** Phase 4C — Visual Similarity Search Engine & Backend API Foundation  
**Date:** 2026-11-03  

---

## 1. ARCHITECTURAL OVERVIEW

The FoodVision Discovery API provides visual similarity search and reference gallery discovery endpoints. It enables clients to:
- Retrieve paginated, filtered dishes from the 160-item foundational food gallery.
- Query dishes using uploaded food photographs to retrieve visually similar reference items.
- Inspect detailed culinary, nutritional, and licensing attribution metadata.
- Fetch verified display images and thumbnails securely with path-traversal protection.
- Monitor service readiness and model state.

All endpoints strictly adhere to RESTful conventions, strongly typed Pydantic request/response validation, and bounded concurrency controls.

---

## 2. ENDPOINT DIRECTORY

| Method | Path | Summary | Content-Type | Auth |
|---|---|---|---|---|
| `GET` | `/api/discovery/health` | Health, readiness, and diagnostics | `application/json` | None |
| `GET` | `/api/discovery/catalog` | Paginated reference food catalog | `application/json` | None |
| `POST` | `/api/discovery/similar` | Visual similarity search from image | `multipart/form-data` | None |
| `GET` | `/api/discovery/dishes/{dish_id}` | Detailed reference dish metadata | `application/json` | None |
| `GET` | `/api/discovery/assets/{asset_type}/{filename}` | Secure gallery image and thumbnail serving | Binary (`image/webp`) | None |

---

## 3. ENDPOINT SPECIFICATIONS

### 3.1 Service Health & Readiness: `GET /api/discovery/health`

Returns operational status, model engine loading state, embedding matrix verification, and catalog readiness.

#### Query Parameters
*None.*

#### Response Status Codes
- `200 OK`: Service operational or degraded state returned.

#### Response Body Schema (`DiscoveryHealthResponse`)
```json
{
  "status": "ok",
  "service": "visual_discovery",
  "model_loaded": true,
  "gallery_loaded": true,
  "catalog_loaded": true,
  "gallery_size": 160,
  "embedding_dimension": 768,
  "checkpoint_sha256_verified": true,
  "search_engine_status": "operational"
}
```

---

### 3.2 Reference Gallery Catalog: `GET /api/discovery/catalog`

Returns a paginated list of foundational reference dishes with optional cuisine and category filtering.

#### Query Parameters
| Parameter | Type | Required | Default | Constraints | Description |
|---|---|---|---|---|---|
| `page` | `integer` | No | `1` | $\ge 1$ | 1-indexed page number |
| `page_size` | `integer` | No | `20` | $1 \le \text{page\_size} \le 50$ | Maximum items per page |
| `cuisine` | `string` | No | `null` | String | Case-insensitive filter (e.g. `indian`, `italian`) |
| `category` | `string` | No | `null` | String | Case-insensitive filter (e.g. `breakfast`, `dessert`) |

#### Response Status Codes
- `200 OK`: Successfully retrieved catalog items.
- `422 Unprocessable Entity`: Invalid query parameters.

#### Response Body Schema (`DiscoveryCatalogResponse`)
```json
{
  "items": [
    {
      "dish_id": "dish_masala_dosa_001",
      "food_id": "dish_masala_dosa_001",
      "name": "Masala Dosa",
      "aliases": [
        "Dosa",
        "Masale Dose"
      ],
      "description": "Crisp fermented rice and lentil crepe stuffed with spiced potato masala, served with coconut chutney and sambar.",
      "cuisine": "indian",
      "category": "breakfast",
      "meal_type": "breakfast",
      "ingredients": [
        "Fermented rice batter",
        "Black gram (urad dal)",
        "Potatoes",
        "Mustard seeds",
        "Curry leaves",
        "Turmeric",
        "Green chilies"
      ],
      "dietary_flags": {
        "is_vegetarian": true,
        "is_vegan": true,
        "is_gluten_free": true,
        "is_dairy_free": true,
        "is_nut_free": true
      },
      "culinary_tags": [
        "south_indian",
        "fermented",
        "crispy",
        "spiced",
        "street_food"
      ],
      "serving_assumptions": {
        "standard_portion_desc": "1 dosa with 50g sambar and 30g chutney",
        "portion_weight_g": 220.0
      },
      "nutrition_summary": {
        "calories_kcal": 360.0,
        "protein_g": 7.5,
        "carbohydrates_g": 58.0,
        "fat_g": 11.2,
        "fiber_g": 4.5,
        "sodium_mg": 580.0
      },
      "nutrition_provenance": "estimated_reference_match",
      "image_url": "/api/discovery/assets/images/dish_masala_dosa_001.webp",
      "thumbnail_url": "/api/discovery/assets/thumbnails/dish_masala_dosa_001.webp",
      "attribution": {
        "photographer": "Nisha Ramesh",
        "license_name": "CC BY-SA 4.0",
        "license_version": "4.0",
        "license_url": "https://creativecommons.org/licenses/by-sa/4.0/",
        "source_name": "Wikimedia Commons",
        "source_url": "https://commons.wikimedia.org/wiki/File:Masala_Dosa_with_Chutney_and_Sambar.jpg",
        "attribution_text": "Photograph by Nisha Ramesh, licensed under CC BY-SA 4.0 via Wikimedia Commons.",
        "attribution_required": true
      }
    }
  ],
  "total": 160,
  "page": 1,
  "page_size": 20,
  "total_pages": 8
}
```

---

### 3.3 Visual Similarity Search: `POST /api/discovery/similar`

Accepts an uploaded food photograph, extracts an $L_2$-normalized 768-dimensional visual feature embedding using ConvNeXt-Tiny, and computes vectorized cosine similarities against all 160 precomputed reference gallery vectors. Returns Top-K ranked dishes.

#### Request Headers
- `Content-Type: multipart/form-data`

#### Form Parameters
| Field Name | Type | Required | Default | Constraints | Description |
|---|---|---|---|---|---|
| `image` | `file` | Yes | — | JPEG, PNG, WebP $\le$ 10MB | Uploaded food image |
| `top_k` | `integer` | No | `5` | $1 \le \text{top\_k} \le 20$ | Number of similar dishes to return |
| `similarity_threshold` | `float` | No | `null` | $-1.0 \le t \le 1.0$ | Optional uncalibrated minimum visual similarity score filter |

#### Response Status Codes
- `200 OK`: Successfully computed visual similarity search.
- `400 Bad Request`: Empty image upload or unreadable file stream.
- `413 Content Too Large`: Upload exceeds 10MB limit.
- `415 Unsupported Media Type`: Non-image file format (GIF, BMP, TIFF, PDF).
- `422 Unprocessable Entity`: Corrupt image stream, dimensions $< 16\times 16$, or invalid `top_k`.
- `503 Service Unavailable`: Feature extraction model or gallery matrix uninitialized.

#### Response Body Schema (`VisualSimilarityResponse`)
```json
{
  "query": {
    "model": "ConvNeXt-Tiny",
    "embedding_dimension": 768,
    "search_method": "cosine_similarity"
  },
  "results": [
    {
      "dish_id": "dish_masala_dosa_001",
      "food_id": "dish_masala_dosa_001",
      "name": "Masala Dosa",
      "cuisine": "indian",
      "category": "breakfast",
      "visual_similarity_score": 1.0,
      "image_url": "/api/discovery/assets/images/dish_masala_dosa_001.webp",
      "thumbnail_url": "/api/discovery/assets/thumbnails/dish_masala_dosa_001.webp",
      "nutrition_summary": {
        "calories_kcal": 360.0,
        "protein_g": 7.5,
        "carbohydrates_g": 58.0,
        "fat_g": 11.2,
        "fiber_g": 4.5,
        "sodium_mg": 580.0
      },
      "nutrition_provenance": "estimated_reference_match",
      "attribution": {
        "photographer": "Nisha Ramesh",
        "license_name": "CC BY-SA 4.0",
        "license_version": "4.0",
        "license_url": "https://creativecommons.org/licenses/by-sa/4.0/",
        "source_name": "Wikimedia Commons",
        "source_url": "https://commons.wikimedia.org/wiki/File:Masala_Dosa_with_Chutney_and_Sambar.jpg",
        "attribution_text": "Photograph by Nisha Ramesh, licensed under CC BY-SA 4.0 via Wikimedia Commons.",
        "attribution_required": true
      }
    },
    {
      "dish_id": "dish_crispy_spring_rolls_104",
      "food_id": "dish_crispy_spring_rolls_104",
      "name": "Crispy Vegetable Spring Rolls",
      "cuisine": "chinese",
      "category": "appetizer",
      "visual_similarity_score": 0.2697,
      "image_url": "/api/discovery/assets/images/dish_crispy_spring_rolls_104.webp",
      "thumbnail_url": "/api/discovery/assets/thumbnails/dish_crispy_spring_rolls_104.webp",
      "nutrition_summary": {
        "calories_kcal": 280.0,
        "protein_g": 5.0,
        "carbohydrates_g": 32.0,
        "fat_g": 14.5,
        "fiber_g": 3.0,
        "sodium_mg": 460.0
      },
      "nutrition_provenance": "estimated_reference_match",
      "attribution": {
        "photographer": "Takeaway",
        "license_name": "CC BY-SA 3.0",
        "license_version": "3.0",
        "license_url": "https://creativecommons.org/licenses/by-sa/3.0/",
        "source_name": "Wikimedia Commons",
        "source_url": "https://commons.wikimedia.org/wiki/File:Spring_rolls_deep_fried.jpg",
        "attribution_text": "Photograph by Takeaway, licensed under CC BY-SA 3.0 via Wikimedia Commons.",
        "attribution_required": true
      }
    }
  ],
  "total_results": 2,
  "processing_time_ms": 145.28
}
```

> [!IMPORTANT]
> **Interpretation Rule:** The `visual_similarity_score` represents the **Cosine-based Visual Similarity Score** within the ConvNeXt-Tiny feature space (computed as the normalized dot product in $[-1.0, 1.0]$). It must NEVER be presented to users as classification probability, prediction confidence, or nutritional equivalence.

---

### 3.4 Dish Details: `GET /api/discovery/dishes/{dish_id}`

Retrieves complete culinary, nutritional, serving, and copyright metadata for a reference gallery dish.

#### Path Parameters
| Parameter | Type | Required | Description |
|---|---|---|---|
| `dish_id` | `string` | Yes | Unique dish ID (e.g. `dish_masala_dosa_001` or `masala_dosa_001`) |

#### Response Status Codes
- `200 OK`: Dish found and metadata returned.
- `404 Not Found`: Dish ID does not exist in catalog.

#### Response Body Schema (`DiscoveryDishDetails`)
```json
{
  "dish_id": "dish_masala_dosa_001",
  "food_id": "dish_masala_dosa_001",
  "name": "Masala Dosa",
  "aliases": [
    "Dosa",
    "Masale Dose"
  ],
  "description": "Crisp fermented rice and lentil crepe stuffed with spiced potato masala, served with coconut chutney and sambar.",
  "cuisine": "indian",
  "category": "breakfast",
  "meal_type": "breakfast",
  "ingredients": [
    "Fermented rice batter",
    "Black gram (urad dal)",
    "Potatoes",
    "Mustard seeds",
    "Curry leaves",
    "Turmeric",
    "Green chilies"
  ],
  "dietary_flags": {
    "is_vegetarian": true,
    "is_vegan": true,
    "is_gluten_free": true,
    "is_dairy_free": true,
    "is_nut_free": true
  },
  "culinary_tags": [
    "south_indian",
    "fermented",
    "crispy",
    "spiced",
    "street_food"
  ],
  "serving_assumptions": {
    "standard_portion_desc": "1 dosa with 50g sambar and 30g chutney",
    "portion_weight_g": 220.0
  },
  "nutrition_summary": {
    "calories_kcal": 360.0,
    "protein_g": 7.5,
    "carbohydrates_g": 58.0,
    "fat_g": 11.2,
    "fiber_g": 4.5,
    "sodium_mg": 580.0
  },
  "nutrition_provenance": "estimated_reference_match",
  "image_url": "/api/discovery/assets/images/dish_masala_dosa_001.webp",
  "thumbnail_url": "/api/discovery/assets/thumbnails/dish_masala_dosa_001.webp",
  "attribution": {
    "photographer": "Nisha Ramesh",
    "license_name": "CC BY-SA 4.0",
    "license_version": "4.0",
    "license_url": "https://creativecommons.org/licenses/by-sa/4.0/",
    "source_name": "Wikimedia Commons",
    "source_url": "https://commons.wikimedia.org/wiki/File:Masala_Dosa_with_Chutney_and_Sambar.jpg",
    "attribution_text": "Photograph by Nisha Ramesh, licensed under CC BY-SA 4.0 via Wikimedia Commons.",
    "attribution_required": true
  },
  "embedding_row": 0
}
```

---

### 3.5 Asset Serving Endpoint: `GET /api/discovery/assets/{asset_type}/{filename}`

Securely streams approved reference images and thumbnails to web and mobile clients.

#### Path Parameters
| Parameter | Type | Required | Description |
|---|---|---|---|
| `asset_type` | `string` | Yes | Must be strictly one of `images` (512x512 WebP) or `thumbnails` (128x128 WebP). Archival `originals` are rejected with HTTP 403 Forbidden. |
| `filename` | `string` | Yes | Valid image filename belonging to an approved catalog record (e.g. `dish_masala_dosa_001.webp`) |

#### Security Boundaries
1. **Public Asset Restriction:** Only approved 512x512 WebP display masters (`images`) and 128x128 WebP thumbnails (`thumbnails`) are served. Requests for `originals` return HTTP 403 Forbidden.
2. **Catalog & Provenance Gating:** The filename must belong to an active reference catalog record with verified licensing and redistribution approval. Unrecognized or unverified filenames return HTTP 404 Not Found.
3. **Path Traversal Protection:** Sequence checks block `..`, `/`, and `\`.
4. **Directory Confinement:** Physical target path is asserted to reside strictly inside `backend/data/discovery_assets/{asset_type}/`.
5. **MIME Integrity:** Emits `Content-Type: image/webp` with `X-Content-Type-Options: nosniff`.
6. **Caching Headers:** Emits `Cache-Control: public, max-age=86400` (24-hour client caching).
7. **Filesystem Path Concealment:** Zero host filesystem paths are leaked in HTTP error responses.

#### Response Status Codes
- `200 OK`: Binary WebP image content streamed.
- `400 Bad Request`: Directory traversal attempt or malformed filename.
- `403 Forbidden`: Request for prohibited asset type (e.g. `originals`).
- `404 Not Found`: Asset type invalid, filename unrecognized, or file does not exist.

---

## 4. ERROR ENVELOPE FORMAT

All HTTP 4xx and 5xx errors emitted by the discovery router use standard error structures:

```json
{
  "detail": "Parameter 'top_k' must be between 1 and 20 (received 25)."
}
```

When schema validation fails via FastAPI / Pydantic, the standard 422 validation structure is returned:
```json
{
  "detail": [
    {
      "type": "greater_than_equal",
      "loc": ["query", "page"],
      "msg": "Input should be greater than or equal to 1",
      "input": 0
    }
  ]
}
```

