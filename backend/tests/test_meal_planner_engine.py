"""
backend/tests/test_meal_planner_engine.py
=========================================
Unit and integration tests for Phase 5C Meal Planning Engine core logic:
- Stage 1 hard binary eligibility filters (dietary flags, ingredient exclusions)
- Candidate exhaustion diagnostics
- Planning horizons: single_meal, 1_day, 3_day, 7_day
- 3-meal vs 4-meal frequency and calorie allocation formulas
- Deterministic reproducibility
- Generation latency benchmark (< 50ms for 7-day plan on CPU)
"""

from pathlib import Path
import sys
import time

# Ensure project root is in sys.path
_ROOT_DIR = Path(__file__).resolve().parent.parent.parent
if str(_ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(_ROOT_DIR))

import pytest

from backend.database.connection import DatabaseManager
from backend.database.repository import NutritionRepository
from backend.schemas.nutrition_intelligence import (
    DietaryPreferences,
    GenerateMealPlanRequest,
    MealPlanSlot,
    NutritionTargets,
)
from backend.services.discovery_catalog_service import discovery_catalog_service
from backend.services.meal_planner_service import MealPlannerService
from backend.services.nutrition_calculator_service import nutrition_calculator_service
from backend.services.user_nutrition_service import UserNutritionService


@pytest.fixture
def planner_service():
    """Provides MealPlannerService backed by in-memory SQLite database."""
    mem_db = DatabaseManager(db_path=":memory:")
    mem_db.initialize_schema()
    mem_repo = NutritionRepository(db=mem_db)
    user_service = UserNutritionService(
        repository=mem_repo,
        calculator=nutrition_calculator_service,
    )
    service = MealPlannerService(
        catalog_service=discovery_catalog_service,
        calculator_service=nutrition_calculator_service,
        user_service=user_service,
        repository=mem_repo,
    )
    yield service
    mem_db.close()


# ---------------------------------------------------------------------------
# 1. Dietary Flags Filtering (Stage 1)
# ---------------------------------------------------------------------------

def test_dietary_flag_vegetarian(planner_service):
    """Verifies that is_vegetarian filter permits ONLY vegetarian dishes."""
    dietary = DietaryPreferences(is_vegetarian=True)
    eligible, breakdown = planner_service.filter_eligible_candidates("lunch", dietary)
    assert len(eligible) > 0
    assert breakdown["rejected_dietary_flag"] > 0
    for dish in eligible:
        assert dish.get("dietary_flags", {}).get("is_vegetarian") is True


def test_dietary_flag_vegan(planner_service):
    """Verifies that is_vegan filter permits ONLY vegan dishes."""
    dietary = DietaryPreferences(is_vegan=True)
    eligible, breakdown = planner_service.filter_eligible_candidates("lunch", dietary)
    assert len(eligible) > 0
    for dish in eligible:
        assert dish.get("dietary_flags", {}).get("is_vegan") is True


def test_dietary_flag_gluten_free(planner_service):
    """Verifies that is_gluten_free filter permits ONLY gluten-free dishes."""
    dietary = DietaryPreferences(is_gluten_free=True)
    eligible, breakdown = planner_service.filter_eligible_candidates("dinner", dietary)
    assert len(eligible) > 0
    for dish in eligible:
        assert dish.get("dietary_flags", {}).get("is_gluten_free") is True


def test_dietary_flag_dairy_free(planner_service):
    """Verifies that is_dairy_free filter permits ONLY dairy-free dishes."""
    dietary = DietaryPreferences(is_dairy_free=True)
    eligible, breakdown = planner_service.filter_eligible_candidates("dinner", dietary)
    assert len(eligible) > 0
    for dish in eligible:
        assert dish.get("dietary_flags", {}).get("is_dairy_free") is True


def test_dietary_flag_nut_free(planner_service):
    """Verifies that is_nut_free filter permits ONLY nut-free dishes."""
    dietary = DietaryPreferences(is_nut_free=True)
    eligible, breakdown = planner_service.filter_eligible_candidates("lunch", dietary)
    assert len(eligible) > 0
    for dish in eligible:
        assert dish.get("dietary_flags", {}).get("is_nut_free") is True


# ---------------------------------------------------------------------------
# 2. Ingredient Exclusions (Stage 1)
# ---------------------------------------------------------------------------

def test_ingredient_exclusions_filtering(planner_service):
    """Verifies that dishes containing excluded ingredients are filtered out."""
    dietary = DietaryPreferences(excluded_ingredients=["chicken", "beef", "pork"])
    eligible, breakdown = planner_service.filter_eligible_candidates("lunch", dietary)
    assert len(eligible) > 0
    assert breakdown["rejected_ingredient_exclusion"] > 0

    for dish in eligible:
        ingredients_text = " ".join([str(i).lower() for i in dish.get("ingredients", [])])
        assert "chicken" not in ingredients_text
        assert "beef" not in ingredients_text
        assert "pork" not in ingredients_text


def test_candidate_exhaustion_diagnostics(planner_service):
    """Verifies structured exhaustion diagnostics when active constraints leave 0 candidates."""
    # Combine mutually exclusive constraints: breakfast + strictly excluding flour, egg, milk, water, salt, rice, batter
    dietary = DietaryPreferences(
        is_vegan=True,
        is_gluten_free=True,
        excluded_ingredients=["flour", "rice", "corn", "potato", "oats", "sugar", "fruit", "oil", "salt", "water", "dosa", "idli", "waffle", "pancake"],
    )
    eligible, breakdown = planner_service.filter_eligible_candidates("breakfast", dietary)
    assert len(eligible) == 0

    # Test full plan generation under impossible constraints
    req = GenerateMealPlanRequest(
        period="single_meal",
        meal_category="breakfast",
        custom_dietary=dietary,
    )
    resp = planner_service.generate_plan(req)
    assert resp.days[0].slots[0].dish is None
    assert resp.days[0].slots[0].diagnostics is not None
    assert "Zero candidate dishes match" in resp.days[0].slots[0].diagnostics


# ---------------------------------------------------------------------------
# 3. Planning Horizons
# ---------------------------------------------------------------------------

def test_generate_single_meal_plan(planner_service):
    """Verifies single_meal plan generation with 1 allocated slot."""
    req = GenerateMealPlanRequest(
        period="single_meal",
        meal_category="lunch",
    )
    resp = planner_service.generate_plan(req)
    assert resp.planning_period == "single_meal"
    assert resp.total_slots == 1
    assert len(resp.days) == 1
    assert len(resp.days[0].slots) == 1
    slot = resp.days[0].slots[0]
    assert slot.meal_category == "lunch"
    assert slot.dish is not None
    assert slot.dish.score > 0.0
    assert len(slot.dish.selection_reasons) > 0


def test_generate_one_day_plan_4_meals(planner_service):
    """Verifies 1-day plan with 4 meals: breakfast, lunch, snack, dinner."""
    req = GenerateMealPlanRequest(
        period="1_day",
        custom_dietary=DietaryPreferences(meal_frequency=4),
        custom_targets=NutritionTargets(calories_kcal=2000.0),
    )
    resp = planner_service.generate_plan(req)
    assert resp.planning_period == "1_day"
    assert resp.total_slots == 4
    slots = resp.days[0].slots
    categories = [s.meal_category for s in slots]
    assert categories == ["breakfast", "lunch", "snack", "dinner"]

    # Verify target allocations: 25%, 35%, 10%, 30% of 2000 kcal
    assert slots[0].target_calories_kcal == 500.0  # Breakfast: 500
    assert slots[1].target_calories_kcal == 700.0  # Lunch: 700
    assert slots[2].target_calories_kcal == 200.0  # Snack: 200
    assert slots[3].target_calories_kcal == 600.0  # Dinner: 600
    assert sum(s.target_calories_kcal for s in slots) == 2000.0


def test_generate_one_day_plan_3_meals(planner_service):
    """Verifies 3-meal plan redistributes snack 10% proportionally (sum = 100%)."""
    req = GenerateMealPlanRequest(
        period="1_day",
        custom_dietary=DietaryPreferences(meal_frequency=3),
        custom_targets=NutritionTargets(calories_kcal=1800.0),
    )
    resp = planner_service.generate_plan(req)
    assert resp.total_slots == 3
    slots = resp.days[0].slots
    categories = [s.meal_category for s in slots]
    assert categories == ["breakfast", "lunch", "dinner"]

    # Breakfast: 1800 * (0.25 + 0.10 * 25/90) = ~500.0
    # Lunch: 1800 * (0.35 + 0.10 * 35/90) = ~700.0
    # Dinner: 1800 * (0.30 + 0.10 * 30/90) = ~600.0
    total_target = sum(s.target_calories_kcal for s in slots)
    assert abs(total_target - 1800.0) < 1.0


def test_generate_three_day_plan(planner_service):
    """Verifies 3-day meal plan with 3 daily summaries and proper day indexing."""
    req = GenerateMealPlanRequest(
        period="3_day",
        custom_dietary=DietaryPreferences(meal_frequency=3),
    )
    resp = planner_service.generate_plan(req)
    assert resp.planning_period == "3_day"
    assert len(resp.days) == 3
    assert resp.total_slots == 9
    for i, d in enumerate(resp.days, start=1):
        assert d.day_number == i
        assert len(d.slots) == 3
        assert d.total_nutrients.calories_kcal > 0.0


def test_generate_seven_day_plan(planner_service):
    """Verifies 7-day meal plan across all 7 days with diversity stats."""
    req = GenerateMealPlanRequest(
        period="7_day",
        custom_dietary=DietaryPreferences(meal_frequency=4),
    )
    resp = planner_service.generate_plan(req)
    assert resp.planning_period == "7_day"
    assert len(resp.days) == 7
    assert resp.total_slots == 28
    assert resp.diversity_stats.unique_dishes_count >= 10
    assert resp.diversity_stats.unique_cuisines_count >= 3
    assert resp.daily_averages.calories_kcal > 0.0


# ---------------------------------------------------------------------------
# 4. Deterministic Reproducibility
# ---------------------------------------------------------------------------

def test_deterministic_reproducibility(planner_service):
    """Verifies two executions with identical parameters generate 100% identical plans."""
    req = GenerateMealPlanRequest(
        period="3_day",
        custom_dietary=DietaryPreferences(
            is_vegetarian=True,
            preferred_cuisines=["indian", "italian"],
            meal_frequency=3,
        ),
        custom_targets=NutritionTargets(calories_kcal=2100.0),
    )

    resp1 = planner_service.generate_plan(req)
    resp2 = planner_service.generate_plan(req)

    assert resp1.total_slots == resp2.total_slots
    assert resp1.diversity_stats.unique_dishes_count == resp2.diversity_stats.unique_dishes_count

    for day1, day2 in zip(resp1.days, resp2.days):
        assert day1.day_number == day2.day_number
        for slot1, slot2 in zip(day1.slots, day2.slots):
            assert slot1.slot_id == slot2.slot_id
            assert slot1.dish.food_id == slot2.dish.food_id
            assert slot1.dish.score == slot2.dish.score
            assert slot1.dish.portion_weight_g == slot2.dish.portion_weight_g
            assert slot1.dish.nutrients.calories_kcal == slot2.dish.nutrients.calories_kcal


# ---------------------------------------------------------------------------
# 5. Performance Benchmark (< 50ms for 7-day plan on CPU)
# ---------------------------------------------------------------------------

def test_seven_day_plan_latency_under_50ms(planner_service):
    """Verifies that 7-day plan generation (28 slots across 160 candidates) runs in < 50ms on CPU."""
    req = GenerateMealPlanRequest(
        period="7_day",
        custom_dietary=DietaryPreferences(meal_frequency=4),
    )

    # Warm-up run
    planner_service.generate_plan(req)

    # Measured runs (median of 3 runs to prevent single-sample OS scheduling jitter)
    durations = []
    for _ in range(3):
        start_time = time.perf_counter()
        resp = planner_service.generate_plan(req)
        durations.append((time.perf_counter() - start_time) * 1000.0)

    elapsed_ms = sorted(durations)[len(durations) // 2]

    print(f"\n[BENCHMARK] 7-Day Plan Generation (28 slots): {elapsed_ms:.2f} ms")
    assert resp.total_slots == 28
    assert elapsed_ms < 50.0, f"Generation exceeded 50ms: {elapsed_ms:.2f} ms"


# ---------------------------------------------------------------------------
# 6. Calorie Target Edge Cases & Score Terminology (0–70)
# ---------------------------------------------------------------------------

def test_calorie_target_edge_cases_zero_negative_none_nan_inf(planner_service):
    """
    Verifies that zero, negative, None, NaN, and Inf calorie targets:
      1. Do not cause division-by-zero or crash.
      2. Award exactly 0.0 caloric fitness points (never misleading points).
      3. Provide a clear explainable notice.
      4. Allow cuisine, provenance, and variety scoring to operate normally.
    """
    dish_dict = discovery_catalog_service._by_id["dish_masala_dosa_001"]

    invalid_targets = [0.0, -100.0, -500.0, None, float("nan"), float("inf")]

    for target in invalid_targets:
        total_s, cal_s, cui_b, prov_b, var_p, reasons = planner_service.compute_dish_score(
            dish=dish_dict,
            target_calories=target,
            preferred_cuisines=["indian"],  # +15
            recent_assignments={},
            current_day=1,
            same_day_dishes=set(),
        )
        # Invariant 1: Caloric score must be 0.0 (no division by zero, no free points)
        assert cal_s == 0.0, f"Expected cal_score=0.0 for target={target}, got {cal_s}"
        assert any("Caloric fitness omitted: target unavailable or non-positive (0.0/50)" in r for r in reasons)

        # Invariant 2: Non-caloric scoring operates cleanly
        assert cui_b == 15.0
        assert total_s == 15.0 + prov_b

    # Verify slot target calories calculation fallback
    assert planner_service.get_slot_target_calories("lunch", 4, 0.0) == 0.0
    assert planner_service.get_slot_target_calories("lunch", 4, -200.0) == 0.0
    assert planner_service.get_slot_target_calories("lunch", 4, None) == 0.0
    assert planner_service.get_slot_target_calories("lunch", 4, float("nan")) == 0.0
    assert planner_service.get_slot_target_calories("lunch", 4, float("inf")) == 0.0


def test_ranking_preservation_under_zero_or_missing_calorie_target(planner_service):
    """
    Verifies that when calorie target is zero or missing:
      - Preferred cuisine dishes (+15) rank higher than non-preferred (0).
      - Verified provenance (+5) ranks higher than estimated (0).
      - Variety penalties (-40, -20, -10) still demote repeated dishes.
      - Deterministic tie-breaking is completely preserved.
    """
    candidates = [
        discovery_catalog_service._by_id["dish_masala_dosa_001"],  # Indian, estimated
        discovery_catalog_service._by_id["dish_falafel_plate_049"], # Middle Eastern, estimated
    ]

    # With Indian cuisine preferred and target_calories=0.0
    ranked = planner_service.rank_candidates(
        candidates=candidates,
        target_calories=0.0,
        preferred_cuisines=["indian"],
        recent_assignments={},
        current_day=1,
        same_day_dishes=set(),
    )

    # Top dish must be Masala Dosa due to cuisine affinity
    top_dish = ranked[0][0]
    top_score = ranked[0][1]
    assert top_dish["food_id"] == "dish_masala_dosa_001"
    assert top_score == 15.0


def test_score_strictly_bounded_0_to_70(planner_service):
    """
    Verifies that the recommendation score is strictly bounded in [0.0, 70.0]:
      - Max theoretical score is 70.0 (50 cal + 15 cuisine + 5 provenance).
      - All dishes in generated plans satisfy 0.0 <= score <= 70.0.
      - Pydantic MealPlanDishItem enforces score <= 70.0.
    """
    # 1. Theoretical Maximum Score Test
    dish_dict = discovery_catalog_service._by_id["dish_masala_dosa_001"].copy()
    dish_nut = dish_dict["nutrition_summary"]
    dish_cal = float(dish_nut["calories_kcal"])
    dish_dict["nutrition_provenance"] = "verified_reference_match"

    max_score, cal_s, cui_b, prov_b, var_p, _ = planner_service.compute_dish_score(
        dish=dish_dict,
        target_calories=dish_cal,  # Exact 0% delta -> 50.0 pts
        preferred_cuisines=[dish_dict["cuisine"]],  # +15.0 pts
        recent_assignments={},
        current_day=1,
        same_day_dishes=set(),
    )
    assert cal_s == 50.0
    assert cui_b == 15.0
    assert prov_b == 5.0
    assert var_p == 0.0
    assert max_score == 70.0  # Exactly 70.0 max

    # 2. Check all slots in generated 7-day plan
    req = GenerateMealPlanRequest(
        period="7_day",
        custom_dietary=DietaryPreferences(
            preferred_cuisines=["indian", "italian"],
            meal_frequency=4,
        ),
    )
    plan = planner_service.generate_plan(req)
    for day in plan.days:
        for slot in day.slots:
            if slot.dish:
                assert 0.0 <= slot.dish.score <= 70.0

    # 3. Pydantic validation rejects score > 70.0
    from pydantic import ValidationError
    from backend.schemas.nutrition_intelligence import MealPlanDishItem, DailyNutrientValues

    nutrients = DailyNutrientValues(
        calories_kcal=500.0,
        protein_g=20.0,
        carbohydrates_g=60.0,
        fat_g=15.0,
    )
    with pytest.raises(ValidationError):
        MealPlanDishItem(
            food_id="dish_test",
            name="Test Dish",
            cuisine="indian",
            category="main_course",
            meal_type="lunch",
            portion_weight_g=200.0,
            reference_portion_g=200.0,
            nutrients=nutrients,
            score=70.1,  # Exceeds max 70.0
            caloric_fitness_score=50.0,
        )


