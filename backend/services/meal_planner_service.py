"""
backend/services/meal_planner_service.py
========================================
Deterministic, explainable, rule-based Smart Meal Planning Engine for FoodVision AI Phase 5C.
Generates personalized single-meal, 1-day, 3-day, and 7-day meal plans using:
  - 160-dish reference catalog from DiscoveryCatalogService
  - Two-stage recommendation pipeline:
      Stage 1: Hard binary eligibility filters (dietary flags, ingredient exclusions, meal types, dessert policy)
      Stage 2: Deterministic multi-objective scoring (caloric fitness, cuisine affinity, repetition penalties, provenance)
  - Slot locking and single-slot replacement
  - Variety tracking and repetition minimization
  - In-memory SQLite persistence for saved meal plans
  - 100% deterministic: zero random seeds, zero LLMs, zero cloud services.
"""

from datetime import datetime, timezone
import json
import logging
import math
import re
from typing import Any, Dict, List, Optional, Set, Tuple
import uuid

from backend.database.repository import NutritionRepository, get_nutrition_repository
from backend.schemas.nutrition_intelligence import (
    DailyNutrientValues,
    DietaryPreferences,
    GenerateMealPlanRequest,
    MealPlanDaySummary,
    MealPlanDishItem,
    MealPlanDiversityStats,
    MealPlanResponse,
    MealPlanSlot,
    NutritionTargets,
    ReplaceSlotItemRequest,
    ReplaceSlotItemResponse,
    SavedPlanMetadata,
    SavedPlansListResponse,
    TargetProgress,
    UserNutritionProfile,
)
from backend.services.discovery_catalog_service import (
    DiscoveryCatalogService,
    DishNotFoundError,
    discovery_catalog_service,
)
from backend.services.nutrition_calculator_service import (
    NutritionCalculatorService,
    nutrition_calculator_service,
)
from backend.services.user_nutrition_service import (
    DEFAULT_PROFILE_ID,
    UserNutritionService,
    get_user_nutrition_service,
)

logger = logging.getLogger("foodvision.services.meal_planner")

NUTRITION_ADVISORY_DISCLAIMER = (
    "Nutritional values are calculated estimates based on standard recipe assumptions and "
    "reference database values. Individual preparation, brand variations, and serving sizes may affect "
    "actual nutrient content. This meal plan is an informational wellness tool and does not constitute "
    "clinical medical nutrition therapy or medical advice."
)

# Caloric allocation ratios
RATIOS_4_MEALS = {
    "breakfast": 0.25,
    "lunch": 0.35,
    "dinner": 0.30,
    "snack": 0.10,
}

# 3-meal plan redistributes snack 10% proportionally across breakfast, lunch, dinner (25:35:30)
RATIOS_3_MEALS = {
    "breakfast": 0.25 + 0.10 * (25.0 / 90.0),  # ~0.2778
    "lunch": 0.35 + 0.10 * (35.0 / 90.0),      # ~0.3889
    "dinner": 0.30 + 0.10 * (30.0 / 90.0),     # ~0.3333
}


class MealPlannerError(Exception):
    """Base exception for meal planner engine errors."""
    pass


class CandidateExhaustionError(MealPlannerError):
    """Raised when hard binary constraints eliminate all eligible dishes for a slot."""
    def __init__(self, slot_id: str, meal_category: str, diagnostics: str, active_constraints: List[str]):
        super().__init__(diagnostics)
        self.slot_id = slot_id
        self.meal_category = meal_category
        self.diagnostics = diagnostics
        self.active_constraints = active_constraints


class MealPlannerService:
    """
    Deterministic Meal Planning Engine.
    Coordinates candidate filtering, multi-objective scoring, slot allocation,
    locking, replacement, and saved plan persistence.
    """

    def __init__(
        self,
        catalog_service: Optional[DiscoveryCatalogService] = None,
        calculator_service: Optional[NutritionCalculatorService] = None,
        user_service: Optional[UserNutritionService] = None,
        repository: Optional[NutritionRepository] = None,
    ):
        self._catalog = catalog_service or discovery_catalog_service
        self._calc = calculator_service or nutrition_calculator_service
        self._user_service = user_service or get_user_nutrition_service()
        self._repo = repository or get_nutrition_repository()

    # -----------------------------------------------------------------------
    # Stage 1: Hard Binary Eligibility Filters
    # -----------------------------------------------------------------------

    def is_dish_category_compatible(self, dish: Dict[str, Any], meal_category: str) -> bool:
        """
        Validates whether a catalog dish is culinary-compatible with the requested meal slot.
        
        Strict Dessert Policy:
        - Pure desserts (category == 'dessert' and meal_type == 'dessert') are strictly excluded
          from breakfast, lunch, and dinner, and are not allowed in snack slots.
        - Only desserts that are classified as meal_type == 'snack' qualify for snack slots.
        """
        cat = (dish.get("category") or "").lower()
        m_type = (dish.get("meal_type") or "").lower()

        if meal_category == "breakfast":
            if cat == "dessert" or m_type == "dessert":
                return False
            return m_type == "breakfast" or cat == "breakfast"

        if meal_category == "lunch":
            if cat == "dessert" or m_type == "dessert":
                return False
            return m_type in ["lunch", "dinner"] or cat in ["main_course", "street_food", "soup", "salad"]

        if meal_category == "dinner":
            if cat == "dessert" or m_type == "dessert":
                return False
            return m_type in ["dinner", "lunch"] or cat in ["main_course", "soup", "salad"]

        if meal_category == "snack":
            if cat == "dessert":
                # Only desserts that qualify as snack
                return m_type == "snack"
            return m_type == "snack" or cat in ["snack", "appetizer", "street_food", "baked_goods"]

        return False

    def check_dietary_flags(self, dish: Dict[str, Any], dietary: DietaryPreferences) -> Tuple[bool, Optional[str]]:
        """
        Enforces binary dietary restrictions across the 5 authentic catalog flags.
        Returns (is_passed, rejection_reason).
        """
        flags = dish.get("dietary_flags") or {}

        if dietary.is_vegetarian and not flags.get("is_vegetarian", False):
            return False, "Not vegetarian"
        if dietary.is_vegan and not flags.get("is_vegan", False):
            return False, "Not vegan"
        if dietary.is_gluten_free and not flags.get("is_gluten_free", False):
            return False, "Contains gluten"
        if dietary.is_dairy_free and not flags.get("is_dairy_free", False):
            return False, "Contains dairy"
        if dietary.is_nut_free and not flags.get("is_nut_free", False):
            return False, "Contains nuts"

        return True, None

    def check_ingredient_exclusions(
        self,
        dish: Dict[str, Any],
        excluded_ingredients: List[str],
    ) -> Tuple[bool, Optional[str]]:
        """
        Checks whether any dish ingredients match the user's exclusion phrases (case-insensitive).
        Returns (is_passed, matching_excluded_ingredient).
        """
        if not excluded_ingredients:
            return True, None

        dish_ingredients = [str(ing).lower() for ing in dish.get("ingredients", [])]
        for excl in excluded_ingredients:
            clean_excl = excl.strip().lower()
            if not clean_excl:
                continue
            for ing in dish_ingredients:
                if clean_excl in ing:
                    return False, f"Contains excluded ingredient: '{excl}'"

        return True, None

    def filter_eligible_candidates(
        self,
        meal_category: str,
        dietary: DietaryPreferences,
        exclude_food_ids: Optional[Set[str]] = None,
    ) -> Tuple[List[Dict[str, Any]], Dict[str, int]]:
        """
        Filters the full 160-dish catalog through Stage 1 hard filters.
        Returns (eligible_dishes, rejection_breakdown).
        """
        exclude_ids = exclude_food_ids or set()
        eligible: List[Dict[str, Any]] = []
        breakdown: Dict[str, int] = {
            "total_catalog": len(self._catalog._foods),
            "rejected_category_incompatible": 0,
            "rejected_dietary_flag": 0,
            "rejected_ingredient_exclusion": 0,
            "rejected_excluded_id": 0,
        }

        for dish in self._catalog._foods:
            fid = dish.get("food_id")
            if fid in exclude_ids:
                breakdown["rejected_excluded_id"] += 1
                continue

            if not self.is_dish_category_compatible(dish, meal_category):
                breakdown["rejected_category_incompatible"] += 1
                continue

            flag_ok, _ = self.check_dietary_flags(dish, dietary)
            if not flag_ok:
                breakdown["rejected_dietary_flag"] += 1
                continue

            ing_ok, _ = self.check_ingredient_exclusions(dish, dietary.excluded_ingredients)
            if not ing_ok:
                breakdown["rejected_ingredient_exclusion"] += 1
                continue

            eligible.append(dish)

        return eligible, breakdown

    # -----------------------------------------------------------------------
    # Stage 2: Deterministic Multi-Objective Scoring
    # -----------------------------------------------------------------------

    def compute_dish_score(
        self,
        dish: Dict[str, Any],
        target_calories: Optional[float],
        preferred_cuisines: List[str],
        recent_assignments: Dict[str, int],  # food_id -> most recent day assigned
        current_day: int,
        same_day_dishes: Set[str],
    ) -> Tuple[float, float, float, float, float, List[str]]:
        """
        Computes deterministic recommendation score in [0.0, 70.0] and component breakdowns.
        
        Components:
        1. Caloric Fitness (0.0 to 50.0 pts):
           delta = abs(dish_calories - target_calories) / target_calories
           cal_score = max(0.0, 50.0 - 50.0 * delta)
        2. Cuisine Preference (+15.0 pts if in preferred_cuisines)
        3. Reference Provenance (+5.0 pts if verified_reference_match)
        4. Variety Penalties:
           - Same day repeat: -40.0 pts
           - Preceding day (day - 1) repeat: -20.0 pts
           - 2 days prior (day - 2) repeat: -10.0 pts
        
        Returns:
            (total_score, cal_score, cuisine_bonus, prov_bonus, variety_penalty, reasons)
        """
        reasons: List[str] = []
        fid = dish.get("food_id", "")
        nut = dish.get("nutrition_summary") or {}
        dish_cal = float(nut.get("calories_kcal", 0.0))

        # 1. Caloric Fitness (0.0 to 50.0 pts)
        is_valid_target = (
            target_calories is not None
            and isinstance(target_calories, (int, float))
            and not math.isnan(target_calories)
            and not math.isinf(target_calories)
            and target_calories > 0.0
        )
        if is_valid_target:
            rel_diff = abs(dish_cal - target_calories) / target_calories
            cal_score = round(max(0.0, 50.0 - (50.0 * rel_diff)), 2)
            pct_diff = round(((dish_cal - target_calories) / target_calories) * 100.0, 1)
            reasons.append(
                f"Caloric fitness: {cal_score:.1f}/50 ({dish_cal:.0f} kcal vs target {target_calories:.0f} kcal, {pct_diff:+.1f}%)"
            )
        else:
            cal_score = 0.0
            reasons.append("Caloric fitness omitted: target unavailable or non-positive (0.0/50)")

        # 2. Cuisine Affinity (0 or 15 pts)
        cuisine_bonus = 0.0
        dish_cuisine = (dish.get("cuisine") or "").lower()
        norm_preferred = [c.strip().lower() for c in preferred_cuisines if c.strip()]
        if norm_preferred and dish_cuisine in norm_preferred:
            cuisine_bonus = 15.0
            reasons.append(f"Cuisine affinity: {dish_cuisine} (+15.0 pts)")

        # 3. Provenance Bonus (0 or 5 pts)
        prov_bonus = 0.0
        prov = dish.get("nutrition_provenance") or ""
        if prov == "verified_reference_match":
            prov_bonus = 5.0
            reasons.append("Verified reference nutrition match (+5.0 pts)")

        # 4. Variety / Repetition Penalty
        variety_penalty = 0.0
        if fid in same_day_dishes:
            variety_penalty = 40.0
            reasons.append("Repeated on the same day (-40.0 pts variety penalty)")
        elif fid in recent_assignments:
            last_day = recent_assignments[fid]
            day_diff = current_day - last_day
            if day_diff == 1:
                variety_penalty = 20.0
                reasons.append("Repeated from yesterday (-20.0 pts variety penalty)")
            elif day_diff == 2:
                variety_penalty = 10.0
                reasons.append("Repeated from two days ago (-10.0 pts variety penalty)")
            else:
                reasons.append("Fresh rotation: no recent repetition (0.0 penalty)")
        else:
            reasons.append("Fresh selection: first occurrence in plan (0.0 penalty)")

        total_score = round(max(0.0, cal_score + cuisine_bonus + prov_bonus - variety_penalty), 2)
        return total_score, cal_score, cuisine_bonus, prov_bonus, variety_penalty, reasons

    def rank_candidates(
        self,
        candidates: List[Dict[str, Any]],
        target_calories: Optional[float],
        preferred_cuisines: List[str],
        recent_assignments: Dict[str, int],
        current_day: int,
        same_day_dishes: Set[str],
    ) -> List[Tuple[Dict[str, Any], float, float, float, float, float, List[str]]]:
        """
        Scores and ranks all eligible candidates deterministically.
        
        Tie-breaking rule:
        1. Higher total score
        2. Higher caloric fitness score
        3. Lower variety penalty
        4. Ascending alphabetical food_id
        """
        scored = []
        for dish in candidates:
            score_data = self.compute_dish_score(
                dish=dish,
                target_calories=target_calories,
                preferred_cuisines=preferred_cuisines,
                recent_assignments=recent_assignments,
                current_day=current_day,
                same_day_dishes=same_day_dishes,
            )
            scored.append((dish, *score_data))

        # Deterministic sort
        scored.sort(
            key=lambda item: (
                -item[1],  # total score descending
                -item[2],  # caloric fitness descending
                item[5],   # variety penalty ascending
                item[0].get("food_id", ""),  # food_id ascending
            )
        )
        return scored

    # -----------------------------------------------------------------------
    # Slot Building & Nutrients
    # -----------------------------------------------------------------------

    def build_dish_item(
        self,
        dish: Dict[str, Any],
        portion_weight_g: float,
        score: float,
        cal_score: float,
        cuisine_bonus: float,
        prov_bonus: float,
        variety_penalty: float,
        reasons: List[str],
    ) -> MealPlanDishItem:
        """Converts a catalog dish dict into a portion-scaled MealPlanDishItem."""
        fid = dish["food_id"]
        nut = dish.get("nutrition_summary") or {}
        serving = dish.get("serving_assumptions") or {}
        ref_weight = float(serving.get("reference_portion_g") or 150.0)

        scale = portion_weight_g / ref_weight if ref_weight > 0.0 else 1.0

        fiber_val = nut.get("fiber_g")
        scaled_fiber = round(float(fiber_val) * scale, 2) if fiber_val is not None else None

        sodium_val = nut.get("sodium_mg")
        scaled_sodium = round(float(sodium_val) * scale, 1) if sodium_val is not None else None

        nutrients = DailyNutrientValues(
            calories_kcal=round(float(nut.get("calories_kcal", 0.0)) * scale, 1),
            protein_g=round(float(nut.get("protein_g", 0.0)) * scale, 2),
            carbohydrates_g=round(float(nut.get("carbohydrates_g", 0.0)) * scale, 2),
            fat_g=round(float(nut.get("fat_g", 0.0)) * scale, 2),
            fiber_g=scaled_fiber,
            sodium_mg=scaled_sodium,
        )

        media = dish.get("media") or {}
        thumb = media.get("thumbnail_image")
        thumb_url = self._catalog._resolve_asset_url(thumb, "thumbnails", fid) if thumb else None
        provenance = dish.get("nutrition_provenance") or "estimated_reference_match"

        return MealPlanDishItem(
            food_id=fid,
            name=dish.get("name", ""),
            cuisine=dish.get("cuisine", "unknown"),
            category=dish.get("category", "main_course"),
            meal_type=dish.get("meal_type", "lunch"),
            portion_weight_g=portion_weight_g,
            reference_portion_g=ref_weight,
            nutrients=nutrients,
            score=score,
            caloric_fitness_score=cal_score,
            cuisine_bonus=cuisine_bonus,
            provenance_bonus=prov_bonus,
            variety_penalty=variety_penalty,
            selection_reasons=reasons,
            nutrition_provenance=provenance,
            media_thumbnail_url=thumb_url,
        )

    # -----------------------------------------------------------------------
    # Plan Generation Core
    # -----------------------------------------------------------------------

    def get_slot_target_calories(
        self,
        meal_category: str,
        meal_frequency: int,
        daily_target_calories: Optional[float],
    ) -> float:
        """Computes the target calories allocated to a slot given meal frequency."""
        if (
            daily_target_calories is None
            or not isinstance(daily_target_calories, (int, float))
            or math.isnan(daily_target_calories)
            or math.isinf(daily_target_calories)
            or daily_target_calories <= 0.0
        ):
            return 0.0
        ratios = RATIOS_4_MEALS if meal_frequency == 4 else RATIOS_3_MEALS
        ratio = ratios.get(meal_category, 0.25)
        return round(float(daily_target_calories) * ratio, 1)

    def generate_plan(
        self,
        request: GenerateMealPlanRequest,
        profile_id: str = DEFAULT_PROFILE_ID,
    ) -> MealPlanResponse:
        """
        Generates a complete personalized meal plan across the requested horizon.
        
        Horizons:
        - 'single_meal': 1 slot (day 1, specified meal_category)
        - '1_day': 3 or 4 slots
        - '3_day': 9 or 12 slots across days 1–3
        - '7_day': 21 or 28 slots across days 1–7
        """
        # 1. Fetch or merge profile targets and dietary preferences
        profile = self._user_service.get_or_create_profile(profile_id)
        targets = request.custom_targets or profile.targets
        dietary = request.custom_dietary or profile.dietary
        meal_freq = dietary.meal_frequency

        # 2. Determine horizon configuration
        if request.period == "single_meal":
            num_days = 1
            cat = request.meal_category or "lunch"
            slots_per_day = [cat]
        else:
            num_days = {"1_day": 1, "3_day": 3, "7_day": 7}[request.period]
            if meal_freq == 4:
                slots_per_day = ["breakfast", "lunch", "snack", "dinner"]
            else:
                slots_per_day = ["breakfast", "lunch", "dinner"]

        # 3. Index locked slots by slot_id
        locked_by_id: Dict[str, MealPlanSlot] = {
            s.slot_id: s for s in request.locked_slots if s.is_locked and s.dish is not None
        }

        # 4. State tracking for variety
        recent_assignments: Dict[str, int] = {}  # food_id -> last assigned day
        all_plan_dishes: List[MealPlanDishItem] = []
        days_summary: List[MealPlanDaySummary] = []

        total_slots_count = num_days * len(slots_per_day)

        # Pre-seed locked dishes into variety tracking
        for slot in locked_by_id.values():
            if slot.dish:
                recent_assignments[slot.dish.food_id] = slot.day_number

        # Pre-filter candidate pools per unique meal category for this plan
        candidate_pools: Dict[str, Tuple[List[Dict[str, Any]], Dict[str, int]]] = {
            cat: self.filter_eligible_candidates(meal_category=cat, dietary=dietary)
            for cat in set(slots_per_day)
        }

        # 5. Day-by-Day Generation Loop
        for day in range(1, num_days + 1):
            same_day_dishes: Set[str] = set()
            day_slots: List[MealPlanSlot] = []

            for cat in slots_per_day:
                slot_id = f"day{day}_{cat}"
                slot_target_cal = self.get_slot_target_calories(
                    meal_category=cat,
                    meal_frequency=meal_freq,
                    daily_target_calories=targets.calories_kcal,
                )

                # Check if this slot is locked
                if slot_id in locked_by_id:
                    locked_slot = locked_by_id[slot_id]
                    day_slots.append(locked_slot)
                    if locked_slot.dish:
                        same_day_dishes.add(locked_slot.dish.food_id)
                        recent_assignments[locked_slot.dish.food_id] = day
                        all_plan_dishes.append(locked_slot.dish)
                    continue

                # Retrieve pre-filtered eligible candidates
                candidates, breakdown = candidate_pools[cat]

                if not candidates:
                    # Candidate pool exhausted
                    diagnostics = (
                        f"Zero candidate dishes match meal category '{cat}' under active dietary constraints "
                        f"(vegetarian={dietary.is_vegetarian}, vegan={dietary.is_vegan}, gluten_free={dietary.is_gluten_free}, "
                        f"exclusions={dietary.excluded_ingredients})."
                    )
                    exhausted_slot = MealPlanSlot(
                        slot_id=slot_id,
                        day_number=day,
                        meal_category=cat,
                        target_calories_kcal=slot_target_cal,
                        is_locked=False,
                        dish=None,
                        diagnostics=diagnostics,
                    )
                    day_slots.append(exhausted_slot)
                    continue

                # Stage 2 Deterministic Multi-Objective Scoring
                ranked = self.rank_candidates(
                    candidates=candidates,
                    target_calories=slot_target_cal,
                    preferred_cuisines=dietary.preferred_cuisines,
                    recent_assignments=recent_assignments,
                    current_day=day,
                    same_day_dishes=same_day_dishes,
                )

                top_dish, top_score, cal_score, cui_bonus, prov_bonus, var_pen, reasons = ranked[0]
                serving = top_dish.get("serving_assumptions") or {}
                ref_portion = float(serving.get("reference_portion_g") or 150.0)

                dish_item = self.build_dish_item(
                    dish=top_dish,
                    portion_weight_g=ref_portion,
                    score=top_score,
                    cal_score=cal_score,
                    cuisine_bonus=cui_bonus,
                    prov_bonus=prov_bonus,
                    variety_penalty=var_pen,
                    reasons=reasons,
                )

                allocated_slot = MealPlanSlot(
                    slot_id=slot_id,
                    day_number=day,
                    meal_category=cat,
                    target_calories_kcal=slot_target_cal,
                    is_locked=False,
                    dish=dish_item,
                )
                day_slots.append(allocated_slot)
                same_day_dishes.add(dish_item.food_id)
                recent_assignments[dish_item.food_id] = day
                all_plan_dishes.append(dish_item)

            # Compute daily nutrients & target progress
            day_nutrients_list = [s.dish.nutrients for s in day_slots if s.dish is not None]
            daily_nutrients, _ = self._calc.aggregate_nutrients(day_nutrients_list)
            target_prog = self._calc.calculate_target_progress(daily_nutrients, targets)

            days_summary.append(
                MealPlanDaySummary(
                    day_number=day,
                    slots=day_slots,
                    total_nutrients=daily_nutrients,
                    target_progress=target_prog,
                )
            )

        # 6. Overall Plan Nutrients and Averages
        all_nutrients_list = [d.nutrients for d in all_plan_dishes]
        plan_nutrition_summary, _ = self._calc.aggregate_nutrients(all_nutrients_list)

        divisor = float(num_days) if num_days > 0 else 1.0
        daily_averages = DailyNutrientValues(
            calories_kcal=round(plan_nutrition_summary.calories_kcal / divisor, 1),
            protein_g=round(plan_nutrition_summary.protein_g / divisor, 2),
            carbohydrates_g=round(plan_nutrition_summary.carbohydrates_g / divisor, 2),
            fat_g=round(plan_nutrition_summary.fat_g / divisor, 2),
            fiber_g=round(plan_nutrition_summary.fiber_g / divisor, 2) if plan_nutrition_summary.fiber_g is not None else None,
            sodium_mg=round(plan_nutrition_summary.sodium_mg / divisor, 1) if plan_nutrition_summary.sodium_mg is not None else None,
        )

        # 7. Diversity Analytics
        unique_fids = set(d.food_id for d in all_plan_dishes)
        cuisine_dist: Dict[str, int] = {}
        for d in all_plan_dishes:
            c = d.cuisine.lower()
            cuisine_dist[c] = cuisine_dist.get(c, 0) + 1

        diversity_stats = MealPlanDiversityStats(
            unique_dishes_count=len(unique_fids),
            unique_cuisines_count=len(cuisine_dist),
            cuisines_distribution=cuisine_dist,
            repetition_count=max(0, len(all_plan_dishes) - len(unique_fids)),
        )

        # Plan Name
        period_label = {
            "single_meal": f"Single Meal Plan ({request.meal_category or 'Lunch'})",
            "1_day": "1-Day Optimized Meal Plan",
            "3_day": "3-Day Balanced Meal Plan",
            "7_day": "7-Day Complete Weekly Meal Plan",
        }[request.period]

        plan_id = f"plan_{uuid.uuid4().hex[:12]}"
        now_iso = datetime.now(timezone.utc).isoformat()

        return MealPlanResponse(
            plan_id=plan_id,
            plan_name=period_label,
            planning_period=request.period,
            total_slots=total_slots_count,
            days=days_summary,
            plan_nutrition_summary=plan_nutrition_summary,
            daily_averages=daily_averages,
            diversity_stats=diversity_stats,
            disclaimer=NUTRITION_ADVISORY_DISCLAIMER,
            created_at=now_iso,
        )

    # -----------------------------------------------------------------------
    # Slot Item Replacement
    # -----------------------------------------------------------------------

    def replace_slot_item(
        self,
        request: ReplaceSlotItemRequest,
        profile_id: str = DEFAULT_PROFILE_ID,
    ) -> ReplaceSlotItemResponse:
        """
        Replaces the dish in a single slot with the next-best deterministic alternative.
        Excludes the current dish and any explicitly excluded dishes.
        """
        profile = self._user_service.get_or_create_profile(profile_id)
        targets = request.custom_targets or profile.targets
        dietary = request.custom_dietary or profile.dietary

        # Parse day_number and meal_category from slot_id (e.g. day2_lunch)
        m = re.match(r"^day(\d+)_([a-z_]+)$", request.slot_id)
        if m:
            day_num = int(m.group(1))
            cat = m.group(2)
        else:
            day_num = 1
            cat = "lunch"

        slot_target_cal = self.get_slot_target_calories(
            meal_category=cat,
            meal_frequency=dietary.meal_frequency,
            daily_target_calories=targets.calories_kcal,
        )

        # Build exclusion set: current dish + explicit exclusions
        exclude_set = set(request.exclude_food_ids)
        exclude_set.add(request.current_food_id)

        # Build variety context from existing slots
        same_day_dishes: Set[str] = set()
        recent_assignments: Dict[str, int] = {}

        for slot in request.existing_slots:
            if slot.slot_id == request.slot_id or not slot.dish:
                continue
            fid = slot.dish.food_id
            if slot.day_number == day_num:
                same_day_dishes.add(fid)
            recent_assignments[fid] = slot.day_number

        # Stage 1: Filter candidates
        candidates, breakdown = self.filter_eligible_candidates(
            meal_category=cat,
            dietary=dietary,
            exclude_food_ids=exclude_set,
        )

        if not candidates:
            raise CandidateExhaustionError(
                slot_id=request.slot_id,
                meal_category=cat,
                diagnostics=(
                    f"No alternative dishes found for slot '{request.slot_id}' under active dietary constraints "
                    f"after excluding current dish '{request.current_food_id}'."
                ),
                active_constraints=[f"Excluded: {fid}" for fid in exclude_set],
            )

        # Stage 2: Deterministic Scoring
        ranked = self.rank_candidates(
            candidates=candidates,
            target_calories=slot_target_cal,
            preferred_cuisines=dietary.preferred_cuisines,
            recent_assignments=recent_assignments,
            current_day=day_num,
            same_day_dishes=same_day_dishes,
        )

        top_dish, top_score, cal_score, cui_bonus, prov_bonus, var_pen, reasons = ranked[0]
        serving = top_dish.get("serving_assumptions") or {}
        ref_portion = float(serving.get("reference_portion_g") or 150.0)

        new_dish_item = self.build_dish_item(
            dish=top_dish,
            portion_weight_g=ref_portion,
            score=top_score,
            cal_score=cal_score,
            cuisine_bonus=cui_bonus,
            prov_bonus=prov_bonus,
            variety_penalty=var_pen,
            reasons=reasons,
        )

        # Recalculate day nutrients
        day_nutrients_list = [new_dish_item.nutrients]
        for slot in request.existing_slots:
            if slot.slot_id != request.slot_id and slot.day_number == day_num and slot.dish:
                day_nutrients_list.append(slot.dish.nutrients)

        recalc_day, _ = self._calc.aggregate_nutrients(day_nutrients_list)

        return ReplaceSlotItemResponse(
            slot_id=request.slot_id,
            new_dish=new_dish_item,
            recalculated_day_nutrients=recalc_day,
            message="Slot item replaced successfully with next-best deterministic candidate.",
        )

    # -----------------------------------------------------------------------
    # Plan Persistence (SQLite)
    # -----------------------------------------------------------------------

    def save_plan(
        self,
        request: MealPlanResponse,
        plan_name: str,
        profile_id: str = DEFAULT_PROFILE_ID,
    ) -> SavedPlanMetadata:
        """Persists a generated meal plan into the saved_meal_plans table."""
        # Ensure profile exists
        self._user_service.get_or_create_profile(profile_id)

        plan_id = request.plan_id
        now_iso = datetime.now(timezone.utc).isoformat()
        plan_json = request.model_dump_json()

        plan_record = {
            "plan_id": plan_id,
            "profile_id": profile_id,
            "plan_name": plan_name,
            "planning_period": request.planning_period,
            "plan_data_json": plan_json,
            "created_at": now_iso,
            "updated_at": now_iso,
        }

        self._repo.create_saved_meal_plan(plan_record)

        return SavedPlanMetadata(
            plan_id=plan_id,
            plan_name=plan_name,
            planning_period=request.planning_period,
            total_slots=request.total_slots,
            daily_calories_avg=request.daily_averages.calories_kcal,
            created_at=now_iso,
            updated_at=now_iso,
        )

    def get_saved_plan(
        self,
        plan_id: str,
        profile_id: str = DEFAULT_PROFILE_ID,
    ) -> Optional[MealPlanResponse]:
        """Retrieves and deserializes a saved meal plan."""
        row = self._repo.get_saved_meal_plan(plan_id, profile_id)
        if not row:
            return None
        data = json.loads(row["plan_data_json"])
        return MealPlanResponse(**data)

    def list_saved_plans(
        self,
        profile_id: str = DEFAULT_PROFILE_ID,
    ) -> SavedPlansListResponse:
        """Lists metadata for all saved plans for the user."""
        rows = self._repo.list_saved_meal_plans(profile_id)
        plans_meta: List[SavedPlanMetadata] = []

        for r in rows:
            try:
                data = json.loads(r["plan_data_json"])
                avg_cal = data.get("daily_averages", {}).get("calories_kcal", 0.0)
                tot_slots = data.get("total_slots", 0)
            except Exception:
                avg_cal = 0.0
                tot_slots = 0

            plans_meta.append(
                SavedPlanMetadata(
                    plan_id=r["plan_id"],
                    plan_name=r["plan_name"],
                    planning_period=r["planning_period"],
                    total_slots=tot_slots,
                    daily_calories_avg=avg_cal,
                    created_at=r["created_at"],
                    updated_at=r["updated_at"],
                )
            )

        return SavedPlansListResponse(
            success=True,
            total_saved=len(plans_meta),
            plans=plans_meta,
        )

    def delete_saved_plan(
        self,
        plan_id: str,
        profile_id: str = DEFAULT_PROFILE_ID,
    ) -> bool:
        """Deletes a saved meal plan record."""
        return self._repo.delete_saved_meal_plan(plan_id, profile_id)


# Global singleton instance
meal_planner_service = MealPlannerService()


def get_meal_planner_service() -> MealPlannerService:
    """FastAPI dependency provider."""
    return meal_planner_service

