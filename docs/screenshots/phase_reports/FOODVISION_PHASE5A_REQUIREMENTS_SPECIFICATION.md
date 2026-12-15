# FoodVision AI — Phase 5A Requirements Specification
## Personalized Nutrition Intelligence & Smart Meal Planning System

**Document Version:** 1.0.0  
**Phase:** Phase 5A — Requirements Definition & Architecture Specification  
**Status:** APPROVED SPECIFICATION  
**Author:** Principal Software Architect, Nutrition Data Engineer, QA Specialist  
**Date:** 2026-11-04  

---

## 1. Product Scope & Objectives

FoodVision AI Phase 5 transforms the platform into an end-to-end, scientifically grounded nutrition tracking and deterministic meal-planning assistant.

The system empowers users to:
1. Understand the nutritional composition of 160 authentic global dishes.
2. Establish transparent, self-determined daily caloric and macronutrient targets.
3. Automatically generate deterministic single-meal and multi-day meal plans adhering to personal dietary constraints.
4. Record consumed meals with exact portion scaling.
5. Track daily and weekly nutritional progress against user-configured goals.
6. Seamlessly discover healthier nutritional alternatives using the verified Phase 3D substitution engine.

---

## 2. Functional Requirements by Module

### Module 1: Nutrition Intelligence Dashboard
- **FR-1.1 (Daily Metric Cards):** Display daily totals for Calories ($kcal$), Protein ($g$), Carbohydrates ($g$), Fat ($g$), Fiber ($g$), and Sodium ($mg$).
- **FR-1.2 (Target Progress & Allowances):** Display target progress as a percentage:
  $$\text{Progress \%} = \left(\frac{\text{Consumed Total}}{\text{User Target}}\right) \times 100$$
  Display remaining allowance: $\text{Allowance} = \text{User Target} - \text{Consumed Total}$. When consumed exceeds target, display positive surplus ($\text{Surplus} = +X$) with visual overage alert. Never clamp progress to 100%.
- **FR-1.3 (Meal-Wise Breakdown):** Visualize nutrient contribution broken down by meal category: Breakfast, Lunch, Snack, Dinner.
- **FR-1.4 (Interactive Quick-Log Access):** Provide immediate CTA button to log a food item or choose from recently planned meals.
- **FR-1.5 (Null vs Zero Highlighting):** Distinguish unassayed micronutrients with subtle "Unassayed" badge vs measured 0.0 values.

### Module 2: Personalized Nutrition Profile
- **FR-2.1 (Self-Determined Targets):** Enable users to explicitly set numerical daily targets:
  - Daily Calories: $500 - 5000\text{ kcal}$
  - Daily Protein: $10 - 400\text{ g}$
  - Daily Carbohydrates: $10 - 600\text{ g}$
  - Daily Fat: $10 - 300\text{ g}$
  - Daily Fiber: $0 - 100\text{ g}$
  - Daily Sodium: $0 - 5000\text{ mg}$
- **FR-2.2 (Dietary Constraints):** Support toggle configuration of the 5 authentic catalog dietary flags:
  - `is_vegetarian`
  - `is_vegan`
  - `is_gluten_free`
  - `is_dairy_free`
  - `is_nut_free`
- **FR-2.3 (Ingredient-Based Discovery Exclusions):** Allow users to specify a blacklist of ingredients (e.g. peanuts, shrimp, mushrooms) that exclude any dish whose catalog recipe contains the ingredient.
- **FR-2.4 (Cuisine Preferences):** Allow multi-selection of the 10 catalog cuisines: Indian, Italian, Japanese, Mediterranean, American, Mexican, Chinese, Thai, Middle Eastern, French.
- **FR-2.5 (Meal Frequency):** Support selection of 3 meals/day (Breakfast, Lunch, Dinner) or 4 meals/day (Breakfast, Lunch, Snack, Dinner).
- **FR-2.6 (Strict Prohibition on Medical Prescribing):** The system MUST NOT automatically prescribe clinical diets, diagnose conditions, or claim therapeutic efficacy.

### Module 3: Smart Meal Planning Engine
- **FR-3.1 (Planning Periods):** Support deterministic plan generation for:
  - Single Meal (Breakfast, Lunch, Snack, or Dinner)
  - 1-Day Plan (3 or 4 meal slots)
  - 3-Day Plan (9 or 12 meal slots)
  - 7-Day Plan (21 or 28 meal slots)
- **FR-3.2 (Two-Stage Recommendation Pipeline):**
  - **Stage 1 (Hard Binary Filtering):** Reject dishes violating active dietary flags, containing excluded ingredients, or incompatible with meal type (`meal_type` mapping).
  - **Stage 2 (Deterministic Multi-Objective Scoring):** Rank candidates by:
    1. *Target Fitness Score ($S_{\text{target}}$):* Meal caloric allocation alignment ($\text{Breakfast: 25\%}$, $\text{Lunch: 35\%}$, $\text{Dinner: 30\%}$, $\text{Snack: 10\%}$).
    2. *Cuisine Affinity Bonus ($S_{\text{cuisine}}$):* $+15\text{ pts}$ if dish matches preferred cuisines.
    3. *Variety Decay Penalty ($P_{\text{variety}}$):* $-40\text{ pts}$ if dish was selected on the same day; $-20\text{ pts}$ if selected on the preceding day.
    4. *Provenance Weight ($S_{\text{prov}}$):* $+5\text{ pts}$ bonus for `verified_reference_match`.
- **FR-3.3 (Slot Regeneration):** Allow users to regenerate an individual meal slot. The engine returns the next highest-scoring candidate without modifying locked slots.
- **FR-3.4 (Meal Slot Locking):** Allow users to lock specific slots so full-plan regenerations preserve the user's chosen dishes.
- **FR-3.5 (Portion Customization):** Allow adjusting portion gram weight ($1.0\text{g} - 2000.0\text{g}$) within the planner, with live re-calculation of plan totals.
- **FR-3.6 (Plan Persistence):** Allow saving named meal plans to local storage / SQLite with timestamp and active targets.

### Module 4: Meal Logging & Food Consumption Tracking
- **FR-4.1 (Catalog Dish Search & Selection):** Search 160 catalog dishes with instant autocomplete.
- **FR-4.2 (Meal Category Assignment):** Assign logged food to Breakfast, Lunch, Snack, or Dinner with timestamp.
- **FR-4.3 (Portion Specification):** Choose between Standard Reference Portion (1.0x), Preset Tiers (Small 0.75x, Medium 1.0x, Large 1.5x), or Custom Gram Weight ($1 - 2000\text{g}$).
- **FR-4.4 (Log Modification & Deletion):** Support inline editing of portion weights or meal categories, and one-click deletion with confirmation.
- **FR-4.5 (Daily Review Navigation):** Date selector allowing navigation to historical days and viewing exact logged consumption.

### Module 5: Nutritional Alternatives Integration
- **FR-5.1 (Slot Alternative Trigger):** Provide an "Explore Alternatives" button on each meal plan slot or logged food.
- **FR-5.2 (Phase 3D Engine Interop):** Call the existing `/api/substitutions/recommend` pipeline with the dish's `food_key`, preserving its 14-nutrient delta classification, goal scoring, and culinary compatibility matrix.
- **FR-5.3 (One-Click Replacement):** Enable swapping the recommended alternative directly into the meal plan or food log.

### Module 6: Nutrition Insights & Progress Analytics
- **FR-6.1 (Historical Calorie & Macro Trends):** Aggregate daily consumption over 7-day and 30-day windows.
- **FR-6.2 (Macronutrient Distribution):** Calculate caloric percentage contributions:
  - Protein % = $(\text{Protein } g \times 4 / \text{Total kcal}) \times 100$
  - Carbs % = $(\text{Carbs } g \times 4 / \text{Total kcal}) \times 100$
  - Fat % = $(\text{Fat } g \times 9 / \text{Total kcal}) \times 100$
- **FR-6.3 (Food Variety Metric):** Count distinct dishes and distinct cuisines logged over the selected window.
- **FR-6.4 (Logged vs. Planned Distinction):** Clearly differentiate between actual recorded consumption and scheduled meal plans in analytics. No invented or assumed data for missing entries.

---

## 3. Mathematical & Scientific Calculation Invariants

### 3.1 Portion-Scaled Nutrient Formula
For a food with reference portion weight $W_{\text{ref}}$ (g) and reference nutrient value $N_{\text{ref}}$:
$$N_{\text{consumed}} = N_{\text{ref}} \times \left(\frac{W_{\text{consumed}}}{W_{\text{ref}}}\right)$$

### 3.2 Standard Units & Precision Specifications
| Nutrient Field | Code Identifier | Measurement Unit | Decimal Precision | Formatting Example |
|---|---|---|---|---|
| Energy | `calories_kcal` | Kilocalories ($kcal$) | 1 decimal place | `350.5 kcal` |
| Protein | `protein_g` | Grams ($g$) | 2 decimal places | `24.50 g` |
| Carbohydrates | `carbohydrates_g` | Grams ($g$) | 2 decimal places | `48.20 g` |
| Total Fat | `fat_g` | Grams ($g$) | 2 decimal places | `12.80 g` |
| Dietary Fiber | `fiber_g` | Grams ($g$) | 2 decimal places | `6.40 g` |
| Sodium | `sodium_mg` | Milligrams ($mg$) | 1 decimal place | `580.0 mg` |

### 3.3 Daily Intake Aggregation Formula
For $M$ logged meals on date $D$:
$$\text{Total Daily } N = \sum_{m=1}^{M} N_{m}$$
$$\text{Remaining Allowance } N = \text{Target } N - \text{Total Daily } N$$

---

## 4. Non-Functional Requirements

### 4.1 Performance & Latency
- **Meal Plan Generation:** Full 7-day plan generation (28 meal evaluations across 160 dishes) must execute in $< 50.0\text{ ms}$ on CPU.
- **Nutrient Calculation & Aggregation:** Sub-5ms calculation for daily logs.
- **Database Query Latency:** Sub-10ms query latency for SQLite local database transactions.

### 4.2 Accessibility & Ergonomics (WCAG 2.2 AA)
- Interactive touch targets must meet or exceed $44\text{px} \times 44\text{px}$.
- Visible focus rings (`focus-visible:ring-2`) on all form inputs and interactive buttons.
- Full ARIA semantics: `role="tablist"`, `role="tab"`, `aria-selected`, `aria-valuenow`, `aria-valuemin`, `aria-valuemax` on progress bars.
- Screen-reader text (`sr-only`) accompanying all purely visual progress indicators and status badges.

### 4.3 Security & Data Privacy
- **Local Isolation:** All logged meals, user targets, and saved plans reside strictly in the user's local instance (`backend/data/foodvision_user.db` or browser IndexedDB).
- **Zero Cloud Leakage:** No profile attributes or meal entries transmitted to third-party AI services.
- **Right to Erasure:** Instant one-click wipe of all user data via `POST /api/nutrition/data/reset`.
- **Data Portability:** Instant JSON export of all logged records and plans via `GET /api/nutrition/data/export`.

### 4.4 Mandatory Scientific Disclaimers
All Phase 5 views must render the approved scientific notice:
> *"Nutritional calculations are estimates based on standard culinary reference portion weights and laboratory assay matches. Optical recognition classifies dish types only and cannot weigh food, measure hidden cooking fats, or assess individual seasoning. This application is an informational tool and does not provide medical or dietary prescriptions."*

