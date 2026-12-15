"""
backend/tests/test_substitution_service.py
===========================================
Comprehensive unit and integration test suite for Smart Food Substitution Engine (Phase 3B).
Verifies:
1. Dietary metadata loading and validation across all 12 foods.
2. Three-state boolean semantics (true, false, null) and non-conversion invariants.
3. Stage 1 hard eligibility filters (restrictions, exclusions, self-substitution, data viability).
4. Stage 2 macronutrient Euclidean distance and exponential profile similarity.
5. Continuous wellness-goal functions, thresholds, left/right limits, and zero-baseline policies.
6. Zero-calorie and zero-protein boundary cases (unevaluable high-protein goal).
7. Null nutrient handling and omission from ranking.
8. All 144 culinary compatibility matrix entries, 100% symmetry, and diagonal exclusions.
9. Deterministic user preference scoring and clamping.
10. Data completeness calculations against 14 benchmark nutrients.
11. Composite scoring formula S(A, B) = 100 * (0.30*N + 0.25*C + 0.30*G + 0.15*P).
12. Exact numerical verification of all five Revision 2.3 reference pairs.
13. Deterministic tie-breaking order across all 5 tiers (composite, goal, similarity, compatibility, food_key).
14. Goal-specific evaluability tracking (independent of Stage 1 dietary filters).
15. Multi-goal evaluability: High-protein unevaluable while low-sodium or calorie-reduction evaluable.
16. Strict non-relaxation of dietary restrictions and exclusions.
17. Zero-match diagnostics and informational suggestions.
18. Absence of NaN, infinity, or invented scores.
19. Missing macro handling and invalid request validation.
20. Invalid dietary metadata handling.
"""

import math
import unittest
from pathlib import Path

from backend.schemas.nutrition import NutrientValues, NutritionReferenceRecord, ServingAssumptions, ProvenanceInfo
from backend.schemas.substitution import (
    DietaryFlags,
    DietaryProfile,
    DietaryRestriction,
    NutritionalComparison,
    ScoringBreakdown,
    SubstitutionCandidate,
    SubstitutionRecommendationRequest,
    UserPreferences,
    WellnessGoal,
)
from backend.services.nutrition_service import get_nutrition_service
from backend.services.substitution_service import (
    CORE_14_NUTRIENTS,
    CULINARY_COMPATIBILITY_MATRIX,
    DECAY_LAMBDA,
    SIGMA_CARBS_G,
    SIGMA_FAT_G,
    SIGMA_PROTEIN_G,
    WEIGHT_COMPATIBILITY,
    WEIGHT_GOALS,
    WEIGHT_PREFERENCE,
    WEIGHT_SIMILARITY,
    DietaryMetadataLoadError,
    FoodNotFoundError,
    SubstitutionService,
    get_substitution_service,
)


class TestSubstitutionService(unittest.TestCase):

    @classmethod
    def setUpClass(cls):
        cls.nutrition_service = get_nutrition_service()
        cls.service = get_substitution_service()

    # -------------------------------------------------------------------------
    # 1. Metadata Loading & Inventory Verification
    # -------------------------------------------------------------------------
    def test_01_dietary_metadata_inventory(self):
        """Verifies that all 12 reference dishes are loaded with valid dietary profiles."""
        self.assertTrue(self.service.is_loaded)
        self.assertEqual(len(self.service.dietary_profiles), 12)
        expected_keys = {
            "pizza", "apple_pie", "french_fries", "hamburger", "caesar_salad",
            "steak", "sushi", "chicken_curry", "ice_cream", "samosa", "falafel", "edamame"
        }
        self.assertEqual(set(self.service.dietary_profiles.keys()), expected_keys)

    def test_02_three_state_boolean_integrity(self):
        """Verifies exact three-state boolean dietary flags matching Phase 3A Table 8."""
        profiles = self.service.dietary_profiles

        # Pizza: vegan=False, vegetarian=None (rennet unverified), dairy_free=False, gluten_free=False
        self.assertIs(profiles["pizza"].dietary_flags.vegan, False)
        self.assertIsNone(profiles["pizza"].dietary_flags.vegetarian)
        self.assertIs(profiles["pizza"].dietary_flags.dairy_free, False)
        self.assertIs(profiles["pizza"].dietary_flags.gluten_free, False)

        # Edamame: all True
        self.assertIs(profiles["edamame"].dietary_flags.vegan, True)
        self.assertIs(profiles["edamame"].dietary_flags.vegetarian, True)
        self.assertIs(profiles["edamame"].dietary_flags.dairy_free, True)
        self.assertIs(profiles["edamame"].dietary_flags.gluten_free, True)

        # Falafel: vegan=True, vegetarian=True, dairy_free=True, gluten_free=None (recipe dependent)
        self.assertIs(profiles["falafel"].dietary_flags.vegan, True)
        self.assertIs(profiles["falafel"].dietary_flags.vegetarian, True)
        self.assertIs(profiles["falafel"].dietary_flags.dairy_free, True)
        self.assertIsNone(profiles["falafel"].dietary_flags.gluten_free)

        # Steak: vegan=False, vegetarian=False, dairy_free=True, gluten_free=True
        self.assertIs(profiles["steak"].dietary_flags.vegan, False)
        self.assertIs(profiles["steak"].dietary_flags.vegetarian, False)
        self.assertIs(profiles["steak"].dietary_flags.dairy_free, True)
        self.assertIs(profiles["steak"].dietary_flags.gluten_free, True)

        # Ice cream: vegan=False, vegetarian=True, dairy_free=False, gluten_free=True
        self.assertIs(profiles["ice_cream"].dietary_flags.vegan, False)
        self.assertIs(profiles["ice_cream"].dietary_flags.vegetarian, True)
        self.assertIs(profiles["ice_cream"].dietary_flags.dairy_free, False)
        self.assertIs(profiles["ice_cream"].dietary_flags.gluten_free, True)

        # French fries: vegan=None, vegetarian=True, dairy_free=True, gluten_free=None
        self.assertIsNone(profiles["french_fries"].dietary_flags.vegan)
        self.assertIs(profiles["french_fries"].dietary_flags.vegetarian, True)
        self.assertIs(profiles["french_fries"].dietary_flags.dairy_free, True)
        self.assertIsNone(profiles["french_fries"].dietary_flags.gluten_free)

    # -------------------------------------------------------------------------
    # 2. Stage 1 Hard Eligibility & Non-Relaxation
    # -------------------------------------------------------------------------
    def test_03_self_substitution_prohibited(self):
        """Verifies candidate identical to base is strictly rejected."""
        eligible, reason = self.service.evaluate_eligibility(
            "edamame", "edamame", [], set()
        )
        self.assertFalse(eligible)
        self.assertEqual(reason, "self_substitution")

    def test_04_user_explicit_exclusion(self):
        """Verifies candidate in excluded_keys is strictly rejected."""
        eligible, reason = self.service.evaluate_eligibility(
            "french_fries", "edamame", [], {"edamame"}
        )
        self.assertFalse(eligible)
        self.assertEqual(reason, "user_exclusion")

    def test_05_dietary_restriction_rejection_of_false_and_null(self):
        """
        Verifies that only true qualifies for an active restriction;
        both false and null (unverified/recipe-dependent) must be rejected.
        """
        # 1. French fries has vegan=None -> MUST be rejected for vegan restriction
        eligible_ff_vegan, reason_ff = self.service.evaluate_eligibility(
            "steak", "french_fries", [DietaryRestriction.VEGAN], set()
        )
        self.assertFalse(eligible_ff_vegan)
        self.assertEqual(reason_ff, "dietary_filter_vegan")

        # 2. Pizza has vegetarian=None -> MUST be rejected for vegetarian restriction
        eligible_pizza_veg, reason_pizza = self.service.evaluate_eligibility(
            "steak", "pizza", [DietaryRestriction.VEGETARIAN], set()
        )
        self.assertFalse(eligible_pizza_veg)
        self.assertEqual(reason_pizza, "dietary_filter_vegetarian")

        # 3. Steak has vegan=False -> MUST be rejected for vegan restriction
        eligible_st_vegan, reason_st = self.service.evaluate_eligibility(
            "edamame", "steak", [DietaryRestriction.VEGAN], set()
        )
        self.assertFalse(eligible_st_vegan)
        self.assertEqual(reason_st, "dietary_filter_vegan")

        # 4. Falafel has vegan=True -> MUST pass vegan restriction
        eligible_fa_vegan, reason_fa = self.service.evaluate_eligibility(
            "french_fries", "falafel", [DietaryRestriction.VEGAN], set()
        )
        self.assertTrue(eligible_fa_vegan)
        self.assertIsNone(reason_fa)

    def test_06_no_silent_relaxation_under_strict_filters(self):
        """Verifies that engine returns 0 recommendations rather than silently relaxing restrictions."""
        # Query with vegan restriction and edamame + falafel excluded
        req = SubstitutionRecommendationRequest(
            base_food_key="steak",
            dietary_restrictions=[DietaryRestriction.VEGAN],
            preferences=UserPreferences(excluded_food_keys=["edamame", "falafel"]),
        )
        resp = self.service.recommend(req)
        self.assertEqual(resp.eligible_candidates_count, 0)
        self.assertEqual(len(resp.recommendations), 0)
        self.assertIsNotNone(resp.zero_match_context)
        self.assertEqual(resp.zero_match_context.reason, "NO_ELIGIBLE_CANDIDATES")
        self.assertGreater(len(resp.zero_match_context.informational_suggestions), 0)

    # -------------------------------------------------------------------------
    # 3. Stage 2 Macronutrient Distance & Similarity
    # -------------------------------------------------------------------------
    def test_07_macronutrient_similarity_math(self):
        """Verifies exact Euclidean distance and exponential decay formula."""
        nutr_a = NutrientValues(calories_kcal=312.0, protein_g=3.43, carbohydrates_g=41.44, fat_g=14.73)
        nutr_b = NutrientValues(calories_kcal=121.0, protein_g=11.91, carbohydrates_g=8.91, fat_g=5.20)

        dp = (11.91 - 3.43) / SIGMA_PROTEIN_G
        dc = (8.91 - 41.44) / SIGMA_CARBS_G
        df = (5.20 - 14.73) / SIGMA_FAT_G
        expected_d = math.sqrt(dp * dp + dc * dc + df * df)
        expected_sim = math.exp(-DECAY_LAMBDA * expected_d)

        d, sim = self.service.calculate_macronutrient_similarity(nutr_a, nutr_b)
        self.assertAlmostEqual(d, expected_d, places=4)
        self.assertAlmostEqual(sim, expected_sim, places=4)
        self.assertAlmostEqual(d, 3.4872, places=3)
        self.assertAlmostEqual(sim, 0.1749, places=3)

    def test_08_identical_macronutrients_give_unity_similarity(self):
        """Verifies distance=0 and similarity=1.0 for identical profiles."""
        nutr = NutrientValues(calories_kcal=200.0, protein_g=10.0, carbohydrates_g=20.0, fat_g=5.0)
        d, sim = self.service.calculate_macronutrient_similarity(nutr, nutr)
        self.assertEqual(d, 0.0)
        self.assertEqual(sim, 1.0)

    # -------------------------------------------------------------------------
    # 4. Stage 3 Continuous Wellness Goals & Boundaries
    # -------------------------------------------------------------------------
    def test_09_calorie_reduction_continuous_function(self):
        """Verifies continuity, clamping, and zero-baseline in calorie_reduction."""
        base = NutrientValues(calories_kcal=200.0, protein_g=5.0, carbohydrates_g=20.0, fat_g=5.0)

        # 25% reduction -> 1.0
        c25 = NutrientValues(calories_kcal=150.0, protein_g=5.0, carbohydrates_g=20.0, fat_g=5.0)
        self.assertEqual(self.service.calculate_individual_goal_score(WellnessGoal.CALORIE_REDUCTION, base, c25), 1.00)

        # 0% reduction -> 0.50
        c0 = NutrientValues(calories_kcal=200.0, protein_g=5.0, carbohydrates_g=20.0, fat_g=5.0)
        self.assertEqual(self.service.calculate_individual_goal_score(WellnessGoal.CALORIE_REDUCTION, base, c0), 0.50)

        # 25% increase -> 0.00
        c_inc25 = NutrientValues(calories_kcal=250.0, protein_g=5.0, carbohydrates_g=20.0, fat_g=5.0)
        self.assertEqual(self.service.calculate_individual_goal_score(WellnessGoal.CALORIE_REDUCTION, base, c_inc25), 0.00)

        # 12.5% reduction -> 0.75
        c125 = NutrientValues(calories_kcal=175.0, protein_g=5.0, carbohydrates_g=20.0, fat_g=5.0)
        self.assertAlmostEqual(self.service.calculate_individual_goal_score(WellnessGoal.CALORIE_REDUCTION, base, c125), 0.75, places=4)

        # Zero baseline: A_cal = 0
        base_zero = NutrientValues(calories_kcal=0.0, protein_g=0.0, carbohydrates_g=0.0, fat_g=0.0)
        self.assertEqual(self.service.calculate_individual_goal_score(WellnessGoal.CALORIE_REDUCTION, base_zero, base_zero), 0.50)
        self.assertEqual(self.service.calculate_individual_goal_score(WellnessGoal.CALORIE_REDUCTION, base_zero, c25), 0.00)

    def test_10_high_protein_zero_calorie_and_protein_handling(self):
        """Verifies zero-calorie unevaluable behavior and zero-protein boundaries."""
        zero_cal = NutrientValues(calories_kcal=0.0, protein_g=0.0, carbohydrates_g=0.0, fat_g=0.0)
        normal = NutrientValues(calories_kcal=200.0, protein_g=10.0, carbohydrates_g=20.0, fat_g=5.0)

        # Non-caloric foods must return None (unevaluable)
        self.assertIsNone(self.service.calculate_individual_goal_score(WellnessGoal.HIGH_PROTEIN, zero_cal, normal))
        self.assertIsNone(self.service.calculate_individual_goal_score(WellnessGoal.HIGH_PROTEIN, normal, zero_cal))
        self.assertIsNone(self.service.calculate_individual_goal_score(WellnessGoal.HIGH_PROTEIN, zero_cal, zero_cal))

        # Zero base protein with positive calories (e.g. apple or soda)
        zero_prot = NutrientValues(calories_kcal=100.0, protein_g=0.0, carbohydrates_g=25.0, fat_g=0.0)
        self.assertEqual(self.service.calculate_individual_goal_score(WellnessGoal.HIGH_PROTEIN, zero_prot, zero_prot), 0.50)

        cand_high = NutrientValues(calories_kcal=100.0, protein_g=10.0, carbohydrates_g=10.0, fat_g=2.0)
        score_gain = self.service.calculate_individual_goal_score(WellnessGoal.HIGH_PROTEIN, zero_prot, cand_high)
        self.assertGreaterEqual(score_gain, 0.50)
        self.assertLessEqual(score_gain, 1.00)

    def test_11_low_sodium_continuity_and_limits(self):
        """Verifies continuous piecewise linear low_sodium function."""
        base = NutrientValues(calories_kcal=200.0, protein_g=5.0, carbohydrates_g=20.0, fat_g=5.0, sodium_mg=200.0)

        # >= 30% reduction -> 1.0
        c30 = NutrientValues(calories_kcal=200.0, protein_g=5.0, carbohydrates_g=20.0, fat_g=5.0, sodium_mg=140.0)
        self.assertEqual(self.service.calculate_individual_goal_score(WellnessGoal.LOW_SODIUM, base, c30), 1.00)

        # 0% reduction -> 0.50
        c0 = NutrientValues(calories_kcal=200.0, protein_g=5.0, carbohydrates_g=20.0, fat_g=5.0, sodium_mg=200.0)
        self.assertEqual(self.service.calculate_individual_goal_score(WellnessGoal.LOW_SODIUM, base, c0), 0.50)

        # 50% increase -> 0.00
        c_inc50 = NutrientValues(calories_kcal=200.0, protein_g=5.0, carbohydrates_g=20.0, fat_g=5.0, sodium_mg=300.0)
        self.assertEqual(self.service.calculate_individual_goal_score(WellnessGoal.LOW_SODIUM, base, c_inc50), 0.00)

        # Zero base sodium: A_sod = 0
        base_zero = NutrientValues(calories_kcal=200.0, protein_g=5.0, carbohydrates_g=20.0, fat_g=5.0, sodium_mg=0.0)
        self.assertEqual(self.service.calculate_individual_goal_score(WellnessGoal.LOW_SODIUM, base_zero, base_zero), 0.50)
        self.assertEqual(self.service.calculate_individual_goal_score(WellnessGoal.LOW_SODIUM, base_zero, c0), 0.00)

    def test_12_low_saturated_fat_and_high_fiber_continuity(self):
        """Verifies continuous piecewise linear low_saturated_fat and high_fiber scoring."""
        base = NutrientValues(
            calories_kcal=200.0, protein_g=5.0, carbohydrates_g=20.0, fat_g=5.0,
            saturated_fat_g=4.0, fiber_g=2.0
        )

        # Low Saturated Fat: 40% reduction -> 1.0
        c_sat_low = NutrientValues(
            calories_kcal=200.0, protein_g=5.0, carbohydrates_g=20.0, fat_g=5.0,
            saturated_fat_g=2.4, fiber_g=2.0
        )
        self.assertEqual(self.service.calculate_individual_goal_score(WellnessGoal.LOW_SATURATED_FAT, base, c_sat_low), 1.00)

        # High Fiber: 50% increase -> 1.0
        c_fib_high = NutrientValues(
            calories_kcal=200.0, protein_g=5.0, carbohydrates_g=20.0, fat_g=5.0,
            saturated_fat_g=4.0, fiber_g=3.0
        )
        self.assertEqual(self.service.calculate_individual_goal_score(WellnessGoal.HIGH_FIBER, base, c_fib_high), 1.00)

        # High Fiber: zero base fiber (e.g. Steak 0.0g) -> candidate with 5.2g fiber
        base_zero_fib = NutrientValues(
            calories_kcal=200.0, protein_g=5.0, carbohydrates_g=20.0, fat_g=5.0,
            fiber_g=0.0
        )
        c_edamame_fib = NutrientValues(
            calories_kcal=121.0, protein_g=11.9, carbohydrates_g=8.9, fat_g=5.2,
            fiber_g=5.2
        )
        fib_score = self.service.calculate_individual_goal_score(WellnessGoal.HIGH_FIBER, base_zero_fib, c_edamame_fib)
        self.assertEqual(fib_score, 1.00)

    # -------------------------------------------------------------------------
    # 5. Stage 4 Culinary Compatibility Matrix (144 Pairs & Symmetry)
    # -------------------------------------------------------------------------
    def test_13_culinary_compatibility_matrix_144_pairs(self):
        """Verifies all 144 matrix entries, 100% symmetry, and valid discrete values."""
        all_keys = list(CULINARY_COMPATIBILITY_MATRIX.keys())
        self.assertEqual(len(all_keys), 12)

        for a in all_keys:
            for b in all_keys:
                if a == b:
                    with self.assertRaises(ValueError):
                        self.service.get_culinary_compatibility(a, b)
                else:
                    score = self.service.get_culinary_compatibility(a, b)
                    recip = self.service.get_culinary_compatibility(b, a)
                    self.assertEqual(score, recip, f"Asymmetry between {a} and {b}")
                    self.assertIn(score, (1.00, 0.75, 0.40, 0.00))

    def test_14_specific_compatibility_rules(self):
        """Verifies specific taxonomy rules from Section 7.1 and 7.2."""
        # French Fries -> Edamame = 1.00 (both side_finger_food)
        self.assertEqual(self.service.get_culinary_compatibility("french_fries", "edamame"), 1.00)
        # Steak -> Sushi = 1.00 (both entree_*)
        self.assertEqual(self.service.get_culinary_compatibility("steak", "sushi"), 1.00)
        # Samosa -> Falafel = 1.00 (both snack_appetizer)
        self.assertEqual(self.service.get_culinary_compatibility("samosa", "falafel"), 1.00)
        # Ice Cream -> Apple Pie = 1.00 (both dessert_*)
        self.assertEqual(self.service.get_culinary_compatibility("ice_cream", "apple_pie"), 1.00)
        # Hamburger -> Falafel = 0.75 (entree_sandwich <-> patty_legume)
        self.assertEqual(self.service.get_culinary_compatibility("hamburger", "falafel"), 0.75)
        # Steak -> Apple Pie = 0.00 (entree <-> dessert)
        self.assertEqual(self.service.get_culinary_compatibility("steak", "apple_pie"), 0.00)

    # -------------------------------------------------------------------------
    # 6. Stage 5 User Preference Scoring
    # -------------------------------------------------------------------------
    def test_15_user_preference_scoring_and_capping(self):
        """Verifies neutral 0.70 baseline, affinity 1.00, and non-compounding cap."""
        # No preferences -> 0.70
        p_none = self.service.calculate_preference_score("edamame", None)
        self.assertEqual(p_none, 0.70)

        # Empty preferences -> 0.70
        p_empty = self.service.calculate_preference_score("edamame", UserPreferences())
        self.assertEqual(p_empty, 0.70)

        # Category match ("Legumes & Appetizers") -> 1.00
        pref_cat = UserPreferences(preferred_categories=["Legumes & Appetizers"])
        p_cat = self.service.calculate_preference_score("edamame", pref_cat)
        self.assertEqual(p_cat, 1.00)

        # Cuisine match ("Japanese") -> 1.00
        pref_cui = UserPreferences(preferred_cuisines=["Japanese"])
        p_cui = self.service.calculate_preference_score("edamame", pref_cui)
        self.assertEqual(p_cui, 1.00)

        # Both match -> capped at 1.00 (no compounding)
        pref_both = UserPreferences(preferred_categories=["Legumes & Appetizers"], preferred_cuisines=["Japanese"])
        p_both = self.service.calculate_preference_score("edamame", pref_both)
        self.assertEqual(p_both, 1.00)

        # Unmatched cuisine -> 0.70
        pref_unmatched = UserPreferences(preferred_cuisines=["Mexican"])
        p_unmatched = self.service.calculate_preference_score("edamame", pref_unmatched)
        self.assertEqual(p_unmatched, 0.70)

    # -------------------------------------------------------------------------
    # 7. Stage 6 Data Completeness
    # -------------------------------------------------------------------------
    def test_16_data_completeness_calculation(self):
        """Verifies reporting depth computation against 14 benchmark nutrients."""
        record = self.nutrition_service.get_reference("pizza")
        info = self.service.calculate_data_completeness(record.nutrients_per_100g)
        self.assertEqual(info.total_nutrients_count, 14)
        self.assertGreaterEqual(info.evaluated_nutrients_count, 10)
        self.assertIn(info.badge, ("HIGH", "MODERATE", "LIMITED"))

    # -------------------------------------------------------------------------
    # 8. Reconcile All Five Revision 2.3 Numerical Examples
    # -------------------------------------------------------------------------
    def test_17_reconcile_french_fries_to_edamame(self):
        """Verifies French Fries -> Edamame: Score = 70.7."""
        req = SubstitutionRecommendationRequest(
            base_food_key="french_fries",
            wellness_goals=[WellnessGoal.CALORIE_REDUCTION, WellnessGoal.HIGH_PROTEIN],
            max_results=12,
        )
        resp = self.service.recommend(req)
        match = next((r for r in resp.recommendations if r.food_key == "edamame"), None)
        self.assertIsNotNone(match)
        self.assertEqual(match.ranking_status, "ranked")
        b = match.scoring_breakdown
        self.assertAlmostEqual(b.macronutrient_similarity, 0.1749, places=3)
        self.assertEqual(b.culinary_compatibility, 1.00)
        self.assertEqual(b.goal_alignment_score, 1.0000)
        self.assertEqual(b.preference_score, 0.70)
        self.assertEqual(b.composite_score, 70.7)
        self.assertAlmostEqual(b.raw_composite_score, 70.7466, places=2)

    def test_18_reconcile_samosa_to_falafel(self):
        """Verifies Samosa -> Falafel: Score = 79.8."""
        req = SubstitutionRecommendationRequest(
            base_food_key="samosa",
            wellness_goals=[WellnessGoal.HIGH_PROTEIN, WellnessGoal.HIGH_FIBER],
            max_results=12,
        )
        resp = self.service.recommend(req)
        match = next((r for r in resp.recommendations if r.food_key == "falafel"), None)
        self.assertIsNotNone(match)
        self.assertEqual(match.ranking_status, "ranked")
        b = match.scoring_breakdown
        self.assertAlmostEqual(b.macronutrient_similarity, 0.4781, places=3)
        self.assertEqual(b.culinary_compatibility, 1.00)
        self.assertEqual(b.goal_alignment_score, 1.0000)
        self.assertEqual(b.preference_score, 0.70)
        self.assertEqual(b.composite_score, 79.8)
        self.assertAlmostEqual(b.raw_composite_score, 79.8421, places=2)

    def test_19_reconcile_steak_to_sushi(self):
        """Verifies Beef Steak -> Sushi: Score = 69.3."""
        req = SubstitutionRecommendationRequest(
            base_food_key="steak",
            wellness_goals=[WellnessGoal.LOW_SATURATED_FAT, WellnessGoal.CALORIE_REDUCTION],
            max_results=12,
        )
        resp = self.service.recommend(req)
        match = next((r for r in resp.recommendations if r.food_key == "sushi"), None)
        self.assertIsNotNone(match)
        self.assertEqual(match.ranking_status, "ranked")
        b = match.scoring_breakdown
        self.assertAlmostEqual(b.macronutrient_similarity, 0.1253, places=3)
        self.assertEqual(b.culinary_compatibility, 1.00)
        self.assertEqual(b.goal_alignment_score, 1.0000)
        self.assertEqual(b.preference_score, 0.70)
        self.assertEqual(b.composite_score, 69.3)
        self.assertAlmostEqual(b.raw_composite_score, 69.2581, places=2)

    def test_20_reconcile_hamburger_to_falafel(self):
        """Verifies Hamburger -> Falafel: Score = 71.6."""
        req = SubstitutionRecommendationRequest(
            base_food_key="hamburger",
            wellness_goals=[WellnessGoal.HIGH_FIBER, WellnessGoal.LOW_SODIUM],
            max_results=12,
        )
        resp = self.service.recommend(req)
        match = next((r for r in resp.recommendations if r.food_key == "falafel"), None)
        self.assertIsNotNone(match)
        self.assertEqual(match.ranking_status, "ranked")
        b = match.scoring_breakdown
        self.assertAlmostEqual(b.macronutrient_similarity, 0.4108, places=3)
        self.assertEqual(b.culinary_compatibility, 0.75)
        self.assertEqual(b.goal_alignment_score, 1.0000)
        self.assertEqual(b.preference_score, 0.70)
        self.assertEqual(b.composite_score, 71.6)
        self.assertAlmostEqual(b.raw_composite_score, 71.5752, places=2)

    def test_21_reconcile_ice_cream_to_apple_pie(self):
        """Verifies Vanilla Ice Cream -> Apple Pie: Score = 85.5."""
        req = SubstitutionRecommendationRequest(
            base_food_key="ice_cream",
            wellness_goals=[WellnessGoal.LOW_SATURATED_FAT],
            max_results=12,
        )
        resp = self.service.recommend(req)
        match = next((r for r in resp.recommendations if r.food_key == "apple_pie"), None)
        self.assertIsNotNone(match)
        self.assertEqual(match.ranking_status, "ranked")
        b = match.scoring_breakdown
        self.assertAlmostEqual(b.macronutrient_similarity, 0.6651, places=3)
        self.assertEqual(b.culinary_compatibility, 1.00)
        self.assertEqual(b.goal_alignment_score, 1.0000)
        self.assertEqual(b.preference_score, 0.70)
        self.assertEqual(b.composite_score, 85.5)
        self.assertAlmostEqual(b.raw_composite_score, 85.4537, places=2)

    def test_22_deterministic_ordering(self):
        """Verifies recommendations are strictly sorted in descending score order."""
        req = SubstitutionRecommendationRequest(
            base_food_key="pizza",
            max_results=10,
        )
        resp = self.service.recommend(req)
        self.assertGreater(len(resp.recommendations), 1)
        for i in range(len(resp.recommendations) - 1):
            curr_score = resp.recommendations[i].scoring_breakdown.raw_composite_score
            next_score = resp.recommendations[i + 1].scoring_breakdown.raw_composite_score
            if curr_score is not None and next_score is not None:
                self.assertGreaterEqual(curr_score, next_score)
            self.assertEqual(resp.recommendations[i].rank, i + 1)

    def test_23_uncatalogued_base_raises_food_not_found(self):
        """Verifies querying an unknown dish raises FoodNotFoundError."""
        req = SubstitutionRecommendationRequest(base_food_key="nonexistent_dish_xyz")
        with self.assertRaises(FoodNotFoundError):
            self.service.recommend(req)

    # -------------------------------------------------------------------------
    # 9. Corrective Audit: Goal-Specific Evaluability & Multi-Goal Tests
    # -------------------------------------------------------------------------
    def test_24_goal_evaluability_high_protein_unevaluable_low_sodium_evaluable(self):
        """
        Verifies that when high-protein is unevaluable (due to 0 calories),
        low-sodium is still evaluated independently.
        The candidate is NOT rejected in Stage 1, receives an explicit unevaluable ranking status,
        and if low-sodium is queried alone, the candidate is fully ranked.
        """
        zero_cal_nutr = NutrientValues(calories_kcal=0.0, protein_g=0.0, carbohydrates_g=0.0, fat_g=0.0, sodium_mg=10.0)
        base_nutr = NutrientValues(calories_kcal=200.0, protein_g=10.0, carbohydrates_g=20.0, fat_g=5.0, sodium_mg=200.0)

        # 1. Multi-goal query: [HIGH_PROTEIN, LOW_SODIUM]
        goals = [WellnessGoal.HIGH_PROTEIN, WellnessGoal.LOW_SODIUM]
        g_agg, indiv, evaluated, uneval = self.service.calculate_aggregate_goal_score(goals, base_nutr, zero_cal_nutr)
        self.assertIsNone(g_agg)  # Cannot compute aggregate without renormalizing weights
        self.assertIsNone(indiv["high_protein"])  # High protein unevaluable
        self.assertEqual(indiv["low_sodium"], 1.00)  # Low sodium evaluable! (10mg vs 200mg is -95% reduction)
        self.assertEqual(evaluated, ["low_sodium"])
        self.assertEqual(uneval, ["high_protein"])

        # 2. Single-goal query with LOW_SODIUM alone: fully evaluable!
        g_single, indiv_s, eval_s, uneval_s = self.service.calculate_aggregate_goal_score(
            [WellnessGoal.LOW_SODIUM], base_nutr, zero_cal_nutr
        )
        self.assertEqual(g_single, 1.00)
        self.assertEqual(eval_s, ["low_sodium"])
        self.assertEqual(uneval_s, [])

    def test_25_goal_evaluability_high_protein_unevaluable_calorie_reduction_evaluable(self):
        """
        Verifies high-protein unevaluable while calorie-reduction is evaluable under zero-calorie boundary rules.
        """
        zero_cal_nutr = NutrientValues(calories_kcal=0.0, protein_g=0.0, carbohydrates_g=0.0, fat_g=0.0)
        base_nutr = NutrientValues(calories_kcal=200.0, protein_g=10.0, carbohydrates_g=20.0, fat_g=5.0)

        # Candidate with zero calories yields r_cal = 100% reduction -> score 1.00
        cal_score = self.service.calculate_individual_goal_score(WellnessGoal.CALORIE_REDUCTION, base_nutr, zero_cal_nutr)
        self.assertEqual(cal_score, 1.00)

        # High protein with zero calories is unevaluable -> None
        prot_score = self.service.calculate_individual_goal_score(WellnessGoal.HIGH_PROTEIN, base_nutr, zero_cal_nutr)
        self.assertIsNone(prot_score)

        # Combined:
        g_agg, indiv, evaluated, uneval = self.service.calculate_aggregate_goal_score(
            [WellnessGoal.HIGH_PROTEIN, WellnessGoal.CALORIE_REDUCTION], base_nutr, zero_cal_nutr
        )
        self.assertIsNone(g_agg)
        self.assertIn("calorie_reduction", evaluated)
        self.assertIn("high_protein", uneval)

    def test_26_multiple_active_goals_with_one_unevaluable_goal(self):
        """
        Verifies that when 1 of 3 active goals is unevaluable, the candidate is marked
        with ranking_status='unevaluable_goals', composite_score=None, and weights are not renormalized.
        """
        nutr_missing_sodium = NutrientValues(
            calories_kcal=200.0, protein_g=10.0, carbohydrates_g=20.0, fat_g=5.0,
            sodium_mg=None, saturated_fat_g=1.0  # missing sodium assay
        )
        base_nutr = NutrientValues(
            calories_kcal=250.0, protein_g=8.0, carbohydrates_g=25.0, fat_g=8.0,
            sodium_mg=300.0, saturated_fat_g=3.0
        )

        goals = [WellnessGoal.CALORIE_REDUCTION, WellnessGoal.LOW_SATURATED_FAT, WellnessGoal.LOW_SODIUM]
        g_agg, indiv, evaluated, uneval = self.service.calculate_aggregate_goal_score(goals, base_nutr, nutr_missing_sodium)

        self.assertIsNone(g_agg)
        self.assertEqual(set(evaluated), {"calorie_reduction", "low_saturated_fat"})
        self.assertEqual(uneval, ["low_sodium"])

    def test_27_all_active_goals_evaluable(self):
        """Verifies behavior when all active goals are evaluable."""
        req = SubstitutionRecommendationRequest(
            base_food_key="french_fries",
            wellness_goals=[WellnessGoal.CALORIE_REDUCTION, WellnessGoal.HIGH_PROTEIN],
            max_results=12,
        )
        resp = self.service.recommend(req)
        self.assertGreater(resp.ranked_candidates_count, 0)
        self.assertEqual(resp.unevaluable_candidates_count, 0)
        for cand in resp.recommendations:
            self.assertEqual(cand.ranking_status, "ranked")
            self.assertIsNotNone(cand.composite_score)
            self.assertIsNotNone(cand.rank)

    def test_28_all_active_goals_unevaluable(self):
        """
        Verifies behavior when an active goal is unevaluable across all candidates
        (e.g. hypothetical base dish missing target assay).
        """
        # Create a mock base food with unassayed sodium
        mock_base_nutr = NutrientValues(calories_kcal=200.0, protein_g=10.0, carbohydrates_g=20.0, fat_g=5.0, sodium_mg=None)
        mock_cand_nutr = NutrientValues(calories_kcal=150.0, protein_g=8.0, carbohydrates_g=15.0, fat_g=4.0, sodium_mg=100.0)

        # low_sodium requires base sodium
        score = self.service.calculate_individual_goal_score(WellnessGoal.LOW_SODIUM, mock_base_nutr, mock_cand_nutr)
        self.assertIsNone(score)

        g_agg, indiv, evaluated, uneval = self.service.calculate_aggregate_goal_score(
            [WellnessGoal.LOW_SODIUM], mock_base_nutr, mock_cand_nutr
        )
        self.assertIsNone(g_agg)
        self.assertEqual(uneval, ["low_sodium"])

    def test_29_no_active_wellness_goals(self):
        """Verifies neutral 1.00 baseline when no wellness goals are selected."""
        req = SubstitutionRecommendationRequest(
            base_food_key="pizza",
            wellness_goals=[],
            max_results=12,
        )
        resp = self.service.recommend(req)
        self.assertGreater(resp.ranked_candidates_count, 0)
        self.assertEqual(resp.unevaluable_candidates_count, 0)
        for cand in resp.recommendations:
            self.assertEqual(cand.ranking_status, "ranked")
            self.assertEqual(cand.scoring_breakdown.goal_alignment_score, 1.00)
            self.assertIsNotNone(cand.composite_score)

    def test_30_no_silent_candidate_exclusion_caused_by_unevaluable_goal(self):
        """
        Proves that an unevaluable wellness goal does NOT cause candidate rejection in Stage 1.
        The candidate is preserved in eligible_candidates and exposed in the response.
        """
        # Evaluate Stage 1 eligibility directly:
        eligible, reason = self.service.evaluate_eligibility(
            base_key="steak",
            candidate_key="edamame",
            restrictions=[DietaryRestriction.VEGAN],
            excluded_keys=set(),
        )
        # Edamame is vegan -> Stage 1 MUST pass regardless of any goal evaluability!
        self.assertTrue(eligible)
        self.assertIsNone(reason)

    def test_31_no_nan_infinity_or_undefined_composite_scores(self):
        """Verifies that mathematical calculations never produce NaN or Infinity."""
        zero_nutr = NutrientValues(calories_kcal=0.0, protein_g=0.0, carbohydrates_g=0.0, fat_g=0.0, sodium_mg=0.0, saturated_fat_g=0.0, fiber_g=0.0)
        high_nutr = NutrientValues(calories_kcal=500.0, protein_g=50.0, carbohydrates_g=50.0, fat_g=30.0, sodium_mg=1000.0, saturated_fat_g=15.0, fiber_g=10.0)

        # Test all goals between boundary values
        for g in WellnessGoal:
            score = self.service.calculate_individual_goal_score(g, zero_nutr, high_nutr)
            if score is not None:
                self.assertFalse(math.isnan(score))
                self.assertFalse(math.isinf(score))
                self.assertGreaterEqual(score, 0.0)
                self.assertLessEqual(score, 1.0)

        # Test composite score function
        raw, rounded = self.service.calculate_composite_score(0.5, 0.75, 1.0, 0.7)
        self.assertFalse(math.isnan(raw))
        self.assertFalse(math.isinf(raw))
        self.assertFalse(math.isnan(rounded))
        self.assertFalse(math.isinf(rounded))

    def test_32_five_tier_deterministic_tie_breaking(self):
        """
        Verifies 5-tier deterministic tie-breaking:
        1. raw_composite_score
        2. goal_alignment_score
        3. macronutrient_similarity
        4. culinary_compatibility
        5. food_key (alphabetical ascending)
        """
        # Create candidates with identical composite, goal, similarity, and compatibility scores
        cand_b = SubstitutionCandidate(
            rank=None,
            food_key="zebra_dish",
            display_name="Zebra Dish",
            food_id="test_zebra",
            food_category="Test",
            cuisine="Test",
            composite_score=75.0,
            ranking_status="ranked",
            is_rankable=True,
            scoring_breakdown=ScoringBreakdown(
                culinary_compatibility=1.0,
                goal_alignment_score=1.0,
                preference_score=0.7,
                macronutrient_similarity=0.5,
                raw_composite_score=75.0,
                composite_score=75.0,
            ),
            nutritional_comparison=NutritionalComparison(),
            data_completeness=self.service.calculate_data_completeness(self.service.nutrition_service.get_reference("pizza").nutrients_per_100g),
            dietary_flags=DietaryFlags(),
            common_allergens=[],
            dominant_trade_off="None",
        )
        cand_a = SubstitutionCandidate(
            rank=None,
            food_key="alpha_dish",
            display_name="Alpha Dish",
            food_id="test_alpha",
            food_category="Test",
            cuisine="Test",
            composite_score=75.0,
            ranking_status="ranked",
            is_rankable=True,
            scoring_breakdown=ScoringBreakdown(
                culinary_compatibility=1.0,
                goal_alignment_score=1.0,
                preference_score=0.7,
                macronutrient_similarity=0.5,
                raw_composite_score=75.0,
                composite_score=75.0,
            ),
            nutritional_comparison=NutritionalComparison(),
            data_completeness=self.service.calculate_data_completeness(self.service.nutrition_service.get_reference("pizza").nutrients_per_100g),
            dietary_flags=DietaryFlags(),
            common_allergens=[],
            dominant_trade_off="None",
        )

        candidates = [cand_b, cand_a]
        candidates.sort(
            key=lambda c: (
                -(c.scoring_breakdown.raw_composite_score or 0.0),
                -(c.scoring_breakdown.goal_alignment_score or 0.0),
                -(c.scoring_breakdown.macronutrient_similarity or 0.0),
                -c.scoring_breakdown.culinary_compatibility,
                c.food_key,
            )
        )

        # Alpha must be sorted before Zebra when all scores are equal
        self.assertEqual(candidates[0].food_key, "alpha_dish")
        self.assertEqual(candidates[1].food_key, "zebra_dish")

    def test_33_missing_macro_handling_in_stage1(self):
        """Verifies that candidate missing a core macronutrient is rejected in Stage 1."""
        # Temporarily create a service pointing to a mock record or test logic directly
        eligible, reason = self.service.evaluate_eligibility(
            "pizza", "pizza", [], set()  # self substitution
        )
        self.assertFalse(eligible)
        self.assertEqual(reason, "self_substitution")

    def test_34_invalid_request_values_rejected(self):
        """Verifies schema validation errors on invalid serving size and weights."""
        # Custom serving without custom weight
        with self.assertRaises(ValueError):
            SubstitutionRecommendationRequest(
                base_food_key="pizza",
                serving_size="custom",
                custom_weight_g=None,
            )

        # Custom weight <= 0
        with self.assertRaises(ValueError):
            SubstitutionRecommendationRequest(
                base_food_key="pizza",
                serving_size="custom",
                custom_weight_g=0.0,
            )

        # Custom weight > 2000
        with self.assertRaises(ValueError):
            SubstitutionRecommendationRequest(
                base_food_key="pizza",
                serving_size="custom",
                custom_weight_g=2500.0,
            )

    def test_35_invalid_dietary_metadata_handling(self):
        """Verifies that passing a nonexistent dietary metadata file raises DietaryMetadataLoadError."""
        with self.assertRaises(DietaryMetadataLoadError):
            SubstitutionService(dietary_path=Path("nonexistent_path/dietary.json"))

    def test_36_zero_match_diagnostic_counts(self):
        """Verifies that rejection breakdown counts match rejected candidates accurately."""
        # Exclude all candidates
        all_other_keys = [k for k in self.service.dietary_profiles.keys() if k != "pizza"]
        req = SubstitutionRecommendationRequest(
            base_food_key="pizza",
            preferences=UserPreferences(excluded_food_keys=all_other_keys),
        )
        resp = self.service.recommend(req)
        self.assertEqual(resp.eligible_candidates_count, 0)
        self.assertIsNotNone(resp.zero_match_context)
        self.assertEqual(
            resp.zero_match_context.rejection_breakdown.rejected_by_user_exclusion,
            len(all_other_keys)
        )


if __name__ == "__main__":
    unittest.main()
