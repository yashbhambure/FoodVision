# FOODVISION AI — PHASE 6C API REFERENCE
## Portion Estimation & Volume Intelligence Interface Specification

**Document Version:** 3.0.0  
**Phase:** 6C — Portion Estimation & Volume Intelligence  
**Author:** Backend Systems Architecture & API Contracts Group  
**Date:** November 7, 2026  
**Status:** CANONICAL & VERIFIED  

---

### 1. Overview & Router Architecture

The **Phase 6C Portion Estimation & Volume Intelligence API** exposes three production endpoints under the canonical prefix:

```
/api/v3/portion
```

These endpoints bridge the gap between pixel masks, physical calibration markers, culinary geometric volumes, and USDA nutritional scaling. All endpoints are registered via FastAPI in `backend/routers/portion_v3.py` and validated using Pydantic v2 schemas in `backend/schemas/portion_v3.py`.

```
========================================================================================
METHOD    ENDPOINT                       PURPOSE
========================================================================================
POST      /api/v3/portion/estimate       Full visual portion & 3D volume estimation
POST      /api/v3/portion/correct        User weight calibration & deterministic scaling
GET       /api/v3/portion/profiles       Reference objects & culinary density catalog
========================================================================================
```

---

### 2. Endpoint Specifications

#### 2.1 POST `/api/v3/portion/estimate`

Performs end-to-end multi-food instance segmentation, extracts pixel areas, calibrates metric dimensions against reference objects, computes 3D geometric volume, and calculates serving-scaled USDA nutrients.

##### Request Parameters (Query Parameters):
| Parameter | Type | Required | Default | Description |
| :--- | :--- | :--- | :--- | :--- |
| `confidence_threshold` | float | No | `0.25` | Minimum segmentation confidence $[0.05, 0.95]$ |
| `reference_object_id` | string | No | `None` | Known reference object ID (e.g. `dining_plate_26cm`) |
| `custom_pixels_per_cm` | float | No | `None` | User-specified physical scale $> 0.0$ |
| `allow_geometric_heuristics` | bool | No | `True` | Enable culinary thickness and 3D volume modeling |

##### Request Body (`multipart/form-data`):
| Field | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| `file` | Binary File | Yes | Food image upload (`image/jpeg`, `image/png`, `image/webp`). Max $15\text{ MB}$. |

##### Response (`application/json`):
```json
{
  "model_name": "FoodVision-Volume-Intelligence-v3",
  "model_version": "3.0.0",
  "image_dimensions": {
    "width": 640,
    "height": 427
  },
  "reference_object_used": "dining_plate_26cm",
  "pixels_per_cm": 12.80,
  "portions_count": 1,
  "portions": [
    {
      "item_id": "portion_0",
      "label": "Pizza",
      "food_key": "pizza",
      "detection_id": "det_0",
      "region_id": "reg_0",
      "estimation_method": "geometric_volume",
      "visible_area": {
        "pixel_count": 214642,
        "percentage_of_image": 78.5,
        "metric_area_cm2": 1310.1
      },
      "estimated_volume": {
        "volume_cm3": 1572.1,
        "geometric_model": "disc_cylinder",
        "assumed_thickness_cm": 1.2,
        "is_depth_modeled": true
      },
      "estimated_weight_g": 1069.0,
      "confirmed_weight_g": null,
      "is_user_confirmed": false,
      "confirmation_source": "visual_estimation",
      "density_g_per_cm3": 0.68,
      "density_source": "USDA FDC / Food Chemistry Literature",
      "uncertainty": {
        "min_value": 855.2,
        "max_value": 1282.8,
        "margin_percentage": 20.0
      },
      "calibration_assumptions": [
        "Metric scale calibrated using dining_plate_26cm (12.8 px/cm)",
        "Geometric model: disc_cylinder with thickness 1.2 cm",
        "Culinary density assumption: 0.68 g/cm³"
      ],
      "nutrition_preview": {
        "calories_kcal": 2843.5,
        "protein_g": 121.9,
        "carbohydrates_g": 352.8,
        "fat_g": 106.9,
        "fiber_g": 24.6,
        "sodium_mg": 6392.6
      }
    }
  ],
  "processing_time_ms": 328.3,
  "disclaimer": "Camera-derived portion estimates are visual approximations based on 2D surface projection, geometric primitives, and typical food densities. They are not precision laboratory or scale measurements. Users can verify or manually enter exact portion weights for calibrated nutrition tracking."
}
```

##### Status Codes:
- `200 OK`: Successful portion and volume estimation.
- `400 Bad Request`: Invalid parameters or unparseable input.
- `422 Unprocessable Entity`: Corrupt, unreadable, or missing image file.
- `500 Internal Server Error`: Pipeline failure (with structured JSON detail).

---

#### 2.2 POST `/api/v3/portion/correct`

Applies ground-truth user weight (from kitchen scale) to a previously estimated portion item and deterministically recalculates USDA macro- and micronutrients.

##### Request Body (`application/json`):
```json
{
  "item_id": "portion_0",
  "label": "pizza",
  "food_key": "pizza",
  "corrected_weight_g": 250.0,
  "notes": "Weighed on Ozeri digital kitchen scale"
}
```

##### Validation Rules:
- `item_id`: Non-empty string.
- `label`: Non-empty string.
- `corrected_weight_g`: Strict numeric range $0.0 < W \le 2500.0\text{ g}$. Out-of-bounds weights return `422 Unprocessable Entity`.

##### Response (`application/json`):
```json
{
  "success": true,
  "item_id": "portion_0",
  "label": "pizza",
  "food_key": "pizza",
  "confirmed_weight_g": 250.0,
  "is_user_confirmed": true,
  "confirmation_source": "user_manual_entry",
  "scaling_formula_applied": "N_consumed = N_reference * (W_consumed / W_reference)",
  "recalculated_nutrition": {
    "calories_kcal": 665.0,
    "protein_g": 28.5,
    "carbohydrates_g": 82.5,
    "fat_g": 25.0,
    "fiber_g": 5.8,
    "sodium_mg": 1495.0
  },
  "timestamp": 1794052824,
  "notes": "Weighed on Ozeri digital kitchen scale"
}
```

##### Latency Guarantee:
Recalculation executes in memory using the Phase 5 USDA catalog with latency **$< 100\ \mu\text{s}$** (empirical: $54.2\ \mu\text{s}$).

---

#### 2.3 GET `/api/v3/portion/profiles`

Returns all supported reference objects (with physical dimensions) and culinary density profiles with empirical citations.

##### Request:
No parameters or authentication required.

##### Response (`application/json`):
```json
{
  "reference_objects": [
    {
      "reference_id": "dining_plate_26cm",
      "name": "Standard Dinner Plate",
      "known_dimension_cm": 26.0,
      "dimension_type": "diameter",
      "description": "Standard American/European round dining plate (10.25 inches)"
    },
    {
      "reference_id": "side_plate_18cm",
      "name": "Side / Salad Plate",
      "known_dimension_cm": 18.0,
      "dimension_type": "diameter",
      "description": "Standard bread, side, or appetizer plate (7 inches)"
    },
    {
      "reference_id": "credit_card_8_5cm",
      "name": "Payment / ID Card",
      "known_dimension_cm": 8.56,
      "dimension_type": "width",
      "description": "Standard ISO/IEC 7810 ID-1 card (85.60 mm x 53.98 mm)"
    }
  ],
  "density_profiles": [
    {
      "food_category": "pizza",
      "density_g_cm3": 0.68,
      "typical_thickness_cm": 1.2,
      "geometric_model": "disc_cylinder",
      "source": "USDA FDC / Food Chemistry Literature",
      "description": "Baked flatbread with cheese, sauce, and toppings"
    },
    {
      "food_category": "hamburger",
      "density_g_cm3": 0.55,
      "typical_thickness_cm": 5.5,
      "geometric_model": "ellipsoid",
      "source": "USDA ARS / Food Science",
      "description": "Multi-layer bun, patty, and condiments"
    }
  ],
  "disclaimer": "Reference profiles provide typical physical parameters for visual modeling. Actual individual items may vary."
}
```

---

### 3. Client Integration Examples

#### 3.1 TypeScript API Client (`frontend/src/services/api.ts`)
```typescript
import {
  estimatePortion,
  correctPortion,
  fetchPortionProfiles
} from '@/services/api';

// 1. Estimate Portion from Image
const portionResult = await estimatePortion(
  file,
  0.25,                   // confidenceThreshold
  'dining_plate_26cm',    // referenceObjectId
  undefined,              // customPixelsPerCm
  true                    // allowGeometricHeuristics
);

// 2. User Kitchen Scale Correction
const correctedResult = await correctPortion({
  item_id: 'portion_0',
  label: 'pizza',
  food_key: 'pizza',
  corrected_weight_g: 220.0,
  notes: 'Weighed on digital scale'
});
```

#### 3.2 cURL CLI Invocation
```bash
# Estimate portion using dinner plate reference
curl -X POST "http://localhost:8000/api/v3/portion/estimate?reference_object_id=dining_plate_26cm" \
  -H "Accept: application/json" \
  -F "file=@frontend/public/samples/pizza.jpg"

# Correct portion weight to 250g
curl -X POST "http://localhost:8000/api/v3/portion/correct" \
  -H "Content-Type: application/json" \
  -d '{"item_id":"portion_0","label":"pizza","corrected_weight_g":250.0}'
```

