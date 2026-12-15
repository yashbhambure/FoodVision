# FoodVision AI — Phase 5D UI Component Catalog
**Personalized Nutrition Intelligence, Smart Meal Planner & Interactive Visualizer**

**Project:** FoodVision AI  
**Phase:** 5D — Frontend Meal Planning & Nutrition Experience  
**Date:** 2026-11-04  
**Framework:** Next.js 15 App Router, React 19, TypeScript, Tailwind CSS v4  

---

## 1. Catalog Overview

Phase 5D introduces 15 specialized, modular, accessible UI components organized into five distinct domain subdirectories within `frontend/src/components/nutrition/`:

1. `common/`: Cross-cutting badges, advisory banners, and circular progress indicators.
2. `dashboard/`: Daily energy monitoring, macro and micronutrient tracking, slot distribution, and meal log capture.
3. `planner/`: Deterministic planning configuration, plan-level summaries, and daily timeline layouts.
4. `meal-cards/`: Interactive meal slot cards with provenance indicators, bounded score pills, and action controls.
5. `profile/`: Dedicated modal for editing daily nutrient targets, authentic dietary flags, and ingredient exclusions.
6. `saved-plans/`: Saved meal plan cards, retrieval viewers, and deletion dialogs.

---

## 2. Component Specifications

### 2.1 Common Domain Components

#### `NutritionProvenanceBadge`
* **File Path:** [`frontend/src/components/nutrition/common/NutritionProvenanceBadge.tsx`](file:///d:/FoodVision/frontend/src/components/nutrition/common/NutritionProvenanceBadge.tsx)
* **Responsibility:** Clearly visualizes whether a food item's nutritional data is derived from an authoritative USDA laboratory assay or estimated from culinary references.
* **Props Interface:**
  ```typescript
  interface NutritionProvenanceBadgeProps {
    provenance: 'verified_reference_match' | 'estimated_reference_match' | string;
    className?: string;
    compact?: boolean;
  }
  ```
* **Visual States:**
  * `verified_reference_match`: Emerald badge (`border-emerald-500/30 bg-emerald-500/10 text-emerald-400`), checkmark icon (`CheckCircle2`). Tooltip: "Verified Reference Match: Portioned from authoritative reference food assay."
  * `estimated_reference_match`: Cyan badge (`border-cyan-500/30 bg-cyan-500/10 text-cyan-400`), info icon (`Info`). Tooltip: "Estimated Reference Match: Standard culinary portion estimate; optical classification does not weigh food."
* **Accessibility:** Native HTML `title` tooltip and text alternatives.

---

#### `RecommendationScoreBadge`
* **File Path:** [`frontend/src/components/nutrition/common/RecommendationScoreBadge.tsx`](file:///d:/FoodVision/frontend/src/components/nutrition/common/RecommendationScoreBadge.tsx)
* **Responsibility:** Renders the deterministic multi-objective recommendation score strictly bounded in $[0.0, 70.0]$ with an interactive expandable breakdown drawer.
* **Props Interface:**
  ```typescript
  interface RecommendationScoreBadgeProps {
    score: number; // strictly bounded [0.0, 70.0]
    caloricScore?: number; // [0.0, 50.0]
    cuisineBonus?: number; // 0.0 or 15.0
    provenanceBonus?: number; // 0.0 or 5.0
    varietyPenalty?: number; // 0.0, 10.0, 20.0, or 40.0
    reasons?: string[];
    className?: string;
    showBreakdown?: boolean;
  }
  ```
* **Interaction:** Clicking toggles an explainable breakdown showing Caloric Fitness ($/50$), Cuisine Affinity ($+15$), Reference Provenance ($+5$), Repetition Penalty ($-10/-20/-40$), and itemized selection reasons.
* **Color Hierarchy:**
  * Score $\ge 50.0$: Emerald (`text-emerald-400`)
  * Score $35.0 - 49.9$: Cyan (`text-cyan-400`)
  * Score $< 35.0$: Amber (`text-amber-400`)

---

#### `DisclaimerBanner`
* **File Path:** [`frontend/src/components/nutrition/common/DisclaimerBanner.tsx`](file:///d:/FoodVision/frontend/src/components/nutrition/common/DisclaimerBanner.tsx)
* **Responsibility:** Displays mandatory scientific and medical advisory notice emphasizing that optical classification cannot weigh food or measure dissolved sodium, with an explicit acknowledgement flow.
* **Props Interface:**
  ```typescript
  interface DisclaimerBannerProps {
    isAcknowledged: boolean;
    onAcknowledged?: () => void;
    className?: string;
    collapsible?: boolean;
  }
  ```
* **Behaviors:** If unacknowledged, renders in amber alert mode with an "Acknowledge Advisory" button invoking `POST /api/nutrition/profile/acknowledge-disclaimer`. Once acknowledged, displays an emerald shield verification badge.

---

#### `NutrientProgressRing`
* **File Path:** [`frontend/src/components/nutrition/common/NutrientProgressRing.tsx`](file:///d:/FoodVision/frontend/src/components/nutrition/common/NutrientProgressRing.tsx)
* **Responsibility:** SVG-based circular progress ring representing target completion percentages.
* **Props Interface:**
  ```typescript
  interface NutrientProgressRingProps {
    percentage: number | null;
    size?: number;
    strokeWidth?: number;
    color?: string;
    label?: string;
    sublabel?: string;
    isExceeded?: boolean;
    className?: string;
  }
  ```
* **Math & Edge Cases:** If target is 0 or undefined, displays `N/A`. Does NOT clamp actual intake to 100% (displays true percentages like `125%`). If `isExceeded` is true, the ring renders in amber warning tint.
* **Accessibility:** Accessible `role="progressbar"`, `aria-valuenow`, `aria-valuemin={0}`, `aria-valuemax={100}`.

---

### 2.2 Dashboard Domain Components

#### `DailyNutritionOverview`
* **File Path:** [`frontend/src/components/nutrition/dashboard/DailyNutritionOverview.tsx`](file:///d:/FoodVision/frontend/src/components/nutrition/dashboard/DailyNutritionOverview.tsx)
* **Responsibility:** Top-level daily energy intake card comparing consumed calories against daily target, remaining allowance, and surplus.
* **Key Visuals:** Three numerical metric blocks (Consumed, Target, Remaining/Surplus) paired with `NutrientProgressRing`.

---

#### `MacroProgressCard`
* **File Path:** [`frontend/src/components/nutrition/dashboard/MacroProgressCard.tsx`](file:///d:/FoodVision/frontend/src/components/nutrition/dashboard/MacroProgressCard.tsx)
* **Responsibility:** Individual card for Protein, Carbohydrates, or Fat displaying consumed grams, target grams, progress bar, and remaining/surplus allowance.
* **Color Themes:** Emerald (Protein), Cyan (Carbohydrates), Purple (Lipids/Fat).

---

#### `NutrientBreakdown`
* **File Path:** [`frontend/src/components/nutrition/dashboard/NutrientBreakdown.tsx`](file:///d:/FoodVision/frontend/src/components/nutrition/dashboard/NutrientBreakdown.tsx)
* **Responsibility:** Dedicated tracking for Dietary Fiber (g) and Sodium (mg), preserving the scientific invariant that genuine $0.0\text{g}$ is distinct from unassayed/null data.
* **Diagnostic Notice:** If `incompleteNutrients` contains fiber or sodium, renders an informational badge notifying the user that unassayed foods were excluded from totals rather than assumed zero.

---

#### `MealDistributionCard`
* **File Path:** [`frontend/src/components/nutrition/dashboard/MealDistributionCard.tsx`](file:///d:/FoodVision/frontend/src/components/nutrition/dashboard/MealDistributionCard.tsx)
* **Responsibility:** Visualizes caloric and macronutrient distribution across Breakfast, Lunch, Snack, and Dinner.

---

#### `LoggedMealsList`
* **File Path:** [`frontend/src/components/nutrition/dashboard/LoggedMealsList.tsx`](file:///d:/FoodVision/frontend/src/components/nutrition/dashboard/LoggedMealsList.tsx)
* **Responsibility:** Daily log table with date stepper navigation (`< Previous`, `Today`, `Next >`), meal item cards, provenance badges, and deletion controls.

---

#### `LogMealModal`
* **File Path:** [`frontend/src/components/nutrition/dashboard/LogMealModal.tsx`](file:///d:/FoodVision/frontend/src/components/nutrition/dashboard/LogMealModal.tsx)
* **Responsibility:** Accessible dialog allowing the user to select a catalog dish, meal category, and portion weight ($1.0\text{g}$–$2000.0\text{g}$).
* **Dynamic Recalculation:** Submits debounced live requests to `/api/nutrition/calculate` so users preview calculated calories and macros before confirming.

---

### 2.3 Profile & Settings Domain

#### `NutritionProfileModal`
* **File Path:** [`frontend/src/components/nutrition/profile/NutritionProfileModal.tsx`](file:///d:/FoodVision/frontend/src/components/nutrition/profile/NutritionProfileModal.tsx)
* **Responsibility:** Comprehensive settings dialog to configure daily intake targets (Calories, Protein, Carbs, Fat, Fiber, Sodium), toggle the five authentic dietary flags, choose meal frequency (3 vs 4 meals), select preferred cuisines, and manage ingredient exclusions.

---

### 2.4 Planner Domain Components

#### `MealSlotCard`
* **File Path:** [`frontend/src/components/nutrition/meal-cards/MealSlotCard.tsx`](file:///d:/FoodVision/frontend/src/components/nutrition/meal-cards/MealSlotCard.tsx)
* **Responsibility:** The central meal slot card for generated plans. Displays dish image (with fallback), dish name, cuisine, category, serving weight vs reference weight, portion calories and macros, bounded $[0.0, 70.0]$ score pill, provenance badge, and action controls.
* **Slot Locking:** Toggles lock state (`Lock` / `Unlock`). When locked, the card displays an emerald ring and disables accidental meal replacement.
* **Portion Stepper:** Opens `PortionAdjustmentModal`.
* **Meal Replacement:** Opens `MealReplacementModal`.
* **Candidate Exhaustion:** If `slot.dish === null`, renders structured exhaustion diagnostics instead of crashing.

---

#### `PortionAdjustmentModal`
* **File Path:** [`frontend/src/components/nutrition/planner/PortionAdjustmentModal.tsx`](file:///d:/FoodVision/frontend/src/components/nutrition/planner/PortionAdjustmentModal.tsx)
* **Responsibility:** Allows modifying serving size between $1\text{g}$ and $2000\text{g}$ via slider and number input. Calls `/api/nutrition/calculate` to recalculate exact portion-scaled nutrients and displays live deltas ($\Delta\text{ kcal}$).

---

#### `MealReplacementModal`
* **File Path:** [`frontend/src/components/nutrition/planner/MealReplacementModal.tsx`](file:///d:/FoodVision/frontend/src/components/nutrition/planner/MealReplacementModal.tsx)
* **Responsibility:** Submits `ReplaceSlotItemRequest` to `POST /api/nutrition/plan/replace-item` with existing slot context for variety preservation. Updates only the affected slot without perturbing other slots.

---

#### `PlannerConfigPanel`
* **File Path:** [`frontend/src/components/nutrition/planner/PlannerConfigPanel.tsx`](file:///d:/FoodVision/frontend/src/components/nutrition/planner/PlannerConfigPanel.tsx)
* **Responsibility:** Planning horizon selection (`single_meal`, `1_day`, `3_day`, `7_day`), meal category picker (if single meal), custom calorie overrides, and dietary restriction toggles.

---

#### `MealPlanOverview`
* **File Path:** [`frontend/src/components/nutrition/planner/MealPlanOverview.tsx`](file:///d:/FoodVision/frontend/src/components/nutrition/planner/MealPlanOverview.tsx)
* **Responsibility:** Top banner for generated meal plans displaying daily calorie average, unique dishes count, unique cuisines count, and repetition penalties. Contains "Save Meal Plan" and "Regenerate Plan" actions.

---

#### `DailyPlanLayout`
* **File Path:** [`frontend/src/components/nutrition/planner/DailyPlanLayout.tsx`](file:///d:/FoodVision/frontend/src/components/nutrition/planner/DailyPlanLayout.tsx)
* **Responsibility:** Responsive multi-day timeline / tabbed interface organizing meal slots by day with day-level target comparison bars.

---

#### `SavePlanModal`
* **File Path:** [`frontend/src/components/nutrition/planner/SavePlanModal.tsx`](file:///d:/FoodVision/frontend/src/components/nutrition/planner/SavePlanModal.tsx)
* **Responsibility:** Modal to assign a custom name (1–100 characters) and persist a plan via `POST /api/nutrition/plans`.

---

### 2.5 Saved Plans Domain

#### `SavedPlansView`
* **File Path:** [`frontend/src/components/nutrition/saved-plans/SavedPlansView.tsx`](file:///d:/FoodVision/frontend/src/components/nutrition/saved-plans/SavedPlansView.tsx)
* **Responsibility:** Lists saved meal plan cards with creation timestamps, daily calorie averages, and total slots. Supports opening full plan details in a modal viewer and deleting plans with safe confirmation.

