# FOODVISION AI — PHASE 6F API REFERENCE
## Advanced Personalized Nutrition Intelligence Endpoints

**Document ID:** FV-P6F-API-001  
**Phase:** Phase 6F  
**Platform Version:** FoodVision AI Version 3.0  
**Date:** 2026-11-07  
**Status:** Approved & Implemented  
**Base URL:** `http://localhost:8000/api/v3/nutrition`  

---

### 1. Overview of Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/insights` | Advanced consumption patterns, Shannon entropy diversity, WoW trend deltas, and monotony alerts. |
| `GET` | `/recommendations` | Deterministic, explainable food recommendations filtered by dietary constraints. |
| `GET` | `/patterns` | Targeted meal slot frequency breakdown and repeated meal alerts. |
| `GET` | `/substitutions` | Contextual smart food substitutions with exact macronutrient deltas and trade-offs. |

---

### 2. Endpoint Specifications

#### 2.1 GET `/api/v3/nutrition/insights`
Retrieves comprehensive nutritional insights, food diversity metrics, and multi-period comparative trends.

**Query Parameters:**
- `end_date` *(optional string, format: YYYY-MM-DD)*: Target end of observation window. Defaults to today's date in local timezone.
- `days` *(optional integer, default: 7, min: 1, max: 31)*: Number of days in the primary observation window.
- `timezone` *(optional string, default: "Asia/Kolkata")*: IANA timezone identifier for calendar day partitioning.
- `profile_id` *(optional string, default: "default_user")*: User profile identifier.

**Response (200 OK):**
```json
{
  "success": true,
  "has_data": true,
  "profile_id": "default_user",
  "analysis_period": "7d",
  "start_date": "2026-11-01",
  "end_date": "2026-11-07",
  "total_meals_logged": 14,
  "logged_days_count": 5,
  "frequency_patterns": [
    {
      "meal_category": "breakfast",
      "count": 5,
      "percentage": 35.7,
      "average_calories": 420.0
    },
    {
      "meal_category": "lunch",
      "count": 5,
      "percentage": 35.7,
      "average_calories": 650.0
    },
    {
      "meal_category": "dinner",
      "count": 4,
      "percentage": 28.6,
      "average_calories": 580.0
    },
    {
      "meal_category": "snack",
      "count": 0,
      "percentage": 0.0,
      "average_calories": null
    }
  ],
  "diversity_metrics": {
    "unique_foods_count": 8,
    "total_logged_entries": 14,
    "diversity_ratio": 0.57,
    "shannon_entropy": 1.95,
    "diversity_grade": "high",
    "unique_cuisines_count": 3,
    "unique_categories_count": 2
  },
  "week_over_week_trends": {
    "calories": {
      "current_period_average": 1650.0,
      "previous_period_average": 1820.0,
      "absolute_delta": -170.0,
      "percentage_delta": -9.3,
      "direction": "decreased"
    },
    "protein_g": {
      "current_period_average": 82.5,
      "previous_period_average": 78.0,
      "absolute_delta": 4.5,
      "percentage_delta": 5.8,
      "direction": "increased"
    },
    "carbs_g": {
      "current_period_average": 210.0,
      "previous_period_average": 235.0,
      "absolute_delta": -25.0,
      "percentage_delta": -10.6,
      "direction": "decreased"
    },
    "fat_g": {
      "current_period_average": 52.0,
      "previous_period_average": 54.0,
      "absolute_delta": -2.0,
      "percentage_delta": -3.7,
      "direction": "stable"
    },
    "fiber_g": {
      "current_period_average": 24.5,
      "previous_period_average": 21.0,
      "absolute_delta": 3.5,
      "percentage_delta": 16.7,
      "direction": "increased"
    },
    "sodium_mg": {
      "current_period_average": 2100.0,
      "previous_period_average": 2450.0,
      "absolute_delta": -350.0,
      "percentage_delta": -14.3,
      "direction": "decreased"
    },
    "current_logged_days": 5,
    "previous_logged_days": 6,
    "completeness_note": "Current period has 5 of 7 eligible days logged; previous period has 6 days."
  },
  "repeated_patterns": [],
  "cuisine_exposure": [
    { "cuisine": "Indian", "count": 10, "percentage": 71.4 },
    { "cuisine": "Italian", "count": 4, "percentage": 28.6 }
  ],
  "summary_takeaways": [
    "Dietary Variety: You consumed 8 unique foods across 3 cuisines (high diversity grade).",
    "Intake Trajectory: Your average daily calorie intake decreased by 9.3% compared to the prior period."
  ],
  "disclaimers": [
    "Nutritional Trend Notice: Insights and trends reflect confirmed logged meals, not clinical dietary assessments.",
    "Data Completeness Notice: Unlogged calendar days are excluded from averages rather than assumed to be zero.",
    "Non-Medical Advice: Recommendations are educational suggestions and not medical or therapeutic prescriptions."
  ]
}
```

---

#### 2.2 GET `/api/v3/nutrition/recommendations`
Generates ranked, deterministic food suggestions matching personal goals and active dietary flags.

**Query Parameters:**
- `limit` *(optional integer, default: 6, min: 1, max: 20)*: Maximum number of suggestions.
- `timezone` *(optional string, default: "Asia/Kolkata")*: Local timezone identifier.
- `profile_id` *(optional string, default: "default_user")*: User profile identifier.

**Response (200 OK):**
```json
{
  "success": true,
  "profile_id": "default_user",
  "active_dietary_constraints": ["vegetarian"],
  "total_recommendations": 2,
  "recommendations": [
    {
      "recommendation_id": "rec_dish_masala_a721cf",
      "food_id": "dish_masala_dosa_001",
      "food_name": "Masala Dosa",
      "cuisine": "Indian",
      "category": "breakfast",
      "serving_weight_g": 180.0,
      "calories_kcal": 294.5,
      "protein_g": 6.14,
      "carbs_g": 47.45,
      "fat_g": 9.16,
      "fiber_g": 3.68,
      "recommendation_type": "variety",
      "reason": "Cuisine Diversity: Adds authentic fermented grain & lentil variety.",
      "source_data": "FoodVision Reference Catalog / USDA FoodData Central",
      "applicable_dietary_constraints": ["vegetarian"],
      "uncertainty_or_limitation": "Standard reference portion. Actual home-cooked preparation and portion weight will vary.",
      "disclaimer": "Informational dietary suggestion only; not a prescribed clinical medical diet."
    }
  ],
  "explanation_summary": "Recommendations generated for default_user enforcing 1 dietary constraints (vegetarian). Prioritizes variety, nutrient density, and target gap closure.",
  "disclaimer": "Recommendations are deterministic educational suggestions based on your personal profile targets."
}
```

---

#### 2.3 GET `/api/v3/nutrition/patterns`
Targeted endpoint for meal slot frequency patterns and monotony checks.

**Query Parameters:**
- `days` *(optional integer, default: 7, min: 1, max: 31)*: Window duration.
- `timezone` *(optional string, default: "Asia/Kolkata")*: Timezone.
- `profile_id` *(optional string, default: "default_user")*: Profile ID.

**Response (200 OK):** Returns `AdvancedNutritionInsightsResponse` schema filtered to pattern metrics.

---

#### 2.4 GET `/api/v3/nutrition/substitutions`
Retrieves profile-tailored smart substitutions for a specified dish.

**Query Parameters:**
- `food_id` *(required string)*: Target dish to substitute (e.g. `dish_biryani_002`).
- `profile_id` *(optional string, default: "default_user")*: Profile ID to enforce dietary constraints.

**Response (200 OK):**
```json
{
  "success": true,
  "base_food_id": "dish_biryani_002",
  "base_dish_name": "Chicken Biryani",
  "substitutions": [
    {
      "original_food_id": "dish_biryani_002",
      "original_dish_name": "Chicken Biryani",
      "substitute_food_id": "dish_paneer_tikka_004",
      "substitute_dish_name": "Paneer Tikka",
      "cuisine_compatibility": 1.0,
      "dietary_compatibility": true,
      "calories_delta": -140.0,
      "protein_delta_g": 4.5,
      "tradeoff_explanation": "Paneer Tikka offers 140 kcal fewer and 4.5g more protein compared to Chicken Biryani."
    }
  ],
  "disclaimer": "Nutritional substitutions are algorithmic suggestions based on catalog reference values."
}
```

---

### 3. Error Handling & HTTP Status Codes

| HTTP Code | Condition | Example Response |
|---|---|---|
| `404 Not Found` | Requested base food ID does not exist in catalog | `{"detail": "Requested dish 'unknown_food' not found in catalog."}` |
| `422 Unprocessable Entity` | Parameter validation failure (`days < 1`, `days > 31`, or malformed date) | `{"detail": "days parameter must be between 1 and 31"}` |
| `500 Internal Server Error` | Unexpected backend runtime exception | `{"detail": "Failed to compute nutrition insights: ..."}` |

