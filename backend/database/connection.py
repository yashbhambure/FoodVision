"""
backend/database/connection.py
==============================
SQLite connection management, pragmas, and schema initialization for FoodVision AI.
Supports:
  - Local SQLite with WAL mode: backend/data/foodvision_user.db
  - Isolated in-memory databases for tests (:memory:)
  - Foreign key enforcement (PRAGMA foreign_keys = ON)
  - Parameterized thread-safe connection pooling/context managers
"""

import contextlib
import logging
import os
from pathlib import Path
import sqlite3
from typing import Generator, Optional

from backend import config

logger = logging.getLogger("foodvision.database")

DEFAULT_DB_PATH = getattr(
    config,
    "NUTRITION_DB_PATH",
    config.BACKEND_DIR / "data" / "foodvision_user.db"
)


SCHEMA_SQL = """
-- 1. User Nutrition Profiles
CREATE TABLE IF NOT EXISTS user_profiles (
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
    preferred_meal_categories_json TEXT NOT NULL DEFAULT '[]',
    nutrition_goals_json TEXT NOT NULL DEFAULT '[]',
    meal_frequency INTEGER NOT NULL DEFAULT 3,
    disclaimer_acknowledged INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

-- 2. Consumed Meal Logs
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
    plan_id TEXT,
    slot_id TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (profile_id) REFERENCES user_profiles(profile_id) ON DELETE CASCADE
);

-- 3. Saved Meal Plans (Schema foundation for Phase 5C)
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

-- Indexes for fast querying
CREATE INDEX IF NOT EXISTS idx_meal_logs_profile_date ON meal_logs(profile_id, consumed_at);
CREATE INDEX IF NOT EXISTS idx_meal_logs_food ON meal_logs(food_id);
CREATE INDEX IF NOT EXISTS idx_saved_plans_profile ON saved_meal_plans(profile_id);
"""


class DatabaseManager:
    """Manages SQLite connections and table initialization."""

    def __init__(self, db_path: Optional[str | Path] = None):
        self._db_path = str(db_path or os.getenv("FOODVISION_NUTRITION_DB_PATH") or DEFAULT_DB_PATH)
        self._is_memory = (self._db_path == ":memory:")
        self._shared_memory_conn: Optional[sqlite3.Connection] = None
        self._init_done = False

    @property
    def db_path(self) -> str:
        return self._db_path

    def _create_connection(self) -> sqlite3.Connection:
        """Creates and configures a new SQLite connection."""
        if self._is_memory:
            if self._shared_memory_conn is None:
                conn = sqlite3.connect(":memory:", check_same_thread=False)
                conn.row_factory = sqlite3.Row
                conn.execute("PRAGMA foreign_keys = ON;")
                self._shared_memory_conn = conn
            return self._shared_memory_conn

        # Disk file: ensure parent directory exists
        db_file = Path(self._db_path)
        db_file.parent.mkdir(parents=True, exist_ok=True)

        conn = sqlite3.connect(str(db_file), timeout=30.0, check_same_thread=False)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA foreign_keys = ON;")
        try:
            conn.execute("PRAGMA journal_mode = WAL;")
            conn.execute("PRAGMA synchronous = NORMAL;")
        except sqlite3.DatabaseError as e:
            logger.warning("Could not enable WAL mode: %s", e)

        return conn

    def initialize_schema(self) -> None:
        """Executes DDL statements to ensure all required tables, columns and indexes exist."""
        conn = self._create_connection()
        try:
            with conn:
                conn.executescript(SCHEMA_SQL)
                # Idempotent column migrations for existing user_profiles tables
                cursor = conn.cursor()
                cursor.execute("PRAGMA table_info(user_profiles);")
                existing_columns = {row[1] for row in cursor.fetchall()}
                if "preferred_meal_categories_json" not in existing_columns:
                    conn.execute(
                        "ALTER TABLE user_profiles ADD COLUMN preferred_meal_categories_json TEXT NOT NULL DEFAULT '[]';"
                    )
                    logger.info("Migrated user_profiles: added preferred_meal_categories_json column")
                if "nutrition_goals_json" not in existing_columns:
                    conn.execute(
                        "ALTER TABLE user_profiles ADD COLUMN nutrition_goals_json TEXT NOT NULL DEFAULT '[]';"
                    )
                    logger.info("Migrated user_profiles: added nutrition_goals_json column")

                # Idempotent column migrations for existing meal_logs tables (Phase 5E Stage 5)
                cursor.execute("PRAGMA table_info(meal_logs);")
                existing_log_columns = {row[1] for row in cursor.fetchall()}
                if "plan_id" not in existing_log_columns:
                    conn.execute("ALTER TABLE meal_logs ADD COLUMN plan_id TEXT DEFAULT NULL;")
                    logger.info("Migrated meal_logs: added plan_id column")
                if "slot_id" not in existing_log_columns:
                    conn.execute("ALTER TABLE meal_logs ADD COLUMN slot_id TEXT DEFAULT NULL;")
                    logger.info("Migrated meal_logs: added slot_id column")
                conn.execute("CREATE INDEX IF NOT EXISTS idx_meal_logs_plan_slot ON meal_logs(plan_id, slot_id);")
            self._init_done = True
            logger.info("SQLite schema initialized successfully on: %s", self._db_path)
        finally:
            if not self._is_memory:
                conn.close()

    @contextlib.contextmanager
    def get_connection(self) -> Generator[sqlite3.Connection, None, None]:
        """
        Context manager providing an active SQLite connection.
        Commits transactions on exit, rollbacks on unhandled exception.
        """
        if not self._init_done:
            self.initialize_schema()

        conn = self._create_connection()
        try:
            yield conn
            conn.commit()
        except Exception:
            conn.rollback()
            raise
        finally:
            if not self._is_memory:
                conn.close()

    def close(self) -> None:
        """Closes shared connection if in-memory."""
        if self._shared_memory_conn is not None:
            try:
                self._shared_memory_conn.close()
            except Exception:
                pass
            self._shared_memory_conn = None
            self._init_done = False


# Global default database manager
db_manager = DatabaseManager()


def get_db_manager() -> DatabaseManager:
    """FastAPI dependency provider."""
    return db_manager

