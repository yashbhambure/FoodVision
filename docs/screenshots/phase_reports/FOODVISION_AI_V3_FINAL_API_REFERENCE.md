# FOODVISION AI VERSION 3.0 — FINAL API REFERENCE
## Complete Master API Catalog & Endpoint Contract Specification

**Document ID:** `FV-V3-API-001`  
**Release Version:** FoodVision AI Version 3.0  
**Phase:** Phase 6G — Final Release & Verification  
**Date:** November 7, 2026  
**Status:** CANONICAL PRODUCTION API SPECIFICATION  
**Base Server URL:** `http://localhost:8000`  

---

### 1. API OVERVIEW & VERSIONING TAXONOMY

FoodVision AI Version 3.0 organizes its public and internal contracts across versioned namespaces:
- `/api/v1`: Core baseline classification, explainability, taught dishes, substitutions, visual discovery, and Phase 5 personalized nutrition management.
- `/api/v3`: Advanced multimodal computer vision (Phase 6), including multi-food detection (6A), instance segmentation (6B), portion estimation (6C), ingredient intelligence (6D), conversational assistant (6E), and advanced nutrition patterns (6F).

---

### 2. PHASE 6 ADVANCED MULTIMODAL ENDPOINTS (`/api/v3`)

#### 2.1 Multi-Food Recognition & Detection (Phase 6A)

##### `POST /api/v3/recognition/detect`
Performs multi-food object detection, generating localized bounding boxes, primary detector confidences, and optional fine-grained ConvNeXt-Tiny crop refinement.

- **Request:** `multipart/form-data`
  - `file` *(UploadFile, required)*: Food image (JPEG, PNG, WebP; max 15MB).
  - `confidence_threshold` *(float, optional, default: 0.25, range: [0.05, 0.95])*: Minimum detector confidence.
  - `iou_threshold` *(float, optional, default: 0.45, range: [0.10, 0.90])*: NMS IoU threshold.
  - `classify_crops` *(bool, optional, default: true)*: Runs ConvNeXt-Tiny refinement on detected crops.
- **Response (200 OK):** `MultiFoodDetectionResponse`
  ```json
  {
    "detected_items": [
      {
        "item_id": "det_0_pizza",
        "label": "Pizza",
        "confidence": 0.842,
        "box": { "x_min": 0.05, "y_min": 0.1, "x_max": 0.55, "y_max": 0.8 },
        "pixel_box": { "x_min": 32, "y_min": 48, "x_max": 352, "y_max": 384, "width": 320, "height": 336 },
        "fine_grained_class": "Pizza",
        "fine_grained_confidence": 0.948,
        "source": "detector_refined"
      }
    ],
    "total_detected": 1,
    "fallback_used": false,
    "image_width": 640,
    "image_height": 480,
    "model_name": "YOLOv8n + ConvNeXt-Tiny Hybrid",
    "inference_latency_ms": 362.9
  }
  ```

##### `GET /api/v3/recognition/models`
Returns runtime metadata, parameter counts, and status of active detection models.

---

#### 2.2 Food Segmentation & Visual Isolation (Phase 6B)

##### `POST /api/v3/segmentation/predict`
Generates binary instance masks, decimated SVG-compatible polygon contours, and spatial metadata.

- **Request:** `multipart/form-data`
  - `file` *(UploadFile, required)*: Food photograph.
  - `confidence_threshold` *(float, optional, default: 0.25)*.
  - `generate_png_overlay` *(bool, optional, default: false)*: Returns base64 transparent RGBA overlay.
- **Response (200 OK):** `FoodSegmentationResponse`
  ```json
  {
    "segmented_items": [
      {
        "segment_id": "seg_0_pizza",
        "label": "Pizza",
        "confidence": 0.969,
        "mask_area_percentage": 15.1,
        "contour_points": [ [0.12, 0.22], [0.14, 0.25] ],
        "svg_points": "120,220 140,250 ...",
        "refined_food_name": "Pizza"
      }
    ],
    "total_segments": 1,
    "fallback_used": false,
    "model_name": "YOLOv8n-seg",
    "inference_latency_ms": 358.47
  }
  ```

---

#### 2.3 Portion Estimation & Volume Intelligence (Phase 6C)

##### `POST /api/v3/portion/estimate`
Translates 2D masks into 3D geometric primitives, metric surface area, volume, and mass in grams.

- **Request:** `multipart/form-data`
  - `file` *(UploadFile, required)*: Food image.
  - `reference_object_id` *(string, optional, e.g. "dining_plate_26cm", "bank_card_8.56cm")*: Calibration scale reference.
  - `dish_hint` *(string, optional)*: Known food category hint.
- **Response (200 OK):** `PortionEstimationResponse`
  ```json
  {
    "portions": [
      {
        "food_label": "Pizza",
        "estimated_weight_g": 295.7,
        "uncertainty_min_g": 236.6,
        "uncertainty_max_g": 354.8,
        "uncertainty_percentage": 20.0,
        "estimated_volume_cm3": 434.9,
        "geometric_primitive": "disc_cylinder",
        "culinary_density_g_cm3": 0.68,
        "calibration_mode": "reference_object",
        "scaled_calories": 787.0
      }
    ],
    "disclaimer": "Portion estimates are calculated using optical geometric modeling and standard culinary density tables; actual home-cooked weights will vary."
  }
  ```

##### `POST /api/v3/portion/correct`
Allows users to enter verified scale weights, scaling USDA nutrients with zero error in $< 75\ \mu\text{s}$.

---

#### 2.4 Ingredient Intelligence & Recipe Understanding (Phase 6D)

##### `POST /api/v3/ingredients/analyze`
Extracts surface ingredients and associates canonical recipe components.

- **Request:** `multipart/form-data`
  - `file` *(UploadFile, required)*: Food photograph.
  - `dish_name` *(string, optional)*: Explicit dish key hint.
- **Response (200 OK):** `IngredientAnalysisV3Response`
  ```json
  {
    "identified_dish": "Pizza",
    "ingredients": [
      {
        "ingredient_id": "ing_wheat_flour",
        "name": "Wheat Flour",
        "is_visible": false,
        "source": "recipe_reference",
        "confidence": null,
        "dietary_flags": { "is_vegetarian": true, "is_vegan": true, "is_gluten_free": false }
      }
    ],
    "dietary_assessment": {
      "is_vegetarian": null,
      "is_vegan": false,
      "is_gluten_free": false,
      "is_dairy_free": false,
      "is_nut_free": true
    },
    "potential_allergens": ["Wheat", "Milk"],
    "evidence_status": "partially_inferred"
  }
  ```

---

#### 2.5 Multimodal Food Intelligence Assistant (Phase 6E)

##### `POST /api/v3/assistant/chat`
Conversational endpoint grounded in structured vision and nutrition context.

- **Request (JSON or Multipart):**
  - `message` *(string, required)*: User query.
  - `file` *(UploadFile, optional)*: Image to interpret.
  - `conversation_id` *(string, optional)*: Session identifier for context continuation.
  - `context` *(JSON object, optional)*: Vision output context (dish name, calories, portion).
  - `include_user_context` *(bool, optional, default: false)*: Profile opt-in.
- **Response (200 OK):** `AssistantChatResponse`
  ```json
  {
    "conversation_id": "conv_9a8f21bc",
    "reply": "Based on the visual analysis, this is Masala Dosa (~295 kcal, 180g serving). It represents approximately 14.8% of your 2000 kcal daily energy target.",
    "provider_used": "MockGroundedFoodAssistantProvider",
    "grounded_sources": ["FoodVision Catalog / USDA FDC", "ConvNeXt-Tiny"],
    "disclaimer": "Informational dietary suggestion only; not medical or clinical nutrition therapy."
  }
  ```

##### `POST /api/v3/assistant/reset`
Clears conversation turns from the local in-memory LRU session cache.

---

#### 2.6 Advanced Personalized Nutrition Intelligence (Phase 6F)

##### `GET /api/v3/nutrition/insights`
Full consumption patterns, meal slot distributions, Shannon diversity entropy, and WoW trends.
- **Query Params:** `days` (int, default 7), `end_date` (YYYY-MM-DD), `timezone` (string), `profile_id` (string).
- **Response (200 OK):** `AdvancedNutritionInsightsResponse` (Full metric payload).

##### `GET /api/v3/nutrition/recommendations`
Deterministic food suggestions closing profile gaps and enforcing dietary constraints.
- **Query Params:** `limit` (int, default 6), `timezone` (string), `profile_id` (string).
- **Response (200 OK):** `PersonalizedRecommendationsResponse`.

##### `GET /api/v3/nutrition/substitutions`
Contextual substitutions for a target `food_id` computing calorie/protein deltas.
- **Query Params:** `food_id` (string, required), `profile_id` (string, optional).
- **Response (200 OK):** `ContextualSubstitutionsResponse`.

---

### 3. PHASE 5 PERSONALIZED NUTRITION ENDPOINTS (`/api/v1`)

| Endpoint | Method | Description |
|---|---|---|
| `/api/v1/nutrition/calculate` | `POST` | Calculates portion-scaled nutrients from catalog reference food ID. |
| `/api/v1/user/profile` | `GET` / `PUT` | Fetches or updates user nutritional targets and dietary preferences. |
| `/api/v1/user/logs` | `POST` / `GET` | Logs confirmed meals; retrieves daily meal logs by date. |
| `/api/v1/user/history` | `GET` | Historical meal logs with pagination and date range filters. |
| `/api/v1/user/analytics/daily` | `GET` | Daily aggregate nutrients, meal breakdown, and target progress. |
| `/api/v1/user/analytics/weekly` | `GET` | 7-day logged-day averages and data completeness disclosure. |
| `/api/v1/user/plans` | `POST` / `GET` | Deterministic meal plan generation (1, 3, 7 days). |
| `/api/v1/user/export` | `GET` | Complete privacy data export as structured JSON. |
| `/api/v1/user/delete` | `DELETE` | Permanent deletion requiring confirmation phrase `"DELETE MY FOODVISION DATA"`. |

---

### 4. CORE RECOGNITION & DISCOVERY ENDPOINTS (`/api/v1`)

| Endpoint | Method | Description |
|---|---|---|
| `/api/v1/predict` | `POST` | Core Food-101 ConvNeXt-Tiny classifier (Top-1, Top-5, reliability). |
| `/api/v1/health` | `GET` | System health check (model loaded, device, architecture). |
| `/api/v1/explain` | `POST` | Grad-CAM spatial activation heatmaps. |
| `/api/v1/dishes` | `GET` / `POST` | Few-shot taught dish catalog management. |
| `/api/v1/discovery/search` | `GET` | Multi-cuisine semantic vector discovery search. |
| `/api/v1/substitutions/recommend` | `POST` | Smart food substitution engine matching calorie targets. |

---

### 5. SYSTEM ERROR CODES & EXCEPTIONS

| Status Code | Error Condition |
|---|---|
| `400 Bad Request` | Malformed multipart boundaries, illegal parameter values. |
| `404 Not Found` | Unknown dish identifier or missing profile ID. |
| `413 Content Too Large` | Image upload exceeds 15 MB limit. |
| `415 Unsupported Media Type` | File signature sniffing fails; non-image binary uploaded. |
| `422 Unprocessable Content` | Parameter validation failure (e.g. `days < 1` or corrupt image bytes). |
| `500 Internal Server Error` | Unexpected runtime exception (sanitized stack trace logged server-side). |

