# FoodVision AI — Phase 5A Architecture Audit
## Personalized Nutrition Intelligence & Smart Meal Planning Foundation

**Document Version:** 1.0.0  
**Phase:** Phase 5A — Research, Requirements & Architecture Audit  
**Status:** COMPLETE — ARCHITECTURE BLUEPRINT APPROVED FOR REVIEW  
**Author:** Principal Software Architect, Senior AI/ML Engineer, Full-Stack Architect  
**Date:** 2026-11-04  

---

## 1. Executive Summary

This architecture audit establishes the technical foundation for **FoodVision AI Phase 5: Personalized Nutrition Intelligence & Smart Meal Planning**.

Phase 5 represents a major product evolution: expanding FoodVision AI from visual food recognition, visual similarity discovery (Phases 1–4), and smart food substitutions (Phase 3D) into a comprehensive, personalized nutrition tracking and deterministic meal-planning platform.

This audit evaluates the current application state, identifies reusable modules and architectural gaps, defines strict scientific calculation invariants, compares persistence strategies, and establishes the architectural blueprints for all six core modules:
1. **Nutrition Intelligence Dashboard**
2. **Personalized Nutrition Profile**
3. **Smart Meal Planning Engine**
4. **Meal Logging & Food Consumption Tracking**
5. **Nutritional Alternatives Integration**
6. **Nutrition Insights & Progress Analytics**

### Baseline State Verification
- **Model Checkpoints:** Both models verified cryptographically intact.
  - ConvNeXt-Tiny (`backend/foodvision_v2.pth`): SHA-256 `08d362a43830090f8729ecb341bf6a6414bcdd01ca8ee69fb69d0b730f7f4753` (Exact match).
  - MobileNetV3-Large Segmenter (`backend/checkpoints/ingredient_segmenter_v1.pth`): SHA-256 `cb440e6e01fa3cae82aeda6a514f1030be2fe884c41571a3b9dd28e85d669dba` (Exact match).
- **Backend Test Suite:** 376 / 376 tests passing (100% in 73.80s).
- **Frontend Test Suite:** 154 / 154 tests passing (100% in 585ms).
- **TypeScript & Build:** 0 compilation errors; 10 / 10 Next.js routes prerendered cleanly.
- **Reference Catalog:** 160 dishes across 10 authentic cuisines (16 each) and 10 categories.
- **Nutrition Provenance:** Exactly 12 `verified_reference_match` records and 148 `estimated_reference_match` records.

---

## 2. Current vs. Target Architecture

```
CURRENT ARCHITECTURE (Phases 1–4)
+-----------------------------------------------------------------------------------+
| Next.js 15 App Router Frontend (React 19, Tailwind CSS v4)                        |
|   /           /analyzer    /discovery      /substitutions  /dishes /history /insights|
|   LocalStorage: foodvision_discovery_preferences_v1, foodvision_user_pref_v1       |
+-----------------------------------------------------------------------------------+
                                    | REST APIs
+-----------------------------------------------------------------------------------+
| FastAPI Backend Engine (Python 3.12 / 3.13)                                       |
|   /api/predict (ConvNeXt-Tiny)                                                    |
|   /api/substitutions (Phase 3D Two-Stage Engine)                                  |
|   /api/discovery (Curated Gallery, Similarity Search, Autocomplete, Filters)      |
|   /api/nutrition/estimate (USDA SR Legacy 12-dish reference scaler)               |
+-----------------------------------------------------------------------------------+
| Static Datasets & Embeddings                                                      |
|   discovery_catalog.json (160 foods) | discovery_embeddings.npy (160x768 float32)|
|   nutrition_reference.json (12 foods)| dietary_attributes.json                    |
+-----------------------------------------------------------------------------------+

TARGET ARCHITECTURE (Phase 5 Complete)
+-----------------------------------------------------------------------------------+
| Next.js 15 App Router Frontend (React 19, Tailwind CSS v4)                        |
|   Existing Routes (Preserved 100%)                                                |
|   New Phase 5 Routes:                                                             |
|     /nutrition         -> Unified Nutrition Intelligence Dashboard                |
|     /meal-planner      -> Interactive Deterministic Smart Meal Planner            |
|     /meal-history      -> Daily/Weekly Food Consumption Tracker & Logger          |
|     /nutrition/insights-> Longitudinal Nutrient Analytics & Food Variety Trends   |
|   Storage Layer: Client-Side IndexedDB / LocalStorage Sync with Backup Export     |
+-----------------------------------------------------------------------------------+
                                    | REST APIs
+-----------------------------------------------------------------------------------+
| FastAPI Backend Engine (Python 3.12 / 3.13)                                       |
|   Existing Routers:                                                               |
|     /api/predict (Preserved)        /api/substitutions (Preserved)                |
|     /api/discovery (Preserved)      /api/health, /api/metrics (Preserved)         |
|   New Phase 5 Additive Routers:                                                   |
|     /api/nutrition/calculate        -> Centralized Portion-Scaled Calculation     |
|     /api/nutrition/profile          -> User Targets & Dietary Configuration       |
|     /api/nutrition/plan/generate    -> Deterministic Rule-Based Meal Planner      |
|     /api/nutrition/plan/replace-item-> Single Slot Explainable Substitution       |
|     /api/nutrition/plans            -> Plan Persistence & Management              |
|     /api/nutrition/logs             -> Consumed Meal Logging, Aggregations        |
|     /api/nutrition/analytics        -> Verified Historical Trends & Diversity     |
|     /api/nutrition/data/reset       -> User Privacy & Deletion Engine             |
|     /api/nutrition/data/export      -> Portable JSON Data Export                  |
+-----------------------------------------------------------------------------------+
| Persistence & Data Engine                                                         |
|   SQLite Local Database: backend/data/foodvision_user.db (ACID, local-only)      |
|   Existing Immutable Catalogs: discovery_catalog.json (160 foods)                 |
|   Existing Immutable Embeddings: discovery_embeddings.npy (160x768)               |
+-----------------------------------------------------------------------------------+
```

---

## 3. Reusable Modules & Integration Audit

| Existing Module | Current File Location | Existing Capability | Phase 5 Integration Role |
|---|---|---|---|
| **Discovery Reference Catalog** | [`backend/services/discovery_catalog_service.py`](file:///d:/FoodVision/backend/services/discovery_catalog_service.py) | In-memory indexing of 160 dishes, 10 cuisines, 10 categories, 5 dietary flags, standard portion weights | Authoritative dish inventory for meal planning, food logging search, and nutrient retrieval |
| **Substitution Recommendation Engine** | [`backend/services/substitution_service.py`](file:///d:/FoodVision/backend/services/substitution_service.py) | Two-stage candidate ranking, binary eligibility, 14-nutrient delta comparison, goal weighting | Integrated into `/meal-planner` for slot-level "Nutritional Alternatives" and meal replacement |
| **Nutrition Calculation Helpers** | [`backend/schemas/nutrition.py`](file:///d:/FoodVision/backend/schemas/nutrition.py) | `calculate_serving_nutrients()`, `NutrientValues`, `ServingAssumptions`, zero vs null preservation | Shared foundation for portion scaling and nutrient aggregation in backend |
| **Visual Similarity Engine** | [`backend/services/visual_similarity_service.py`](file:///d:/FoodVision/backend/services/visual_similarity_service.py) | 768-dim ConvNeXt-Tiny embeddings, dot-product cosine similarity ranking | Optional visual photo search when logging a meal from camera or photo upload |
| **Image & Upload Validator** | [`backend/image_validator.py`](file:///d:/FoodVision/backend/image_validator.py) | Magic-byte MIME sniffing, Pillow decompression bomb guards, 10MB limit | Shared validation for photo-assisted meal logging |
| **Frontend Design Tokens & Utilities** | [`frontend/src/app/globals.css`](file:///d:/FoodVision/frontend/src/app/globals.css), [`frontend/src/utils/imageValidation.ts`](file:///d:/FoodVision/frontend/src/utils/imageValidation.ts) | Theme variables, WCAG 2.2 AA touch target styles (`min-h-[44px]`), modal focus traps | Consistent visual language across all new Phase 5 views |

---

## 4. Technical Gaps & Limitations Identified

1. **Nutrient Scale Basis Divergence:**
   - Phase 2/3 (`backend/schemas/nutrition.py` and `backend/data/nutrition_reference.json`) defined nutrients **per 100g** with standard small/medium/large gram maps.
   - Phase 4 (`backend/data/discovery_catalog.json`) defined nutrients **per standard reference portion** (`portion_weight_g` ranging from 60g to 450g).
   - *Resolution:* Phase 5 implements a unified calculation engine that checks the food record type: if `serving_assumptions.portion_weight_g` is present, it computes:
     $$\text{Consumed Nutrient} = \text{Reference Nutrient} \times \left(\frac{\text{Consumed Weight (g)}}{\text{Reference Portion Weight (g)}}\right)$$
     This preserves exact catalog semantics without silent reinterpretation.

2. **Meal Type Distribution Imbalance:**
   - In the 160-dish catalog:
     - `breakfast`: 13 dishes
     - `lunch`: 51 dishes
     - `dinner`: 64 dishes
     - `snack`: 16 dishes
     - `dessert`: 16 dishes
   - *Resolution:* For 7-day meal planning (requiring 7 breakfasts and 7 snacks), strict dietary filtering (e.g. vegan + gluten-free) could reduce available breakfasts below 7 if repetition is strictly forbidden. The meal planner must implement a graceful multi-tier fallback: (a) relaxed cuisine preference, (b) allowable breakfast/snack repetition with variety penalty, or (c) explicit diagnostic explanation when catalog combinations are exhausted.

3. **Absence of User Persistence:**
   - Previous phases relied entirely on LocalStorage (`foodvision_discovery_preferences_v1`, `foodvision_user_preferences_v1`).
   - LocalStorage is insufficient for multi-week consumption logging, complex meal plan saving, and longitudinal analytics.
   - *Resolution:* Introduce an ACID-compliant local SQLite database in `backend/data/foodvision_user.db`, complemented by client-side caching and full JSON export/import.

---

## 5. Persistence Architecture Comparative Analysis

| Dimension | Pure LocalStorage | Client IndexedDB | Local SQLite (`foodvision_user.db`) | Remote PostgreSQL |
|---|---|---|---|---|
| **Storage Limit** | ~5 MB (Risky for logs) | ~500 MB+ | Disk-bounded (GBs) | Unlimited |
| **Query Capability** | Key-value only; manual JSON filter | Object store with cursors | Full SQL (JOINs, GROUP BY, aggregations) | Full SQL |
| **Privacy / Isolation** | 100% on-device | 100% on-device | 100% local machine (no external network) | Requires credentials/network |
| **Reliability / ACID** | None (atomic writes only) | Transactional | Strict ACID (WAL mode, foreign keys) | Strict ACID |
| **Multi-Device Sync** | No | No | No (Local Desktop/Host) | Yes |
| **Testing Isolation** | Requires mock `localStorage` | Complex mock | In-memory SQLite (`:memory:`) in Pytest | Requires test DB container |
| **Recommendation** | Caching only | Secondary fallback | **PRIMARY BACKEND PERSISTENCE** | Future enterprise only |

### Architecture Decision: Local SQLite + Ephemeral REST APIs
- **Database Engine:** SQLite 3 with Write-Ahead Logging (`PRAGMA journal_mode=WAL;`).
- **File Location:** `backend/data/foodvision_user.db` (gitignored, created on demand).
- **Security & Privacy:** Strictly zero transmission to external servers or third-party AI APIs. User profile identifiers are local UUIDs (`user_id`).
- **Testing Integrity:** All automated backend tests execute against `:memory:` SQLite instances, ensuring zero filesystem contamination and zero test pollution.
- **Portability:** Full JSON export/import endpoints (`GET /api/nutrition/data/export` and `POST /api/nutrition/data/import`) ensure users retain complete ownership of their data.

---

## 6. Nutrition Data Invariants & Provenance Preservations

1. **Preservation of Provenance Distinction:**
   - The 12 USDA SR Legacy verified items must display `verified_reference_match` (Laboratory assay source).
   - The 148 curated discovery items must display `estimated_reference_match` (Culinary formulation estimate).
   - Displays must render badge tags: `[VERIFIED REFERENCE]` (cyan) vs `[ESTIMATED RECIPE]` (amber).

2. **Preservation of Null vs. Zero:**
   - Unassayed nutrients must remain `None` / `null`. They must NEVER be coerced to `0.0`.
   - Genuine measured zeros (e.g. 0.0g fiber in beef steak) must remain `0.0`.
   - When aggregating daily totals, if a nutrient is `null` in one meal, the daily total reflects the sum of available assays and flags an `is_incomplete: true` indicator for that specific nutrient.

3. **Portion Scaling Invariant:**
   - Formula:
     $$N_{\text{consumed}} = N_{\text{reference}} \times \left(\frac{W_{\text{consumed}}}{W_{\text{reference}}}\right)$$
   - Minimum portion weight: $1.0\text{ g}$.
   - Maximum portion weight: $2000.0\text{ g}$.
   - Calories rounded to 1 decimal place; protein, carbohydrates, fat, fiber rounded to 2 decimal places; sodium rounded to 1 decimal place.

4. **Target Progress Invariant:**
   - Formula:
     $$\text{Progress \%} = \left(\frac{\text{Consumed}}{\text{Target}}\right) \times 100$$
   - Progress values exceeding $100\%$ are NEVER silently clamped to $100\%$. A user who consumes $2400\text{ kcal}$ against a $2000\text{ kcal}$ target must see $120.0\%$ progress with an overage indicator (`surplus = +400 kcal`).

---

## 7. Modular Design & Clean Separation

Phase 5 introduces four dedicated backend service modules and four new Next.js routes, maintaining total isolation from Phase 4 discovery and similarity logic:

```
backend/
├── services/
│   ├── discovery_catalog_service.py     [Phase 4 - UNTOUCHED]
│   ├── visual_similarity_service.py     [Phase 4 - UNTOUCHED]
│   ├── substitution_service.py          [Phase 3 - UNTOUCHED]
│   ├── nutrition_calculator_service.py  [Phase 5B - NEW: Portion & Aggregation Logic]
│   ├── meal_planner_service.py          [Phase 5C - NEW: Deterministic Ranking & Variety]
│   ├── user_nutrition_service.py        [Phase 5B/5E - NEW: SQLite CRUD & Profiles]
│   └── nutrition_analytics_service.py   [Phase 5E - NEW: Trends, Macro Ratios, Diversity]
├── routers/
│   ├── discovery.py                     [Phase 4 - UNTOUCHED]
│   ├── substitutions.py                 [Phase 3 - UNTOUCHED]
│   └── nutrition_intelligence.py        [Phase 5B-5E - NEW: All Phase 5 API Endpoints]
├── schemas/
│   ├── discovery.py                     [Phase 4 - UNTOUCHED]
│   ├── substitution.py                  [Phase 3 - UNTOUCHED]
│   └── nutrition_intelligence.py        [Phase 5B - NEW: Pydantic Contracts]
└── database/
    ├── connection.py                    [Phase 5B - NEW: SQLite Connection & WAL Config]
    └── models.py                        [Phase 5B - NEW: Table Schemas & Migrations]
```

---

## 8. Compliance & Boundaries Checklist

- [x] Phase 4 catalog, embeddings, and similarity algorithms remain 100% immutable.
- [x] Model checkpoints SHA-256 hashes cryptographically verified.
- [x] No automated medical or clinical prescriptions.
- [x] No automated allergy diagnosis or clinical safety guarantees.
- [x] Deterministic rule-based meal planner (no unapproved LLM hallucinations).
- [x] Privacy-first local persistence with zero external AI transmission.
- [x] Phase 5A execution strictly limited to research, architecture, and requirements specification.

