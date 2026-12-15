# FOODVISION AI — PHASE 5E STAGE 1 ARCHITECTURE AUDIT
## Personalization, Meal History & Progress Analytics

**Project:** FoodVision AI  
**Phase:** 5E — Personalization, Meal History & Progress Analytics  
**Stage:** Stage 1 — Mandatory Repository & Architecture Audit  
**Status:** Audit Completed & Architectural Plan Established  
**Date:** November 4, 2026  
**Auditor:** Principal Software Architect, Senior Full-Stack Engineer, Lead Data & Security Specialist  
**Execution Mode:** Read-Only Audit (No Source Code or Database Modifications in Stage 1)  
**Execution Boundary:** Stage 1 is finalized. Stages 2–6 are **AWAITING AUTHORIZATION**. Phase 5F is **NOT AUTHORIZED**.

---

## 1. EXECUTIVE SUMMARY & AUDIT SCOPE

This audit assesses the readiness of FoodVision AI's backend services, SQLite persistence layer, REST APIs, and Next.js frontend to support Phase 5E: **Personalization, Meal History & Progress Analytics**.

The existing application provides:
- Food recognition via ConvNeXt-Tiny and ingredient segmentation via MobileNetV3-Large + LR-ASPP.
- Authoritative reference catalog with 160 dishes, 10 cuisines, and 12 categories.
- Phase 5B nutrition calculation foundation and daily meal logging.
- Phase 5C deterministic smart meal planner with slot locking and replacement.
- Phase 5D accessible nutrition dashboard, meal planner interface, and saved plans view.

Phase 5E expands these capabilities into:
1. **Personalized Nutrition Profile Enhancements** (preferred meal categories and user-defined nutrition goals).
2. **Comprehensive Meal History** (search, filtering, pagination, editing, daily groupings).
3. **Daily and Weekly Nutrition Analytics** (scientifically sound missing-data semantics, trend visualization).
4. **Saved Plan and Meal Progress Insights** (strict separation of planned vs. consumed data, transparent adherence).
5. **User Data Management, Export and Deletion** (single-profile privacy controls, JSON export, safe data purge).

---

## 2. EXISTING ARCHITECTURE & DATABASE AUDIT

### 2.1 Backend Architecture
- **Framework:** FastAPI with Python 3.13 / 3.12, Pydantic V2 schemas, SQLite3 with WAL mode.
- **Routing:** Additive APIRouter in `backend/routers/nutrition.py` prefixed at `/api/nutrition`.
- **Services:**
  - `NutritionCalculatorService` (`backend/services/nutrition_calculator_service.py`): Deterministic portion scaling, reference portion conversions, aggregate nutrient summation, null vs. zero preservation, provenance tracking (`verified_reference_match` vs. `estimated_reference_match`).
  - `UserNutritionService` (`backend/services/user_nutrition_service.py`): Profile retrieval/creation, target updates, disclaimer tracking, daily meal logging, meal deletion, daily aggregation.
  - `MealPlannerService` (`backend/services/meal_planner_service.py`): Deterministic recommendation engine, variety penalties, slot locking, candidate replacement, plan persistence.
- **Database Connection Manager:** `backend/database/connection.py`:
  - Enforces `PRAGMA foreign_keys = ON;` on every active connection.
  - Enables `PRAGMA journal_mode = WAL;` and `PRAGMA synchronous = NORMAL;`.
  - Context manager `get_connection()` commits transactions safely and rolls back on unhandled exceptions.

### 2.2 Actual SQLite Database Schema & Findings
Inspected live SQLite database: `backend/data/foodvision_user.db`.

```sql
-- 1. User Profiles
CREATE TABLE user_profiles (
    profile_id TEXT PRIMARY KEY,
    calories_target REAL NOT NULL DEFAULT 2000.0,
    protein_target_g REAL NOT NULL DEFAULT 100.0,
    carbs_target_g REAL NOT NULL DEFAULT 250.0,
    fat_target_g REAL NOT NULL DEFAULT 65.0,
    fiber_target_g REAL DEFAULT 28.0,
    sodium_target_mg REAL DEFAULT 2300.0,
    is_vegetarian INTEGER NOT NULL DEFAULT 0,
    is_vegan INTEGER NOT NULL DEFAULT 0,
    is_gluten_free INTEGER NOT NULL DEFAULT 0,
    is_dairy_free INTEGER NOT NULL DEFAULT 0,
    is_nut_free INTEGER NOT NULL DEFAULT 0,
    excluded_ingredients_json TEXT NOT NULL DEFAULT '[]',
    preferred_cuisines_json TEXT NOT NULL DEFAULT '[]',
    meal_frequency INTEGER NOT NULL DEFAULT 3,
    disclaimer_acknowledged INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

-- 2. Consumed Meal Logs
CREATE TABLE meal_logs (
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

-- 3. Saved Meal Plans
CREATE TABLE saved_meal_plans (
    plan_id TEXT PRIMARY KEY,
    profile_id TEXT NOT NULL,
    plan_name TEXT NOT NULL,
    planning_period TEXT NOT NULL,
    plan_data_json TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (profile_id) REFERENCES user_profiles(profile_id) ON DELETE CASCADE
);

-- Existing Indexes
CREATE INDEX idx_meal_logs_profile_date ON meal_logs(profile_id, consumed_at);
CREATE INDEX idx_meal_logs_food ON meal_logs(food_id);
CREATE INDEX idx_saved_plans_profile ON saved_meal_plans(profile_id);
```

### 2.3 Deployment Limitation Notice
> [!IMPORTANT]
> **Single-Profile Local Architecture Limitation:**  
> The FoodVision AI persistence tier operates on a **single server-managed `default_user` profile** stored in a local SQLite file (`backend/data/foodvision_user.db`).  
> - It is **not** an authenticated multi-tenant cloud database.  
> - No authentication, user login, session tokens, multi-tenancy, or cloud synchronization will be introduced.  
> - All privacy, export, and deletion operations apply strictly to this local profile.

---

## 3. ANSWERS TO MANDATORY AUDIT QUESTIONS

### 1. Which user preferences are already persisted?
- **Persisted:** Daily calories target, protein target, carbohydrates target, fat target, fiber target, sodium target, 5 dietary flags (`is_vegetarian`, `is_vegan`, `is_gluten_free`, `is_dairy_free`, `is_nut_free`), excluded ingredients list (JSON), preferred cuisines list (JSON), meal frequency (3 or 4), disclaimer acknowledgement flag, timestamps.
- **Not yet persisted:** Preferred meal categories list and optional user-defined nutrition goals (e.g., `maintenance`, `muscle_gain`, `weight_management`). These will be added cleanly in Stage 2.

### 2. Which meal-log fields are available?
- `log_id`: Unique identifier (`log_<hex>`).
- `profile_id`: Owning profile (`default_user`).
- `food_id`: Catalog dish identifier.
- `dish_name`: Human-readable dish title.
- `meal_category`: Breakfast, lunch, snack, dinner.
- `consumed_weight_g`: Consumed portion in grams ($1.0\text{g} - 2000.0\text{g}$).
- `reference_portion_g`: Standard reference portion weight.
- `consumed_at`: ISO-8601 consumption timestamp.
- `notes`: Optional user notes (max 250 characters).
- `calories_kcal`, `protein_g`, `carbohydrates_g`, `fat_g`: Non-negative floating point numbers.
- `fiber_g`, `sodium_mg`: Nullable floating point numbers (preserving null for unassayed nutrients).
- `nutrition_provenance`: `verified_reference_match` or `estimated_reference_match`.
- `created_at`, `updated_at`: ISO-8601 timestamps.

### 3. Can historical logs be queried efficiently by date?
- **Index present:** `CREATE INDEX idx_meal_logs_profile_date ON meal_logs(profile_id, consumed_at);`.
- **Query method gap:** The current repository only implements `get_meal_logs_for_date(profile_id, date_prefix)` using `consumed_at LIKE 'YYYY-MM-DD%'`.
- **Required addition:** Needs `get_meal_logs_for_range(profile_id, start_iso, end_iso)` and `get_meal_history(profile_id, start_date, end_date, category, query, limit, offset)` for paginated history and 7-day analytics.

### 4. Are saved plans linked to a user and timestamp?
- Yes. Table `saved_meal_plans` contains `profile_id`, `created_at`, and `updated_at`, with an explicit foreign key to `user_profiles(profile_id)` and an index `idx_saved_plans_profile`.

### 5. Does the existing database support reliable date-range queries?
- Yes. `consumed_at` is stored as an ISO-8601 string (`YYYY-MM-DDTHH:MM:SS...`).
- Because ISO-8601 strings sort lexicographically identical to chronological order, SQLite comparison expressions (`consumed_at >= ? AND consumed_at <= ?`) are fully reliable, index-backed, and deterministic.

### 6. Are timestamps stored consistently in UTC?
- In `backend/services/user_nutrition_service.py`, `created_at` and `updated_at` are generated via `datetime.now(timezone.utc).isoformat()`.
- For `consumed_at`, if client-provided, the string is accepted. To ensure consistency, client timestamps must be validated and normalized to standard ISO-8601 UTC.

### 7. How are local dates and timezone boundaries handled?
- **Current Vulnerability:** `get_daily_logs(date_str)` executes `consumed_at LIKE 'YYYY-MM-DD%'` against the stored UTC timestamp. If a user in UTC+5:30 logs dinner at 21:00 on Nov 4, its UTC time is 15:30 on Nov 4 (matches). However, a breakfast logged at 03:00 AM on Nov 4 in UTC+5:30 has a UTC time of 21:30 PM on Nov 3! A prefix query `2026-11-04%` would attribute that meal to the wrong day.
- **Timezone-Safe Strategy:**
  1. The API will accept an optional `timezone_offset_minutes` parameter (e.g. `+330` for IST, `-300` for EST) or explicit `start_datetime` and `end_datetime` bounds.
  2. The server translates the local day boundaries ($[00:00:00, 23:59:59.999]$ in local time) into UTC bounds:
     $$\text{UTC Start} = \text{Local 00:00:00} - \text{Offset}$$
     $$\text{UTC End} = \text{Local 23:59:59.999} - \text{Offset}$$
  3. The database query evaluates `consumed_at >= ? AND consumed_at <= ?`, completely eliminating midnight drift and daylight saving transitions.

### 8. Can the existing database support JSON export without exposing unrelated records?
- Yes. All personal data resides in `user_profiles`, `meal_logs`, and `saved_meal_plans`, all filtered by `profile_id = 'default_user'`.
- The export service can query strictly these three tables for `profile_id`, pack them into an export envelope (`ExportUserDataResponse`), and omit master catalog records, model weights, and system environment secrets.

### 9. Can all user-owned records be deleted without damaging the catalog?
- Yes. The food catalog is stored separately in `backend/data/food_catalog.json` (read-only reference data). ML models are located in `backend/checkpoints/*.pth`.
- Executing `DELETE FROM meal_logs WHERE profile_id = ?;` and `DELETE FROM saved_meal_plans WHERE profile_id = ?;` along with resetting `user_profiles` to default values completely clears all personal history while leaving the food catalog and ML checkpoints 100% untouched.

### 10. What existing UI components can be reused?
- **Nutrition Components:**
  - `NutrientProgressRing.tsx`: WAI-ARIA 1.2 progressbar with dynamic upper bound, unclamped surplus, and screen-reader announcements.
  - `MacroProgressCard.tsx`: Cards for calories, protein, carbs, fat, surplus badges.
  - `NutritionProvenanceBadge.tsx`: Tooltip badge for USDA-verified vs. estimated reference.
  - `RecommendationScoreBadge.tsx`: Visual scoring badge.
  - `LogMealModal.tsx`: Searchable catalog selector, portion input, category selection.
  - `NutritionProfileModal.tsx`: Profile targets and dietary restrictions editor.
  - `MealCard.tsx` / `MealSlotCard.tsx`: Dish cards with portion weights and actions.
- **Layout & Design System:**
  - `Navbar.tsx`: Header navigation with dark/light theme toggle.
  - Design tokens in `globals.css`: Navy/slate backgrounds, cyan/indigo/violet accents, accessible contrast.

---

## 4. API GAPS & REQUIRED ENDPOINTS

The current REST API in `backend/routers/nutrition.py` has the following gaps for Phase 5E:

```mermaid
flowchart TD
    subgraph Current_APIs ["Existing Endpoints (Phase 5B–5D)"]
        A["GET /api/nutrition/profile"]
        B["PUT /api/nutrition/profile"]
        C["POST /api/nutrition/profile/acknowledge-disclaimer"]
        D["POST /api/nutrition/calculate"]
        E["POST /api/nutrition/logs"]
        F["GET /api/nutrition/logs/daily"]
        G["PUT /api/nutrition/logs/{log_id}"]
        H["DELETE /api/nutrition/logs/{log_id}"]
        I["POST /api/nutrition/plan/generate"]
        J["POST /api/nutrition/plan/replace-item"]
        K["POST /api/nutrition/plans"]
        L["GET /api/nutrition/plans"]
        M["GET /api/nutrition/plans/{plan_id}"]
        N["DELETE /api/nutrition/plans/{plan_id}"]
    end

    subgraph Phase_5E_Gaps ["Phase 5E Endpoints to Implement"]
        O["GET /api/nutrition/logs/history<br/>(Paginated, Filtered, Search)"]
        P["GET /api/nutrition/analytics/daily<br/>(Detailed Daily Nutrient Distribution)"]
        Q["GET /api/nutrition/analytics/weekly<br/>(7-Day Aggregation with Missing Data Semantics)"]
        R["GET /api/nutrition/analytics/insights<br/>(Planned vs Consumed, Frequent Foods)"]
        S["GET /api/nutrition/export<br/>(Structured Personal JSON Export)"]
        T["DELETE /api/nutrition/user-data<br/>(Explicit Confirmed User Data Purge)"]
    end
```

### New Endpoint Specifications

1. **`GET /api/nutrition/logs/history`**
   - Query parameters: `start_date`, `end_date`, `meal_category`, `query` (food title search), `limit` (1–200, default 50), `offset` (default 0), `timezone_offset_minutes`.
   - Response: `MealHistoryResponse` with list of `LoggedMealRecord`, `total_count`, `has_more`.

2. **`GET /api/nutrition/analytics/weekly`**
   - Query parameters: `end_date` (default today), `days` (default 7), `timezone_offset_minutes`.
   - Response: `WeeklyNutritionAnalyticsResponse` containing 7 daily breakdowns, day classification (`logged`, `partial`, `no_data`), days with data count, and average intake calculated strictly over active days.

3. **`GET /api/nutrition/analytics/insights`**
   - Calculates top logged foods, cuisine distribution, and meal-plan adherence (only where explicit logged evidence exists).
   - Response: `NutritionInsightsResponse`.

4. **`GET /api/nutrition/export`**
   - Returns valid, structured JSON download containing `user_profile`, `meal_logs`, `saved_meal_plans`, `export_metadata`, and `schema_version`.

5. **`DELETE /api/nutrition/user-data`**
   - Query parameters: `confirm=true`.
   - Purges all meal logs and saved plans, resets user profile to default values, returns counts of deleted records.

---

## 5. DATA INTEGRITY & SCIENTIFIC SEMANTICS

### 5.1 Critical Missing-Data Semantics
To prevent misleading nutrition analysis:
- **No Inferred Consumption:** An unlogged meal or unlogged day must **never** be treated as 0 kcal consumed or an intentional fast.
- **Day Status Classification:**
  1. `logged`: All expected meals logged.
  2. `partial`: At least one meal logged, but fewer than configured frequency.
  3. `no_data`: Zero meal logs recorded for this calendar day.
- **Weekly Average Formula:**
  $$\text{Average Nutrient} = \frac{\sum_{d \in \text{Logged Days}} \text{Nutrient}_d}{|\text{Logged Days}|}$$
  Where $|\text{Logged Days}|$ is explicitly displayed (e.g., *"Average based on 4 days with logged meals"*). If $|\text{Logged Days}| = 0$, average is represented as `null` / `"No data"`.

### 5.2 Strict Planned vs. Consumed Separation
- **Planned Meals:** Represent theoretical proposals generated by `MealPlannerService` or stored in `saved_meal_plans`.
- **Consumed Meals:** Represent empirical events stored in `meal_logs` with verified portion weight.
- Under no circumstances will a planned meal be automatically converted into a meal log without explicit user confirmation.
- Adherence calculations will only match an explicit link or verified meal category/dish log on that day; missing meals are classified as `unrecorded / unknown`, never `skipped`.

---

## 6. PROPOSED IMPLEMENTATION PLAN (STAGES 2–6)

### Stage 2: Personalized Nutrition Profile
- Add `preferred_meal_categories` (JSON) and optional `nutrition_goals` (JSON) to profile schema and database.
- Update `NutritionProfileModal.tsx` to edit categories, goals, targets, and dietary constraints with clean save/cancel and null/zero validation.
- Enforce explicit disclaimer acknowledgement.

### Stage 3: Comprehensive Meal History
- Implement `get_meal_history` query in `NutritionRepository` with parameterized filters, text search, and pagination (`LIMIT ? OFFSET ?`).
- Add endpoint `GET /api/nutrition/logs/history`.
- Create `/meal-history` frontend route with date range picker, category filter, text search, daily grouping, portion display, provenance badges, and edit/delete actions.

### Stage 4: Daily and Weekly Nutrition Analytics
- Implement `GET /api/nutrition/analytics/weekly` in backend with scientifically sound missing-data semantics.
- Create `/nutrition/insights` frontend route with:
  - Daily calorie & macro intake trends.
  - Weekly target comparison bars.
  - Meal distribution charts.
  - Explicit badges indicating number of active logged days.

### Stage 5: Saved Plan and Meal Progress Insights
- Implement `GET /api/nutrition/analytics/insights` calculating frequent foods and cuisine distribution from empirical logs.
- Add transparent comparison view in `/meal-plans` or `/nutrition/insights` clearly contrasting planned calories vs. actual consumed calories.

### Stage 6: Data Export, Deletion and Privacy Controls
- Implement `GET /api/nutrition/export` returning structured personal JSON.
- Implement `DELETE /api/nutrition/user-data` purging logs/plans and resetting profile with `confirm=true` requirement.
- Add Data Management & Privacy card in profile/settings with Export JSON download and two-step Delete confirmation dialog.

---

## 7. EXACT FILES EXPECTED TO CHANGE

### Backend Files
- `backend/database/connection.py`: Migration/schema update to add `preferred_meal_categories_json` and `nutrition_goals_json` to `user_profiles` if not present.
- `backend/database/repository.py`: Add `get_meal_history`, `get_meal_logs_in_range`, and enhanced `reset_profile_data`.
- `backend/schemas/nutrition_intelligence.py`: Add `MealHistoryResponse`, `WeeklyNutritionAnalyticsResponse`, `NutritionInsightsResponse`, `UserDataExportResponse`, `UserDataDeleteResponse`.
- `backend/services/user_nutrition_service.py`: Add history pagination, weekly analytics calculation with missing-data semantics, export generator, and safe deletion.
- `backend/routers/nutrition.py`: Expose `/logs/history`, `/analytics/weekly`, `/analytics/insights`, `/export`, `/user-data`.
- `backend/tests/test_nutrition_history_analytics.py`: New comprehensive test suite covering history filtering, pagination, weekly analytics missing-data semantics, export, and deletion.

### Frontend Files
- `frontend/src/types/nutrition.ts`: Update TypeScript interfaces for history, weekly analytics, insights, export, and delete responses.
- `frontend/src/services/nutritionApi.ts`: Add API methods for history, analytics, export, and deletion.
- `frontend/src/app/meal-history/page.tsx`: New route for comprehensive meal history.
- `frontend/src/components/nutrition/history/MealHistoryView.tsx`: Meal history view component with filters, search, daily grouping, and pagination.
- `frontend/src/app/nutrition/insights/page.tsx`: New route for nutrition analytics and progress trends.
- `frontend/src/components/nutrition/analytics/NutritionAnalyticsView.tsx`: Weekly analytics, trend charts, missing-data status cards.
- `frontend/src/components/nutrition/profile/NutritionProfileModal.tsx`: Add preferred meal categories, goals, and Data Management & Privacy controls.
- `frontend/src/components/layout/Navbar.tsx`: Update navigation links to include `/meal-history`.
- `frontend/test/meal_history_analytics.test.mjs`: Frontend tests for history filtering, missing-data semantics, and data export.

---

## 8. FORMAL AUDIT CONCLUSION & EXECUTION STOP

The architectural audit confirms that the existing backend repository pattern, SQLite database with WAL mode, and Next.js frontend are well-structured and ready for Phase 5E implementation.

> [!IMPORTANT]
> **Stage 1 Complete — Antigravity is Halted:**  
> In strict compliance with the Phase 5E directive, **no source code, database tables, or tests have been modified during Stage 1**.  
> Stage 1 is complete. **Antigravity is stopped and awaiting explicit user authorization for Stage 2 (Personalized Nutrition Profile).**

