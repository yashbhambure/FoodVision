# FOODVISION AI — PHASE 5E STAGE 5
# SAVED MEAL PLAN & MEAL PROGRESS ASSOCIATION ARCHITECTURE AUDIT

**Audit Date:** November 4, 2026  
**Phase:** Phase 5E — Personalization, Meal History & Progress Analytics  
**Stage:** Stage 5 — Saved Plan & Meal Progress Insights  
**Auditor:** FoodVision AI Engineering & Intelligence Team  
**Status:** Architecture Audit Approved  

---

## 1. Executive Summary & Purpose

This audit evaluates the relationship between **Planned Meal Data** (generated and saved meal plans) and **Consumed Meal Data** (persisted meal logs) in FoodVision AI.

The overarching design principle governing Stage 5 is:
$$\text{Planned Meal} \neq \text{Proof of Consumption}$$

Consumption can only be confirmed through an **explicit, persisted meal log** created by the user. This document investigates the existing data models, establishes whether a stable link between planned slots and meal logs exists, defines the database migration policy, and outlines the non-inferential progress calculation rules.

---

## 2. Existing Data Model Audit

### 2.1 Saved Meal Plans Schema (`saved_meal_plans`)
The table `saved_meal_plans` was established in Phase 5B/5C:

```sql
CREATE TABLE IF NOT EXISTS saved_meal_plans (
    plan_id TEXT PRIMARY KEY,
    profile_id TEXT NOT NULL,
    plan_name TEXT NOT NULL,
    planning_period TEXT NOT NULL,
    plan_data_json TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (profile_id) REFERENCES user_profiles(profile_id) ON DELETE CASCADE
);
```

#### Plan Representation & Structure
- Plans are serialized as JSON documents (`plan_data_json`) conforming strictly to the Pydantic `MealPlanResponse` schema.
- **Stable Identifiers:**
  - `plan_id`: Unique string identifier (e.g., `plan_20261104_120000_abc123`).
  - `slot_id`: Hierarchical deterministic identifier for every slot (e.g., `day1_breakfast`, `day1_lunch`, `day2_dinner`, etc.).
  - `food_id`: Unique canonical identifier referencing the 160-dish reference catalog (e.g., `masala_dosa`, `palak_paneer`).
- **Planned Nutrition Values:**
  - Every slot containing an assigned dish provides portion-scaled nutrients: `calories_kcal`, `protein_g`, `carbohydrates_g`, `fat_g`, `fiber_g`, `sodium_mg`.
  - Every day provides `total_nutrients`.
  - The entire plan provides `plan_nutrition_summary` and `daily_averages`.

### 2.2 Consumed Meal Logs Schema (`meal_logs`)
The table `meal_logs` was established in Phase 5B:

```sql
CREATE TABLE IF NOT EXISTS meal_logs (
    log_id TEXT PRIMARY KEY,
    profile_id TEXT NOT NULL,
    food_id TEXT NOT NULL,
    dish_name TEXT NOT NULL,
    meal_category TEXT NOT NULL,
    consumed_weight_g REAL NOT NULL,
    reference_portion_g REAL NOT NULL,
    consumed_at TEXT NOT NULL,
    notes TEXT,
    calories_kcal REAL NOT NULL,
    protein_g REAL NOT NULL,
    carbohydrates_g REAL NOT NULL,
    fat_g REAL NOT NULL,
    fiber_g REAL,
    sodium_mg REAL,
    nutrition_provenance TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (profile_id) REFERENCES user_profiles(profile_id) ON DELETE CASCADE
);
```

#### Meal Log Characteristics
- Represents actual, historical food consumption recorded by the user.
- Contains actual consumed weight in grams and portion-scaled calculated nutrients.
- Contains exact timestamp of consumption (`consumed_at`).
- **Limitation Discovered:** Prior to Stage 5, `meal_logs` had no foreign reference or association column linking a log entry back to a specific `plan_id` or `slot_id`.

---

## 3. Mandatory Plan-to-Log Association Answers

| Audit Question | Finding & Architectural Conclusion |
|:---|:---|
| **1. How saved meal plans are represented?** | Stored in SQLite `saved_meal_plans` as JSON-serialized `MealPlanResponse` payloads containing days, slots, and summary nutrition. |
| **2. Whether plans contain stable plan IDs and slot IDs?** | **YES.** `plan_id` is the primary key. Each slot contains a unique, deterministic `slot_id` (e.g., `day1_breakfast`). |
| **3. Whether generated meal plans contain planned nutrition values?** | **YES.** Each slot dish item contains portion-scaled `DailyNutrientValues` for calories, protein, carbohydrates, fat, fiber, and sodium. |
| **4. Whether meal logs can be explicitly associated with a saved plan slot?** | Prior to Stage 5, **NO explicit relationship existed** in `meal_logs`. |
| **5. Whether meal logs contain stable food identifiers?** | **YES.** All meal logs store canonical `food_id` strings matching the reference catalog. |
| **6. Whether cuisine metadata is available for logged foods?** | **YES.** `food_id` can be resolved through `DiscoveryCatalogService` to obtain authentic cuisine (or `"unclassified"` if unknown). |
| **7. Whether existing APIs already expose the necessary information?** | Partial. Plan viewing and logging endpoints exist, but dedicated analytics endpoints for plan progress, food frequency, and cuisine distribution are required. |
| **8. Whether additional database migration is genuinely necessary?** | **YES.** A minimal, backward-compatible addition of two nullable columns (`plan_id TEXT`, `slot_id TEXT`) to `meal_logs` is required to allow explicit, user-initiated linking. |

---

## 4. Why Heuristic & Fuzzy Matching is Prohibited

A temptation in meal planning applications is to guess plan adherence retroactively by matching:
1. Dish names (e.g., matching a logged "Masala Dosa" with a planned "Masala Dosa").
2. Calorie similarities (e.g., matching a 400 kcal meal to a 420 kcal planned slot).
3. Meal categories or times of day.

**FoodVision AI strictly prohibits heuristic matching for the following critical reasons:**
1. **Falsification of Adherence:** If a user planned to eat a Masala Dosa on Wednesday, but actually logged a Masala Dosa on Monday as a spontaneous snack, a heuristic matcher would incorrectly mark Wednesday's planned meal as completed.
2. **Double Counting & Ambiguity:** In a 7-day plan with 3 identical breakfasts, a single logged meal could ambiguously match multiple slots, creating arbitrary progress percentages.
3. **Loss of Scientific Explainability:** Progress percentages would become non-deterministic guesses rather than verifiable facts.
4. **Violation of User Intent:** Only an explicit user action ("Log this planned meal slot as consumed") establishes true consumption of a planned slot.

---

## 5. Minimal Backward-Compatible Migration Specification

To support explicit plan progress without modifying historical data or breaking existing APIs:

### 5.1 DDL Migration
Add two optional, nullable columns to `meal_logs`:

```sql
ALTER TABLE meal_logs ADD COLUMN plan_id TEXT DEFAULT NULL;
ALTER TABLE meal_logs ADD COLUMN slot_id TEXT DEFAULT NULL;
CREATE INDEX IF NOT EXISTS idx_meal_logs_plan_slot ON meal_logs(plan_id, slot_id);
```

### 5.2 Idempotent Execution Policy
The migration is implemented in `DatabaseManager.initialize_schema` using SQLite `PRAGMA table_info(meal_logs);`. If the columns already exist, no statements are executed.

### 5.3 Historical Data Preservation
- All existing meal logs retain `plan_id = NULL` and `slot_id = NULL`.
- Zero historical meal logs are modified or deleted.
- Zero retroactive associations are fabricated.
- For historical saved plans where no explicit associations exist, plan completion status is accurately classified as `not_started` (or `unavailable` if no eligible slots exist).

---

## 6. Completion Status & Progress Calculation Rules

### 6.1 Status State Machine
For a saved meal plan with total slots $S$ and eligible slots $S_{eligible}$ (slots with assigned dishes):

```mermaid
stateDiagram-v2
    [*] --> CheckEligibility
    CheckEligibility --> Unavailable: Eligible Slots = 0
    CheckEligibility --> CheckLinked: Eligible Slots > 0
    CheckLinked --> NotStarted: Linked Logs = 0
    CheckLinked --> InProgress: 0 < Linked Logs < Eligible Slots
    CheckLinked --> Completed: Linked Logs = Eligible Slots
```

$$\text{completion\_status} = \begin{cases}
\text{"unavailable"} & \text{if } S_{eligible} = 0 \\
\text{"not\_started"} & \text{if } S_{linked} = 0 \\
\text{"completed"} & \text{if } S_{linked} = S_{eligible} \\
\text{"in\_progress"} & \text{if } 0 < S_{linked} < S_{eligible}
\end{cases}$$

### 6.2 Progress Percentage
$$\text{completion\_percentage} = \begin{cases}
\left(\frac{S_{linked}}{S_{eligible}}\right) \times 100 & \text{if } S_{eligible} > 0 \\
\text{null} & \text{otherwise}
\end{cases}$$

### 6.3 Planned vs. Logged Nutrition Comparison Rules
- Comparisons are calculated **slot by slot**:
  - If a slot is explicitly linked to a meal log, both planned and logged nutrients are presented, and the signed difference is calculated:
    $$\text{difference}(N) = \text{logged}(N) - \text{planned}(N)$$
  - If a slot is unlinked, logged nutrients are `null` (never coerced to `0.0`), difference is `null`, and comparison is labeled unavailable.
- Plan-level comparison:
  - If $S_{linked} = 0$, logged plan totals are `null` and plan-level comparison is marked unavailable.
  - If $S_{linked} > 0$, logged totals represent the sum of nutrients from all linked logs.

---
*End of Architecture Audit.*

