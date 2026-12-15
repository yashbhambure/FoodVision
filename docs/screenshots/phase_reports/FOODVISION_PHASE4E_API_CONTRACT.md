# FoodVision AI — Phase 4E API Contract Specification
## Intelligent Search, Advanced Multi-Dimensional Filtering & Suggestion APIs

**Document Version:** 1.0.0  
**Status:** Approved & Verified  
**Date:** 2026-11-03  
**Base Path:** `/api/discovery`  

---

## 1. Overview & Architectural Principles

Phase 4E extends the FoodVision AI Visual Discovery System with comprehensive full-catalog keyword search, deterministic multi-field relevance scoring, query autocomplete suggestions, and multi-dimensional nutritional/dietary filtering.

### Key Governance Invariants
1. **Relevance vs. Similarity Separation:** Text search deterministic relevance scores ($[0.0, 1.0]$) and visual feature cosine similarity scores ($[0.0, 1.0]$) are mathematically and semantically distinct. They are NEVER conflated, combined into a single hybrid score, or labeled as probability or accuracy.
2. **Catalog Immutability:** All search and filter operations evaluate against the immutable 160-dish reference gallery (`backend/data/discovery_catalog.json`).
3. **Deterministic Ranking:** Search ranking is 100% deterministic, reproducible, and explainable with explicit `match_reasons`.
4. **Privacy & Ephemerality:** No search queries, user history, or filter preferences are persisted on backend storage. Personalization occurs strictly on the client.

---

## 2. Endpoints Specification

### 2.1 Full-Catalog Search & Multi-Dimensional Filtering

- **Endpoint:** `GET /api/discovery/search`
- **Description:** Executes deterministic keyword search and multi-dimensional filtering across all 160 reference dishes, supporting pagination and structured sorting.

#### Request Query Parameters

| Parameter | Type | Required | Default | Constraints / Allowed Values | Description |
|---|---|---|---|---|---|
| `q` | `string` | No | `""` | Max 100 chars | Query string matched against dish names, ingredients, tags, cuisine, category |
| `cuisine` | `string` | No | `None` | `american`, `chinese`, `french`, `indian`, `italian`, `japanese`, `mediterranean`, `mexican`, `middle_eastern`, `thai` | Filter by authentic culinary tradition |
| `category` | `string` | No | `None` | `main_course`, `appetizer`, `dessert`, `street_food`, `soup`, `salad`, `baked_goods`, `breakfast`, `snack`, `beverage` | Filter by dish category |
| `meal_type` | `string` | No | `None` | `dinner`, `lunch`, `snack`, `dessert`, `breakfast` | Filter by meal classification |
| `dietary` | `list[str]` | No | `None` | `vegetarian`, `vegan`, `gluten_free`, `dairy_free`, `halal` | Filter by verified dietary flags (repeated param or comma-separated) |
| `include_ingredients` | `list[str]` | No | `None` | Min 1 char | Dishes must include all specified ingredients (substring match) |
| `exclude_ingredients` | `list[str]` | No | `None` | Min 1 char | Dishes containing ANY of these ingredients are strictly excluded |
| `min_calories` | `float` | No | `None` | $\ge 0.0$ | Minimum calories per 100g serving |
| `max_calories` | `float` | No | `None` | $\ge 0.0$ | Maximum calories per 100g serving |
| `min_protein_g` | `float` | No | `None` | $\ge 0.0$ | Minimum protein (g) per 100g serving |
| `max_protein_g` | `float` | No | `None` | $\ge 0.0$ | Maximum protein (g) per 100g serving |
| `min_carbs_g` | `float` | No | `None` | $\ge 0.0$ | Minimum carbohydrates (g) per 100g serving |
| `max_carbs_g` | `float` | No | `None` | $\ge 0.0$ | Maximum carbohydrates (g) per 100g serving |
| `min_fat_g` | `float` | No | `None` | $\ge 0.0$ | Minimum fat (g) per 100g serving |
| `max_fat_g` | `float` | No | `None` | $\ge 0.0$ | Maximum fat (g) per 100g serving |
| `sort` | `string` | No | `'relevance'` | `'relevance'`, `'name_asc'`, `'name_desc'`, `'calories_asc'`, `'calories_desc'`, `'protein_desc'` | Sorting strategy |
| `page` | `int` | No | `1` | $\ge 1$ | 1-indexed page number |
| `page_size` | `int` | No | `20` | $1 \le \text{page\_size} \le 100$ | Number of records per page |

#### Success Response (`200 OK`)

```json
{
  "items": [
    {
      "dish_id": "italian_margherita_pizza_01",
      "dish_name": "Margherita Pizza",
      "cuisine": "italian",
      "category": "main_course",
      "meal_type": "dinner",
      "ingredients": ["wheat flour", "tomatoes", "mozzarella", "fresh basil", "olive oil"],
      "primary_ingredients": ["wheat flour", "mozzarella", "tomatoes"],
      "dietary_flags": {
        "is_vegetarian": true,
        "is_vegan": false,
        "is_gluten_free": false,
        "is_dairy_free": false,
        "is_halal": true
      },
      "nutrition_per_100g": {
        "calories": 266.0,
        "protein_g": 11.0,
        "carbs_g": 33.0,
        "fat_g": 10.0,
        "fiber_g": 2.3,
        "sodium_mg": 590.0
      },
      "serving_size_g": 300.0,
      "tags": ["pizza", "classic", "baked", "vegetarian"],
      "description": "Traditional Neapolitan pizza with San Marzano tomatoes, fresh mozzarella, fresh basil, and extra virgin olive oil.",
      "image_path": "/static/discovery/gallery/italian_margherita_pizza_01.webp",
      "relevance_score": 1.0,
      "match_reasons": ["Exact match on dish name"]
    }
  ],
  "total": 1,
  "page": 1,
  "page_size": 20,
  "total_pages": 1,
  "has_next": false,
  "has_prev": false,
  "query": "margherita",
  "active_filters": {
    "cuisine": "italian",
    "category": null,
    "dietary": ["vegetarian"]
  },
  "sort": "relevance"
}
```

---

### 2.2 Search Autocomplete & Keyword Suggestions

- **Endpoint:** `GET /api/discovery/search/suggestions`
- **Description:** Returns real-time prefix and substring autocomplete suggestions across dish names, ingredients, and cuisines.

#### Request Query Parameters

| Parameter | Type | Required | Default | Constraints | Description |
|---|---|---|---|---|---|
| `q` | `string` | Yes | - | Min 1 char, Max 50 chars | Query prefix or search term |
| `limit` | `int` | No | `8` | $1 \le \text{limit} \le 20$ | Maximum number of returned suggestions |

#### Success Response (`200 OK`)

```json
{
  "query": "tacos",
  "suggestions": [
    {
      "text": "Tacos al Pastor",
      "category": "dish",
      "dish_id": "mexican_tacos_al_pastor_01",
      "highlight": "Tacos"
    },
    {
      "text": "Birria Tacos",
      "category": "dish",
      "dish_id": "mexican_birria_tacos_01",
      "highlight": "Tacos"
    },
    {
      "text": "Fish Tacos",
      "category": "dish",
      "dish_id": "mexican_fish_tacos_01",
      "highlight": "Tacos"
    }
  ],
  "total": 3
}
```

---

## 3. Deterministic Relevance Scoring Formula

For text search queries ($q$), the backend computes relevance $R \in [0.0, 1.0]$ based on hierarchical match tiers:

1. **Exact Name Match ($R = 1.00$):** `normalized(q) == normalized(dish.dish_name)`
2. **Name Starts With ($R = 0.85$):** `dish.dish_name.startswith(q)`
3. **Word Substring in Name ($R = 0.70$):** Token match in `dish.dish_name`
4. **Tag Match ($R = 0.50$):** Token match in `dish.tags`
5. **Ingredient Match ($R = 0.40$):** Token match in `dish.ingredients`
6. **Cuisine / Category Match ($R = 0.30$):** Match in `dish.cuisine` or `dish.category`

Dishes matching multiple fields accumulate bounded additive score bonuses capped at $1.0$. If no keyword query is provided ($q = ""$), all catalog dishes pass with $R = 1.0$ (or unweighted), sorted according to the requested `sort` parameter.

---

## 4. Error Handling and Validation Responses

### 4.1 Validation Errors (`422 Unprocessable Entity`)
Returned when numeric ranges are invalid (e.g., `min_calories < 0` or `max_calories < min_calories`):

```json
{
  "detail": [
    {
      "loc": ["query", "min_calories"],
      "msg": "Input should be greater than or equal to 0",
      "type": "greater_than_equal"
    }
  ]
}
```

### 4.2 Malformed Query Parameters (`400 Bad Request`)
Returned if pagination parameters are out of acceptable bounds (`page < 1` or `page_size > 100`).

---

## 5. Security & Access Control

1. **Read-Only Invariant:** Both `/search` and `/search/suggestions` are strictly idempotent, side-effect-free `GET` endpoints.
2. **CORS:** Configured for cross-origin access by approved frontend hosts.
3. **Rate Limiting Protection:** Fast memory-bounded lookup ($< 2\text{ ms}$ processing time on CPU) prevents CPU denial-of-service.

