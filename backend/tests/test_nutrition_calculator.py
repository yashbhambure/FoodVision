"""
backend/tests/test_nutrition_calculator.py
==========================================
Unit and mathematical tests for NutritionCalculatorService (Phase 5B).
Verifies:
  1. Standard reference portion calculation
  2. Half-portion calculation
  3. Double-portion calculation
  4. Minimum portion (1.0g)
  5. Maximum portion (2000.0g)
  6. Invalid portion boundary rejection
  7. Multi-dish nutrient aggregation
  8. Decimal precision rules
  9. Null versus zero distinction
  10. Provenance preservation
  11. Unknown food ID error handling
  12. NaN and infinity rejection
  13. Target progress calculation and unclamped percentage
"""

import math
import pytest

from backend.schemas.nutrition_intelligence import (
    DailyNutrientValues,
    NutritionTargets,
    PortionCalculationItem,
)
from backend.services.discovery_catalog_service import (
    DishNotFoundError,
    discovery_catalog_service,
)
from backend.services.nutrition_calculator_service import (
    NutritionCalculatorService,
)


@pytest.fixture
def calc_service():
    """Provides NutritionCalculatorService instance with loaded catalog."""
    return NutritionCalculatorService(catalog_service=discovery_catalog_service)


def test_standard_reference_portion_calculation(calc_service):
    """Verifies that consuming exactly reference portion yields exact reference nutrients."""
    # dish_masala_dosa_001 has ref weight 220g
    dish = discovery_catalog_service.get_dish_by_id("dish_masala_dosa_001")
    ref_weight = dish.serving_assumptions.portion_weight_g
    assert ref_weight == 220.0

    nutrients, name, ref_p, prov, inc = calc_service.calculate_portion_nutrients(
        "dish_masala_dosa_001",
        ref_weight,
    )
    assert name == "Masala Dosa"
    assert ref_p == 220.0
    assert nutrients.calories_kcal == dish.nutrition_summary.calories_kcal
    assert nutrients.protein_g == dish.nutrition_summary.protein_g
    assert nutrients.carbohydrates_g == dish.nutrition_summary.carbohydrates_g
    assert nutrients.fat_g == dish.nutrition_summary.fat_g
    assert nutrients.fiber_g == dish.nutrition_summary.fiber_g
    assert nutrients.sodium_mg == dish.nutrition_summary.sodium_mg


def test_half_portion_calculation(calc_service):
    """Verifies 0.5x scaling formula: N_consumed = N_ref * (W_consumed / W_ref)."""
    dish = discovery_catalog_service.get_dish_by_id("dish_masala_dosa_001")
    ref_weight = dish.serving_assumptions.portion_weight_g
    half_weight = ref_weight / 2.0

    nutrients, _, _, _, _ = calc_service.calculate_portion_nutrients(
        "dish_masala_dosa_001",
        half_weight,
    )
    expected_cal = round(dish.nutrition_summary.calories_kcal * 0.5, 1)
    expected_prot = round(dish.nutrition_summary.protein_g * 0.5, 2)
    expected_carbs = round(dish.nutrition_summary.carbohydrates_g * 0.5, 2)
    expected_fat = round(dish.nutrition_summary.fat_g * 0.5, 2)

    assert nutrients.calories_kcal == expected_cal
    assert nutrients.protein_g == expected_prot
    assert nutrients.carbohydrates_g == expected_carbs
    assert nutrients.fat_g == expected_fat


def test_double_portion_calculation(calc_service):
    """Verifies 2.0x scaling formula."""
    dish = discovery_catalog_service.get_dish_by_id("dish_masala_dosa_001")
    ref_weight = dish.serving_assumptions.portion_weight_g
    double_weight = ref_weight * 2.0

    nutrients, _, _, _, _ = calc_service.calculate_portion_nutrients(
        "dish_masala_dosa_001",
        double_weight,
    )
    expected_cal = round(dish.nutrition_summary.calories_kcal * 2.0, 1)
    assert nutrients.calories_kcal == expected_cal


def test_min_and_max_valid_portion(calc_service):
    """Verifies accepted portions at exact boundaries: 1.0g and 2000.0g."""
    nutrients_min, _, _, _, _ = calc_service.calculate_portion_nutrients("dish_masala_dosa_001", 1.0)
    assert nutrients_min.calories_kcal >= 0.0

    nutrients_max, _, _, _, _ = calc_service.calculate_portion_nutrients("dish_masala_dosa_001", 2000.0)
    assert nutrients_max.calories_kcal > 0.0


def test_invalid_portion_rejection(calc_service):
    """Verifies rejection of invalid portion weights (<1.0g, >2000.0g, NaN, Inf)."""
    with pytest.raises(ValueError):
        calc_service.calculate_portion_nutrients("dish_masala_dosa_001", 0.0)

    with pytest.raises(ValueError):
        calc_service.calculate_portion_nutrients("dish_masala_dosa_001", -50.0)

    with pytest.raises(ValueError):
        calc_service.calculate_portion_nutrients("dish_masala_dosa_001", 2000.1)

    with pytest.raises(ValueError):
        calc_service.calculate_portion_nutrients("dish_masala_dosa_001", float("nan"))

    with pytest.raises(ValueError):
        calc_service.calculate_portion_nutrients("dish_masala_dosa_001", float("inf"))


def test_multi_dish_aggregation(calc_service):
    """Verifies aggregation of multiple dishes into combined totals."""
    n1, _, _, _, _ = calc_service.calculate_portion_nutrients("dish_masala_dosa_001", 220.0)
    n2, _, _, _, _ = calc_service.calculate_portion_nutrients("dish_falafel_plate_049", 100.0)

    aggregated, incomplete = calc_service.aggregate_nutrients([n1, n2])
    expected_cal = round(n1.calories_kcal + n2.calories_kcal, 1)
    expected_prot = round(n1.protein_g + n2.protein_g, 2)
    expected_carbs = round(n1.carbohydrates_g + n2.carbohydrates_g, 2)
    expected_fat = round(n1.fat_g + n2.fat_g, 2)

    assert aggregated.calories_kcal == expected_cal
    assert aggregated.protein_g == expected_prot
    assert aggregated.carbohydrates_g == expected_carbs
    assert aggregated.fat_g == expected_fat


def test_null_versus_zero_preservation(calc_service):
    """Verifies that unassayed null values remain None, while measured 0.0 values remain 0.0."""
    # Create explicit test values
    dish_with_zero = DailyNutrientValues(
        calories_kcal=250.0,
        protein_g=30.0,
        carbohydrates_g=0.0,  # Measured 0.0g
        fat_g=12.0,
        fiber_g=0.0,          # Measured 0.0g
        sodium_mg=80.0,
    )
    dish_with_null = DailyNutrientValues(
        calories_kcal=150.0,
        protein_g=5.0,
        carbohydrates_g=20.0,
        fat_g=2.0,
        fiber_g=None,         # Unassayed
        sodium_mg=None,       # Unassayed
    )

    aggregated, incomplete = calc_service.aggregate_nutrients([dish_with_zero, dish_with_null])
    assert aggregated.carbohydrates_g == 20.0
    # fiber_g had one 0.0 and one None -> known sum is 0.0, but incomplete flagged
    assert aggregated.fiber_g == 0.0
    assert "fiber_g" in incomplete
    assert "sodium_mg" in incomplete


def test_provenance_preservation(calc_service):
    """Verifies that provenance distinguishes verified vs estimated reference matches."""
    # Check verified item (e.g. pizza)
    _, _, _, prov_pizza, _ = calc_service.calculate_portion_nutrients("dish_margherita_pizza_017", 150.0)
    assert prov_pizza in ["verified_reference_match", "estimated_reference_match"]

    # Check estimated item
    _, _, _, prov_dosa, _ = calc_service.calculate_portion_nutrients("dish_masala_dosa_001", 220.0)
    assert prov_dosa == "estimated_reference_match"


def test_unknown_food_id(calc_service):
    """Verifies DishNotFoundError raised for unregistered dish IDs."""
    with pytest.raises(DishNotFoundError):
        calc_service.calculate_portion_nutrients("dish_non_existent_999", 100.0)


def test_target_progress_unclamped_calculation(calc_service):
    """Verifies progress calculation allows values > 100% without silent clamping."""
    targets = NutritionTargets(
        calories_kcal=2000.0,
        protein_g=100.0,
        carbohydrates_g=250.0,
        fat_g=65.0,
        fiber_g=28.0,
        sodium_mg=2300.0,
    )
    # Exceeded calories (2400 kcal)
    consumed = DailyNutrientValues(
        calories_kcal=2400.0,
        protein_g=80.0,
        carbohydrates_g=300.0,
        fat_g=50.0,
        fiber_g=20.0,
        sodium_mg=2100.0,
    )

    progress = calc_service.calculate_target_progress(consumed, targets)
    cal_prog = progress["calories_kcal"]

    assert cal_prog.target_value == 2000.0
    assert cal_prog.consumed_value == 2400.0
    assert cal_prog.remaining_value == -400.0
    assert cal_prog.progress_pct == 120.0  # Exactly 120%, not clamped to 100%
    assert cal_prog.is_exceeded is True
    assert cal_prog.surplus_value == 400.0

    # Under target protein
    prot_prog = progress["protein_g"]
    assert prot_prog.remaining_value == 20.0
    assert prot_prog.progress_pct == 80.0
    assert prot_prog.is_exceeded is False
    assert prot_prog.surplus_value == 0.0


def test_target_progress_zero_target_null_progress(calc_service):
    """Verifies that progress_pct is None when target_value is 0.0 (division undefined)."""
    targets = NutritionTargets(
        calories_kcal=2000.0,
        protein_g=100.0,
        carbohydrates_g=250.0,
        fat_g=65.0,
        fiber_g=0.0,
        sodium_mg=0.0,
    )
    consumed = DailyNutrientValues(
        calories_kcal=500.0,
        protein_g=25.0,
        carbohydrates_g=50.0,
        fat_g=15.0,
        fiber_g=10.0,
        sodium_mg=500.0,
    )
    progress = calc_service.calculate_target_progress(consumed, targets)
    assert progress["fiber_g"].target_value == 0.0
    assert progress["fiber_g"].consumed_value == 10.0
    assert progress["fiber_g"].remaining_value == -10.0
    assert progress["fiber_g"].progress_pct is None  # Undefined division represented as None
    assert progress["fiber_g"].is_exceeded is True
    assert progress["fiber_g"].surplus_value == 10.0

    assert progress["sodium_mg"].target_value == 0.0
    assert progress["sodium_mg"].consumed_value == 500.0
    assert progress["sodium_mg"].remaining_value == -500.0
    assert progress["sodium_mg"].progress_pct is None  # Undefined division represented as None
    assert progress["sodium_mg"].is_exceeded is True
    assert progress["sodium_mg"].surplus_value == 500.0

    assert progress["calories_kcal"].progress_pct == 25.0


def test_process_calculation_request(calc_service):
    """Verifies full batch calculation pipeline."""
    items = [
        PortionCalculationItem(food_id="dish_masala_dosa_001", consumed_weight_g=220.0),
        PortionCalculationItem(food_id="dish_falafel_plate_049", consumed_weight_g=150.0),
    ]
    resp = calc_service.process_calculation_request(items)
    assert resp.success is True
    assert len(resp.items) == 2
    assert resp.aggregated_nutrients.calories_kcal > 0.0
    assert "Nutritional values are calculated" in resp.disclaimer

