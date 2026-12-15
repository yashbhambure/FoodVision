# FOODVISION AI — PHASE 5E STAGE 6 ARCHITECTURE AUDIT
## Data Ownership, Boundaries & Privacy Management Audit

**Phase:** Phase 5E — Personalization, Meal History & Progress Analytics  
**Stage:** Stage 6 — Data Export, Deletion & Privacy Management  
**Status:** COMPLETED & CERTIFIED  
**Date:** 2026-11-05  
**Scope Invariant:** Stage 6 Authorized. Phase 5F strictly NOT AUTHORIZED.

---

## 1. Executive Audit Summary

Before implementing personal data management, data export, and deletion workflows, a comprehensive audit of FoodVision AI's backend persistence, repository layer, schemas, reference assets, and frontend routing was performed.

This audit establishes strict **Data Ownership Boundaries** to guarantee:
1. Users have complete transparency, exportability, and granular deletion control over their personal nutrition data.
2. Shared application data (machine learning model checkpoints, reference catalogs, licensed food imagery, system migrations) are strictly immutable and protected from destructive operations.
3. All destructive operations execute within ACID SQLite database transactions with automatic rollback on error.
4. Export and deletion operations never leak server secrets, file paths, or shared infrastructure assets.

---

## 2. Answers to Mandatory Architecture Questions

### Q1: Which tables contain user-associated data?
Three tables in the local SQLite database (`data/nutrition_user.db`) contain user-associated records:
1. `user_profiles`: Stores personal target calories/macronutrients, dietary constraints (vegan, vegetarian, gluten-free, etc.), excluded ingredients, preferred cuisines, preferred meal categories, nutrition goals, meal frequency, and medical disclaimer acknowledgement.
2. `meal_logs`: Stores granular consumed meal history records, portion weights, timestamps, user notes, calculated nutrition values (calories, protein, carbohydrates, fat, fiber, sodium), provenance labels, and optional plan/slot associations.
3. `saved_meal_plans`: Stores generated meal plans saved by the user with plan names, horizons, and serialized day/slot assignments.

Browser local storage stores visual preferences (`foodvision_theme`) and optional client-side feedback cache.

### Q2: Which records are linked through `profile_id`?
All records in `user_profiles`, `meal_logs`, and `saved_meal_plans` are partitioned by `profile_id`.
In the current single-user local architecture, `profile_id` defaults to `default_user`.
Both `meal_logs` and `saved_meal_plans` declare foreign keys referencing `user_profiles(profile_id) ON DELETE CASCADE`.

### Q3: Which records are linked through `plan_id` and `slot_id`?
- `saved_meal_plans.plan_id` is the primary key of a saved plan.
- `meal_logs.plan_id` and `meal_logs.slot_id` (added in Phase 5E Stage 5) explicitly link a consumed meal log to a specific planned slot.
- Unplanned (freeform) meal logs have `plan_id = NULL` and `slot_id = NULL`.

### Q4: Which records can be deleted independently?
1. **Individual Meal Log:** Can be deleted via `DELETE /api/nutrition/logs/{log_id}`. This leaves all other meal logs, the parent profile, and saved plans completely intact.
2. **Individual Saved Meal Plan:** Can be deleted via `DELETE /api/nutrition/plans/{plan_id}`. This removes only the plan record. Consumed meal logs linked to this plan are preserved.
3. **Profile Settings:** Can be reset via `POST /api/nutrition/privacy/reset-profile`. This resets targets and dietary flags to default values without deleting any meal logs or saved meal plans.
4. **All Personal Data:** Can be deleted via `DELETE /api/nutrition/privacy/user-data`. This removes all meal logs, saved plans, and resets the profile.

### Q5: Which records are shared application reference data?
- `backend/data/discovery_catalog.json` (The 160 reference catalog dishes).
- `backend/data/discovery_index.json` (Category, cuisine, and row indices).
- `backend/data/discovery_asset_provenance.json` (Attribution, photography licenses).
- Scientific nutrient reference values per 100g portion.

### Q6: Which model checkpoints and catalog files must never be deleted?
The following binary checkpoints and data files are immutable application infrastructure:
- `backend/checkpoints/foodvision_best.pth` (ConvNeXt-Tiny classifier, SHA-256: `F9800F56BB63EDC22A694B38CC05C75C4F595B1ECDAE21D08902E860C6EEDDB4`)
- `backend/checkpoints/ingredient_segmenter_v1.pth` (Ingredient segmenter, SHA-256: `CB440E6E01FA3CAE82AEDA6A514F1030BE2FE884C41571A3B9DD28E85D669DBA`)
- `backend/data/discovery_assets/*.jpg` (Dish photography).
- Application code, router definitions, and schema migrations.

### Q7: Whether SQLite transactions are already used consistently?
Yes. `DatabaseManager.get_connection()` in [`backend/database/connection.py`](file:///d:/FoodVision/backend/database/connection.py) uses Python's `contextlib.contextmanager`. It yields an active connection, executes `conn.commit()` on successful exit, and invokes `conn.rollback()` on any unhandled exception. Multi-statement operations executed within this context manager are completely atomic.

### Q8: Whether existing export utilities are available?
Prior to Stage 6, no user-facing data export endpoints existed. Model metric export scripts (`export_confusion.py`) are for developer diagnostics only and do not touch personal nutrition records.

### Q9: Whether any temporary uploaded files or cached user data exist?
Inference image uploads are buffered in-memory or handled in standard OS temporary directories during classification; no user imagery is stored in `data/nutrition_user.db`. No disk caches of personal records exist outside the SQLite database.

### Q10: Whether the existing application stores additional personal data outside SQLite?
No. All user targets, preferences, logs, and meal plans reside strictly within the SQLite database (`data/nutrition_user.db`).

---

## 3. Data Protection Boundary Classification

```
┌────────────────────────────────────────────────────────────────────────┐
│                     DATA OWNERSHIP BOUNDARIES                          │
├───────────────────────────────────┬────────────────────────────────────┤
│   A. USER-ASSOCIATED DATA         │   B. SHARED APPLICATION DATA       │
│   (Exportable & Deletable)        │   (Strictly Protected & Immutable) │
├───────────────────────────────────┼────────────────────────────────────┤
│ • user_profiles record            │ • Model Checkpoint (*.pth)         │
│ • Daily nutrition targets         │ • Reference Food Catalog (160 items)│
│ • Dietary preferences & flags     │ • Discovery search index           │
│ • Excluded ingredients list       │ • Asset attribution & licenses     │
│ • Preferred cuisines              │ • Catalog dish photographs (assets)│
│ • Preferred meal categories       │ • Application Python & TS code     │
│ • Nutrition goals                 │ • Database DDL schema & migrations │
│ • Disclaimer acknowledgement state│ • Server configuration & env vars  │
│ • meal_logs records (all rows)    │ • Internal API keys / credentials  │
│ • Meal notes & custom portions    │                                    │
│ • Consumed timestamps (UTC/local) │                                    │
│ • Scaled consumed nutrient values │                                    │
│ • Nutrition provenance labels     │                                    │
│ • saved_meal_plans records        │                                    │
│ • Plan-slot consumption links     │                                    │
└───────────────────────────────────┴────────────────────────────────────┘
```

---

## 4. Deletion Strategy & Association Lifecycle

### 4.1 Plan Deletion & Consumed Meal Logs Lifecycle Decision
When a user deletes a saved meal plan (`DELETE /api/nutrition/plans/{plan_id}`), a key architectural decision was evaluated:
- **Option A (Cascade Delete Logs):** REJECTED. Violates the core invariant that planned meals are not consumed meals. A meal logged as consumed is historical intake; deleting the planning template must never destroy actual consumption history.
- **Option B (Retain Dangling `plan_id`):** Suboptimal. Leaves pointers to non-existent plan records.
- **Option C (Decouple Association, Retain Log):** **APPROVED**.
  When a saved plan is deleted, the repository clears the association on any linked meal logs (`UPDATE meal_logs SET plan_id = NULL, slot_id = NULL WHERE plan_id = ?;`) while keeping all consumed nutrients, portion weights, dish names, and timestamps completely intact.
  This preserves 100% of the user's nutritional history while cleanly maintaining relational integrity.

### 4.2 Profile Reset Policy
Resetting a profile (`POST /api/nutrition/privacy/reset-profile`) restores all nutrition targets and dietary preferences to documented application defaults:
- `calories_target`: 2000.0 kcal
- `protein_target_g`: 100.0 g
- `carbs_target_g`: 250.0 g
- `fat_target_g`: 65.0 g
- `fiber_target_g`: 28.0 g
- `sodium_target_mg`: 2300.0 mg
- All dietary restriction flags: `False`
- Excluded ingredients, preferred cuisines, categories, goals: `[]`
- `meal_frequency`: 3
- `disclaimer_acknowledged`: **Strictly `False`** (Must never be silently acknowledged)
- All `meal_logs` and `saved_meal_plans` remain completely untouched.

### 4.3 Full User Data Deletion Policy
Deleting all user data (`DELETE /api/nutrition/privacy/user-data`) executes within a single SQLite transaction:
1. `DELETE FROM meal_logs WHERE profile_id = ?;`
2. `DELETE FROM saved_meal_plans WHERE profile_id = ?;`
3. Reset `user_profiles` record to system defaults with `disclaimer_acknowledged = False`.
4. Verification check: Assert count of `meal_logs == 0` and `saved_meal_plans == 0`.
5. Return exact deletion audit counts: `{ meal_logs_deleted: X, saved_plans_deleted: Y, profile_reset: True }`.

---

## 5. Export Architecture Specifications

### 5.1 JSON Export (`format=json`)
Streams or returns a versioned document:
```json
{
  "export_metadata": {
    "format": "json",
    "schema_version": "1.0.0",
    "application": "FoodVision AI",
    "export_timestamp_utc": "2026-11-05T09:30:00Z",
    "profile_id": "default_user",
    "record_counts": {
      "meal_logs": 24,
      "saved_meal_plans": 2,
      "profile_records": 1
    },
    "included_sections": ["profile", "meal_logs", "saved_meal_plans", "nutrition_analytics"],
    "data_provenance": "FoodVision AI Local SQLite Database"
  },
  "profile": { ... },
  "meal_logs": [ ... ],
  "saved_meal_plans": [ ... ],
  "nutrition_analytics": { ... },
  "data_dictionary": { ... },
  "export_warnings": []
}
```

### 5.2 CSV Export (`format=csv`)
Supports tabular export of meal history records with UTF-8 encoding and RFC 4180 compliance:
- Explicit headers: `log_id,food_id,dish_name,meal_category,consumed_weight_g,reference_portion_g,consumed_at,notes,calories_kcal,protein_g,carbohydrates_g,fat_g,fiber_g,sodium_mg,nutrition_provenance,plan_id,slot_id,created_at`
- Explicit null representation: Unassayed nutrients remain empty `""` (never coerced to `0` or `0.0`).
- Text fields with commas or quotes are properly escaped.

---

## 6. Frontend Route & Navigation Inspection
- Primary route: `/settings/privacy` (implemented via `frontend/src/app/settings/privacy/page.tsx`).
- Integration points:
  - Settings master view: Add link to Privacy & Data Management.
  - Navbar: Maintain clean links.
  - Confirmation modals: High-friction typed phrase confirmation for full deletion (`DELETE MY FOODVISION DATA`).

---

## 7. Audit Certification
This audit confirms that all user-owned data is clearly identified, shared infrastructure is isolated and protected, and transaction boundaries are strictly defined. We may now proceed to Step 2: Implementation.

