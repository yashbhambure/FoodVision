"""
backend/tests/test_nutrition_analytics.py
=========================================
Comprehensive test suite for Phase 5E Stage 4: Daily & Weekly Nutrition Analytics.
Covers all 33 required test cases:
  Daily Analytics:
    1. test_daily_no_logged_meals
    2. test_daily_one_logged_meal
    3. test_daily_multiple_logged_meals
    4. test_daily_multiple_categories
    5. test_daily_complete_nutrient_totals
    6. test_daily_missing_fiber
    7. test_daily_missing_sodium
    8. test_daily_partial_nutrient_totals
    9. test_daily_zero_nutrient_values
    10. test_daily_zero_target
    11. test_daily_null_target
    12. test_daily_over_target_progress
    13. test_daily_meal_category_distribution
    14. test_daily_incomplete_calorie_distribution
    15. test_daily_provenance_counts
    16. test_daily_day_status_classification
  Weekly Analytics:
    17. test_weekly_seven_consecutive_local_dates
    18. test_weekly_no_data_days_represented_as_null
    19. test_weekly_logged_day_average
    20. test_weekly_no_data_days_excluded_from_averages
    21. test_weekly_incomplete_nutrient_days_excluded_from_complete_averages
    22. test_weekly_correct_number_of_included_days
    23. test_weekly_no_eligible_average_days_returns_null
    24. test_weekly_dst_spring_transition
    25. test_weekly_dst_autumn_transition
    26. test_weekly_asia_kolkata_local_date_boundaries
    27. test_weekly_end_date_timezone_handling
    28. test_weekly_days_returned_in_chronological_order
  API Tests:
    29. test_api_invalid_date_format_422
    30. test_api_invalid_timezone_422
    31. test_api_invalid_days_parameter_422
    32. test_api_correct_response_schemas
    33. test_api_no_planned_meals_included_in_consumed_analytics
"""

from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo
import pytest
from fastapi.testclient import TestClient

from backend.database.connection import DatabaseManager
from backend.database.repository import NutritionRepository
from backend.main import app
from backend.schemas.nutrition_intelligence import (
    GenerateMealPlanRequest,
    LogMealRequest,
    NutritionTargets,
    UpdateProfileRequest,
)
from backend.services.nutrition_calculator_service import nutrition_calculator_service
from backend.services.user_nutrition_service import (
    UserNutritionService,
    get_user_nutrition_service,
    parse_local_date_bounds_to_utc,
)


@pytest.fixture
def analytics_setup():
    """Sets up an isolated in-memory DB and UserNutritionService."""
    mem_db = DatabaseManager(db_path=":memory:")
    mem_db.initialize_schema()
    mem_repo = NutritionRepository(db=mem_db)
    service = UserNutritionService(
        repository=mem_repo,
        calculator=nutrition_calculator_service,
    )
    service.get_or_create_profile("default_user")

    app.dependency_overrides[get_user_nutrition_service] = lambda: service

    with TestClient(app) as client:
        yield {
            "client": client,
            "service": service,
            "repo": mem_repo,
            "db": mem_db,
        }

    app.dependency_overrides.clear()
    mem_db.close()


# ---------------------------------------------------------------------------
# Test Cases 1-16: Daily Analytics
# ---------------------------------------------------------------------------

def test_daily_no_logged_meals(analytics_setup):
    """Test 1: Empty day returns day_status='no_data', null nutrients, and count 0."""
    service = analytics_setup["service"]
    resp = service.get_daily_analytics(date="2026-11-04", tz_identifier="UTC")

    assert resp.success is True
    assert resp.date == "2026-11-04"
    assert resp.day_status == "no_data"
    assert resp.logged_meal_count == 0
    # Nutrients must be null, NOT zero
    assert resp.nutrients.calories_kcal is None
    assert resp.nutrients.protein_g is None
    assert resp.nutrients.carbohydrates_g is None
    assert resp.nutrients.fat_g is None
    assert resp.nutrients.fiber_g is None
    assert resp.nutrients.sodium_mg is None
    assert resp.remaining.calories_kcal is None
    assert resp.progress["calories_kcal"] is None


def test_daily_one_logged_meal(analytics_setup):
    """Test 2: Single logged meal returns partial status and scaled nutrients."""
    service = analytics_setup["service"]
    service.log_meal(LogMealRequest(
        food_id="dish_masala_dosa_001",
        meal_category="breakfast",
        consumed_weight_g=220.0,
        consumed_at="2026-11-04T08:30:00+00:00",
    ))

    resp = service.get_daily_analytics(date="2026-11-04", tz_identifier="UTC")
    assert resp.day_status == "partial"
    assert resp.logged_meal_count == 1
    assert resp.nutrients.calories_kcal == 360.0
    assert resp.nutrients.protein_g == 7.5
    assert resp.meal_distribution.breakfast.logged_meal_count == 1
    assert resp.meal_distribution.lunch.logged_meal_count == 0


def test_daily_multiple_logged_meals(analytics_setup):
    """Test 3: Multiple meals in a day sum calories and nutrients accurately."""
    service = analytics_setup["service"]
    # Meal 1: 360 kcal
    service.log_meal(LogMealRequest(
        food_id="dish_masala_dosa_001",
        meal_category="breakfast",
        consumed_weight_g=220.0,
        consumed_at="2026-11-04T08:00:00+00:00",
    ))
    # Meal 2: 262 kcal
    service.log_meal(LogMealRequest(
        food_id="dish_samosa_004",
        meal_category="lunch",
        consumed_weight_g=100.0,
        consumed_at="2026-11-04T12:30:00+00:00",
    ))

    resp = service.get_daily_analytics(date="2026-11-04", tz_identifier="UTC")
    assert resp.logged_meal_count == 2
    assert resp.nutrients.calories_kcal == pytest.approx(622.0, rel=1e-2)
    assert resp.nutrients.protein_g == pytest.approx(11.6, rel=1e-2)


def test_daily_multiple_categories(analytics_setup):
    """Test 4: Logging across multiple categories attributes to correct category buckets."""
    service = analytics_setup["service"]
    service.log_meal(LogMealRequest(
        food_id="dish_masala_dosa_001",
        meal_category="breakfast",
        consumed_weight_g=220.0,
        consumed_at="2026-11-04T08:00:00+00:00",
    ))
    service.log_meal(LogMealRequest(
        food_id="dish_butter_chicken_003",
        meal_category="lunch",
        consumed_weight_g=280.0,
        consumed_at="2026-11-04T13:00:00+00:00",
    ))
    service.log_meal(LogMealRequest(
        food_id="dish_samosa_004",
        meal_category="snack",
        consumed_weight_g=100.0,
        consumed_at="2026-11-04T17:00:00+00:00",
    ))
    service.log_meal(LogMealRequest(
        food_id="dish_paneer_tikka_005",
        meal_category="dinner",
        consumed_weight_g=180.0,
        consumed_at="2026-11-04T20:00:00+00:00",
    ))

    resp = service.get_daily_analytics(date="2026-11-04", tz_identifier="UTC")
    assert resp.logged_meal_count == 4
    assert resp.meal_distribution.breakfast.logged_meal_count == 1
    assert resp.meal_distribution.lunch.logged_meal_count == 1
    assert resp.meal_distribution.snack.logged_meal_count == 1
    assert resp.meal_distribution.dinner.logged_meal_count == 1


def test_daily_complete_nutrient_totals(analytics_setup):
    """Test 5: Day with fully assayed dishes reports complete data."""
    service = analytics_setup["service"]
    service.log_meal(LogMealRequest(
        food_id="dish_samosa_004",
        meal_category="lunch",
        consumed_weight_g=100.0,
        consumed_at="2026-11-04T12:00:00+00:00",
    ))

    resp = service.get_daily_analytics(date="2026-11-04", tz_identifier="UTC")
    assert resp.data_completeness.is_calories_complete is True
    assert resp.data_completeness.is_protein_complete is True
    assert resp.data_completeness.is_carbs_complete is True
    assert resp.data_completeness.is_fat_complete is True
    assert resp.data_completeness.is_fiber_complete is True
    assert resp.data_completeness.is_sodium_complete is True
    assert resp.data_completeness.missing_nutrients == []


def test_daily_missing_fiber(analytics_setup):
    """Test 6: Day with a meal lacking fiber assay is flagged as incomplete fiber."""
    service = analytics_setup["service"]
    repo = analytics_setup["repo"]
    # Insert custom record with fiber_g = None
    with repo._db.get_connection() as conn:
        conn.execute("""
            INSERT INTO meal_logs (
                log_id, profile_id, food_id, dish_name, meal_category,
                consumed_weight_g, reference_portion_g, consumed_at,
                calories_kcal, protein_g, carbohydrates_g, fat_g, fiber_g, sodium_mg,
                nutrition_provenance, created_at, updated_at
            ) VALUES (
                'test_log_no_fiber', 'default_user', 'custom_dish', 'Dish Without Fiber', 'lunch',
                100.0, 100.0, '2026-11-04T12:00:00+00:00',
                200.0, 10.0, 20.0, 5.0, NULL, 300.0,
                'estimated_reference_match', '2026-11-04T12:00:00+00:00', '2026-11-04T12:00:00+00:00'
            );
        """)

    resp = service.get_daily_analytics(date="2026-11-04", tz_identifier="UTC")
    assert resp.data_completeness.is_fiber_complete is False
    assert "fiber" in resp.data_completeness.missing_nutrients
    assert resp.progress["fiber_g"] is None


def test_daily_missing_sodium(analytics_setup):
    """Test 7: Day with a meal lacking sodium assay is flagged as incomplete sodium."""
    service = analytics_setup["service"]
    repo = analytics_setup["repo"]
    with repo._db.get_connection() as conn:
        conn.execute("""
            INSERT INTO meal_logs (
                log_id, profile_id, food_id, dish_name, meal_category,
                consumed_weight_g, reference_portion_g, consumed_at,
                calories_kcal, protein_g, carbohydrates_g, fat_g, fiber_g, sodium_mg,
                nutrition_provenance, created_at, updated_at
            ) VALUES (
                'test_log_no_sodium', 'default_user', 'custom_dish_2', 'Dish Without Sodium', 'dinner',
                100.0, 100.0, '2026-11-04T19:00:00+00:00',
                250.0, 15.0, 25.0, 8.0, 4.0, NULL,
                'estimated_reference_match', '2026-11-04T19:00:00+00:00', '2026-11-04T19:00:00+00:00'
            );
        """)

    resp = service.get_daily_analytics(date="2026-11-04", tz_identifier="UTC")
    assert resp.data_completeness.is_sodium_complete is False
    assert "sodium" in resp.data_completeness.missing_nutrients
    assert resp.progress["sodium_mg"] is None


def test_daily_partial_nutrient_totals(analytics_setup):
    """Test 8: Incomplete nutrient reports available subtotal but is_complete=False."""
    service = analytics_setup["service"]
    repo = analytics_setup["repo"]
    # Meal 1: has 3.0g fiber
    service.log_meal(LogMealRequest(
        food_id="dish_samosa_004",
        meal_category="lunch",
        consumed_weight_g=100.0,
        consumed_at="2026-11-04T12:00:00+00:00",
    ))
    # Meal 2: fiber is NULL
    with repo._db.get_connection() as conn:
        conn.execute("""
            INSERT INTO meal_logs (
                log_id, profile_id, food_id, dish_name, meal_category,
                consumed_weight_g, reference_portion_g, consumed_at,
                calories_kcal, protein_g, carbohydrates_g, fat_g, fiber_g, sodium_mg,
                nutrition_provenance, created_at, updated_at
            ) VALUES (
                'test_partial_fib', 'default_user', 'custom_dish_3', 'Partial Fiber', 'dinner',
                100.0, 100.0, '2026-11-04T20:00:00+00:00',
                150.0, 8.0, 15.0, 4.0, NULL, 200.0,
                'estimated_reference_match', '2026-11-04T20:00:00+00:00', '2026-11-04T20:00:00+00:00'
            );
        """)

    resp = service.get_daily_analytics(date="2026-11-04", tz_identifier="UTC")
    # Subtotal from meal 1 is preserved
    assert resp.nutrients.fiber_g is not None
    assert resp.data_completeness.is_fiber_complete is False


def test_daily_zero_nutrient_values(analytics_setup):
    """Test 9: Measured 0.0g nutrient contributes as 0.0, distinct from null."""
    service = analytics_setup["service"]
    repo = analytics_setup["repo"]
    with repo._db.get_connection() as conn:
        conn.execute("""
            INSERT INTO meal_logs (
                log_id, profile_id, food_id, dish_name, meal_category,
                consumed_weight_g, reference_portion_g, consumed_at,
                calories_kcal, protein_g, carbohydrates_g, fat_g, fiber_g, sodium_mg,
                nutrition_provenance, created_at, updated_at
            ) VALUES (
                'test_zero_fat', 'default_user', 'custom_zero_fat', 'Zero Fat Food', 'snack',
                100.0, 100.0, '2026-11-04T15:00:00+00:00',
                100.0, 20.0, 5.0, 0.0, 1.0, 50.0,
                'verified_reference_match', '2026-11-04T15:00:00+00:00', '2026-11-04T15:00:00+00:00'
            );
        """)

    resp = service.get_daily_analytics(date="2026-11-04", tz_identifier="UTC")
    assert resp.nutrients.fat_g == 0.0
    assert resp.data_completeness.is_fat_complete is True


def test_daily_zero_target(analytics_setup):
    """Test 10: Target set to 0.0 returns progress_pct=None without ZeroDivisionError."""
    service = analytics_setup["service"]
    # Profile with fiber_target_g = 0.0
    service.update_profile(UpdateProfileRequest(targets=NutritionTargets(fiber_g=0.0)))

    service.log_meal(LogMealRequest(
        food_id="dish_samosa_004",
        meal_category="lunch",
        consumed_weight_g=100.0,
        consumed_at="2026-11-04T12:00:00+00:00",
    ))

    resp = service.get_daily_analytics(date="2026-11-04", tz_identifier="UTC")
    prog = resp.progress["fiber_g"]
    assert prog is not None
    assert prog.target_value == 0.0
    assert prog.progress_pct is None  # Unavailable progress


def test_daily_null_target(analytics_setup):
    """Test 11: Null target returns progress=None."""
    service = analytics_setup["service"]
    service.update_profile(UpdateProfileRequest(targets=NutritionTargets(sodium_mg=None)))

    service.log_meal(LogMealRequest(
        food_id="dish_samosa_004",
        meal_category="lunch",
        consumed_weight_g=100.0,
        consumed_at="2026-11-04T12:00:00+00:00",
    ))

    resp = service.get_daily_analytics(date="2026-11-04", tz_identifier="UTC")
    assert resp.targets.sodium_mg is None
    assert resp.progress["sodium_mg"] is None


def test_daily_over_target_progress(analytics_setup):
    """Test 12: Consumption > target yields unclamped progress > 100% and visible surplus."""
    service = analytics_setup["service"]
    # Set target to minimum allowed: 500.0 kcal
    service.update_profile(UpdateProfileRequest(targets=NutritionTargets(calories_kcal=500.0)))

    # Masala dosa (360 kcal) + Butter chicken (490 kcal) = 850 kcal
    service.log_meal(LogMealRequest(
        food_id="dish_masala_dosa_001",
        meal_category="breakfast",
        consumed_weight_g=220.0,
        consumed_at="2026-11-04T08:00:00+00:00",
    ))
    service.log_meal(LogMealRequest(
        food_id="dish_butter_chicken_003",
        meal_category="lunch",
        consumed_weight_g=280.0,
        consumed_at="2026-11-04T13:00:00+00:00",
    ))

    resp = service.get_daily_analytics(date="2026-11-04", tz_identifier="UTC")
    cal_prog = resp.progress["calories_kcal"]
    assert cal_prog is not None
    # 850 / 500 = 170.0%
    assert cal_prog.progress_pct == 170.0
    assert cal_prog.is_exceeded is True
    assert cal_prog.surplus_value == 350.0
    assert cal_prog.remaining_value == -350.0


def test_daily_meal_category_distribution(analytics_setup):
    """Test 13: Category distribution computes calorie contributions and valid percentages."""
    service = analytics_setup["service"]
    # Breakfast: 360 kcal
    service.log_meal(LogMealRequest(
        food_id="dish_masala_dosa_001",
        meal_category="breakfast",
        consumed_weight_g=220.0,
        consumed_at="2026-11-04T08:00:00+00:00",
    ))
    # Lunch: 262 kcal
    service.log_meal(LogMealRequest(
        food_id="dish_samosa_004",
        meal_category="lunch",
        consumed_weight_g=100.0,
        consumed_at="2026-11-04T12:00:00+00:00",
    ))

    resp = service.get_daily_analytics(date="2026-11-04", tz_identifier="UTC")
    dist = resp.meal_distribution
    assert dist.breakfast.logged_meal_count == 1
    assert dist.breakfast.calories_kcal == 360.0
    assert dist.breakfast.calorie_percentage == pytest.approx(57.9, rel=1e-1)
    assert dist.lunch.logged_meal_count == 1
    assert dist.lunch.calories_kcal == 262.0
    assert dist.lunch.calorie_percentage == pytest.approx(42.1, rel=1e-1)


def test_daily_incomplete_calorie_distribution(analytics_setup, monkeypatch):
    """Test 14: Incomplete calorie data sets calorie_percentage to None."""
    service = analytics_setup["service"]
    repo = analytics_setup["repo"]
    fake_row = {
        "log_id": "test_no_cal",
        "profile_id": "default_user",
        "food_id": "dish_custom",
        "dish_name": "Dish Missing Calories",
        "meal_category": "lunch",
        "consumed_weight_g": 100.0,
        "reference_portion_g": 100.0,
        "consumed_at": "2026-11-04T12:00:00+00:00",
        "calories_kcal": None,
        "protein_g": 10.0,
        "carbohydrates_g": 20.0,
        "fat_g": 5.0,
        "fiber_g": 2.0,
        "sodium_mg": 100.0,
        "nutrition_provenance": "estimated_reference_match",
        "created_at": "2026-11-04T12:00:00+00:00",
        "updated_at": "2026-11-04T12:00:00+00:00",
    }
    monkeypatch.setattr(repo, "get_meal_logs_in_interval", lambda *args, **kwargs: [fake_row])

    resp = service.get_daily_analytics(date="2026-11-04", tz_identifier="UTC")
    assert resp.data_completeness.is_calories_complete is False
    assert resp.meal_distribution.is_overall_complete is False
    assert resp.meal_distribution.lunch.calorie_percentage is None


def test_daily_provenance_counts(analytics_setup):
    """Test 15: Accurately tallies verified and estimated reference matches."""
    service = analytics_setup["service"]
    # samosa is verified_reference_match
    service.log_meal(LogMealRequest(
        food_id="dish_samosa_004",
        meal_category="snack",
        consumed_weight_g=100.0,
        consumed_at="2026-11-04T15:00:00+00:00",
    ))
    # masala_dosa is estimated_reference_match
    service.log_meal(LogMealRequest(
        food_id="dish_masala_dosa_001",
        meal_category="breakfast",
        consumed_weight_g=220.0,
        consumed_at="2026-11-04T08:00:00+00:00",
    ))

    resp = service.get_daily_analytics(date="2026-11-04", tz_identifier="UTC")
    prov = resp.provenance_summary
    assert prov.total_logged_meals == 2
    assert prov.verified_reference_count == 1
    assert prov.estimated_reference_count == 1


def test_daily_day_status_classification(analytics_setup):
    """Test 16: Evaluates day_status as logged, partial, or no_data."""
    service = analytics_setup["service"]
    # meal_frequency is 3 (breakfast, lunch, dinner)
    # 0 meals -> no_data
    resp0 = service.get_daily_analytics(date="2026-11-04", tz_identifier="UTC")
    assert resp0.day_status == "no_data"

    # 1 meal -> partial
    service.log_meal(LogMealRequest(
        food_id="dish_masala_dosa_001",
        meal_category="breakfast",
        consumed_weight_g=220.0,
        consumed_at="2026-11-04T08:00:00+00:00",
    ))
    resp1 = service.get_daily_analytics(date="2026-11-04", tz_identifier="UTC")
    assert resp1.day_status == "partial"

    # Add lunch and dinner -> logged
    service.log_meal(LogMealRequest(
        food_id="dish_butter_chicken_003",
        meal_category="lunch",
        consumed_weight_g=280.0,
        consumed_at="2026-11-04T13:00:00+00:00",
    ))
    service.log_meal(LogMealRequest(
        food_id="dish_paneer_tikka_005",
        meal_category="dinner",
        consumed_weight_g=180.0,
        consumed_at="2026-11-04T20:00:00+00:00",
    ))
    resp3 = service.get_daily_analytics(date="2026-11-04", tz_identifier="UTC")
    assert resp3.day_status == "logged"


# ---------------------------------------------------------------------------
# Test Cases 17-28: Weekly Analytics
# ---------------------------------------------------------------------------

def test_weekly_seven_consecutive_local_dates(analytics_setup):
    """Test 17: Weekly breakdown returns exactly 7 consecutive local calendar days."""
    service = analytics_setup["service"]
    resp = service.get_weekly_analytics(end_date="2026-11-07", days=7, tz_identifier="UTC")

    assert len(resp.daily_breakdown) == 7
    assert resp.start_date == "2026-11-01"
    assert resp.end_date == "2026-11-07"
    expected_dates = [f"2026-11-0{i}" for i in range(1, 8)]
    actual_dates = [d.date for d in resp.daily_breakdown]
    assert actual_dates == expected_dates


def test_weekly_no_data_days_represented_as_null(analytics_setup):
    """Test 18: Empty days in weekly breakdown return nutrients=null, not 0.0."""
    service = analytics_setup["service"]
    resp = service.get_weekly_analytics(end_date="2026-11-07", days=7, tz_identifier="UTC")

    for day in resp.daily_breakdown:
        assert day.day_status == "no_data"
        assert day.nutrients.calories_kcal is None
        assert day.nutrients.protein_g is None


def test_weekly_logged_day_average(analytics_setup):
    """Test 19: Logged-day average computes sum / complete_logged_days."""
    service = analytics_setup["service"]
    # Day 1: 360 kcal
    service.log_meal(LogMealRequest(
        food_id="dish_masala_dosa_001",
        meal_category="breakfast",
        consumed_weight_g=220.0,
        consumed_at="2026-11-01T08:00:00+00:00",
    ))
    # Day 2: 490 kcal
    service.log_meal(LogMealRequest(
        food_id="dish_butter_chicken_003",
        meal_category="lunch",
        consumed_weight_g=280.0,
        consumed_at="2026-11-02T13:00:00+00:00",
    ))

    resp = service.get_weekly_analytics(end_date="2026-11-07", days=7, tz_identifier="UTC")
    # Average of 360 and 490 is 425.0
    cals_avg = resp.averages.calories_kcal
    assert cals_avg.included_days_count == 2
    assert cals_avg.average_value == 425.0
    assert cals_avg.is_eligible is True
    assert "Average based on 2 complete logged days." in cals_avg.explanation


def test_weekly_no_data_days_excluded_from_averages(analytics_setup):
    """Test 20: No-data days increment excluded_no_data_days_count and do not dilute average."""
    service = analytics_setup["service"]
    # Only 1 day has meals (360 kcal)
    service.log_meal(LogMealRequest(
        food_id="dish_masala_dosa_001",
        meal_category="breakfast",
        consumed_weight_g=220.0,
        consumed_at="2026-11-05T08:00:00+00:00",
    ))

    resp = service.get_weekly_analytics(end_date="2026-11-07", days=7, tz_identifier="UTC")
    cals_avg = resp.averages.calories_kcal
    # Average must be 360.0 (NOT 360 / 7 = 51.4)
    assert cals_avg.average_value == 360.0
    assert cals_avg.included_days_count == 1
    assert cals_avg.excluded_no_data_days_count == 6


def test_weekly_incomplete_nutrient_days_excluded_from_complete_averages(analytics_setup):
    """Test 21: Days with incomplete nutrient assays are excluded from that nutrient's average."""
    service = analytics_setup["service"]
    repo = analytics_setup["repo"]
    # Day 1: complete samosa with 2.1g fiber
    service.log_meal(LogMealRequest(
        food_id="dish_samosa_004",
        meal_category="snack",
        consumed_weight_g=100.0,
        consumed_at="2026-11-01T15:00:00+00:00",
    ))
    # Day 2: meal with fiber=NULL
    with repo._db.get_connection() as conn:
        conn.execute("""
            INSERT INTO meal_logs (
                log_id, profile_id, food_id, dish_name, meal_category,
                consumed_weight_g, reference_portion_g, consumed_at,
                calories_kcal, protein_g, carbohydrates_g, fat_g, fiber_g, sodium_mg,
                nutrition_provenance, created_at, updated_at
            ) VALUES (
                'test_no_fib_day2', 'default_user', 'custom_dish_5', 'No Fiber', 'lunch',
                100.0, 100.0, '2026-11-02T12:00:00+00:00',
                200.0, 10.0, 20.0, 5.0, NULL, 200.0,
                'estimated_reference_match', '2026-11-02T12:00:00+00:00', '2026-11-02T12:00:00+00:00'
            );
        """)

    resp = service.get_weekly_analytics(end_date="2026-11-07", days=7, tz_identifier="UTC")
    fib_avg = resp.averages.fiber_g
    assert fib_avg.included_days_count == 1
    assert fib_avg.excluded_incomplete_days_count == 1
    assert fib_avg.average_value == 2.1


def test_weekly_correct_number_of_included_days(analytics_setup):
    """Test 22: included_days_count precisely tracks valid days per nutrient."""
    service = analytics_setup["service"]
    for i in range(1, 5):
        service.log_meal(LogMealRequest(
            food_id="dish_samosa_004",
            meal_category="snack",
            consumed_weight_g=100.0,
            consumed_at=f"2026-11-0{i}T12:00:00+00:00",
        ))

    resp = service.get_weekly_analytics(end_date="2026-11-07", days=7, tz_identifier="UTC")
    assert resp.averages.calories_kcal.included_days_count == 4
    assert resp.averages.calories_kcal.excluded_no_data_days_count == 3


def test_weekly_no_eligible_average_days_returns_null(analytics_setup):
    """Test 23: When no days have complete data, average_value is None and is_eligible is False."""
    service = analytics_setup["service"]
    resp = service.get_weekly_analytics(end_date="2026-11-07", days=7, tz_identifier="UTC")

    assert resp.averages.calories_kcal.average_value is None
    assert resp.averages.calories_kcal.is_eligible is False
    assert resp.averages.calories_kcal.included_days_count == 0


def test_weekly_dst_spring_transition():
    """Test 24: Spring DST 23h transition calculates without interval errors."""
    start_utc, end_utc = parse_local_date_bounds_to_utc("2026-03-08", "2026-03-08", "America/New_York")
    s_dt = datetime.fromisoformat(start_utc)
    e_dt = datetime.fromisoformat(end_utc)
    assert (e_dt - s_dt).total_seconds() / 3600.0 == 23.0


def test_weekly_dst_autumn_transition():
    """Test 25: Autumn DST 25h transition calculates without interval errors."""
    start_utc, end_utc = parse_local_date_bounds_to_utc("2026-11-01", "2026-11-01", "America/New_York")
    s_dt = datetime.fromisoformat(start_utc)
    e_dt = datetime.fromisoformat(end_utc)
    assert (e_dt - s_dt).total_seconds() / 3600.0 == 25.0


def test_weekly_asia_kolkata_local_date_boundaries(analytics_setup):
    """Test 26: 19:00 UTC meal belongs to Nov 5 in Asia/Kolkata (+05:30)."""
    service = analytics_setup["service"]
    service.log_meal(LogMealRequest(
        food_id="dish_biryani_002",
        meal_category="dinner",
        consumed_weight_g=350.0,
        consumed_at="2026-11-04T19:00:00+00:00",
    ))

    resp = service.get_weekly_analytics(end_date="2026-11-07", days=7, tz_identifier="Asia/Kolkata")
    days_map = {d.date: d for d in resp.daily_breakdown}
    assert days_map["2026-11-04"].day_status == "no_data"
    assert days_map["2026-11-05"].day_status == "partial"
    assert days_map["2026-11-05"].logged_meal_count == 1


def test_weekly_end_date_timezone_handling(analytics_setup):
    """Test 27: Omitting end_date computes current date in requested timezone."""
    service = analytics_setup["service"]
    resp = service.get_weekly_analytics(tz_identifier="Asia/Tokyo")
    expected_today = datetime.now(ZoneInfo("Asia/Tokyo")).strftime("%Y-%m-%d")
    assert resp.end_date == expected_today


def test_weekly_days_returned_in_chronological_order(analytics_setup):
    """Test 28: Daily breakdown is strictly ascending by calendar date."""
    service = analytics_setup["service"]
    resp = service.get_weekly_analytics(end_date="2026-11-07", days=7, tz_identifier="UTC")
    dates = [d.date for d in resp.daily_breakdown]
    assert dates == sorted(dates)


# ---------------------------------------------------------------------------
# Test Cases 29-33: API Tests & Invariants
# ---------------------------------------------------------------------------

def test_api_invalid_date_format_422(analytics_setup):
    """Test 29: Malformed date returns 422 Unprocessable Entity."""
    client = analytics_setup["client"]
    resp = client.get("/api/nutrition/analytics/daily?date=invalid-date")
    assert resp.status_code == 422


def test_api_invalid_timezone_422(analytics_setup):
    """Test 30: Unknown IANA timezone identifier returns 422."""
    client = analytics_setup["client"]
    resp = client.get("/api/nutrition/analytics/daily?timezone=Invalid/Zone")
    assert resp.status_code == 422


def test_api_invalid_days_parameter_422(analytics_setup):
    """Test 31: Days parameter outside 1-31 returns 422."""
    client = analytics_setup["client"]
    resp1 = client.get("/api/nutrition/analytics/weekly?days=0")
    assert resp1.status_code == 422
    resp2 = client.get("/api/nutrition/analytics/weekly?days=40")
    assert resp2.status_code == 422


def test_api_correct_response_schemas(analytics_setup):
    """Test 32: Endpoints return valid schema payloads matching Pydantic response models."""
    client = analytics_setup["client"]
    d_resp = client.get("/api/nutrition/analytics/daily?date=2026-11-04&timezone=UTC")
    assert d_resp.status_code == 200
    d_data = d_resp.json()
    assert "day_status" in d_data
    assert "meal_distribution" in d_data

    w_resp = client.get("/api/nutrition/analytics/weekly?end_date=2026-11-04&days=7&timezone=UTC")
    assert w_resp.status_code == 200
    w_data = w_resp.json()
    assert "averages" in w_data
    assert len(w_data["daily_breakdown"]) == 7


def test_api_no_planned_meals_included_in_consumed_analytics(analytics_setup):
    """Test 33: Generating or saving a meal plan NEVER alters consumed analytics."""
    client = analytics_setup["client"]

    # 1. Daily analytics before plan generation: 0 meals
    resp_before = client.get("/api/nutrition/analytics/daily?date=2026-11-04&timezone=UTC")
    assert resp_before.status_code == 200
    assert resp_before.json()["logged_meal_count"] == 0
    assert resp_before.json()["day_status"] == "no_data"

    # 2. Generate a 7-day meal plan
    plan_resp = client.post(
        "/api/nutrition/plan/generate",
        json={"period": "7_day"},
    )
    assert plan_resp.status_code == 200

    # 3. Daily analytics after plan generation: strictly remains 0 meals
    resp_after = client.get("/api/nutrition/analytics/daily?date=2026-11-04&timezone=UTC")
    assert resp_after.status_code == 200
    assert resp_after.json()["logged_meal_count"] == 0
    assert resp_after.json()["day_status"] == "no_data"
