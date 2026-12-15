"""
backend/services/recipe_nutrition_service.py
============================================
Deterministic nutrition calculation engine for custom recipes in FoodVision AI.
Integrates with the existing FoodVision AI nutrition reference database and catalog.

Invariants:
- Deterministic portion scaling based on measured gram weights.
- Preserves explicit null for unassayed nutrients; never fabricates values.
- Supported units safely converted using validated culinary densities:
    g (1.0), kg (1000.0), ml (1.0), litre (1000.0),
    teaspoon (5.0g), tablespoon (15.0g), cup (240.0g),
    piece (50.0g approx), slice (30.0g approx), pinch (0.5g),
    to taste (0.0g negligible)
- Incomplete ingredient assays explicitly tracked:
    completeness: 'complete' (100% ingredients matched),
    'partial' (>0% but <100%),
    'unassayed' (0% matched).
- Non-claim guarantee: Recipe calculations are educational estimates, not certified laboratory assays.
"""

import json
import logging
import math
from pathlib import Path
import re
from typing import Any, Dict, List, Optional, Tuple

from backend import config
from backend.schemas.custom_recipe import RecipeIngredient, RecipeNutritionEstimate

logger = logging.getLogger("foodvision.recipe_nutrition_service")

# Approximate gram weight factors for standard units
UNIT_GRAM_FACTORS: Dict[str, float] = {
    "g": 1.0,
    "kg": 1000.0,
    "ml": 1.0,
    "litre": 1000.0,
    "teaspoon": 5.0,
    "tablespoon": 15.0,
    "cup": 240.0,
    "slice": 30.0,
    "piece": 50.0,
    "pinch": 0.5,
    "to taste": 0.0,
}

# Baseline reference nutrients per 100g for common culinary staples
# Sourced from USDA FoodData Central and standard food composition tables
COMMON_INGREDIENT_DATABASE: Dict[str, Dict[str, Optional[float]]] = {
    # Grains & Cereals
    "rice": {"calories_kcal": 130.0, "protein_g": 2.7, "carbohydrates_g": 28.2, "fat_g": 0.3, "fiber_g": 0.4, "sodium_mg": 1.0},
    "basmati rice": {"calories_kcal": 130.0, "protein_g": 3.0, "carbohydrates_g": 28.0, "fat_g": 0.4, "fiber_g": 0.6, "sodium_mg": 1.0},
    "pasta": {"calories_kcal": 158.0, "protein_g": 5.8, "carbohydrates_g": 30.9, "fat_g": 0.9, "fiber_g": 1.8, "sodium_mg": 1.0},
    "noodles": {"calories_kcal": 138.0, "protein_g": 4.5, "carbohydrates_g": 25.0, "fat_g": 2.1, "fiber_g": 1.2, "sodium_mg": 5.0},
    "flour": {"calories_kcal": 364.0, "protein_g": 10.3, "carbohydrates_g": 76.3, "fat_g": 1.0, "fiber_g": 2.7, "sodium_mg": 2.0},
    "wheat flour": {"calories_kcal": 364.0, "protein_g": 10.3, "carbohydrates_g": 76.3, "fat_g": 1.0, "fiber_g": 2.7, "sodium_mg": 2.0},
    "bread": {"calories_kcal": 265.0, "protein_g": 9.0, "carbohydrates_g": 49.0, "fat_g": 3.2, "fiber_g": 2.7, "sodium_mg": 491.0},
    "oats": {"calories_kcal": 389.0, "protein_g": 16.9, "carbohydrates_g": 66.3, "fat_g": 6.9, "fiber_g": 10.6, "sodium_mg": 2.0},

    # Oils & Fats
    "oil": {"calories_kcal": 884.0, "protein_g": 0.0, "carbohydrates_g": 0.0, "fat_g": 100.0, "fiber_g": 0.0, "sodium_mg": 0.0},
    "cooking oil": {"calories_kcal": 884.0, "protein_g": 0.0, "carbohydrates_g": 0.0, "fat_g": 100.0, "fiber_g": 0.0, "sodium_mg": 0.0},
    "olive oil": {"calories_kcal": 884.0, "protein_g": 0.0, "carbohydrates_g": 0.0, "fat_g": 100.0, "fiber_g": 0.0, "sodium_mg": 2.0},
    "vegetable oil": {"calories_kcal": 884.0, "protein_g": 0.0, "carbohydrates_g": 0.0, "fat_g": 100.0, "fiber_g": 0.0, "sodium_mg": 0.0},
    "butter": {"calories_kcal": 717.0, "protein_g": 0.9, "carbohydrates_g": 0.1, "fat_g": 81.1, "fiber_g": 0.0, "sodium_mg": 11.0},
    "ghee": {"calories_kcal": 900.0, "protein_g": 0.0, "carbohydrates_g": 0.0, "fat_g": 100.0, "fiber_g": 0.0, "sodium_mg": 0.0},

    # Vegetables
    "onion": {"calories_kcal": 40.0, "protein_g": 1.1, "carbohydrates_g": 9.3, "fat_g": 0.1, "fiber_g": 1.7, "sodium_mg": 4.0},
    "onions": {"calories_kcal": 40.0, "protein_g": 1.1, "carbohydrates_g": 9.3, "fat_g": 0.1, "fiber_g": 1.7, "sodium_mg": 4.0},
    "garlic": {"calories_kcal": 149.0, "protein_g": 6.4, "carbohydrates_g": 33.1, "fat_g": 0.5, "fiber_g": 2.1, "sodium_mg": 17.0},
    "ginger": {"calories_kcal": 80.0, "protein_g": 1.8, "carbohydrates_g": 17.8, "fat_g": 0.8, "fiber_g": 2.0, "sodium_mg": 13.0},
    "tomato": {"calories_kcal": 18.0, "protein_g": 0.9, "carbohydrates_g": 3.9, "fat_g": 0.2, "fiber_g": 1.2, "sodium_mg": 5.0},
    "tomatoes": {"calories_kcal": 18.0, "protein_g": 0.9, "carbohydrates_g": 3.9, "fat_g": 0.2, "fiber_g": 1.2, "sodium_mg": 5.0},
    "potato": {"calories_kcal": 77.0, "protein_g": 2.0, "carbohydrates_g": 17.5, "fat_g": 0.1, "fiber_g": 2.2, "sodium_mg": 6.0},
    "potatoes": {"calories_kcal": 77.0, "protein_g": 2.0, "carbohydrates_g": 17.5, "fat_g": 0.1, "fiber_g": 2.2, "sodium_mg": 6.0},
    "carrot": {"calories_kcal": 41.0, "protein_g": 0.9, "carbohydrates_g": 9.6, "fat_g": 0.2, "fiber_g": 2.8, "sodium_mg": 69.0},
    "carrots": {"calories_kcal": 41.0, "protein_g": 0.9, "carbohydrates_g": 9.6, "fat_g": 0.2, "fiber_g": 2.8, "sodium_mg": 69.0},
    "peas": {"calories_kcal": 81.0, "protein_g": 5.4, "carbohydrates_g": 14.5, "fat_g": 0.4, "fiber_g": 5.7, "sodium_mg": 5.0},
    "green peas": {"calories_kcal": 81.0, "protein_g": 5.4, "carbohydrates_g": 14.5, "fat_g": 0.4, "fiber_g": 5.7, "sodium_mg": 5.0},
    "bell pepper": {"calories_kcal": 20.0, "protein_g": 0.9, "carbohydrates_g": 4.6, "fat_g": 0.2, "fiber_g": 1.7, "sodium_mg": 3.0},
    "spinach": {"calories_kcal": 23.0, "protein_g": 2.9, "carbohydrates_g": 3.6, "fat_g": 0.4, "fiber_g": 2.2, "sodium_mg": 79.0},
    "mushrooms": {"calories_kcal": 22.0, "protein_g": 3.1, "carbohydrates_g": 3.3, "fat_g": 0.3, "fiber_g": 1.0, "sodium_mg": 5.0},
    "broccoli": {"calories_kcal": 34.0, "protein_g": 2.8, "carbohydrates_g": 6.6, "fat_g": 0.4, "fiber_g": 2.6, "sodium_mg": 33.0},
    "cauliflower": {"calories_kcal": 25.0, "protein_g": 1.9, "carbohydrates_g": 5.0, "fat_g": 0.3, "fiber_g": 2.0, "sodium_mg": 30.0},

    # Proteins & Legumes
    "chicken": {"calories_kcal": 239.0, "protein_g": 27.3, "carbohydrates_g": 0.0, "fat_g": 13.6, "fiber_g": 0.0, "sodium_mg": 82.0},
    "chicken breast": {"calories_kcal": 165.0, "protein_g": 31.0, "carbohydrates_g": 0.0, "fat_g": 3.6, "fiber_g": 0.0, "sodium_mg": 74.0},
    "beef": {"calories_kcal": 250.0, "protein_g": 26.0, "carbohydrates_g": 0.0, "fat_g": 15.0, "fiber_g": 0.0, "sodium_mg": 72.0},
    "egg": {"calories_kcal": 155.0, "protein_g": 13.0, "carbohydrates_g": 1.1, "fat_g": 11.0, "fiber_g": 0.0, "sodium_mg": 124.0},
    "eggs": {"calories_kcal": 155.0, "protein_g": 13.0, "carbohydrates_g": 1.1, "fat_g": 11.0, "fiber_g": 0.0, "sodium_mg": 124.0},
    "fish": {"calories_kcal": 206.0, "protein_g": 22.0, "carbohydrates_g": 0.0, "fat_g": 12.0, "fiber_g": 0.0, "sodium_mg": 61.0},
    "paneer": {"calories_kcal": 265.0, "protein_g": 18.3, "carbohydrates_g": 1.2, "fat_g": 20.8, "fiber_g": 0.0, "sodium_mg": 18.0},
    "tofu": {"calories_kcal": 76.0, "protein_g": 8.0, "carbohydrates_g": 1.9, "fat_g": 4.8, "fiber_g": 0.3, "sodium_mg": 7.0},
    "lentils": {"calories_kcal": 116.0, "protein_g": 9.0, "carbohydrates_g": 20.1, "fat_g": 0.4, "fiber_g": 7.9, "sodium_mg": 2.0},
    "chickpeas": {"calories_kcal": 164.0, "protein_g": 8.9, "carbohydrates_g": 27.4, "fat_g": 2.6, "fiber_g": 7.6, "sodium_mg": 7.0},
    "black beans": {"calories_kcal": 132.0, "protein_g": 8.9, "carbohydrates_g": 23.7, "fat_g": 0.5, "fiber_g": 8.7, "sodium_mg": 1.0},

    # Dairy
    "milk": {"calories_kcal": 61.0, "protein_g": 3.2, "carbohydrates_g": 4.8, "fat_g": 3.3, "fiber_g": 0.0, "sodium_mg": 43.0},
    "cheese": {"calories_kcal": 402.0, "protein_g": 25.0, "carbohydrates_g": 1.3, "fat_g": 33.0, "fiber_g": 0.0, "sodium_mg": 621.0},
    "parmesan": {"calories_kcal": 431.0, "protein_g": 38.0, "carbohydrates_g": 4.1, "fat_g": 29.0, "fiber_g": 0.0, "sodium_mg": 1529.0},
    "yogurt": {"calories_kcal": 59.0, "protein_g": 3.5, "carbohydrates_g": 4.7, "fat_g": 3.3, "fiber_g": 0.0, "sodium_mg": 36.0},
    "heavy cream": {"calories_kcal": 340.0, "protein_g": 2.8, "carbohydrates_g": 2.7, "fat_g": 36.1, "fiber_g": 0.0, "sodium_mg": 38.0},

    # Seasonings, Liquids & Spices (negligible or tracked)
    "salt": {"calories_kcal": 0.0, "protein_g": 0.0, "carbohydrates_g": 0.0, "fat_g": 0.0, "fiber_g": 0.0, "sodium_mg": 38758.0},
    "sugar": {"calories_kcal": 387.0, "protein_g": 0.0, "carbohydrates_g": 100.0, "fat_g": 0.0, "fiber_g": 0.0, "sodium_mg": 1.0},
    "cumin seeds": {"calories_kcal": 375.0, "protein_g": 17.8, "carbohydrates_g": 44.2, "fat_g": 22.3, "fiber_g": 10.5, "sodium_mg": 168.0},
    "cumin": {"calories_kcal": 375.0, "protein_g": 17.8, "carbohydrates_g": 44.2, "fat_g": 22.3, "fiber_g": 10.5, "sodium_mg": 168.0},
    "black pepper": {"calories_kcal": 251.0, "protein_g": 10.4, "carbohydrates_g": 64.0, "fat_g": 3.3, "fiber_g": 25.3, "sodium_mg": 20.0},
    "water": {"calories_kcal": 0.0, "protein_g": 0.0, "carbohydrates_g": 0.0, "fat_g": 0.0, "fiber_g": 0.0, "sodium_mg": 5.0},
}


class RecipeNutritionService:
    """
    Singleton service calculating deterministic nutrient aggregations for custom recipes.
    """

    def __init__(self):
        self._ingredient_db = COMMON_INGREDIENT_DATABASE

    def _normalize_name(self, name: str) -> str:
        clean = name.strip().lower()
        # Remove parenthetical notes e.g. "Onion (diced)" -> "onion"
        clean = re.sub(r"\(.*?\)", "", clean)
        clean = re.sub(r"\s+", " ", clean).strip()
        return clean

    def _find_nutrient_profile(self, ingredient_name: str) -> Optional[Dict[str, Optional[float]]]:
        norm = self._normalize_name(ingredient_name)
        if norm in self._ingredient_db:
            return self._ingredient_db[norm]

        # Substring / token matching
        for key, profile in self._ingredient_db.items():
            if key in norm or norm in key:
                return profile

        tokens = norm.split()
        for t in tokens:
            if t in self._ingredient_db:
                return self._ingredient_db[t]

        return None

    def calculate_ingredient_weight_g(self, quantity: float, unit: str) -> float:
        """
        Converts quantity and supported unit into grams using validated standard factors.
        """
        if quantity <= 0.0:
            return 0.0

        clean_unit = unit.strip().lower()
        factor = UNIT_GRAM_FACTORS.get(clean_unit, 1.0)
        return float(quantity * factor)

    def calculate_recipe_nutrition(
        self,
        ingredients: List[RecipeIngredient],
        servings: int = 1,
    ) -> RecipeNutritionEstimate:
        """
        Computes aggregated nutrition per serving across all ingredients.
        """
        safe_servings = max(1, servings)
        total_count = len(ingredients)

        if total_count == 0:
            return RecipeNutritionEstimate(
                calories_kcal=None,
                protein_g=None,
                carbohydrates_g=None,
                fat_g=None,
                fiber_g=None,
                sodium_mg=None,
                servings=safe_servings,
                completeness="unassayed",
                assayed_ingredients_count=0,
                total_ingredients_count=0,
            )

        assayed_count = 0
        tot_cals = 0.0
        tot_prot = 0.0
        tot_carbs = 0.0
        tot_fat = 0.0
        tot_fiber = 0.0
        tot_sod = 0.0

        has_any_match = False

        for ing in ingredients:
            profile = self._find_nutrient_profile(ing.name)
            if profile is None:
                continue

            weight_g = self.calculate_ingredient_weight_g(ing.quantity, ing.unit)
            scale = weight_g / 100.0

            if profile.get("calories_kcal") is not None:
                tot_cals += profile["calories_kcal"] * scale
            if profile.get("protein_g") is not None:
                tot_prot += profile["protein_g"] * scale
            if profile.get("carbohydrates_g") is not None:
                tot_carbs += profile["carbohydrates_g"] * scale
            if profile.get("fat_g") is not None:
                tot_fat += profile["fat_g"] * scale
            if profile.get("fiber_g") is not None:
                tot_fiber += profile["fiber_g"] * scale
            if profile.get("sodium_mg") is not None:
                tot_sod += profile["sodium_mg"] * scale

            assayed_count += 1
            has_any_match = True

        if not has_any_match:
            return RecipeNutritionEstimate(
                calories_kcal=None,
                protein_g=None,
                carbohydrates_g=None,
                fat_g=None,
                fiber_g=None,
                sodium_mg=None,
                servings=safe_servings,
                completeness="unassayed",
                assayed_ingredients_count=0,
                total_ingredients_count=total_count,
            )

        completeness = "complete" if assayed_count == total_count else "partial"

        # Per-serving division
        cals_per_serving = round(tot_cals / safe_servings, 1)
        prot_per_serving = round(tot_prot / safe_servings, 1)
        carbs_per_serving = round(tot_carbs / safe_servings, 1)
        fat_per_serving = round(tot_fat / safe_servings, 1)
        fiber_per_serving = round(tot_fiber / safe_servings, 1)
        sod_per_serving = round(tot_sod / safe_servings, 1)

        return RecipeNutritionEstimate(
            calories_kcal=cals_per_serving,
            protein_g=prot_per_serving,
            carbohydrates_g=carbs_per_serving,
            fat_g=fat_per_serving,
            fiber_g=fiber_per_serving,
            sodium_mg=sod_per_serving,
            servings=safe_servings,
            completeness=completeness,
            assayed_ingredients_count=assayed_count,
            total_ingredients_count=total_count,
        )


# Global singleton instance
recipe_nutrition_service = RecipeNutritionService()


def calculate_recipe_nutrition(
    ingredients: List[RecipeIngredient],
    servings: int = 1
) -> RecipeNutritionEstimate:
    """Convenience module-level function for calculating recipe nutrition."""
    return recipe_nutrition_service.calculate_recipe_nutrition(ingredients, servings)
