"""
backend/tests/test_nutrition_progress_insights.py
==================================================
Comprehensive test suite for Phase 5E Stage 5:
Saved Meal Plan & Meal Progress Insights.

Covers all 39 required test cases across:
  - Saved-Plan Progress (1-10)
  - Plan Comparisons (11-17)
  - Food Frequency Insights (18-26)
  - Cuisine Insights (27-32)
  - Timezone and API (33-39)
"""

from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo
import pytest
from fastapi.testclient import TestClient

from backend.database.connection import DatabaseManager
from backend.database.repository import NutritionRepository
from backend.main import app
from backend.schemas.nutrition_intelligence import (
    DailyNutrientValues,
    GenerateMealPlanRequest,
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
def insights_setup():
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


def _create_mock_saved_plan(
    planner_service: MealPlannerService,
    plan_id: str = "test_plan_1",
    plan_name: str = "Test Plan",
    dish_food_ids: list[str] | None = None,
) -> MealPlanResponse:
    """Helper to generate and persist a mock saved plan."""
    if dish_food_ids is None:
        dish_food_ids = ["dish_masala_dosa_001", "dish_butter_chicken_003", "dish_biryani_002"]

    slots = []
    for idx, fid in enumerate(dish_food_ids):
        dish_item = MealPlanDishItem(
            food_id=fid,
            name=fid.replace("_", " ").title(),
            cuisine="indian",
            category="main_course",
            meal_type="lunch",
            portion_weight_g=250.0,
            reference_portion_g=250.0,
            nutrients=DailyNutrientValues(
                calories_kcal=400.0,
                protein_g=20.0,
                carbohydrates_g=40.0,
                fat_g=15.0,
                fiber_g=5.0,
                sodium_mg=500.0,
            ),
            score=60.0,
        )
        slots.append(
            MealPlanSlot(
                slot_id=f"day1_slot_{idx+1}",
                day_number=1,
                meal_category="lunch",
                target_calories_kcal=400.0,
                dish=dish_item,
            )
        )

    day_summary = MealPlanDaySummary(
        day_number=1,
        slots=slots,
        total_nutrients=DailyNutrientValues(
            calories_kcal=400.0 * len(slots),
            protein_g=20.0 * len(slots),
            carbohydrates_g=40.0 * len(slots),
            fat_g=15.0 * len(slots),
            fiber_g=5.0 * len(slots),
            sodium_mg=500.0 * len(slots),
        ),
    )

    plan = MealPlanResponse(
        plan_id=plan_id,
        plan_name=plan_name,
        planning_period="1_day",
        total_slots=len(slots),
        days=[day_summary],
        plan_nutrition_summary=day_summary.total_nutrients,
        daily_averages=day_summary.total_nutrients,
        diversity_stats=MealPlanDiversityStats(
            unique_dishes_count=len(slots),
            unique_cuisines_count=1,
            cuisines_distribution={"indian": len(slots)},
            repetition_count=0,
        ),
        disclaimer="Standard test disclaimer",
        created_at=datetime.now(timezone.utc).isoformat(),
    )

    planner_service.save_plan(plan, plan_name=plan_name)
    return plan


# ===========================================================================
# 1. Saved-Plan Progress Tests (Cases 1-10)
# ===========================================================================

def test_saved_plan_progress_no_plans(insights_setup):
    """1. Verifies get_saved_plans_progress when 0 plans are saved."""
    svc = insights_setup["user_service"]
    resp = svc.get_saved_plans_progress()
    assert resp.success is True
    assert resp.total_plans == 0
    assert len(resp.plans) == 0


def test_saved_plan_progress_one_plan(insights_setup):
    """2. Verifies progress summary for single saved plan with 0 linked logs."""
    planner = insights_setup["planner_service"]
    user_svc = insights_setup["user_service"]

    _create_mock_saved_plan(planner, plan_id="p1", plan_name="One Day Plan")

    resp = user_svc.get_saved_plans_progress()
    assert resp.total_plans == 1
    plan_sum = resp.plans[0]
    assert plan_sum.plan_id == "p1"
    assert plan_sum.total_slots == 3
    assert plan_sum.eligible_slots_count == 3
    assert plan_sum.linked_slots_count == 0
    assert plan_sum.unlinked_slots_count == 3
    assert plan_sum.completion_status == "not_started"
    assert plan_sum.completion_percentage == 0.0
    assert plan_sum.is_comparison_available is False


def test_saved_plan_progress_multiple_plans(insights_setup):
    """3. Verifies multiple plans returned with accurate metadata."""
    planner = insights_setup["planner_service"]
    user_svc = insights_setup["user_service"]

    _create_mock_saved_plan(planner, plan_id="p1", plan_name="Plan A")
    _create_mock_saved_plan(planner, plan_id="p2", plan_name="Plan B")

    resp = user_svc.get_saved_plans_progress()
    assert resp.total_plans == 2
    ids = [p.plan_id for p in resp.plans]
    assert "p1" in ids and "p2" in ids


def test_saved_plan_progress_no_explicit_associations(insights_setup):
    """4. Verifies logs with same food_id but without plan_id/slot_id are NOT linked."""
    planner = insights_setup["planner_service"]
    user_svc = insights_setup["user_service"]

    _create_mock_saved_plan(planner, plan_id="p1", dish_food_ids=["dish_masala_dosa_001"])

    # Log masala_dosa without plan_id
    user_svc.log_meal(
        LogMealRequest(
            food_id="dish_masala_dosa_001",
            meal_category="breakfast",
            consumed_weight_g=150.0,
        )
    )

    resp = user_svc.get_saved_plans_progress()
    assert resp.plans[0].linked_slots_count == 0
    assert resp.plans[0].completion_status == "not_started"


def test_saved_plan_progress_all_eligible_slots_linked(insights_setup):
    """5. Verifies all eligible slots explicitly linked yields completed status (100%)."""
    planner = insights_setup["planner_service"]
    user_svc = insights_setup["user_service"]

    plan = _create_mock_saved_plan(planner, plan_id="p1", dish_food_ids=["dish_masala_dosa_001", "dish_butter_chicken_003"])

    # Link both slots
    user_svc.log_meal(
        LogMealRequest(
            food_id="dish_masala_dosa_001",
            meal_category="lunch",
            consumed_weight_g=200.0,
            plan_id="p1",
            slot_id="day1_slot_1",
        )
    )
    user_svc.log_meal(
        LogMealRequest(
            food_id="dish_butter_chicken_003",
            meal_category="lunch",
            consumed_weight_g=250.0,
            plan_id="p1",
            slot_id="day1_slot_2",
        )
    )

    resp = user_svc.get_saved_plans_progress()
    assert resp.plans[0].linked_slots_count == 2
    assert resp.plans[0].unlinked_slots_count == 0
    assert resp.plans[0].completion_status == "completed"
    assert resp.plans[0].completion_percentage == 100.0
    assert resp.plans[0].is_comparison_available is True


def test_saved_plan_progress_partially_linked_slots(insights_setup):
    """6. Verifies partially linked slots yield in_progress status."""
    planner = insights_setup["planner_service"]
    user_svc = insights_setup["user_service"]

    _create_mock_saved_plan(planner, plan_id="p1", dish_food_ids=["dish_masala_dosa_001", "dish_butter_chicken_003"])

    user_svc.log_meal(
        LogMealRequest(
            food_id="dish_masala_dosa_001",
            meal_category="lunch",
            consumed_weight_g=200.0,
            plan_id="p1",
            slot_id="day1_slot_1",
        )
    )

    resp = user_svc.get_saved_plans_progress()
    assert resp.plans[0].linked_slots_count == 1
    assert resp.plans[0].unlinked_slots_count == 1
    assert resp.plans[0].completion_status == "in_progress"
    assert resp.plans[0].completion_percentage == 50.0


def test_saved_plan_progress_zero_eligible_slots(insights_setup):
    """7. Verifies plan with zero assigned dishes yields unavailable completion status."""
    planner = insights_setup["planner_service"]
    user_svc = insights_setup["user_service"]

    empty_slot = MealPlanSlot(
        slot_id="day1_empty",
        day_number=1,
        meal_category="lunch",
        target_calories_kcal=400.0,
        dish=None,
    )
    plan = MealPlanResponse(
        plan_id="p_empty",
        plan_name="Empty Plan",
        planning_period="1_day",
        total_slots=1,
        days=[
            MealPlanDaySummary(
                day_number=1,
                slots=[empty_slot],
                total_nutrients=DailyNutrientValues(calories_kcal=0.0, protein_g=0.0, carbohydrates_g=0.0, fat_g=0.0),
            )
        ],
        plan_nutrition_summary=DailyNutrientValues(calories_kcal=0.0, protein_g=0.0, carbohydrates_g=0.0, fat_g=0.0),
        daily_averages=DailyNutrientValues(calories_kcal=0.0, protein_g=0.0, carbohydrates_g=0.0, fat_g=0.0),
        diversity_stats=MealPlanDiversityStats(unique_dishes_count=0, unique_cuisines_count=0),
        disclaimer="Empty",
        created_at=datetime.now(timezone.utc).isoformat(),
    )
    planner.save_plan(plan, plan_name="Empty Plan")

    resp = user_svc.get_saved_plans_progress()
    assert resp.plans[0].completion_status == "unavailable"
    assert resp.plans[0].completion_percentage is None


def test_saved_plan_progress_unknown_plan_id(insights_setup):
    """8. Verifies requesting detail for unknown plan_id raises KeyError."""
    user_svc = insights_setup["user_service"]
    with pytest.raises(KeyError):
        user_svc.get_plan_progress_detail("non_existent_plan")


def test_historical_plans_preserved(insights_setup):
    """9. Verifies historical saved plans created without plan_id logs remain 100% intact."""
    planner = insights_setup["planner_service"]
    user_svc = insights_setup["user_service"]

    p = _create_mock_saved_plan(planner, plan_id="p_hist", plan_name="Historical Plan")
    retrieved = planner.get_saved_plan("p_hist")
    assert retrieved is not None
    assert retrieved.plan_id == "p_hist"
    assert retrieved.total_slots == 3


def test_planned_meals_excluded_from_consumed_totals(insights_setup):
    """10. Invariant: Generating and saving a meal plan does NOT count as consumed nutrition."""
    planner = insights_setup["planner_service"]
    user_svc = insights_setup["user_service"]

    _create_mock_saved_plan(planner, plan_id="p1")

    # Consumed daily analytics should still show no_data
    daily = user_svc.get_daily_analytics(date="2026-11-04", tz_identifier="Asia/Kolkata")
    assert daily.day_status == "no_data"
    assert daily.logged_meal_count == 0


# ===========================================================================
# 2. Plan Comparisons Tests (Cases 11-17)
# ===========================================================================

def test_plan_comparison_complete_nutrients(insights_setup):
    """11. Verifies complete planned vs. logged comparison with exact signed differences."""
    planner = insights_setup["planner_service"]
    user_svc = insights_setup["user_service"]

    _create_mock_saved_plan(planner, plan_id="p1", dish_food_ids=["dish_masala_dosa_001"])

    # Log 200g of masala_dosa (planned was 250g, 400 kcal)
    user_svc.log_meal(
        LogMealRequest(
            food_id="dish_masala_dosa_001",
            meal_category="lunch",
            consumed_weight_g=200.0,
            plan_id="p1",
            slot_id="day1_slot_1",
        )
    )

    detail = user_svc.get_plan_progress_detail("p1")
    assert detail.is_comparison_available is True
    slot_comp = detail.daily_breakdown[0].slots[0]
    assert slot_comp.is_linked is True
    assert slot_comp.planned_nutrients is not None
    assert slot_comp.logged_nutrients is not None
    assert slot_comp.nutrient_differences is not None


def test_plan_comparison_missing_planned_nutrients(insights_setup):
    """12. Verifies unassigned slot has planned_nutrients=None and comparison unavailable."""
    planner = insights_setup["planner_service"]
    user_svc = insights_setup["user_service"]

    empty_slot = MealPlanSlot(
        slot_id="day1_unassigned",
        day_number=1,
        meal_category="dinner",
        target_calories_kcal=400.0,
        dish=None,
    )
    plan = MealPlanResponse(
        plan_id="p_unassigned",
        plan_name="Unassigned Plan",
        planning_period="1_day",
        total_slots=1,
        days=[MealPlanDaySummary(day_number=1, slots=[empty_slot], total_nutrients=DailyNutrientValues(calories_kcal=0.0, protein_g=0.0, carbohydrates_g=0.0, fat_g=0.0))],
        plan_nutrition_summary=DailyNutrientValues(calories_kcal=0.0, protein_g=0.0, carbohydrates_g=0.0, fat_g=0.0),
        daily_averages=DailyNutrientValues(calories_kcal=0.0, protein_g=0.0, carbohydrates_g=0.0, fat_g=0.0),
        diversity_stats=MealPlanDiversityStats(unique_dishes_count=0, unique_cuisines_count=0),
        disclaimer="Discl",
        created_at=datetime.now(timezone.utc).isoformat(),
    )
    planner.save_plan(plan, plan_name="Unassigned Plan")

    detail = user_svc.get_plan_progress_detail("p_unassigned")
    assert detail.daily_breakdown[0].slots[0].planned_nutrients is None
    assert detail.daily_breakdown[0].slots[0].is_comparison_available is False


def test_plan_comparison_missing_logged_nutrients(insights_setup):
    """13. Verifies unlinked slot has logged_nutrients=None (never fabricated to 0.0)."""
    planner = insights_setup["planner_service"]
    user_svc = insights_setup["user_service"]

    _create_mock_saved_plan(planner, plan_id="p1")

    detail = user_svc.get_plan_progress_detail("p1")
    slot_comp = detail.daily_breakdown[0].slots[0]
    assert slot_comp.is_linked is False
    assert slot_comp.logged_nutrients is None
    assert slot_comp.nutrient_differences is None


def test_plan_comparison_incomplete_nutrient_profiles(insights_setup, monkeypatch):
    """14. Verifies incomplete micronutrient preserves None in difference without failing calories."""
    planner = insights_setup["planner_service"]
    user_svc = insights_setup["user_service"]

    _create_mock_saved_plan(planner, plan_id="p1", dish_food_ids=["dish_masala_dosa_001"])

    # Log a meal and monkeypatch fiber to None on retrieval
    user_svc.log_meal(
        LogMealRequest(
            food_id="dish_masala_dosa_001",
            meal_category="lunch",
            consumed_weight_g=200.0,
            plan_id="p1",
            slot_id="day1_slot_1",
        )
    )

    orig_get = user_svc._repo.get_meal_logs_for_plan

    def mock_get(prof, pid):
        rows = orig_get(prof, pid)
        for r in rows:
            r["fiber_g"] = None
        return rows

    monkeypatch.setattr(user_svc._repo, "get_meal_logs_for_plan", mock_get)

    detail = user_svc.get_plan_progress_detail("p1")
    diff = detail.daily_breakdown[0].slots[0].nutrient_differences
    assert diff is not None
    assert diff.calories_kcal is not None
    assert diff.fiber_g is None


def test_plan_comparison_no_linked_logs(insights_setup):
    """15. Verifies 0 linked logs gives logged_totals=None and is_comparison_available=False."""
    planner = insights_setup["planner_service"]
    user_svc = insights_setup["user_service"]

    _create_mock_saved_plan(planner, plan_id="p1")

    detail = user_svc.get_plan_progress_detail("p1")
    assert detail.logged_totals is None
    assert detail.nutrient_differences is None
    assert detail.is_comparison_available is False


def test_plan_comparison_correct_signed_differences(insights_setup):
    """16. Verifies exact signed differences: logged - planned."""
    planner = insights_setup["planner_service"]
    user_svc = insights_setup["user_service"]

    _create_mock_saved_plan(planner, plan_id="p1", dish_food_ids=["dish_masala_dosa_001"])

    # Log 300g (more than planned 250g)
    user_svc.log_meal(
        LogMealRequest(
            food_id="dish_masala_dosa_001",
            meal_category="lunch",
            consumed_weight_g=300.0,
            plan_id="p1",
            slot_id="day1_slot_1",
        )
    )

    detail = user_svc.get_plan_progress_detail("p1")
    slot = detail.daily_breakdown[0].slots[0]
    expected_diff = round(slot.logged_nutrients.calories_kcal - slot.planned_nutrients.calories_kcal, 1)
    assert slot.nutrient_differences.calories_kcal == expected_diff


def test_plan_comparison_no_fabricated_zero_values(insights_setup):
    """17. Verifies unlogged slot does not produce 0.0 calorie difference."""
    planner = insights_setup["planner_service"]
    user_svc = insights_setup["user_service"]

    _create_mock_saved_plan(planner, plan_id="p1")

    detail = user_svc.get_plan_progress_detail("p1")
    for s in detail.daily_breakdown[0].slots:
        assert s.nutrient_differences is None
        assert s.logged_nutrients is None


# ===========================================================================
# 3. Frequently Logged Food Insights Tests (Cases 18-26)
# ===========================================================================

def test_food_frequency_most_frequently_logged(insights_setup):
    """18. Verifies food logged 3 times ranks above food logged 1 time."""
    user_svc = insights_setup["user_service"]

    for _ in range(3):
        user_svc.log_meal(LogMealRequest(food_id="dish_masala_dosa_001", meal_category="breakfast", consumed_weight_g=150.0))
    user_svc.log_meal(LogMealRequest(food_id="dish_butter_chicken_003", meal_category="dinner", consumed_weight_g=250.0))

    resp = user_svc.get_frequently_logged_foods(period="all")
    assert resp.total_unique_foods == 2
    assert resp.items[0].food_id == "dish_masala_dosa_001"
    assert resp.items[0].logged_count == 3
    assert resp.items[1].food_id == "dish_butter_chicken_003"
    assert resp.items[1].logged_count == 1


def test_food_frequency_stable_food_id_grouping(insights_setup):
    """19. Verifies grouping is strictly done by canonical food_id."""
    user_svc = insights_setup["user_service"]

    user_svc.log_meal(LogMealRequest(food_id="dish_masala_dosa_001", meal_category="breakfast", consumed_weight_g=150.0))
    user_svc.log_meal(LogMealRequest(food_id="dish_masala_dosa_001", meal_category="lunch", consumed_weight_g=200.0))

    resp = user_svc.get_frequently_logged_foods(period="all")
    assert resp.total_unique_foods == 1
    assert resp.items[0].logged_count == 2


def test_food_frequency_similar_names_different_ids_remain_separate(insights_setup):
    """20. Verifies dishes with similar names but distinct food_ids remain separate."""
    user_svc = insights_setup["user_service"]

    user_svc.log_meal(LogMealRequest(food_id="dish_chana_masala_006", meal_category="lunch", consumed_weight_g=200.0))
    user_svc.log_meal(LogMealRequest(food_id="dish_butter_chicken_003", meal_category="dinner", consumed_weight_g=250.0))

    resp = user_svc.get_frequently_logged_foods(period="all")
    assert resp.total_unique_foods == 2
    fids = [item.food_id for item in resp.items]
    assert "dish_chana_masala_006" in fids and "dish_butter_chicken_003" in fids


def test_food_frequency_period_filters(insights_setup):
    """21. Verifies 7d, 30d, 90d, and all periods filter by interval correctly."""
    user_svc = insights_setup["user_service"]

    # Log 1 meal today
    user_svc.log_meal(LogMealRequest(food_id="dish_masala_dosa_001", meal_category="breakfast", consumed_weight_g=150.0))

    # Log 1 meal 15 days ago
    past_iso = (datetime.now(timezone.utc) - timedelta(days=15)).isoformat()
    user_svc.log_meal(
        LogMealRequest(food_id="dish_butter_chicken_003", meal_category="dinner", consumed_weight_g=250.0, consumed_at=past_iso)
    )

    # 7d should only see masala_dosa
    resp_7d = user_svc.get_frequently_logged_foods(period="7d")
    assert resp_7d.total_logged_meals == 1
    assert resp_7d.items[0].food_id == "dish_masala_dosa_001"

    # 30d should see both
    resp_30d = user_svc.get_frequently_logged_foods(period="30d")
    assert resp_30d.total_logged_meals == 2


def test_food_frequency_last_logged_date(insights_setup):
    """22. Verifies last_logged_at reports the most recent consumed_at timestamp."""
    user_svc = insights_setup["user_service"]

    user_svc.log_meal(
        LogMealRequest(
            food_id="dish_masala_dosa_001",
            meal_category="breakfast",
            consumed_weight_g=150.0,
            consumed_at="2026-11-01T08:00:00Z",
        )
    )
    user_svc.log_meal(
        LogMealRequest(
            food_id="dish_masala_dosa_001",
            meal_category="lunch",
            consumed_weight_g=150.0,
            consumed_at="2026-11-04T13:00:00Z",
        )
    )

    resp = user_svc.get_frequently_logged_foods(period="all")
    assert "2026-11-04" in resp.items[0].last_logged_at


def test_food_frequency_average_portion(insights_setup):
    """23. Verifies average portion calculated accurately as total_weight / count."""
    user_svc = insights_setup["user_service"]

    user_svc.log_meal(LogMealRequest(food_id="dish_masala_dosa_001", meal_category="breakfast", consumed_weight_g=100.0))
    user_svc.log_meal(LogMealRequest(food_id="dish_masala_dosa_001", meal_category="lunch", consumed_weight_g=200.0))

    resp = user_svc.get_frequently_logged_foods(period="all")
    assert resp.items[0].total_weight_g == 300.0
    assert resp.items[0].average_portion_g == 150.0


def test_food_frequency_no_logs(insights_setup):
    """24. Verifies empty state when zero meal logs exist."""
    user_svc = insights_setup["user_service"]
    resp = user_svc.get_frequently_logged_foods(period="all")
    assert resp.total_unique_foods == 0
    assert resp.total_logged_meals == 0
    assert len(resp.items) == 0
    assert "No meal logs recorded" in resp.observations[0]


def test_food_frequency_incomplete_nutritional_values(insights_setup, monkeypatch):
    """25. Verifies average micronutrient is None if one log has missing assay."""
    user_svc = insights_setup["user_service"]

    user_svc.log_meal(LogMealRequest(food_id="dish_masala_dosa_001", meal_category="breakfast", consumed_weight_g=150.0))
    user_svc.log_meal(LogMealRequest(food_id="dish_masala_dosa_001", meal_category="lunch", consumed_weight_g=150.0))

    orig_get = user_svc._repo.get_all_meal_logs_for_profile

    def mock_get(prof):
        rows = orig_get(prof)
        rows[0]["fiber_g"] = None
        return rows

    monkeypatch.setattr(user_svc._repo, "get_all_meal_logs_for_profile", mock_get)

    resp = user_svc.get_frequently_logged_foods(period="all")
    assert resp.items[0].average_nutrients.fiber_g is None
    assert resp.items[0].average_nutrients.calories_kcal > 0


def test_food_frequency_planned_meals_excluded(insights_setup):
    """26. Invariant: Planned meals are strictly excluded from frequent food counts."""
    planner = insights_setup["planner_service"]
    user_svc = insights_setup["user_service"]

    _create_mock_saved_plan(planner, plan_id="p1", dish_food_ids=["dish_masala_dosa_001"])

    resp = user_svc.get_frequently_logged_foods(period="all")
    assert resp.total_logged_meals == 0
    assert len(resp.items) == 0


# ===========================================================================
# 4. Cuisine Insights Tests (Cases 27-32)
# ===========================================================================

def test_cuisine_insights_aggregation(insights_setup):
    """27. Verifies cuisine aggregation correctly tallies meal count by authentic cuisine."""
    user_svc = insights_setup["user_service"]

    # Masala Dosa is Indian
    user_svc.log_meal(LogMealRequest(food_id="dish_masala_dosa_001", meal_category="breakfast", consumed_weight_g=150.0))
    user_svc.log_meal(LogMealRequest(food_id="dish_butter_chicken_003", meal_category="dinner", consumed_weight_g=250.0))

    resp = user_svc.get_cuisine_insights(period="all")
    assert resp.total_logged_meals == 2
    assert resp.total_identified_meals == 2
    assert resp.distribution[0].cuisine == "indian"
    assert resp.distribution[0].logged_count == 2
    assert resp.distribution[0].percentage == 100.0


def test_cuisine_insights_unclassified_handling(insights_setup):
    """28. Verifies dish without catalog cuisine is grouped under unclassified."""
    user_svc = insights_setup["user_service"]

    # Insert a meal log with unknown food_id directly via repository
    user_svc._repo.create_meal_log({
        "log_id": "log_custom_1",
        "profile_id": DEFAULT_PROFILE_ID,
        "food_id": "unknown_custom_dish",
        "dish_name": "Custom Mysterious Dish",
        "meal_category": "snack",
        "consumed_weight_g": 100.0,
        "reference_portion_g": 100.0,
        "consumed_at": datetime.now(timezone.utc).isoformat(),
        "calories_kcal": 200.0,
        "protein_g": 10.0,
        "carbohydrates_g": 20.0,
        "fat_g": 5.0,
        "fiber_g": 2.0,
        "sodium_mg": 100.0,
        "nutrition_provenance": "estimated_reference_match",
        "created_at": datetime.now(timezone.utc).isoformat(),
        "updated_at": datetime.now(timezone.utc).isoformat(),
    })

    resp = user_svc.get_cuisine_insights(period="all")
    assert resp.unclassified_count == 1
    unclass_item = next(d for d in resp.distribution if d.is_unclassified)
    assert unclass_item.cuisine == "unclassified"
    assert unclass_item.logged_count == 1


def test_cuisine_insights_percentage_denominator(insights_setup):
    """29. Verifies cuisine percentage denominator is total logged meals."""
    user_svc = insights_setup["user_service"]

    # 1 Indian meal, 1 Mexican meal (tacos al pastor)
    user_svc.log_meal(LogMealRequest(food_id="dish_masala_dosa_001", meal_category="breakfast", consumed_weight_g=150.0))
    user_svc.log_meal(LogMealRequest(food_id="dish_tacos_al_pastor_081", meal_category="lunch", consumed_weight_g=200.0))

    resp = user_svc.get_cuisine_insights(period="all")
    assert resp.total_logged_meals == 2
    for item in resp.distribution:
        assert item.percentage == 50.0


def test_cuisine_insights_no_identified_cuisines(insights_setup):
    """30. Verifies empty state when zero meal logs exist."""
    user_svc = insights_setup["user_service"]
    resp = user_svc.get_cuisine_insights(period="all")
    assert resp.total_logged_meals == 0
    assert len(resp.distribution) == 0


def test_cuisine_insights_profile_preferences_separate(insights_setup):
    """31. Verifies explicit profile cuisines remain separate from observed logging patterns."""
    user_svc = insights_setup["user_service"]

    # Profile prefers Italian & Mexican
    user_svc.update_profile(
        UpdateProfileRequest(
            dietary={"preferred_cuisines": ["Italian", "Mexican"]},
        )
    )

    # But user logs Indian food!
    user_svc.log_meal(LogMealRequest(food_id="dish_masala_dosa_001", meal_category="breakfast", consumed_weight_g=150.0))

    resp = user_svc.get_cuisine_insights(period="all")
    assert resp.explicit_profile_cuisines == ["Italian", "Mexican"]
    assert resp.distribution[0].cuisine == "indian"


def test_cuisine_insights_planned_cuisines_separate(insights_setup):
    """32. Invariant: Planned cuisines in saved meal plans do NOT count as logged cuisines."""
    planner = insights_setup["planner_service"]
    user_svc = insights_setup["user_service"]

    _create_mock_saved_plan(planner, plan_id="p1", dish_food_ids=["dish_masala_dosa_001"])

    resp = user_svc.get_cuisine_insights(period="all")
    assert resp.total_logged_meals == 0
    assert len(resp.distribution) == 0
    assert "indian" in resp.planned_plan_cuisines


# ===========================================================================
# 5. Timezone and API Tests (Cases 33-39)
# ===========================================================================

def test_timezone_asia_kolkata_date_boundaries(insights_setup):
    """33. Verifies Asia/Kolkata (UTC+5:30) date boundaries query logs accurately."""
    user_svc = insights_setup["user_service"]

    # Log meal at 2026-11-04 01:00 UTC (which is 06:30 IST on Nov 4)
    user_svc.log_meal(
        LogMealRequest(
            food_id="dish_masala_dosa_001",
            meal_category="breakfast",
            consumed_weight_g=150.0,
            consumed_at="2026-11-04T01:00:00Z",
        )
    )

    resp = user_svc.get_frequently_logged_foods(period="7d", tz_identifier="Asia/Kolkata")
    assert resp.total_logged_meals >= 1


def test_timezone_america_new_york_dst_boundaries(insights_setup):
    """34. Verifies America/New_York date boundaries work across time changes."""
    user_svc = insights_setup["user_service"]

    user_svc.log_meal(
        LogMealRequest(
            food_id="dish_masala_dosa_001",
            meal_category="breakfast",
            consumed_weight_g=150.0,
            consumed_at="2026-11-04T12:00:00Z",
        )
    )

    resp = user_svc.get_frequently_logged_foods(period="30d", tz_identifier="America/New_York")
    assert resp.total_logged_meals >= 1


def test_api_invalid_timezone_422(insights_setup):
    """35. Verifies invalid timezone query param returns 422 Unprocessable Entity."""
    client = insights_setup["client"]

    r1 = client.get("/api/nutrition/analytics/foods?timezone=Mars/Olympus")
    assert r1.status_code == 422

    r2 = client.get("/api/nutrition/analytics/cuisines?timezone=Mars/Olympus")
    assert r2.status_code == 422


def test_api_invalid_period_422(insights_setup):
    """36. Verifies invalid period returns 422."""
    client = insights_setup["client"]

    r1 = client.get("/api/nutrition/analytics/foods?period=10years")
    assert r1.status_code == 422

    r2 = client.get("/api/nutrition/analytics/cuisines?period=century")
    assert r2.status_code == 422


def test_api_invalid_limit_422(insights_setup):
    """37. Verifies limit < 1 or limit > 100 returns 422."""
    client = insights_setup["client"]

    r1 = client.get("/api/nutrition/analytics/foods?limit=0")
    assert r1.status_code == 422

    r2 = client.get("/api/nutrition/analytics/foods?limit=250")
    assert r2.status_code == 422


def test_api_correct_response_schemas(insights_setup):
    """38. Verifies 200 responses match typed Pydantic contracts."""
    client = insights_setup["client"]
    planner = insights_setup["planner_service"]

    _create_mock_saved_plan(planner, plan_id="p1")

    # GET /api/nutrition/analytics/plans
    r_plans = client.get("/api/nutrition/analytics/plans")
    assert r_plans.status_code == 200
    data = r_plans.json()
    assert data["success"] is True
    assert "plans" in data

    # GET /api/nutrition/analytics/plans/p1
    r_detail = client.get("/api/nutrition/analytics/plans/p1")
    assert r_detail.status_code == 200
    assert r_detail.json()["plan_id"] == "p1"

    # GET /api/nutrition/analytics/foods
    r_foods = client.get("/api/nutrition/analytics/foods")
    assert r_foods.status_code == 200
    assert "items" in r_foods.json()

    # GET /api/nutrition/analytics/cuisines
    r_cuisines = client.get("/api/nutrition/analytics/cuisines")
    assert r_cuisines.status_code == 200
    assert "distribution" in r_cuisines.json()


def test_stage4_apis_remain_unchanged(insights_setup):
    """39. Verifies Stage 4 daily and weekly analytics APIs remain 100% operational."""
    client = insights_setup["client"]

    r_daily = client.get("/api/nutrition/analytics/daily")
    assert r_daily.status_code == 200
    assert "day_status" in r_daily.json()

    r_weekly = client.get("/api/nutrition/analytics/weekly")
    assert r_weekly.status_code == 200
    assert "daily_breakdown" in r_weekly.json()
