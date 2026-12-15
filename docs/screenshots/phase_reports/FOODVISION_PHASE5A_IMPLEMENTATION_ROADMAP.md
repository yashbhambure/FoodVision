# FoodVision AI — Phase 5A Implementation Roadmap
## Personalized Nutrition Intelligence & Smart Meal Planning Execution Blueprint

**Document Version:** 1.0.0  
**Phase:** Phase 5A — Strategic Planning & Implementation Roadmap  
**Status:** APPROVED MASTER ROADMAP  
**Author:** Principal Software Architect, Senior QA Automation Lead  
**Date:** 2026-11-04  

---

## 1. Master Phased Execution Strategy

Phase 5 is organized into six independently reviewable and verifiable subphases (5A through 5F).

Each subphase must pass its verification gate and receive user authorization before proceeding to the next.

```
+-----------------------------------------------------------------------------------+
| PHASE 5A: Research, Requirements & Architecture Audit (Current)                   |
| Gate: Deliverables approved; strict stop condition enforced                       |
+-----------------------------------------------------------------------------------+
                                          | [Authorized]
+-----------------------------------------------------------------------------------+
| PHASE 5B: Nutrition Intelligence Foundation (Backend Services & DB)               |
| Scope: Portioned calculation service, SQLite repository, aggregations, 30+ tests  |
| Gate: Pytest passing, exact portion scaling verified, zero test regressions       |
+-----------------------------------------------------------------------------------+
                                          | [Authorized]
+-----------------------------------------------------------------------------------+
| PHASE 5C: Smart Meal Planning Engine (Deterministic Backend Engine)               |
| Scope: Rule-based 1/3/7-day planner, two-stage ranking, variety penalty, 25+ tests|
| Gate: Explainable scores, slot locking/swapping verified, zero LLM dependencies   |
+-----------------------------------------------------------------------------------+
                                          | [Authorized]
+-----------------------------------------------------------------------------------+
| PHASE 5D: Nutrition Dashboard & Meal Planner Interface (Next.js Frontend)         |
| Scope: /nutrition, /meal-planner, /meal-history, WCAG 2.2 AA targets, touch >=44px|
| Gate: Node test suite passing, TypeScript 0 errors, production build clean        |
+-----------------------------------------------------------------------------------+
                                          | [Authorized]
+-----------------------------------------------------------------------------------+
| PHASE 5E: Personalization, Meal History & Progress Analytics                      |
| Scope: /nutrition/insights, longitudinal trends, macro ratios, export/reset APIs  |
| Gate: Verified real-data analytics, privacy & deletion tested                     |
+-----------------------------------------------------------------------------------+
                                          | [Authorized]
+-----------------------------------------------------------------------------------+
| PHASE 5F: Complete Integration, Security & Final Closure                          |
| Scope: End-to-end user journeys, Phases 1-4 full regression, security audit       |
| Gate: 30/30 ACs passed, checkpoint hashes intact, final closure signed off        |
+-----------------------------------------------------------------------------------+
```

---

## 2. Subphase Breakdown & Work Packages

### Phase 5A: Research, Requirements & Architecture Audit (CURRENT)
- **Status:** COMPLETE
- **Deliverables:**
  - `FOODVISION_PHASE5A_ARCHITECTURE_AUDIT.md`
  - `FOODVISION_PHASE5A_REQUIREMENTS_SPECIFICATION.md`
  - `FOODVISION_PHASE5A_API_DESIGN.md`
  - `FOODVISION_PHASE5A_IMPLEMENTATION_ROADMAP.md`
- **Stop Condition:** Strict stop condition. Zero code implementation or database migrations in 5A. Await user authorization for 5B.

---

### Phase 5B: Nutrition Intelligence Foundation
- **Objectives:** Build the shared portion-scaled calculation engine and local SQLite storage foundation.
- **Key Tasks:**
  1. Initialize local SQLite engine (`backend/data/foodvision_user.db`) with tables: `user_profiles`, `meal_logs`, `saved_meal_plans`.
  2. Implement `NutritionCalculatorService` in `backend/services/nutrition_calculator_service.py` with exact formula:
     $$N_{\text{consumed}} = N_{\text{reference}} \times \left(\frac{W_{\text{consumed}}}{W_{\text{reference}}}\right)$$
  3. Support multi-item aggregation, daily intake summation, remaining allowance, and unclamped target progress.
  4. Preserve exact `verified_reference_match` vs `estimated_reference_match` provenance.
  5. Implement `UserNutritionService` for profile CRUD and meal logging CRUD.
  6. Implement Pydantic V2 contracts in `backend/schemas/nutrition_intelligence.py`.
  7. Expose REST endpoints: `/api/nutrition/calculate`, `/api/nutrition/profile`, `/api/nutrition/logs`.
  8. Develop comprehensive Pytest suite (`test_nutrition_calculator.py`, `test_nutrition_user_db.py`).
- **Target Deliverables:**
  - `FOODVISION_PHASE5B_IMPLEMENTATION_REPORT.md`
  - `FOODVISION_PHASE5B_NUTRITION_CALCULATION_SPEC.md`
  - `FOODVISION_PHASE5B_TEST_REPORT.md`
- **Stop Condition:** Verify all tests pass, report results, wait for authorization before Phase 5C.

---

### Phase 5C: Smart Meal Planning Engine
- **Objectives:** Implement a deterministic, explainable rule-based meal-planning engine.
- **Key Tasks:**
  1. Implement `MealPlannerService` in `backend/services/meal_planner_service.py`.
  2. Implement Stage 1 hard binary filters: dietary flags, ingredient discovery exclusions, meal type compatibility.
  3. Implement Stage 2 multi-objective scoring: caloric allocation fitness, cuisine affinity bonus, repetition/variety penalty, provenance bonus.
  4. Support Single-Meal, 1-Day, 3-Day, and 7-Day planning horizons.
  5. Implement single-slot regeneration (`POST /api/nutrition/plan/replace-item`) and slot locking.
  6. Implement meal plan persistence (`POST /api/nutrition/plans`, `GET /api/nutrition/plans/{id}`).
  7. Develop comprehensive Pytest suite (`test_meal_planner_engine.py`, `test_meal_planner_variety.py`).
- **Target Deliverables:**
  - `FOODVISION_PHASE5C_IMPLEMENTATION_REPORT.md`
  - `FOODVISION_PHASE5C_RECOMMENDATION_ENGINE_SPEC.md`
  - `FOODVISION_PHASE5C_TEST_REPORT.md`
- **Stop Condition:** Verify all tests pass, report results, wait for authorization before Phase 5D.

---

### Phase 5D: Nutrition Dashboard & Meal Planner Interface
- **Objectives:** Develop high-performance, accessible Next.js interfaces for tracking and meal planning.
- **Key Tasks:**
  1. Build `/nutrition` route (Unified Nutrition Intelligence Dashboard).
  2. Build `/meal-planner` route (Interactive Smart Meal Planner with day/week tabs, slot cards, lock/replace controls, portion adjuster).
  3. Build `/meal-history` route (Daily Consumption Tracker, date navigator, quick-add modal).
  4. Integrate Phase 3D substitution modal ("Nutritional Alternatives") into slot and food cards.
  5. Implement WCAG 2.2 Level AA accessibility: touch targets $\ge 44\text{px}$, ARIA tablist/dialog semantics, focus rings.
  6. Update global navigation in `Navbar.tsx` with `/nutrition` and `/meal-planner`.
  7. Develop Node test suite (`nutrition_dashboard.test.mjs`, `meal_planner_ui.test.mjs`).
- **Target Deliverables:**
  - `FOODVISION_PHASE5D_UI_IMPLEMENTATION_REPORT.md`
  - `FOODVISION_PHASE5D_COMPONENT_CATALOG.md`
  - `FOODVISION_PHASE5D_ACCESSIBILITY_REPORT.md`
- **Stop Condition:** Verify tests and clean Next.js build, wait for authorization before Phase 5E.

---

### Phase 5E: Personalization, Meal History & Progress Analytics
- **Objectives:** Connect user profile targets, historical consumption logging, and longitudinal analytics.
- **Key Tasks:**
  1. Build `/nutrition/insights` route (Historical intake trends, caloric deficit/surplus, macro caloric distribution charts).
  2. Implement Food Variety metrics (count of unique dishes and cuisines consumed).
  3. Implement data export (`GET /api/nutrition/data/export`) and privacy wipe (`POST /api/nutrition/data/reset`).
  4. Ensure client-side caching with graceful offline fallback.
  5. Develop test suite covering analytics accuracy, empty states, and data deletion.
- **Target Deliverables:**
  - `FOODVISION_PHASE5E_IMPLEMENTATION_REPORT.md`
  - `FOODVISION_PHASE5E_ANALYTICS_SPEC.md`
  - `FOODVISION_PHASE5E_TEST_REPORT.md`
- **Stop Condition:** Verify tests pass, report results, wait for authorization before Phase 5F.

---

### Phase 5F: Complete Integration, Security & Final Closure
- **Objectives:** Execute end-to-end integration verification, full regression testing of Phases 1–4, and final release sign-off.
- **Key Tasks:**
  1. Verify all 30 Phase 5 Acceptance Criteria (AC-01 through AC-30).
  2. Run full backend regression test suite ($\ge 420$ tests expected).
  3. Run full frontend test suite ($\ge 175$ tests expected).
  4. Verify exact cryptographic hashes of both model checkpoints.
  5. Execute security, input validation, and SQL-injection audit.
  6. Verify clean TypeScript compilation (`tsc --noEmit`) and clean production build (`next build`).
- **Target Deliverables:**
  - `FOODVISION_PHASE5F_INTEGRATION_REGRESSION_REPORT.md`
  - `FOODVISION_PHASE5_SECURITY_AUDIT.md`
  - `FOODVISION_PHASE5_FINAL_CLOSURE_REPORT.md`
- **Stop Condition:** Milestone closure. Await user sign-off.

---

## 3. Acceptance Criteria Mapping Matrix

| Criterion | Description | Target Subphase | Verification Method |
|---|---|---|---|
| **AC-01** | Nutrition calculation service implemented | Phase 5B | Unit tests in `test_nutrition_calculator.py` |
| **AC-02** | Nutritional units consistent across system | Phase 5B | Schema contract validation (`calories_kcal`, `protein_g`, etc.) |
| **AC-03** | Portion-based calculations mathematically correct | Phase 5B | Verified formula $N \times (W_{\text{consumed}} / W_{\text{ref}})$ |
| **AC-04** | Nutrition provenance preserved (`verified` vs `estimated`) | Phase 5B | Verification badge checks in API and UI |
| **AC-05** | Nutrition profile configuration works | Phase 5B | CRUD test on `/api/nutrition/profile` |
| **AC-06** | User-defined targets work without medical prescribing | Phase 5B | Custom target bounds test ($500 - 5000\text{ kcal}$) |
| **AC-07** | Meal plan generation works (1-meal, 1-day, 3-day, 7-day) | Phase 5C | Horizon generation test in `test_meal_planner_engine.py` |
| **AC-08** | Dietary preferences respected (5 authentic flags) | Phase 5C | Zero-leakage dietary filtering test |
| **AC-09** | Ingredient-based discovery exclusions work | Phase 5C | Exclusion filter test across recipe ingredients |
| **AC-10** | Meal categories supported (Breakfast, Lunch, Snack, Dinner) | Phase 5C | Category allocation alignment test |
| **AC-11** | Nutritional suitability evaluated transparently | Phase 5C | Explainable breakdown in recommendation reasons |
| **AC-12** | Meal replacement works for individual slots | Phase 5C | Single-slot replacement test (`replace-item`) |
| **AC-13** | Portion modification works live | Phase 5C | Dynamic gram weight re-calculation test |
| **AC-14** | Meal plan saving works | Phase 5C | Plan persistence and retrieval test |
| **AC-15** | Meal logging works with catalog items | Phase 5B | Daily meal log entry test |
| **AC-16** | Meal editing and deletion work | Phase 5B | Log update and delete tests |
| **AC-17** | Daily nutrition aggregation is mathematically correct | Phase 5B | Aggregation summation and allowance tests |
| **AC-18** | Weekly analytics are correct from recorded data | Phase 5E | 7-day trend calculation test |
| **AC-19** | Personalization integrated across views | Phase 5E | Profile targets reflect on dashboard and planner |
| **AC-20** | Data provenance visible in all UI views | Phase 5D | Provenance tags rendered on food cards |
| **AC-21** | Frontend is responsive (Mobile, Tablet, Desktop) | Phase 5D | Responsive layout and CSS token audit |
| **AC-22** | Accessibility checks completed (WCAG 2.2 AA) | Phase 5D | Target size $\ge 44\text{px}$, ARIA attributes validated |
| **AC-23** | Existing Phases 1–4 remain fully functional | Phase 5F | Zero regressions on Discovery and Substitutions |
| **AC-24** | Backend regression tests pass (100%) | Phase 5F | `pytest backend/tests` passing |
| **AC-25** | Frontend regression tests pass (100%) | Phase 5F | `node --test frontend/test/*.test.mjs` passing |
| **AC-26** | TypeScript validation passes with 0 errors | Phase 5F | `tsc --project frontend/tsconfig.json --noEmit` |
| **AC-27** | Production build succeeds cleanly | Phase 5F | `next build --webpack` succeeds |
| **AC-28** | Security and privacy checks pass | Phase 5F | Zero external AI data transmission, local SQLite isolation |
| **AC-29** | Complete documentation delivered | Phase 5F | All required phase reports published |
| **AC-30** | Remaining limitations documented | Phase 5F | Clear documentation in Final Closure Report |

---

## 4. Risk Assessment & Mitigation Strategies

| Risk Identified | Severity | Likelihood | Mitigation Strategy |
|---|---|---|---|
| **Catalog Meal-Type Sparsity:** Only 13 breakfast dishes exist in catalog. Strict dietary constraints could exhaust options for 7-day plan. | Medium | High | Implement a 3-tier fallback in the planner: (1) exact cuisine match, (2) any cuisine match with breakfast `meal_type`, (3) allow breakfast repeat with warning if fewer than 7 unique valid options exist. |
| **Target Progress Clamping:** UI developers often clamp progress bars at 100%, hiding over-consumption. | High | Medium | Explicitly mandate in API and UI contracts that `progress_pct` is unclamped. Render an explicit "Surplus (+X kcal)" indicator when exceeding 100%. |
| **Test DB Contamination:** SQLite file persistence could cause cross-test flakiness if tests write to real database. | High | Low | In pytest fixtures, inject an in-memory SQLite connection (`sqlite3.connect(':memory:')`), leaving the disk database completely untouched during testing. |
| **Accidental Model Checkpoint Alteration:** Unintended modifications or git overwrites of `.pth` files. | Critical | Very Low | Automated pre-test assertion verifying SHA-256 hashes of `foodvision_v2.pth` and `ingredient_segmenter_v1.pth` before test execution. |

