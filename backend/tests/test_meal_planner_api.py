"""
backend/tests/test_meal_planner_api.py
======================================
Integration tests for Phase 5C Smart Meal Planning API endpoints:
  - POST   /api/nutrition/plan/generate
  - POST   /api/nutrition/plan/replace-item
  - POST   /api/nutrition/plans
  - GET    /api/nutrition/plans
  - GET    /api/nutrition/plans/{plan_id}
  - DELETE /api/nutrition/plans/{plan_id}
Using isolated in-memory SQLite database (:memory:) and TestClient with lifespan.
"""

from pathlib import Path
import sys

_ROOT_DIR = Path(__file__).resolve().parent.parent.parent
if str(_ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(_ROOT_DIR))

import pytest
from fastapi.testclient import TestClient

from backend.database.connection import DatabaseManager
from backend.database.repository import NutritionRepository
from backend.main import app
from backend.services.discovery_catalog_service import discovery_catalog_service
from backend.services.meal_planner_service import (
    MealPlannerService,
    get_meal_planner_service,
)
from backend.services.nutrition_calculator_service import nutrition_calculator_service
from backend.services.user_nutrition_service import (
    UserNutritionService,
    get_user_nutrition_service,
)


@pytest.fixture
def client_with_memory_db():
    """Overrides UserNutritionService & MealPlannerService with an isolated in-memory DB."""
    mem_db = DatabaseManager(db_path=":memory:")
    mem_db.initialize_schema()
    mem_repo = NutritionRepository(db=mem_db)
    isolated_user_service = UserNutritionService(
        repository=mem_repo,
        calculator=nutrition_calculator_service,
    )
    isolated_planner_service = MealPlannerService(
        catalog_service=discovery_catalog_service,
        calculator_service=nutrition_calculator_service,
        user_service=isolated_user_service,
        repository=mem_repo,
    )

    app.dependency_overrides[get_user_nutrition_service] = lambda: isolated_user_service
    app.dependency_overrides[get_meal_planner_service] = lambda: isolated_planner_service

    with TestClient(app) as client:
        yield client

    app.dependency_overrides.clear()
    mem_db.close()


# ---------------------------------------------------------------------------
# 1. Plan Generation Endpoints
# ---------------------------------------------------------------------------

def test_api_generate_plan_single_meal(client_with_memory_db):
    """Verifies POST /api/nutrition/plan/generate for single_meal horizon."""
    resp = client_with_memory_db.post(
        "/api/nutrition/plan/generate",
        json={"period": "single_meal", "meal_category": "lunch"},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["planning_period"] == "single_meal"
    assert data["total_slots"] == 1
    assert len(data["days"]) == 1
    assert data["days"][0]["slots"][0]["meal_category"] == "lunch"
    assert data["days"][0]["slots"][0]["dish"] is not None
    assert "Nutritional values are calculated" in data["disclaimer"]


def test_api_generate_plan_one_day(client_with_memory_db):
    """Verifies POST /api/nutrition/plan/generate for 1_day horizon."""
    resp = client_with_memory_db.post(
        "/api/nutrition/plan/generate",
        json={"period": "1_day"},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["planning_period"] == "1_day"
    assert data["total_slots"] >= 3
    assert data["daily_averages"]["calories_kcal"] > 0.0
    assert data["diversity_stats"]["unique_dishes_count"] > 0


def test_api_generate_plan_invalid_period_422(client_with_memory_db):
    """Verifies POST /api/nutrition/plan/generate rejects invalid planning periods with 422."""
    resp = client_with_memory_db.post(
        "/api/nutrition/plan/generate",
        json={"period": "invalid_horizon"},
    )
    assert resp.status_code == 422


# ---------------------------------------------------------------------------
# 2. Slot Replacement Endpoints
# ---------------------------------------------------------------------------

def test_api_replace_slot_item_success(client_with_memory_db):
    """Verifies POST /api/nutrition/plan/replace-item swaps dish with alternative."""
    # 1. Generate plan
    gen_resp = client_with_memory_db.post(
        "/api/nutrition/plan/generate",
        json={"period": "1_day"},
    )
    plan = gen_resp.json()
    lunch_slot = plan["days"][0]["slots"][1]
    curr_id = lunch_slot["dish"]["food_id"]

    # 2. Request replacement
    replace_resp = client_with_memory_db.post(
        "/api/nutrition/plan/replace-item",
        json={
            "slot_id": "day1_lunch",
            "current_food_id": curr_id,
            "existing_slots": plan["days"][0]["slots"],
        },
    )
    assert replace_resp.status_code == 200
    data = replace_resp.json()
    assert data["success"] is True
    assert data["slot_id"] == "day1_lunch"
    assert data["new_dish"]["food_id"] != curr_id
    assert data["recalculated_day_nutrients"]["calories_kcal"] > 0.0


def test_api_replace_slot_item_exhaustion_422(client_with_memory_db):
    """Verifies POST /api/nutrition/plan/replace-item returns 422 when candidate pool is exhausted."""
    # Provide impossible exclusion list eliminating all foods
    replace_resp = client_with_memory_db.post(
        "/api/nutrition/plan/replace-item",
        json={
            "slot_id": "day1_lunch",
            "current_food_id": "dish_masala_dosa_001",
            "custom_dietary": {
                "is_vegan": True,
                "is_gluten_free": True,
                "excluded_ingredients": [
                    "rice", "corn", "potato", "soy", "tofu", "beans",
                    "lentils", "salad", "greens", "flour", "oil", "salt",
                    "chickpeas", "tomato", "onion",
                ],
            },
        },
    )
    assert replace_resp.status_code == 422
    assert "No alternative dishes found" in replace_resp.json()["detail"]


# ---------------------------------------------------------------------------
# 3. Saved Plans Lifecycle Endpoints
# ---------------------------------------------------------------------------

def test_api_saved_plans_crud_lifecycle(client_with_memory_db):
    """Verifies POST, GET, and DELETE operations for /api/nutrition/plans."""
    # 1. Generate a plan
    gen_resp = client_with_memory_db.post(
        "/api/nutrition/plan/generate",
        json={"period": "3_day"},
    )
    plan_data = gen_resp.json()

    # 2. Save plan (POST /api/nutrition/plans)
    save_resp = client_with_memory_db.post(
        "/api/nutrition/plans",
        json={
            "plan_name": "Family Weekly Plan",
            "plan": plan_data,
        },
    )
    assert save_resp.status_code == 201
    save_meta = save_resp.json()
    plan_id = save_meta["plan_id"]
    assert save_meta["plan_name"] == "Family Weekly Plan"
    assert save_meta["planning_period"] == "3_day"

    # 3. List plans (GET /api/nutrition/plans)
    list_resp = client_with_memory_db.get("/api/nutrition/plans")
    assert list_resp.status_code == 200
    list_data = list_resp.json()
    assert list_data["total_saved"] >= 1
    assert any(p["plan_id"] == plan_id for p in list_data["plans"])

    # 4. Get plan by ID (GET /api/nutrition/plans/{plan_id})
    get_resp = client_with_memory_db.get(f"/api/nutrition/plans/{plan_id}")
    assert get_resp.status_code == 200
    retrieved = get_resp.json()
    assert retrieved["plan_id"] == plan_id
    assert retrieved["planning_period"] == "3_day"
    assert len(retrieved["days"]) == 3

    # 5. Delete plan (DELETE /api/nutrition/plans/{plan_id})
    del_resp = client_with_memory_db.delete(f"/api/nutrition/plans/{plan_id}")
    assert del_resp.status_code == 200
    assert del_resp.json()["deleted"] is True

    # 6. Get deleted plan returns 404
    get_del_resp = client_with_memory_db.get(f"/api/nutrition/plans/{plan_id}")
    assert get_del_resp.status_code == 404

    # 7. Delete non-existent plan returns 404
    del_del_resp = client_with_memory_db.delete(f"/api/nutrition/plans/{plan_id}")
    assert del_del_resp.status_code == 404
