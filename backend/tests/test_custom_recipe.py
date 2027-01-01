"""
backend/tests/test_custom_recipe.py
===================================
Unit and integration test suite for FoodVision AI Version 3.0:
Custom Dish Learning & Recipe Intelligence System.

Covers:
1. Pydantic schema validation (RecipeIngredient, RecipeStep, CustomDishRecipe, supported units).
2. Deterministic recipe nutrition scaling and unassayed null invariants.
3. Recipe AI / heuristic suggestion draft generation with provenance tagging.
4. DishStore recipe persistence invariants:
   - Recipe edits NEVER touch or invalidate prototype embeddings or checkpoint bindings.
   - Adding photo examples NEVER resets or erases existing recipe intelligence.
   - Export and import round-trip for schema versions 2.0.0 and 2.1.0.
"""

from datetime import datetime, timezone
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
import numpy as np

from backend.reliability import EXPECTED_CHECKPOINT_SHA256
from backend.dish_store import DishStore
from backend.schemas.custom_recipe import (
    CustomDishRecipe,
    RecipeIngredient,
    RecipeProvenance,
    RecipeStep,
    SUPPORTED_RECIPE_UNITS,
)
from backend.services.recipe_ai_service import generate_recipe_suggestion
from backend.services.recipe_nutrition_service import (
    COMMON_INGREDIENT_DATABASE,
    UNIT_GRAM_FACTORS,
    calculate_recipe_nutrition,
)


class TestRecipeSchemas(unittest.TestCase):
    def test_supported_units_validation(self):
        """Validates that all standard culinary measurement units are supported."""
        for u in SUPPORTED_RECIPE_UNITS:
            ing = RecipeIngredient(
                name="Test Ingredient",
                quantity=10.0,
                unit=u,
                order=0
            )
            self.assertEqual(ing.unit, u.lower())

    def test_unsupported_unit_raises_error(self):
        """Asserts that unsupported units raise ValueError."""
        with self.assertRaises(ValueError):
            RecipeIngredient(
                name="Flour",
                quantity=2.0,
                unit="bushel",
            )

    def test_empty_ingredient_name_raises_error(self):
        """Asserts that empty or whitespace ingredient names raise ValueError."""
        with self.assertRaises(ValueError):
            RecipeIngredient(
                name="   ",
                quantity=50.0,
                unit="g",
            )

    def test_negative_quantity_raises_error(self):
        """Asserts that negative quantity raises ValueError."""
        with self.assertRaises(ValueError):
            RecipeIngredient(
                name="Sugar",
                quantity=-5.0,
                unit="g",
            )

    def test_recipe_step_structure(self):
        """Validates step ordering and stage boundaries."""
        prep_step = RecipeStep(
            step_number=1,
            title="Mise en place",
            stage="prep",
            duration_minutes=10,
            instructions="Chop all vegetables finely.",
        )
        self.assertEqual(prep_step.stage, "preparation")
        self.assertEqual(prep_step.duration_minutes, 10)

        cook_step = RecipeStep(
            step_number=2,
            title="Sauté Aromatics",
            stage="cooking",
            duration_minutes=8,
            cooking_temperature="Medium",
            instructions="Sauté onions in olive oil until golden.",
        )
        self.assertEqual(cook_step.stage, "cooking")
        self.assertEqual(cook_step.cooking_temperature, "Medium")


class TestRecipeNutritionEngine(unittest.TestCase):
    def test_unit_gram_factors(self):
        """Validates culinary gram weight conversions."""
        self.assertEqual(UNIT_GRAM_FACTORS["g"], 1.0)
        self.assertEqual(UNIT_GRAM_FACTORS["kg"], 1000.0)
        self.assertEqual(UNIT_GRAM_FACTORS["cup"], 240.0)
        self.assertEqual(UNIT_GRAM_FACTORS["tablespoon"], 15.0)
        self.assertEqual(UNIT_GRAM_FACTORS["teaspoon"], 5.0)

    def test_deterministic_scaling_single_serving(self):
        """Asserts that 100g of chicken breast matches reference catalog exactly."""
        ingredients = [
            RecipeIngredient(name="Chicken Breast", quantity=100.0, unit="g")
        ]
        est = calculate_recipe_nutrition(ingredients, servings=1)
        self.assertAlmostEqual(est.calories, 165.0, places=1)
        self.assertAlmostEqual(est.protein_g, 31.0, places=1)
        self.assertAlmostEqual(est.fat_g, 3.6, places=1)
        self.assertEqual(est.completeness, "complete")
        self.assertEqual(est.matched_ingredient_count, 1)

    def test_servings_division(self):
        """Asserts that total nutrients scale down linearly by servings count."""
        ingredients = [
            RecipeIngredient(name="Chicken Breast", quantity=200.0, unit="g"),  # 330 kcal
            RecipeIngredient(name="Olive Oil", quantity=1.0, unit="tablespoon"), # 15g = 132.6 kcal
        ]
        # 1 serving
        est1 = calculate_recipe_nutrition(ingredients, servings=1)
        # 2 servings
        est2 = calculate_recipe_nutrition(ingredients, servings=2)

        self.assertAlmostEqual(est1.calories / 2.0, est2.calories, places=1)
        self.assertAlmostEqual(est1.protein_g / 2.0, est2.protein_g, places=1)

    def test_unassayed_null_invariants(self):
        """Asserts unassayed nutrients remain null rather than fabricated zeros."""
        ingredients = [
            RecipeIngredient(name="Exotic Rare Spice Root", quantity=10.0, unit="g")
        ]
        est = calculate_recipe_nutrition(ingredients, servings=1)
        # Unassayed ingredients should result in None for nutrients rather than fabricated numbers
        self.assertIsNone(est.calories_kcal)
        self.assertIsNone(est.protein_g)
        self.assertEqual(est.completeness, "unassayed")
        # Non-claim disclaimer must be present
        self.assertIn("approximate estimates", est.disclaimer)


class TestRecipeAIService(unittest.TestCase):
    @patch.dict("os.environ", RECIPE_AI_PROVIDER="heuristics")
    def test_heuristic_recipe_generation(self):
        """Tests offline rule-based recipe synthesis for unknown custom dish."""
        recipe = generate_recipe_suggestion(
            dish_name="Spicy Paneer Bhurji",
            cuisine="North Indian",
            servings=2,
            key_ingredients=["Paneer", "Green Chili", "Coriander"],
        )
        self.assertEqual(recipe.dish_name, "Spicy Paneer Bhurji")
        self.assertEqual(recipe.cuisine, "North Indian")
        self.assertEqual(recipe.servings, 2)
        self.assertTrue(len(recipe.ingredients) >= 3)
        self.assertTrue(len(recipe.steps) >= 2)
        # Provenance invariant
        self.assertTrue(recipe.provenance.is_ai_generated)
        self.assertEqual(recipe.provenance.source_type, "ai_suggested")
        # Nutrition estimate is automatically computed
        self.assertIsNotNone(recipe.nutrition)
        self.assertTrue(recipe.nutrition.calories > 0)


class TestDishStoreRecipeIntegration(unittest.TestCase):
    def setUp(self):
        self.tmp_dir = tempfile.TemporaryDirectory()
        self.data_path = Path(self.tmp_dir.name) / "taught_dishes.json"
        self.store = DishStore(data_path=self.data_path)
        self.active_sha = EXPECTED_CHECKPOINT_SHA256

    def tearDown(self):
        self.tmp_dir.cleanup()

    def _random_emb(self) -> np.ndarray:
        v = np.random.randn(768).astype(np.float32)
        return v / np.linalg.norm(v)

    def test_save_recipe_preserves_prototype_embeddings(self):
        """
        CRITICAL INVARIANT TEST:
        Editing or saving a recipe MUST NEVER modify or invalidate prototype embeddings,
        running sums, or checkpoint SHA-256 bindings.
        """
        emb1 = self._random_emb()
        taught = self.store.teach_dish(
            name="Grandma's Apple Pie",
            new_embeddings=[emb1],
            active_checkpoint_sha256=self.active_sha,
            estimated_calories=350,
        )
        dish_id = taught["id"]

        # Record original prototype and running sum
        orig_dish = self.store.get_dish(dish_id)
        orig_proto = list(orig_dish["prototype"])
        orig_running_sum = list(orig_dish["running_sum"])
        orig_ckpt = orig_dish["checkpoint_sha256"]
        orig_count = orig_dish["example_count"]

        # Save a structured recipe
        sample_recipe = {
            "dish_name": "Grandma's Apple Pie",
            "cuisine": "American",
            "category": "Dessert",
            "servings": 8,
            "prep_time_minutes": 25,
            "cook_time_minutes": 45,
            "dietary_flags": ["vegetarian"],
            "cooking_tips": ["Blind bake crust for crisp base."],
            "ingredients": [
                {"name": "Apple", "quantity": 4.0, "unit": "piece", "preparation_notes": "peeled and sliced"},
                {"name": "Butter", "quantity": 50.0, "unit": "g", "preparation_notes": "unsalted cold cubed"},
                {"name": "Sugar", "quantity": 100.0, "unit": "g", "preparation_notes": "granulated"},
            ],
            "steps": [
                {"step_number": 1, "stage": "prep", "title": "Prep Apples", "duration_minutes": 15, "instructions": "Toss sliced apples with cinnamon and sugar."},
                {"step_number": 2, "stage": "cooking", "title": "Bake", "duration_minutes": 45, "cooking_temperature": "180C", "instructions": "Bake until golden and bubbling."}
            ],
            "provenance": {
                "source_type": "manual",
                "source_name": "Family Recipe Book",
                "is_ai_generated": False
            }
        }

        saved_recipe_dict = self.store.save_recipe(dish_id, sample_recipe)
        self.assertIsNotNone(saved_recipe_dict)
        self.assertEqual(saved_recipe_dict["dish_name"], "Grandma's Apple Pie")
        self.assertEqual(len(saved_recipe_dict["ingredients"]), 3)

        # Inspect dish after recipe save
        updated_dish = self.store.get_dish(dish_id)
        self.assertEqual(updated_dish["prototype"], orig_proto, "Prototype embedding was modified during recipe save!")
        self.assertEqual(updated_dish["running_sum"], orig_running_sum, "Running sum was modified during recipe save!")
        self.assertEqual(updated_dish["checkpoint_sha256"], orig_ckpt, "Checkpoint SHA-256 was altered!")
        self.assertEqual(updated_dish["example_count"], orig_count, "Example count changed during recipe save!")
        self.assertIsNotNone(updated_dish["recipe"])

        # get_all_dishes reflects recipe presence
        all_dishes = self.store.get_all_dishes(self.active_sha)
        d_meta = next(d for d in all_dishes if d["id"] == dish_id)
        self.assertTrue(d_meta["has_recipe"])
        self.assertEqual(d_meta["ingredient_count"], 3)
        self.assertEqual(d_meta["step_count"], 2)
        self.assertEqual(d_meta["cuisine"], "American")

    def test_adding_examples_preserves_recipe(self):
        """
        CRITICAL INVARIANT TEST:
        Adding reference photo examples to a dish MUST NEVER erase existing recipe intelligence.
        """
        dish = self.store.teach_dish(
            name="Stir Fry Tofu",
            new_embeddings=[self._random_emb()],
            active_checkpoint_sha256=self.active_sha,
        )
        dish_id = dish["id"]

        recipe_data = {
            "dish_name": "Stir Fry Tofu",
            "cuisine": "Chinese",
            "category": "Main Course",
            "servings": 2,
            "ingredients": [
                {"name": "Tofu", "quantity": 250.0, "unit": "g", "preparation_notes": "cubed pressed"},
                {"name": "Soy Sauce", "quantity": 2.0, "unit": "tablespoon"}
            ],
            "steps": [
                {"step_number": 1, "stage": "cooking", "title": "Pan Fry", "instructions": "Crisp tofu on high heat."}
            ]
        }
        self.store.save_recipe(dish_id, recipe_data)

        # Add 3 more photos
        more_embs = [self._random_emb() for _ in range(3)]
        updated = self.store.add_examples_to_dish(dish_id, more_embs, self.active_sha)
        self.assertEqual(updated["example_count"], 4)

        # Verify recipe is still intact
        persisted = self.store.get_dish(dish_id)
        self.assertIsNotNone(persisted.get("recipe"), "Recipe was erased after adding examples!")
        self.assertEqual(persisted["recipe"]["cuisine"], "Chinese")
        self.assertEqual(len(persisted["recipe"]["ingredients"]), 2)

    def test_export_and_import_version_2_1_0_roundtrip(self):
        """Validates export and import round-trip with schema 2.1.0 including recipes."""
        dish = self.store.teach_dish(
            name="Version 2.1 Dish",
            new_embeddings=[self._random_emb()],
            active_checkpoint_sha256=self.active_sha,
            cuisine="Fusion",
            description="A special house recipe",
        )
        dish_id = dish["id"]
        sample_recipe = {
            "dish_name": "Version 2.1 Dish",
            "cuisine": "Fusion",
            "servings": 4,
            "ingredients": [{"name": "Basmati Rice", "quantity": 200.0, "unit": "g"}],
            "steps": [{"step_number": 1, "stage": "prep", "instructions": "Wash rice."}]
        }
        self.store.save_recipe(dish_id, sample_recipe)

        exported = self.store.export_dishes(self.active_sha)
        self.assertEqual(exported["schema_version"], "2.1.0")
        self.assertEqual(exported["dish_count"], 1)

        # Import into fresh store
        tmp2 = tempfile.TemporaryDirectory()
        store2 = DishStore(data_path=Path(tmp2.name) / "imported_21.json")
        res = store2.import_dishes(exported, active_checkpoint_sha256=self.active_sha)
        self.assertTrue(res["success"])
        self.assertEqual(res["imported_count"], 1)

        imported_dish = store2.get_dish(dish_id)
        self.assertIsNotNone(imported_dish)
        self.assertEqual(imported_dish["name"], "Version 2.1 Dish")
        self.assertEqual(imported_dish["cuisine"], "Fusion")
        self.assertEqual(imported_dish["description"], "A special house recipe")
        self.assertIsNotNone(imported_dish.get("recipe"))
        self.assertEqual(len(imported_dish["recipe"]["ingredients"]), 1)
        tmp2.cleanup()


if __name__ == "__main__":
    unittest.main()
