# FoodVision AI Version 3.0 — Assistant Gemini Integration & Recommendation Engine Compatibility Report

**Document ID:** `FOODVISION-ASSISTANT-GEMINI-RECOMMENDATION-FIX-2026-11-09`  
**Execution Date:** November 9, 2026  
**Status:** Completed & Validated  
**Scope:** Phase 6E Assistant Gemini Integration & Phase 3B/6G Recommendation Engine Multi-Source Resolution  

---

## Executive Summary

This engineering initiative resolves two interconnected intelligence integration challenges in **FoodVision AI Version 3.0**:

1. **Issue 1 — Multimodal Food Intelligence Assistant (Gemini Integration):**
   - Seamlessly transitions the conversational backend from `local_grounded_engine` to **Google Gemini (`gemini-2.5-flash`)**.
   - Reuses the existing Gemini API key (`RECIPE_AI_API_KEY` / `GEMINI_API_KEY`) already configured in the local `.env` for My Dishes recipe generation—requiring zero additional credentials or payment.
   - Enforces a strict 4-tier grounding contract: Visually detected (Tier A), Canonical recipe assumptions (Tier B), General culinary knowledge (Tier C), and Unavailable unassayed data (Tier D).
   - Preserves deterministic local nutrition calculations as the authoritative source of truth.
   - Upgrades the UI with structured Markdown parsing (headings, bold, bullet points), truthful `✨ GEMINI POWERED` vs `LOCAL GROUNDED` status indicators, resilient network error fallback, and conversation history controls.

2. **Issue 2 — Recommendation Engine Permanent HTTP 404 Resolution:**
   - Diagnosed and resolved the runtime failure: `API Error (404): Base food 'baklava' not found in nutrition reference catalog.`
   - Replaces the brittle 12-item binary catalog check with a multi-source provenance resolution hierarchy:
     - **Tier 1:** Canonical Reference Catalog (12 USDA/ICMR lab-assayed foods).
     - **Tier 2:** Saved Custom Dishes from `dish_store` (using recipe nutrition and ingredient profiles).
     - **Tier 3:** Recognized Unsupported Foods (Food-101 taxonomy classes like Baklava, and Discovery Catalog dishes) returning qualified alternatives, explicit limitations, and null-preserved comparisons without throwing 404.
     - **Tier 4:** Truly Unrecognized Queries (random text or non-food queries) continuing to return HTTP 404 `FoodNotFoundError`.
   - Extends the $12 \times 12$ culinary compatibility matrix via deterministic category/role fallback (e.g. dessert vs dessert = 1.00, dessert vs savory entree = 0.00).

---

## Architecture & Root Cause Analysis

### 1. Food Intelligence Assistant (`local_grounded` to Gemini)
- **Root Cause:** `AssistantProviderFactory` defaulted to `"local_grounded"` when `FOODVISION_ASSISTANT_PROVIDER` was unset. Additionally, `GeminiAssistantProvider` previously checked only `GEMINI_API_KEY` rather than cascading across `RECIPE_AI_API_KEY`, `GEMINI_API_KEY`, and `FOODVISION_LLM_API_KEY`.
- **Resolution:**
  - Extended `GeminiAssistantProvider` credential loader to check `RECIPE_AI_API_KEY`, `GEMINI_API_KEY`, and `FOODVISION_LLM_API_KEY`, with model cascade defaulting to `gemini-2.5-flash`.
  - Updated `AssistantProviderFactory.get_provider()` to auto-resolve to Gemini whenever valid credentials are detected in the environment.
  - Implemented multi-turn conversational memory with prompt-injected system instructions strictly prohibiting fabricated macronutrients or hallucinated bounding boxes.
  - Added resilient fallback in `AssistantService.process_chat`: if an external Gemini API request encounters a timeout or network disruption, it falls back gracefully to `MockGroundedFoodAssistantProvider` with an explicit uncertainty disclosure.

### 2. Recommendation Engine HTTP 404 on 'baklava'
- **Root Cause:**
  - The canonical USDA/ICMR reference catalog contains exactly 12 lab-assayed benchmark foods (`apple_pie`, `caesar_salad`, `chicken_curry`, `edamame`, `falafel`, `french_fries`, `hamburger`, `ice_cream`, `pizza`, `samosa`, `steak`, `sushi`).
  - When a user classified or selected `baklava` (which is present in `calories.csv` at 330 kcal and in `discovery_catalog.json` as `dish_walnut_baklava_059`), `SubstitutionService.recommend` and `SubstitutionService.compare` directly queried `nutrition_service.get_reference("baklava")`, found nothing, and threw `FoodNotFoundError`.
  - Additionally, `CULINARY_COMPATIBILITY_MATRIX` threw `ValueError` whenever either food was outside the 12 keys.
- **Resolution:**
  - Implemented `resolve_base_food_source` establishing a 4-tier provenance resolution cascade.
  - For `baklava`, data is resolved from `discovery_catalog.json` (category: `dessert`, provisional macros: 270 kcal / 60g) and `calories.csv`.
  - Replaced hard matrix `ValueError` with category/role compatibility scoring. For example, `baklava` (dessert) evaluates to `1.00` with `apple_pie` and `ice_cream`, `0.40` with snacks/sides, and `0.00` with savory entrees.
  - Added `source_type="unsupported_food"` and `explicit_limitations` explaining provisional provenance.
  - Maintained scientific integrity: Null nutrients remain null; zeros remain measured zeros.

---

## Provenance & Resolution Hierarchy

```mermaid
flowchart TD
    Req["Incoming Food Key (e.g. 'baklava', 'custom_dish', 'pizza')"] --> Tier1{"1. In 12-Item Canonical Catalog?"}
    
    Tier1 -- Yes --> Cat["Tier 1: verified_catalog<br/>(USDA / ICMR lab assays)"]
    Tier1 -- No --> Tier2{"2. In dish_store (Custom Dishes)?"}
    
    Tier2 -- Yes --> Cust["Tier 2: custom_recipe<br/>(Recipe nutrients & ingredients)"]
    Tier2 -- No --> Tier3{"3. In Discovery Catalog or Food-101 calories.csv?"}
    
    Tier3 -- Yes --> Unsupp["Tier 3: unsupported_food<br/>(Provisional nutrition & qualified alternatives)"]
    Tier3 -- No --> Tier4["Tier 4: Truly Unrecognized Food<br/>Raise FoodNotFoundError -> HTTP 404"]
    
    Cat --> Rank["Execute 2-Stage Recommendation Pipeline"]
    Cust --> Rank
    Unsupp --> Rank
    
    Rank --> Res["Return HTTP 200 with Provenance Metadata & Limitations"]
```

---

## Summary of File Modifications

| Component | Path | Modification Highlights |
| :--- | :--- | :--- |
| **Assistant Provider** | `backend/services/assistant/gemini_provider.py` | Shared key cascade (`RECIPE_AI_API_KEY`), model fallback (`gemini-2.5-flash`), 4-tier grounding prompt, multi-turn history. |
| **Provider Factory** | `backend/services/assistant/provider_factory.py` | Auto-detection defaulting to Gemini when credentials exist; local fallback. |
| **Assistant Service** | `backend/services/assistant/assistant_service.py` | Resilient `try...except` catching external Gemini timeouts and falling back to local grounded engine. |
| **Context Builder** | `backend/services/assistant/context_builder.py` | Enriched baseline lookup across custom dishes and supplementary food databases. |
| **Substitution Service** | `backend/services/substitution_service.py` | Implemented `resolve_base_food_source`, `_load_supplementary_catalogs`, and category/role culinary compatibility fallback. |
| **Substitution Schemas** | `backend/schemas/substitution.py` | Extended `SubstitutionRecommendationResponse` with `source_type`, `catalog_availability`, `recipe_availability`, `explicit_limitations`. |
| **TypeScript Types** | `frontend/src/types/substitution.ts` | Synchronized `SubstitutionRecommendationResponse` interface with backend schema. |
| **Assistant Card UI** | `frontend/src/components/assistant/MultimodalAssistantCard.tsx` | Markdown formatter (`renderFormattedContent`), `✨ GEMINI POWERED` badge, model display, retry action. |
| **Filters UI** | `frontend/src/components/substitution/SubstitutionFilters.tsx` | Appends detected/custom dish `<option>` dynamically to prevent dropdown selection clipping. |
| **Results UI** | `frontend/src/components/substitution/SubstitutionResults.tsx` | Added limitation notice banner and `PROVISIONAL MATCH` / `CUSTOM RECIPE` source badges. |
| **Substitution Tests** | `backend/tests/test_substitution_api.py` | Added tests for Baklava recommendation (200), Baklava compare (200), custom dish (200), and unknown dish (404). |
| **Assistant Tests** | `backend/tests/test_assistant_api.py` | Added end-to-end tests for status, Gemini detection, live chat turn, and conversation reset. |

---

## Verification & Validation Suite

### 1. Backend Pytest Suites
- **Substitution API & Service Tests:**
  `pytest backend/tests/test_substitution_api.py backend/tests/test_substitution_service.py`
  - **Result:** **80 passed** in 6.33s (100% pass rate).
  - Validated: Baklava 200, custom dish 200, canonical 12x12 matrix, goal evaluability, and unknown dish 404.
- **Food Intelligence Assistant API Tests:**
  `pytest backend/tests/test_assistant_api.py`
  - **Result:** **5 passed** in 10.71s (including live Gemini 2.5 flash turn).
- **Recipe AI & Routing Tests:**
  `pytest backend/tests/test_recipe_ai_api.py`
  - **Result:** **24 passed** in 6.61s.

### 2. Frontend Unit & Contract Tests
- **Node Test Runner:**
  `node --test frontend/test/*.test.mjs`
  - **Result:** **233 passed**, 0 failed, across 7 test suites (983ms execution).

### 3. TypeScript Compilation & Production Build
- **Typecheck:**
  `tsc --project frontend/tsconfig.json --noEmit`
  - **Result:** 0 errors (clean exit code 0).
- **Next.js Production Build:**
  `npm --prefix frontend run build`
  - **Result:** Compiled successfully in 10.9s; all 16 App Router pages statically prerendered without errors.

---

## Security, Privacy & Configuration Guidelines

1. **Zero Secret Leakage:**
   - API keys are retrieved via `os.getenv` and never logged or serialized to client JSON responses.
   - Status endpoints return boolean `external_configured: true` without exposing credentials.
2. **Deterministic Fallback:**
   - Manual Recipe Entry and standard nutrition calculations operate 100% offline without Gemini.
   - If an external network failure occurs, the Food Intelligence Assistant falls back to the deterministic local engine.
3. **Preservation of Scientific Integrity:**
   - Unassayed nutrients remain `None` (`null` in JSON); zero-density nutrients remain `0.0`.
   - ConvNeXt-Tiny embeddings (768-dim) and Phase 5 USDA/ICMR lab values remain immutable.

