"""
backend/tests/test_nutrition_service.py
=======================================
Comprehensive test suite for Phase 2B Smart Nutrition Intelligence.
Tests the NutritionService, calculation precision, portion scaling,
null vs. zero semantics, catalog integrity, error handling,
and FastAPI endpoint behaviors (/api/nutrition/estimate and /api/nutrition/reference/{food_key}).
"""

import json
from pathlib import Path
import tempfile
import unittest

from starlette.testclient import TestClient

from backend import config
from backend.main import app
from backend.schemas.nutrition import (
    NutrientValues,
    NutritionEstimateRequest,
    NutritionEstimateResponse,
    NutritionReferenceRecord,
    ServingAssumptions,
    calculate_serving_nutrients,
)
from backend.services.nutrition_service import (
    CatalogLoadError,
    FoodNotFoundError,
    InvalidServingError,
    NutritionService,
    get_nutrition_service,
)


class TestNutritionServiceUnit(unittest.TestCase):
    """Unit tests for the NutritionService logic, catalog loading, and portion math."""

    @classmethod
    def setUpClass(cls):
        cls.service = get_nutrition_service()
        cls.catalog_path = config.BACKEND_DIR / "data" / "nutrition_reference.json"
        with open(cls.catalog_path, "r", encoding="utf-8") as f:
            cls.raw_data = json.load(f)

    def test_catalog_loaded_and_verified(self):
        """Verify the service loads the reference catalog and all 12 dishes exist."""
        self.assertTrue(self.service.is_loaded)
        self.assertEqual(len(self.service.records_by_key), 12)
        expected_keys = {
            "pizza", "apple_pie", "french_fries", "hamburger", "caesar_salad",
            "steak", "sushi", "chicken_curry", "ice_cream", "samosa",
            "falafel", "edamame"
        }
        self.assertEqual(set(self.service.records_by_key.keys()), expected_keys)

    def test_all_12_dishes_pydantic_validation(self):
        """Verify each of the 12 dishes strictly satisfies the Pydantic schema."""
        for food_key, record in self.service.records_by_key.items():
            self.assertIsInstance(record, NutritionReferenceRecord)
            self.assertEqual(record.food_key, food_key)
            self.assertGreater(len(record.food_id), 0)
            self.assertGreater(len(record.display_name), 0)
            self.assertGreater(len(record.reference_description), 0)
            self.assertGreater(len(record.preparation_type), 0)
            
            # Serving assumptions
            sa = record.serving_assumptions
            self.assertTrue(sa.weights_g["small"] < sa.weights_g["medium"] < sa.weights_g["large"])
            self.assertGreater(sa.weights_g["small"], 0.0)
            self.assertLessEqual(sa.weights_g["large"], 2000.0)

            # Macronutrients (>= 0.0)
            n = record.nutrients_per_100g
            self.assertGreaterEqual(n.calories_kcal, 0.0)
            self.assertGreaterEqual(n.protein_g, 0.0)
            self.assertGreaterEqual(n.carbohydrates_g, 0.0)
            self.assertGreaterEqual(n.fat_g, 0.0)

            # Provenance
            prov = record.provenance
            self.assertTrue(prov.source_url.startswith("http"))
            self.assertIn(prov.verification_status, ["verified_authoritative", "provisional_reference"])

    def test_case_insensitive_and_hyphen_key_lookup(self):
        """Verify food key lookup handles case variations, spaces, and hyphens."""
        variations = ["Pizza", "PIZZA", "pizza", "  pizza  ", "apple-pie", "Apple Pie", "chicken_curry", "CHICKEN-CURRY"]
        for key in variations:
            rec = self.service.get_reference(key)
            self.assertIsNotNone(rec, f"Lookup failed for variation '{key}'")

    def test_unknown_food_raises_food_not_found(self):
        """Verify lookup for an uncatalogued dish raises FoodNotFoundError."""
        with self.assertRaises(FoodNotFoundError) as ctx:
            self.service.estimate_nutrition(NutritionEstimateRequest(food_key="dragonfruit_tart"))
        self.assertIn("dragonfruit_tart", str(ctx.exception))

    def test_serving_size_weights_and_scaling(self):
        """Verify small, medium, and large serving size scaling matches expected weights."""
        rec = self.service.get_reference("pizza")
        self.assertIsNotNone(rec)

        for size in ("small", "medium", "large"):
            req = NutritionEstimateRequest(food_key="pizza", serving_size=size)
            res = self.service.estimate_nutrition(req)
            expected_weight = rec.serving_assumptions.weights_g[size]
            self.assertEqual(res.serving_weight_g, expected_weight)
            self.assertEqual(res.serving_size, size)
            
            # Independent formula verification: Energy = round(266.0 * weight / 100, 1)
            expected_cal = round(266.0 * expected_weight / 100.0, 1)
            self.assertEqual(res.nutrients_per_serving.calories_kcal, expected_cal)

    def test_custom_weight_calculation_and_independent_math(self):
        """Verify custom weight calculation against independent manual calculation."""
        rec = self.service.get_reference("french_fries")
        self.assertIsNotNone(rec)
        custom_g = 142.5

        req = NutritionEstimateRequest(
            food_key="french_fries",
            serving_size="custom",
            custom_weight_g=custom_g,
        )
        res = self.service.estimate_nutrition(req)
        self.assertEqual(res.serving_weight_g, custom_g)

        # Independent calculations:
        scale = custom_g / 100.0
        manual_cal = round(312.0 * scale, 1)
        manual_protein = round(3.43 * scale, 2)
        manual_carbs = round(41.44 * scale, 2)
        manual_fat = round(14.73 * scale, 2)
        manual_fiber = round(3.8 * scale, 2)
        manual_potassium = round(579.0 * scale, 2)

        self.assertEqual(res.nutrients_per_serving.calories_kcal, manual_cal)
        self.assertEqual(res.nutrients_per_serving.protein_g, manual_protein)
        self.assertEqual(res.nutrients_per_serving.carbohydrates_g, manual_carbs)
        self.assertEqual(res.nutrients_per_serving.fat_g, manual_fat)
        self.assertEqual(res.nutrients_per_serving.fiber_g, manual_fiber)
        self.assertEqual(res.nutrients_per_serving.potassium_mg, manual_potassium)

    def test_null_preservation_semantics(self):
        """Verify that an unassayed nutrient (None) is preserved as None, NEVER zero."""
        nutrients_with_null = NutrientValues(
            calories_kcal=150.0,
            protein_g=5.0,
            carbohydrates_g=20.0,
            fat_g=2.0,
            fiber_g=None,
            sodium_mg=None,
            potassium_mg=None,
            calcium_mg=None,
            iron_mg=None,
            magnesium_mg=None,
            vitamin_a_rae_ug=None,
            vitamin_c_mg=None,
            cholesterol_mg=None,
            saturated_fat_g=None,
        )
        scaled, avail, missing = calculate_serving_nutrients(nutrients_with_null, 200.0)
        self.assertIsNone(scaled.fiber_g)
        self.assertIsNone(scaled.sodium_mg)
        self.assertIsNone(scaled.potassium_mg)
        self.assertIsNone(scaled.vitamin_c_mg)
        self.assertIn("sodium_mg", missing)
        self.assertIn("potassium_mg", missing)
        self.assertEqual(len(avail), 0)

    def test_genuine_measured_zero_preservation(self):
        """Verify genuine measured zeros (e.g. steak carbs & fiber) are preserved as 0.0."""
        steak_rec = self.service.get_reference("steak")
        self.assertEqual(steak_rec.nutrients_per_100g.carbohydrates_g, 0.0)
        self.assertEqual(steak_rec.nutrients_per_100g.fiber_g, 0.0)
        self.assertEqual(steak_rec.nutrients_per_100g.vitamin_a_rae_ug, 0.0)
        self.assertEqual(steak_rec.nutrients_per_100g.vitamin_c_mg, 0.0)

        req = NutritionEstimateRequest(food_key="steak", serving_size="medium")
        res = self.service.estimate_nutrition(req)
        self.assertEqual(res.nutrients_per_serving.carbohydrates_g, 0.0)
        self.assertEqual(res.nutrients_per_serving.fiber_g, 0.0)
        self.assertEqual(res.nutrients_per_serving.vitamin_a_rae_ug, 0.0)
        self.assertEqual(res.nutrients_per_serving.vitamin_c_mg, 0.0)

    def test_samosa_and_chicken_curry_limitations(self):
        """Verify regional and preparation limitations are preserved for Indian dishes."""
        samosa_rec = self.service.get_reference("samosa")
        self.assertIn("regional_notes", samosa_rec.limitations)
        self.assertIn("cooking_variation", samosa_rec.limitations)
        self.assertIn("optical_disclaimer", samosa_rec.limitations)

        curry_rec = self.service.get_reference("chicken_curry")
        self.assertIn("regional_notes", curry_rec.limitations)
        self.assertIn("Homestyle", curry_rec.limitations["regional_notes"])

    def test_invalid_serving_parameters(self):
        """Verify validation errors for missing, negative, zero, or excessive custom weights."""
        with self.assertRaises(ValueError):
            NutritionEstimateRequest(food_key="pizza", serving_size="custom")

        with self.assertRaises(ValueError):
            NutritionEstimateRequest(food_key="pizza", serving_size="custom", custom_weight_g=0.0)

        with self.assertRaises(ValueError):
            NutritionEstimateRequest(food_key="pizza", serving_size="custom", custom_weight_g=-10.0)

        with self.assertRaises(ValueError):
            NutritionEstimateRequest(food_key="pizza", serving_size="custom", custom_weight_g=2500.0)

    def test_catalog_missing_file_handling(self):
        """Verify service handles missing reference file gracefully by raising CatalogLoadError."""
        with tempfile.TemporaryDirectory() as tmpdir:
            missing_path = Path(tmpdir) / "nonexistent_nutrition.json"
            with self.assertRaises(CatalogLoadError):
                NutritionService(catalog_path=missing_path)

    def test_catalog_corrupt_json_handling(self):
        """Verify service handles corrupt JSON file gracefully by raising CatalogLoadError."""
        with tempfile.NamedTemporaryFile("w", suffix=".json", delete=False) as f:
            f.write("{corrupt_json: true,")
            corrupt_path = Path(f.name)
        try:
            with self.assertRaises(CatalogLoadError):
                NutritionService(catalog_path=corrupt_path)
        finally:
            if corrupt_path.is_file():
                corrupt_path.unlink()


class TestNutritionEndpointsAPI(unittest.TestCase):
    """API integration tests for /api/nutrition/estimate and /api/nutrition/reference/{food_key}."""

    @classmethod
    def setUpClass(cls):
        cls.client = TestClient(app)

    def test_post_nutrition_estimate_success(self):
        """Test POST /api/nutrition/estimate with valid medium pizza request."""
        payload = {
            "food_key": "pizza",
            "serving_size": "medium"
        }
        resp = self.client.post("/api/nutrition/estimate", json=payload)
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertTrue(data["success"])
        self.assertEqual(data["food_key"], "pizza")
        self.assertEqual(data["display_name"], "Cheese Pizza")
        self.assertEqual(data["serving_size"], "medium")
        self.assertEqual(data["serving_weight_g"], 107.0)
        self.assertIn("1 medium slice (107.0g)", data["serving_label"])
        self.assertGreater(data["nutrients_per_serving"]["calories_kcal"], 280.0)
        self.assertGreater(data["nutrients_per_serving"]["protein_g"], 10.0)
        self.assertEqual(data["provenance"]["source_name"], "USDA FoodData Central")
        self.assertIn("disclaimer", data)

    def test_post_nutrition_estimate_custom_weight(self):
        """Test POST /api/nutrition/estimate with custom 150g weight."""
        payload = {
            "food_key": "samosa",
            "serving_size": "custom",
            "custom_weight_g": 150.0
        }
        resp = self.client.post("/api/nutrition/estimate", json=payload)
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertEqual(data["serving_weight_g"], 150.0)
        # Samosa per 100g is 262 kcal -> 150g = 393.0 kcal
        self.assertEqual(data["nutrients_per_serving"]["calories_kcal"], 393.0)

    def test_post_nutrition_estimate_unknown_food_404(self):
        """Test POST /api/nutrition/estimate returns 404 for unknown food."""
        payload = {
            "food_key": "non_existent_curry",
            "serving_size": "medium"
        }
        resp = self.client.post("/api/nutrition/estimate", json=payload)
        self.assertEqual(resp.status_code, 404)
        self.assertIn("Nutritional reference not found", resp.json()["detail"])

    def test_post_nutrition_estimate_invalid_custom_weight_422(self):
        """Test POST /api/nutrition/estimate returns 422 when custom weight is missing or negative."""
        resp_missing = self.client.post("/api/nutrition/estimate", json={"food_key": "pizza", "serving_size": "custom"})
        self.assertEqual(resp_missing.status_code, 422)

        resp_neg = self.client.post("/api/nutrition/estimate", json={"food_key": "pizza", "serving_size": "custom", "custom_weight_g": -5.0})
        self.assertEqual(resp_neg.status_code, 422)

        resp_huge = self.client.post("/api/nutrition/estimate", json={"food_key": "pizza", "serving_size": "custom", "custom_weight_g": 5000.0})
        self.assertEqual(resp_huge.status_code, 422)

    def test_get_nutrition_reference_success(self):
        """Test GET /api/nutrition/reference/{food_key} for caesar_salad."""
        resp = self.client.get("/api/nutrition/reference/caesar_salad")
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertEqual(data["food_key"], "caesar_salad")
        self.assertEqual(data["display_name"], "Caesar Salad")
        self.assertEqual(data["nutrients_per_100g"]["calories_kcal"], 184.0)
        self.assertEqual(data["provenance"]["source_id"], "172288")
        self.assertIn("serving_assumptions", data)

    def test_get_nutrition_reference_404(self):
        """Test GET /api/nutrition/reference/{food_key} returns 404 for unknown dish."""
        resp = self.client.get("/api/nutrition/reference/unknown_dish_xyz")
        self.assertEqual(resp.status_code, 404)
        self.assertIn("Nutritional reference not found", resp.json()["detail"])

    def test_get_nutrition_foods_list(self):
        """Test GET /api/nutrition/foods returns all 12 supported dishes."""
        resp = self.client.get("/api/nutrition/foods")
        self.assertEqual(resp.status_code, 200)
        foods = resp.json()["foods"]
        self.assertEqual(len(foods), 12)


class TestSystemRegressionAndInvariants(unittest.TestCase):
    """Regression tests verifying existing prediction, calorie, and ingredient invariants."""

    def test_calories_csv_intact(self):
        """Verify backend/calories.csv exists and contains exactly 101 Food-101 rows."""
        cal_path = config.CALORIES_PATH
        self.assertTrue(cal_path.is_file())
        with open(cal_path, "r", encoding="utf-8") as f:
            lines = [line.strip() for line in f if line.strip()]
        self.assertEqual(len(lines), 102)  # header + 101 foods
        self.assertEqual(lines[0], "label,serving,calories")

    def test_predict_19_field_contract(self):
        """Verify /api/predict continues to return the exact 19-field response contract."""
        import io
        from PIL import Image

        img = Image.new("RGB", (224, 224), color=(200, 100, 50))
        buf = io.BytesIO()
        img.save(buf, format="JPEG")
        buf.seek(0)

        with TestClient(app) as client:
            resp = client.post("/api/predict", files={"file": ("test.jpg", buf.getvalue(), "image/jpeg")})
            self.assertEqual(resp.status_code, 200)
            data = resp.json()
            keys = list(data.keys())
            self.assertEqual(len(keys), 19)
            expected_19 = [
                "success", "predicted_class", "raw_class", "confidence", "confidence_percentage",
                "is_low_confidence", "warning", "top_predictions", "best_known_guess",
                "calorie_info", "inference_time_ms", "inference_mode", "architecture",
                "stage_timings_ms", "preprocessed_preview", "tensor_shapes", "reliability",
                "unfamiliar", "matched_taught_dish"
            ]
            self.assertEqual(set(keys), set(expected_19))


if __name__ == "__main__":
    unittest.main()
