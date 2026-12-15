"""
backend/services/nutrition_calculator_service.py
================================================
Centralized, deterministic nutrition calculation engine for FoodVision AI Phase 5.
Implements:
  - Exact portion-scaled calculations: N_consumed = N_reference * (W_consumed / W_reference)
  - Explicit null vs. zero distinction (unassayed nutrients remain None, measured 0.0 preserved)
  - Decimal-safe rounding (calories 1 dec, macros 2 dec, sodium 1 dec)
  - Multi-dish nutrient aggregation with incomplete assay tracking
  - Target allowance and unclamped progress percentage calculations
  - Provenance preservation (verified_reference_match vs. estimated_reference_match)
"""

import logging
import math
from typing import Any, Dict, List, Optional, Tuple

from backend.schemas.nutrition_intelligence import (
    DailyNutrientSummary,
    DailyNutrientValues,
    NutritionTargets,
    PortionCalculationItem,
    PortionCalculationResponse,
    PortionCalculationResultItem,
    TargetProgress,
)
from backend.services.discovery_catalog_service import (
    DishNotFoundError,
    DiscoveryCatalogService,
    get_discovery_catalog_service,
)

logger = logging.getLogger("foodvision.nutrition.calculator")


class NutritionCalculationError(Exception):
    """Base exception for nutrition calculation failures."""
    pass


class NutritionCalculatorService:
    """
    Singleton calculation service providing deterministic nutrient scaling,
    multi-dish aggregation, and target progress evaluation.
    """

    def __init__(self, catalog_service: Optional[DiscoveryCatalogService] = None):
        self._catalog_service = catalog_service or get_discovery_catalog_service()

    def calculate_portion_nutrients(
        self,
        food_id: str,
        consumed_weight_g: float,
    ) -> Tuple[DailyNutrientValues, str, float, str, List[str]]:
        """
        Calculates portion-scaled nutrient values for a single catalog dish.
        
        Formula:
            N_consumed = N_reference * (W_consumed / W_reference)
            
        Returns:
            (nutrients, dish_name, reference_portion_g, provenance, incomplete_nutrients)
            
        Raises:
            DishNotFoundError: If food_id is not in catalog.
            ValueError: If consumed_weight_g is not in [1.0, 2000.0g].
        """
        if not (1.0 <= consumed_weight_g <= 2000.0) or math.isnan(consumed_weight_g) or math.isinf(consumed_weight_g):
            raise ValueError(f"consumed_weight_g must be between 1.0g and 2000.0g (got {consumed_weight_g})")

        dish = self._catalog_service.get_dish_by_id(food_id)
        if not dish.serving_assumptions or not dish.serving_assumptions.portion_weight_g:
            raise NutritionCalculationError(f"Dish '{food_id}' lacks valid portion_weight_g in catalog.")

        ref_weight = float(dish.serving_assumptions.portion_weight_g)
        if ref_weight <= 0.0:
            raise NutritionCalculationError(f"Dish '{food_id}' has non-positive portion_weight_g ({ref_weight}g).")

        scale = consumed_weight_g / ref_weight
        nut_sum = dish.nutrition_summary

        if not nut_sum:
            raise NutritionCalculationError(f"Dish '{food_id}' lacks nutrition_summary in catalog.")

        incomplete_nutrients: List[str] = []

        # Scaled Energy (1 decimal place)
        scaled_calories = round(float(nut_sum.calories_kcal) * scale, 1)

        # Scaled Macronutrients (2 decimal places)
        scaled_protein = round(float(nut_sum.protein_g) * scale, 2)
        scaled_carbs = round(float(nut_sum.carbohydrates_g) * scale, 2)
        scaled_fat = round(float(nut_sum.fat_g) * scale, 2)

        # Scaled Fiber (2 decimal places, nullable)
        if nut_sum.fiber_g is not None:
            scaled_fiber: Optional[float] = round(float(nut_sum.fiber_g) * scale, 2)
        else:
            scaled_fiber = None
            incomplete_nutrients.append("fiber_g")

        # Scaled Sodium (1 decimal place, nullable)
        if nut_sum.sodium_mg is not None:
            scaled_sodium: Optional[float] = round(float(nut_sum.sodium_mg) * scale, 1)
        else:
            scaled_sodium = None
            incomplete_nutrients.append("sodium_mg")

        nutrients = DailyNutrientValues(
            calories_kcal=scaled_calories,
            protein_g=scaled_protein,
            carbohydrates_g=scaled_carbs,
            fat_g=scaled_fat,
            fiber_g=scaled_fiber,
            sodium_mg=scaled_sodium,
        )

        dish_name = dish.name
        provenance = dish.nutrition_provenance or "estimated_reference_match"

        return nutrients, dish_name, ref_weight, provenance, incomplete_nutrients

    def aggregate_nutrients(
        self,
        nutrients_list: List[DailyNutrientValues],
    ) -> Tuple[DailyNutrientValues, List[str]]:
        """
        Aggregates multiple DailyNutrientValues records into a single combined total.
        
        Preserves Null vs. Zero:
        - If all dishes have fiber_g=None, aggregate fiber_g is None.
        - If some dishes have fiber_g and some have None, the known subtotal is computed,
          and 'fiber_g' is appended to incomplete_nutrients.
        - Measured 0.0 values contribute to the sum as 0.0.
        """
        if not nutrients_list:
            return DailyNutrientValues(
                calories_kcal=0.0,
                protein_g=0.0,
                carbohydrates_g=0.0,
                fat_g=0.0,
                fiber_g=0.0,
                sodium_mg=0.0,
            ), []

        total_calories = 0.0
        total_protein = 0.0
        total_carbs = 0.0
        total_fat = 0.0

        fiber_values: List[float] = []
        sodium_values: List[float] = []
        incomplete_nutrients: List[str] = []

        has_missing_fiber = False
        has_missing_sodium = False

        for n in nutrients_list:
            total_calories += n.calories_kcal
            total_protein += n.protein_g
            total_carbs += n.carbohydrates_g
            total_fat += n.fat_g

            if n.fiber_g is not None:
                fiber_values.append(n.fiber_g)
            else:
                has_missing_fiber = True

            if n.sodium_mg is not None:
                sodium_values.append(n.sodium_mg)
            else:
                has_missing_sodium = True

        # Aggregate fiber
        if fiber_values:
            total_fiber: Optional[float] = round(sum(fiber_values), 2)
        else:
            total_fiber = None

        if has_missing_fiber:
            incomplete_nutrients.append("fiber_g")

        # Aggregate sodium
        if sodium_values:
            total_sodium: Optional[float] = round(sum(sodium_values), 1)
        else:
            total_sodium = None

        if has_missing_sodium:
            incomplete_nutrients.append("sodium_mg")

        aggregated = DailyNutrientValues(
            calories_kcal=round(total_calories, 1),
            protein_g=round(total_protein, 2),
            carbohydrates_g=round(total_carbs, 2),
            fat_g=round(total_fat, 2),
            fiber_g=total_fiber,
            sodium_mg=total_sodium,
        )

        return aggregated, incomplete_nutrients

    def calculate_target_progress(
        self,
        consumed: DailyNutrientValues,
        targets: NutritionTargets,
    ) -> Dict[str, TargetProgress]:
        """
        Computes progress percentage, remaining allowance, and surplus against daily targets.
        
        Mathematical Rules:
        - remaining_value = round(target_value - consumed_value, precision)
        - progress_pct = round((consumed_value / target_value) * 100, 1) if target_value > 0 else 0.0
        - is_exceeded = consumed_value > target_value
        - surplus_value = round(max(0.0, consumed_value - target_value), precision)
        - NEVER clamp progress_pct to 100%.
        """
        results: Dict[str, TargetProgress] = {}

        fields_to_eval = [
            ("calories_kcal", targets.calories_kcal, consumed.calories_kcal, 1),
            ("protein_g", targets.protein_g, consumed.protein_g, 2),
            ("carbohydrates_g", targets.carbohydrates_g, consumed.carbohydrates_g, 2),
            ("fat_g", targets.fat_g, consumed.fat_g, 2),
        ]

        if targets.fiber_g is not None and consumed.fiber_g is not None:
            fields_to_eval.append(("fiber_g", targets.fiber_g, consumed.fiber_g, 2))

        if targets.sodium_mg is not None and consumed.sodium_mg is not None:
            fields_to_eval.append(("sodium_mg", targets.sodium_mg, consumed.sodium_mg, 1))

        for name, target_val, consumed_val, prec in fields_to_eval:
            if target_val > 0.0:
                progress_pct = round((consumed_val / target_val) * 100.0, 1)
            else:
                progress_pct = None

            remaining = round(target_val - consumed_val, prec)
            is_exceeded = consumed_val > target_val
            surplus = round(max(0.0, consumed_val - target_val), prec)

            results[name] = TargetProgress(
                target_value=round(target_val, prec),
                consumed_value=round(consumed_val, prec),
                remaining_value=remaining,
                progress_pct=progress_pct,
                is_exceeded=is_exceeded,
                surplus_value=surplus,
            )

        return results

    def process_calculation_request(
        self,
        request_items: List[PortionCalculationItem],
    ) -> PortionCalculationResponse:
        """
        Calculates each requested portion item and returns items plus combined aggregates.
        """
        result_items: List[PortionCalculationResultItem] = []
        nutrients_list: List[DailyNutrientValues] = []
        all_incomplete_nutrients: set = set()

        for item in request_items:
            nutrients, name, ref_weight, prov, inc = self.calculate_portion_nutrients(
                item.food_id,
                item.consumed_weight_g,
            )
            result_items.append(
                PortionCalculationResultItem(
                    food_id=item.food_id,
                    dish_name=name,
                    consumed_weight_g=item.consumed_weight_g,
                    reference_portion_g=ref_weight,
                    nutrients=nutrients,
                    nutrition_provenance=prov,  # type: ignore[arg-type]
                    incomplete_nutrients=inc,
                )
            )
            nutrients_list.append(nutrients)
            all_incomplete_nutrients.update(inc)

        aggregated, agg_incomplete = self.aggregate_nutrients(nutrients_list)
        all_incomplete_nutrients.update(agg_incomplete)

        return PortionCalculationResponse(
            items=result_items,
            aggregated_nutrients=aggregated,
            incomplete_nutrients=sorted(list(all_incomplete_nutrients)),
        )


# Global service singleton
nutrition_calculator_service = NutritionCalculatorService()


def get_nutrition_calculator_service() -> NutritionCalculatorService:
    """FastAPI dependency provider."""
    return nutrition_calculator_service

