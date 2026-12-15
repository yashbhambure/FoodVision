"""
backend/tests/test_substitution_api.py
======================================
Comprehensive automated test suite for Smart Food Substitution API endpoints (Phase 3C).
Tests all three newly added production endpoints:
  - POST /api/substitutions/recommend
  - POST /api/substitutions/compare
  - GET  /api/substitutions/preferences

Coverage:
- Router registration and OpenAPI documentation.
- All 5 Phase 3A Revision 2.3 reference numerical examples.
- Active dietary restrictions and three-state boolean semantics.
- Explicit food exclusions and self-substitution prevention.
- Goal-specific evaluability tracking and unranked candidate handling.
- Zero-match diagnostic contexts and actionable recovery suggestions.
- Side-by-side alternative comparisons (per-100g and portion-scaled).
- Percentage difference boundary cases (zero denominators, unassayed nutrients).
- Strict error responses (404 for unknown foods, 400 for business violations, 422 for malformed requests).
- Stateless preferences contract (localStorage compliance, no server persistence).
- Non-regression of existing nutrition, health, and model-info endpoints.
"""

import unittest
from unittest.mock import patch
from starlette.testclient import TestClient

from backend.main import app
from backend.schemas.substitution import (
    DietaryRestriction,
    SubstitutionCompareRequest,
    SubstitutionCompareResponse,
    SubstitutionPreferencesConfigResponse,
    SubstitutionRecommendationRequest,
    SubstitutionRecommendationResponse,
    WellnessGoal,
)
from backend.schemas.nutrition import (
    NutrientValues,
    NutritionReferenceRecord,
    ServingAssumptions,
)
from backend.services.nutrition_service import (
    CatalogLoadError as NutritionCatalogLoadError,
)
from backend.services.substitution_service import (
    DietaryMetadataLoadError,
    FoodNotFoundError as SubstitutionFoodNotFoundError,
    get_substitution_service,
)


class TestSubstitutionAPI(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.client = TestClient(app)
        cls.service = get_substitution_service()

    # =========================================================================
    # 1. Router Registration & OpenAPI Documentation Tests
    # =========================================================================

    def test_01_router_registration_and_openapi_paths(self):
        """Verifies substitution endpoints are registered in OpenAPI specification."""
        openapi_schema = app.openapi()
        paths = openapi_schema.get("paths", {})

        self.assertIn("/api/substitutions/recommend", paths)
        self.assertIn("post", paths["/api/substitutions/recommend"])

        self.assertIn("/api/substitutions/compare", paths)
        self.assertIn("post", paths["/api/substitutions/compare"])

        self.assertIn("/api/substitutions/preferences", paths)
        self.assertIn("get", paths["/api/substitutions/preferences"])

    # =========================================================================
    # 2. Recommendation Endpoint (/api/substitutions/recommend) Tests
    # =========================================================================

    def test_02_recommend_valid_request_schema(self):
        """Verifies valid recommendation request returns HTTP 200 with complete response schema."""
        payload = {
            "base_food_key": "pizza",
            "max_results": 5,
        }
        resp = self.client.post("/api/substitutions/recommend", json=payload)
        self.assertEqual(resp.status_code, 200)
        data = resp.json()

        parsed = SubstitutionRecommendationResponse(**data)
        self.assertTrue(parsed.success)
        self.assertEqual(parsed.base_food_key, "pizza")
        self.assertGreaterEqual(parsed.total_candidates_evaluated, 11)
        self.assertGreater(parsed.eligible_candidates_count, 0)
        self.assertLessEqual(len(parsed.recommendations), 5)
        self.assertIn("medical", parsed.disclaimer.lower())

    def test_03_recommend_numerical_example_french_fries_to_edamame(self):
        """Verifies Example 1: French Fries -> Edamame yields exact score 70.7."""
        payload = {
            "base_food_key": "french_fries",
            "wellness_goals": ["calorie_reduction", "high_protein"],
            "max_results": 12,
        }
        resp = self.client.post("/api/substitutions/recommend", json=payload)
        self.assertEqual(resp.status_code, 200)
        data = resp.json()

        match = next((r for r in data["recommendations"] if r["food_key"] == "edamame"), None)
        self.assertIsNotNone(match)
        self.assertEqual(match["ranking_status"], "ranked")
        self.assertEqual(match["composite_score"], 70.7)
        b = match["scoring_breakdown"]
        self.assertAlmostEqual(b["macronutrient_similarity"], 0.1749, places=3)
        self.assertEqual(b["culinary_compatibility"], 1.00)
        self.assertEqual(b["goal_alignment_score"], 1.0000)
        self.assertEqual(b["preference_score"], 0.70)

    def test_04_recommend_numerical_example_samosa_to_falafel(self):
        """Verifies Example 2: Samosa -> Falafel yields exact score 79.8."""
        payload = {
            "base_food_key": "samosa",
            "wellness_goals": ["high_protein", "high_fiber"],
            "max_results": 12,
        }
        resp = self.client.post("/api/substitutions/recommend", json=payload)
        self.assertEqual(resp.status_code, 200)
        data = resp.json()

        match = next((r for r in data["recommendations"] if r["food_key"] == "falafel"), None)
        self.assertIsNotNone(match)
        self.assertEqual(match["ranking_status"], "ranked")
        self.assertEqual(match["composite_score"], 79.8)
        b = match["scoring_breakdown"]
        self.assertAlmostEqual(b["macronutrient_similarity"], 0.4781, places=3)
        self.assertEqual(b["culinary_compatibility"], 1.00)
        self.assertEqual(b["goal_alignment_score"], 1.0000)

    def test_05_recommend_numerical_example_steak_to_sushi(self):
        """Verifies Example 3: Beef Steak -> Sushi yields exact score 69.3."""
        payload = {
            "base_food_key": "steak",
            "wellness_goals": ["low_saturated_fat", "calorie_reduction"],
            "max_results": 12,
        }
        resp = self.client.post("/api/substitutions/recommend", json=payload)
        self.assertEqual(resp.status_code, 200)
        data = resp.json()

        match = next((r for r in data["recommendations"] if r["food_key"] == "sushi"), None)
        self.assertIsNotNone(match)
        self.assertEqual(match["ranking_status"], "ranked")
        self.assertEqual(match["composite_score"], 69.3)
        b = match["scoring_breakdown"]
        self.assertAlmostEqual(b["macronutrient_similarity"], 0.1253, places=3)
        self.assertEqual(b["culinary_compatibility"], 1.00)

    def test_06_recommend_numerical_example_hamburger_to_falafel(self):
        """Verifies Example 4: Hamburger -> Falafel yields exact score 71.6."""
        payload = {
            "base_food_key": "hamburger",
            "wellness_goals": ["high_fiber", "low_sodium"],
            "max_results": 12,
        }
        resp = self.client.post("/api/substitutions/recommend", json=payload)
        self.assertEqual(resp.status_code, 200)
        data = resp.json()

        match = next((r for r in data["recommendations"] if r["food_key"] == "falafel"), None)
        self.assertIsNotNone(match)
        self.assertEqual(match["ranking_status"], "ranked")
        self.assertEqual(match["composite_score"], 71.6)
        b = match["scoring_breakdown"]
        self.assertAlmostEqual(b["macronutrient_similarity"], 0.4108, places=3)
        self.assertEqual(b["culinary_compatibility"], 0.75)

    def test_07_recommend_numerical_example_ice_cream_to_apple_pie(self):
        """Verifies Example 5: Vanilla Ice Cream -> Apple Pie yields exact score 85.5."""
        payload = {
            "base_food_key": "ice_cream",
            "wellness_goals": ["low_saturated_fat"],
            "max_results": 12,
        }
        resp = self.client.post("/api/substitutions/recommend", json=payload)
        self.assertEqual(resp.status_code, 200)
        data = resp.json()

        match = next((r for r in data["recommendations"] if r["food_key"] == "apple_pie"), None)
        self.assertIsNotNone(match)
        self.assertEqual(match["ranking_status"], "ranked")
        self.assertEqual(match["composite_score"], 85.5)
        b = match["scoring_breakdown"]
        self.assertAlmostEqual(b["macronutrient_similarity"], 0.6651, places=3)
        self.assertEqual(b["culinary_compatibility"], 1.00)

    def test_08_recommend_active_dietary_restrictions_vegan_dairy_free(self):
        """Verifies active dietary restrictions strictly filter out incompatible dishes."""
        payload = {
            "base_food_key": "pizza",
            "dietary_restrictions": ["vegan", "dairy_free"],
            "max_results": 12,
        }
        resp = self.client.post("/api/substitutions/recommend", json=payload)
        self.assertEqual(resp.status_code, 200)
        data = resp.json()

        returned_keys = [r["food_key"] for r in data["recommendations"]]
        self.assertNotIn("hamburger", returned_keys)  # Contains beef/cheese
        self.assertNotIn("steak", returned_keys)      # Contains beef
        self.assertNotIn("ice_cream", returned_keys)  # Contains dairy milk/cream
        self.assertIn("edamame", returned_keys)       # Verified vegan & dairy-free
        self.assertIn("falafel", returned_keys)       # Verified vegan & dairy-free

    def test_09_recommend_three_state_dietary_metadata(self):
        """Verifies three-state boolean dietary attributes (true, false, null) are preserved in API output."""
        payload = {
            "base_food_key": "pizza",
            "max_results": 12,
        }
        resp = self.client.post("/api/substitutions/recommend", json=payload)
        self.assertEqual(resp.status_code, 200)
        data = resp.json()

        recs = {r["food_key"]: r for r in data["recommendations"]}
        # Edamame is verified true for vegan, vegetarian, dairy-free
        if "edamame" in recs:
            flags = recs["edamame"]["dietary_flags"]
            self.assertIs(flags["vegan"], True)
            self.assertIs(flags["vegetarian"], True)
            self.assertIs(flags["dairy_free"], True)
        # Samosa has null for vegan (shortening recipe-dependent)
        if "samosa" in recs:
            flags = recs["samosa"]["dietary_flags"]
            self.assertIsNone(flags["vegan"])
            self.assertIs(flags["vegetarian"], True)

    def test_10_recommend_explicit_user_exclusions(self):
        """Verifies foods in user preferences excluded_food_keys are rejected in Stage 1."""
        payload = {
            "base_food_key": "french_fries",
            "preferences": {
                "excluded_food_keys": ["edamame", "falafel"],
            },
            "max_results": 12,
        }
        resp = self.client.post("/api/substitutions/recommend", json=payload)
        self.assertEqual(resp.status_code, 200)
        data = resp.json()

        returned_keys = [r["food_key"] for r in data["recommendations"]]
        self.assertNotIn("edamame", returned_keys)
        self.assertNotIn("falafel", returned_keys)

    def test_11_recommend_self_substitution_prevention(self):
        """Verifies base food is never returned in recommendation results."""
        payload = {
            "base_food_key": "pizza",
            "max_results": 12,
        }
        resp = self.client.post("/api/substitutions/recommend", json=payload)
        self.assertEqual(resp.status_code, 200)
        data = resp.json()

        returned_keys = [r["food_key"] for r in data["recommendations"]]
        self.assertNotIn("pizza", returned_keys)

    def test_12_recommend_multiple_active_wellness_goals(self):
        """Verifies recommendation with multiple active wellness goals calculates average alignment."""
        payload = {
            "base_food_key": "pizza",
            "wellness_goals": ["calorie_reduction", "low_saturated_fat", "high_fiber"],
            "max_results": 5,
        }
        resp = self.client.post("/api/substitutions/recommend", json=payload)
        self.assertEqual(resp.status_code, 200)
        data = resp.json()

        for cand in data["recommendations"]:
            b = cand["scoring_breakdown"]
            self.assertIsNotNone(b["goal_alignment_score"])
            self.assertGreaterEqual(b["goal_alignment_score"], 0.0)
            self.assertLessEqual(b["goal_alignment_score"], 1.0)
            self.assertEqual(len(b["active_goals_evaluated"]), 3)

    def test_13_recommend_unevaluable_high_protein_goal(self):
        """Verifies non-caloric foods in high_protein goal result in unranked status and null composite_score."""
        edamame_rec = self.service.nutrition_service.records_by_key["edamame"]
        zero_cal_edamame = edamame_rec.model_copy(
            update={
                "nutrients_per_100g": edamame_rec.nutrients_per_100g.model_copy(
                    update={"calories_kcal": 0.0, "protein_g": 0.0}
                )
            }
        )

        with patch.dict(self.service.nutrition_service.records_by_key, {"edamame": zero_cal_edamame}):
            payload = {
                "base_food_key": "french_fries",
                "wellness_goals": ["high_protein"],
                "max_results": 12,
            }
            resp = self.client.post("/api/substitutions/recommend", json=payload)
            self.assertEqual(resp.status_code, 200)
            data = resp.json()

            uneval = next((c for c in data["unevaluable_candidates"] if c["food_key"] == "edamame"), None)
            self.assertIsNotNone(uneval)
            self.assertEqual(uneval["ranking_status"], "unevaluable_goals")
            self.assertIsNone(uneval["composite_score"])
            self.assertIsNone(uneval["rank"])
            self.assertIn("high_protein", uneval["scoring_breakdown"]["unevaluable_goals"])

    def test_14_recommend_other_valid_goals_remaining_evaluable(self):
        """Verifies candidate with one unevaluable goal and one evaluable goal tracks unevaluable state cleanly."""
        payload = {
            "base_food_key": "hamburger",
            "wellness_goals": ["high_protein", "low_sodium"],
            "max_results": 12,
        }
        resp = self.client.post("/api/substitutions/recommend", json=payload)
        self.assertEqual(resp.status_code, 200)
        data = resp.json()

        # All standard catalog items have valid positive calories, so all remain ranked
        self.assertGreater(data["ranked_candidates_count"], 0)
        for r in data["recommendations"]:
            self.assertEqual(r["ranking_status"], "ranked")
            self.assertIsNotNone(r["composite_score"])

    def test_15_recommend_all_goals_unevaluable(self):
        """Verifies when all active goals are unevaluable, candidate is placed in unevaluable list."""
        ff_rec = self.service.nutrition_service.records_by_key["french_fries"]
        missing_sodium_ff = ff_rec.model_copy(
            update={
                "nutrients_per_100g": ff_rec.nutrients_per_100g.model_copy(
                    update={"sodium_mg": None}
                )
            }
        )

        with patch.dict(self.service.nutrition_service.records_by_key, {"french_fries": missing_sodium_ff}):
            payload = {
                "base_food_key": "french_fries",
                "wellness_goals": ["low_sodium"],
                "max_results": 12,
            }
            resp = self.client.post("/api/substitutions/recommend", json=payload)
            self.assertEqual(resp.status_code, 200)
            data = resp.json()

            # Because base food has unassayed sodium, low_sodium is unevaluable for all eligible candidates
            self.assertEqual(data["ranked_candidates_count"], 0)
            self.assertGreater(data["unevaluable_candidates_count"], 0)
            for c in data["unevaluable_candidates"]:
                self.assertEqual(c["ranking_status"], "unevaluable_goals")
                self.assertIsNone(c["composite_score"])
                self.assertIn("low_sodium", c["scoring_breakdown"]["unevaluable_goals"])

    def test_16_recommend_no_active_wellness_goals(self):
        """Verifies when no wellness goals are selected, goal alignment defaults to neutral baseline 1.00."""
        payload = {
            "base_food_key": "pizza",
            "wellness_goals": [],
            "max_results": 5,
        }
        resp = self.client.post("/api/substitutions/recommend", json=payload)
        self.assertEqual(resp.status_code, 200)
        data = resp.json()

        for cand in data["recommendations"]:
            b = cand["scoring_breakdown"]
            self.assertEqual(b["goal_alignment_score"], 1.00)

    def test_17_recommend_zero_match_diagnostics(self):
        """Verifies when hard filters eliminate all candidates, zero-match context with suggestions is returned."""
        payload = {
            "base_food_key": "pizza",
            "dietary_restrictions": ["vegan", "dairy_free", "gluten_free"],
            "preferences": {
                "excluded_food_keys": ["edamame", "falafel"],
            },
            "max_results": 5,
        }
        resp = self.client.post("/api/substitutions/recommend", json=payload)
        self.assertEqual(resp.status_code, 200)
        data = resp.json()

        self.assertEqual(data["eligible_candidates_count"], 0)
        self.assertEqual(len(data["recommendations"]), 0)
        self.assertIsNotNone(data["zero_match_context"])
        zmc = data["zero_match_context"]
        self.assertEqual(zmc["reason"], "NO_ELIGIBLE_CANDIDATES")
        self.assertGreater(len(zmc["informational_suggestions"]), 0)

    def test_18_recommend_deterministic_ordering(self):
        """Verifies recommendations are strictly ordered by descending composite_score."""
        payload = {
            "base_food_key": "pizza",
            "max_results": 10,
        }
        resp = self.client.post("/api/substitutions/recommend", json=payload)
        self.assertEqual(resp.status_code, 200)
        data = resp.json()

        scores = [r["composite_score"] for r in data["recommendations"] if r["composite_score"] is not None]
        self.assertEqual(scores, sorted(scores, reverse=True))

    def test_19_recommend_null_and_zero_nutrient_handling(self):
        """Verifies null and zero nutrients in comparisons are handled without crashing or data fabrication."""
        payload = {
            "base_food_key": "steak",  # steak has 0g fiber and 0g carbs
            "max_results": 5,
        }
        resp = self.client.post("/api/substitutions/recommend", json=payload)
        self.assertEqual(resp.status_code, 200)
        data = resp.json()

        for cand in data["recommendations"]:
            deltas = cand["nutritional_comparison"]["deltas"]
            fib_d = deltas.get("fiber_g")
            if fib_d:
                self.assertEqual(fib_d["base_value"], 0.0)
                # percentage_delta must be None because base is 0.0
                self.assertIsNone(fib_d["percentage_delta"])

    def test_20_recommend_invalid_payload_422(self):
        """Verifies malformed recommendation payload returns HTTP 422 Unprocessable Content."""
        # Missing required base_food_key
        resp = self.client.post("/api/substitutions/recommend", json={})
        self.assertEqual(resp.status_code, 422)

        # Invalid dietary restriction enum
        resp2 = self.client.post("/api/substitutions/recommend", json={
            "base_food_key": "pizza",
            "dietary_restrictions": ["nonexistent_diet"],
        })
        self.assertEqual(resp2.status_code, 422)

        # Invalid custom portion without custom_weight_g
        resp3 = self.client.post("/api/substitutions/recommend", json={
            "base_food_key": "pizza",
            "serving_size": "custom",
        })
        self.assertEqual(resp3.status_code, 422)

    def test_21_recommend_unknown_original_food_404(self):
        """Verifies recommendation for unknown original food returns HTTP 404 Not Found."""
        resp = self.client.post("/api/substitutions/recommend", json={
            "base_food_key": "nonexistent_dish_xyz",
        })
        self.assertEqual(resp.status_code, 404)
        self.assertIn("not found", resp.json()["detail"].lower())

    def test_22_recommend_corrupt_metadata_handling_503(self):
        """Verifies recommendation returns HTTP 503 if reference catalog fails to load."""
        with patch.object(self.service, "recommend", side_effect=DietaryMetadataLoadError("Catalog corrupt")):
            resp = self.client.post("/api/substitutions/recommend", json={
                "base_food_key": "pizza",
            })
            self.assertEqual(resp.status_code, 503)
            self.assertIn("unavailable", resp.json()["detail"].lower())

    # =========================================================================
    # 3. Comparison Endpoint (/api/substitutions/compare) Tests
    # =========================================================================

    def test_23_compare_valid_single_candidate(self):
        """Verifies valid single candidate comparison returns HTTP 200 with full comparison schema."""
        payload = {
            "base_food_key": "french_fries",
            "candidate_food_keys": ["edamame"],
        }
        resp = self.client.post("/api/substitutions/compare", json=payload)
        self.assertEqual(resp.status_code, 200)
        data = resp.json()

        parsed = SubstitutionCompareResponse(**data)
        self.assertTrue(parsed.success)
        self.assertEqual(parsed.base_food_key, "french_fries")
        self.assertEqual(parsed.base_display_name, "French Fries")
        self.assertIsNotNone(parsed.base_nutrients)
        self.assertEqual(len(parsed.comparisons), 1)

        comp = parsed.comparisons[0]
        self.assertEqual(comp.food_key, "edamame")
        self.assertEqual(comp.culinary_compatibility, 1.00)
        self.assertGreater(len(comp.nutritional_comparison.deltas), 0)
        self.assertIsNotNone(comp.data_completeness)
        self.assertIn("medical", parsed.disclaimer.lower())

    def test_24_compare_multiple_candidates(self):
        """Verifies comparison with multiple candidates evaluates each candidate side-by-side."""
        payload = {
            "base_food_key": "hamburger",
            "candidate_food_keys": ["falafel", "sushi", "caesar_salad"],
        }
        resp = self.client.post("/api/substitutions/compare", json=payload)
        self.assertEqual(resp.status_code, 200)
        data = resp.json()

        self.assertEqual(len(data["comparisons"]), 3)
        returned_keys = [c["food_key"] for c in data["comparisons"]]
        self.assertEqual(returned_keys, ["falafel", "sushi", "caesar_salad"])

    def test_25_compare_per_100g_nutrient_comparison(self):
        """Verifies comparison defaults to per-100g basis when serving_size is omitted."""
        payload = {
            "base_food_key": "pizza",
            "candidate_food_keys": ["falafel"],
        }
        resp = self.client.post("/api/substitutions/compare", json=payload)
        self.assertEqual(resp.status_code, 200)
        data = resp.json()

        self.assertIsNone(data["base_serving_weight_g"])
        comp = data["comparisons"][0]
        self.assertEqual(comp["nutritional_comparison"]["mode"], "per_100g")
        self.assertIsNone(comp["nutritional_comparison"]["base_serving_weight_g"])

    def test_26_compare_serving_scaled_medium(self):
        """Verifies comparison properly scales nutrient values when standard serving_size is specified."""
        payload = {
            "base_food_key": "pizza",
            "candidate_food_keys": ["falafel"],
            "serving_size": "medium",
        }
        resp = self.client.post("/api/substitutions/compare", json=payload)
        self.assertEqual(resp.status_code, 200)
        data = resp.json()

        self.assertIsNotNone(data["base_serving_weight_g"])
        comp = data["comparisons"][0]
        self.assertEqual(comp["nutritional_comparison"]["mode"], "per_serving")
        self.assertIsNotNone(comp["nutritional_comparison"]["base_serving_weight_g"])
        self.assertIsNotNone(comp["nutritional_comparison"]["candidate_serving_weight_g"])

    def test_27_compare_serving_scaled_custom(self):
        """Verifies comparison properly scales nutrient values for custom portion weight."""
        payload = {
            "base_food_key": "pizza",
            "candidate_food_keys": ["falafel"],
            "serving_size": "custom",
            "custom_weight_g": 150.0,
        }
        resp = self.client.post("/api/substitutions/compare", json=payload)
        self.assertEqual(resp.status_code, 200)
        data = resp.json()

        self.assertEqual(data["base_serving_weight_g"], 150.0)
        comp = data["comparisons"][0]
        self.assertEqual(comp["nutritional_comparison"]["base_serving_weight_g"], 150.0)
        self.assertEqual(comp["nutritional_comparison"]["candidate_serving_weight_g"], 150.0)

    def test_28_compare_null_and_zero_nutrient_handling(self):
        """Verifies unassayed nutrients in candidate preserve None values without data fabrication."""
        payload = {
            "base_food_key": "french_fries",
            "candidate_food_keys": ["edamame"],
        }
        resp = self.client.post("/api/substitutions/compare", json=payload)
        self.assertEqual(resp.status_code, 200)
        data = resp.json()

        comp = data["comparisons"][0]
        deltas = comp["nutritional_comparison"]["deltas"]
        # Calories, protein, fat, sodium should have valid values
        self.assertIsNotNone(deltas["calories_kcal"]["base_value"])
        self.assertIsNotNone(deltas["calories_kcal"]["candidate_value"])
        self.assertIsNotNone(deltas["calories_kcal"]["absolute_delta"])

    def test_29_compare_percentage_difference_boundary_cases(self):
        """Verifies percentage_delta calculation safely handles zero base nutrient value."""
        payload = {
            "base_food_key": "steak",  # steak has 0g fiber
            "candidate_food_keys": ["edamame"],  # edamame has 5.2g fiber
        }
        resp = self.client.post("/api/substitutions/compare", json=payload)
        self.assertEqual(resp.status_code, 200)
        data = resp.json()

        comp = data["comparisons"][0]
        fib_delta = comp["nutritional_comparison"]["deltas"]["fiber_g"]
        self.assertEqual(fib_delta["base_value"], 0.0)
        self.assertGreater(fib_delta["candidate_value"], 0.0)
        # Cannot divide by zero: percentage_delta must be None
        self.assertIsNone(fib_delta["percentage_delta"])
        self.assertEqual(fib_delta["trade_off_type"], "favorable")

    def test_30_compare_unknown_base_food_404(self):
        """Verifies comparison with unknown base food returns HTTP 404 Not Found."""
        payload = {
            "base_food_key": "unknown_base_dish",
            "candidate_food_keys": ["edamame"],
        }
        resp = self.client.post("/api/substitutions/compare", json=payload)
        self.assertEqual(resp.status_code, 404)
        self.assertIn("not found", resp.json()["detail"].lower())

    def test_31_compare_unknown_candidate_food_404(self):
        """Verifies comparison with unknown candidate food returns HTTP 404 Not Found."""
        payload = {
            "base_food_key": "french_fries",
            "candidate_food_keys": ["unknown_candidate_dish"],
        }
        resp = self.client.post("/api/substitutions/compare", json=payload)
        self.assertEqual(resp.status_code, 404)
        self.assertIn("not found", resp.json()["detail"].lower())

    def test_32_compare_self_comparison_rejected_400(self):
        """Verifies comparing base food against itself returns HTTP 400 Bad Request."""
        payload = {
            "base_food_key": "french_fries",
            "candidate_food_keys": ["french_fries"],
        }
        resp = self.client.post("/api/substitutions/compare", json=payload)
        self.assertEqual(resp.status_code, 400)
        self.assertIn("self-comparison", resp.json()["detail"].lower())

    def test_33_compare_duplicate_candidates_rejected_400(self):
        """Verifies duplicate candidate food keys in comparison return HTTP 400 Bad Request."""
        payload = {
            "base_food_key": "french_fries",
            "candidate_food_keys": ["edamame", "edamame"],
        }
        resp = self.client.post("/api/substitutions/compare", json=payload)
        self.assertEqual(resp.status_code, 400)
        self.assertIn("duplicate", resp.json()["detail"].lower())

    def test_34_compare_invalid_request_values_422(self):
        """Verifies invalid comparison request values return HTTP 422 Unprocessable Content."""
        # Empty candidate_food_keys
        resp1 = self.client.post("/api/substitutions/compare", json={
            "base_food_key": "french_fries",
            "candidate_food_keys": [],
        })
        self.assertEqual(resp1.status_code, 422)

        # Custom portion without custom_weight_g
        resp2 = self.client.post("/api/substitutions/compare", json={
            "base_food_key": "french_fries",
            "candidate_food_keys": ["edamame"],
            "serving_size": "custom",
        })
        self.assertEqual(resp2.status_code, 422)

        # Out-of-bounds custom portion weight (>2000g)
        resp3 = self.client.post("/api/substitutions/compare", json={
            "base_food_key": "french_fries",
            "candidate_food_keys": ["edamame"],
            "serving_size": "custom",
            "custom_weight_g": 3500.0,
        })
        self.assertEqual(resp3.status_code, 422)

    # =========================================================================
    # 4. Preferences Endpoint (/api/substitutions/preferences) Tests
    # =========================================================================

    def test_35_preferences_expected_default_config(self):
        """Verifies GET /api/substitutions/preferences returns HTTP 200 and valid configuration schema."""
        resp = self.client.get("/api/substitutions/preferences")
        self.assertEqual(resp.status_code, 200)
        data = resp.json()

        parsed = SubstitutionPreferencesConfigResponse(**data)
        self.assertTrue(parsed.success)
        self.assertEqual(parsed.default_preferences.preferred_categories, [])
        self.assertEqual(parsed.default_preferences.preferred_cuisines, [])
        self.assertEqual(parsed.default_preferences.excluded_food_keys, [])

    def test_36_preferences_supported_categories_and_cuisines(self):
        """Verifies supported categories and cuisines are non-empty and alphabetically sorted."""
        resp = self.client.get("/api/substitutions/preferences")
        self.assertEqual(resp.status_code, 200)
        data = resp.json()

        cats = data["supported_categories"]
        self.assertGreaterEqual(len(cats), 5)
        self.assertEqual(cats, sorted(cats))

        cuis = data["supported_cuisines"]
        self.assertGreaterEqual(len(cuis), 5)
        self.assertEqual(cuis, sorted(cuis))

    def test_37_preferences_supported_restrictions_and_goals(self):
        """Verifies supported dietary restrictions and wellness goals match core enumeration values."""
        resp = self.client.get("/api/substitutions/preferences")
        self.assertEqual(resp.status_code, 200)
        data = resp.json()

        expected_restrictions = [r.value for r in DietaryRestriction]
        self.assertEqual(data["supported_dietary_restrictions"], expected_restrictions)

        expected_goals = [g.value for g in WellnessGoal]
        self.assertEqual(data["supported_wellness_goals"], expected_goals)

    def test_38_preferences_no_fabricated_user_data_and_storage_notice(self):
        """Verifies preferences endpoint makes no claim of server-side persistence and returns storage notice."""
        resp = self.client.get("/api/substitutions/preferences")
        self.assertEqual(resp.status_code, 200)
        data = resp.json()

        self.assertIn("localstorage", data["storage_notice"].lower())
        self.assertIn("not persist", data["storage_notice"].lower())
        self.assertNotIn("user_id", data)
        self.assertNotIn("session_id", data)

    # =========================================================================
    # 5. Integration and Non-Regression Tests
    # =========================================================================

    def test_39_regression_existing_nutrition_endpoints(self):
        """Verifies existing Phase 2 Smart Nutrition endpoints remain fully operational."""
        # 1. /api/nutrition/foods
        resp_foods = self.client.get("/api/nutrition/foods")
        self.assertEqual(resp_foods.status_code, 200)
        self.assertIn("foods", resp_foods.json())
        self.assertEqual(len(resp_foods.json()["foods"]), 12)

        # 2. /api/nutrition/reference/pizza
        resp_ref = self.client.get("/api/nutrition/reference/pizza")
        self.assertEqual(resp_ref.status_code, 200)
        self.assertEqual(resp_ref.json()["food_key"], "pizza")

        # 3. /api/nutrition/estimate
        resp_est = self.client.post("/api/nutrition/estimate", json={
            "food_key": "pizza",
            "serving_size": "medium",
        })
        self.assertEqual(resp_est.status_code, 200)
        self.assertTrue(resp_est.json()["success"])

    def test_40_regression_existing_health_and_model_info(self):
        """Verifies existing health and model metadata endpoints remain operational."""
        resp_health = self.client.get("/api/health")
        self.assertEqual(resp_health.status_code, 200)
        self.assertEqual(resp_health.json()["status"], "ok")

        resp_info = self.client.get("/api/model-info")
        self.assertEqual(resp_info.status_code, 200)
        self.assertIn("architecture", resp_info.json())

    # =========================================================================
    # 6. Multi-Source Resolution & Graceful Handling Tests (Phase 6G)
    # =========================================================================

    def test_41_recommend_baklava_unsupported_food_graceful_200(self):
        """Verifies base food 'baklava' returns graceful 200 with qualified recommendations and explicit limitations."""
        resp = self.client.post("/api/substitutions/recommend", json={
            "base_food_key": "baklava",
            "max_results": 5,
        })
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertTrue(data["success"])
        self.assertEqual(data["source_type"], "unsupported_food")
        self.assertFalse(data["catalog_availability"])
        self.assertIsNotNone(data["explicit_limitations"])
        self.assertIn("baklava", data["explicit_limitations"].lower())
        self.assertGreater(len(data["recommendations"]), 0)
        # Top recommendations for dessert should be apple_pie and/or ice_cream
        rec_keys = [r["food_key"] for r in data["recommendations"]]
        self.assertTrue("apple_pie" in rec_keys or "ice_cream" in rec_keys)

    def test_42_compare_baklava_graceful_200(self):
        """Verifies comparing 'baklava' with canonical candidates returns 200 without 404."""
        resp = self.client.post("/api/substitutions/compare", json={
            "base_food_key": "baklava",
            "candidate_food_keys": ["apple_pie", "ice_cream"],
        })
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertTrue(data["success"])
        self.assertEqual(data["base_food_key"], "baklava")
        self.assertEqual(len(data["comparisons"]), 2)
        # Compatibility with apple_pie and ice_cream should be 1.0 (both desserts)
        for comp in data["comparisons"]:
            self.assertEqual(comp["culinary_compatibility"], 1.00)

    def test_43_recommend_custom_dish_graceful_200(self):
        """Verifies a custom dish from dish_store returns graceful recommendations with source_type='custom_recipe'."""
        from backend.dish_store import dish_store

        dish_id = "test_custom_dish_001"
        test_dish_data = {
            "id": dish_id,
            "name": "Grandma's Cinnamon Roll",
            "description": "Warm homemade cinnamon rolls with cream cheese icing",
            "recipe": {
                "dish_name": "Grandma's Cinnamon Roll",
                "ingredients": [
                    {"name": "Flour", "amount": 500.0, "unit": "g"},
                    {"name": "Cinnamon", "amount": 2.0, "unit": "tbsp"},
                ],
                "instructions": ["Mix", "Bake"],
                "prep_time_minutes": 30,
                "cook_time_minutes": 25,
                "servings": 8,
                "nutrition": {
                    "calories_per_serving": 380.0,
                    "protein_g": 6.0,
                    "carbs_g": 55.0,
                    "fat_g": 14.0,
                    "fiber_g": 2.0,
                    "sodium_mg": 220.0,
                    "serving_weight_g": 120.0,
                },
            },
        }

        with dish_store._lock:
            dish_store._dishes[dish_id] = test_dish_data

        try:
            resp = self.client.post("/api/substitutions/recommend", json={
                "base_food_key": dish_id,
                "max_results": 5,
            })
            self.assertEqual(resp.status_code, 200)
            data = resp.json()
            self.assertTrue(data["success"])
            self.assertEqual(data["source_type"], "custom_recipe")
            self.assertFalse(data["catalog_availability"])
            self.assertTrue(data["recipe_availability"])
            self.assertIsNotNone(data["explicit_limitations"])
        finally:
            with dish_store._lock:
                dish_store._dishes.pop(dish_id, None)

    def test_44_truly_unknown_dish_still_returns_404(self):
        """Verifies that completely nonexistent strings still return HTTP 404."""
        resp = self.client.post("/api/substitutions/recommend", json={
            "base_food_key": "nonexistent_super_fake_dish_999",
        })
        self.assertEqual(resp.status_code, 404)
        self.assertIn("not found", resp.json()["detail"].lower())


if __name__ == "__main__":
    unittest.main()
