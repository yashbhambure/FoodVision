"""
backend/tests/test_meal_planner_variety.py
==========================================
Tests for Phase 5C variety optimization, scoring components, slot locking,
single slot replacement, and the strict dessert handling policy.
"""

from pathlib import Path
import sys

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
    ReplaceSlotItemRequest,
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
# 1. Strict Dessert Policy
# ---------------------------------------------------------------------------

def test_dessert_policy_exclusion_from_main_meals(planner_service):
    """
    Verifies that pure desserts (category == 'dessert' and meal_type == 'dessert')
    NEVER appear in breakfast, lunch, or dinner slots.
    """
    # 7-day plan with 4 meals
    req = GenerateMealPlanRequest(
        period="7_day",
        custom_dietary=DietaryPreferences(meal_frequency=4),
    )
    resp = planner_service.generate_plan(req)

    for day in resp.days:
        for slot in day.slots:
            if not slot.dish:
                continue
            cat = slot.dish.category.lower()
            m_type = slot.dish.meal_type.lower()

            if slot.meal_category in ["breakfast", "lunch", "dinner"]:
                assert cat != "dessert", f"Dessert assigned to {slot.slot_id}: {slot.dish.name}"
                assert m_type != "dessert", f"Dessert meal_type assigned to {slot.slot_id}: {slot.dish.name}"


def test_dessert_policy_snack_qualification(planner_service):
    """
    Verifies that only desserts with meal_type == 'snack' can qualify for snack slots,
    and pure desserts with meal_type == 'dessert' are strictly excluded.
    """
    dietary = DietaryPreferences()
    eligible, breakdown = planner_service.filter_eligible_candidates("snack", dietary)

    eligible_ids = {d["food_id"] for d in eligible}

    # Verified snack-compatible desserts from catalog audit:
    # dish_chocolate_chip_cookies_074, dish_cinnamon_churros_089, dish_date_maamoul_140,
    # dish_pistachio_halva_141, dish_parisian_macarons_155
    assert "dish_chocolate_chip_cookies_074" in eligible_ids
    assert "dish_cinnamon_churros_089" in eligible_ids

    # Pure desserts MUST NOT be eligible for snacks:
    # dish_gulab_jamun_009, dish_tiramisu_021, dish_ny_style_cheesecake_077
    assert "dish_gulab_jamun_009" not in eligible_ids
    assert "dish_tiramisu_021" not in eligible_ids
    assert "dish_ny_style_cheesecake_077" not in eligible_ids


# ---------------------------------------------------------------------------
# 2. Variety Penalties & Repetition Avoidance
# ---------------------------------------------------------------------------

def test_same_day_variety_penalty(planner_service):
    """Verifies that selecting a dish already chosen on the same day incurs a -40 penalty."""
    dosa = discovery_catalog_service.get_dish_by_id("dish_masala_dosa_001")
    dish_dict = discovery_catalog_service._by_id["dish_masala_dosa_001"]

    # Fresh dish
    fresh_score, _, _, _, fresh_pen, reasons_fresh = planner_service.compute_dish_score(
        dish=dish_dict,
        target_calories=500.0,
        preferred_cuisines=[],
        recent_assignments={},
        current_day=1,
        same_day_dishes=set(),
    )
    assert fresh_pen == 0.0

    # Same day repeated dish
    repeat_score, _, _, _, repeat_pen, reasons_repeat = planner_service.compute_dish_score(
        dish=dish_dict,
        target_calories=500.0,
        preferred_cuisines=[],
        recent_assignments={},
        current_day=1,
        same_day_dishes={"dish_masala_dosa_001"},
    )
    assert repeat_pen == 40.0
    assert repeat_score < fresh_score
    assert any("Repeated on the same day" in r for r in reasons_repeat)


def test_previous_day_variety_penalty(planner_service):
    """Verifies that selecting a dish chosen on day d-1 incurs a -20 penalty."""
    dish_dict = discovery_catalog_service._by_id["dish_masala_dosa_001"]

    score, _, _, _, pen, reasons = planner_service.compute_dish_score(
        dish=dish_dict,
        target_calories=500.0,
        preferred_cuisines=[],
        recent_assignments={"dish_masala_dosa_001": 1},  # assigned on day 1
        current_day=2,  # now on day 2
        same_day_dishes=set(),
    )
    assert pen == 20.0
    assert any("Repeated from yesterday" in r for r in reasons)


def test_two_day_repetition_penalty(planner_service):
    """Verifies that selecting a dish chosen on day d-2 incurs a -10 penalty."""
    dish_dict = discovery_catalog_service._by_id["dish_masala_dosa_001"]

    score, _, _, _, pen, reasons = planner_service.compute_dish_score(
        dish=dish_dict,
        target_calories=500.0,
        preferred_cuisines=[],
        recent_assignments={"dish_masala_dosa_001": 1},  # assigned on day 1
        current_day=3,  # now on day 3 (3 - 1 = 2 days prior)
        same_day_dishes=set(),
    )
    assert pen == 10.0
    assert any("Repeated from two days ago" in r for r in reasons)


def test_variety_penalty_hierarchy_and_stability(planner_service):
    """
    Verifies the complete penalty hierarchy and stability:
      - Same-day repeat: -40.0 pts
      - 1-day prior repeat (d-1): -20.0 pts
      - 2-day prior repeat (d-2): -10.0 pts
      - 3-day prior or fresh: 0.0 pts
    Confirms relative scoring order and deterministic tie-breaking stability.
    """
    dish_dict = discovery_catalog_service._by_id["dish_masala_dosa_001"]

    # 1. Same-day repeat
    s_same, _, _, _, p_same, r_same = planner_service.compute_dish_score(
        dish=dish_dict, target_calories=500.0, preferred_cuisines=[],
        recent_assignments={}, current_day=4, same_day_dishes={"dish_masala_dosa_001"}
    )
    assert p_same == 40.0
    assert any("Repeated on the same day" in r for r in r_same)

    # 2. Previous day (d-1)
    s_prev1, _, _, _, p_prev1, r_prev1 = planner_service.compute_dish_score(
        dish=dish_dict, target_calories=500.0, preferred_cuisines=[],
        recent_assignments={"dish_masala_dosa_001": 3}, current_day=4, same_day_dishes=set()
    )
    assert p_prev1 == 20.0
    assert any("Repeated from yesterday" in r for r in r_prev1)

    # 3. Two days prior (d-2)
    s_prev2, _, _, _, p_prev2, r_prev2 = planner_service.compute_dish_score(
        dish=dish_dict, target_calories=500.0, preferred_cuisines=[],
        recent_assignments={"dish_masala_dosa_001": 2}, current_day=4, same_day_dishes=set()
    )
    assert p_prev2 == 10.0
    assert any("Repeated from two days ago" in r for r in r_prev2)

    # 4. Three days prior (d-3, fresh rotation)
    s_fresh, _, _, _, p_fresh, r_fresh = planner_service.compute_dish_score(
        dish=dish_dict, target_calories=500.0, preferred_cuisines=[],
        recent_assignments={"dish_masala_dosa_001": 1}, current_day=4, same_day_dishes=set()
    )
    assert p_fresh == 0.0
    assert any("Fresh rotation" in r for r in r_fresh)

    # Invariants on penalty values
    assert p_same == 40.0
    assert p_prev1 == 20.0
    assert p_prev2 == 10.0
    assert p_fresh == 0.0
    assert p_same - p_prev1 == 20.0
    assert p_prev1 - p_prev2 == 10.0
    assert p_prev2 - p_fresh == 10.0

    # Invariants on scores (fresh > prev2 > prev1 >= same)
    assert s_fresh > s_prev2 > s_prev1 >= s_same
    assert round(s_fresh - s_prev2, 2) == 10.0
    assert round(s_prev2 - s_prev1, 2) == 10.0


# ---------------------------------------------------------------------------
# 3. Cuisine Affinity & Provenance Bonuses
# ---------------------------------------------------------------------------

def test_cuisine_affinity_bonus(planner_service):
    """Verifies that dishes matching preferred_cuisines receive +15 bonus points."""
    dish_dict = discovery_catalog_service._by_id["dish_masala_dosa_001"]  # Indian cuisine

    # Without preference
    score_no_pref, _, cui_bonus_no, _, _, _ = planner_service.compute_dish_score(
        dish=dish_dict,
        target_calories=500.0,
        preferred_cuisines=["italian", "french"],
        recent_assignments={},
        current_day=1,
        same_day_dishes=set(),
    )
    assert cui_bonus_no == 0.0

    # With Indian preference
    score_with_pref, _, cui_bonus_with, _, _, reasons = planner_service.compute_dish_score(
        dish=dish_dict,
        target_calories=500.0,
        preferred_cuisines=["indian", "mexican"],
        recent_assignments={},
        current_day=1,
        same_day_dishes=set(),
    )
    assert cui_bonus_with == 15.0
    assert score_with_pref == score_no_pref + 15.0
    assert any("Cuisine affinity: indian" in r for r in reasons)


def test_provenance_bonus(planner_service):
    """Verifies that verified_reference_match dishes receive +5 provenance bonus."""
    dish_pizza = discovery_catalog_service._by_id["dish_margherita_pizza_017"]
    dish_pizza["nutrition_provenance"] = "verified_reference_match"

    _, _, _, prov_bonus, _, reasons = planner_service.compute_dish_score(
        dish=dish_pizza,
        target_calories=600.0,
        preferred_cuisines=[],
        recent_assignments={},
        current_day=1,
        same_day_dishes=set(),
    )
    assert prov_bonus == 5.0
    assert any("Verified reference nutrition match" in r for r in reasons)


# ---------------------------------------------------------------------------
# 4. Slot Locking
# ---------------------------------------------------------------------------

def test_slot_locking_preservation(planner_service):
    """Verifies that locked slots are preserved unchanged during plan generation."""
    # 1. Generate an initial 1-day plan
    initial_req = GenerateMealPlanRequest(period="1_day")
    initial_plan = planner_service.generate_plan(initial_req)

    # 2. Lock the lunch slot
    lunch_slot = initial_plan.days[0].slots[1]
    assert lunch_slot.meal_category == "lunch"
    locked_lunch = MealPlanSlot(
        slot_id=lunch_slot.slot_id,
        day_number=lunch_slot.day_number,
        meal_category=lunch_slot.meal_category,
        target_calories_kcal=lunch_slot.target_calories_kcal,
        is_locked=True,
        dish=lunch_slot.dish,
    )

    # 3. Regenerate plan with the locked slot provided
    regen_req = GenerateMealPlanRequest(
        period="1_day",
        locked_slots=[locked_lunch],
    )
    regen_plan = planner_service.generate_plan(regen_req)

    regen_lunch = regen_plan.days[0].slots[1]
    assert regen_lunch.is_locked is True
    assert regen_lunch.dish.food_id == lunch_slot.dish.food_id
    assert regen_lunch.dish.score == lunch_slot.dish.score


# ---------------------------------------------------------------------------
# 5. Slot Item Replacement
# ---------------------------------------------------------------------------

def test_replace_slot_item_success(planner_service):
    """Verifies that replace_slot_item replaces current dish with next-best candidate."""
    # 1. Generate a 1-day plan
    plan = planner_service.generate_plan(GenerateMealPlanRequest(period="1_day"))
    lunch_slot = plan.days[0].slots[1]
    original_food_id = lunch_slot.dish.food_id

    # 2. Replace lunch item
    replace_req = ReplaceSlotItemRequest(
        slot_id="day1_lunch",
        current_food_id=original_food_id,
        existing_slots=plan.days[0].slots,
    )
    replace_resp = planner_service.replace_slot_item(replace_req)

    assert replace_resp.success is True
    assert replace_resp.slot_id == "day1_lunch"
    assert replace_resp.new_dish.food_id != original_food_id
    assert replace_resp.new_dish.score > 0.0
    assert replace_resp.recalculated_day_nutrients.calories_kcal > 0.0

