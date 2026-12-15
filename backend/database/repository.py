"""
backend/database/repository.py
==============================
Parameterized SQLite repository layer for profiles and meal consumption logs.
Enforces parameterized queries, strict transaction safety, and clean data conversion.
"""

from datetime import datetime, timezone
import json
import logging
from typing import Any, Dict, List, Optional, Tuple

from backend.database.connection import DatabaseManager, get_db_manager

logger = logging.getLogger("foodvision.database.repository")


class NutritionRepository:
    """Repository handling database operations for user nutrition and meal logs."""

    def __init__(self, db: Optional[DatabaseManager] = None):
        self._db = db or get_db_manager()

    # -----------------------------------------------------------------------
    # User Profile Operations
    # -----------------------------------------------------------------------

    def get_profile(self, profile_id: str) -> Optional[Dict[str, Any]]:
        """Retrieves raw user profile record by identifier."""
        query = "SELECT * FROM user_profiles WHERE profile_id = ?;"
        with self._db.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute(query, (profile_id,))
            row = cursor.fetchone()
            if not row:
                return None
            return dict(row)

    def create_profile(self, profile_data: Dict[str, Any]) -> Dict[str, Any]:
        """Inserts a new user profile record."""
        data = dict(profile_data)
        data.setdefault("preferred_meal_categories_json", "[]")
        data.setdefault("nutrition_goals_json", "[]")
        query = """
        INSERT INTO user_profiles (
            profile_id, calories_target, protein_target_g, carbs_target_g, fat_target_g,
            fiber_target_g, sodium_target_mg, is_vegetarian, is_vegan, is_gluten_free,
            is_dairy_free, is_nut_free, excluded_ingredients_json, preferred_cuisines_json,
            preferred_meal_categories_json, nutrition_goals_json,
            meal_frequency, disclaimer_acknowledged, created_at, updated_at
        ) VALUES (
            :profile_id, :calories_target, :protein_target_g, :carbs_target_g, :fat_target_g,
            :fiber_target_g, :sodium_target_mg, :is_vegetarian, :is_vegan, :is_gluten_free,
            :is_dairy_free, :is_nut_free, :excluded_ingredients_json, :preferred_cuisines_json,
            :preferred_meal_categories_json, :nutrition_goals_json,
            :meal_frequency, :disclaimer_acknowledged, :created_at, :updated_at
        );
        """
        with self._db.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute(query, data)
        return data

    def update_profile(self, profile_id: str, updates: Dict[str, Any]) -> Optional[Dict[str, Any]]:
        """Updates specific fields of an existing user profile."""
        if not updates:
            return self.get_profile(profile_id)

        set_clauses = []
        params = {"profile_id": profile_id}
        for k, v in updates.items():
            set_clauses.append(f"{k} = :{k}")
            params[k] = v

        query = f"UPDATE user_profiles SET {', '.join(set_clauses)} WHERE profile_id = :profile_id;"
        with self._db.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute(query, params)
            if cursor.rowcount == 0:
                return None
        return self.get_profile(profile_id)

    def reset_profile(self, profile_id: str) -> Optional[Dict[str, Any]]:
        """
        Resets user profile fields to application defaults.
        Guarantees disclaimer_acknowledged is strictly reset to 0 (False).
        Preserves the profile_id and created_at timestamp.
        """
        now_iso = datetime.now(timezone.utc).isoformat()
        query = """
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
        """
        with self._db.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute(query, {"profile_id": profile_id, "updated_at": now_iso})
            if cursor.rowcount == 0:
                return None
        return self.get_profile(profile_id)

    # -----------------------------------------------------------------------
    # Meal Log Operations
    # -----------------------------------------------------------------------

    def create_meal_log(self, log_data: Dict[str, Any]) -> Dict[str, Any]:
        """Inserts a new meal log record."""
        record = dict(log_data)
        record.setdefault("plan_id", None)
        record.setdefault("slot_id", None)
        record.setdefault("notes", None)
        record.setdefault("fiber_g", None)
        record.setdefault("sodium_mg", None)

        query = """
        INSERT INTO meal_logs (
            log_id, profile_id, food_id, dish_name, meal_category, consumed_weight_g,
            reference_portion_g, consumed_at, notes, calories_kcal, protein_g,
            carbohydrates_g, fat_g, fiber_g, sodium_mg, nutrition_provenance,
            plan_id, slot_id, created_at, updated_at
        ) VALUES (
            :log_id, :profile_id, :food_id, :dish_name, :meal_category, :consumed_weight_g,
            :reference_portion_g, :consumed_at, :notes, :calories_kcal, :protein_g,
            :carbohydrates_g, :fat_g, :fiber_g, :sodium_mg, :nutrition_provenance,
            :plan_id, :slot_id, :created_at, :updated_at
        );
        """
        with self._db.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute(query, record)
        return record

    def get_meal_log(self, log_id: str, profile_id: str) -> Optional[Dict[str, Any]]:
        """Retrieves a specific meal log record by log_id and profile_id."""
        query = "SELECT * FROM meal_logs WHERE log_id = ? AND profile_id = ?;"
        with self._db.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute(query, (log_id, profile_id))
            row = cursor.fetchone()
            if not row:
                return None
            return dict(row)

    def get_meal_logs_for_date(self, profile_id: str, date_prefix: str) -> List[Dict[str, Any]]:
        """
        Retrieves all meal logs for a specific date (YYYY-MM-DD prefix).
        Sorted by consumed_at ascending.
        """
        query = """
        SELECT * FROM meal_logs
        WHERE profile_id = ? AND consumed_at LIKE ?
        ORDER BY consumed_at ASC, created_at ASC;
        """
        with self._db.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute(query, (profile_id, f"{date_prefix}%"))
            rows = cursor.fetchall()
            return [dict(r) for r in rows]

    def update_meal_log(
        self,
        log_id: str,
        profile_id: str,
        updates: Dict[str, Any],
    ) -> Optional[Dict[str, Any]]:
        """Updates specific fields of an existing meal log."""
        if not updates:
            return self.get_meal_log(log_id, profile_id)

        set_clauses = []
        params = {"log_id": log_id, "profile_id": profile_id}
        for k, v in updates.items():
            set_clauses.append(f"{k} = :{k}")
            params[k] = v

        query = f"""
        UPDATE meal_logs
        SET {', '.join(set_clauses)}
        WHERE log_id = :log_id AND profile_id = :profile_id;
        """
        with self._db.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute(query, params)
            if cursor.rowcount == 0:
                return None
        return self.get_meal_log(log_id, profile_id)

    def delete_meal_log(self, log_id: str, profile_id: str) -> bool:
        """Deletes a specific meal log record."""
        query = "DELETE FROM meal_logs WHERE log_id = ? AND profile_id = ?;"
        with self._db.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute(query, (log_id, profile_id))
            return cursor.rowcount > 0

    def count_meal_logs(self, profile_id: str) -> int:
        """Counts total meal logs for a profile."""
        query = "SELECT COUNT(*) FROM meal_logs WHERE profile_id = ?;"
        with self._db.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute(query, (profile_id,))
            return cursor.fetchone()[0]

    def get_meal_history(
        self,
        profile_id: str,
        start_utc: Optional[str] = None,
        end_utc: Optional[str] = None,
        category: Optional[str] = None,
        query: Optional[str] = None,
        limit: int = 50,
        offset: int = 0,
    ) -> List[Dict[str, Any]]:
        """
        Retrieves paginated meal logs filtered by UTC half-open interval [start_utc, end_utc),
        meal category, and food/dish name search query.
        Uses idx_meal_logs_profile_date index with stable deterministic ordering.
        """
        conditions = ["profile_id = :profile_id"]
        params: Dict[str, Any] = {"profile_id": profile_id, "limit": limit, "offset": offset}

        if start_utc:
            conditions.append("consumed_at >= :start_utc")
            params["start_utc"] = start_utc
        if end_utc:
            conditions.append("consumed_at < :end_utc")
            params["end_utc"] = end_utc
        if category:
            conditions.append("meal_category = :category")
            params["category"] = category
        if query:
            clean_q = query.strip()
            if clean_q:
                conditions.append("dish_name LIKE :search_pattern")
                params["search_pattern"] = f"%{clean_q}%"

        where_clause = " AND ".join(conditions)
        sql = f"""
        SELECT * FROM meal_logs
        WHERE {where_clause}
        ORDER BY consumed_at DESC, log_id DESC
        LIMIT :limit OFFSET :offset;
        """
        with self._db.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute(sql, params)
            return [dict(r) for r in cursor.fetchall()]

    def count_meal_history(
        self,
        profile_id: str,
        start_utc: Optional[str] = None,
        end_utc: Optional[str] = None,
        category: Optional[str] = None,
        query: Optional[str] = None,
    ) -> int:
        """Counts total meal logs matching history filters."""
        conditions = ["profile_id = :profile_id"]
        params: Dict[str, Any] = {"profile_id": profile_id}

        if start_utc:
            conditions.append("consumed_at >= :start_utc")
            params["start_utc"] = start_utc
        if end_utc:
            conditions.append("consumed_at < :end_utc")
            params["end_utc"] = end_utc
        if category:
            conditions.append("meal_category = :category")
            params["category"] = category
        if query:
            clean_q = query.strip()
            if clean_q:
                conditions.append("dish_name LIKE :search_pattern")
                params["search_pattern"] = f"%{clean_q}%"

        where_clause = " AND ".join(conditions)
        sql = f"SELECT COUNT(*) FROM meal_logs WHERE {where_clause};"
        with self._db.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute(sql, params)
            return cursor.fetchone()[0]

    def get_meal_logs_in_interval(
        self,
        profile_id: str,
        start_utc: str,
        end_utc: str,
    ) -> List[Dict[str, Any]]:
        """
        Retrieves all meal logs for a profile within half-open interval [start_utc, end_utc).
        Ordered chronologically (consumed_at ASC, log_id ASC).
        Uses compound index idx_meal_logs_profile_date.
        """
        query = """
        SELECT * FROM meal_logs
        WHERE profile_id = ? AND consumed_at >= ? AND consumed_at < ?
        ORDER BY consumed_at ASC, log_id ASC;
        """
        with self._db.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute(query, (profile_id, start_utc, end_utc))
            rows = cursor.fetchall()
            return [dict(r) for r in rows]

    def get_meal_logs_for_plan(self, profile_id: str, plan_id: str) -> List[Dict[str, Any]]:
        """
        Retrieves all meal logs explicitly associated with a saved meal plan.
        Ordered chronologically (consumed_at ASC, log_id ASC).
        """
        query = """
        SELECT * FROM meal_logs
        WHERE profile_id = ? AND plan_id = ?
        ORDER BY consumed_at ASC, log_id ASC;
        """
        with self._db.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute(query, (profile_id, plan_id))
            return [dict(r) for r in cursor.fetchall()]

    def get_all_meal_logs_for_profile(self, profile_id: str) -> List[Dict[str, Any]]:
        """
        Retrieves all meal logs for a profile ordered chronologically.
        """
        query = """
        SELECT * FROM meal_logs
        WHERE profile_id = ?
        ORDER BY consumed_at ASC, log_id ASC;
        """
        with self._db.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute(query, (profile_id,))
            return [dict(r) for r in cursor.fetchall()]

    # -----------------------------------------------------------------------
    # Saved Meal Plans Management (Phase 5C)
    # -----------------------------------------------------------------------

    def create_saved_meal_plan(self, plan_dict: Dict[str, Any]) -> Dict[str, Any]:
        """
        Inserts a new saved meal plan record.
        Required keys: plan_id, profile_id, plan_name, planning_period, plan_data_json, created_at, updated_at.
        """
        query = """
        INSERT INTO saved_meal_plans (
            plan_id, profile_id, plan_name, planning_period,
            plan_data_json, created_at, updated_at
        ) VALUES (
            :plan_id, :profile_id, :plan_name, :planning_period,
            :plan_data_json, :created_at, :updated_at
        );
        """
        with self._db.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute(query, plan_dict)
        return plan_dict

    def get_saved_meal_plan(self, plan_id: str, profile_id: str) -> Optional[Dict[str, Any]]:
        """Retrieves a single saved meal plan by plan_id and profile_id."""
        query = "SELECT * FROM saved_meal_plans WHERE plan_id = ? AND profile_id = ?;"
        with self._db.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute(query, (plan_id, profile_id))
            row = cursor.fetchone()
            if not row:
                return None
            return dict(row)

    def list_saved_meal_plans(self, profile_id: str) -> List[Dict[str, Any]]:
        """
        Lists all saved meal plans for a profile, sorted by created_at descending.
        """
        query = """
        SELECT plan_id, profile_id, plan_name, planning_period, plan_data_json, created_at, updated_at
        FROM saved_meal_plans
        WHERE profile_id = ?
        ORDER BY created_at DESC;
        """
        with self._db.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute(query, (profile_id,))
            rows = cursor.fetchall()
            return [dict(r) for r in rows]

    def delete_saved_meal_plan(self, plan_id: str, profile_id: str) -> bool:
        """
        Deletes a specific saved meal plan record.
        Decouples any linked meal logs by setting plan_id = NULL, slot_id = NULL,
        preserving all consumed meal log records and nutrition totals completely intact.
        """
        with self._db.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute(
                "UPDATE meal_logs SET plan_id = NULL, slot_id = NULL WHERE profile_id = ? AND plan_id = ?;",
                (profile_id, plan_id),
            )
            cursor.execute("DELETE FROM saved_meal_plans WHERE plan_id = ? AND profile_id = ?;", (plan_id, profile_id))
            return cursor.rowcount > 0

    def count_saved_meal_plans(self, profile_id: str) -> int:
        """Counts total saved meal plans for a profile."""
        query = "SELECT COUNT(*) FROM saved_meal_plans WHERE profile_id = ?;"
        with self._db.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute(query, (profile_id,))
            return cursor.fetchone()[0]

    def delete_all_for_profile(self, profile_id: str) -> Tuple[int, int]:
        """
        Hard deletion of all logs and saved plans for a profile (Privacy / Reset).
        Returns (deleted_logs_count, deleted_plans_count).
        """
        with self._db.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute("DELETE FROM meal_logs WHERE profile_id = ?;", (profile_id,))
            logs_deleted = cursor.rowcount
            cursor.execute("DELETE FROM saved_meal_plans WHERE profile_id = ?;", (profile_id,))
            plans_deleted = cursor.rowcount
            return logs_deleted, plans_deleted

    def delete_all_user_data(self, profile_id: str) -> Tuple[int, int, bool]:
        """
        Hard deletion of all user-associated records (meal_logs, saved_meal_plans)
        and resets user_profiles to documented application defaults within an ACID transaction.
        Rolls back automatically on any failure.
        Returns (logs_deleted_count, plans_deleted_count, profile_reset_success).
        """
        with self._db.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute("DELETE FROM meal_logs WHERE profile_id = ?;", (profile_id,))
            logs_deleted = cursor.rowcount

            cursor.execute("DELETE FROM saved_meal_plans WHERE profile_id = ?;", (profile_id,))
            plans_deleted = cursor.rowcount

            now_iso = datetime.now(timezone.utc).isoformat()
            cursor.execute("""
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
            """, {"profile_id": profile_id, "updated_at": now_iso})

            # Integrity assertion
            cursor.execute("SELECT COUNT(*) FROM meal_logs WHERE profile_id = ?;", (profile_id,))
            rem_logs = cursor.fetchone()[0]
            cursor.execute("SELECT COUNT(*) FROM saved_meal_plans WHERE profile_id = ?;", (profile_id,))
            rem_plans = cursor.fetchone()[0]
            if rem_logs > 0 or rem_plans > 0:
                raise RuntimeError("Integrity check failed: Personal records remain after full deletion.")

            return logs_deleted, plans_deleted, True

    def get_privacy_inventory(self, profile_id: str) -> Dict[str, Any]:
        """
        Aggregates record counts and metadata across all user-owned tables for transparency reporting.
        """
        with self._db.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute("SELECT updated_at FROM user_profiles WHERE profile_id = ?;", (profile_id,))
            p_row = cursor.fetchone()
            profile_updated = p_row["updated_at"] if p_row else None

            cursor.execute("SELECT COUNT(*), MAX(consumed_at) FROM meal_logs WHERE profile_id = ?;", (profile_id,))
            log_row = cursor.fetchone()
            log_count = log_row[0] if log_row else 0
            log_latest = log_row[1] if log_row else None

            cursor.execute("SELECT COUNT(*), MAX(updated_at) FROM saved_meal_plans WHERE profile_id = ?;", (profile_id,))
            plan_row = cursor.fetchone()
            plan_count = plan_row[0] if plan_row else 0
            plan_latest = plan_row[1] if plan_row else None

            return {
                "profile_count": 1 if p_row else 0,
                "profile_updated_at": profile_updated,
                "meal_logs_count": log_count,
                "meal_logs_latest_consumed": log_latest,
                "saved_plans_count": plan_count,
                "saved_plans_latest_updated": plan_latest,
                "total_records": (1 if p_row else 0) + log_count + plan_count,
            }


# Global repository singleton
nutrition_repository = NutritionRepository()


def get_nutrition_repository() -> NutritionRepository:
    """FastAPI dependency provider."""
    return nutrition_repository

