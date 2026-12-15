# FOODVISION AI — PHASE 4E ARCHITECTURE AUDIT
## Intelligent Search, Advanced Multi-Dimensional Filters & Personalization Architecture

**Project:** FoodVision AI — Intelligent Food Understanding & Personalized Nutrition System  
**Phase:** Phase 4E — Pre-Implementation Architecture Audit  
**Date:** 2026-11-03  
**Auditor / Architect:** Senior Machine Learning & Backend Architecture Specialist  
**Status:** `AUDIT COMPLETE — ARCHITECTURE SPECIFICATION APPROVED`  

---

## 1. Executive Summary & Objective

Phase 4E enhances the FoodVision AI discovery ecosystem established in Phase 4D by transforming the `/discovery` interface into an **Intelligent Food Search, Advanced Filtering, and Personalization Platform**.

This pre-implementation architecture audit investigates the frontend components, backend services, reference data structures, privacy invariants, and data contracts to establish a scalable, deterministic, and scientifically sound implementation strategy.

---

## 2. Invariants & Protected File Verification

The following core assets and baseline invariants are verified and must remain strictly protected:

| Protected Asset | Reference Constraint | Audit Status |
|---|---|---|
| **Classifier Model** | `backend/foodvision_v2.pth` (ConvNeXt-Tiny) | Hash: `08D362A43830090F8729ECB341BF6A6414BCDD01CA8EE69FB69D0B730F7F4753` (Verified Unchanged) |
| **Segmenter Model** | `backend/ingredient_segmenter_v1.pth` | Hash: `667C46F634ECFA165F1E847C2E0B57EA9C43D7890737A1C97A898A3E79E67C85` (Verified Unchanged) |
| **Embeddings Matrix** | `backend/data/discovery_embeddings_160.npy` | Shape: `(160, 768)`, float32, normalized (Verified Unchanged) |
| **Reference Catalog** | `backend/data/discovery_catalog.json` | 160 verified dishes, 10 cuisines, 10 categories (Verified Unchanged) |
| **Public Asset Security** | `/api/discovery/assets/originals/...` | HTTP 403 Forbidden strictly preserved |
| **Phase 4C Endpoints** | `/health`, `/catalog`, `/similar`, `/dishes/{id}` | Contract backward compatibility strictly guaranteed |
| **Phase 3D Substitutions** | Substitution scoring formula, nutrition references | Zero alterations permitted |

---

## 3. Catalog Structure & Taxonomies Audit

Direct inspection of `backend/data/discovery_catalog.json` establishes the authoritative foundational taxonomies:

### 3.1 Cuisines (10 Cuisines, Exactly 16 Dishes Each = 160 Total)
1. `american` (16 dishes)
2. `chinese` (16 dishes)
3. `french` (16 dishes)
4. `indian` (16 dishes)
5. `italian` (16 dishes)
6. `japanese` (16 dishes)
7. `mediterranean` (16 dishes)
8. `mexican` (16 dishes)
9. `middle_eastern` (16 dishes)
10. `thai` (16 dishes)

### 3.2 Categories (10 Culinary Classifications)
1. `main_course` (61 dishes)
2. `appetizer` (23 dishes)
3. `dessert` (21 dishes)
4. `street_food` (15 dishes)
5. `soup` (15 dishes)
6. `salad` (9 dishes)
7. `baked_goods` (7 dishes)
8. `breakfast` (5 dishes)
9. `snack` (3 dishes)
10. `beverage` (1 dish)

### 3.3 Meal Types (5 Reference Meal Times)
1. `dinner` (64 dishes)
2. `lunch` (51 dishes)
3. `snack` (16 dishes)
4. `dessert` (16 dishes)
5. `breakfast` (13 dishes)

### 3.4 Dietary Suitability Flags
- `is_vegetarian` (boolean | null)
- `is_vegan` (boolean | null)
- `is_gluten_free` (boolean | null)
- `is_dairy_free` (boolean | null)
- `is_nut_free` (boolean | null)

*Scientific Invariant:* Dietary flags represent reference catalog information and must be clearly disclaimed as NOT an allergen safety guarantee or medical certification.

---

## 4. Intelligent Search Engine Architecture

### 4.1 Search Philosophy & Integrity Boundaries
- **No Pseudo-AI Claims:** The search engine is built on transparent, deterministic keyword tokenization and multi-field weighted relevance scoring. It does NOT use LLMs, vector approximations, or black-box embeddings.
- **Score Disambiguation:** Text search relevance scores are strictly separated from ConvNeXt-Tiny visual similarity scores. They are NEVER combined into a single ambiguous metric.
- **Full-Catalog Scanning:** Search operates over the complete 160-dish verified dataset in memory, resolving the Phase 4D single-page limitation.

### 4.2 Deterministic Ranking Algorithm
When query `q` is executed, candidates are evaluated across six prioritized weighted tiers:

$$\text{Relevance Score} = \sum_{t \in \text{Tokens}} \text{TierWeight}(t, \text{Field})$$

| Match Tier | Match Condition | Points Awarded |
|---|---|---|
| **Tier 1: Exact Name Match** | `dish.name.lower() == q` | +100 |
| **Tier 2: Name Prefix / Token Match** | Query token matches beginning of dish name or word in name | +50 |
| **Tier 3: Alias Match** | Exact alias (+40) or partial alias (+25) | +25 to +40 |
| **Tier 4: Ingredient Match** | Query matches listed recipe ingredient | +15 to +30 |
| **Tier 5: Cuisine / Category Match** | Query matches cuisine name or culinary category | +15 |
| **Tier 6: Description & Culinary Tag** | Query matches culinary tags or culinary description | +8 to +10 |

**Deterministic Tie-Breaking:** If two dishes produce identical relevance scores, ordering is resolved alphabetically by `dish.name`, then by `dish.dish_id`.

---

## 5. Advanced Multi-Dimensional Filtering Architecture

The filtering engine supports multi-attribute composition with logical `AND` semantics:
1. **Cuisine Filter:** Normalized matching supporting both `middle_eastern` and `middle eastern`.
2. **Category Filter:** Normalized matching across the 10 catalog categories.
3. **Meal Type Filter:** Filter on `breakfast`, `lunch`, `dinner`, `snack`, `dessert`.
4. **Dietary Attribute Filters:** Conjunction of requested boolean flags (`is_vegetarian=true`, etc.).
5. **Ingredient Filters:**
   - `include_ingredients`: Dish must contain all specified ingredients.
   - `exclude_ingredients`: Dish must contain NONE of the specified ingredients. (Documented strictly as a discovery filter, not an allergy prevention guarantee).
6. **Nutrition Range Bounds:**
   - Calories: `min_calories` to `max_calories`
   - Protein: `min_protein` to `max_protein`
   - Carbohydrates: `min_carbs` to `max_carbs`
   - Fat: `min_fat` to `max_fat`
   - *Provenance Notice:* Nutrition filters preserve the distinction between USDA-verified (`verified_usda_match`) and reference-estimated (`estimated_reference_match`) values.

---

## 6. Personalization & Local Storage Architecture

### 6.1 Privacy & Storage Constraints
- **Zero Server-Side User Accounts:** No user authentication, logins, server-side database profiles, or session tracking.
- **Dedicated LocalStorage Key:** `foodvision_discovery_preferences_v1`. Completely isolated from the Phase 3D substitution preference key (`foodvision_substitution_preferences_v1`).
- **Temporary Upload Safety:** Query images uploaded during visual search are NEVER stored in favorites, recently viewed history, or localStorage.

### 6.2 Preference Data Model
```typescript
interface DiscoveryPreferences {
  preferred_cuisines: string[];
  preferred_categories: string[];
  dietary_preferences: string[]; // e.g. 'vegetarian', 'gluten_free'
  preferred_ingredients: string[];
  excluded_ingredients: string[];
  min_calories?: number | null;
  max_calories?: number | null;
  min_protein?: number | null;
}
```

### 6.3 Personalized Recommendation Strategy
Personalized recommendation scoring evaluates candidate dishes against active local preferences:
- Cuisine affinity: +30 points if dish matches user's preferred cuisines.
- Category affinity: +20 points if dish matches user's preferred categories.
- Dietary alignment: +25 points if dish satisfies user's dietary preferences.
- Ingredient affinity: +15 points per preferred ingredient.
- Ingredient-based discovery exclusion: Dishes containing excluded ingredients are filtered out or down-ranked.
- Transparent Explanation: Every recommended dish displays a transparent explanation chip: e.g., *"Recommended based on your Indian cuisine and High Protein preferences"*.

---

## 7. Backend API Architecture: `/api/discovery/search`

To prevent breaking existing Phase 4C clients, we introduce a dedicated search endpoint under `/api/discovery/search`:

```
GET /api/discovery/search?q={query}&cuisine={c}&category={cat}&meal_type={m}&is_vegetarian={bool}&include_ingredients={csv}&exclude_ingredients={csv}&min_calories={min}&max_calories={max}&min_protein={min}&sort={sort}&page={p}&page_size={ps}
```

Also provides search autocomplete suggestions:
```
GET /api/discovery/search/suggestions?q={prefix}&limit=10
```

---

## 8. Frontend Modular UI Architecture

New components in `frontend/src/components/discovery/`:
1. `DiscoverySearchBar.tsx`: Prominent input with debouncing, clear action, and recent search history.
2. `SearchSuggestions.tsx`: Fast dropdown for keyword autocomplete across dishes and ingredients.
3. `DiscoveryAdvancedFilters.tsx`: Collapsible/drawer filter panel for meal types, dietary flags, ingredients, and nutrition bounds.
4. `ActiveFilterChips.tsx`: Clearable chips for all active query and filter parameters.
5. `PersonalizationPanel.tsx`: Modal to configure cuisine, category, dietary, ingredient, and nutrition preferences.
6. `PersonalizedRecommendations.tsx`: "Recommended for You" carousel/grid with transparent reason chips.
7. `FavoriteDishes.tsx` & `RecentlyViewedDishes.tsx`: Local storage backed quick-access rows.
8. `DiscoverySortControl.tsx`: Select dropdown for deterministic sorting options.

---

## 9. Test & Verification Plan

1. **Backend Tests (`backend/tests/test_discovery_search.py`):**
   - Exact, prefix, and partial name matching.
   - Alias, ingredient, cuisine, category, and tag matching.
   - Meal type and dietary attribute filtering.
   - Ingredient include/exclude logic.
   - Nutrition range bounds and provenance preservation.
   - Deterministic sorting orders.
   - Empty results and suggestion autocomplete.
2. **Frontend Tests (`frontend/test/discovery_search.test.mjs` & `discovery_preferences.test.mjs`):**
   - Search input debouncing and suggestion handling.
   - Filter parameter serialization and chip removal.
   - Preference storage validation, corruption recovery, and reset.
   - Personalized ranking algorithm calculations and transparency explanations.
   - Touch target dimensions and ARIA accessibility semantics.
3. **Regression Tests:** Full backend pytest suite (345+), frontend test runner (137+), `tsc --noEmit`, and `npm run build`.

---

## 10. Audit Approval & Handover

The architecture plan is fully validated against project requirements, catalog constraints, and safety guidelines. Implementation is authorized to proceed immediately.

