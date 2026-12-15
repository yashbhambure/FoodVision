# FOODVISION AI — FINAL REST API REFERENCE
## Comprehensive OpenAPI-Aligned Endpoint Reference

**Project:** FoodVision AI  
**Release:** Version 2.0 (Phase 5F Final Release)  
**Document Classification:** Authoritative API Reference  
**Date:** November 7, 2026  
**Host Binding:** `http://localhost:8000` (Production Unified Server)  
**Security Boundary:** Server-managed single user (`default_user`). No remote tokens or multi-tenant headers.  

---

## 1. GLOBAL API CONVENTIONS & INVARIANTS

1. **Protocol:** HTTP/1.1 over local loopback (`http://127.0.0.1:8000` or `http://localhost:8000`).
2. **Base Prefix:** All API endpoints are mounted under `/api`.
3. **CORS Policy:** Allowed origins: `http://localhost:3000`, `http://127.0.0.1:3000`, `http://localhost:8000`, `http://127.0.0.1:8000`. Supported methods: `GET`, `POST`, `PUT`, `PATCH`, `DELETE`, `OPTIONS`.
4. **Data Ownership:** All nutrition, logging, planning, and privacy operations operate implicitly on `profile_id = 'default_user'`. Caller-supplied `profile_id` query parameters or body fields are ignored to prevent profile injection.
5. **Timezone Handling:** Date boundaries accept IANA timezone identifiers (e.g. `Asia/Kolkata`, `America/New_York`, `UTC`), defaulting to `Asia/Kolkata`.
6. **Error Response Schema:**
   ```json
   {
     "detail": "Descriptive human-readable error message"
   }
   ```

---

## 2. SYSTEM HEALTH & DIAGNOSTICS

### `GET /api/health`
- **Purpose:** Fast liveliness and readiness probe.
- **Request:** None.
- **Response (200 OK):**
  ```json
  {
    "status": "ok",
    "timestamp": 1730966400.0,
    "version": "2.0.0"
  }
  ```

### `GET /api/model-info`
- **Purpose:** Reports metadata, device, active checkpoint SHA-256 hash, and class catalog.
- **Request:** None.
- **Response (200 OK):**
  ```json
  {
    "model_name": "ConvNeXt-Tiny",
    "device": "cpu",
    "num_classes": 101,
    "checkpoint_sha256": "08D362A43830090F8729ECB341BF6A6414BCDD01CA8EE69FB69D0B730F7F4753",
    "classes": ["apple_pie", "baby_back_ribs", "baklava", "..."]
  }
  ```

### `GET /api/metrics`
- **Purpose:** Comprehensive historical model evaluation metrics (Top-1, Top-5, per-class F1-scores).
- **Response (200 OK):** JSON object detailing top-1 accuracy (83.4%), top-5 accuracy (96.2%), and calibration metrics.

---

## 3. CORE FOOD RECOGNITION & EXPLAINABILITY

### `POST /api/predict`
- **Purpose:** Classifies a food image into one of 101 Food-101 classes or matches a taught custom dish.
- **Request:** `multipart/form-data`
  - `file` (File, required): Image file (JPEG, PNG, WebP; max 15 MB).
- **Validation:** Pillow raster decode verification, EXIF transpose, 15 MB payload cap.
- **Response (200 OK):**
  ```json
  {
    "predicted_class": "macaroni_and_cheese",
    "confidence_percentage": 94.62,
    "top_predictions": [
      {"class_name": "macaroni_and_cheese", "confidence": 0.9462},
      {"class_name": "lasagna", "confidence": 0.0215},
      {"class_name": "spaghetti_bolognese", "confidence": 0.0104}
    ],
    "is_few_shot_match": false,
    "few_shot_metadata": null,
    "latency_ms": 120.45
  }
  ```
- **Error Codes:** `400 Bad Request` (empty file), `413 Request Entity Too Large` (>15MB), `422 Unprocessable Entity` (corrupted image).

### `POST /api/explain`
- **Purpose:** Generates Integrated Gradients and Grad-CAM saliency attribution heatmaps for a classification.
- **Request:** `multipart/form-data` containing `file` (Image).
- **Response (200 OK):**
  ```json
  {
    "heatmap_base64": "data:image/png;base64,iVBORw0KGgo...",
    "attribution_method": "integrated_gradients",
    "target_class": "macaroni_and_cheese",
    "target_confidence": 0.9462
  }
  ```

---

## 4. SEMANTIC INGREDIENT SEGMENTATION

### `POST /api/ingredients/analyze`
- **Purpose:** Performs pixel-wise semantic ingredient segmentation using MobileNetV3-Large + LR-ASPP.
- **Request:** `multipart/form-data` with `file` (Image).
- **Response (200 OK):**
  ```json
  {
    "mask_base64": "data:image/png;base64,...",
    "detected_ingredients": [
      {"name": "pasta", "pixel_percentage": 42.1, "confidence": 0.82},
      {"name": "cheese", "pixel_percentage": 36.4, "confidence": 0.78}
    ],
    "disclaimer": "Ingredient segmentation is an initialized baseline estimation based strictly on visible surface pixels."
  }
  ```

---

## 5. FEW-SHOT DISH TEACHING SUBSYSTEM

### `GET /api/dishes`
- **Purpose:** Lists all user-taught custom dishes enrolled in `backend/dish_store.py`.
- **Response (200 OK):** Array of custom dishes with enrolled sample counts and creation timestamps.

### `POST /api/dishes/teach`
- **Purpose:** Enrolls a new custom dish with 1 to 5 user reference images.
- **Request:** `multipart/form-data`
  - `name` (String, required): Dish display title.
  - `files` (Array of Files, 1–5 images).
- **Response (201 Created):**
  ```json
  {
    "id": "custom_dish_1730966400",
    "name": "Mom's Special Biryani",
    "sample_count": 3,
    "checkpoint_sha256": "08D362A43830090F8729ECB341BF6A6414BCDD01CA8EE69FB69D0B730F7F4753",
    "enrolled_at": "2026-11-07T12:00:00Z"
  }
  ```

### `DELETE /api/dishes/{dish_id}`
- **Purpose:** Removes a custom taught dish from memory and dish store prototype cache.
- **Response (200 OK):** `{"status": "deleted", "id": "custom_dish_1730966400"}`

---

## 6. FOOD DISCOVERY & VISUAL SIMILARITY

### `GET /api/discovery/catalog`
- **Purpose:** Retrieves paginated dishes from the 160-dish reference catalog.
- **Query Parameters:**
  - `page` (int, default: 1, ge: 1)
  - `page_size` (int, default: 20, ge: 1, le: 100)
  - `cuisine` (string, optional): Filter by cuisine (`indian`, `italian`, `american`, `mexican`, etc.).
  - `meal_type` (string, optional): Filter by meal type (`breakfast`, `lunch`, `snack`, `dinner`).
  - `is_vegetarian` (bool, optional)
  - `is_vegan` (bool, optional)
  - `is_gluten_free` (bool, optional)
  - `is_dairy_free` (bool, optional)
  - `is_nut_free` (bool, optional)
- **Response (200 OK):**
  ```json
  {
    "items": [
      {
        "dish_id": "dish_masala_dosa_001",
        "food_id": "dish_masala_dosa_001",
        "name": "Masala Dosa",
        "aliases": ["Dosa", "Masale Dose"],
        "description": "Crisp fermented rice crepe stuffed with potato masala.",
        "cuisine": "indian",
        "category": "breakfast",
        "meal_type": "breakfast",
        "ingredients": ["Fermented rice batter", "Potatoes", "Mustard seeds"],
        "dietary_flags": {
          "is_vegetarian": true,
          "is_vegan": true,
          "is_gluten_free": true,
          "is_dairy_free": true,
          "is_nut_free": true
        },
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
        "thumbnail_url": "/api/discovery/assets/thumbnails/dish_masala_dosa_001.webp"
      }
    ],
    "total": 160,
    "page": 1,
    "page_size": 20,
    "total_pages": 8
  }
  ```

### `GET /api/discovery/search`
- **Purpose:** Multi-attribute text search across dish names, aliases, descriptions, ingredients, and tags.
- **Query Parameters:** `q` (string, required, min_length: 1), `page` (int, default: 1), `page_size` (int, default: 20).
- **Response (200 OK):** Paginated `DiscoveryCatalogResponse`.

### `GET /api/discovery/dishes/{dish_id}`
- **Purpose:** Retrieves complete metadata, ingredients, portion assumptions, and attribution for a single catalog dish.
- **Response (200 OK):** `DiscoveryCatalogItem` object.

### `POST /api/discovery/similar`
- **Purpose:** End-to-end visual similarity search. Uploads a food photo, computes its 768-dim ConvNeXt embedding, and queries the 160-dish gallery.
- **Request:** `multipart/form-data` with `image` (Image file) and optional `top_k` (int, default: 10).
- **Response (200 OK):**
  ```json
  {
    "matches": [
      {
        "dish": { "dish_id": "dish_masala_dosa_001", "name": "Masala Dosa", "..." : "..." },
        "similarity_score": 0.8942
      }
    ],
    "query_embedding_extracted": true
  }
  ```

### `GET /api/discovery/assets/{asset_type}/{filename}`
- **Purpose:** Secure static asset streaming for catalog WebP imagery (`thumbnails` or `images`).
- **Path Parameters:**
  - `asset_type`: `thumbnails` or `images` (strictly restricted; other paths rejected with 400).
  - `filename`: WebP file name (strictly alphanumeric + underscore + `.webp`).
- **Security:** Path traversal attempts (`..`, `%2e%2e`, `/`, `\`) are strictly blocked and return `400 Bad Request`.

---

## 7. SMART FOOD SUBSTITUTIONS

### `POST /api/substitutions/recommend`
- **Purpose:** Recommends healthier or macro-aligned dish substitutions for a target dish based on caloric target or dietary goals.
- **Request (JSON):**
  ```json
  {
    "food_id": "dish_biryani_chicken_001",
    "goal": "lower_calories",
    "dietary_preferences": {"is_gluten_free": true}
  }
  ```
- **Response (200 OK):** Array of candidate substitutions ranked by nutrient delta and dietary compliance.

---

## 8. PERSONALIZED NUTRITION PROFILE

### `GET /api/nutrition/profile`
- **Purpose:** Retrieves the active user nutrition profile targets, dietary preferences, and disclaimer status.
- **Response (200 OK):**
  ```json
  {
    "profile_id": "default_user",
    "targets": {
      "calories_kcal": 2000.0,
      "protein_g": 100.0,
      "carbohydrates_g": 250.0,
      "fat_g": 65.0,
      "fiber_g": 28.0,
      "sodium_mg": 2300.0
    },
    "dietary": {
      "is_vegetarian": false,
      "is_vegan": false,
      "is_gluten_free": false,
      "is_dairy_free": false,
      "is_nut_free": false
    },
    "preferred_meal_categories": ["breakfast", "lunch", "dinner", "snack"],
    "nutrition_goals": ["maintain_weight"],
    "disclaimer_acknowledged": true,
    "created_at": "2026-11-05T00:00:00Z",
    "updated_at": "2026-11-07T12:00:00Z"
  }
  ```

### `PUT /api/nutrition/profile`
- **Purpose:** Updates targets, dietary restrictions, preferred categories, or disclaimer acknowledgement.
- **Request (JSON):** `UpdateProfileRequest` with optional `targets`, `dietary`, `preferred_meal_categories`, `nutrition_goals`, `disclaimer_acknowledged`.
- **Validation:** Calories (500–5,000), Protein (10–400g), Carbs (10–600g), Fat (10–300g), Fiber (0–100g), Sodium (0–5,000mg).
- **Response (200 OK):** Updated `UserNutritionProfile`.

### `POST /api/nutrition/profile/acknowledge-disclaimer`
- **Purpose:** Sets `disclaimer_acknowledged = true` for the active profile.
- **Response (200 OK):** Updated `UserNutritionProfile`.

### `POST /api/nutrition/calculate`
- **Purpose:** Performs deterministic portion scaling for one or more catalog items.
- **Request (JSON):**
  ```json
  {
    "items": [
      {
        "food_id": "dish_masala_dosa_001",
        "consumed_weight_g": 220.0
      }
    ]
  }
  ```
- **Response (200 OK):**
  ```json
  {
    "items": [
      {
        "food_id": "dish_masala_dosa_001",
        "name": "Masala Dosa",
        "consumed_weight_g": 220.0,
        "scaled_nutrients": {
          "calories_kcal": 360.0,
          "protein_g": 7.5,
          "carbohydrates_g": 58.0,
          "fat_g": 11.2,
          "fiber_g": 4.5,
          "sodium_mg": 580.0
        },
        "nutrition_provenance": "estimated_reference_match"
      }
    ],
    "total_nutrients": {
      "calories_kcal": 360.0,
      "protein_g": 7.5,
      "carbohydrates_g": 58.0,
      "fat_g": 11.2,
      "fiber_g": 4.5,
      "sodium_mg": 580.0
    }
  }
  ```

---

## 9. MEAL LOGGING & MEAL HISTORY

### `POST /api/nutrition/logs`
- **Purpose:** Logs a consumed meal record with portion weight, category, and timestamp.
- **Request (JSON):**
  ```json
  {
    "food_id": "dish_masala_dosa_001",
    "meal_category": "breakfast",
    "consumed_weight_g": 220.0,
    "consumed_at": "2026-11-07T08:30:00Z",
    "notes": "Crispy and fresh",
    "plan_id": null,
    "slot_id": null
  }
  ```
- **Response (201 Created):**
  ```json
  {
    "id": 142,
    "profile_id": "default_user",
    "food_id": "dish_masala_dosa_001",
    "food_name": "Masala Dosa",
    "meal_category": "breakfast",
    "consumed_weight_g": 220.0,
    "calories_kcal": 360.0,
    "protein_g": 7.5,
    "carbohydrates_g": 58.0,
    "fat_g": 11.2,
    "fiber_g": 4.5,
    "sodium_mg": 580.0,
    "consumed_at": "2026-11-07T08:30:00Z",
    "notes": "Crispy and fresh",
    "plan_id": null,
    "slot_id": null,
    "created_at": "2026-11-07T08:30:05Z"
  }
  ```

### `GET /api/nutrition/logs/daily`
- **Purpose:** Retrieves all consumed meal logs for a specific calendar date in the user's timezone.
- **Query Parameters:** `target_date` (string, `YYYY-MM-DD`, default: today), `timezone` (string, default: `Asia/Kolkata`).
- **Response (200 OK):** Array of `LoggedMealRecord` objects.

### `GET /api/nutrition/logs/history`
- **Purpose:** Filtered and paginated consumption history.
- **Query Parameters:**
  - `start_date` (`YYYY-MM-DD`, optional)
  - `end_date` (`YYYY-MM-DD`, optional)
  - `meal_category` (`breakfast`, `lunch`, `snack`, `dinner`, or `all`, optional)
  - `query` (search term for food name, optional)
  - `timezone` (string, default: `Asia/Kolkata`)
  - `limit` (int, 1–200, default: 50)
  - `offset` (int, >= 0, default: 0)
- **Response (200 OK):**
  ```json
  {
    "records": [...],
    "total_count": 142,
    "limit": 50,
    "offset": 0,
    "has_more": true
  }
  ```

### `DELETE /api/nutrition/logs/{log_id}`
- **Purpose:** Permanently deletes a single consumed meal record.
- **Response (200 OK):** `{"deleted": true, "log_id": 142}`

---

## 10. NUTRITION ANALYTICS & PROGRESS

### `GET /api/nutrition/analytics/daily`
- **Purpose:** Daily nutritional aggregation and target compliance.
- **Query Parameters:** `target_date` (`YYYY-MM-DD`), `timezone` (`Asia/Kolkata`).
- **Response (200 OK):** Daily totals, target comparison deltas, percentage compliance, and macronutrient calorie contribution percentages.

### `GET /api/nutrition/analytics/weekly`
- **Purpose:** Canonical 7-day nutritional analytics and macro trends.
- **Query Parameters:** `target_date` (`YYYY-MM-DD`), `timezone` (`Asia/Kolkata`).
- **Response (200 OK):**
  ```json
  {
    "target_date": "2026-11-07",
    "window_start": "2026-11-01",
    "window_end": "2026-11-07",
    "daily_averages": {
      "calories_kcal": 1940.5,
      "protein_g": 94.2,
      "carbohydrates_g": 242.0,
      "fat_g": 62.4,
      "fiber_g": 26.1,
      "sodium_mg": 2180.0
    },
    "logged_days_count": 6,
    "target_adherence_rate": 83.3,
    "macro_distribution": {
      "protein_pct": 19.4,
      "carbs_pct": 49.9,
      "fat_pct": 28.9
    },
    "daily_breakdown": [...]
  }
  ```

### `GET /api/nutrition/analytics/foods` & `GET /api/nutrition/analytics/cuisines`
- **Purpose:** Retrieves frequent consumed foods ranking and cuisine preference distribution over the past 30 days.

---

## 11. SMART MEAL PLANNING ENGINE

### `POST /api/nutrition/plan/generate`
- **Purpose:** Generates a structured meal plan matching active user nutrition targets and dietary restrictions.
- **Request (JSON):**
  ```json
  {
    "period": "1_day",
    "target_calories_override": null,
    "excluded_dishes": []
  }
  ```
  *(Supported `period` values: `single_meal`, `1_day`, `3_day`, `7_day`)*
- **Response (200 OK):** Structured meal plan containing slot assignments (`breakfast`, `lunch`, `snack`, `dinner`), dish IDs, portion weights, and projected nutritional sums.

### `GET /api/nutrition/plans`
- **Purpose:** Retrieves all saved meal plans for the user.
- **Response (200 OK):** Array of saved meal plan records.

### `DELETE /api/nutrition/plans/{plan_id}`
- **Purpose:** Deletes a saved meal plan.
- **Decoupling Semantic:** Preserves any meal logs associated with the plan, updating `plan_id = NULL` and `slot_id = NULL`.
- **Response (200 OK):** `{"deleted": true, "plan_id": "plan_1730966400"}`

---

## 12. PRIVACY, DATA PORTABILITY & ERASURE

### `GET /api/nutrition/privacy/inventory`
- **Purpose:** Returns comprehensive accounting of all stored user data items.
- **Response (200 OK):**
  ```json
  {
    "profile_exists": true,
    "profile_id": "default_user",
    "meal_logs_count": 142,
    "saved_plans_count": 3,
    "oldest_meal_log_at": "2026-09-01T12:00:00Z",
    "newest_meal_log_at": "2026-11-07T08:30:00Z",
    "database_file_size_bytes": 45056,
    "storage_location": "local_sqlite"
  }
  ```

### `GET /api/nutrition/privacy/export`
- **Purpose:** Data portability export endpoint.
- **Query Parameters:**
  - `format` (string, `json` or `csv`, required)
  - `section` (string, default: `all`; for CSV, `meal_logs` is supported)
- **Response (200 OK):**
  - If `json`: Content-Type `application/json` with complete JSON archive.
  - If `csv`: Content-Type `text/csv` with `Content-Disposition: attachment; filename="foodvision_meal_logs.csv"`.

### `POST /api/nutrition/privacy/profile-reset`
- **Purpose:** Resets targets and dietary preferences to baseline defaults while retaining logged meals and saved plans. Sets `disclaimer_acknowledged = false`.
- **Response (200 OK):** Reset `UserNutritionProfile`.

### `DELETE /api/nutrition/privacy/user-data`
- **Purpose:** Transactionally purges all meal logs and saved meal plans, resets profile targets to baseline, and resets disclaimer acknowledgement to `false`.
- **Request (JSON):**
  ```json
  {
    "confirmation_phrase": "DELETE MY FOODVISION DATA"
  }
  ```
- **Validation:** Exact match required. Any other string returns `422 Unprocessable Entity` without performing any deletion.
- **Response (200 OK):**
  ```json
  {
    "deleted_meal_logs_count": 142,
    "deleted_saved_plans_count": 3,
    "profile_reset": true,
    "disclaimer_reset": true,
    "purged_at": "2026-11-07T12:05:00Z"
  }
  ```

