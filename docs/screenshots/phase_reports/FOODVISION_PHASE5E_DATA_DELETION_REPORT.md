# FOODVISION AI — PHASE 5E STAGE 6: DATA DELETION, RESET & PRIVACY MANAGEMENT REPORT

**Project:** FoodVision AI  
**Phase:** 5E — Personalization, Meal History & Progress Analytics  
**Stage:** 6 — Data Export, Deletion & Privacy Management  
**Status:** IMPLEMENTED & RECONCILED  
**Date:** 2026-11-05  

---

## 1. EXECUTIVE SUMMARY

FoodVision AI is designed from the ground up as a privacy-first, local-first nutritional intelligence platform. Users have complete sovereignty over their personal records, including the right to delete individual entries, clear meal plan templates, reset profile preferences, or purge all personal data permanently.

Every deletion and reset pathway in FoodVision AI is governed by four strict architectural rules:
1. **Explainable Consequences Before Execution:** The user must be informed of the exact scope, permanence, and relational consequences of an action before confirming.
2. **Planned Meals are NOT Consumed Meals:** Deleting a saved meal plan template never destroys or alters consumed meal logs. Historical nutrition records are sacred and decoupled gracefully.
3. **High-Friction Safeguards for Irreversible Actions:** Full user data purges require exact typed verification (`DELETE MY FOODVISION DATA`) and prompt the user to download a full JSON backup beforehand.
4. **Transactional ACID Guarantees:** Compound deletion actions execute inside atomic SQLite transactions with post-deletion verification assertions before committing, rolling back completely on any unexpected anomaly.

---

## 2. GRANULAR DELETION PATHWAYS

FoodVision AI provides four distinct deletion and reset capabilities, each operating at a specific boundary of the relational data model.

| Pathway | API Endpoint | Target Tables | Primary Consequences | Safeguard / Friction Level |
|---|---|---|---|---|
| **1. Individual Meal Log Deletion** | `DELETE /api/nutrition/logs/{log_id}` | `meal_logs` | Removes a single consumed meal entry. Daily totals and rolling averages update immediately. | Standard single-action confirmation modal. |
| **2. Saved Meal Plan Deletion** | `DELETE /api/nutrition/plans/{plan_id}` | `saved_meal_plans`, `meal_logs` | Removes the plan template. Decouples linked `meal_logs` (`plan_id = NULL, slot_id = NULL`). Preserves consumed logs. | Warning dialog explaining that consumed logs will remain intact. |
| **3. Profile Settings Reset** | `POST /api/nutrition/privacy/reset-profile` | `user_profiles` | Restores default targets and clears preferences/goals. Strictly resets `disclaimer_acknowledged` to `False`. Logs and plans preserved. | Confirmation dialog detailing reset fields vs. preserved history. |
| **4. Full Personal User Data Purge** | `DELETE /api/nutrition/privacy/user-data` | `meal_logs`, `saved_meal_plans`, `user_profiles` | Permanently deletes all meal logs and plans. Retains default profile row but resets it to baseline state with unacknowledged disclaimer. | High-friction modal requiring exact typed phrase `DELETE MY FOODVISION DATA` and offering immediate JSON backup. |

---

## 3. DELETION PATHWAY SPECIFICATIONS & IMPLEMENTATIONS

### 3.1 Pathway 1: Individual Meal Log Deletion

#### Endpoint
`DELETE /api/nutrition/logs/{log_id}?profile_id=default_user`

#### Service & Repository Implementation
```python
# backend/database/repository.py
def delete_meal_log(self, log_id: str, profile_id: str = "default_user") -> bool:
    with self._db.get_connection() as conn:
        cursor = conn.cursor()
        cursor.execute(
            "DELETE FROM meal_logs WHERE log_id = ? AND profile_id = ?;",
            (log_id, profile_id)
        )
        return cursor.rowcount > 0
```

#### Behavior & Invariants
- Validates that `log_id` belongs to the requesting `profile_id`.
- Returns HTTP 200 with `{ "success": True, "deleted_log_id": log_id }` on success.
- Returns HTTP 404 with detail `"Meal log not found"` if the record does not exist or belongs to another profile.
- Daily nutrition summaries, progress rings, and weekly analytics automatically recompute without this entry.
- Does not affect the saved meal plan template from which the meal may have originated.

---

### 3.2 Pathway 2: Saved Meal Plan Deletion & Graceful Decoupling

#### Endpoint
`DELETE /api/nutrition/plans/{plan_id}?profile_id=default_user`

#### The Architectural Challenge: Plan Deletion vs. Consumed Logs
In FoodVision AI, users can associate logged meals with a specific saved plan and slot (`plan_id`, `slot_id`). If the user later deletes the meal plan, what happens to the meals they actually ate and logged under that plan?

**Strict Core Rule:** *A planned meal is not proof of consumption, but a consumed meal log is sacred personal history.*

Deleting a plan template must **never** delete consumed meal records or alter the user's logged nutritional intake. Furthermore, it must not leave orphaned foreign key references that cause query errors or foreign key constraint violations.

#### Repository Decoupling Implementation
```python
# backend/database/repository.py
def delete_saved_meal_plan(self, plan_id: str, profile_id: str = "default_user") -> bool:
    with self._db.get_connection() as conn:
        cursor = conn.cursor()
        
        # 1. Gracefully decouple any consumed meal logs linked to this plan
        cursor.execute(
            """
            UPDATE meal_logs
            SET plan_id = NULL, slot_id = NULL
            WHERE profile_id = ? AND plan_id = ?;
            """,
            (profile_id, plan_id)
        )
        
        # 2. Delete the saved plan template row
        cursor.execute(
            "DELETE FROM saved_meal_plans WHERE plan_id = ? AND profile_id = ?;",
            (plan_id, profile_id)
        )
        return cursor.rowcount > 0
```

#### Verified Invariants
1. **100% History Retention:** Consumed meal logs remain in `meal_logs` with all nutritional assays, consumed weight, and timestamp intact.
2. **Clean Foreign Key Decoupling:** `plan_id` and `slot_id` are set to `NULL`, preventing orphaned references.
3. **Analytics Stability:** Daily summaries, rolling averages, and frequent foods continue to report the consumed foods accurately.

---

### 3.3 Pathway 3: Profile Settings Reset

#### Endpoint
`POST /api/nutrition/privacy/reset-profile?profile_id=default_user`

#### Service & Repository Implementation
```python
# backend/database/repository.py
def reset_profile(self, profile_id: str = "default_user") -> bool:
    with self._db.get_connection() as conn:
        cursor = conn.cursor()
        now = datetime.now(timezone.utc).isoformat()
        
        cursor.execute(
            """
            UPDATE user_profiles
            SET calories_target = 2000.0,
                protein_target_g = 100.0,
                carbs_target_g = 250.0,
                fat_target_g = 65.0,
                fiber_target_g = 28.0,
                sodium_target_mg = 2300.0,
                is_vegetarian = 0,
                is_vegan = 0,
                is_gluten_free = 0,
                is_dairy_free = 0,
                is_nut_free = 0,
                excluded_ingredients_json = '[]',
                preferred_cuisines_json = '[]',
                preferred_meal_categories_json = '[]',
                nutrition_goals_json = '[]',
                meal_frequency = 3,
                disclaimer_acknowledged = 0,
                updated_at = :updated_at
            WHERE profile_id = :profile_id;
            """,
            {"profile_id": profile_id, "updated_at": now}
        )
        return cursor.rowcount > 0
```

#### Canonical Default Restoration Specifications (Authoritative Phase 5B Baseline)
- **Nutrition Targets:**
  - `calories_kcal`: `2000.0`
  - `protein_g`: `100.0` (authoritative Phase 5B baseline)
  - `carbohydrates_g`: `250.0`
  - `fat_g`: `65.0`
  - `fiber_g`: `28.0`
  - `sodium_mg`: `2300.0`
- **Dietary Preferences:** All boolean restrictions (`is_vegetarian`, `is_vegan`, `is_gluten_free`, `is_dairy_free`, `is_nut_free`) set to `false`; `excluded_ingredients` and `preferred_cuisines` set to `[]`; `meal_frequency` set to `3`.
- **Preferred Meal Categories:** Reset to `[]`.
- **Nutrition Goals:** Reset to `[]`.
- **Disclaimer Governance:** `disclaimer_acknowledged` is reset strictly to `0` (`False`).
- **Preserved Records:** Zero rows in `meal_logs` or `saved_meal_plans` are deleted or modified.

#### Response Payload
```json
{
  "success": true,
  "profile_id": "default_user",
  "message": "User profile, targets, and dietary preferences reset to default baseline.",
  "targets_reset": true,
  "dietary_reset": true,
  "categories_reset": true,
  "goals_reset": true,
  "disclaimer_reset": true,
  "meal_logs_preserved": true,
  "saved_plans_preserved": true
}
```

---

### 3.4 Pathway 4: Full Personal User Data Purge

#### Endpoint
`DELETE /api/nutrition/privacy/user-data?profile_id=default_user`

#### High-Friction Security Requirement
To eliminate accidental catastrophic loss, the endpoint requires a JSON request body with the exact confirmation phrase:
```json
{
  "confirmation_phrase": "DELETE MY FOODVISION DATA"
}
```

If the phrase is absent, misspelled, or casing differs (e.g. `delete my data`), the request is rejected with HTTP 422 / 400 Bad Request:
```json
{
  "detail": "Confirmation phrase mismatch. Expected 'DELETE MY FOODVISION DATA', got 'delete my data'."
}
```

#### Transactional Execution with Post-Deletion Assertion & Rollback Protection
```python
# backend/database/repository.py
def delete_all_user_data(self, profile_id: str = "default_user") -> Tuple[int, int, bool]:
    with self._db.get_connection() as conn:
        cursor = conn.cursor()
        
        # 1. Delete all meal logs
        cursor.execute("DELETE FROM meal_logs WHERE profile_id = ?;", (profile_id,))
        logs_deleted = cursor.rowcount
        
        # 2. Delete all saved meal plans
        cursor.execute("DELETE FROM saved_meal_plans WHERE profile_id = ?;", (profile_id,))
        plans_deleted = cursor.rowcount
        
        # 3. Reset default profile row to pristine baseline factory state
        now = datetime.now(timezone.utc).isoformat()
        cursor.execute(
            """
            UPDATE user_profiles
            SET calories_target = 2000.0,
                protein_target_g = 100.0,
                carbs_target_g = 250.0,
                fat_target_g = 65.0,
                fiber_target_g = 28.0,
                sodium_target_mg = 2300.0,
                is_vegetarian = 0,
                is_vegan = 0,
                is_gluten_free = 0,
                is_dairy_free = 0,
                is_nut_free = 0,
                excluded_ingredients_json = '[]',
                preferred_cuisines_json = '[]',
                preferred_meal_categories_json = '[]',
                nutrition_goals_json = '[]',
                meal_frequency = 3,
                disclaimer_acknowledged = 0,
                updated_at = :updated_at
            WHERE profile_id = :profile_id;
            """,
            {"profile_id": profile_id, "updated_at": now}
        )
        profile_reset = cursor.rowcount > 0
        
        # 4. Mandatory Post-Deletion Integrity Assertion Check
        cursor.execute("SELECT COUNT(*) FROM meal_logs WHERE profile_id = ?;", (profile_id,))
        remaining_logs = cursor.fetchone()[0]
        cursor.execute("SELECT COUNT(*) FROM saved_meal_plans WHERE profile_id = ?;", (profile_id,))
        remaining_plans = cursor.fetchone()[0]
        
        if remaining_logs != 0 or remaining_plans != 0:
            raise RuntimeError(
                f"Integrity check failed: {remaining_logs} logs, {remaining_plans} plans remain after purge."
            )
            
        return logs_deleted, plans_deleted, profile_reset
```

#### Response Payload
```json
{
  "success": true,
  "profile_id": "default_user",
  "meal_logs_deleted": 42,
  "saved_plans_deleted": 3,
  "profile_reset": true,
  "personal_records_remaining": 0,
  "message": "All personal nutrition data permanently deleted and profile reset to default baseline."
}
```

---

## 4. FRONTEND UX & SAFETY ENGINEERING

The frontend privacy interface is implemented at `/settings/privacy` and built from four specialized components under `frontend/src/components/nutrition/privacy/`:

### 4.1 DataInventoryCard.tsx
- Provides live transparency into what is stored:
  - Canonical database path (`backend/data/foodvision_user.db`).
  - Total records count: profile configuration, meal log entries, saved meal plans.
  - Profile state summary (targets, dietary restrictions, disclaimer status).
  - One-click "Refresh Inventory" button calling `GET /api/nutrition/privacy/inventory`.

### 4.2 ResetNutritionProfileDialog.tsx
- Accessible modal dialog (`role="dialog"`, `aria-modal="true"`).
- Highlights exactly what will be restored to defaults:
  - Daily calorie & macronutrient targets (`2,000 kcal`, `100g protein`, `250g carbs`, `65g fat`).
  - Dietary restrictions & allergens unchecked.
  - Preferred categories & nutrition goals cleared.
  - Medical disclaimer reset to unacknowledged (`disclaimer_acknowledged = false`).
- Reassures user that meal history logs and saved meal plans are completely untouched.

### 4.3 DeleteAllUserDataDialog.tsx
- Accessible high-friction modal dialog.
- Crimson warning banner indicating irreversible data destruction.
- **Clarified Scope of Erased vs. Retained Records:**
  - *Permanently Deleted:* All logged meals and consumed nutrition history entries, saved meal plans, slot configurations, and dish assignments.
  - *Retained & Reset:* The default profile row is retained but restored to baseline targets (2,000 kcal, 100g P, 250g C, 65g F) with unacknowledged disclaimer.
- **Pre-Deletion Backup Button:** Direct one-click download trigger that immediately fetches and saves the user's complete data snapshot (`foodvision-nutrition-backup-<timestamp>.json`).
- **Strict Typed Confirmation:** Disables the final "Permanently Delete Everything" button until the user inputs the exact phrase:
  `DELETE MY FOODVISION DATA`
- Calls `DELETE /api/nutrition/privacy/user-data`, clears local React query state, and notifies the user with a confirmation toast.

---

## 5. VERIFICATION & TEST VALIDATION

The deletion engine and privacy architecture are validated by automated test suites spanning unit, repository, API, and frontend layers:

1. **Backend Privacy & Deletion Test Suite:**
   - File: `backend/tests/test_nutrition_privacy.py`
   - Test Count: **52 tests**
   - Results: **52 passed, 0 failed (100% pass rate)**
   - Key Verifications:
     - Log deletion isolation (`test_25_delete_single_meal_log_success`, `test_26_delete_meal_log_preserves_other_logs`).
     - Log deletion 404 handling (`test_28_delete_non_existent_meal_log_404`).
     - Saved plan deletion decoupling (`test_31_delete_saved_plan_decouples_logs_plan_id_null`).
     - Profile reset target restoration (`test_36_reset_profile_success_and_defaults`: verifies 2000 kcal, 100g P, 250g C, 65g F, 28g fiber, 2300mg sodium).
     - Disclaimer unacknowledgement on reset (`test_38_reset_profile_resets_disclaimer_to_false`).
     - Full purge phrase rejection (`test_48_delete_all_user_data_rejects_wrong_phrase`).
     - Cross-profile isolation (`test_43_delete_all_user_data_purges_meal_logs`: verifies target profile is purged while other profile logs remain intact).
     - Mid-transaction failure rollback (`test_47_delete_all_user_data_atomic_transaction`: deliberately induces failure after deletion statements have run, verifying that SQLite transaction rolls back and 100% of original logs, plans, and profile targets are restored).
2. **Frontend Privacy Unit & Component Tests:**
   - File: `frontend/test/nutrition_privacy.test.mjs`
   - Test Count: **8 tests** (included as subset of full 66-test frontend nutrition suite)
   - Results: **8 passed, 0 failed (100% pass rate)**

---

## 6. CONCLUSION

The FoodVision AI Phase 5E Stage 6 Data Deletion and Privacy Management subsystem delivers enterprise-grade data sovereignty within a local-first SQLite architecture (`backend/data/foodvision_user.db`). Users enjoy complete control over their personal nutrition footprint, safeguarded by explicit consequences, graceful decoupling, and high-friction confirmation barriers.
