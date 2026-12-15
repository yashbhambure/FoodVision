"""
backend/tests/test_nutrition_profile_enhancements.py
=====================================================
Comprehensive test suite for Phase 5E Stage 2:
Personalized Nutrition Profile enhancements (preferred_meal_categories and nutrition_goals).
Tests database migration, idempotency, validation, persistence, and API endpoints.
"""

import json
import sqlite3
import pytest
from fastapi import status
from fastapi.testclient import TestClient

from backend.database.connection import DatabaseManager, SCHEMA_SQL
from backend.database.repository import NutritionRepository
from backend.schemas.nutrition_intelligence import (
    SUPPORTED_MEAL_CATEGORIES,
    SUPPORTED_NUTRITION_GOALS,
    UpdateProfileRequest,
    UserNutritionProfile,
)
from backend.services.user_nutrition_service import UserNutritionService
from main import app


@pytest.fixture
def memory_db():
    """Provides an isolated in-memory SQLite database initialized with schema."""
    db = DatabaseManager(":memory:")
    db.initialize_schema()
    yield db
    db.close()


@pytest.fixture
def user_service(memory_db):
    """Provides UserNutritionService bound to the test in-memory database."""
    repo = NutritionRepository(db=memory_db)
    return UserNutritionService(repository=repo)


@pytest.fixture
def client(user_service, monkeypatch):
    """FastAPI TestClient with overridden user service."""
    from backend.routers import nutrition as nutrition_router

    monkeypatch.setattr(nutrition_router, "get_user_nutrition_service", lambda: user_service)
    with TestClient(app) as test_client:
        yield test_client


# ---------------------------------------------------------------------------
# 1. Database Schema & Migration Tests
# ---------------------------------------------------------------------------

def test_fresh_database_defaults(user_service):
    """Test that a newly initialized database populates empty lists for categories and goals."""
    profile = user_service.get_or_create_profile("test_user_defaults")
    assert profile.preferred_meal_categories == []
    assert profile.nutrition_goals == []
    assert profile.disclaimer_acknowledged is False


def test_idempotent_migration_on_legacy_schema():
    """
    Simulates a legacy database schema lacking the two new columns,
    verifies that initialize_schema adds them without data loss,
    and confirms running initialize_schema repeatedly is idempotent.
    """
    conn = sqlite3.connect(":memory:")
    # Legacy schema without preferred_meal_categories_json and nutrition_goals_json
    conn.execute("""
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
    """)
    # Insert legacy record
    conn.execute("""
    INSERT INTO user_profiles (
        profile_id, calories_target, protein_target_g, carbs_target_g, fat_target_g,
        created_at, updated_at
    ) VALUES ('legacy_user', 2150.0, 110.0, 260.0, 70.0, '2026-11-01T00:00:00Z', '2026-11-01T00:00:00Z');
    """)
    conn.commit()

    # Create manager wrapping this connection
    db = DatabaseManager(":memory:")
    db._shared_memory_conn = conn
    db._is_memory = True

    # Run migration
    db.initialize_schema()

    cursor = conn.cursor()
    cols = [r[1] for r in cursor.execute("PRAGMA table_info(user_profiles)").fetchall()]
    assert "preferred_meal_categories_json" in cols
    assert "nutrition_goals_json" in cols

    # Verify legacy record was preserved intact
    row = cursor.execute("SELECT calories_target, preferred_meal_categories_json, nutrition_goals_json FROM user_profiles WHERE profile_id='legacy_user'").fetchone()
    assert row[0] == 2150.0
    assert row[1] == "[]"
    assert row[2] == "[]"

    # Run migration second time to ensure idempotency
    db.initialize_schema()
    cols_second = [r[1] for r in cursor.execute("PRAGMA table_info(user_profiles)").fetchall()]
    assert cols == cols_second
    conn.close()


# ---------------------------------------------------------------------------
# 2. Reading and Updating Capabilities
# ---------------------------------------------------------------------------

def test_update_and_read_preferred_categories(user_service):
    """Test updating and retrieving preferred meal categories."""
    req = UpdateProfileRequest(preferred_meal_categories=["breakfast", "dinner"])
    updated = user_service.update_profile(req, profile_id="test_cats")
    assert updated.preferred_meal_categories == ["breakfast", "dinner"]

    # Read again from fresh retrieval
    fetched = user_service.get_or_create_profile("test_cats")
    assert fetched.preferred_meal_categories == ["breakfast", "dinner"]


def test_update_and_read_nutrition_goals(user_service):
    """Test updating and retrieving user-defined nutrition goals."""
    req = UpdateProfileRequest(nutrition_goals=["muscle_gain", "balanced_nutrition"])
    updated = user_service.update_profile(req, profile_id="test_goals")
    assert updated.nutrition_goals == ["muscle_gain", "balanced_nutrition"]

    # Read again
    fetched = user_service.get_or_create_profile("test_goals")
    assert fetched.nutrition_goals == ["muscle_gain", "balanced_nutrition"]


def test_clear_all_categories_and_goals(user_service):
    """Test clearing categories and goals back to empty lists."""
    user_service.update_profile(
        UpdateProfileRequest(
            preferred_meal_categories=["snack"],
            nutrition_goals=["general_wellness"],
        ),
        profile_id="test_clear",
    )
    # Clear both
    cleared = user_service.update_profile(
        UpdateProfileRequest(
            preferred_meal_categories=[],
            nutrition_goals=[],
        ),
        profile_id="test_clear",
    )
    assert cleared.preferred_meal_categories == []
    assert cleared.nutrition_goals == []


# ---------------------------------------------------------------------------
# 3. Validation & Invariant Enforcement
# ---------------------------------------------------------------------------

def test_validation_rejects_unsupported_category():
    """Verify that unsupported meal categories are rejected."""
    with pytest.raises(ValueError, match="Unsupported meal category 'brunch'"):
        UpdateProfileRequest(preferred_meal_categories=["breakfast", "brunch"])


def test_validation_rejects_duplicate_categories():
    """Verify that duplicate meal categories are rejected."""
    with pytest.raises(ValueError, match="Duplicate meal category 'lunch'"):
        UpdateProfileRequest(preferred_meal_categories=["lunch", "lunch"])


def test_validation_rejects_unsupported_goal():
    """Verify that unsupported goals are rejected."""
    with pytest.raises(ValueError, match="Unsupported nutrition goal 'keto_cure'"):
        UpdateProfileRequest(nutrition_goals=["keto_cure"])


def test_validation_rejects_duplicate_goals():
    """Verify that duplicate goals are rejected."""
    with pytest.raises(ValueError, match="Duplicate nutrition goal 'maintenance'"):
        UpdateProfileRequest(nutrition_goals=["maintenance", "maintenance"])


def test_validation_rejects_excess_items():
    """Verify that excessive category and goal counts are rejected."""
    with pytest.raises(ValueError, match="preferred_meal_categories list cannot exceed"):
        UpdateProfileRequest(preferred_meal_categories=["breakfast", "lunch", "snack", "dinner", "breakfast"])


def test_malformed_json_defensive_recovery(user_service, memory_db):
    """Verify that corrupted JSON stored in SQLite gracefully falls back to empty lists."""
    user_service.get_or_create_profile("corrupt_user")
    with memory_db.get_connection() as conn:
        conn.execute(
            "UPDATE user_profiles SET preferred_meal_categories_json = 'INVALID_JSON{', nutrition_goals_json = 'null' WHERE profile_id = 'corrupt_user';"
        )
    profile = user_service.get_or_create_profile("corrupt_user")
    assert profile.preferred_meal_categories == []
    assert profile.nutrition_goals == []


# ---------------------------------------------------------------------------
# 4. Preservation of Unrelated Fields & Disclaimer Acknowledgement
# ---------------------------------------------------------------------------

def test_unrelated_fields_preserved_during_update(user_service):
    """Verify that updating categories and goals preserves existing targets and dietary restrictions."""
    # Set custom targets
    user_service.update_profile(
        UpdateProfileRequest(
            targets={"calories_kcal": 2400.0, "protein_g": 140.0, "carbohydrates_g": 280.0, "fat_g": 80.0},
            dietary={"is_vegetarian": True, "preferred_cuisines": ["indian", "italian"]},
        ),
        profile_id="preserve_user",
    )

    # Now update only categories and goals
    updated = user_service.update_profile(
        UpdateProfileRequest(
            preferred_meal_categories=["breakfast", "lunch", "dinner"],
            nutrition_goals=["weight_management"],
        ),
        profile_id="preserve_user",
    )

    assert updated.targets.calories_kcal == 2400.0
    assert updated.targets.protein_g == 140.0
    assert updated.dietary.is_vegetarian is True
    assert updated.dietary.preferred_cuisines == ["indian", "italian"]
    assert updated.preferred_meal_categories == ["breakfast", "lunch", "dinner"]
    assert updated.nutrition_goals == ["weight_management"]


def test_disclaimer_acknowledgement_not_silently_changed(user_service):
    """Verify that updating categories or goals does NOT alter disclaimer acknowledgement."""
    profile = user_service.get_or_create_profile("ack_test_user")
    assert profile.disclaimer_acknowledged is False

    # Ordinary update
    updated = user_service.update_profile(
        UpdateProfileRequest(nutrition_goals=["general_wellness"]),
        profile_id="ack_test_user",
    )
    assert updated.disclaimer_acknowledged is False

    # Explicit acknowledgement
    acked = user_service.acknowledge_disclaimer("ack_test_user")
    assert acked.disclaimer_acknowledged is True

    # Subsequent ordinary update must preserve True
    updated2 = user_service.update_profile(
        UpdateProfileRequest(preferred_meal_categories=["snack"]),
        profile_id="ack_test_user",
    )
    assert updated2.disclaimer_acknowledged is True


# ---------------------------------------------------------------------------
# 5. FastAPI HTTP API Contract Tests
# ---------------------------------------------------------------------------

def test_api_get_profile_returns_new_fields(client):
    """Verify GET /api/nutrition/profile includes preferred_meal_categories and nutrition_goals."""
    res = client.get("/api/nutrition/profile")
    assert res.status_code == status.HTTP_200_OK
    data = res.json()
    assert "preferred_meal_categories" in data
    assert "nutrition_goals" in data
    assert isinstance(data["preferred_meal_categories"], list)
    assert isinstance(data["nutrition_goals"], list)


def test_api_put_profile_updates_new_fields(client):
    """Verify PUT /api/nutrition/profile accepts and returns new fields."""
    payload = {
        "preferred_meal_categories": ["breakfast", "snack"],
        "nutrition_goals": ["muscle_gain", "balanced_nutrition"],
    }
    res = client.put("/api/nutrition/profile", json=payload)
    assert res.status_code == status.HTTP_200_OK
    data = res.json()
    assert data["preferred_meal_categories"] == ["breakfast", "snack"]
    assert data["nutrition_goals"] == ["muscle_gain", "balanced_nutrition"]


def test_api_put_profile_rejects_invalid_values(client):
    """Verify PUT /api/nutrition/profile returns 422 for invalid categories or goals."""
    # Invalid category
    res1 = client.put("/api/nutrition/profile", json={"preferred_meal_categories": ["midnight_snack"]})
    assert res1.status_code == status.HTTP_422_UNPROCESSABLE_ENTITY

    # Invalid goal
    res2 = client.put("/api/nutrition/profile", json={"nutrition_goals": ["clinical_cure"]})
    assert res2.status_code == status.HTTP_422_UNPROCESSABLE_ENTITY

    # Duplicate categories
    res3 = client.put("/api/nutrition/profile", json={"preferred_meal_categories": ["breakfast", "breakfast"]})
    assert res3.status_code == status.HTTP_422_UNPROCESSABLE_ENTITY

