# FOODVISION AI — PHASE 5E STAGE 6: DATA EXPORT SPECIFICATION & IMPLEMENTATION REPORT

**Project:** FoodVision AI  
**Phase:** 5E — Personalization, Meal History & Progress Analytics  
**Stage:** 6 — Data Export, Deletion & Privacy Management  
**Status:** IMPLEMENTED & VERIFIED  
**Date:** 2026-11-05  

---

## 1. EXECUTIVE OVERVIEW

FoodVision AI provides users with absolute ownership over their personal nutrition and meal planning data. In compliance with local-first privacy engineering and open data portability standards, the Phase 5E Stage 6 Data Export System guarantees that users can download full snapshots or specific relational tables at any time in machine-readable and spreadsheet-compatible formats.

All data exports operate locally against the application's embedded SQLite database file (`backend/data/foodvision_user.db`), guaranteeing zero network telemetry, no cloud transit, and complete privacy.

---

## 2. EXPORT ARCHITECTURE & ENDPOINTS

### 2.1 API Endpoints
The export engine exposes two equivalent HTTP endpoints:
- **Primary Canonical Endpoint:** `GET /api/nutrition/privacy/export`
- **Convenience Alias Endpoint:** `GET /api/nutrition/export`

Both endpoints accept the identical query parameters, invoke the identical service logic, and yield identical response streams.

### 2.2 Query Parameters & Selection Controls

| Parameter | Type | Default | Description |
|---|---|---|---|
| `format` | `str` (`"json"` \| `"csv"`) | `"json"` | Output format encoding. |
| `section` | `str` (`"meal_logs"` \| `"saved_plans"` \| `"profile"`) | `"meal_logs"` | Selected relational table for CSV exports (single-table boundary). |
| `include_profile` | `bool` | `true` | Include user profile, targets & dietary preferences in JSON snapshot. |
| `include_meal_logs` | `bool` | `true` | Include consumed meal history records in JSON snapshot. |
| `include_saved_plans` | `bool` | `true` | Include saved meal plans and slot mappings in JSON snapshot. |
| `include_analytics` | `bool` | `true` | Include 7-day rolling analytics and averages in JSON snapshot. |

---

## 3. FORMAT SPECIFICATIONS

### 3.1 JSON Snapshot Specification (`format=json`)

The JSON snapshot provides a complete, structured, hierarchical archive of the user's data with strict metadata tracking.

```json
{
  "export_metadata": {
    "format": "json",
    "schema_version": "1.0.0",
    "application": "FoodVision AI",
    "export_timestamp_utc": "2026-11-05T08:30:00.123456+00:00",
    "profile_id": "default_user",
    "record_counts": {
      "profile": 1,
      "meal_logs": 42,
      "saved_meal_plans": 3,
      "analytics_days": 7
    },
    "included_sections": ["profile", "meal_logs", "saved_meal_plans", "nutrition_analytics"],
    "excluded_sections": [],
    "data_provenance": "FoodVision AI Local SQLite Database"
  },
  "profile": {
    "profile_id": "default_user",
    "targets": {
      "calories_kcal": 2200.0,
      "protein_g": 130.0,
      "carbs_g": 260.0,
      "fat_g": 70.0,
      "fiber_g": 32.0,
      "sodium_mg": 2100.0
    },
    "dietary": {
      "is_vegetarian": true,
      "is_vegan": false,
      "is_gluten_free": false,
      "is_dairy_free": false,
      "is_nut_free": false,
      "excluded_ingredients": ["peanuts"],
      "preferred_cuisines": ["south_indian", "mediterranean"],
      "meal_frequency": 3
    },
    "preferred_meal_categories": ["breakfast", "lunch"],
    "nutrition_goals": ["muscle_gain"],
    "disclaimer_acknowledged": true,
    "created_at": "2026-11-01T00:00:00Z",
    "updated_at": "2026-11-05T08:00:00Z"
  },
  "meal_logs": [ ... ],
  "saved_meal_plans": [ ... ],
  "nutrition_analytics": { ... },
  "data_dictionary": {
    "calories_kcal": "Energy content scaled exactly by portion weight relative to reference.",
    "protein_g": "Protein in grams. Missing assays preserved as null.",
    "carbohydrates_g": "Carbohydrates in grams. Missing assays preserved as null.",
    "fat_g": "Total fat in grams. Missing assays preserved as null.",
    "fiber_g": "Dietary fiber in grams. Preserves null if unassayed in source data.",
    "sodium_mg": "Sodium in milligrams. Preserves null if unassayed in source data.",
    "nutrition_provenance": "Verified scientific catalog reference vs estimated match.",
    "plan_id": "Identifier of saved meal plan if this meal was logged against a planned slot.",
    "slot_id": "Identifier of specific day/slot within a saved meal plan."
  },
  "export_warnings": []
}
```

### 3.2 RFC 4180 CSV Specification (`format=csv`)

CSV export strictly enforces the **Single-Table Boundary Rule**: relational tables with distinct schemas are never concatenated into a single CSV stream. Users select the target dataset using `section`.

#### Section: `meal_logs` (Default)
Header:
```csv
log_id,food_id,dish_name,meal_category,consumed_weight_g,reference_portion_g,consumed_at,notes,calories_kcal,protein_g,carbohydrates_g,fat_g,fiber_g,sodium_mg,nutrition_provenance,plan_id,slot_id,created_at
```

#### Section: `saved_plans`
Header:
```csv
plan_id,profile_id,plan_name,planning_period,total_slots,daily_calories_avg,created_at,updated_at
```

#### Section: `profile`
Header:
```csv
profile_id,calories_target,protein_target_g,carbs_target_g,fat_target_g,fiber_target_g,sodium_target_mg,is_vegetarian,is_vegan,is_gluten_free,is_dairy_free,is_nut_free,excluded_ingredients,preferred_cuisines,preferred_meal_categories,nutrition_goals,meal_frequency,disclaimer_acknowledged,created_at,updated_at
```

---

## 4. MATHEMATICAL & DATA INTEGRITY GUARANTEES

### 4.1 Null vs. Zero Invariant Preservation
In nutrition science, a measured nutrient value of zero (e.g., zero grams of dietary fiber in chicken breast or black coffee) is fundamentally distinct from an unassayed nutrient value (where laboratory testing for that nutrient was not conducted).

| Condition | JSON Representation | CSV Representation | Interpretation |
|---|---|---|---|
| Measured 0.0 (e.g. Pure Green Tea calories) | `0.0` (numeric float) | `"0.0"` (string float) | Measured zero nutrient intake |
| Unassayed Nutrient (e.g. missing micronutrient) | `null` (literal null) | `""` (empty string) | Nutrient not assayed in source database |

Both the JSON serializer and CSV generator preserve this distinction without default-zero coercion.

### 4.2 RFC 4180 Text Escaping Rules
Meal log personal notes, dish names, and plan names may contain commas, line breaks, or quotation marks. The CSV generator uses Python's standard `csv.writer` configured with `lineterminator="\n"` to guarantee:
1. Fields containing commas or newlines are wrapped in double quotes (`"..."`).
2. Internal double quotes are escaped by doubling them (`""`).
3. Unicode dish names (e.g., `Crème Brûlée`, `Matcha 抹茶`, `🍣`) serialize in UTF-8 without mangling.

---

## 5. FRONTEND EXPORT EXPERIENCE

The frontend at `/settings/privacy` provides:
1. **Quick Export Buttons:**
   - **Download All Data (JSON):** 1-click full structured export including profile, logs, plans, and analytics.
   - **Download Meal Logs (CSV):** 1-click tabular download of consumed meal history ready for Microsoft Excel or Google Sheets.
2. **Custom Export Dialog (`ExportOptionsDialog.tsx`):**
   - Interactive dialog allowing format selection, granular dataset selection, and preview notes.
   - Dynamic filename generation parsing the backend `Content-Disposition` header or fallback formatting.
3. **Download Feedback:**
   - Visual progress indicators and non-blocking toast notifications on export success or network disruption.

---

## 6. VERIFICATION SUMMARY

All 24 export-focused automated test cases in `backend/tests/test_nutrition_privacy.py` (Tests 1–24) and all frontend contract tests in `frontend/test/nutrition_privacy.test.mjs` pass with 100% compliance.

