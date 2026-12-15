# FOODVISION AI — FINAL DATABASE REFERENCE
## Relational Schema, Storage Engine, and Data Integrity Specification

**Project:** FoodVision AI  
**Release:** Version 2.0 (Phase 5F Final Release)  
**Database Engine:** SQLite 3.50.4  
**Canonical Storage Path:** `backend/data/foodvision_user.db`  
**Security Boundary:** Local single-user (`profile_id = 'default_user'`)  

---

## 1. STORAGE ARCHITECTURE & ENGINE PRAGMAS

FoodVision AI persists all user profiles, dietary preferences, consumed meal records, and saved meal plans in an embedded SQLite relational database located at `backend/data/foodvision_user.db`.

### Runtime Connection Pragmas
Every database connection initialized by `DatabaseManager` (`backend/database/connection.py`) enforces the following operational pragmas:

```sql
PRAGMA foreign_keys = ON;
PRAGMA journal_mode = WAL;
PRAGMA synchronous = NORMAL;
```

### Operational Properties:
1. **Write-Ahead Logging (`WAL`):** WAL mode decouples read operations from write commits. Multiple readers can execute concurrent queries without blocking or being blocked by an active writer, eliminating `sqlite3.OperationalError: database is locked` during normal operations.
2. **Synchronous Mode (`NORMAL`):** Provides durability against application crashes while eliminating redundant fsync flushes on local SSD/NVMe drives.
3. **Foreign Key Enforcement (`ON`):** Referential integrity is enforced at the SQLite C-engine level on every connection.
4. **Row Factory:** Connections configure `sqlite3.Row` for dictionary-style attribute mapping.

---

## 2. RELATIONAL ENTITY RELATIONSHIP DIAGRAM

```mermaid
erDiagram
    user_nutrition_profile ||--o{ meal_logs : "logs meals for"
    user_nutrition_profile ||--o{ saved_meal_plans : "saves plans for"
    saved_meal_plans |o--o{ meal_logs : "optional plan assignment (SET NULL on delete)"

    user_nutrition_profile {
        TEXT profile_id PK
        REAL calories_target
        REAL protein_target_g
        REAL carbs_target_g
        REAL fat_target_g
        REAL fiber_target_g
        REAL sodium_target_mg
        INTEGER is_vegetarian
        INTEGER is_vegan
        INTEGER is_gluten_free
        INTEGER is_dairy_free
        INTEGER is_nut_free
        TEXT preferred_meal_categories
        TEXT nutrition_goals
        INTEGER disclaimer_acknowledged
        TEXT created_at
        TEXT updated_at
    }

    meal_logs {
        INTEGER id PK
        TEXT profile_id FK
        TEXT food_id
        TEXT food_name
        TEXT meal_category
        REAL consumed_weight_g
        REAL calories
        REAL protein_g
        REAL carbs_g
        REAL fat_g
        REAL fiber_g
        REAL sodium_mg
        TEXT consumed_at
        TEXT notes
        TEXT plan_id FK
        TEXT slot_id
        TEXT created_at
    }

    saved_meal_plans {
        TEXT id PK
        TEXT profile_id FK
        TEXT name
        TEXT period
        TEXT plan_data
        TEXT created_at
        TEXT updated_at
    }
```

---

## 3. TABLE DEFINITIONS & DDL SPECIFICATIONS

### 3.1 Table: `user_nutrition_profile`
Stores personal nutritional targets, dietary restrictions, preferred categories, and disclaimer acknowledgement.

```sql
CREATE TABLE IF NOT EXISTS user_nutrition_profile (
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
    preferred_meal_categories TEXT DEFAULT '["breakfast","lunch","dinner","snack"]',
    nutrition_goals TEXT DEFAULT '["maintain_weight"]',
    disclaimer_acknowledged INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);
```

#### Field Specifications:
- `profile_id`: Primary key, canonical value `'default_user'`.
- `calories_target`: Target energy in kcal (allowed range: 500.0 – 5,000.0). Default: `2000.0`.
- `protein_target_g`: Target protein in grams (allowed range: 10.0 – 400.0). Default: `100.0`.
- `carbs_target_g`: Target carbohydrates in grams (allowed range: 10.0 – 600.0). Default: `250.0`.
- `fat_target_g`: Target fat in grams (allowed range: 10.0 – 300.0). Default: `65.0`.
- `fiber_target_g`: Target fiber in grams (allowed range: 0.0 – 100.0). Default: `28.0`.
- `sodium_target_mg`: Target sodium in milligrams (allowed range: 0.0 – 5,000.0). Default: `2300.0`.
- `is_vegetarian` to `is_nut_free`: Boolean integers (`0` or `1`) representing dietary restrictions.
- `preferred_meal_categories`: JSON array of active meal categories.
- `nutrition_goals`: JSON array of user-selected health/fitness goals.
- `disclaimer_acknowledged`: Boolean integer (`0` or `1`). Enforced: resets to `0` upon profile reset or full deletion.

---

### 3.2 Table: `meal_logs`
Stores individual consumed food entries, portion weights, scaled nutrients, and optional plan linkage.

```sql
CREATE TABLE IF NOT EXISTS meal_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    profile_id TEXT NOT NULL,
    food_id TEXT NOT NULL,
    food_name TEXT NOT NULL,
    meal_category TEXT NOT NULL CHECK(meal_category IN ('breakfast', 'lunch', 'snack', 'dinner')),
    consumed_weight_g REAL NOT NULL CHECK(consumed_weight_g > 0),
    calories REAL NOT NULL CHECK(calories >= 0),
    protein_g REAL NOT NULL CHECK(protein_g >= 0),
    carbs_g REAL NOT NULL CHECK(carbs_g >= 0),
    fat_g REAL NOT NULL CHECK(fat_g >= 0),
    fiber_g REAL DEFAULT 0.0 CHECK(fiber_g >= 0),
    sodium_mg REAL DEFAULT 0.0 CHECK(sodium_mg >= 0),
    consumed_at TEXT NOT NULL,
    notes TEXT,
    plan_id TEXT,
    slot_id TEXT,
    created_at TEXT NOT NULL,
    FOREIGN KEY (profile_id) REFERENCES user_nutrition_profile (profile_id) ON DELETE CASCADE,
    FOREIGN KEY (plan_id) REFERENCES saved_meal_plans (id) ON DELETE SET NULL
);
```

#### Field Specifications:
- `id`: Autoincrementing integer primary key.
- `profile_id`: Foreign key referencing `user_nutrition_profile(profile_id)`.
- `food_id`: Catalog identifier (e.g. `'dish_masala_dosa_001'`).
- `food_name`: Display name at time of logging (e.g. `'Masala Dosa'`).
- `meal_category`: SQLite CHECK constraint restricting values to `'breakfast'`, `'lunch'`, `'snack'`, `'dinner'`.
- `consumed_weight_g`: Consumed portion mass in grams (strictly `> 0`).
- `calories`, `protein_g`, `carbs_g`, `fat_g`, `fiber_g`, `sodium_mg`: Deterministically portion-scaled nutrients.
- `consumed_at`: ISO-8601 UTC timestamp of consumption (e.g. `'2026-11-07T08:30:00Z'`).
- `plan_id`: Optional foreign key referencing `saved_meal_plans(id)`.
- `slot_id`: Optional identifier linking log to a specific meal plan slot (e.g. `'day_1_breakfast'`).

---

### 3.3 Table: `saved_meal_plans`
Stores generated and saved multi-day nutritional plans.

```sql
CREATE TABLE IF NOT EXISTS saved_meal_plans (
    id TEXT PRIMARY KEY,
    profile_id TEXT NOT NULL,
    name TEXT NOT NULL,
    period TEXT NOT NULL CHECK(period IN ('single_meal', '1_day', '3_day', '7_day')),
    plan_data TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (profile_id) REFERENCES user_nutrition_profile (profile_id) ON DELETE CASCADE
);
```

#### Field Specifications:
- `id`: Unique text identifier (e.g. `'plan_1730966400'`).
- `profile_id`: Foreign key referencing `user_nutrition_profile(profile_id)`.
- `period`: Plan duration (`single_meal`, `1_day`, `3_day`, `7_day`).
- `plan_data`: Serialized JSON payload containing day/slot structures, dish references, portion weights, and macro projections.

---

## 4. INDEXES & QUERY PERFORMANCE OPTIMIZATION

Three composite indexes optimize analytical slicing and range queries:

```sql
CREATE INDEX IF NOT EXISTS idx_meal_logs_profile_date 
ON meal_logs (profile_id, consumed_at);

CREATE INDEX IF NOT EXISTS idx_meal_logs_plan 
ON meal_logs (plan_id);

CREATE INDEX IF NOT EXISTS idx_saved_meal_plans_profile 
ON saved_meal_plans (profile_id, created_at);
```

### Query Plan Analysis:
- **Daily / Weekly Analytics:** Queries of the form:
  ```sql
  SELECT * FROM meal_logs 
  WHERE profile_id = ? AND consumed_at >= ? AND consumed_at <= ?
  ORDER BY consumed_at ASC;
  ```
  execute via `SEARCH meal_logs USING INDEX idx_meal_logs_profile_date (profile_id=? AND consumed_at>?)`.
- **Benchmark Performance:** Across 10,000 synthetic records, index seeks complete in **7.45 ms P95** for single reads and **8.43 ms P95** for 7-day window aggregations, completely bypassing table scans.

---

## 5. REFERENTIAL INTEGRITY & DECOUPLING SEMANTICS

### 5.1 Plan Deletion Decoupling (`ON DELETE SET NULL`)
A core design requirement is that consumed food records must never be lost if a user decides to delete a saved meal plan.
- The foreign key constraint on `meal_logs.plan_id` specifies:
  `FOREIGN KEY (plan_id) REFERENCES saved_meal_plans (id) ON DELETE SET NULL`
- When a meal plan is deleted (`DELETE FROM saved_meal_plans WHERE id = ?`), SQLite automatically sets `plan_id = NULL` and the application clears `slot_id = NULL` across all associated `meal_logs` rows.
- All historical caloric, macro, and consumption data remains intact.

### 5.2 Atomic Transaction Boundaries
All mutations (logging meals, plan saves, profile resets, and full purges) execute inside atomic transaction blocks:
```python
with connection:
    # Mutations execute inside a BEGIN...COMMIT block
    cursor.execute(...)
# If any exception occurs, SQLite issues ROLLBACK automatically
```
Verified in Stage 5F-E: Injected runtime exceptions inside batch operations produce zero partial commits.

---

## 6. DATA PORTABILITY, RESET & PURGE SEMANTICS

| Operation | Affected Tables | Action Taken | Disclaimer Acknowledgment |
| :--- | :--- | :--- | :---: |
| **Log Deletion** | `meal_logs` | Removes single row by `id` | Preserved |
| **Plan Deletion** | `saved_meal_plans`, `meal_logs` | Deletes plan row; sets `meal_logs.plan_id = NULL` | Preserved |
| **Profile Reset** | `user_nutrition_profile` | Resets targets and flags to defaults; preserves logs | **Resets to 0 (false)** |
| **Full Data Purge** | `meal_logs`, `saved_meal_plans`, `user_nutrition_profile` | Purges all logs and plans; resets profile targets | **Resets to 0 (false)** |

### Deletion Safety Token
Full data erasure (`DELETE /api/nutrition/privacy/user-data`) requires the exact JSON confirmation payload:
```json
{
  "confirmation_phrase": "DELETE MY FOODVISION DATA"
}
```
Any omission or typographic deviation aborts the transaction with `422 Unprocessable Entity` without altering database state.

---

## 7. BACKUP, VACUUM & MAINTENANCE

1. **Online Backup:** Because WAL mode allows concurrent readers, a safe online backup can be captured using SQLite's native backup API or file copy:
   ```bash
   sqlite3 backend/data/foodvision_user.db ".backup 'backend/data/foodvision_user_backup.db'"
   ```
2. **WAL Checkpoint:** To flush WAL frames into the primary database file:
   ```sql
   PRAGMA wal_checkpoint(TRUNCATE);
   ```
3. **Database Vacuuming:** Reclaims unused pages after large data purges:
   ```sql
   VACUUM;
   ```

