# FOODVISION AI — PHASE 6D API REFERENCE
## Ingredient Intelligence & Recipe Understanding Interface Specification

**Document Version:** 3.0.0  
**Phase:** 6D — Ingredient Intelligence & Recipe Understanding  
**Author:** Backend Architecture & API Standards Group  
**Date:** November 7, 2026  
**Status:** CANONICAL & VERIFIED  

---

### 1. Overview & Router Architecture

The **Phase 6D Ingredient Intelligence & Recipe Understanding API** provides versioned endpoints mounted under:

```
/api/v3
```

These endpoints decompose food images into visible surface ingredients, map recognized dishes to canonical recipe structures, and provide conservative dietary and allergen disclosures. All endpoints are registered in `backend/routers/ingredients_v3.py` and validated using Pydantic v2 schemas in `backend/schemas/ingredient_v3.py`.

```
========================================================================================
METHOD    ENDPOINT                       PURPOSE
========================================================================================
POST      /api/v3/ingredients/analyze    Visual ingredient segmentation & recipe mapping
GET       /api/v3/ingredients/catalog    Comprehensive ingredient taxonomy & categories
GET       /api/v3/recipes/{dish_id}      Canonical recipe profile for a specific dish
========================================================================================
```

---

### 2. Endpoint Specifications

#### 2.1 POST `/api/v3/ingredients/analyze`

Analyzes an uploaded food photograph to detect visible surface ingredients, classifies the overall dish, and cross-references the recipe knowledge base for complete culinary composition.

##### Request Parameters (Query Parameters):
| Parameter | Type | Required | Default | Description |
| :--- | :--- | :--- | :--- | :--- |
| `dish_hint` | string | No | `None` | Optional dish identifier (e.g. `'pizza'`, `'hamburger'`) |
| `confidence_threshold` | float | No | `0.20` | Minimum softmax confidence for visual segmentation $[0.01, 0.99]$ |
| `include_recipe_reference` | bool | No | `True` | Whether to cross-reference canonical recipe components |

##### Request Body (`multipart/form-data`):
| Field | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| `file` | Binary File | Yes | Food photograph upload (`image/jpeg`, `image/png`, `image/webp`). Max $15\text{ MB}$. |

##### Response (`application/json`):
```json
{
  "success": true,
  "dish_detected": "pizza",
  "dish_display_name": "Pizza (Margherita / Cheese)",
  "dish_confidence": 0.9842,
  "ingredients_count": 6,
  "visually_detected_count": 1,
  "recipe_inferred_count": 5,
  "ingredients": [
    {
      "ingredient_id": "mozzarella_cheese",
      "name": "mozzarella cheese",
      "display_name": "Mozzarella Cheese",
      "category": "Dairy & Cheese",
      "source": "visually_detected",
      "confidence": 0.8412,
      "confidence_percentage": "84.1%",
      "is_visible": true,
      "region_id": null,
      "area_percentage": 42.5,
      "dietary_attributes": {
        "vegetarian": null,
        "vegan": false,
        "gluten_free": true,
        "dairy_free": false,
        "nut_free": true,
        "evidence_status": "recipe_dependent",
        "notes": "Animal rennet origin unverified"
      },
      "common_allergens": ["milk"],
      "color_hex": "#86D813",
      "provenance": "FoodSeg103 Semantic Segmenter (Initialized Baseline)"
    },
    {
      "ingredient_id": "wheat_flour",
      "name": "wheat flour",
      "display_name": "Wheat Flour (Dough)",
      "category": "Grains & Bakery",
      "source": "recipe_reference",
      "confidence": null,
      "confidence_percentage": null,
      "is_visible": false,
      "region_id": null,
      "area_percentage": null,
      "dietary_attributes": {
        "vegetarian": true,
        "vegan": true,
        "gluten_free": false,
        "dairy_free": true,
        "nut_free": true,
        "evidence_status": "verified_compliant"
      },
      "common_allergens": ["wheat"],
      "color_hex": null,
      "provenance": "USDA FoodData Central FDC 170419"
    }
  ],
  "recipe_reference": {
    "dish_id": "pizza",
    "display_name": "Pizza (Margherita / Cheese)",
    "cuisine": "Italian / American",
    "primary_category": "entree",
    "canonical_ingredients": [],
    "variations": [
      {
        "variation_id": "pepperoni",
        "variation_name": "Pepperoni Pizza",
        "description": "Topped with sliced cured pork and beef pepperoni sausage",
        "added_ingredients": ["pepperoni"],
        "substituted_ingredients": {},
        "dietary_impact": {
          "vegetarian": false,
          "vegan": false,
          "gluten_free": false,
          "dairy_free": false,
          "nut_free": true,
          "evidence_status": "incompatible"
        }
      }
    ],
    "dietary_profile": {
      "vegetarian": null,
      "vegan": false,
      "gluten_free": false,
      "dairy_free": false,
      "nut_free": true,
      "evidence_status": "recipe_dependent"
    },
    "allergens_present": ["milk", "wheat"],
    "source_citation": "USDA FoodData Central FDC 170419 / AVPN",
    "notes": "Traditional pizza dough, tomato sauce, and mozzarella cheese."
  },
  "dietary_summary": {
    "vegetarian": null,
    "vegan": false,
    "gluten_free": false,
    "dairy_free": false,
    "nut_free": true,
    "evidence_status": "incompatible",
    "notes": "Contains wheat gluten and dairy mozzarella."
  },
  "potential_allergens": ["milk", "wheat"],
  "overlay_png_base64": null,
  "model_metadata": {
    "ingredient_segmenter": {
      "architecture": "MobileNetV3-Large + LR-ASPP",
      "num_classes": 104,
      "status": "initialized_baseline",
      "checkpoint_sha256": "CB440E6E01FA3CAE82AEDA6A514F1030BE2FE884C41571A3B9DD28E85D669DBA",
      "note": "Initialized architectural baseline for visible surface ingredients; not an empirical chemical assay."
    }
  },
  "processing_time_ms": 302.77,
  "disclaimers": [
    "Visible Surface Limitation: Optical analysis identifies visible surface elements. It cannot verify dissolved seasonings, salt, sugar, cooking oils, or internal fillings.",
    "Recipe Knowledge Caveat: Recipe ingredients represent canonical preparations and possible compositions, not an empirical chemical assay of this specific plate.",
    "Allergen & Clinical Notice: Ingredient predictions cannot guarantee allergen absence or detect cross-contact. Not intended for clinical or medical management."
  ]
}
```

##### Status Codes:
- `200 OK`: Successful ingredient analysis.
- `422 Unprocessable Entity`: Corrupt, unreadable, or missing image file, or query parameters out of bounds.
- `500 Internal Server Error`: Internal service failure.

---

#### 2.2 GET `/api/v3/ingredients/catalog`

Returns the comprehensive taxonomy of all 104+ supported ingredient classes, categories, default dietary attributes, and overlay color hex codes.

##### Request:
No parameters or authentication required.

##### Response (`application/json`):
```json
{
  "total_count": 103,
  "categories": [
    "Dairy & Cheese",
    "Fats & Oils",
    "Fruits",
    "Grains & Bakery",
    "Herbs & Spices",
    "Produce & Vegetables",
    "Proteins & Meats",
    "Sweets & Desserts"
  ],
  "ingredients": [
    {
      "ingredient_id": "candy",
      "name": "candy",
      "display_name": "Candy",
      "category": "Sweets & Desserts",
      "common_aliases": [],
      "common_allergens": [],
      "dietary_flags": {
        "vegetarian": true,
        "vegan": true,
        "gluten_free": true,
        "dairy_free": true,
        "nut_free": true,
        "evidence_status": "verified_compliant"
      },
      "color_hex": "#2963F2",
      "reference_source": "FoodSeg103 Ingredient Catalog"
    }
  ],
  "disclaimer": "Catalog provides standardized nutritional and culinary attributes for known ingredients. Dietary flags reflect pure, unadulterated ingredient baselines."
}
```

---

#### 2.3 GET `/api/v3/recipes/{dish_id}`

Retrieves the canonical culinary recipe profile for a dish ID (e.g. `'pizza'`, `'hamburger'`, `'apple_pie'`, `'caesar_salad'`, `'sushi'`).

##### Path Parameters:
| Parameter | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| `dish_id` | string | Yes | Canonical dish identifier (e.g. `'pizza'`, `'falafel'`) |

##### Response (`application/json`):
```json
{
  "dish_id": "falafel",
  "display_name": "Falafel",
  "cuisine": "Middle Eastern",
  "primary_category": "snack",
  "canonical_ingredients": [
    {
      "ingredient_id": "chickpeas",
      "name": "chickpeas",
      "display_name": "Soaked Dried Chickpeas",
      "category": "Produce & Vegetables",
      "source": "recipe_reference",
      "confidence": null,
      "is_visible": true,
      "dietary_attributes": {
        "vegetarian": true,
        "vegan": true,
        "gluten_free": true,
        "dairy_free": true,
        "nut_free": true,
        "evidence_status": "verified_compliant"
      },
      "common_allergens": [],
      "provenance": "USDA FDC 173757"
    }
  ],
  "variations": [],
  "dietary_profile": {
    "vegetarian": true,
    "vegan": true,
    "gluten_free": null,
    "dairy_free": true,
    "nut_free": true,
    "evidence_status": "verified_compliant",
    "notes": "Naturally plant-based. Some commercial recipes use wheat flour binder or shared fryers."
  },
  "allergens_present": [],
  "source_citation": "USDA FoodData Central FDC 170588",
  "notes": "Coarsely ground dried chickpeas, fresh parsley, cilantro, and spices."
}
```

##### Status Codes:
- `200 OK`: Recipe reference found.
- `404 Not Found`: Unknown or unmapped dish ID (returns `detail: "Recipe reference not found for dish: '{dish_id}'"`).

---

### 3. Client Integration Examples

#### 3.1 TypeScript API Client (`frontend/src/services/api.ts`)
```typescript
import {
  analyzeIngredientsV3,
  fetchIngredientCatalog,
  fetchRecipeReference
} from '@/services/api';

// 1. Analyze food image for visible and recipe ingredients
const result = await analyzeIngredientsV3(
  file,
  'pizza',   // optional dish hint
  0.15,      // confidence threshold
  true       // include recipe reference
);

// 2. Fetch recipe details for a dish
const pizzaRecipe = await fetchRecipeReference('pizza');

// 3. Fetch full ingredient taxonomy
const catalog = await fetchIngredientCatalog();
```

#### 3.2 cURL CLI Invocation
```bash
# Analyze food image
curl -X POST "http://localhost:8000/api/v3/ingredients/analyze?dish_hint=pizza" \
  -H "Accept: application/json" \
  -F "file=@frontend/public/samples/pizza.jpg"

# Fetch pizza recipe reference
curl -X GET "http://localhost:8000/api/v3/recipes/pizza" \
  -H "Accept: application/json"

# Fetch ingredient catalog
curl -X GET "http://localhost:8000/api/v3/ingredients/catalog" \
  -H "Accept: application/json"
```

