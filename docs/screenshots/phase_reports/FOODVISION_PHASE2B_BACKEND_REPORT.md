# FOODVISION AI — PHASE 2B BACKEND REPORT
## Smart Nutrition Intelligence — Backend Service & API Implementation

**Report Date:** 2026-11-02  
**Implementation Phase:** Phase 2B (Backend Service, API Endpoints & Automated Verification)  
**System Status:** Complete & Verified — Awaiting Phase 2C Frontend Authorization  
**Authoritative Backbone Checkpoints:** `backend/foodvision_v2.pth` & `backend/checkpoints/ingredient_segmenter_v1.pth` (100% Frozen)  
**Legacy Invariant Preserved:** `backend/calories.csv` (100% Frozen & Untouched)  

---

## 1. Architecture and Service Design

Phase 2B introduces a production-grade, deterministic, and independently testable backend service for **Smart Nutrition Intelligence** (`backend/services/nutrition_service.py`) alongside dedicated FastAPI endpoints in `backend/main.py`.

```
                                  +---------------------------------------+
                                  |         FastAPI Application           |
                                  |          (backend/main.py)            |
                                  +-------------------+-------------------+
                                                      |
                         +----------------------------+----------------------------+
                         |                                                         |
                         v                                                         v
         POST /api/nutrition/estimate                             GET /api/nutrition/reference/{food_key}
                         |                                                         |
                         +----------------------------+----------------------------+
                                                      |
                                                      v
                                      +-------------------------------+
                                      |       NutritionService        |
                                      | (services/nutrition_service)  |
                                      +---------------+---------------+
                                                      |
                                                      v (In-memory cached catalog)
                                      +-------------------------------+
                                      |   nutrition_reference.json    |
                                      |   (12 verified food dishes)   |
                                      +-------------------------------+
```

### Key Architectural Invariants:
1. **In-Memory Catalog Caching:** `NutritionService` loads and validates `backend/data/nutrition_reference.json` into memory on startup via singleton `get_nutrition_service()`, indexing records by canonical snake_case `food_key` and unique `food_id`. This eliminates per-request filesystem I/O.
2. **Decoupled from ML Models:** The nutrition service operates completely independently of the ConvNeXt-Tiny classifier and the MobileNetV3-Large ingredient segmenter. No deep learning model forward pass is invoked during nutrition estimation.
3. **Decoupled from Segmentation:** Nutritional calculations **never** use unverified segmentation pixel masks to extrapolate food weight or calorie composition. Portions are explicitly governed by verified laboratory reference data and documented portion assumptions.

---

## 2. Endpoint Specifications

### 2.1 POST `/api/nutrition/estimate`
Calculates deterministic portion-scaled nutritional values for a recognized food dish.

- **Request Headers:** `Content-Type: application/json`
- **Request Body:** `NutritionEstimateRequest`
  - `food_key` (str, required): Food class key (e.g. `"pizza"`, `"samosa"`). Case-insensitive, hyphen/underscore tolerant.
  - `serving_size` (enum, default `"medium"`): `"small" | "medium" | "large" | "custom"`.
  - `custom_weight_g` (float, optional): Custom weight in grams. Strictly required if `serving_size == "custom"`; must satisfy $0.0 < \text{grams} \le 2000.0$.
  - `preparation_id` (str, optional): Preparation variant identifier (if multiple exist).
- **Responses:**
  - `200 OK`: `NutritionEstimateResponse` (Full nutrient breakdown, serving weight, provenance, and limitations).
  - `404 Not Found`: If `food_key` has no verified record in the reference catalog.
  - `422 Unprocessable Content`: If custom weight is missing, $\le 0$, $> 2000$, or serving size is invalid.
  - `503 Service Unavailable`: If reference catalog failed to load.
  - `500 Internal Server Error`: For unexpected system errors.

### 2.2 GET `/api/nutrition/reference/{food_key}`
Retrieves the full laboratory reference entry for a dish without performing portion calculations.

- **Path Parameter:** `food_key` (str, required).
- **Responses:**
  - `200 OK`: `NutritionReferenceRecord` (Full specimen description, preparation method, standard serving weights, per-100g nutrient assays, provenance, and regional limitations).
  - `404 Not Found`: If `food_key` is not in the catalog.
  - `503 Service Unavailable`: If reference catalog is corrupt or unreadable.

### 2.3 GET `/api/nutrition/foods`
Utility discovery endpoint returning a list of all currently supported foods with verified nutritional reference data.

- **Responses:**
  - `200 OK`: `{"foods": [{"food_key": ..., "display_name": ..., "food_category": ..., "standard_unit": ...}]}`.

---

## 3. Request and Response Examples

### 3.1 Standard Medium Serving Request:
`POST /api/nutrition/estimate`
```json
{
  "food_key": "pizza",
  "serving_size": "medium"
}
```

**Response (`200 OK`):**
```json
{
  "success": true,
  "food_key": "pizza",
  "food_id": "usda_fdc_170419_pizza",
  "display_name": "Cheese Pizza",
  "reference_description": "Cheese pizza, regular crust, baked from fresh dough",
  "preparation_type": "Restaurant baked, regular crust",
  "serving_size": "medium",
  "serving_weight_g": 107.0,
  "serving_label": "1 medium slice (107.0g)",
  "nutrients_per_100g": {
    "calories_kcal": 266.0,
    "protein_g": 11.39,
    "carbohydrates_g": 33.33,
    "fat_g": 9.8,
    "fiber_g": 2.3,
    "sodium_mg": 598.0,
    "potassium_mg": 172.0,
    "calcium_mg": 188.0,
    "iron_mg": 2.48,
    "magnesium_mg": 24.0,
    "vitamin_a_rae_ug": 102.0,
    "vitamin_c_mg": 1.4,
    "cholesterol_mg": 17.0,
    "saturated_fat_g": 4.47
  },
  "nutrients_per_serving": {
    "calories_kcal": 284.6,
    "protein_g": 12.19,
    "carbohydrates_g": 35.66,
    "fat_g": 10.49,
    "fiber_g": 2.46,
    "sodium_mg": 639.86,
    "potassium_mg": 184.04,
    "calcium_mg": 201.16,
    "iron_mg": 2.65,
    "magnesium_mg": 25.68,
    "vitamin_a_rae_ug": 109.14,
    "vitamin_c_mg": 1.5,
    "cholesterol_mg": 18.19,
    "saturated_fat_g": 4.78
  },
  "available_micronutrients": [
    "sodium_mg", "potassium_mg", "calcium_mg", "iron_mg", "magnesium_mg",
    "vitamin_a_rae_ug", "vitamin_c_mg", "cholesterol_mg", "saturated_fat_g"
  ],
  "missing_micronutrients": [],
  "provenance": {
    "source_name": "USDA FoodData Central",
    "source_id": "170419",
    "source_url": "https://fdc.nal.usda.gov/fdc-app.html#/food-details/170419/nutrients",
    "data_type": "SR Legacy",
    "verification_status": "verified_authoritative",
    "retrieval_date": "2026-11-02",
    "citation_notes": "USDA National Nutrient Database for Standard Reference, Legacy Release",
    "licensing_notes": "Public Domain, U.S. Government Work"
  },
  "disclaimer": "Nutritional values are calculated from verified laboratory reference profiles scaled to the selected portion weight. Photographic analysis classifies dish type only and cannot measure physical weight, dissolved sodium, or hidden cooking oils. This estimate is for informational purposes only.",
  "limitations": {
    "regional_notes": "Commercial crust formulations, sauce acidity, and cheese blends vary widely.",
    "cooking_variation": "Topping additions, stuffed crusts, and extra oil alter sodium and fat profiles.",
    "optical_disclaimer": "Photographic classification identifies dish category only; optical analysis cannot measure dough density, cheese thickness, or hidden sodium."
  }
}
```

### 3.2 Custom Weight Request:
`POST /api/nutrition/estimate`
```json
{
  "food_key": "samosa",
  "serving_size": "custom",
  "custom_weight_g": 150.0
}
```

**Response (`200 OK`):**
```json
{
  "success": true,
  "food_key": "samosa",
  "food_id": "usda_fdc_1102026_samosa",
  "display_name": "Samosa (Potato & Pea)",
  "serving_size": "custom",
  "serving_weight_g": 150.0,
  "serving_label": "Custom portion (150.0g)",
  "nutrients_per_100g": {
    "calories_kcal": 262.0,
    "protein_g": 4.4,
    "carbohydrates_g": 27.9,
    "fat_g": 14.8,
    "fiber_g": 3.1
  },
  "nutrients_per_serving": {
    "calories_kcal": 393.0,
    "protein_g": 6.6,
    "carbohydrates_g": 41.85,
    "fat_g": 22.2,
    "fiber_g": 4.65
  }
}
```

---

## 4. Nutrient Calculation Methodology

All calculations strictly adhere to the linear proportional model:

$$\text{Nutrient}_{\text{serving}} = \text{round}\left(\text{Nutrient}_{100\text{g}} \times \frac{\text{Serving Weight (g)}}{100.0}, \text{decimals}\right)$$

### Precision & Rounding Rules:
- `calories_kcal`: Rounded to **1 decimal place** (e.g. $266.0 \times 1.07 = 284.62 \rightarrow 284.6$ kcal).
- Macronutrients (`protein_g`, `carbohydrates_g`, `fat_g`, `fiber_g`): Rounded to **2 decimal places**.
- Micronutrients (`sodium_mg`, `potassium_mg`, etc.): Rounded to **2 decimal places**.
- Units are explicit and standardized:
  - Energy: Kilocalories (`kcal`).
  - Mass: Grams (`g`) for macros and saturated fat.
  - Minerals: Milligrams (`mg`).
  - Vitamins: Milligrams (`mg`) or Micrograms Retinol Activity Equivalents (`ug RAE`) for Vitamin A.

---

## 5. Error-Handling Behavior

| Scenario | HTTP Code | Error Response Structure | Validation Source |
| :--- | :--- | :--- | :--- |
| **Uncatalogued Dish** (e.g. `dragonfruit_tart`) | `404 Not Found` | `{"detail": "Nutritional reference not found for 'dragonfruit_tart'..."}` | `NutritionService.estimate_nutrition` |
| **Missing Custom Weight** (`serving_size="custom"`) | `422 Unprocessable` | `{"detail": [{"loc": ["body"], "msg": "custom_weight_g is strictly required..."}]}` | Pydantic `model_validator` |
| **Non-Positive Custom Weight** (`custom_weight_g <= 0`) | `422 Unprocessable` | `{"detail": [{"loc": ["body"], "msg": "custom_weight_g must be strictly positive..."}]}` | Pydantic `model_validator` |
| **Excessive Custom Weight** (`custom_weight_g > 2000`) | `422 Unprocessable` | `{"detail": [{"loc": ["body"], "msg": "custom_weight_g exceeds maximum portion bound..."}]}` | Pydantic `model_validator` |
| **Invalid Serving Size** (e.g. `"giant"`) | `422 Unprocessable` | `{"detail": [{"loc": ["body", "serving_size"], "msg": "Input should be 'small', 'medium'..."}]}` | Pydantic Literal type check |
| **Missing Reference File** | `503 Service Unavail`| `{"detail": "Nutrition reference catalog unavailable: ..."}` | `CatalogLoadError` handler |

---

## 6. Source and Provenance Handling

1. **USDA FoodData Central (Public Domain):**
   - 10 of 12 catalog records originate from USDA SR Legacy or FNDDS Survey Food items.
   - All records feature verifiable direct links to `https://fdc.nal.usda.gov/fdc-app.html#/food-details/<ID>/nutrients`.
2. **Indian Regional Food References (ICMR-NIN & USDA FNDDS):**
   - Dishes such as `samosa` (FDC `1102026`) and `chicken_curry` (FDC `1101965`) are sourced from USDA ethnic cuisine laboratory surveys and cross-referenced against published ICMR-NIN recipe survey ranges.
   - This approach ensures full public domain redistributability while honoring Indian preparation characteristics.

---

## 7. Scientific-Integrity Limitations

1. **Null vs. Genuine Zero Semantics:**
   - Unassayed nutrients evaluate strictly to `null` (`None`).
   - Genuine laboratory zeros (e.g. 0.0g fiber or carbs in grilled strip steak, 0.0ug Vitamin A in french fries) evaluate to `0.0`.
   - The response includes `available_micronutrients` and `missing_micronutrients` lists so the frontend never displays misleading "0 mg" labels for nutrients that were simply not measured.
2. **Review of Macronutrient Nullability:**
   - In our current 12-dish reference catalog, all 12 dishes have complete, verified proximate macronutrient assays (Calories, Protein, Carbs, Fat, Fiber).
   - If future external datasets lack a proximate macro, the schema can be relaxed to allow `Optional[float] = None` without breaking API compatibility.
3. **Regional Preparation Limitations:**
   - Samosa and chicken curry entries explicitly state in `limitations["regional_notes"]` that homestyle Indian preparations use onion-tomato-water bases with modest oil, whereas commercial restaurant versions frequently incorporate heavy cream, butter, or cashew paste.
   - The disclaimer prominently states: *"Photographic analysis classifies dish type only and cannot measure physical weight, dissolved sodium, or hidden cooking oils."*

---

## 8. Test Execution Results

### 8.1 Dedicated Nutrition Test Suite (`backend/tests/test_nutrition_service.py`):
```
Ran 21 tests in 1.902s
OK
```
- **Test Categories Covered:**
  - Catalog loading and Pydantic validation across all 12 dishes.
  - Case-insensitive, hyphenated, and space-tolerant key lookup.
  - Unknown dish handling (`FoodNotFoundError` -> HTTP 404).
  - Small, medium, large portion weight calculations.
  - Custom portion calculations validated against independent manual calculations.
  - Null nutrient preservation semantics.
  - Genuine measured zero preservation (steak, fries, falafel).
  - Samosa and chicken curry limitation verification.
  - Input boundary validation (negative, zero, $>2000$g weights).
  - Missing file and corrupt JSON handling (`CatalogLoadError` -> HTTP 503).
  - API endpoint integration tests via `TestClient`.

### 8.2 Full Backend Regression Suite (`python -m unittest discover -s backend/tests`):
```
Ran 203 tests in 60.560s
OK
```
- **203 / 203 tests passed with 0 failures and 0 errors.**
- Verified complete non-regression of:
  - ConvNeXt-Tiny classification engine and `/api/predict`.
  - Exact 19-field prediction response contract.
  - Few-shot prototype matching and OOD detection.
  - Explainability Grad-CAM, regions, and feature endpoints.
  - Ingredient Intelligence segmentation service and `/api/ingredients/analyze`.
  - Image upload security and error status codes (400, 413, 415, 422).

---

## 9. Performance Observations

Measured over 50 consecutive benchmark invocations via `starlette.testclient.TestClient`:
- **`POST /api/nutrition/estimate` Latency:**
  - **Median:** **5.51 ms**
  - **Mean:** **6.44 ms**
  - **P95:** **7.04 ms**
- **`GET /api/nutrition/reference/samosa` Latency:**
  - **Median:** **5.49 ms**
  - **Mean:** **5.56 ms**
  - **P95:** **7.23 ms**
- **Memory Footprint:** Less than 1.5 MB total RAM overhead for the entire in-memory catalog index.

---

## 10. Files Created or Modified

```
========================================================================================
NEW FILES CREATED (PHASE 2B):
========================================================================================
1. backend/services/nutrition_service.py
   - In-memory cached NutritionService singleton, portion math, and error classes.

2. backend/tests/test_nutrition_service.py
   - 21 unit and integration tests covering service logic, precision math, and API routes.

3. FOODVISION_PHASE2B_BACKEND_REPORT.md
   - This comprehensive Phase 2B architectural, API, and verification report.

========================================================================================
FILES MODIFIED (PHASE 2B - ADDITIVE ONLY):
========================================================================================
1. backend/main.py
   - Registered POST /api/nutrition/estimate, GET /api/nutrition/reference/{food_key},
     and GET /api/nutrition/foods endpoints.
   - (Zero changes to /api/predict or existing prediction contracts).
========================================================================================
```

---

## 11. Legacy Compatibility Verification

- `backend/calories.csv`: **0 modifications** (Exact match to 101 Food-101 rows).
- `backend/inference.py`: **0 modifications** (Existing calorie lookup and gating behavior intact).
- `/api/predict` response: Exactly 19 fields returned, including `calorie_info: CalorieInfo`.
- Checkpoints: `backend/foodvision_v2.pth` and `backend/checkpoints/ingredient_segmenter_v1.pth` untouched.

---

## 12. Recommendation & STOP CONDITION

All requirements for Phase 2B have been fulfilled with verified test evidence and sub-10ms performance.

In strict adherence to the mandatory stop condition:
- No React frontend components or serving selectors were created.
- No frontend API client modifications were made.
- Work has stopped to await review.

**Recommendation:** Grant formal authorization to proceed to **Phase 2C (Smart Nutrition Intelligence — Frontend Integration)**.

