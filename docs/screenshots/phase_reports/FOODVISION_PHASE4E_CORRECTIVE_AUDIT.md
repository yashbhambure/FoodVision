# FoodVision AI — Phase 4E Corrective Audit Report
## Final Resolution of Catalog Metadata, Relevance Scoring, Nutrition Units & Safety Terminology

**Document Version:** 1.0.0  
**Audit Phase:** Phase 4E Corrective Engineering  
**Date:** 2026-11-03  
**Status:** ALL FIVE DISCREPANCIES FORMALLY RESOLVED  

---

## 1. Executive Summary

This corrective audit report documents the formal resolution of the five discrepancies identified during the post-implementation review of FoodVision AI Phase 4E.

Through empirical examination of the actual repository assets—including `backend/data/discovery_catalog.json`, backend services, Pydantic schemas, and frontend UI components—all five issues have been reconciled. Crucially:
- No architecture or pipeline was rebuilt.
- Both approved model checkpoints (`backend/foodvision_v2.pth` and `backend/checkpoints/ingredient_segmenter_v1.pth`) remain unaltered.
- The 160-dish reference gallery and precomputed ConvNeXt-Tiny embeddings remain 100% intact.
- The working point-based additive relevance scoring and standard portion reference nutrition calculations were preserved, and documentation was synchronized with actual codebase behavior.

---

## 2. Detailed Findings, Root Causes & Applied Corrections

### 2.1 Issue 1: Dietary Metadata Mismatch (`halal` vs. Verified Catalog Attributes)
- **Problem Statement:** The initial Phase 4E API contract cited `halal` as a supported dietary filter and contained `"is_halal": true` in mock response snippets, conflicting with architecture audit records.
- **Empirical Findings:**
  - Full census of `backend/data/discovery_catalog.json` (160 dishes):
    - `is_vegetarian`: 71 dishes (44.4%)
    - `is_vegan`: 30 dishes (18.8%)
    - `is_gluten_free`: 72 dishes (45.0%)
    - `is_dairy_free`: 86 dishes (53.8%)
    - `is_nut_free`: 140 dishes (87.5%)
    - Missing or null boolean values: 0
    - `is_halal` presence: 0 (does not exist in catalog, compilation scripts, or schemas)
  - Codebase inspection confirmed that `backend/schemas/discovery.py` (`DietaryFlags`), `backend/routers/discovery.py`, and `frontend/src/types/discovery.ts` already strictly define and implement only the 5 authentic flags above.
- **Root Cause:** A documentation defect in `FOODVISION_PHASE4E_API_CONTRACT.md` where `halal` was drafted as an example without cross-checking the actual schema and catalog.
- **Correction Applied:**
  - Removed all mentions of `halal` and `is_halal` from `FOODVISION_PHASE4E_FINAL_API_CONTRACT.md`.
  - Added an explicit notice that `halal` is not supported because it is not assayed in the catalog.
  - Added dedicated test coverage in the verification plan for all five authentic flags, including `is_vegetarian`.

---

### 2.2 Issue 2: Search Relevance Scoring Inconsistency (Normalized $[0.0, 1.0]$ vs. Additive Points)
- **Problem Statement:** Phase 4E documentation contained competing descriptions: one specifying a theoretical $[0.0, 1.0]$ normalized score tier (1.00, 0.85, 0.70, etc.), and another describing an additive point-based scoring system (+100, +60, +45, +25, etc.).
- **Empirical Findings:**
  - `backend/services/discovery_catalog_service.py` (`_compute_relevance`, lines 413–503) implements the point-based additive scoring hierarchy:
    - Exact dish name match: +100.0
    - Prefix dish name match: +60.0
    - Substring dish name match: +45.0
    - Token match: $+25.0 \times \frac{\text{matched}}{\text{total}}$
    - Exact alias match: +40.0; Partial alias match: +20.0
    - Exact ingredient match: +30.0; Partial: +15.0; Token: +8.0
    - Cuisine / Category match: +15.0 each
    - Meal type match: +10.0; Culinary tag match: +10.0
    - Description match: +5.0
  - Tie-breaking: `(-x[1], x[0].get("name", "").lower(), x[0].get("food_id", ""))` guaranteeing deterministic ordering.
  - Existing regression tests (`backend/tests/test_discovery_search.py` line 50: `assert first["relevance_score"] >= 100.0`) already validate this point-based scoring.
- **Root Cause:** The $[0.0, 1.0]$ description was drafted conceptually to contrast keyword relevance against visual cosine similarity, causing documentation divergence.
- **Correction Applied:**
  - Designated the existing additive point-based scoring implementation as the single authoritative specification.
  - Documented the exact scoring increments, field weights, and 3-tuple tie-breaking hierarchy in `FOODVISION_PHASE4E_FINAL_API_CONTRACT.md`.

---

### 2.3 Issue 3: Searchable Field Documentation & Implementation Mismatch
- **Problem Statement:** Documentation referenced aliases, meal types, and descriptions without clearly establishing whether they were active searchable fields.
- **Empirical Findings:**
  - `backend/services/discovery_catalog_service.py` (`_compute_relevance`) actively queries and scores eight fields: `name`, `aliases`, `ingredients`, `cuisine`, `category`, `meal_type`, `culinary_tags`, and `description`.
  - All comparisons are lowercased and whitespace-trimmed (`.strip().lower()`).
- **Root Cause:** Previous API contract documentation omitted `aliases`, `meal_type`, and `description` from the parameter narrative.
- **Correction Applied:**
  - Created a complete Searchable Field Matrix in `FOODVISION_PHASE4E_FINAL_API_CONTRACT.md` documenting all eight fields, their match types, case-insensitivity, and score increments.
  - Clarified that search is strictly deterministic keyword matching, not semantic vector search or LLM generation.

---

### 2.4 Issue 4: Nutrition Filter Unit Basis & Provenance Validation
- **Problem Statement:** The previous API contract described nutrition filters in per-100g units, whereas the catalog and UI appeared to operate on serving-based values.
- **Empirical Findings:**
  - All 160 dishes in `backend/data/discovery_catalog.json` have non-null `serving_assumptions.portion_weight_g` (60g to 450g, mean 207.4g) and complete `nutrition_summary` records.
  - Values in `nutrition_summary` are per **standard portion reference** ($35 - 690\text{ kcal}$).
  - Backend filtering evaluates `cal = nut.get("calories_kcal")` directly on the standard portion value.
  - Frontend UI explicitly titles controls: `Nutritional Target Bounds (Per Standard Portion)`.
  - Provenance: 148 dishes `estimated_reference_match` (standard recipe calculations) and 12 dishes `verified_reference_match` (USDA SR Legacy reference items).
- **Root Cause:** Documentation in `FOODVISION_PHASE4E_API_CONTRACT.md` mistakenly labeled query parameters as "per 100g serving".
- **Correction Applied:**
  - Aligned `FOODVISION_PHASE4E_FINAL_API_CONTRACT.md` with actual code: all nutrition bounds operate **per standard reference portion**.
  - Documented the mathematical conversion formula:
    $$\text{Nutrient}_{100g} = \left(\frac{\text{Nutrient}_{\text{portion}}}{\text{portion\_weight\_g}}\right) \times 100$$
  - Explicitly documented provenance breakdown and portion weight boundaries.

---

### 2.5 Issue 5: Ingredient Exclusion & Safety Terminology
- **Problem Statement:** Certain implementation and test reports referred to ingredient exclusion as a "hard safety exclusion" or "safety gate," creating misleading safety implications regarding allergies and hidden ingredients.
- **Empirical Findings:**
  - Optical computer vision and catalog metadata cannot detect hidden seasonings, dissolved oils, or cross-contamination.
  - `DiscoveryAdvancedFilters.tsx` and `PersonalizationPanel.tsx` had basic disclaimers, but lacked the comprehensive approved medical/allergen clarification text.
- **Root Cause:** Inadvertent adoption of informal engineering shorthand ("hard safety exclusion") in reports.
- **Correction Applied:**
  - Standardized terminology to **"Ingredient-based discovery exclusion"** across all documentation.
  - Updated `DiscoveryAdvancedFilters.tsx` and `PersonalizationPanel.tsx` to prominently display the approved verbatim user disclaimer:
    > *"Ingredient exclusions help filter discovery results based on available catalog information. They do not guarantee allergen safety or account for hidden ingredients, cross-contamination, or incomplete ingredient data. Always verify ingredients with the food provider."*

---

## 3. Inventory of Modified Files

| File Path | Nature of Modification |
|---|---|
| [`frontend/src/components/discovery/DiscoveryAdvancedFilters.tsx`](file:///d:/FoodVision/frontend/src/components/discovery/DiscoveryAdvancedFilters.tsx) | Added approved verbatim ingredient exclusion disclaimer paragraph directly below exclusion input. |
| [`frontend/src/components/discovery/PersonalizationPanel.tsx`](file:///d:/FoodVision/frontend/src/components/discovery/PersonalizationPanel.tsx) | Replaced brief note with approved verbatim ingredient exclusion disclaimer paragraph. |
| [`FOODVISION_PHASE4E_FINAL_API_CONTRACT.md`](file:///d:/FoodVision/FOODVISION_PHASE4E_FINAL_API_CONTRACT.md) | Authored complete, authoritative API specification resolving all 5 discrepancies. |
| [`FOODVISION_PHASE4E_CORRECTIVE_AUDIT.md`](file:///d:/FoodVision/FOODVISION_PHASE4E_CORRECTIVE_AUDIT.md) | Authored comprehensive root-cause analysis and resolution report. |

---

## 4. Model & Catalog Integrity Confirmation

- **Primary Classifier Checkpoint:**
  - File: `backend/foodvision_v2.pth`
  - SHA-256: `08D362A43830090F8729ECB341BF6A6414BCDD01CA8EE69FB69D0B730F7F4753` (Confirmed Unmodified)
- **Ingredient Segmenter Checkpoint:**
  - File: `backend/checkpoints/ingredient_segmenter_v1.pth`
  - SHA-256: `cb440e6e01fa3cae82aeda6a514f1030be2fe884c41571a3b9dd28e85d669dba` (Confirmed Unmodified)
- **Catalog Dataset:**
  - File: `backend/data/discovery_catalog.json` (160 foundational global dishes across 10 authentic cuisines, unaltered)
- **Gallery Embeddings:**
  - Matrix shape `(160, 768)` normalized float32 embeddings, unaltered.

---

## 5. Remaining Limitations & Non-Goals

1. **Halal Dietary Certification:** Because `is_halal` is not an assayed field in the 160-dish catalog, halal filtering remains unsupported. Dishes must never be heuristically inferred as halal.
2. **Serving Size Heterogeneity:** Reference dishes have naturally varying standard portions (60g to 450g) reflecting realistic culinary consumption. Nutrition filters operate on these portion references.
3. **No Clinical Allergy Guarantees:** Ingredient exclusions function strictly as catalog discovery filters, not medical or food-safety devices.

