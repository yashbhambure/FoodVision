# FoodVision AI — Phase 5D API Integration Report
**Nutrition Intelligence, Smart Meal Planning & SQLite Persistence Integrations**

**Project:** FoodVision AI  
**Phase:** 5D — Frontend Meal Planning & Nutrition Experience  
**Date:** 2026-11-04  
**Status:** 14 / 14 Endpoints Fully Integrated & Type-Safe  

---

## 1. Integration Architecture

All communication between the Next.js 15 frontend and FastAPI backend is centralized in [`frontend/src/services/nutritionApi.ts`](file:///d:/FoodVision/frontend/src/services/nutritionApi.ts) with strict TypeScript types defined in [`frontend/src/types/nutrition.ts`](file:///d:/FoodVision/frontend/src/types/nutrition.ts).

### Key Architectural Tenets:
1. **Zero Raw Fetch Sprawl:** Components never perform raw `fetch()` calls directly; every request is typed and routed through the centralized service client.
2. **Dynamic Base URL Resolution:** Resolves via `getApiBase()`, respecting `window.__FOODVISION_API_BASE__`, production proxy port `8000`, development port `3000`, and `NEXT_PUBLIC_API_BASE_URL` fallback (`http://127.0.0.1:8000`).
3. **Structured Error Propagation:** Uses `ApiError` class extracting `detail` from FastAPI error envelopes (HTTP 400, 404, 422, 500) and surfacing user-friendly messages.
4. **Boundary Validation:** Enforces strict boundary checks on client inputs before submission (e.g. portion weight $1.0\text{g} \le w \le 2000.0\text{g}$, plan name $\le 100$ chars).
5. **No Duplicate Formulas:** Nutrition calculation is never approximated or duplicated on the frontend; all portion scaling is computed deterministically by `/api/nutrition/calculate`.

---

## 2. Integrated Endpoint Matrix

| # | HTTP Method | Endpoint Route | Request Model | Response Model | Integrated Frontend Component |
|---|---|---|---|---|---|
| 1 | `GET` | `/api/nutrition/profile` | — | `UserNutritionProfile` | `NutritionDashboard`, `MealPlannerView`, `NutritionProfileModal` |
| 2 | `PUT` | `/api/nutrition/profile` | `UpdateProfileRequest` | `UserNutritionProfile` | `NutritionProfileModal` |
| 3 | `POST` | `/api/nutrition/profile/acknowledge-disclaimer` | — | `UserNutritionProfile` | `DisclaimerBanner`, `NutritionProfileModal` |
| 4 | `POST` | `/api/nutrition/calculate` | `PortionCalculationRequest` | `PortionCalculationResponse` | `LogMealModal`, `PortionAdjustmentModal` |
| 5 | `POST` | `/api/nutrition/logs` | `LogMealRequest` | `LoggedMealRecord` | `LogMealModal` |
| 6 | `GET` | `/api/nutrition/logs/daily` | `?date=YYYY-MM-DD` | `DailyLogsResponse` | `NutritionDashboard`, `LoggedMealsList` |
| 7 | `PUT` | `/api/nutrition/logs/{log_id}` | `UpdateMealLogRequest` | `LoggedMealRecord` | `nutritionApi.updateMealLog` |
| 8 | `DELETE` | `/api/nutrition/logs/{log_id}` | — | `DeleteLogResponse` | `LoggedMealsList` |
| 9 | `POST` | `/api/nutrition/plan/generate` | `GenerateMealPlanRequest` | `MealPlanResponse` | `MealPlannerView`, `PlannerConfigPanel` |
| 10 | `POST` | `/api/nutrition/plan/replace-item` | `ReplaceSlotItemRequest` | `ReplaceSlotItemResponse` | `MealReplacementModal`, `MealSlotCard` |
| 11 | `POST` | `/api/nutrition/plans` | `SaveMealPlanRequest` | `SavedPlanMetadata` | `SavePlanModal`, `MealPlanOverview` |
| 12 | `GET` | `/api/nutrition/plans` | — | `SavedPlansListResponse` | `SavedPlansView` |
| 13 | `GET` | `/api/nutrition/plans/{plan_id}` | — | `MealPlanResponse` | `SavedPlansView` (Plan Details Viewer) |
| 14 | `DELETE` | `/api/nutrition/plans/{plan_id}` | — | `DeleteSavedPlanResponse` | `SavedPlansView` (Delete Action) |

---

## 3. Detailed Endpoint Contracts

### 3.1 Profile & Disclaimer Endpoints

#### `GET /api/nutrition/profile`
* **Purpose:** Retrieves the active local profile with targets, dietary restrictions, and disclaimer status.
* **Auto-Initialization:** The backend initializes a default profile (`default_user`) if one does not exist.

#### `PUT /api/nutrition/profile`
* **Purpose:** Updates targets, dietary flags, preferred cuisines, or ingredient exclusions.
* **Payload Structure:**
  ```json
  {
    "targets": {
      "calories_kcal": 2200.0,
      "protein_g": 120.0,
      "carbohydrates_g": 260.0,
      "fat_g": 70.0,
      "fiber_g": 30.0,
      "sodium_mg": 2200.0
    },
    "dietary": {
      "is_vegetarian": true,
      "is_vegan": false,
      "is_gluten_free": false,
      "is_dairy_free": false,
      "is_nut_free": true,
      "excluded_ingredients": ["peanuts"],
      "preferred_cuisines": ["indian", "mediterranean"],
      "meal_frequency": 3
    }
  }
  ```

#### `POST /api/nutrition/profile/acknowledge-disclaimer`
* **Purpose:** Explicitly records that the user has reviewed and acknowledged the medical & scientific advisory notice.
* **Response:** Returns the updated profile with `disclaimer_acknowledged: true`.

---

### 3.2 Dynamic Portion Calculation

#### `POST /api/nutrition/calculate`
* **Purpose:** Performs authoritative portion-scaled nutritional calculations for catalog dishes.
* **Payload:**
  ```json
  {
    "items": [
      { "food_id": "dish_masala_dosa_001", "consumed_weight_g": 250.0 }
    ]
  }
  ```
* **Response:**
  ```json
  {
    "success": true,
    "items": [
      {
        "food_id": "dish_masala_dosa_001",
        "dish_name": "Masala Dosa",
        "consumed_weight_g": 250.0,
        "reference_portion_g": 220.0,
        "nutrients": {
          "calories_kcal": 440.9,
          "protein_g": 7.95,
          "carbohydrates_g": 62.5,
          "fat_g": 18.18,
          "fiber_g": 4.55,
          "sodium_mg": 772.7
        },
        "nutrition_provenance": "verified_reference_match",
        "incomplete_nutrients": []
      }
    ],
    "aggregated_nutrients": { "calories_kcal": 440.9, "protein_g": 7.95, "carbohydrates_g": 62.5, "fat_g": 18.18, "fiber_g": 4.55, "sodium_mg": 772.7 },
    "incomplete_nutrients": [],
    "disclaimer": "Nutritional values are calculated from standard culinary reference portions..."
  }
  ```

---

### 3.3 Meal Logging & Daily Aggregations

#### `POST /api/nutrition/logs`
* **Purpose:** Persists a consumed food record to SQLite.
* **Status Code:** `201 Created`.

#### `GET /api/nutrition/logs/daily?date=YYYY-MM-DD`
* **Purpose:** Retrieves all logged meals for a specific date, aggregated totals, and target progress.
* **Unclamped Progress:** Returns `progress_pct` without 100% clamping (e.g. `118.5%` if exceeded), `is_exceeded: true`, and `surplus_value`.

#### `DELETE /api/nutrition/logs/{log_id}`
* **Purpose:** Deletes an individual meal log record from the database.

---

### 3.4 Smart Meal Planning Engine

#### `POST /api/nutrition/plan/generate`
* **Purpose:** Runs deterministic recommendation across the food catalog.
* **Horizons Supported:** `single_meal`, `1_day`, `3_day`, `7_day`.
* **Slot Locking Integration:** When `locked_slots` are provided in the payload, the backend engine preserves those slots and excludes their calories from remaining allocation, regenerating only unlocked slots.
* **Diagnostics:** If candidate pool is exhausted, returns `diagnostics` with structured explanations.

#### `POST /api/nutrition/plan/replace-item`
* **Purpose:** Finds the next-best deterministic candidate dish for an individual slot.
* **Context Preservation:** Receives `existing_slots` so that variety penalties ($-40$ same day, $-20$ previous day, $-10$ two days prior) consider the entire plan context.

---

### 3.5 Saved Plans Persistence

#### `POST /api/nutrition/plans`
* **Purpose:** Stores a generated plan into `saved_meal_plans` table.
* **Status Code:** `201 Created`.

#### `GET /api/nutrition/plans`
* **Purpose:** Lists saved plan metadata (`plan_id`, `plan_name`, `planning_period`, `total_slots`, `daily_calories_avg`, `created_at`).

#### `GET /api/nutrition/plans/{plan_id}`
* **Purpose:** Retrieves full plan details for review.

#### `DELETE /api/nutrition/plans/{plan_id}`
* **Purpose:** Deletes a saved meal plan record.
* **Isolation Invariant:** Confirmed that deleting a saved plan NEVER deletes consumed meal logs.

---

## 4. Unimplemented Operations

**None.** All 14 endpoints exposed by the Phase 5B and Phase 5C backend are fully integrated, typed, tested, and actively utilized by the Phase 5D frontend interfaces.

