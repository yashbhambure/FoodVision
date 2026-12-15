"""
backend/tests/test_meal_plan_repository.py
==========================================
Tests for Phase 5C meal plan persistence in SQLite:
- In-memory SQLite isolation (:memory:)
- Saved meal plan CRUD operations
- Profile foreign key cascades
- SQL injection resistance
"""

from datetime import datetime, timezone
import json
from pathlib import Path
import sys

_ROOT_DIR = Path(__file__).resolve().parent.parent.parent
if str(_ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(_ROOT_DIR))

import pytest

from backend.database.connection import DatabaseManager
from backend.database.repository import NutritionRepository


@pytest.fixture
def repo():
    """Provides isolated NutritionRepository with in-memory SQLite schema."""
    mem_db = DatabaseManager(db_path=":memory:")
    mem_db.initialize_schema()
    repository = NutritionRepository(db=mem_db)

    # Create dummy profile
    now_iso = datetime.now(timezone.utc).isoformat()
    repository.create_profile({
        "profile_id": "test_user_p5c",
        "calories_target": 2000.0,
        "protein_target_g": 100.0,
        "carbs_target_g": 250.0,
        "fat_target_g": 65.0,
        "fiber_target_g": 28.0,
        "sodium_target_mg": 2300.0,
        "is_vegetarian": 0,
        "is_vegan": 0,
        "is_gluten_free": 0,
        "is_dairy_free": 0,
        "is_nut_free": 0,
        "excluded_ingredients_json": "[]",
        "preferred_cuisines_json": "[]",
        "meal_frequency": 3,
        "disclaimer_acknowledged": 1,
        "created_at": now_iso,
        "updated_at": now_iso,
    })

    yield repository
    mem_db.close()


def test_saved_meal_plan_crud(repo):
    """Verifies complete Create, Read, List, Delete lifecycle for saved plans."""
    now_iso = datetime.now(timezone.utc).isoformat()
    plan_data = {
        "plan_id": "plan_test_001",
        "plan_name": "My Weekly Plan",
        "planning_period": "7_day",
        "total_slots": 21,
        "daily_averages": {"calories_kcal": 1950.0},
    }

    # 1. Create
    record = {
        "plan_id": "plan_test_001",
        "profile_id": "test_user_p5c",
        "plan_name": "My Weekly Plan",
        "planning_period": "7_day",
        "plan_data_json": json.dumps(plan_data),
        "created_at": now_iso,
        "updated_at": now_iso,
    }
    created = repo.create_saved_meal_plan(record)
    assert created["plan_id"] == "plan_test_001"
    assert repo.count_saved_meal_plans("test_user_p5c") == 1

    # 2. Read (Get)
    retrieved = repo.get_saved_meal_plan("plan_test_001", "test_user_p5c")
    assert retrieved is not None
    assert retrieved["plan_name"] == "My Weekly Plan"
    assert retrieved["planning_period"] == "7_day"
    parsed_json = json.loads(retrieved["plan_data_json"])
    assert parsed_json["total_slots"] == 21

    # 3. List
    plans_list = repo.list_saved_meal_plans("test_user_p5c")
    assert len(plans_list) == 1
    assert plans_list[0]["plan_id"] == "plan_test_001"

    # 4. Delete
    deleted = repo.delete_saved_meal_plan("plan_test_001", "test_user_p5c")
    assert deleted is True
    assert repo.count_saved_meal_plans("test_user_p5c") == 0

    # 5. Read after delete returns None
    assert repo.get_saved_meal_plan("plan_test_001", "test_user_p5c") is None


def test_foreign_key_cascade_deletion(repo):
    """Verifies that deleting a user profile cascades and deletes all associated saved plans."""
    now_iso = datetime.now(timezone.utc).isoformat()
    repo.create_saved_meal_plan({
        "plan_id": "plan_cascade_001",
        "profile_id": "test_user_p5c",
        "plan_name": "Cascade Plan",
        "planning_period": "1_day",
        "plan_data_json": json.dumps({"test": "data"}),
        "created_at": now_iso,
        "updated_at": now_iso,
    })
    assert repo.count_saved_meal_plans("test_user_p5c") == 1

    # Delete profile via delete_all_for_profile
    logs_del, plans_del = repo.delete_all_for_profile("test_user_p5c")
    assert plans_del == 1
    assert repo.count_saved_meal_plans("test_user_p5c") == 0


def test_sql_injection_resistance(repo):
    """Verifies that malicious SQL input in plan_id or plan_name is safely parameterized."""
    malicious_id = "plan_001'; DROP TABLE saved_meal_plans; --"
    now_iso = datetime.now(timezone.utc).isoformat()

    repo.create_saved_meal_plan({
        "plan_id": malicious_id,
        "profile_id": "test_user_p5c",
        "plan_name": "Malicious Plan",
        "planning_period": "1_day",
        "plan_data_json": json.dumps({"safe": True}),
        "created_at": now_iso,
        "updated_at": now_iso,
    })

    # Verify table was NOT dropped and record exists safely
    retrieved = repo.get_saved_meal_plan(malicious_id, "test_user_p5c")
    assert retrieved is not None
    assert retrieved["plan_id"] == malicious_id

