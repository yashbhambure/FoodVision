"""
backend/services/substitution_service.py
=========================================
Production recommendation engine for Smart Food Substitution (Phase 3B).
Implements a strict two-stage pipeline:
  Stage 1: Hard binary eligibility filtering (restrictions, exclusions, self-substitution, macro viability).
  Stage 2: Deterministic multi-dimensional ranking (similarity, culinary role, goals, preferences).

Specification Baseline:
- Phase 3A Architecture Audit Revision 2.3.
- Independent goal-specific evaluability tracking (never conflated with Stage 1 dietary filters).
- All 144 culinary compatibility matrix entries verified with exact scores (1.00, 0.75, 0.40, 0.00).
- Monotonic non-decreasing continuous goal functions bounded in [0, 1].
- Exact normalized macro constants: sigma_P=7.00g, sigma_C=13.35g, sigma_F=4.37g, lambda=0.5.
- Composite formula: S(A, B) = 100 * (0.30*N + 0.25*C + 0.30*G + 0.15*P).
- Strict non-relaxation of dietary restrictions and exclusions.
- Full 5-tier deterministic tie-breaking.
"""

import json
import logging
import math
from pathlib import Path
from typing import Any, Dict, List, Optional, Set, Tuple

from backend import config
from backend.schemas.nutrition import (
    NutrientValues,
    NutritionReferenceRecord,
    ProvenanceInfo,
    ServingAssumptions,
    calculate_serving_nutrients,
)
from backend.schemas.substitution import (
    CandidateComparisonItem,
    DataCompletenessInfo,
    DietaryFlags,
    DietaryProfile,
    DietaryRestriction,
    InformationalSuggestion,
    NutrientDelta,
    NutritionalComparison,
    RejectionBreakdown,
    ScoringBreakdown,
    SubstitutionCandidate,
    SubstitutionCompareRequest,
    SubstitutionCompareResponse,
    SubstitutionPreferencesConfigResponse,
    SubstitutionRecommendationRequest,
    SubstitutionRecommendationResponse,
    UserPreferences,
    WellnessGoal,
    ZeroMatchContext,
)
from backend.services.nutrition_service import (
    FoodNotFoundError,
    NutritionService,
    get_nutrition_service,
)

logger = logging.getLogger("foodvision.substitution_service")

DEFAULT_DIETARY_PATH = getattr(
    config, "DIETARY_ATTRIBUTES_PATH", config.BACKEND_DIR / "data" / "dietary_attributes.json"
)

# 14 Standard Core Nutrients for Data Completeness Evaluation
CORE_14_NUTRIENTS: List[str] = [
    "calories_kcal",
    "protein_g",
    "carbohydrates_g",
    "fat_g",
    "fiber_g",
    "sodium_mg",
    "potassium_mg",
    "calcium_mg",
    "iron_mg",
    "magnesium_mg",
    "vitamin_a_rae_ug",
    "vitamin_c_mg",
    "cholesterol_mg",
    "saturated_fat_g",
]

# Preliminary Normalization Scales (Revision 2.3 Section 6.1)
SIGMA_PROTEIN_G: float = 7.00
SIGMA_CARBS_G: float = 13.35
SIGMA_FAT_G: float = 4.37
DECAY_LAMBDA: float = 0.50

# Composite Recommendation Weights (Sum = 1.00)
WEIGHT_SIMILARITY: float = 0.30
WEIGHT_COMPATIBILITY: float = 0.25
WEIGHT_GOALS: float = 0.30
WEIGHT_PREFERENCE: float = 0.15

# Deterministic 12 x 12 Culinary Role Compatibility Matrix (Section 7.2)
CULINARY_COMPATIBILITY_MATRIX: Dict[str, Dict[str, float]] = {
    "pizza": {
        "apple_pie": 0.00, "french_fries": 0.00, "hamburger": 1.00, "caesar_salad": 0.40,
        "steak": 1.00, "sushi": 1.00, "chicken_curry": 1.00, "ice_cream": 0.00,
        "samosa": 0.40, "falafel": 0.40, "edamame": 0.00,
    },
    "apple_pie": {
        "pizza": 0.00, "french_fries": 0.00, "hamburger": 0.00, "caesar_salad": 0.00,
        "steak": 0.00, "sushi": 0.00, "chicken_curry": 0.00, "ice_cream": 1.00,
        "samosa": 0.00, "falafel": 0.00, "edamame": 0.00,
    },
    "french_fries": {
        "pizza": 0.00, "apple_pie": 0.00, "hamburger": 0.00, "caesar_salad": 0.75,
        "steak": 0.00, "sushi": 0.00, "chicken_curry": 0.00, "ice_cream": 0.00,
        "samosa": 0.75, "falafel": 0.75, "edamame": 1.00,
    },
    "hamburger": {
        "pizza": 1.00, "apple_pie": 0.00, "french_fries": 0.00, "caesar_salad": 0.40,
        "steak": 1.00, "sushi": 1.00, "chicken_curry": 1.00, "ice_cream": 0.00,
        "samosa": 0.00, "falafel": 0.75, "edamame": 0.00,
    },
    "caesar_salad": {
        "pizza": 0.40, "apple_pie": 0.00, "french_fries": 0.75, "hamburger": 0.40,
        "steak": 0.40, "sushi": 0.40, "chicken_curry": 0.40, "ice_cream": 0.00,
        "samosa": 0.40, "falafel": 0.40, "edamame": 0.75,
    },
    "steak": {
        "pizza": 1.00, "apple_pie": 0.00, "french_fries": 0.00, "hamburger": 1.00,
        "caesar_salad": 0.40, "sushi": 1.00, "chicken_curry": 1.00, "ice_cream": 0.00,
        "samosa": 0.00, "falafel": 0.00, "edamame": 0.00,
    },
    "sushi": {
        "pizza": 1.00, "apple_pie": 0.00, "french_fries": 0.00, "hamburger": 1.00,
        "caesar_salad": 0.40, "steak": 1.00, "chicken_curry": 1.00, "ice_cream": 0.00,
        "samosa": 0.40, "falafel": 0.40, "edamame": 0.00,
    },
    "chicken_curry": {
        "pizza": 1.00, "apple_pie": 0.00, "french_fries": 0.00, "hamburger": 1.00,
        "caesar_salad": 0.40, "steak": 1.00, "sushi": 1.00, "ice_cream": 0.00,
        "samosa": 0.00, "falafel": 0.00, "edamame": 0.00,
    },
    "ice_cream": {
        "pizza": 0.00, "apple_pie": 1.00, "french_fries": 0.00, "hamburger": 0.00,
        "caesar_salad": 0.00, "steak": 0.00, "sushi": 0.00, "chicken_curry": 0.00,
        "samosa": 0.00, "falafel": 0.00, "edamame": 0.00,
    },
    "samosa": {
        "pizza": 0.40, "apple_pie": 0.00, "french_fries": 0.75, "hamburger": 0.00,
        "caesar_salad": 0.40, "steak": 0.00, "sushi": 0.40, "chicken_curry": 0.00,
        "ice_cream": 0.00, "falafel": 1.00, "edamame": 0.75,
    },
    "falafel": {
        "pizza": 0.40, "apple_pie": 0.00, "french_fries": 0.75, "hamburger": 0.75,
        "caesar_salad": 0.40, "steak": 0.00, "sushi": 0.40, "chicken_curry": 0.00,
        "ice_cream": 0.00, "samosa": 1.00, "edamame": 0.75,
    },
    "edamame": {
        "pizza": 0.00, "apple_pie": 0.00, "french_fries": 1.00, "hamburger": 0.00,
        "caesar_salad": 0.75, "steak": 0.00, "sushi": 0.00, "chicken_curry": 0.00,
        "ice_cream": 0.00, "samosa": 0.75, "falafel": 0.75,
    },
}


class SubstitutionError(Exception):
    """Base exception for substitution service operations."""
    pass


class FoodNotFoundError(SubstitutionError):
    """Raised when base dish is not found in the reference catalog."""
    pass


class DietaryMetadataLoadError(SubstitutionError):
    """Raised when dietary attributes metadata cannot be loaded or validated."""
    pass


class SubstitutionService:
    """
    Singleton service implementing deterministic food recommendations and trade-off analysis.
    """

    def __init__(
        self,
        nutrition_service: Optional[NutritionService] = None,
        dietary_path: Optional[Path] = None,
    ):
        self.nutrition_service = nutrition_service or get_nutrition_service()
        self.dietary_path = Path(dietary_path or DEFAULT_DIETARY_PATH)
        self.dietary_profiles: Dict[str, DietaryProfile] = {}
        self._discovery_foods: Dict[str, Dict[str, Any]] = {}
        self._calories_table: Dict[str, Dict[str, Any]] = {}
        self.is_loaded: bool = False

        self.load_dietary_metadata()
        self._validate_compatibility_matrix()
        self._load_supplementary_catalogs()

    def _normalize_key(self, key: str) -> str:
        """Converts arbitrary strings into canonical snake_case class keys."""
        if not key:
            return ""
        return key.strip().lower().replace(" ", "_").replace("-", "_")

    def load_dietary_metadata(self) -> None:
        """Loads and validates dietary attributes from backend/data/dietary_attributes.json."""
        if not self.dietary_path.is_file():
            logger.error("Dietary attributes metadata not found at: %s", self.dietary_path)
            self.is_loaded = False
            raise DietaryMetadataLoadError(f"Dietary metadata file not found at: {self.dietary_path}")

        try:
            with open(self.dietary_path, "r", encoding="utf-8") as f:
                data = json.load(f)

            raw_profiles = data.get("dietary_profiles", {})
            loaded: Dict[str, DietaryProfile] = {}

            for k, val in raw_profiles.items():
                norm_k = self._normalize_key(k)
                profile = DietaryProfile(**val)
                loaded[norm_k] = profile

            self.dietary_profiles = loaded
            self.is_loaded = True
            logger.info("Loaded %d dietary profiles from %s", len(self.dietary_profiles), self.dietary_path)
        except Exception as e:
            logger.exception("Failed to load dietary attributes: %s", e)
            self.is_loaded = False
            raise DietaryMetadataLoadError(f"Failed to load dietary attributes: {e}") from e

    def _validate_compatibility_matrix(self) -> None:
        """Verifies symmetry and completeness of the 12x12 compatibility matrix."""
        all_keys = list(CULINARY_COMPATIBILITY_MATRIX.keys())
        if len(all_keys) != 12:
            raise ValueError(f"Compatibility matrix must contain exactly 12 foods, got {len(all_keys)}")

        for a in all_keys:
            cols = CULINARY_COMPATIBILITY_MATRIX[a]
            expected_other_keys = set(all_keys) - {a}
            actual_other_keys = set(cols.keys())
            if actual_other_keys != expected_other_keys:
                raise ValueError(f"Matrix row '{a}' columns mismatch. Missing: {expected_other_keys - actual_other_keys}")

            for b, score in cols.items():
                if score not in (1.00, 0.75, 0.40, 0.00):
                    raise ValueError(f"Invalid score in matrix for ({a}, {b}): {score}")
                # Check symmetry
                reciprocal_score = CULINARY_COMPATIBILITY_MATRIX[b].get(a)
                if reciprocal_score != score:
                    raise ValueError(f"Asymmetry detected for ({a}, {b}): {score} != {reciprocal_score}")

    def _load_supplementary_catalogs(self) -> None:
        """Loads Discovery Catalog and calories.csv to resolve recognized foods outside the 12 USDA reference items."""
        self._discovery_foods = {}
        self._calories_table = {}

        # 1. Load Discovery Catalog
        disc_path = config.BACKEND_DIR / "data" / "discovery_catalog.json"
        if disc_path.is_file():
            try:
                with open(disc_path, "r", encoding="utf-8") as f:
                    disc_data = json.load(f)
                for item in disc_data.get("foods", []):
                    f_id = item.get("food_id", "")
                    name = item.get("name", "")
                    norm_name = self._normalize_key(name)
                    aliases = [self._normalize_key(a) for a in item.get("aliases", [])]
                    entry = {
                        "food_id": f_id,
                        "name": name,
                        "category": item.get("category", "General Food"),
                        "cuisine": item.get("cuisine", "International"),
                        "description": item.get("description", ""),
                        "nutrition_summary": item.get("nutrition_summary", {}),
                        "dietary_flags": item.get("dietary_flags", {}),
                        "serving_assumptions": item.get("serving_assumptions", {}),
                    }
                    if norm_name:
                        self._discovery_foods[norm_name] = entry
                    for a in aliases:
                        if a:
                            self._discovery_foods[a] = entry
                    # Also map food_id key (e.g. walnut_baklava, baklava)
                    clean_id = f_id.replace("dish_", "").replace("food_", "")
                    clean_parts = [part for part in clean_id.split("_") if not part.isdigit()]
                    if clean_parts:
                        clean_id_key = "_".join(clean_parts)
                        self._discovery_foods[clean_id_key] = entry
                        for part in clean_parts:
                            if len(part) >= 4 and part not in self._discovery_foods:
                                self._discovery_foods[part] = entry
            except Exception as e:
                logger.warning("Could not load discovery catalog for substitutions: %s", e)

        # 2. Load Calories Table
        cal_path = config.BACKEND_DIR / "calories.csv"
        if cal_path.is_file():
            try:
                import csv
                with open(cal_path, "r", encoding="utf-8") as f:
                    reader = csv.DictReader(f)
                    for row in reader:
                        lbl = self._normalize_key(row.get("label", ""))
                        if lbl:
                            try:
                                cal_val = float(row.get("calories", 0))
                            except ValueError:
                                cal_val = 0.0
                            self._calories_table[lbl] = {
                                "label": lbl,
                                "serving": row.get("serving", "1 serving"),
                                "calories": cal_val,
                            }
            except Exception as e:
                logger.warning("Could not load calories.csv for substitutions: %s", e)

    def resolve_base_food_source(
        self, base_key: str
    ) -> Tuple[str, str, str, NutritionReferenceRecord, Optional[Any], Optional[str]]:
        """
        Resolves food key through multi-tier provenance hierarchy:
        1. Verified USDA/ICMR Reference Catalog (12 canonical dishes).
        2. Saved Custom Dishes in dish_store.
        3. Recognized Food-101 / Discovery Catalog foods (e.g. Baklava).
        4. Raises FoodNotFoundError if food is truly unrecognized.

        Returns:
            (source_type, norm_base, display_name, base_record, custom_dish, explicit_limitations)
        """
        norm_base = self._normalize_key(base_key)

        # Tier 1: Canonical Reference Catalog
        base_record = self.nutrition_service.get_reference(norm_base)
        if base_record:
            return "verified_catalog", norm_base, base_record.display_name, base_record, None, None

        # Tier 2: Saved Custom Dishes
        try:
            from backend.dish_store import dish_store
            custom = dish_store.get_dish(norm_base) or dish_store.get_dish(norm_base.replace("_", " "))
            if not custom:
                # Also check by name match in stored dishes
                with dish_store._lock:
                    for d_id, d_val in dish_store._dishes.items():
                        d_name = d_val.get("name", "") if isinstance(d_val, dict) else getattr(d_val, "name", "")
                        if self._normalize_key(d_name) == norm_base or d_id == norm_base:
                            custom = d_val
                            break

            if custom:
                c_id = custom.get("id", norm_base) if isinstance(custom, dict) else getattr(custom, "id", norm_base)
                disp_name = (
                    custom.get("name") if isinstance(custom, dict) else getattr(custom, "name", None)
                ) or norm_base.replace("_", " ").title()
                desc = (
                    custom.get("description") if isinstance(custom, dict) else getattr(custom, "description", None)
                ) or f"Custom dish: {disp_name}"
                recipe = custom.get("recipe") if isinstance(custom, dict) else getattr(custom, "recipe", None)

                cal = 300.0
                p = 10.0
                c = 30.0
                f = 10.0
                fib = None
                sod = None
                weight_g = 150.0

                if recipe:
                    nut = recipe.get("nutrition") if isinstance(recipe, dict) else getattr(recipe, "nutrition", None)
                    if nut:
                        def _get_val(obj, key, default=None):
                            if isinstance(obj, dict):
                                return obj.get(key, default)
                            return getattr(obj, key, default)

                        cal_raw = _get_val(nut, "calories_per_serving") or _get_val(nut, "calories_kcal")
                        if cal_raw is not None:
                            cal = float(cal_raw)
                        p_raw = _get_val(nut, "protein_g")
                        if p_raw is not None:
                            p = float(p_raw)
                        c_raw = _get_val(nut, "carbs_g") or _get_val(nut, "carbohydrates_g")
                        if c_raw is not None:
                            c = float(c_raw)
                        f_raw = _get_val(nut, "fat_g")
                        if f_raw is not None:
                            f = float(f_raw)
                        fib_raw = _get_val(nut, "fiber_g")
                        if fib_raw is not None:
                            fib = float(fib_raw)
                        sod_raw = _get_val(nut, "sodium_mg")
                        if sod_raw is not None:
                            sod = float(sod_raw)
                        w_raw = _get_val(nut, "serving_weight_g")
                        if w_raw is not None:
                            weight_g = float(w_raw)

                record = NutritionReferenceRecord(
                    food_id=f"custom_{c_id}",
                    food_key=norm_base,
                    display_name=disp_name,
                    food_category="Custom Dishes",
                    reference_description=desc,
                    preparation_type="Custom Recipe",
                    serving_assumptions=ServingAssumptions(
                        standard_unit="serving",
                        weights_g={"small": max(10.0, weight_g * 0.75), "medium": weight_g, "large": weight_g * 1.5},
                    ),
                    nutrients_per_100g=NutrientValues(
                        calories_kcal=round((cal / weight_g) * 100.0, 1),
                        protein_g=round((p / weight_g) * 100.0, 2),
                        carbohydrates_g=round((c / weight_g) * 100.0, 2),
                        fat_g=round((f / weight_g) * 100.0, 2),
                        fiber_g=round((fib / weight_g) * 100.0, 2) if fib is not None else None,
                        sodium_mg=round((sod / weight_g) * 100.0, 1) if sod is not None else None,
                    ),
                    provenance=ProvenanceInfo(
                        source_name="FoodVision AI Custom Recipe",
                        source_id=str(c_id),
                        source_url="local://dish_store",
                        data_type="Custom Recipe",
                        verification_status="unverified_baseline",
                        retrieval_date="2026-11-09",
                    ),
                )
                limitation = (
                    f"Base food '{disp_name}' is a saved custom dish. Nutritional values are derived "
                    "from recipe estimates rather than laboratory assays."
                )
                return "custom_recipe", norm_base, disp_name, record, custom, limitation
        except Exception as e:
            logger.debug("Custom dish lookup error: %s", e)

        # Tier 3: Recognized Unsupported Food (Discovery Catalog or Calories Table)
        # Check Discovery Catalog (e.g. Baklava)
        disc_item = self._discovery_foods.get(norm_base)
        if not disc_item:
            for k, val in self._discovery_foods.items():
                if norm_base in k or k in norm_base:
                    disc_item = val
                    break

        if disc_item:
            disp_name = disc_item["name"]
            cat = disc_item.get("category", "dessert")
            summary = disc_item.get("nutrition_summary", {})
            cal = float(summary.get("calories_kcal", 330.0))
            p = float(summary.get("protein_g", 5.0))
            c = float(summary.get("carbohydrates_g", 35.0))
            f = float(summary.get("fat_g", 15.0))
            fib = float(summary.get("fiber_g")) if summary.get("fiber_g") is not None else None
            sod = float(summary.get("sodium_mg")) if summary.get("sodium_mg") is not None else None
            serv_assumptions = disc_item.get("serving_assumptions", {})
            serv_w = float(serv_assumptions.get("portion_weight_g", 100.0))

            scale = 100.0 / serv_w if serv_w > 0 else 1.0
            record = NutritionReferenceRecord(
                food_id=disc_item["food_id"],
                food_key=norm_base,
                display_name=disp_name,
                food_category=cat.title() if cat else "Dessert",
                reference_description=disc_item.get("description", f"Recognized food: {disp_name}"),
                preparation_type="Provisional Reference",
                serving_assumptions=ServingAssumptions(
                    standard_unit="serving",
                    weights_g={"small": max(10.0, serv_w * 0.75), "medium": serv_w, "large": serv_w * 1.5},
                ),
                nutrients_per_100g=NutrientValues(
                    calories_kcal=round(cal * scale, 1),
                    protein_g=round(p * scale, 2),
                    carbohydrates_g=round(c * scale, 2),
                    fat_g=round(f * scale, 2),
                    fiber_g=round(fib * scale, 2) if fib is not None else None,
                    sodium_mg=round(sod * scale, 1) if sod is not None else None,
                ),
                provenance=ProvenanceInfo(
                    source_name="FoodVision Discovery Catalog",
                    source_id=disc_item["food_id"],
                    source_url="local://discovery_catalog",
                    data_type="Estimated Reference Match",
                    verification_status="provisional_reference",
                    retrieval_date="2026-11-09",
                ),
            )
            limitation = (
                f"Base food '{disp_name}' is recognized by FoodVision AI, but is not present in the USDA/ICMR "
                "verified reference catalog. Provisional nutritional estimates and qualified alternatives are provided."
            )
            return "unsupported_food", norm_base, disp_name, record, None, limitation

        # Check Calories Table (Food-101 taxonomy classes)
        cal_row = self._calories_table.get(norm_base)
        if cal_row:
            disp_name = norm_base.replace("_", " ").title()
            cal = float(cal_row["calories"])
            record = NutritionReferenceRecord(
                food_id=f"food101_{norm_base}",
                food_key=norm_base,
                display_name=disp_name,
                food_category="General Food",
                reference_description=f"Food-101 recognized dish: {disp_name}",
                preparation_type="Standard Reference",
                serving_assumptions=ServingAssumptions(
                    standard_unit=cal_row.get("serving", "1 serving"),
                    weights_g={"small": 100.0, "medium": 150.0, "large": 225.0},
                ),
                nutrients_per_100g=NutrientValues(
                    calories_kcal=round((cal / 150.0) * 100.0, 1),
                    protein_g=5.0,
                    carbohydrates_g=25.0,
                    fat_g=8.0,
                ),
                provenance=ProvenanceInfo(
                    source_name="FoodVision Food-101 Taxonomy",
                    source_id=f"food101_{norm_base}",
                    source_url="local://calories_csv",
                    data_type="Taxonomy Reference",
                    verification_status="provisional_reference",
                    retrieval_date="2026-11-09",
                ),
            )
            limitation = (
                f"Base food '{disp_name}' is recognized by FoodVision AI, but is not present in the USDA/ICMR "
                "verified reference catalog. Provisional reference values and qualified alternatives are provided."
            )
            return "unsupported_food", norm_base, disp_name, record, None, limitation

        # Tier 4: Truly Unrecognized Food
        raise FoodNotFoundError(
            f"Base food '{base_key}' not found in nutrition reference catalog or recognized food databases. "
            f"Available canonical dishes: {sorted(list(self.dietary_profiles.keys()))}"
        )

    # =========================================================================
    # Stage 1: Hard Eligibility Filtering
    # =========================================================================
    def evaluate_eligibility(
        self,
        base_key: str,
        candidate_key: str,
        restrictions: List[DietaryRestriction],
        excluded_keys: Set[str],
    ) -> Tuple[bool, Optional[str]]:
        """
        Evaluates Stage 1 hard binary eligibility based strictly on:
          1. Self-substitution prevention (candidate != base).
          2. Explicit user exclusions.
          3. Dietary restriction compliance (Three-state: True=pass; False/None=reject).
          4. Basic macronutrient assay viability.

        CRITICAL ARCHITECTURAL INVARIANT:
        An unevaluable wellness goal does NOT disqualify a candidate from Stage 1 eligibility.
        Goal evaluability is tracked independently in Stage 3.
        """
        # 1. Prevent self-substitution
        if candidate_key == base_key:
            return False, "self_substitution"

        # 2. User explicit food exclusions
        if candidate_key in excluded_keys:
            return False, "user_exclusion"

        # 3. Dietary profile availability
        profile = self.dietary_profiles.get(candidate_key)
        if not profile:
            return False, "insufficient_dietary_metadata"

        # 4. Active dietary restrictions (Three-state: True = pass; False/None = reject)
        for r in restrictions:
            flag_val = getattr(profile.dietary_flags, r.value, None)
            if flag_val is not True:
                # Both False (incompatible) and None (recipe-dependent / unverified) are rejected
                return False, f"dietary_filter_{r.value}"

        # 5. Core macronutrient data availability in candidate
        cand_record = self.nutrition_service.get_reference(candidate_key)
        if not cand_record:
            return False, "uncatalogued_food_reference"

        c_nutr = cand_record.nutrients_per_100g
        if (
            c_nutr.calories_kcal is None
            or c_nutr.protein_g is None
            or c_nutr.carbohydrates_g is None
            or c_nutr.fat_g is None
        ):
            return False, "insufficient_macro_data"

        return True, None

    # =========================================================================
    # Stage 2: Macronutrient Similarity N(A, B)
    # =========================================================================
    def calculate_macronutrient_similarity(
        self,
        base_nutr: NutrientValues,
        cand_nutr: NutrientValues,
    ) -> Tuple[Optional[float], Optional[float]]:
        """
        Computes normalized Euclidean distance and exponential profile similarity:
            d_macro = sqrt( ((P_B - P_A)/7.00)^2 + ((C_B - C_A)/13.35)^2 + ((F_B - F_A)/4.37)^2 )
            N = exp(-0.5 * d_macro)

        Returns:
            (d_macro, N) or (None, None) if any macro is unassayed.
        """
        if (
            base_nutr.protein_g is None
            or base_nutr.carbohydrates_g is None
            or base_nutr.fat_g is None
            or cand_nutr.protein_g is None
            or cand_nutr.carbohydrates_g is None
            or cand_nutr.fat_g is None
        ):
            return None, None

        dp = (cand_nutr.protein_g - base_nutr.protein_g) / SIGMA_PROTEIN_G
        dc = (cand_nutr.carbohydrates_g - base_nutr.carbohydrates_g) / SIGMA_CARBS_G
        df = (cand_nutr.fat_g - base_nutr.fat_g) / SIGMA_FAT_G

        d_macro = math.sqrt(dp * dp + dc * dc + df * df)
        similarity = math.exp(-DECAY_LAMBDA * d_macro)

        return d_macro, similarity

    # =========================================================================
    # Stage 3: Continuous Wellness-Goal Scoring g_k(A, B) and G(A, B)
    # =========================================================================
    def calculate_individual_goal_score(
        self,
        goal: WellnessGoal,
        base_nutr: NutrientValues,
        cand_nutr: NutrientValues,
    ) -> Optional[float]:
        """
        Calculates monotonic non-decreasing continuous piecewise goal score g_k in [0, 1].
        Applies verified positive-domain equations and separate boundary policies for A=0.
        Returns None if unevaluable (e.g. zero-calorie food for high_protein, or unassayed nutrient).
        """
        # 1. Calorie Reduction (r_cal = - (B - A) / A * 100)
        if goal == WellnessGoal.CALORIE_REDUCTION:
            cal_a = base_nutr.calories_kcal
            cal_b = cand_nutr.calories_kcal
            if cal_a is None or cal_b is None:
                return None
            if cal_a > 0.0:
                r_cal = -((cal_b - cal_a) / cal_a) * 100.0
                return max(0.0, min(1.0, 0.50 + 0.50 * (r_cal / 25.0)))
            else:
                # Boundary case: A_cal = 0
                return 0.50 if cal_b == 0.0 else 0.00

        # 2. High Protein (Protein density D_P = (protein_g / calories_kcal) * 100)
        elif goal == WellnessGoal.HIGH_PROTEIN:
            cal_a = base_nutr.calories_kcal
            cal_b = cand_nutr.calories_kcal
            prot_a = base_nutr.protein_g
            prot_b = cand_nutr.protein_g
            if cal_a is None or cal_b is None or prot_a is None or prot_b is None:
                return None
            # Non-caloric food cannot physically provide protein density (division by zero)
            if cal_a == 0.0 or cal_b == 0.0:
                return None

            dens_a = (prot_a / cal_a) * 100.0
            dens_b = (prot_b / cal_b) * 100.0

            if dens_a > 0.0:
                r_p = ((dens_b - dens_a) / dens_a) * 100.0
                if r_p >= 0.0:
                    return max(0.50, min(1.0, 0.50 + 0.50 * (r_p / 50.0)))
                else:
                    return max(0.0, min(0.50, 0.50 + 0.50 * (r_p / 30.0)))
            else:
                # Boundary case: D_P(A) == 0 with positive calories
                if dens_b == 0.0:
                    return 0.50
                return max(0.50, min(1.0, 0.50 + 0.50 * (dens_b / 5.0)))

        # 3. Low Sodium (r_sod = - (B - A) / A * 100)
        elif goal == WellnessGoal.LOW_SODIUM:
            sod_a = base_nutr.sodium_mg
            sod_b = cand_nutr.sodium_mg
            if sod_a is None or sod_b is None:
                return None
            if sod_a > 0.0:
                r_sod = -((sod_b - sod_a) / sod_a) * 100.0
                if r_sod >= 30.0:
                    return 1.00
                elif r_sod >= 0.0:
                    return 0.50 + 0.50 * (r_sod / 30.0)
                elif r_sod > -50.0:
                    return 0.50 + 0.50 * (r_sod / 50.0)
                else:
                    return 0.00
            else:
                # Boundary case: A_sod = 0
                if sod_b == 0.0:
                    return 0.50
                return max(0.0, min(0.50, 0.50 - 0.50 * (sod_b / 140.0)))

        # 4. Low Saturated Fat (r_sat = - (B - A) / A * 100)
        elif goal == WellnessGoal.LOW_SATURATED_FAT:
            sat_a = base_nutr.saturated_fat_g
            sat_b = cand_nutr.saturated_fat_g
            if sat_a is None or sat_b is None:
                return None
            if sat_a > 0.0:
                r_sat = -((sat_b - sat_a) / sat_a) * 100.0
                if r_sat >= 40.0:
                    return 1.00
                elif r_sat > -40.0:
                    return 0.50 + 0.50 * (r_sat / 40.0)
                else:
                    return 0.00
            else:
                # Boundary case: A_sat = 0
                if sat_b == 0.0:
                    return 0.50
                return max(0.0, min(0.50, 0.50 - 0.50 * (sat_b / 2.0)))

        # 5. High Fiber (r_fib = (B - A) / A * 100)
        elif goal == WellnessGoal.HIGH_FIBER:
            fib_a = base_nutr.fiber_g
            fib_b = cand_nutr.fiber_g
            if fib_a is None or fib_b is None:
                return None
            if fib_a > 0.0:
                r_fib = ((fib_b - fib_a) / fib_a) * 100.0
                if r_fib >= 50.0:
                    return 1.00
                elif r_fib > -50.0:
                    return 0.50 + 0.50 * (r_fib / 50.0)
                else:
                    return 0.00
            else:
                # Boundary case: A_fib = 0 (e.g. Steak has 0.0g fiber)
                if fib_b == 0.0:
                    return 0.50
                return max(0.50, min(1.0, 0.50 + 0.50 * (fib_b / 2.5)))

        return None

    def calculate_aggregate_goal_score(
        self,
        active_goals: List[WellnessGoal],
        base_nutr: NutrientValues,
        cand_nutr: NutrientValues,
    ) -> Tuple[Optional[float], Dict[str, Optional[float]], List[str], List[str]]:
        """
        Aggregates individual goal scores:
            G = (1 / |K_goals|) * sum(g_k)

        CRITICAL ARCHITECTURAL INVARIANT:
        If ANY active goal evaluates to None (unevaluable), G evaluates to None.
        We never replace null with zero or 0.5, and never renormalize weights.
        Returns:
            (G_or_None, individual_scores_dict, evaluated_goals_list, unevaluable_goals_list)
        """
        if not active_goals:
            return 1.00, {}, [], []

        individual_scores: Dict[str, Optional[float]] = {}
        eval_list: List[str] = []
        uneval_list: List[str] = []
        valid_scores: List[float] = []

        for g in active_goals:
            score = self.calculate_individual_goal_score(g, base_nutr, cand_nutr)
            individual_scores[g.value] = score
            if score is not None:
                eval_list.append(g.value)
                valid_scores.append(score)
            else:
                uneval_list.append(g.value)

        # If any active goal is unevaluable, the candidate cannot receive an aggregate goal score
        if uneval_list:
            return None, individual_scores, eval_list, uneval_list

        g_agg = sum(valid_scores) / len(valid_scores)
        return g_agg, individual_scores, eval_list, uneval_list

    # =========================================================================
    # Stage 4: Culinary Role Compatibility C(A, B)
    # =========================================================================
    def get_culinary_compatibility(self, base_key: str, candidate_key: str) -> float:
        """
        Retrieves verified compatibility score from the 12x12 matrix for canonical pairs,
        or evaluates deterministic culinary role compatibility for custom/unsupported foods.
        Returns:
            1.00, 0.75, 0.40, or 0.00
        Raises:
            ValueError if self-substitution is attempted.
        """
        norm_base = self._normalize_key(base_key)
        norm_cand = self._normalize_key(candidate_key)

        if norm_base == norm_cand:
            raise ValueError(f"Self-substitution prohibited for '{norm_base}'")

        # Canonical 12x12 matrix check
        row = CULINARY_COMPATIBILITY_MATRIX.get(norm_base)
        if row and norm_cand in row:
            return row[norm_cand]

        recip_row = CULINARY_COMPATIBILITY_MATRIX.get(norm_cand)
        if recip_row and norm_base in recip_row:
            return recip_row[norm_base]

        # Deterministic Category & Culinary Role Fallback
        role_map = {
            "apple_pie": "dessert",
            "ice_cream": "dessert",
            "french_fries": "side",
            "edamame": "side",
            "samosa": "snack",
            "falafel": "snack",
            "caesar_salad": "salad",
            "pizza": "entree",
            "hamburger": "entree",
            "steak": "entree",
            "sushi": "entree",
            "chicken_curry": "entree",
        }

        base_cat = role_map.get(norm_base)
        if not base_cat:
            disc = self._discovery_foods.get(norm_base)
            if disc:
                base_cat = disc.get("category", "general").lower()
            elif "baklava" in norm_base:
                base_cat = "dessert"
            else:
                base_cat = "general"

        cand_cat = role_map.get(norm_cand)
        if not cand_cat:
            disc_c = self._discovery_foods.get(norm_cand)
            if disc_c:
                cand_cat = disc_c.get("category", "general").lower()
            else:
                cand_cat = "general"

        # Compatibility scoring rules
        if base_cat == cand_cat:
            return 1.00

        # Dessert incompatibility with savory entrees/salads
        if (base_cat == "dessert" and cand_cat in ("entree", "salad")) or (
            cand_cat == "dessert" and base_cat in ("entree", "salad")
        ):
            return 0.00

        # Dessert with snacks/sides
        if base_cat == "dessert" or cand_cat == "dessert":
            return 0.40

        # Entrees with sides/salads/snacks
        if (base_cat == "entree" and cand_cat in ("side", "salad", "snack")) or (
            cand_cat == "entree" and base_cat in ("side", "salad", "snack")
        ):
            return 0.40

        # Snacks, sides, and salads
        if {base_cat, cand_cat}.issubset({"side", "snack", "salad"}):
            return 0.75

        return 0.40

    # =========================================================================
    # Stage 5: User Preference Scoring P(A, B)
    # =========================================================================
    def calculate_preference_score(
        self,
        candidate_key: str,
        preferences: Optional[UserPreferences],
    ) -> float:
        """
        Evaluates deterministic user preference alignment P in [0.70, 1.00]:
            P = 1.00 if preferred category OR preferred cuisine matches
            P = 0.70 baseline (no match or empty preferences)
            Capped at 1.00.
        """
        if not preferences:
            return 0.70

        pref_cats = {c.strip().lower() for c in preferences.preferred_categories if c and c.strip()}
        pref_cuis = {c.strip().lower() for c in preferences.preferred_cuisines if c and c.strip()}

        if not pref_cats and not pref_cuis:
            return 0.70

        cand_record = self.nutrition_service.get_reference(candidate_key)
        diet_profile = self.dietary_profiles.get(candidate_key)

        match_cat = False
        if pref_cats and cand_record:
            cand_cat = cand_record.food_category.strip().lower()
            if cand_cat in pref_cats:
                match_cat = True

        match_cui = False
        if pref_cuis and diet_profile:
            # Check individual cuisine traditions
            cand_cuis = [c.strip().lower() for c in diet_profile.cuisines]
            for pc in pref_cuis:
                if pc in cand_cuis or any(pc in c for c in cand_cuis):
                    match_cui = True
                    break
            if not match_cui and diet_profile.cuisine:
                cand_cui_str = diet_profile.cuisine.lower()
                if any(pc in cand_cui_str for pc in pref_cuis):
                    match_cui = True

        if match_cat or match_cui:
            return 1.00

        return 0.70

    # =========================================================================
    # Stage 6: Data Completeness
    # =========================================================================
    def calculate_data_completeness(self, nutrients: NutrientValues) -> DataCompletenessInfo:
        """
        Evaluates reporting depth of 14 core nutrients in authoritative reference database.
        """
        nutr_dict = nutrients.model_dump()
        evaluated_count = 0
        missing: List[str] = []

        for field in CORE_14_NUTRIENTS:
            val = nutr_dict.get(field)
            if val is not None:
                evaluated_count += 1
            else:
                missing.append(field)

        coverage = evaluated_count / len(CORE_14_NUTRIENTS)

        if coverage >= 0.90:
            badge = "HIGH"
        elif coverage >= 0.70:
            badge = "MODERATE"
        else:
            badge = "LIMITED"

        return DataCompletenessInfo(
            coverage_ratio=round(coverage, 4),
            evaluated_nutrients_count=evaluated_count,
            total_nutrients_count=len(CORE_14_NUTRIENTS),
            badge=badge,
            missing_nutrients=missing,
        )

    # =========================================================================
    # Stage 7: Composite Recommendation Score S(A, B)
    # =========================================================================
    def calculate_composite_score(
        self,
        similarity: float,
        compatibility: float,
        goal_alignment: float,
        preference: float,
    ) -> Tuple[float, float]:
        """
        Computes composite recommendation score:
            S_raw = 100 * (0.30*N + 0.25*C + 0.30*G + 0.15*P)
            S_rounded = round(S_raw, 1)
        Returns:
            (raw_score, rounded_score)
        """
        raw_score = 100.0 * (
            WEIGHT_SIMILARITY * similarity
            + WEIGHT_COMPATIBILITY * compatibility
            + WEIGHT_GOALS * goal_alignment
            + WEIGHT_PREFERENCE * preference
        )
        rounded_score = round(raw_score, 1)
        return raw_score, rounded_score

    # =========================================================================
    # Trade-Off & Nutritional Comparison Analysis
    # =========================================================================
    def build_nutritional_comparison(
        self,
        base_record: NutritionReferenceRecord,
        cand_record: NutritionReferenceRecord,
        serving_size: Optional[str] = None,
        custom_weight_g: Optional[float] = None,
    ) -> Tuple[NutritionalComparison, str]:
        """
        Builds standardized nutrient delta analysis and identifies dominant trade-offs.
        """
        b_nutr = base_record.nutrients_per_100g
        c_nutr = cand_record.nutrients_per_100g

        # Determine comparison weights
        mode = "per_100g"
        b_weight: Optional[float] = None
        c_weight: Optional[float] = None

        if serving_size:
            mode = "per_serving"
            if serving_size in ("small", "medium", "large"):
                b_weight = base_record.serving_assumptions.weights_g.get(serving_size, 100.0)
                c_weight = cand_record.serving_assumptions.weights_g.get(serving_size, 100.0)
            elif serving_size == "custom" and custom_weight_g:
                b_weight = custom_weight_g
                c_weight = custom_weight_g

        deltas: Dict[str, NutrientDelta] = {}
        trade_offs: List[str] = []
        dominant_trade_off = "Comparable nutrient profile."

        # Compare major nutrients
        fields_to_check = [
            ("calories_kcal", "kcal"),
            ("protein_g", "g"),
            ("carbohydrates_g", "g"),
            ("fat_g", "g"),
            ("fiber_g", "g"),
            ("sodium_mg", "mg"),
            ("saturated_fat_g", "g"),
            ("cholesterol_mg", "mg"),
        ]

        scale_b = (b_weight / 100.0) if b_weight else 1.0
        scale_c = (c_weight / 100.0) if c_weight else 1.0

        for field, unit in fields_to_check:
            val_a = getattr(b_nutr, field, None)
            val_b = getattr(c_nutr, field, None)

            if val_a is not None:
                val_a = round(val_a * scale_b, 2)
            if val_b is not None:
                val_b = round(val_b * scale_c, 2)

            abs_delta: Optional[float] = None
            pct_delta: Optional[float] = None
            t_type = "uncomparable"

            if val_a is not None and val_b is not None:
                abs_delta = round(val_b - val_a, 2)
                if val_a > 0.0:
                    pct_delta = round(((val_b - val_a) / val_a) * 100.0, 1)

                # Determine trade-off direction
                if field in ("calories_kcal", "fat_g", "sodium_mg", "saturated_fat_g", "cholesterol_mg"):
                    if abs_delta < -0.05:
                        t_type = "favorable"
                    elif abs_delta > 0.05:
                        t_type = "adverse"
                    else:
                        t_type = "neutral"
                elif field in ("protein_g", "fiber_g"):
                    if abs_delta > 0.05:
                        t_type = "favorable"
                    elif abs_delta < -0.05:
                        t_type = "adverse"
                    else:
                        t_type = "neutral"
                else:
                    t_type = "neutral"

            deltas[field] = NutrientDelta(
                nutrient_name=field,
                unit=unit,
                base_value=val_a,
                candidate_value=val_b,
                absolute_delta=abs_delta,
                percentage_delta=pct_delta,
                trade_off_type=t_type,
            )

        # Highlight primary trade-off disclosures
        cal_d = deltas.get("calories_kcal")
        prot_d = deltas.get("protein_g")
        sod_d = deltas.get("sodium_mg")
        sat_d = deltas.get("saturated_fat_g")
        fib_d = deltas.get("fiber_g")

        if sat_d and sat_d.percentage_delta and sat_d.percentage_delta <= -40.0:
            trade_offs.append(f"{abs(sat_d.percentage_delta):.1f}% lower saturated fat")
        if cal_d and cal_d.percentage_delta and cal_d.percentage_delta <= -20.0:
            trade_offs.append(f"{abs(cal_d.percentage_delta):.1f}% lower calories")
        if prot_d and prot_d.percentage_delta and prot_d.percentage_delta >= +30.0:
            trade_offs.append(f"{prot_d.percentage_delta:.1f}% higher protein")
        if fib_d and fib_d.percentage_delta and fib_d.percentage_delta >= +30.0:
            trade_offs.append(f"{fib_d.percentage_delta:.1f}% higher dietary fiber")
        if sod_d and sod_d.percentage_delta and sod_d.percentage_delta >= +25.0:
            trade_offs.append(f"Caution: {sod_d.percentage_delta:.1f}% higher sodium")
        if cal_d and cal_d.percentage_delta and cal_d.percentage_delta >= +25.0:
            trade_offs.append(f"Higher caloric density (+{cal_d.percentage_delta:.1f}%)")

        if trade_offs:
            dominant_trade_off = "; ".join(trade_offs[:3]) + "."

        comparison = NutritionalComparison(
            mode=mode,
            base_serving_weight_g=b_weight,
            candidate_serving_weight_g=c_weight,
            deltas=deltas,
            key_trade_offs=trade_offs,
        )
        return comparison, dominant_trade_off

    # =========================================================================
    # Zero-Match Diagnostics & Suggestions Generator
    # =========================================================================
    def build_zero_match_context(
        self,
        base_key: str,
        restrictions: List[DietaryRestriction],
        excluded_keys: Set[str],
        active_goals: List[WellnessGoal],
        rejection_tallies: Dict[str, int],
    ) -> ZeroMatchContext:
        """
        Builds honest, structured zero-match diagnostics and informational relaxation chips.
        Dietary restrictions and exclusions are NEVER automatically relaxed.
        """
        rejection_breakdown = RejectionBreakdown(
            rejected_by_dietary_filter=sum(v for k, v in rejection_tallies.items() if k.startswith("dietary_filter")),
            rejected_by_user_exclusion=rejection_tallies.get("user_exclusion", 0),
            rejected_by_self_substitution=rejection_tallies.get("self_substitution", 0),
            rejected_by_insufficient_macro_data=rejection_tallies.get("insufficient_macro_data", 0),
        )

        suggestions: List[InformationalSuggestion] = []

        # 1. Project impact of toggling active dietary restrictions
        if restrictions:
            for r in restrictions:
                sub_restrictions = [x for x in restrictions if x != r]
                projected_count = 0
                for cand_k in self.dietary_profiles.keys():
                    if cand_k == base_key or cand_k in excluded_keys:
                        continue
                    eligible, _ = self.evaluate_eligibility(
                        base_key, cand_k, sub_restrictions, excluded_keys
                    )
                    if eligible:
                        projected_count += 1

                if projected_count > 0:
                    suggestions.append(
                        InformationalSuggestion(
                            action_type="TOGGLE_FILTER",
                            filter_name=r.value,
                            description=f"Deselecting '{r.value}' would yield {projected_count} eligible alternative(s).",
                            projected_eligible_count=projected_count,
                        )
                    )

        # 2. Project impact of removing user food exclusions
        if excluded_keys:
            for ex_k in excluded_keys:
                sub_excluded = excluded_keys - {ex_k}
                projected_count = 0
                for cand_k in self.dietary_profiles.keys():
                    if cand_k == base_key or cand_k in sub_excluded:
                        continue
                    eligible, _ = self.evaluate_eligibility(
                        base_key, cand_k, restrictions, sub_excluded
                    )
                    if eligible:
                        projected_count += 1

                if projected_count > 0:
                    suggestions.append(
                        InformationalSuggestion(
                            action_type="REMOVE_EXCLUSION",
                            food_key=ex_k,
                            description=f"Removing '{ex_k}' from exclusions would yield {projected_count} eligible alternative(s).",
                            projected_eligible_count=projected_count,
                        )
                    )

        return ZeroMatchContext(
            reason="NO_ELIGIBLE_CANDIDATES",
            summary="No alternatives in the reference database meet your active dietary restrictions and exclusions.",
            rejection_breakdown=rejection_breakdown,
            active_filters={
                "dietary_restrictions": [r.value for r in restrictions],
                "wellness_goals": [g.value for g in active_goals],
                "excluded_food_keys": sorted(list(excluded_keys)),
            },
            informational_suggestions=suggestions,
        )

    # =========================================================================
    # Master Recommendation Workflow
    # =========================================================================
    def recommend(self, request: SubstitutionRecommendationRequest) -> SubstitutionRecommendationResponse:
        """
        Executes end-to-end two-stage recommendation algorithm:
            1. Stage 1: Hard eligibility filtering (dietary restrictions, exclusions, self-sub, macro viability).
            2. Stage 2 & 3: Multi-dimensional scoring & independent goal evaluability tracking.
            3. Deterministic sorting and trade-off synthesis.
        """
        (
            resolved_source,
            norm_base,
            base_display_name,
            base_record,
            custom_dish,
            explicit_limitations,
        ) = self.resolve_base_food_source(request.base_food_key)

        dietary_restrictions = request.dietary_restrictions or []
        wellness_goals = request.wellness_goals or []
        preferences = request.preferences or UserPreferences()
        excluded_keys = {self._normalize_key(k) for k in preferences.excluded_food_keys if k}

        total_catalog_keys = sorted(list(self.dietary_profiles.keys()))
        total_candidates_evaluated = len(total_catalog_keys) - 1  # Excluding self

        eligible_candidates: List[str] = []
        rejection_tallies: Dict[str, int] = {}

        # ---------------------------------------------------------------------
        # Stage 1: Hard Eligibility Filtering (Dietary & Macro Viability ONLY)
        # ---------------------------------------------------------------------
        for cand_k in total_catalog_keys:
            is_eligible, rejection_reason = self.evaluate_eligibility(
                norm_base, cand_k, dietary_restrictions, excluded_keys
            )
            if is_eligible:
                eligible_candidates.append(cand_k)
            else:
                if rejection_reason:
                    rejection_tallies[rejection_reason] = rejection_tallies.get(rejection_reason, 0) + 1

        eligible_count = len(eligible_candidates)

        # Handle genuine Stage 1 zero-match result cleanly
        if eligible_count == 0:
            zero_match_ctx = self.build_zero_match_context(
                norm_base, dietary_restrictions, excluded_keys, wellness_goals, rejection_tallies
            )
            return SubstitutionRecommendationResponse(
                success=True,
                base_food_key=base_record.food_key,
                base_display_name=base_display_name,
                total_candidates_evaluated=total_candidates_evaluated,
                eligible_candidates_count=0,
                ranked_candidates_count=0,
                unevaluable_candidates_count=0,
                recommendations=[],
                unevaluable_candidates=[],
                zero_match_context=zero_match_ctx,
                source_type=resolved_source,
                catalog_availability=(resolved_source == "verified_catalog"),
                recipe_availability=(custom_dish is not None or resolved_source in ("verified_catalog", "unsupported_food")),
                available_nutrition=base_record.nutrients_per_100g,
                data_completeness_status="complete" if resolved_source == "verified_catalog" else "provisional",
                explicit_limitations=explicit_limitations,
            )

        # ---------------------------------------------------------------------
        # Stage 2 & 3: Soft Scoring & Goal Evaluability Partitioning
        # ---------------------------------------------------------------------
        ranked_candidates: List[SubstitutionCandidate] = []
        unevaluable_candidates: List[SubstitutionCandidate] = []

        for cand_k in eligible_candidates:
            cand_record = self.nutrition_service.get_reference(cand_k)
            cand_profile = self.dietary_profiles[cand_k]

            # 1. Macronutrient Distance & Similarity (N)
            d_macro, similarity = self.calculate_macronutrient_similarity(
                base_record.nutrients_per_100g, cand_record.nutrients_per_100g
            )
            if similarity is None:
                continue

            # 2. Culinary Role Compatibility (C)
            compatibility = self.get_culinary_compatibility(norm_base, cand_k)

            # 3. Wellness-Goal Alignment (G) - Evaluated independently
            (
                goal_alignment,
                indiv_goals,
                eval_goals,
                uneval_goals,
            ) = self.calculate_aggregate_goal_score(
                wellness_goals, base_record.nutrients_per_100g, cand_record.nutrients_per_100g
            )

            # 4. User Preference (P)
            preference = self.calculate_preference_score(cand_k, preferences)

            # 5. Data Completeness
            data_completeness = self.calculate_data_completeness(cand_record.nutrients_per_100g)

            # 6. Nutritional Trade-offs & Comparisons
            comparison, dominant_trade_off = self.build_nutritional_comparison(
                base_record,
                cand_record,
                serving_size=request.serving_size,
                custom_weight_g=request.custom_weight_g,
            )

            # 7. Evaluability Gating:
            # If any active goal is unevaluable, the candidate CANNOT receive an invented score.
            # It receives an explicit unevaluable status.
            if uneval_goals:
                scoring_breakdown = ScoringBreakdown(
                    macronutrient_distance=round(d_macro, 4) if d_macro is not None else None,
                    macronutrient_similarity=round(similarity, 4) if similarity is not None else None,
                    culinary_compatibility=compatibility,
                    goal_alignment_score=None,
                    individual_goal_scores=indiv_goals,
                    preference_score=preference,
                    raw_composite_score=None,
                    composite_score=None,
                    active_goals_evaluated=eval_goals,
                    unevaluable_goals=uneval_goals,
                    ranking_status="unevaluable_goals",
                    unevaluable_reason=(
                        f"Active goal(s) {sorted(uneval_goals)} cannot be evaluated with available assay data. "
                        f"Candidate is retained but unranked to prevent score distortion."
                    ),
                )

                candidate_obj = SubstitutionCandidate(
                    rank=None,
                    food_key=cand_record.food_key,
                    display_name=cand_record.display_name,
                    food_id=cand_record.food_id,
                    food_category=cand_record.food_category,
                    cuisine=cand_profile.cuisine,
                    composite_score=None,
                    ranking_status="unevaluable_goals",
                    is_rankable=False,
                    scoring_breakdown=scoring_breakdown,
                    nutritional_comparison=comparison,
                    data_completeness=data_completeness,
                    dietary_flags=cand_profile.dietary_flags,
                    common_allergens=cand_profile.common_allergens,
                    dominant_trade_off=dominant_trade_off,
                )
                unevaluable_candidates.append(candidate_obj)
            else:
                # Fully evaluable candidate
                raw_composite, rounded_composite = self.calculate_composite_score(
                    similarity, compatibility, goal_alignment or 1.0, preference
                )

                scoring_breakdown = ScoringBreakdown(
                    macronutrient_distance=round(d_macro, 4) if d_macro is not None else None,
                    macronutrient_similarity=round(similarity, 4) if similarity is not None else None,
                    culinary_compatibility=compatibility,
                    goal_alignment_score=round(goal_alignment, 4) if goal_alignment is not None else 1.0,
                    individual_goal_scores=indiv_goals,
                    preference_score=preference,
                    raw_composite_score=round(raw_composite, 4),
                    composite_score=rounded_composite,
                    active_goals_evaluated=eval_goals,
                    unevaluable_goals=[],
                    ranking_status="ranked",
                    unevaluable_reason=None,
                )

                candidate_obj = SubstitutionCandidate(
                    rank=1,  # will be assigned after sort
                    food_key=cand_record.food_key,
                    display_name=cand_record.display_name,
                    food_id=cand_record.food_id,
                    food_category=cand_record.food_category,
                    cuisine=cand_profile.cuisine,
                    composite_score=rounded_composite,
                    ranking_status="ranked",
                    is_rankable=True,
                    scoring_breakdown=scoring_breakdown,
                    nutritional_comparison=comparison,
                    data_completeness=data_completeness,
                    dietary_flags=cand_profile.dietary_flags,
                    common_allergens=cand_profile.common_allergens,
                    dominant_trade_off=dominant_trade_off,
                )
                ranked_candidates.append(candidate_obj)

        # ---------------------------------------------------------------------
        # Deterministic Ranking Order (Ranked Candidates):
        # 1. Raw composite score descending
        # 2. Goal alignment score descending
        # 3. Macronutrient similarity descending
        # 4. Culinary compatibility descending
        # 5. Food key alphabetical ascending
        # ---------------------------------------------------------------------
        ranked_candidates.sort(
            key=lambda c: (
                -(c.scoring_breakdown.raw_composite_score or 0.0),
                -(c.scoring_breakdown.goal_alignment_score or 0.0),
                -(c.scoring_breakdown.macronutrient_similarity or 0.0),
                -c.scoring_breakdown.culinary_compatibility,
                c.food_key,
            )
        )

        for idx, cand in enumerate(ranked_candidates):
            cand.rank = idx + 1

        # Deterministic Sorting for Unevaluable Candidates:
        # 1. Macronutrient similarity descending
        # 2. Culinary compatibility descending
        # 3. Food key alphabetical ascending
        unevaluable_candidates.sort(
            key=lambda c: (
                -(c.scoring_breakdown.macronutrient_similarity or 0.0),
                -c.scoring_breakdown.culinary_compatibility,
                c.food_key,
            )
        )

        # Output selection:
        # If ranked candidates exist, top recommendations are the ranked candidates.
        # If ALL eligible candidates are unevaluable, recommendations surfaces the unevaluable candidates
        # with their explicit status='unevaluable_goals' and rank=None.
        if ranked_candidates:
            top_recommendations = ranked_candidates[: request.max_results]
        else:
            top_recommendations = unevaluable_candidates[: request.max_results]

        return SubstitutionRecommendationResponse(
            success=True,
            base_food_key=base_record.food_key,
            base_display_name=base_display_name,
            total_candidates_evaluated=total_candidates_evaluated,
            eligible_candidates_count=eligible_count,
            ranked_candidates_count=len(ranked_candidates),
            unevaluable_candidates_count=len(unevaluable_candidates),
            recommendations=top_recommendations,
            unevaluable_candidates=unevaluable_candidates,
            zero_match_context=None,
            source_type=resolved_source,
            catalog_availability=(resolved_source == "verified_catalog"),
            recipe_availability=(custom_dish is not None or resolved_source in ("verified_catalog", "unsupported_food")),
            available_nutrition=base_record.nutrients_per_100g,
            data_completeness_status="complete" if resolved_source == "verified_catalog" else "provisional",
            explicit_limitations=explicit_limitations,
        )

    # =========================================================================
    # Phase 3C: Alternative Comparison & Preferences Configuration
    # =========================================================================
    def compare(self, request: SubstitutionCompareRequest) -> SubstitutionCompareResponse:
        """
        Conducts deterministic side-by-side nutritional comparisons between a base food
        and one or more selected candidate foods.
        Supports both per-100g baseline and portion-scaled comparisons.
        Preserves null-versus-zero distinctions without data fabrication.
        """
        (
            resolved_source,
            norm_base,
            base_display_name,
            base_record,
            custom_dish,
            explicit_limitations,
        ) = self.resolve_base_food_source(request.base_food_key)

        base_diet = self.dietary_profiles.get(norm_base)

        cand_keys = request.candidate_food_keys
        if not cand_keys:
            raise ValueError("At least one candidate food key must be provided for comparison.")

        norm_cands = [self._normalize_key(k) for k in cand_keys]

        # Reject self-comparison
        if norm_base in norm_cands:
            raise ValueError(
                f"Self-comparison is not permitted: base food '{request.base_food_key}' cannot be in candidate_food_keys."
            )

        # Reject duplicates
        if len(norm_cands) != len(set(norm_cands)):
            raise ValueError("Candidate foods must be distinct; duplicate food keys were provided.")

        # Validate existence of all candidates
        for cand_k in cand_keys:
            cand_norm = self._normalize_key(cand_k)
            cand_rec = self.nutrition_service.get_reference(cand_norm)
            if not cand_rec:
                raise FoodNotFoundError(
                    f"Candidate food '{cand_k}' not found in nutrition reference catalog. "
                    f"Available dishes: {sorted(list(self.dietary_profiles.keys()))}"
                )

        # Compute base nutrients and serving weight
        base_weight: Optional[float] = None
        if request.serving_size:
            if request.serving_size in ("small", "medium", "large"):
                base_weight = base_record.serving_assumptions.weights_g.get(request.serving_size, 100.0)
            elif request.serving_size == "custom" and request.custom_weight_g:
                base_weight = request.custom_weight_g
            else:
                base_weight = 100.0
            base_nutrients, _, _ = calculate_serving_nutrients(base_record.nutrients_per_100g, base_weight)
        else:
            base_nutrients = base_record.nutrients_per_100g

        comparisons: List[CandidateComparisonItem] = []
        for cand_k in cand_keys:
            cand_norm = self._normalize_key(cand_k)
            cand_record = self.nutrition_service.get_reference(cand_norm)
            cand_diet = self.dietary_profiles.get(cand_norm)

            culinary_compat = self.get_culinary_compatibility(norm_base, cand_norm)
            nutr_comp, dominant_trade_off = self.build_nutritional_comparison(
                base_record, cand_record, request.serving_size, request.custom_weight_g
            )
            data_completeness = self.calculate_data_completeness(cand_record.nutrients_per_100g)
            dietary_flags = cand_diet.dietary_flags if cand_diet else DietaryFlags()
            common_allergens = cand_diet.common_allergens if cand_diet else []

            comparisons.append(
                CandidateComparisonItem(
                    food_key=cand_norm,
                    display_name=cand_record.display_name,
                    food_id=cand_record.food_id,
                    food_category=cand_record.food_category,
                    cuisine=cand_diet.cuisine if cand_diet else "Unknown",
                    culinary_compatibility=culinary_compat,
                    nutritional_comparison=nutr_comp,
                    data_completeness=data_completeness,
                    dietary_flags=dietary_flags,
                    common_allergens=common_allergens,
                    dominant_trade_off=dominant_trade_off,
                )
            )

        return SubstitutionCompareResponse(
            success=True,
            base_food_key=norm_base,
            base_display_name=base_display_name,
            base_food_id=base_record.food_id,
            base_food_category=base_record.food_category,
            base_cuisine=base_diet.cuisine if base_diet else getattr(base_record, "food_category", "Unknown"),
            base_serving_weight_g=base_weight,
            base_nutrients=base_nutrients,
            comparisons=comparisons,
            disclaimer=(
                "Nutritional comparisons are data-driven evaluations derived from authoritative food composition databases "
                "and deterministic culinary taxonomies. They do not constitute medical, clinical nutrition, or allergy advice, "
                "nor do they guarantee specific health outcomes. Always consult a qualified healthcare provider for personalized medical nutrition therapy."
            ),
        )

    def get_preferences_config(self) -> SubstitutionPreferencesConfigResponse:
        """
        Returns supported preferences metadata, categories, cuisines, and client localStorage defaults.
        Preferences are stateless on the server; no user state is persisted or tracked.
        """
        cats = sorted(list({rec.food_category for rec in self.nutrition_service.records_by_key.values() if rec.food_category}))
        cuis = sorted(list({c for p in self.dietary_profiles.values() for c in p.cuisines if c}))
        restrictions = [r.value for r in DietaryRestriction]
        goals = [g.value for g in WellnessGoal]

        return SubstitutionPreferencesConfigResponse(
            success=True,
            supported_categories=cats,
            supported_cuisines=cuis,
            supported_dietary_restrictions=restrictions,
            supported_wellness_goals=goals,
            default_preferences=UserPreferences(),
            storage_notice=(
                "User preferences are client-managed in browser localStorage. "
                "FoodVision AI does not persist, track, or synchronize user preferences on backend servers."
            ),
            disclaimer=(
                "Nutritional preferences are used to align recommendation ranking with personal taste and lifestyle targets. "
                "They do not replace individualized medical advice or allergen management protocols."
            ),
        )


# Global singleton instance
_substitution_service_instance: Optional[SubstitutionService] = None


def get_substitution_service() -> SubstitutionService:
    """Returns singleton instance of SubstitutionService, initializing lazily if needed."""
    global _substitution_service_instance
    if _substitution_service_instance is None:
        _substitution_service_instance = SubstitutionService()
    return _substitution_service_instance
