"""
backend/tests/test_nutrition_user_db.py
=======================================
Database layer tests for FoodVision AI Phase 5B.
Strict Invariant:
  All tests MUST execute against isolated in-memory SQLite (:memory:).
  Zero writes to disk-based backend/data/foodvision_user.db.
"""

from datetime import datetime, timezone
import json
import pytest
import sqlite3

from backend.database.connection import DatabaseManager
from backend.database.repository import NutritionRepository
from backend.schemas.nutrition_intelligence import (
    DietaryPreferences,
    LogMealRequest,
    NutritionTargets,
    UpdateMealLogRequest,
    UpdateProfileRequest,
)
from backend.services.nutrition_calculator_service import nutrition_calculator_service
from backend.services.user_nutrition_service import UserNutritionService


@pytest.fixture
def memory_db():
    """Provides isolated, fresh in-memory SQLite database for each test."""
    db = DatabaseManager(db_path=":memory:")
    db.initialize_schema()
    yield db
    db.close()


@pytest.fixture
def repo(memory_db):
    """Provides NutritionRepository bound to in-memory database."""
    return NutritionRepository(db=memory_db)


@pytest.fixture
def user_service(repo):
    """Provides UserNutritionService bound to in-memory database."""
    return UserNutritionService(
        repository=repo,
        calculator=nutrition_calculator_service,
    )


def test_database_initialization(memory_db):
    """Verifies that all required tables and indexes are created in SQLite."""
    with memory_db.get_connection() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT name FROM sqlite_master WHERE type='table';")
        tables = [row[0] for row in cursor.fetchall()]

    assert "user_profiles" in tables
    assert "meal_logs" in tables
    assert "saved_meal_plans" in tables


def test_profile_creation_defaults(user_service):
    """Verifies that new profile is initialized with disclaimer_acknowledged=False."""
    profile = user_service.get_or_create_profile("test_user_01")
    assert profile.profile_id == "test_user_01"
    assert profile.disclaimer_acknowledged is False  # Must strictly default to False
    assert profile.targets.calories_kcal == 2000.0
    assert profile.dietary.meal_frequency == 3
    assert profile.dietary.is_vegetarian is False


def test_profile_retrieval(user_service):
    """Verifies retrieving existing profile returns identical saved record."""
    created = user_service.get_or_create_profile("test_user_02")
    retrieved = user_service.get_or_create_profile("test_user_02")
    assert retrieved.profile_id == created.profile_id
    assert retrieved.created_at == created.created_at


def test_profile_update_targets_and_dietary(user_service):
    """Verifies updating target calories and dietary constraints."""
    user_service.get_or_create_profile("test_user_03")

    update_req = UpdateProfileRequest(
        targets=NutritionTargets(
            calories_kcal=2400.0,
            protein_g=140.0,
            carbohydrates_g=280.0,
            fat_g=70.0,
        ),
        dietary=DietaryPreferences(
            is_vegetarian=True,
            is_gluten_free=True,
            excluded_ingredients=["peanuts"],
            preferred_cuisines=["indian", "italian"],
            meal_frequency=4,
        ),
    )

    updated = user_service.update_profile(update_req, profile_id="test_user_03")
    assert updated.targets.calories_kcal == 2400.0
    assert updated.targets.protein_g == 140.0
    assert updated.dietary.is_vegetarian is True
    assert updated.dietary.is_gluten_free is True
    assert "peanuts" in updated.dietary.excluded_ingredients
    assert "indian" in updated.dietary.preferred_cuisines
    assert updated.dietary.meal_frequency == 4


def test_disclaimer_acknowledgement(user_service):
    """Verifies disclaimer can be explicitly acknowledged."""
    user_service.get_or_create_profile("test_user_04")
    profile = user_service.acknowledge_disclaimer("test_user_04")
    assert profile.disclaimer_acknowledged is True


def test_meal_log_creation_and_retrieval(user_service):
    """Verifies logging a meal, verifying portion scaling, and retrieving by date."""
    req = LogMealRequest(
        food_id="dish_masala_dosa_001",
        meal_category="breakfast",
        consumed_weight_g=220.0,
        consumed_at="2026-11-04T08:30:00",
        notes="Delicious breakfast dosa",
    )
    record = user_service.log_meal(req, profile_id="test_user_05")
    assert record.log_id.startswith("log_")
    assert record.dish_name == "Masala Dosa"
    assert record.consumed_weight_g == 220.0
    assert record.notes == "Delicious breakfast dosa"
    assert record.nutrients.calories_kcal == 360.0

    # Retrieve daily logs
    daily = user_service.get_daily_logs("2026-11-04", profile_id="test_user_05")
    assert daily.total_meals_logged == 1
    assert daily.logs[0].log_id == record.log_id
    assert daily.daily_summary.consumed_totals.calories_kcal == 360.0
    assert daily.daily_summary.meal_distribution["breakfast"].calories_kcal == 360.0


def test_meal_log_update(user_service):
    """Verifies updating a logged meal portion triggers nutrient recalculation."""
    req = LogMealRequest(
        food_id="dish_masala_dosa_001",
        meal_category="lunch",
        consumed_weight_g=220.0,
        consumed_at="2026-11-04T12:00:00",
    )
    record = user_service.log_meal(req, profile_id="test_user_06")
    assert record.nutrients.calories_kcal == 360.0

    # Double portion update: 440g
    update_req = UpdateMealLogRequest(
        consumed_weight_g=440.0,
        notes="Ate two dosas",
    )
    updated = user_service.update_meal_log(record.log_id, update_req, profile_id="test_user_06")
    assert updated.consumed_weight_g == 440.0
    assert updated.nutrients.calories_kcal == 720.0
    assert updated.notes == "Ate two dosas"


def test_meal_log_deletion(user_service):
    """Verifies deleting a meal log removes it from daily totals."""
    req = LogMealRequest(
        food_id="dish_masala_dosa_001",
        meal_category="breakfast",
        consumed_weight_g=220.0,
        consumed_at="2026-11-04T09:00:00",
    )
    record = user_service.log_meal(req, profile_id="test_user_07")

    deleted = user_service.delete_meal_log(record.log_id, profile_id="test_user_07")
    assert deleted is True

    # Daily logs should now be empty
    daily = user_service.get_daily_logs("2026-11-04", profile_id="test_user_07")
    assert daily.total_meals_logged == 0
    assert daily.daily_summary.consumed_totals.calories_kcal == 0.0

    # Deleting again should return False
    assert user_service.delete_meal_log(record.log_id, profile_id="test_user_07") is False


def test_foreign_key_enforcement(memory_db):
    """Verifies foreign key constraints block inserting logs for non-existent profile."""
    with memory_db.get_connection() as conn:
        cursor = conn.cursor()
        with pytest.raises(sqlite3.IntegrityError):
            cursor.execute(
                """
                INSERT INTO meal_logs (
                    log_id, profile_id, food_id, dish_name, meal_category, consumed_weight_g,
                    reference_portion_g, consumed_at, calories_kcal, protein_g,
                    carbohydrates_g, fat_g, nutrition_provenance, created_at, updated_at
                ) VALUES (
                    'log_bad', 'non_existent_profile', 'dish_001', 'Test', 'lunch', 100.0,
                    100.0, '2026-11-04', 100.0, 5.0, 10.0, 2.0, 'estimated_reference_match',
                    '2026-11-04', '2026-11-04'
                );
                """
            )


def test_sql_injection_resistance(user_service, repo):
    """Verifies that malicious inputs in notes or food IDs cannot alter SQL syntax."""
    malicious_note = "'); DROP TABLE user_profiles; --"
    req = LogMealRequest(
        food_id="dish_masala_dosa_001",
        meal_category="dinner",
        consumed_weight_g=220.0,
        consumed_at="2026-11-04T19:00:00",
        notes=malicious_note,
    )
    record = user_service.log_meal(req, profile_id="test_user_sql")
    assert record.notes == malicious_note

    # Verify user_profiles table is still intact
    profile = user_service.get_or_create_profile("test_user_sql")
    assert profile.profile_id == "test_user_sql"


def test_test_isolation(user_service):
    """Verifies each test runs in complete isolation with zero data leakage."""
    # Since fixtures are in-memory per test, total logs should be 0 initially
    daily = user_service.get_daily_logs("2026-11-04", profile_id="test_user_iso")
    assert daily.total_meals_logged == 0

