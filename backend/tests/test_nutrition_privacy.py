"""
backend/tests/test_nutrition_privacy.py
========================================
Comprehensive test suite for Phase 5E Stage 6:
Data Export, Deletion & Privacy Management.

Covers 50 test cases:
  - JSON Export Tests (1-12)
  - CSV Export Tests (13-24)
  - Individual Log Deletion Tests (25-29)
  - Saved Plan Deletion & Decoupling Tests (30-35)
  - Profile Reset Tests (36-41)
  - Full User Data Deletion & ACID Tests (42-47)
  - Security, Privacy & Validation Tests (48-52)
"""

import csv
import io
import json
import sqlite3
from datetime import datetime, timezone
import pytest
from fastapi.testclient import TestClient

from backend.database.connection import DatabaseManager
from backend.database.repository import NutritionRepository
from backend.main import app
from backend.schemas.nutrition_intelligence import (
    DailyNutrientValues,
    DietaryPreferences,
    LogMealRequest,
    MealPlanDaySummary,
    MealPlanDishItem,
    MealPlanDiversityStats,
    MealPlanResponse,
    MealPlanSlot,
    NutritionTargets,
    UpdateProfileRequest,
)
from backend.services.discovery_catalog_service import discovery_catalog_service
from backend.services.meal_planner_service import MealPlannerService, get_meal_planner_service
from backend.services.nutrition_calculator_service import nutrition_calculator_service
from backend.services.user_nutrition_service import (
    DEFAULT_PROFILE_ID,
    UserNutritionService,
    get_user_nutrition_service,
)


@pytest.fixture
def privacy_setup():
    """Sets up an isolated in-memory DB, repository, and services."""
    mem_db = DatabaseManager(db_path=":memory:")
    mem_db.initialize_schema()
    mem_repo = NutritionRepository(db=mem_db)

    user_service = UserNutritionService(
        repository=mem_repo,
        calculator=nutrition_calculator_service,
    )
    user_service.get_or_create_profile(DEFAULT_PROFILE_ID)

    planner_service = MealPlannerService(
        repository=mem_repo,
        calculator_service=nutrition_calculator_service,
        catalog_service=discovery_catalog_service,
        user_service=user_service,
    )

    app.dependency_overrides[get_user_nutrition_service] = lambda: user_service
    app.dependency_overrides[get_meal_planner_service] = lambda: planner_service

    with TestClient(app) as client:
        yield {
            "client": client,
            "user_service": user_service,
            "planner_service": planner_service,
            "repo": mem_repo,
            "db": mem_db,
        }

    app.dependency_overrides.clear()
    mem_db.close()


def _seed_test_data(setup):
    """Seeds profile, meal logs, and a saved plan for export/deletion tests."""
    user_service = setup["user_service"]
    planner_service = setup["planner_service"]
    repo = setup["repo"]

    # 1. Update profile
    user_service.update_profile(
        UpdateProfileRequest(
            targets=NutritionTargets(
                calories_kcal=2200,
                protein_g=130,
                carbs_g=260,
                fat_g=70,
                fiber_g=32,
                sodium_mg=2100,
            ),
            dietary=DietaryPreferences(
                is_vegetarian=True,
                excluded_ingredients=["peanuts"],
            ),
            preferred_meal_categories=["breakfast", "lunch"],
            nutrition_goals=["muscle_gain"],
            disclaimer_acknowledged=True,
        ),
        profile_id=DEFAULT_PROFILE_ID,
    )

    # 2. Seed saved meal plan
    dish_item = MealPlanDishItem(
        food_id="dish_masala_dosa_001",
        name="Masala Dosa",
        cuisine="South Indian",
        category="main_course",
        meal_type="breakfast",
        portion_weight_g=200.0,
        reference_portion_g=200.0,
        nutrients=DailyNutrientValues(
            calories_kcal=350.0,
            protein_g=8.0,
            carbohydrates_g=55.0,
            fat_g=12.0,
            fiber_g=4.0,
            sodium_mg=450.0,
        ),
        score=60.0,
    )

    slot1 = MealPlanSlot(
        slot_id="slot_seed_1",
        day_number=1,
        meal_category="breakfast",
        target_calories_kcal=350.0,
        dish=dish_item,
    )

    day1 = MealPlanDaySummary(
        day_number=1,
        slots=[slot1],
        total_nutrients=dish_item.nutrients,
    )

    plan_resp = MealPlanResponse(
        plan_id="plan_privacy_test_01",
        plan_name="Privacy Test Meal Plan",
        planning_period="1_day",
        total_slots=1,
        days=[day1],
        plan_nutrition_summary=day1.total_nutrients,
        daily_averages=day1.total_nutrients,
        diversity_stats=MealPlanDiversityStats(
            unique_dishes_count=1,
            unique_cuisines_count=1,
            cuisines_distribution={"South Indian": 1},
            repetition_count=0,
        ),
        disclaimer="Standard test disclaimer",
        created_at="2026-11-05T08:00:00Z",
    )
    planner_service.save_plan(plan_resp, plan_name="Privacy Test Meal Plan")

    # 3. Seed meal logs (one linked to plan, one with measured zeros & unassayed null fiber)
    user_service.log_meal(
        LogMealRequest(
            food_id="dish_masala_dosa_001",
            meal_category="breakfast",
            consumed_weight_g=200.0,
            consumed_at="2026-11-05T08:30:00Z",
            notes="Morning breakfast, with chutney",
            plan_id="plan_privacy_test_01",
            slot_id="slot_seed_1",
        ),
        profile_id=DEFAULT_PROFILE_ID,
    )

    repo.create_meal_log({
        "log_id": "log_seed_tea_002",
        "profile_id": DEFAULT_PROFILE_ID,
        "food_id": "dish_green_tea_002",
        "dish_name": "Pure Green Tea",
        "meal_category": "snack",
        "consumed_weight_g": 250.0,
        "reference_portion_g": 250.0,
        "consumed_at": "2026-11-05T10:30:00Z",
        "notes": 'Zero calorie drink: "refreshing, soothing"',
        "calories_kcal": 0.0,
        "protein_g": 0.0,
        "carbohydrates_g": 0.0,
        "fat_g": 0.0,
        "fiber_g": None,  # Explicit unassayed null
        "sodium_mg": 0.0,
        "nutrition_provenance": "verified_reference_match",
        "plan_id": None,
        "slot_id": None,
        "created_at": "2026-11-05T10:30:00Z",
        "updated_at": "2026-11-05T10:30:00Z",
    })


# ============================================================================
# 1. JSON EXPORT TESTS (1-12)
# ============================================================================

def test_01_json_export_full_snapshot_success(privacy_setup):
    """Test 1: Full JSON export returns 200 and expected root structure."""
    _seed_test_data(privacy_setup)
    client = privacy_setup["client"]

    response = client.get("/api/nutrition/privacy/export?format=json")
    assert response.status_code == 200
    assert "application/json" in response.headers["content-type"]
    data = response.json()

    assert "export_metadata" in data
    assert "profile" in data
    assert "meal_logs" in data
    assert "saved_meal_plans" in data
    assert "nutrition_analytics" in data
    assert "data_dictionary" in data
    assert "export_warnings" in data


def test_02_json_export_alias_endpoint(privacy_setup):
    """Test 2: GET /api/nutrition/export alias returns identical 200."""
    _seed_test_data(privacy_setup)
    client = privacy_setup["client"]

    response = client.get("/api/nutrition/export?format=json")
    assert response.status_code == 200
    data = response.json()
    assert data["export_metadata"]["profile_id"] == DEFAULT_PROFILE_ID


def test_03_json_export_profile_only(privacy_setup):
    """Test 3: Profile-only export includes profile and sets other sections to null."""
    _seed_test_data(privacy_setup)
    client = privacy_setup["client"]

    response = client.get(
        "/api/nutrition/privacy/export?format=json&include_profile=true&include_meal_logs=false&include_saved_plans=false&include_analytics=false"
    )
    assert response.status_code == 200
    data = response.json()
    assert data["profile"] is not None
    assert data["profile"]["targets"]["calories_kcal"] == 2200
    assert data["meal_logs"] is None
    assert data["saved_meal_plans"] is None
    assert data["nutrition_analytics"] is None
    assert data["export_metadata"]["included_sections"] == ["profile"]


def test_04_json_export_logs_only(privacy_setup):
    """Test 4: Logs-only export populates meal_logs and omits profile."""
    _seed_test_data(privacy_setup)
    client = privacy_setup["client"]

    response = client.get(
        "/api/nutrition/privacy/export?format=json&include_profile=false&include_meal_logs=true&include_saved_plans=false&include_analytics=false"
    )
    assert response.status_code == 200
    data = response.json()
    assert data["profile"] is None
    assert data["meal_logs"] is not None
    assert len(data["meal_logs"]) == 2
    assert data["saved_meal_plans"] is None


def test_05_json_export_saved_plans_only(privacy_setup):
    """Test 5: Plans-only export populates saved_meal_plans."""
    _seed_test_data(privacy_setup)
    client = privacy_setup["client"]

    response = client.get(
        "/api/nutrition/privacy/export?format=json&include_profile=false&include_meal_logs=false&include_saved_plans=true&include_analytics=false"
    )
    assert response.status_code == 200
    data = response.json()
    assert data["profile"] is None
    assert data["meal_logs"] is None
    assert data["saved_meal_plans"] is not None
    assert len(data["saved_meal_plans"]) == 1
    assert data["saved_meal_plans"][0]["plan_id"] == "plan_privacy_test_01"


def test_06_json_export_analytics_included(privacy_setup):
    """Test 6: Analytics section is populated when include_analytics=true."""
    _seed_test_data(privacy_setup)
    client = privacy_setup["client"]

    response = client.get("/api/nutrition/privacy/export?format=json&include_analytics=true")
    assert response.status_code == 200
    data = response.json()
    assert data["nutrition_analytics"] is not None
    assert "daily_breakdown" in data["nutrition_analytics"]


def test_07_json_export_analytics_omitted(privacy_setup):
    """Test 7: Analytics section is null when include_analytics=false."""
    _seed_test_data(privacy_setup)
    client = privacy_setup["client"]

    response = client.get("/api/nutrition/privacy/export?format=json&include_analytics=false")
    assert response.status_code == 200
    data = response.json()
    assert data["nutrition_analytics"] is None


def test_08_json_export_metadata_accuracy(privacy_setup):
    """Test 8: Export metadata accurately reports record counts and UTC timestamp."""
    _seed_test_data(privacy_setup)
    client = privacy_setup["client"]

    response = client.get("/api/nutrition/privacy/export?format=json")
    meta = response.json()["export_metadata"]
    assert meta["format"] == "json"
    assert meta["schema_version"].startswith("1.0")
    assert meta["application"] == "FoodVision AI"
    assert meta["record_counts"]["meal_logs"] == 2
    assert meta["record_counts"]["saved_meal_plans"] == 1
    assert "T" in meta["export_timestamp_utc"]


def test_09_json_export_data_dictionary_present(privacy_setup):
    """Test 9: Data dictionary explains field names and provenance."""
    client = privacy_setup["client"]
    response = client.get("/api/nutrition/privacy/export?format=json")
    dict_map = response.json()["data_dictionary"]
    assert "calories_kcal" in dict_map
    assert "nutrition_provenance" in dict_map


def test_10_json_export_empty_database_graceful(privacy_setup):
    """Test 10: Exporting from an empty database returns empty lists with 0 counts."""
    client = privacy_setup["client"]
    response = client.get("/api/nutrition/privacy/export?format=json")
    assert response.status_code == 200
    data = response.json()
    assert len(data["meal_logs"]) == 0
    assert len(data["saved_meal_plans"]) == 0
    assert data["export_metadata"]["record_counts"]["meal_logs"] == 0


def test_11_json_export_preserves_null_values(privacy_setup):
    """Test 11: Unassayed nutrient in JSON export serializes as explicit null."""
    _seed_test_data(privacy_setup)
    client = privacy_setup["client"]
    response = client.get("/api/nutrition/privacy/export?format=json")
    logs = response.json()["meal_logs"]
    green_tea = next(l for l in logs if l["dish_name"] == "Pure Green Tea")
    assert green_tea["nutrients"]["calories_kcal"] == 0.0  # Measured zero
    assert green_tea["nutrients"]["fiber_g"] is None  # Unassayed null


def test_12_json_export_content_disposition_header(privacy_setup):
    """Test 12: JSON export returns attachment header with valid filename."""
    client = privacy_setup["client"]
    response = client.get("/api/nutrition/privacy/export?format=json")
    cd = response.headers.get("content-disposition", "")
    assert "attachment" in cd
    assert "foodvision_nutrition_export_" in cd


# ============================================================================
# 2. CSV EXPORT TESTS (13-24)
# ============================================================================

def test_13_csv_export_meal_logs_mime_and_header(privacy_setup):
    """Test 13: CSV meal logs returns text/csv with correct RFC 4180 headers."""
    _seed_test_data(privacy_setup)
    client = privacy_setup["client"]

    response = client.get("/api/nutrition/privacy/export?format=csv&section=meal_logs")
    assert response.status_code == 200
    assert "text/csv" in response.headers["content-type"]
    assert "foodvision_meal_logs" in response.headers.get("content-disposition", "")

    reader = csv.reader(io.StringIO(response.text))
    header = next(reader)
    expected_cols = [
        "log_id",
        "food_id",
        "dish_name",
        "meal_category",
        "consumed_weight_g",
        "reference_portion_g",
        "consumed_at",
        "notes",
        "calories_kcal",
        "protein_g",
        "carbohydrates_g",
        "fat_g",
        "fiber_g",
        "sodium_mg",
        "nutrition_provenance",
        "plan_id",
        "slot_id",
    ]
    for col in expected_cols:
        assert col in header


def test_14_csv_export_null_vs_zero_distinction(privacy_setup):
    """Test 14: In CSV, measured 0.0 is '0.0' while unassayed None is empty string ''."""
    _seed_test_data(privacy_setup)
    client = privacy_setup["client"]

    response = client.get("/api/nutrition/privacy/export?format=csv&section=meal_logs")
    reader = csv.DictReader(io.StringIO(response.text))
    rows = list(reader)
    tea_row = next(r for r in rows if r["dish_name"] == "Pure Green Tea")

    # Measured zero
    assert tea_row["calories_kcal"] == "0.0"
    assert tea_row["protein_g"] == "0.0"
    # Unassayed nutrient
    assert tea_row["fiber_g"] == ""


def test_15_csv_export_rfc4180_escaping(privacy_setup):
    """Test 15: RFC 4180 escaping for quotes and commas in notes."""
    _seed_test_data(privacy_setup)
    client = privacy_setup["client"]

    response = client.get("/api/nutrition/privacy/export?format=csv&section=meal_logs")
    reader = csv.DictReader(io.StringIO(response.text))
    rows = list(reader)
    tea_row = next(r for r in rows if r["dish_name"] == "Pure Green Tea")
    assert tea_row["notes"] == 'Zero calorie drink: "refreshing, soothing"'


def test_16_csv_export_saved_plans_section(privacy_setup):
    """Test 16: CSV export of saved_plans returns plan rows and planned dishes."""
    _seed_test_data(privacy_setup)
    client = privacy_setup["client"]

    response = client.get("/api/nutrition/privacy/export?format=csv&section=saved_plans")
    assert response.status_code == 200
    reader = csv.DictReader(io.StringIO(response.text))
    rows = list(reader)
    assert len(rows) >= 1
    assert rows[0]["plan_id"] == "plan_privacy_test_01"
    assert rows[0]["plan_name"] == "Privacy Test Meal Plan"


def test_17_csv_export_profile_section(privacy_setup):
    """Test 17: CSV export of profile returns profile settings row."""
    _seed_test_data(privacy_setup)
    client = privacy_setup["client"]

    response = client.get("/api/nutrition/privacy/export?format=csv&section=profile")
    assert response.status_code == 200
    reader = csv.DictReader(io.StringIO(response.text))
    rows = list(reader)
    assert len(rows) == 1
    assert rows[0]["profile_id"] == DEFAULT_PROFILE_ID
    assert rows[0]["calories_target"] == "2200.0"
    assert rows[0]["is_vegetarian"] == "1"


def test_18_csv_export_default_section_is_meal_logs(privacy_setup):
    """Test 18: Omitting section query param when format=csv defaults to meal_logs."""
    _seed_test_data(privacy_setup)
    client = privacy_setup["client"]

    response = client.get("/api/nutrition/privacy/export?format=csv")
    assert response.status_code == 200
    assert "foodvision_meal_logs" in response.headers.get("content-disposition", "")


def test_19_csv_export_invalid_section_rejected(privacy_setup):
    """Test 19: Requesting an unknown CSV section returns 422 Unprocessable Entity."""
    client = privacy_setup["client"]
    response = client.get("/api/nutrition/privacy/export?format=csv&section=invalid_section")
    assert response.status_code == 422


def test_20_csv_export_empty_logs_returns_header_only(privacy_setup):
    """Test 20: CSV export with no logs returns single header row without errors."""
    client = privacy_setup["client"]
    response = client.get("/api/nutrition/privacy/export?format=csv&section=meal_logs")
    assert response.status_code == 200
    reader = list(csv.reader(io.StringIO(response.text)))
    assert len(reader) == 1  # Only header


def test_21_csv_export_empty_saved_plans_returns_header_only(privacy_setup):
    """Test 21: CSV export with no saved plans returns single header row."""
    client = privacy_setup["client"]
    response = client.get("/api/nutrition/privacy/export?format=csv&section=saved_plans")
    assert response.status_code == 200
    reader = list(csv.reader(io.StringIO(response.text)))
    assert len(reader) == 1


def test_22_csv_export_preserves_unicode_dish_names(privacy_setup):
    """Test 22: CSV export preserves UTF-8 characters properly."""
    repo = privacy_setup["repo"]
    repo.create_meal_log({
        "log_id": "log_unicode_test_003",
        "profile_id": DEFAULT_PROFILE_ID,
        "food_id": "dish_unicode_003",
        "dish_name": "Crème Brûlée & Matcha 抹茶",
        "meal_category": "snack",
        "consumed_weight_g": 120.0,
        "reference_portion_g": 100.0,
        "consumed_at": "2026-11-05T15:00:00Z",
        "notes": "Unicode test: café, résumé, 🍣",
        "calories_kcal": 280.0,
        "protein_g": 4.0,
        "carbohydrates_g": 30.0,
        "fat_g": 16.0,
        "fiber_g": 1.0,
        "sodium_mg": 50.0,
        "nutrition_provenance": "verified_reference_match",
        "plan_id": None,
        "slot_id": None,
        "created_at": "2026-11-05T15:00:00Z",
        "updated_at": "2026-11-05T15:00:00Z",
    })

    client = privacy_setup["client"]
    response = client.get("/api/nutrition/privacy/export?format=csv&section=meal_logs")
    assert "Crème Brûlée & Matcha 抹茶" in response.text
    assert "🍣" in response.text


def test_23_csv_export_single_table_boundary(privacy_setup):
    """Test 23: CSV export does not mix multiple relational schemas in one file."""
    _seed_test_data(privacy_setup)
    client = privacy_setup["client"]
    response = client.get("/api/nutrition/privacy/export?format=csv&section=meal_logs")
    reader = csv.reader(io.StringIO(response.text))
    header = next(reader)
    # Ensure profile columns are not leaking into meal_logs
    assert "dietary_restrictions" not in header
    assert "disclaimer_acknowledged" not in header


def test_24_csv_export_via_alias_endpoint(privacy_setup):
    """Test 24: CSV export works via alias endpoint /api/nutrition/export."""
    _seed_test_data(privacy_setup)
    client = privacy_setup["client"]
    response = client.get("/api/nutrition/export?format=csv&section=meal_logs")
    assert response.status_code == 200
    assert "text/csv" in response.headers["content-type"]


# ============================================================================
# 3. INDIVIDUAL LOG DELETION TESTS (25-29)
# ============================================================================

def test_25_delete_single_meal_log_success(privacy_setup):
    """Test 25: Deleting an existing meal log returns 200 and success."""
    _seed_test_data(privacy_setup)
    user_service = privacy_setup["user_service"]
    client = privacy_setup["client"]

    logs = user_service.get_meal_history(DEFAULT_PROFILE_ID).items
    log_to_delete = logs[0]

    response = client.delete(f"/api/nutrition/logs/{log_to_delete.log_id}")
    assert response.status_code == 200
    assert response.json()["success"] is True

    remaining = user_service.get_meal_history(DEFAULT_PROFILE_ID).items
    assert len(remaining) == 1
    assert remaining[0].log_id != log_to_delete.log_id


def test_26_delete_meal_log_preserves_other_logs(privacy_setup):
    """Test 26: Deleting log 1 does not alter nutrient totals of log 2."""
    _seed_test_data(privacy_setup)
    user_service = privacy_setup["user_service"]
    client = privacy_setup["client"]

    logs = user_service.get_meal_history(DEFAULT_PROFILE_ID).items
    dosa_log = next(l for l in logs if l.dish_name == "Masala Dosa")
    tea_log = next(l for l in logs if l.dish_name == "Pure Green Tea")

    client.delete(f"/api/nutrition/logs/{dosa_log.log_id}")
    remaining_tea = user_service.get_meal_history(DEFAULT_PROFILE_ID).items[0]

    assert remaining_tea.log_id == tea_log.log_id
    assert remaining_tea.dish_name == "Pure Green Tea"
    assert remaining_tea.nutrients.calories_kcal == 0.0


def test_27_delete_meal_log_preserves_saved_plan(privacy_setup):
    """Test 27: Deleting a plan-linked meal log leaves the saved meal plan intact."""
    _seed_test_data(privacy_setup)
    user_service = privacy_setup["user_service"]
    planner_service = privacy_setup["planner_service"]
    client = privacy_setup["client"]

    logs = user_service.get_meal_history(DEFAULT_PROFILE_ID).items
    dosa_log = next(l for l in logs if l.plan_id is not None)

    client.delete(f"/api/nutrition/logs/{dosa_log.log_id}")
    saved_plans = planner_service.list_saved_plans(DEFAULT_PROFILE_ID).plans
    assert len(saved_plans) == 1
    assert saved_plans[0].plan_id == "plan_privacy_test_01"


def test_28_delete_non_existent_meal_log_404(privacy_setup):
    """Test 28: Attempting to delete a non-existent log returns 404."""
    client = privacy_setup["client"]
    response = client.delete("/api/nutrition/logs/non_existent_log_id")
    assert response.status_code == 404


def test_29_repeated_delete_meal_log_404(privacy_setup):
    """Test 29: Repeating deletion of already deleted log returns 404."""
    _seed_test_data(privacy_setup)
    user_service = privacy_setup["user_service"]
    client = privacy_setup["client"]

    logs = user_service.get_meal_history(DEFAULT_PROFILE_ID).items
    log_id = logs[0].log_id

    # First delete
    res1 = client.delete(f"/api/nutrition/logs/{log_id}")
    assert res1.status_code == 200

    # Second delete
    res2 = client.delete(f"/api/nutrition/logs/{log_id}")
    assert res2.status_code == 404


# ============================================================================
# 4. SAVED PLAN DELETION & DECOUPLING TESTS (30-35)
# ============================================================================

def test_30_delete_saved_meal_plan_success(privacy_setup):
    """Test 30: Deleting a saved meal plan removes it from saved_meal_plans table."""
    _seed_test_data(privacy_setup)
    planner_service = privacy_setup["planner_service"]
    client = privacy_setup["client"]

    response = client.delete("/api/nutrition/plans/plan_privacy_test_01")
    assert response.status_code == 200
    assert response.json()["success"] is True

    plans = planner_service.list_saved_plans(DEFAULT_PROFILE_ID).plans
    assert len(plans) == 0


def test_31_delete_saved_plan_decouples_logs_plan_id_null(privacy_setup):
    """Test 31: Deleting a saved plan decouples associated logs (plan_id = NULL)."""
    _seed_test_data(privacy_setup)
    user_service = privacy_setup["user_service"]
    client = privacy_setup["client"]

    # Before deletion, one log has plan_id = plan_privacy_test_01
    logs_before = user_service.get_meal_history(DEFAULT_PROFILE_ID).items
    assert any(l.plan_id == "plan_privacy_test_01" for l in logs_before)

    client.delete("/api/nutrition/plans/plan_privacy_test_01")

    # After deletion, all logs must have plan_id = NULL
    logs_after = user_service.get_meal_history(DEFAULT_PROFILE_ID).items
    assert len(logs_after) == 2
    for log in logs_after:
        assert log.plan_id is None
        assert log.slot_id is None


def test_32_delete_saved_plan_preserves_all_consumed_nutrition(privacy_setup):
    """Test 32: Core invariant: deleting a template never deletes consumed nutrition."""
    _seed_test_data(privacy_setup)
    user_service = privacy_setup["user_service"]
    client = privacy_setup["client"]

    client.delete("/api/nutrition/plans/plan_privacy_test_01")

    logs = user_service.get_meal_history(DEFAULT_PROFILE_ID).items
    dosa = next(l for l in logs if l.dish_name == "Masala Dosa")
    assert dosa.nutrients.calories_kcal > 0.0
    assert dosa.nutrients.protein_g > 0.0
    assert dosa.nutrients.carbohydrates_g > 0.0
    assert dosa.consumed_weight_g == 200.0


def test_33_delete_saved_plan_inventory_reflects_reduction(privacy_setup):
    """Test 33: Inventory accurately drops plans count to 0 while logs count remains 2."""
    _seed_test_data(privacy_setup)
    client = privacy_setup["client"]

    client.delete("/api/nutrition/plans/plan_privacy_test_01")

    inv_resp = client.get("/api/nutrition/privacy/inventory")
    assert inv_resp.status_code == 200
    items = {item["category"]: item["record_count"] for item in inv_resp.json()["items"]}
    assert items["saved_meal_plans"] == 0
    assert items["meal_logs"] == 2


def test_34_delete_non_existent_saved_plan_404(privacy_setup):
    """Test 34: Deleting a non-existent saved plan returns 404."""
    client = privacy_setup["client"]
    response = client.delete("/api/nutrition/plans/non_existent_plan_id")
    assert response.status_code == 404


def test_35_delete_saved_plan_profile_isolation(privacy_setup):
    """Test 35: Deleting a plan for default_user does not delete plan for other_user."""
    repo = privacy_setup["repo"]
    client = privacy_setup["client"]

    _seed_test_data(privacy_setup)

    dish_other = MealPlanDishItem(
        food_id="dish_other_001",
        name="Other Dish",
        cuisine="Indian",
        category="main_course",
        meal_type="lunch",
        portion_weight_g=100.0,
        reference_portion_g=100.0,
        nutrients=DailyNutrientValues(
            calories_kcal=100.0, protein_g=5.0, carbohydrates_g=10.0, fat_g=2.0
        ),
        score=50.0,
    )
    slot_other = MealPlanSlot(
        slot_id="slot_other_1",
        day_number=1,
        meal_category="lunch",
        target_calories_kcal=100.0,
        dish=dish_other,
    )
    day_other = MealPlanDaySummary(day_number=1, slots=[slot_other], total_nutrients=dish_other.nutrients)
    plan_other = MealPlanResponse(
        plan_id="plan_other_user_99",
        plan_name="Other User Plan",
        planning_period="1_day",
        total_slots=1,
        days=[day_other],
        plan_nutrition_summary=day_other.total_nutrients,
        daily_averages=day_other.total_nutrients,
        diversity_stats=MealPlanDiversityStats(
            unique_dishes_count=1,
            unique_cuisines_count=1,
            cuisines_distribution={"Indian": 1},
            repetition_count=0,
        ),
        disclaimer="",
        created_at="2026-11-05T09:00:00Z",
    )
    # Create other_user profile to satisfy foreign key constraint
    user_service = privacy_setup["user_service"]
    user_service.get_or_create_profile("other_user")
    repo.create_saved_meal_plan({
        "plan_id": "plan_other_user_99",
        "profile_id": "other_user",
        "plan_name": "Other User Plan",
        "planning_period": "1_day",
        "plan_data_json": json.dumps(plan_other.model_dump()),
        "created_at": "2026-11-05T09:00:00Z",
        "updated_at": "2026-11-05T09:00:00Z",
    })

    # Delete default_user's plan
    client.delete("/api/nutrition/plans/plan_privacy_test_01")

    # Verify other_user's plan is intact
    other_plans = repo.list_saved_meal_plans("other_user")
    assert len(other_plans) == 1
    assert other_plans[0]["plan_id"] == "plan_other_user_99"


# ============================================================================
# 5. PROFILE RESET TESTS (36-41)
# ============================================================================

def test_36_reset_profile_success_and_defaults(privacy_setup):
    """Test 36: Resetting profile restores targets to documented baseline defaults."""
    _seed_test_data(privacy_setup)
    client = privacy_setup["client"]

    response = client.post("/api/nutrition/privacy/reset-profile")
    assert response.status_code == 200
    data = response.json()
    assert data["success"] is True

    profile = data["profile"]
    assert profile["targets"]["calories_kcal"] == 2000.0
    assert profile["targets"]["protein_g"] == 100.0
    assert profile["targets"]["carbohydrates_g"] == 250.0
    assert profile["targets"]["fat_g"] == 65.0
    assert profile["targets"]["fiber_g"] == 28.0
    assert profile["targets"]["sodium_mg"] == 2300.0


def test_37_reset_profile_clears_dietary_and_goals(privacy_setup):
    """Test 37: Profile reset clears dietary restrictions, categories, and goals."""
    _seed_test_data(privacy_setup)
    client = privacy_setup["client"]

    response = client.post("/api/nutrition/privacy/reset-profile")
    profile = response.json()["profile"]

    assert profile["dietary"]["is_vegetarian"] is False
    assert profile["dietary"]["excluded_ingredients"] == []
    assert profile["preferred_meal_categories"] == []
    assert profile["nutrition_goals"] == []


def test_38_reset_profile_resets_disclaimer_to_false(privacy_setup):
    """Test 38: Profile reset sets disclaimer_acknowledged = False."""
    _seed_test_data(privacy_setup)
    client = privacy_setup["client"]

    response = client.post("/api/nutrition/privacy/reset-profile")
    profile = response.json()["profile"]
    assert profile["disclaimer_acknowledged"] is False


def test_39_reset_profile_preserves_meal_logs(privacy_setup):
    """Test 39: Resetting profile does not delete or modify meal history logs."""
    _seed_test_data(privacy_setup)
    user_service = privacy_setup["user_service"]
    client = privacy_setup["client"]

    client.post("/api/nutrition/privacy/reset-profile")

    logs = user_service.get_meal_history(DEFAULT_PROFILE_ID).items
    assert len(logs) == 2
    assert logs[0].dish_name == "Pure Green Tea"
    assert logs[1].dish_name == "Masala Dosa"


def test_40_reset_profile_preserves_saved_plans(privacy_setup):
    """Test 40: Resetting profile does not delete saved meal plans."""
    _seed_test_data(privacy_setup)
    planner_service = privacy_setup["planner_service"]
    client = privacy_setup["client"]

    client.post("/api/nutrition/privacy/reset-profile")

    plans = planner_service.list_saved_plans(DEFAULT_PROFILE_ID).plans
    assert len(plans) == 1
    assert plans[0].plan_id == "plan_privacy_test_01"


def test_41_reset_profile_persists_in_database(privacy_setup):
    """Test 41: Fresh fetch from database reflects reset values."""
    _seed_test_data(privacy_setup)
    user_service = privacy_setup["user_service"]
    client = privacy_setup["client"]

    client.post("/api/nutrition/privacy/reset-profile")

    fresh_profile = user_service.get_or_create_profile(DEFAULT_PROFILE_ID)
    assert fresh_profile.targets.calories_kcal == 2000.0
    assert fresh_profile.disclaimer_acknowledged is False


# ============================================================================
# 6. FULL USER DATA DELETION & ACID TESTS (42-47)
# ============================================================================

def test_42_delete_all_user_data_exact_confirmation(privacy_setup):
    """Test 42: Deleting all user data with exact phrase succeeds."""
    _seed_test_data(privacy_setup)
    client = privacy_setup["client"]

    response = client.request(
        "DELETE",
        "/api/nutrition/privacy/user-data",
        json={"confirmation_phrase": "DELETE MY FOODVISION DATA"},
    )
    assert response.status_code == 200
    data = response.json()
    assert data["success"] is True
    assert data["meal_logs_deleted"] == 2
    assert data["saved_plans_deleted"] == 1
    assert data["profile_reset"] is True
    assert data["personal_records_remaining"] == 0


def test_43_delete_all_user_data_purges_meal_logs(privacy_setup):
    """Test 43: All meal logs for target profile are deleted while other profiles remain untouched."""
    _seed_test_data(privacy_setup)
    user_service = privacy_setup["user_service"]
    repo = privacy_setup["repo"]
    client = privacy_setup["client"]

    # Seed isolated log for other_user
    user_service.get_or_create_profile("other_user")
    other_log_id = repo.create_meal_log({
        "log_id": "log_other_user_iso_01",
        "profile_id": "other_user",
        "food_id": "dish_salad_001",
        "dish_name": "Garden Salad",
        "meal_category": "lunch",
        "consumed_weight_g": 150.0,
        "reference_portion_g": 150.0,
        "consumed_at": "2026-11-05T12:00:00Z",
        "notes": "",
        "calories_kcal": 100.0,
        "protein_g": 3.0,
        "carbohydrates_g": 15.0,
        "fat_g": 2.0,
        "fiber_g": 4.0,
        "sodium_mg": 200.0,
        "nutrition_provenance": "verified_reference_match",
        "plan_id": None,
        "slot_id": None,
        "created_at": "2026-11-05T12:00:00Z",
        "updated_at": "2026-11-05T12:00:00Z",
    })

    client.request(
        "DELETE",
        "/api/nutrition/privacy/user-data",
        json={"confirmation_phrase": "DELETE MY FOODVISION DATA"},
    )

    history = user_service.get_meal_history(DEFAULT_PROFILE_ID)
    assert len(history.items) == 0
    assert history.total_count == 0

    # Verify other_user log is completely preserved (cross-profile isolation)
    other_history = user_service.get_meal_history("other_user")
    assert len(other_history.items) == 1
    assert other_history.items[0].log_id == "log_other_user_iso_01"


def test_44_delete_all_user_data_purges_saved_plans(privacy_setup):
    """Test 44: All saved meal plans are deleted and count becomes 0."""
    _seed_test_data(privacy_setup)
    planner_service = privacy_setup["planner_service"]
    client = privacy_setup["client"]

    client.request(
        "DELETE",
        "/api/nutrition/privacy/user-data",
        json={"confirmation_phrase": "DELETE MY FOODVISION DATA"},
    )

    plans = planner_service.list_saved_plans(DEFAULT_PROFILE_ID).plans
    assert len(plans) == 0


def test_45_delete_all_user_data_resets_profile_and_disclaimer(privacy_setup):
    """Test 45: Full purge resets profile to default and unacknowledges disclaimer."""
    _seed_test_data(privacy_setup)
    user_service = privacy_setup["user_service"]
    client = privacy_setup["client"]

    client.request(
        "DELETE",
        "/api/nutrition/privacy/user-data",
        json={"confirmation_phrase": "DELETE MY FOODVISION DATA"},
    )

    prof = user_service.get_or_create_profile(DEFAULT_PROFILE_ID)
    assert prof.targets.calories_kcal == 2000.0
    assert prof.disclaimer_acknowledged is False
    assert prof.dietary.is_vegetarian is False
    assert prof.dietary.excluded_ingredients == []


def test_46_delete_all_user_data_inventory_reflects_complete_purge(privacy_setup):
    """Test 46: Storage inventory reports total_user_records = 0 after deletion."""
    _seed_test_data(privacy_setup)
    client = privacy_setup["client"]

    client.request(
        "DELETE",
        "/api/nutrition/privacy/user-data",
        json={"confirmation_phrase": "DELETE MY FOODVISION DATA"},
    )

    inv = client.get("/api/nutrition/privacy/inventory").json()
    items = {i["category"]: i["record_count"] for i in inv["items"]}
    assert items["meal_logs"] == 0
    assert items["saved_meal_plans"] == 0
    assert inv["total_user_records"] == 1  # 1 reset baseline profile


def test_47_delete_all_user_data_atomic_transaction(privacy_setup):
    """Test 47: ACID transactional integrity and deliberate failure rollback verification."""
    repo = privacy_setup["repo"]
    user_service = privacy_setup["user_service"]
    _seed_test_data(privacy_setup)

    # 1. Deliberately induce mid-transaction failure after DELETE statements have begun
    orig_create_conn = repo._db._create_connection

    class FailingConnectionProxy:
        def __init__(self, conn):
            self._real_conn = conn

        def cursor(self):
            real_cursor = self._real_conn.cursor()

            class CursorProxy:
                def __init__(self, cur):
                    self._cur = cur

                def execute(self, sql, *args, **kwargs):
                    if "UPDATE user_profiles" in sql:
                        # Deliberately fail after DELETE FROM meal_logs and DELETE FROM saved_meal_plans execute
                        raise sqlite3.OperationalError("Simulated mid-transaction database crash")
                    return self._cur.execute(sql, *args, **kwargs)

                def fetchone(self):
                    return self._cur.fetchone()

                def fetchall(self):
                    return self._cur.fetchall()

                @property
                def rowcount(self):
                    return self._cur.rowcount

                def __getattr__(self, name):
                    return getattr(self._cur, name)

            return CursorProxy(real_cursor)

        def __getattr__(self, name):
            return getattr(self._real_conn, name)

    repo._db._create_connection = lambda: FailingConnectionProxy(orig_create_conn())

    with pytest.raises(sqlite3.OperationalError, match="Simulated mid-transaction database crash"):
        repo.delete_all_user_data(DEFAULT_PROFILE_ID)

    # Restore connection factory
    repo._db._create_connection = orig_create_conn

    # 2. Verify rollback: original records were NOT deleted and profile was NOT reset
    with repo._db.get_connection() as conn:
        c = conn.cursor()
        c.execute("SELECT COUNT(*) FROM meal_logs WHERE profile_id = ?;", (DEFAULT_PROFILE_ID,))
        assert c.fetchone()[0] == 2, "Meal logs must be fully restored by transaction rollback"
        c.execute("SELECT COUNT(*) FROM saved_meal_plans WHERE profile_id = ?;", (DEFAULT_PROFILE_ID,))
        assert c.fetchone()[0] == 1, "Saved plans must be fully restored by transaction rollback"

    prof = user_service.get_or_create_profile(DEFAULT_PROFILE_ID)
    assert prof.targets.calories_kcal == 2200.0, "Profile targets must remain customized, not reset"
    assert prof.targets.protein_g == 130.0
    assert prof.disclaimer_acknowledged is True

    # 3. Successful clean purge without failure
    logs_del, plans_del, prof_reset = repo.delete_all_user_data(DEFAULT_PROFILE_ID)
    assert logs_del == 2
    assert plans_del == 1
    assert prof_reset is True


# ============================================================================
# 7. SECURITY, PRIVACY & VALIDATION TESTS (48-52)
# ============================================================================

def test_48_delete_all_user_data_rejects_wrong_phrase(privacy_setup):
    """Test 48: Submitting wrong confirmation phrase is rejected with 400 Bad Request."""
    _seed_test_data(privacy_setup)
    client = privacy_setup["client"]

    for bad_phrase in ["delete", "DELETE", "delete my foodvision data", "DELETE ALL DATA"]:
        response = client.request(
            "DELETE",
            "/api/nutrition/privacy/user-data",
            json={"confirmation_phrase": bad_phrase},
        )
        assert response.status_code in [400, 422]
        assert "DELETE MY FOODVISION DATA" in response.json()["detail"]


def test_49_delete_all_user_data_rejects_empty_payload(privacy_setup):
    """Test 49: Empty phrase or missing body returns validation error."""
    client = privacy_setup["client"]
    res1 = client.request("DELETE", "/api/nutrition/privacy/user-data", json={})
    assert res1.status_code == 422

    res2 = client.request(
        "DELETE",
        "/api/nutrition/privacy/user-data",
        json={"confirmation_phrase": ""},
    )
    assert res2.status_code in [400, 422]


def test_50_privacy_inventory_endpoint_structure(privacy_setup):
    """Test 50: Storage inventory returns accurate categories and architecture notice."""
    _seed_test_data(privacy_setup)
    client = privacy_setup["client"]

    response = client.get("/api/nutrition/privacy/inventory")
    assert response.status_code == 200
    data = response.json()
    assert data["storage_type"] == "Local SQLite Database"
    assert data["profile_id"] == DEFAULT_PROFILE_ID
    assert "local sqlite database" in data["architecture_notice"].lower()
    categories = [i["category"] for i in data["items"]]
    assert "nutrition_profile" in categories
    assert "meal_logs" in categories
    assert "saved_meal_plans" in categories
    assert "nutrition_analytics" in categories


def test_51_unsafe_http_methods_disallowed(privacy_setup):
    """Test 51: Deletion endpoints cannot be triggered via GET requests."""
    client = privacy_setup["client"]
    res1 = client.get("/api/nutrition/privacy/user-data")
    assert res1.status_code in [404, 405]

    res2 = client.get("/api/nutrition/privacy/reset-profile")
    assert res2.status_code in [404, 405]


def test_52_no_passwords_or_tokens_leaked_in_inventory(privacy_setup):
    """Test 52: Inventory and export metadata do not expose API keys or credentials."""
    _seed_test_data(privacy_setup)
    client = privacy_setup["client"]

    inv_text = client.get("/api/nutrition/privacy/inventory").text
    assert "password" not in inv_text.lower()
    assert "token" not in inv_text.lower()
    assert "secret" not in inv_text.lower()
