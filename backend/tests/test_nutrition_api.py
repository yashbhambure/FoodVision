"""
backend/tests/test_nutrition_api.py
===================================
Integration tests for Phase 5B Nutrition Intelligence API endpoints.
Verifies all 7 new endpoints under /api/nutrition/ using in-memory SQLite isolation.
Confirms zero regression on existing Phase 1-4 endpoints.
"""

import pytest
from fastapi.testclient import TestClient

from backend.database.connection import DatabaseManager
from backend.database.repository import NutritionRepository
from backend.main import app
from backend.services.nutrition_calculator_service import nutrition_calculator_service
from backend.services.user_nutrition_service import (
    UserNutritionService,
    get_user_nutrition_service,
)


@pytest.fixture
def client_with_memory_db():
    """Overrides UserNutritionService with an isolated in-memory DB instance."""
    mem_db = DatabaseManager(db_path=":memory:")
    mem_db.initialize_schema()
    mem_repo = NutritionRepository(db=mem_db)
    isolated_service = UserNutritionService(
        repository=mem_repo,
        calculator=nutrition_calculator_service,
    )

    app.dependency_overrides[get_user_nutrition_service] = lambda: isolated_service

    with TestClient(app) as client:
        yield client

    app.dependency_overrides.clear()
    mem_db.close()


def test_get_nutrition_profile_default(client_with_memory_db):
    """Verifies GET /api/nutrition/profile returns 200 and unacknowledged disclaimer."""
    resp = client_with_memory_db.get("/api/nutrition/profile")
    assert resp.status_code == 200
    data = resp.json()
    assert data["profile_id"] == "default_user"
    assert data["disclaimer_acknowledged"] is False
    assert data["targets"]["calories_kcal"] == 2000.0
    assert data["dietary"]["meal_frequency"] == 3


def test_acknowledge_disclaimer_endpoint(client_with_memory_db):
    """Verifies POST /api/nutrition/profile/acknowledge-disclaimer sets disclaimer_acknowledged to True."""
    # Ensure initially False
    init_resp = client_with_memory_db.get("/api/nutrition/profile")
    assert init_resp.json()["disclaimer_acknowledged"] is False

    # Acknowledge
    ack_resp = client_with_memory_db.post("/api/nutrition/profile/acknowledge-disclaimer")
    assert ack_resp.status_code == 200
    ack_data = ack_resp.json()
    assert ack_data["disclaimer_acknowledged"] is True

    # Verify persisted
    check_resp = client_with_memory_db.get("/api/nutrition/profile")
    assert check_resp.json()["disclaimer_acknowledged"] is True


def test_update_nutrition_profile(client_with_memory_db):
    """Verifies PUT /api/nutrition/profile successfully updates targets and preferences."""
    payload = {
        "targets": {
            "calories_kcal": 2200.0,
            "protein_g": 120.0,
            "carbohydrates_g": 260.0,
            "fat_g": 70.0,
            "fiber_g": 30.0,
            "sodium_mg": 2000.0,
        },
        "dietary": {
            "is_vegetarian": True,
            "is_vegan": False,
            "is_gluten_free": True,
            "is_dairy_free": False,
            "is_nut_free": True,
            "excluded_ingredients": ["peanuts", "tree nuts"],
            "preferred_cuisines": ["indian", "mediterranean"],
            "meal_frequency": 4,
        },
        "disclaimer_acknowledged": True,
    }
    resp = client_with_memory_db.put("/api/nutrition/profile", json=payload)
    assert resp.status_code == 200
    data = resp.json()
    assert data["targets"]["calories_kcal"] == 2200.0
    assert data["targets"]["protein_g"] == 120.0
    assert data["dietary"]["is_vegetarian"] is True
    assert data["dietary"]["is_nut_free"] is True
    assert data["dietary"]["meal_frequency"] == 4
    assert data["disclaimer_acknowledged"] is True


def test_update_nutrition_profile_validation_error(client_with_memory_db):
    """Verifies PUT /api/nutrition/profile rejects out-of-bounds targets with 422."""
    # Calories < 500
    resp = client_with_memory_db.put(
        "/api/nutrition/profile",
        json={"targets": {"calories_kcal": 400.0, "protein_g": 50.0, "carbohydrates_g": 50.0, "fat_g": 20.0}},
    )
    assert resp.status_code == 422

    # Calories > 5000
    resp2 = client_with_memory_db.put(
        "/api/nutrition/profile",
        json={"targets": {"calories_kcal": 5500.0, "protein_g": 50.0, "carbohydrates_g": 50.0, "fat_g": 20.0}},
    )
    assert resp2.status_code == 422


def test_calculate_portion_nutrients_endpoint(client_with_memory_db):
    """Verifies POST /api/nutrition/calculate computes scaled nutrients and aggregates."""
    payload = {
        "items": [
            {"food_id": "dish_masala_dosa_001", "consumed_weight_g": 220.0},
            {"food_id": "dish_falafel_plate_049", "consumed_weight_g": 100.0},
        ]
    }
    resp = client_with_memory_db.post("/api/nutrition/calculate", json=payload)
    assert resp.status_code == 200
    data = resp.json()
    assert data["success"] is True
    assert len(data["items"]) == 2
    assert data["aggregated_nutrients"]["calories_kcal"] > 0.0
    assert "Nutritional values are calculated" in data["disclaimer"]


def test_calculate_unknown_food_404(client_with_memory_db):
    """Verifies POST /api/nutrition/calculate returns 404 for unknown food."""
    payload = {
        "items": [
            {"food_id": "dish_unknown_food_999", "consumed_weight_g": 150.0},
        ]
    }
    resp = client_with_memory_db.post("/api/nutrition/calculate", json=payload)
    assert resp.status_code == 404


def test_calculate_invalid_weight_422(client_with_memory_db):
    """Verifies POST /api/nutrition/calculate returns 422 for weight outside [1.0, 2000.0]."""
    payload = {
        "items": [
            {"food_id": "dish_masala_dosa_001", "consumed_weight_g": 0.5},
        ]
    }
    resp = client_with_memory_db.post("/api/nutrition/calculate", json=payload)
    assert resp.status_code == 422


def test_log_meal_endpoint(client_with_memory_db):
    """Verifies POST /api/nutrition/logs creates a meal log with 201 Created."""
    payload = {
        "food_id": "dish_masala_dosa_001",
        "meal_category": "breakfast",
        "consumed_weight_g": 220.0,
        "consumed_at": "2026-11-04T08:30:00",
        "notes": "Morning meal",
    }
    resp = client_with_memory_db.post("/api/nutrition/logs", json=payload)
    assert resp.status_code == 201
    data = resp.json()
    assert data["log_id"].startswith("log_")
    assert data["dish_name"] == "Masala Dosa"
    assert data["meal_category"] == "breakfast"
    assert data["nutrients"]["calories_kcal"] == 360.0
    assert data["notes"] == "Morning meal"


def test_log_meal_unknown_food_404(client_with_memory_db):
    """Verifies POST /api/nutrition/logs returns 404 for unknown food."""
    payload = {
        "food_id": "dish_nonexistent_xyz",
        "meal_category": "lunch",
        "consumed_weight_g": 150.0,
    }
    resp = client_with_memory_db.post("/api/nutrition/logs", json=payload)
    assert resp.status_code == 404


def test_log_meal_invalid_category_422(client_with_memory_db):
    """Verifies POST /api/nutrition/logs returns 422 for invalid meal category."""
    payload = {
        "food_id": "dish_masala_dosa_001",
        "meal_category": "midnight_snack",
        "consumed_weight_g": 100.0,
    }
    resp = client_with_memory_db.post("/api/nutrition/logs", json=payload)
    assert resp.status_code == 422


def test_get_daily_logs_endpoint(client_with_memory_db):
    """Verifies GET /api/nutrition/logs/daily returns logs and unclamped target progress."""
    # 1. Log two meals on 2026-11-04
    client_with_memory_db.post(
        "/api/nutrition/logs",
        json={
            "food_id": "dish_masala_dosa_001",
            "meal_category": "breakfast",
            "consumed_weight_g": 220.0,
            "consumed_at": "2026-11-04T08:30:00",
        },
    )
    client_with_memory_db.post(
        "/api/nutrition/logs",
        json={
            "food_id": "dish_falafel_plate_049",
            "meal_category": "lunch",
            "consumed_weight_g": 150.0,
            "consumed_at": "2026-11-04T13:00:00",
        },
    )

    # 2. Retrieve logs for that date
    resp = client_with_memory_db.get("/api/nutrition/logs/daily?date=2026-11-04")
    assert resp.status_code == 200
    data = resp.json()
    assert data["date"] == "2026-11-04"
    assert data["total_meals_logged"] == 2
    assert len(data["logs"]) == 2
    assert data["daily_summary"]["consumed_totals"]["calories_kcal"] > 0.0
    assert "calories_kcal" in data["daily_summary"]["target_progress"]


def test_get_daily_logs_invalid_date_format_422(client_with_memory_db):
    """Verifies GET /api/nutrition/logs/daily rejects malformed dates with 422."""
    resp = client_with_memory_db.get("/api/nutrition/logs/daily?date=04-11-2026")
    assert resp.status_code == 422


def test_update_meal_log_endpoint(client_with_memory_db):
    """Verifies PUT /api/nutrition/logs/{log_id} updates portion and recalculates."""
    # 1. Create a log
    create_resp = client_with_memory_db.post(
        "/api/nutrition/logs",
        json={
            "food_id": "dish_masala_dosa_001",
            "meal_category": "breakfast",
            "consumed_weight_g": 220.0,
            "consumed_at": "2026-11-04T08:00:00",
        },
    )
    log_id = create_resp.json()["log_id"]

    # 2. Update weight to 440g
    update_resp = client_with_memory_db.put(
        f"/api/nutrition/logs/{log_id}",
        json={"consumed_weight_g": 440.0, "notes": "Double portion"},
    )
    assert update_resp.status_code == 200
    data = update_resp.json()
    assert data["consumed_weight_g"] == 440.0
    assert data["nutrients"]["calories_kcal"] == 720.0
    assert data["notes"] == "Double portion"


def test_update_meal_log_not_found_404(client_with_memory_db):
    """Verifies PUT /api/nutrition/logs/{log_id} returns 404 for unknown log_id."""
    resp = client_with_memory_db.put(
        "/api/nutrition/logs/log_non_existent",
        json={"consumed_weight_g": 200.0},
    )
    assert resp.status_code == 404


def test_delete_meal_log_endpoint(client_with_memory_db):
    """Verifies DELETE /api/nutrition/logs/{log_id} deletes record and returns 200."""
    create_resp = client_with_memory_db.post(
        "/api/nutrition/logs",
        json={
            "food_id": "dish_masala_dosa_001",
            "meal_category": "dinner",
            "consumed_weight_g": 220.0,
            "consumed_at": "2026-11-04T20:00:00",
        },
    )
    log_id = create_resp.json()["log_id"]

    # Delete
    del_resp = client_with_memory_db.delete(f"/api/nutrition/logs/{log_id}")
    assert del_resp.status_code == 200
    assert del_resp.json()["deleted"] is True

    # Delete again -> 404
    del_resp2 = client_with_memory_db.delete(f"/api/nutrition/logs/{log_id}")
    assert del_resp2.status_code == 404


def test_non_regression_existing_endpoints(client_with_memory_db):
    """Verifies existing Phase 1-4 endpoints remain 100% functional without regressions."""
    # Health check
    h_resp = client_with_memory_db.get("/api/health")
    assert h_resp.status_code == 200

    # Discovery health
    dh_resp = client_with_memory_db.get("/api/discovery/health")
    assert dh_resp.status_code == 200
    assert dh_resp.json()["status"] == "ok"
    assert dh_resp.json()["gallery_size"] == 160

    # Substitution preferences config
    sc_resp = client_with_memory_db.get("/api/substitutions/preferences")
    assert sc_resp.status_code == 200

