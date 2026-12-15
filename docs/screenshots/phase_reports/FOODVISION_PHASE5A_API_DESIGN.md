# FoodVision AI — Phase 5A API Design Specification
## Personalized Nutrition Intelligence & Smart Meal Planning API Contract

**Document Version:** 1.0.0  
**Phase:** Phase 5A — API Architecture & Contract Design  
**Status:** APPROVED API SPECIFICATION  
**Author:** Backend Architect, API Security Specialist  
**Date:** 2026-11-04  

---

## 1. Overview & Architectural Principles

This document specifies the additive REST API contracts for **FoodVision AI Phase 5: Personalized Nutrition Intelligence & Smart Meal Planning**.

All endpoints are mounted under the prefix `/api/nutrition/` to maintain strict non-collision with existing endpoints:
- Core classification: `/api/predict` (Preserved)
- Food substitution: `/api/substitutions/*` (Preserved)
- Visual food discovery: `/api/discovery/*` (Preserved)
- Model metadata: `/api/model-info`, `/api/health`, `/api/metrics` (Preserved)

### Core Design Rules
1. **Strong Typing:** All payloads and responses are governed by Pydantic V2 models.
2. **Deterministic Responses:** Identical inputs yield identical rankings and nutritional calculations.
3. **Scientific Precision:** Calories are rounded to 1 decimal place; macronutrients to 2 decimal places; sodium to 1 decimal place.
4. **Explicit Null vs. Zero:** Unassayed micronutrients return `null`, never `0.0`. Genuine measured zeros return `0.0`.
5. **No Clamping:** Progress percentages exceeding 100% are never clamped.
6. **Input Validation:** Gram weights are bounded in $[1.0, 2000.0\text{g}]$. Dietary flags accept only verified catalog booleans.

---

## 2. Pydantic Domain Schemas

```python
from typing import Dict, List, Literal, Optional
from pydantic import BaseModel, Field, field_validator, model_validator


# --- Nutritional Data Models ---

class DailyNutrientValues(BaseModel):
    """Nutrient totals for a meal, day, or target."""
    calories_kcal: float = Field(..., ge=0.0, description="Energy in kilocalories (kcal)")
    protein_g: float = Field(..., ge=0.0, description="Protein in grams (g)")
    carbohydrates_g: float = Field(..., ge=0.0, description="Carbohydrates in grams (g)")
    fat_g: float = Field(..., ge=0.0, description="Total fat in grams (g)")
    fiber_g: Optional[float] = Field(None, ge=0.0, description="Dietary fiber in grams (g); null if unassayed")
    sodium_mg: Optional[float] = Field(None, ge=0.0, description="Sodium in milligrams (mg); null if unassayed")


class TargetProgress(BaseModel):
    """Calculated progress and remaining allowance against a nutrient target."""
    target_value: float = Field(..., ge=0.0)
    consumed_value: float = Field(..., ge=0.0)
    remaining_value: float = Field(..., description="Target minus consumed (can be negative if exceeded)")
    progress_pct: float = Field(..., ge=0.0, description="Unclamped progress percentage")
    is_exceeded: bool = Field(..., description="True if consumed_value > target_value")


class DailyNutrientSummary(BaseModel):
    """Complete aggregated daily nutrient breakdown with target progress."""
    consumed_totals: DailyNutrientValues
    target_progress: Dict[str, TargetProgress]
    incomplete_nutrients: List[str] = Field(
        default_factory=list,
        description="Nutrients where at least one consumed dish had unassayed data"
    )


# --- User Profile & Preferences ---

class NutritionTargets(BaseModel):
    """User-configured daily nutritional targets."""
    calories_kcal: float = Field(2000.0, ge=500.0, le=5000.0)
    protein_g: float = Field(100.0, ge=10.0, le=400.0)
    carbohydrates_g: float = Field(250.0, ge=10.0, le=600.0)
    fat_g: float = Field(65.0, ge=10.0, le=300.0)
    fiber_g: Optional[float] = Field(28.0, ge=0.0, le=100.0)
    sodium_mg: Optional[float] = Field(2300.0, ge=0.0, le=5000.0)


class DietaryPreferences(BaseModel):
    """Active dietary restrictions and discovery exclusions."""
    is_vegetarian: bool = False
    is_vegan: bool = False
    is_gluten_free: bool = False
    is_dairy_free: bool = False
    is_nut_free: bool = False
    excluded_ingredients: List[str] = Field(default_factory=list)
    preferred_cuisines: List[str] = Field(default_factory=list)
    meal_frequency: Literal[3, 4] = Field(3, description="3 = B/L/D, 4 = B/L/Snack/D")


class UserNutritionProfile(BaseModel):
    """Complete user nutrition configuration."""
    profile_id: str = Field("default_user")
    updated_at: str
    targets: NutritionTargets
    dietary: DietaryPreferences
    disclaimer_acknowledged: bool = True


# --- Meal Plan Models ---

class MealPlanDishItem(BaseModel):
    """Individual dish in a planned meal slot."""
    food_id: str
    dish_name: str
    cuisine: str
    category: str
    meal_type: str
    portion_weight_g: float = Field(..., ge=1.0, le=2000.0)
    portion_desc: str
    nutrients: DailyNutrientValues
    nutrition_provenance: Literal["verified_reference_match", "estimated_reference_match"]
    thumbnail_url: str
    image_url: str
    recommendation_score: float = Field(..., ge=0.0, le=100.0)
    recommendation_reasons: List[str]


class MealPlanSlot(BaseModel):
    """Single meal slot within a plan."""
    slot_id: str
    day_number: int = Field(..., ge=1, le=7)
    meal_category: Literal["breakfast", "lunch", "snack", "dinner"]
    is_locked: bool = False
    dish: MealPlanDishItem


class MealPlanResponse(BaseModel):
    """Complete meal plan response."""
    plan_id: str
    plan_name: str
    created_at: str
    planning_period: Literal["single_meal", "1_day", "3_day", "7_day"]
    total_slots: int
    slots: List[MealPlanSlot]
    plan_nutrition_summary: DailyNutrientValues
    daily_averages: DailyNutrientValues
    diversity_stats: Dict[str, int]
    disclaimer: str


# --- Food Logging Models ---

class LogMealRequest(BaseModel):
    """Request payload to log a consumed meal."""
    food_id: str
    meal_category: Literal["breakfast", "lunch", "snack", "dinner"]
    consumed_weight_g: float = Field(..., ge=1.0, le=2000.0)
    consumed_at: Optional[str] = Field(None, description="ISO-8601 timestamp; defaults to now")
    notes: Optional[str] = Field(None, max_length=250)


class LoggedMealRecord(BaseModel):
    """Persisted meal consumption log entry."""
    log_id: str
    food_id: str
    dish_name: str
    meal_category: Literal["breakfast", "lunch", "snack", "dinner"]
    consumed_weight_g: float
    reference_portion_g: float
    consumed_at: str
    nutrients: DailyNutrientValues
    nutrition_provenance: Literal["verified_reference_match", "estimated_reference_match"]
    notes: Optional[str] = None


class DailyLogsResponse(BaseModel):
    """All logged meals and calculated summary for a given day."""
    date: str  # YYYY-MM-DD
    total_meals_logged: int
    logs: List[LoggedMealRecord]
    daily_summary: DailyNutrientSummary
```

---

## 3. Endpoints Matrix & Specifications

### 3.1 Nutrition Profile Management

#### `GET /api/nutrition/profile`
- **Description:** Retrieves the active user's nutrition profile, configured targets, and dietary constraints.
- **Query Parameters:** `profile_id: Optional[str] = "default_user"`
- **Response Model:** `UserNutritionProfile`
- **Status Codes:** `200 OK`

#### `PUT /api/nutrition/profile`
- **Description:** Updates the active user's nutrition profile and custom targets.
- **Request Body:** `UserNutritionProfile`
- **Response Model:** `UserNutritionProfile`
- **Status Codes:** `200 OK`, `422 Unprocessable Entity` (if target bounds violated)

---

### 3.2 Dynamic Nutrition Calculation Service

#### `POST /api/nutrition/calculate`
- **Description:** Deterministically computes portion-scaled nutrient values for any catalog dish or list of dish portions.
- **Request Body:**
  ```json
  {
    "items": [
      { "food_id": "dish_masala_dosa_001", "consumed_weight_g": 330.0 },
      { "food_id": "dish_falafel_001", "consumed_weight_g": 120.0 }
    ]
  }
  ```
- **Response Model:**
  ```json
  {
    "aggregated_nutrients": {
      "calories_kcal": 750.0,
      "protein_g": 20.7,
      "carbohydrates_g": 105.0,
      "fat_g": 27.4,
      "fiber_g": 11.7,
      "sodium_mg": 1160.0
    },
    "breakdown": [ ... ]
  }
  ```
- **Status Codes:** `200 OK`, `404 Not Found` (if food_id missing from catalog)

---

### 3.3 Smart Meal Planning Engine

#### `POST /api/nutrition/plan/generate`
- **Description:** Generates a deterministic, explainable meal plan adhering to active profile dietary constraints and targets.
- **Request Body:**
  ```json
  {
    "period": "1_day",
    "meal_frequency": 3,
    "locked_slots": [
      {
        "slot_id": "day1_breakfast",
        "food_id": "dish_masala_dosa_001",
        "portion_weight_g": 220.0
      }
    ]
  }
  ```
- **Response Model:** `MealPlanResponse`
- **Status Codes:** `200 OK`, `400 Bad Request` (if constraints eliminate all candidate dishes for a slot)

#### `POST /api/nutrition/plan/replace-item`
- **Description:** Replaces a single dish slot with the next highest-scoring candidate without modifying locked slots.
- **Request Body:**
  ```json
  {
    "slot_id": "day1_lunch",
    "current_food_id": "dish_margherita_pizza_001",
    "exclude_food_ids": ["dish_margherita_pizza_001"]
  }
  ```
- **Response Model:** `MealPlanDishItem`
- **Status Codes:** `200 OK`, `404 Not Found`

#### `POST /api/nutrition/plans`
- **Description:** Persists a generated or edited meal plan to the local database.
- **Request Body:** `MealPlanResponse`
- **Response Model:** `{"plan_id": str, "saved": True, "created_at": str}`
- **Status Codes:** `201 Created`

#### `GET /api/nutrition/plans`
- **Description:** Lists saved meal plans with metadata and summaries.
- **Response Model:** `{"plans": List[MealPlanMetadata]}`
- **Status Codes:** `200 OK`

#### `GET /api/nutrition/plans/{plan_id}`
- **Description:** Retrieves a previously saved meal plan by identifier.
- **Response Model:** `MealPlanResponse`
- **Status Codes:** `200 OK`, `404 Not Found`

#### `DELETE /api/nutrition/plans/{plan_id}`
- **Description:** Deletes a saved meal plan.
- **Response Model:** `{"deleted": True, "plan_id": str}`
- **Status Codes:** `200 OK`, `404 Not Found`

---

### 3.4 Meal Logging & Consumption Tracking

#### `POST /api/nutrition/logs`
- **Description:** Records a consumed food entry into the daily log.
- **Request Body:** `LogMealRequest`
- **Response Model:** `LoggedMealRecord`
- **Status Codes:** `201 Created`, `404 Not Found`

#### `GET /api/nutrition/logs/daily`
- **Description:** Retrieves all logged entries and calculated nutrient aggregations for a specific date.
- **Query Parameters:** `date: str` (Format: `YYYY-MM-DD`, defaults to today)
- **Response Model:** `DailyLogsResponse`
- **Status Codes:** `200 OK`

#### `PUT /api/nutrition/logs/{log_id}`
- **Description:** Updates portion weight or meal category of an existing meal log entry.
- **Request Body:** `LogMealRequest`
- **Response Model:** `LoggedMealRecord`
- **Status Codes:** `200 OK`, `404 Not Found`

#### `DELETE /api/nutrition/logs/{log_id}`
- **Description:** Deletes a specific logged meal entry.
- **Response Model:** `{"deleted": True, "log_id": str}`
- **Status Codes:** `200 OK`, `404 Not Found`

---

### 3.5 Longitudinal Analytics

#### `GET /api/nutrition/analytics/summary`
- **Description:** Calculates weekly trends, macro caloric distributions, meal consistency, and food variety metrics over a 7-day or 30-day window.
- **Query Parameters:** `window_days: int = 7` (7 or 30)
- **Response Model:**
  ```json
  {
    "window_days": 7,
    "active_days_count": 6,
    "average_daily_calories": 2045.2,
    "macro_distribution_pct": {
      "protein_pct": 21.5,
      "carbs_pct": 52.3,
      "fat_pct": 26.2
    },
    "food_variety_stats": {
      "unique_dishes_count": 14,
      "unique_cuisines_count": 5
    },
    "daily_trend": [
      {
        "date": "2026-11-03",
        "calories_kcal": 1980.0,
        "protein_g": 98.4,
        "carbohydrates_g": 242.0,
        "fat_g": 62.0
      }
    ],
    "disclaimer": "Analytics reflect recorded consumption data only."
  }
  ```
- **Status Codes:** `200 OK`

---

### 3.6 Data Privacy, Portability & Deletion

#### `GET /api/nutrition/data/export`
- **Description:** Exports the complete user record (profile, targets, all logged meals, all saved plans) as a downloadable JSON document.
- **Status Codes:** `200 OK` (Content-Disposition: `attachment; filename=foodvision_user_data.json`)

#### `POST /api/nutrition/data/reset`
- **Description:** Hard-resets and deletes all user logs, saved meal plans, and custom profile targets.
- **Response Model:** `{"reset_complete": True, "deleted_logs": int, "deleted_plans": int}`
- **Status Codes:** `200 OK`

