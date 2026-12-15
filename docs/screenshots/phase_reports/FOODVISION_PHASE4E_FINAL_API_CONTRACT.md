# FoodVision AI — Phase 4E Final API Contract Specification
## Intelligent Search, Advanced Multi-Dimensional Filtering & Suggestion APIs

**Document Version:** 2.0.0 (Corrective Release)  
**Phase:** Phase 4E Corrective Resolution  
**Date:** 2026-11-03  
**Status:** Approved & Authoritative  
**Base Path:** `/api/discovery`  

---

## 1. Overview & Core Invariants

Phase 4E provides full-catalog keyword search, deterministic multi-field relevance scoring, real-time autocomplete suggestions, and multi-dimensional nutritional and dietary filtering over the immutable 160-dish reference gallery (`backend/data/discovery_catalog.json`).

### Strict Architectural Invariants
1. **Separation of Relevance and Similarity:**
   - **Text Keyword Relevance Score:** Deterministic, additive point-based score reflecting keyword token proximity across eight catalog metadata fields. Unranked catalog browsing returns `relevance_score = None`.
   - **Visual Feature Cosine Similarity Score:** Continuous similarity metric in $[0.0, 1.0]$ computed from 768-dimensional normalized ConvNeXt-Tiny visual feature embeddings.
   - Text relevance and visual similarity are mathematically orthogonal and **NEVER** merged, averaged, or presented as a single combined metric.
2. **Catalog Immutability:** Search and filtering evaluate strictly against the verified 160 foundational reference dishes.
3. **Deterministic Ranking:** Result ranking is 100% deterministic and reproducible via a 3-tuple tie-breaking hierarchy.
4. **Privacy & Ephemerality:** All search queries and filter parameters are processed ephemerally in memory. No user search history or preferences are stored on the server.
5. **Ingredient Exclusion Disclaimer:** Ingredient exclusions are strictly discovery filters based on catalog data. They do not constitute an allergen-safety guarantee.

---

## 2. Endpoints Specification

### 2.1 Full-Catalog Search & Multi-Dimensional Filtering

- **Endpoint:** `GET /api/discovery/search`
- **Method:** `GET` (Idempotent, side-effect free)
- **Response Model:** `DiscoverySearchResponse`

#### Request Query Parameters

| Parameter | Type | Required | Default | Validation & Allowed Values | Description |
|---|---|---|---|---|---|
| `q` | `string` | No | `None` | Max 100 chars, trimmed | Full-catalog search query evaluated against the 8 searchable fields |
| `cuisine` | `string` | No | `None` | `american`, `chinese`, `french`, `indian`, `italian`, `japanese`, `mediterranean`, `mexican`, `middle_eastern`, `thai` | Filter by authentic culinary tradition (case-insensitive, normalized) |
| `category` | `string` | No | `None` | `main_course`, `appetizer`, `dessert`, `street_food`, `soup`, `salad`, `baked_goods`, `breakfast`, `snack`, `beverage` | Filter by culinary category (case-insensitive, normalized) |
| `meal_type` | `string` | No | `None` | `breakfast`, `lunch`, `dinner`, `snack`, `dessert` | Filter by meal classification |
| `is_vegetarian` | `bool` | No | `None` | `true`, `false` | Filter by verified vegetarian dietary flag |
| `is_vegan` | `bool` | No | `None` | `true`, `false` | Filter by verified vegan dietary flag |
| `is_gluten_free` | `bool` | No | `None` | `true`, `false` | Filter by verified gluten-free dietary flag |
| `is_dairy_free` | `bool` | No | `None` | `true`, `false` | Filter by verified dairy-free dietary flag |
| `is_nut_free` | `bool` | No | `None` | `true`, `false` | Filter by verified nut-free dietary flag |
| `include_ingredients` | `string` | No | `None` | Comma-separated strings | Dishes must contain all specified ingredients (case-insensitive substring) |
| `exclude_ingredients` | `string` | No | `None` | Comma-separated strings | Ingredient-based discovery exclusion: dishes containing any of these are excluded |
| `min_calories` | `float` | No | `None` | $\ge 0.0$ | Minimum energy in kcal **per standard reference portion** |
| `max_calories` | `float` | No | `None` | $\ge 0.0$ | Maximum energy in kcal **per standard reference portion** |
| `min_protein` | `float` | No | `None` | $\ge 0.0$ | Minimum protein in grams **per standard reference portion** |
| `max_protein` | `float` | No | `None` | $\ge 0.0$ | Maximum protein in grams **per standard reference portion** |
| `min_carbs` | `float` | No | `None` | $\ge 0.0$ | Minimum carbohydrates in grams **per standard reference portion** |
| `max_carbs` | `float` | No | `None` | $\ge 0.0$ | Maximum carbohydrates in grams **per standard reference portion** |
| `min_fat` | `float` | No | `None` | $\ge 0.0$ | Minimum total fat in grams **per standard reference portion** |
| `max_fat` | `float` | No | `None` | $\ge 0.0$ | Maximum total fat in grams **per standard reference portion** |
| `tag` | `string` | No | `None` | String | Filter by exact culinary tag match |
| `sort` | `string` | No | `'relevance'` | `'relevance'`, `'name_asc'`, `'name_desc'`, `'calories_asc'`, `'calories_desc'`, `'protein_desc'` | Result sorting order |
| `page` | `int` | No | `1` | $\ge 1$ | Page number (1-indexed) |
| `page_size` | `int` | No | `20` | $1 \le \text{page\_size} \le 50$ | Number of results per page (maximum 50) |

> [!IMPORTANT]
> **Dietary Attributes Notice:**
> The reference catalog supports exactly five verified dietary flags: `is_vegetarian`, `is_vegan`, `is_gluten_free`, `is_dairy_free`, and `is_nut_free`.
> `halal` and `is_halal` are **NOT** present in the reference catalog and are not accepted as dietary filter parameters.

---

### 2.2 Search Autocomplete & Keyword Suggestions

- **Endpoint:** `GET /api/discovery/search/suggestions`
- **Method:** `GET` (Idempotent, side-effect free)
- **Response Model:** `DiscoverySuggestionsResponse`

#### Request Query Parameters

| Parameter | Type | Required | Default | Validation | Description |
|---|---|---|---|---|---|
| `q` | `string` | Yes | - | Min 1 char, Max 50 chars | Query prefix or keyword for suggestions |
| `limit` | `int` | No | `8` | $1 \le \text{limit} \le 20$ | Maximum suggestions returned |

---

## 3. Searchable Field Matrix

Keyword search evaluates queries ($q$) against eight catalog fields using case-insensitive normalization:

| Field | Source Key | Match Type | Match Logic & Normalization | Score Increment |
|---|---|---|---|---:|
| **Dish Name** | `name` | Exact | `q == name.lower()` | **+100.0** |
| | | Prefix | `name.lower().startswith(q)` | **+60.0** |
| | | Substring | `q in name.lower()` | **+45.0** |
| | | Token Match | `sum(1 for t in tokens if t in name.lower())` | **$+25.0 \times \frac{\text{matched}}{\text{total}}$** |
| **Aliases** | `aliases` | Exact | `any(q == a.lower() for a in aliases)` | **+40.0** |
| | | Substring | `any(q in a.lower() for a in aliases)` | **+20.0** |
| **Ingredients** | `ingredients` | Exact | `any(q == i.lower() for i in ingredients)` | **+30.0** |
| | | Substring | `any(q in i.lower() for i in ingredients)` | **+15.0** |
| | | Token Match | `any(t in i.lower() for t in tokens if len(t) >= 3)` | **+8.0** |
| **Cuisine** | `cuisine` | Substring / Equality | `q in cuisine.lower()` or normalized match | **+15.0** |
| **Category** | `category` | Substring / Equality | `q in category.lower()` or normalized match | **+15.0** |
| **Meal Type** | `meal_type` | Substring | `q in meal_type.lower()` | **+10.0** |
| **Culinary Tags** | `culinary_tags` | Substring | `any(q in t.lower() for t in tags)` | **+10.0** |
| **Description** | `description` | Substring | `q in description.lower()` | **+5.0** |

> [!NOTE]
> Search is strictly **deterministic multi-field keyword matching**. It does not perform fuzzy Levenshtein distance matching, semantic vector search, or LLM-based query interpretation.

---

## 4. Deterministic Ranking & Tie-Breaking Specification

When `sort="relevance"`, candidates are ordered using a deterministic 3-tuple sort key:

$$\text{SortKey} = (-\text{relevance\_score},\; \text{dish.name.lower()},\; \text{dish.food\_id})$$

1. **Relevance Score (Descending):** Dishes accumulating higher additive match points rank first.
2. **Canonical Name (Ascending):** Alphabetical tie-breaking ensures consistent results.
3. **Unique Food ID (Ascending):** Unique alphanumeric ID guarantees deterministic pagination across identical dish names.

When no keyword query is supplied ($q = \text{None}$ or $q = ""$):
- All catalog items pass with `relevance_score = None` and `match_reasons = []`.
- Ranking defaults to catalog index order or the specified `sort` parameter.

---

## 5. Nutrition Unit Basis & Provenance

### 5.1 Standard Portion Reference Unit Basis
All nutritional values stored in `nutrition_summary` and evaluated by `min_calories`, `max_calories`, `min_protein`, `max_protein`, `min_carbs`, `max_carbs`, `min_fat`, and `max_fat` are expressed **per standard reference portion**, NOT per 100g.

- **Portion Weight Range:** 60g to 450g (mean: 207.4g across 160 dishes).
- **Nutrient Fields:**
  - `calories_kcal`: Energy content in kilocalories per standard portion ($35 - 690\text{ kcal}$)
  - `protein_g`: Protein content in grams per standard portion ($1.2 - 44.4\text{ g}$)
  - `carbohydrates_g`: Carbohydrate content in grams per standard portion ($0.0 - 84.0\text{ g}$)
  - `fat_g`: Total fat content in grams per standard portion ($0.4 - 39.0\text{ g}$)
  - `fiber_g`: Dietary fiber in grams per standard portion ($0.0 - 9.8\text{ g}$)
  - `sodium_mg`: Sodium in milligrams per standard portion ($45 - 1680\text{ mg}$)

### 5.2 Per-100g Conversion Formula
To calculate normalized per-100g nutrition from the reference catalog:

$$\text{Nutrient}_{100g} = \left(\frac{\text{Nutrient}_{\text{portion}}}{\text{serving\_assumptions.portion\_weight\_g}}\right) \times 100$$

### 5.3 Scientific Provenance Breakdown
- `verified_reference_match` (12 dishes): Verified nutritional profiles derived from USDA SR Legacy reference items.
- `estimated_reference_match` (148 dishes): Culinary nutritional profiles calculated from standardized recipe formulations.

---

## 6. Ingredient Exclusion & Safety Boundary

### 6.1 Semantic Definition
`exclude_ingredients` performs an **ingredient-based discovery exclusion**:
- If an excluded ingredient substring appears in a dish's listed `ingredients` or its canonical `name`, the dish is omitted from the search results.
- **Safety Disclaimer:**
  > *"Ingredient exclusions help filter discovery results based on available catalog information. They do not guarantee allergen safety or account for hidden ingredients, cross-contamination, or incomplete ingredient data. Always verify ingredients with the food provider."*

---

## 7. Schemas and Response Contracts

### 7.1 Search Response (`DiscoverySearchResponse`)

```json
{
  "items": [
    {
      "dish_id": "dish_masala_dosa_001",
      "food_id": "dish_masala_dosa_001",
      "name": "Masala Dosa",
      "aliases": ["Dosa", "Masale Dose"],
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
      "culinary_tags": ["south_indian", "fermented", "crispy", "spiced", "street_food"],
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
        "photographer": "Karthik Chandran",
        "license_name": "CC BY-SA 4.0",
        "license_version": "4.0",
        "license_url": "https://creativecommons.org/licenses/by-sa/4.0",
        "source_name": "Wikimedia Commons",
        "source_url": "https://commons.wikimedia.org/wiki/File:Masala_Dosa.jpg",
        "attribution_text": "Photo by Karthik Chandran, CC BY-SA 4.0, via Wikimedia Commons",
        "attribution_required": true
      },
      "relevance_score": 100.0,
      "match_reasons": ["Exact dish name match"]
    }
  ],
  "total": 1,
  "page": 1,
  "page_size": 20,
  "total_pages": 1,
  "query": "Masala Dosa",
  "applied_filters": {
    "query": "Masala Dosa",
    "cuisine": "indian",
    "is_vegetarian": true
  },
  "sort_applied": "relevance"
}
```

### 7.2 Suggestions Response (`DiscoverySuggestionsResponse`)

```json
{
  "query": "piz",
  "suggestions": [
    {
      "text": "Margherita Pizza",
      "suggestion_type": "dish",
      "matched_field": "name"
    },
    {
      "text": "Pepperoni Pizza",
      "suggestion_type": "dish",
      "matched_field": "name"
    },
    {
      "text": "Pizza dough",
      "suggestion_type": "ingredient",
      "matched_field": "ingredients"
    }
  ]
}
```

---

## 8. Validation Rules & HTTP Status Codes

| Status Code | Reason | Example Condition |
|---|---|---|
| `200 OK` | Successful query | Valid request parameters; returns matched dishes or empty list |
| `422 Unprocessable Entity` | Parameter validation failure | `min_calories > max_calories`, `min_protein > max_protein`, invalid `sort` option |
| `400 Bad Request` | Malformed request | Parameter decoding error |
| `500 Internal Server Error` | Unexpected service failure | Catalog filesystem read error |

