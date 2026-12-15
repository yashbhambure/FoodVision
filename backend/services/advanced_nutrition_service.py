"""
backend/services/advanced_nutrition_service.py
==============================================
Production service for FoodVision AI Phase 6F:
Advanced Personalized Nutrition Intelligence.

Provides:
- Consumption pattern analytics (meal slots, frequency distribution)
- Food diversity & variety index (Shannon entropy, diversity ratio)
- Week-over-week nutritional trend comparisons (preserving null vs zero)
- Monotony detection & repeated food alerts
- Deterministic, explainable personalized food recommendations
- Contextual food substitutions respecting active dietary constraints
"""

from collections import Counter
from datetime import datetime, timedelta, timezone
import logging
import math
from typing import Any, Dict, List, Optional, Set, Tuple
import uuid
from zoneinfo import ZoneInfo

from backend.schemas.nutrition_v3 import (
    AdvancedNutritionInsightsResponse,
    ContextualSubstitutionItem,
    ContextualSubstitutionsResponse,
    FoodDiversityMetrics,
    MealFrequencyInsight,
    NutritionalTrendComparison,
    PersonalizedFoodRecommendation,
    PersonalizedRecommendationsResponse,
    RepeatedMealPattern,
    WeekOverWeekDelta,
)
from backend.services.discovery_catalog_service import (
    DishNotFoundError,
    get_discovery_catalog_service,
)
from backend.services.substitution_service import get_substitution_service
from backend.services.user_nutrition_service import (
    DEFAULT_PROFILE_ID,
    parse_local_date_bounds_to_utc,
    user_nutrition_service,
)

logger = logging.getLogger("foodvision.advanced_nutrition")

STANDARD_DISCLAIMERS = [
    "Nutritional Trend Notice: Insights and trends reflect confirmed logged meals, not clinical dietary assessments.",
    "Data Completeness Notice: Unlogged calendar days are excluded from averages rather than assumed to be zero.",
    "Non-Medical Advice: Recommendations are educational suggestions and not medical or therapeutic prescriptions.",
]


class AdvancedNutritionService:
    """
    Singleton service managing advanced consumption analytics, trend deltas,
    and deterministic explainable food recommendations.
    """

    def __init__(self):
        self._catalog_service = get_discovery_catalog_service()
        self._substitution_service = get_substitution_service()

    def get_advanced_insights(
        self,
        profile_id: str = DEFAULT_PROFILE_ID,
        end_date: Optional[str] = None,
        days: int = 7,
        tz_identifier: str = "Asia/Kolkata",
    ) -> AdvancedNutritionInsightsResponse:
        """
        Computes advanced consumption patterns, food diversity, and week-over-week trends.
        """
        if days < 1 or days > 31:
            raise ValueError(f"days must be between 1 and 31 (got {days})")

        # 1. Resolve local date ranges
        try:
            tz = ZoneInfo(tz_identifier)
        except Exception:
            tz = ZoneInfo("Asia/Kolkata")

        if end_date:
            try:
                curr_end_dt = datetime.strptime(end_date, "%Y-%m-%d").date()
            except ValueError:
                raise ValueError(f"Invalid end_date format '{end_date}'. Expected YYYY-MM-DD.")
        else:
            curr_end_dt = datetime.now(tz).date()

        curr_start_dt = curr_end_dt - timedelta(days=days - 1)
        prev_end_dt = curr_start_dt - timedelta(days=1)
        prev_start_dt = prev_end_dt - timedelta(days=days - 1)

        curr_start_str = curr_start_dt.strftime("%Y-%m-%d")
        curr_end_str = curr_end_dt.strftime("%Y-%m-%d")
        prev_start_str = prev_start_dt.strftime("%Y-%m-%d")
        prev_end_str = prev_end_dt.strftime("%Y-%m-%d")

        # 2. Fetch logged meals for current and previous windows
        curr_history = user_nutrition_service.get_meal_history(
            profile_id=profile_id,
            start_date=curr_start_str,
            end_date=curr_end_str,
            tz_identifier=tz_identifier,
            limit=200,
        )
        curr_meals = curr_history.items

        prev_history = user_nutrition_service.get_meal_history(
            profile_id=profile_id,
            start_date=prev_start_str,
            end_date=prev_end_str,
            tz_identifier=tz_identifier,
            limit=200,
        )
        prev_meals = prev_history.items

        # 3. Handle No-Data State
        if not curr_meals:
            empty_diversity = FoodDiversityMetrics(
                unique_foods_count=0,
                total_logged_entries=0,
                diversity_ratio=0.0,
                shannon_entropy=0.0,
                diversity_grade="low",
                unique_cuisines_count=0,
                unique_categories_count=0,
            )
            empty_delta = WeekOverWeekDelta(
                current_period_average=None,
                previous_period_average=None,
                absolute_delta=None,
                percentage_delta=None,
                direction="insufficient_data",
            )
            empty_trends = NutritionalTrendComparison(
                calories=empty_delta,
                protein_g=empty_delta,
                carbs_g=empty_delta,
                fat_g=empty_delta,
                fiber_g=empty_delta,
                sodium_mg=empty_delta,
                current_logged_days=0,
                previous_logged_days=0,
                completeness_note="No logged meals found in the current observation window.",
            )
            return AdvancedNutritionInsightsResponse(
                success=True,
                has_data=False,
                profile_id=profile_id,
                analysis_period=f"{days}d",
                start_date=curr_start_str,
                end_date=curr_end_str,
                total_meals_logged=0,
                logged_days_count=0,
                frequency_patterns=[],
                diversity_metrics=empty_diversity,
                week_over_week_trends=empty_trends,
                repeated_patterns=[],
                cuisine_exposure=[],
                summary_takeaways=[
                    "No meals logged in this observation window. Log meals to view consumption patterns, food diversity, and nutritional trends."
                ],
                disclaimers=STANDARD_DISCLAIMERS,
            )

        # 4. Meal Frequency & Category Distribution
        cat_counts: Dict[str, int] = {"breakfast": 0, "lunch": 0, "dinner": 0, "snack": 0}
        cat_cal_sums: Dict[str, float] = {"breakfast": 0.0, "lunch": 0.0, "dinner": 0.0, "snack": 0.0}

        for m in curr_meals:
            cat = m.meal_category
            if cat in cat_counts:
                cat_counts[cat] += 1
                if m.nutrients and m.nutrients.calories_kcal is not None:
                    cat_cal_sums[cat] += m.nutrients.calories_kcal

        total_curr_meals = len(curr_meals)
        frequency_patterns: List[MealFrequencyInsight] = []
        for cat in ["breakfast", "lunch", "dinner", "snack"]:
            cnt = cat_counts[cat]
            pct = round((cnt / total_curr_meals * 100), 1) if total_curr_meals > 0 else 0.0
            avg_cal = round(cat_cal_sums[cat] / cnt, 1) if cnt > 0 else None
            frequency_patterns.append(
                MealFrequencyInsight(
                    meal_category=cat,  # type: ignore[arg-type]
                    count=cnt,
                    percentage=pct,
                    average_calories=avg_cal,
                )
            )

        # 5. Food Diversity Metrics & Shannon Entropy
        food_ids = [m.food_id for m in curr_meals]
        food_counter = Counter(food_ids)
        unique_foods_cnt = len(food_counter)
        diversity_ratio = round(unique_foods_cnt / total_curr_meals, 3) if total_curr_meals > 0 else 0.0

        # Shannon entropy: H = -sum(p_i * ln(p_i))
        entropy = 0.0
        for cnt in food_counter.values():
            p = cnt / total_curr_meals
            if p > 0:
                entropy -= p * math.log(p)
        entropy = round(entropy, 3)

        # Categorical diversity grading
        if diversity_ratio >= 0.80 and unique_foods_cnt >= 8:
            grade = "diverse"
        elif diversity_ratio >= 0.60 and unique_foods_cnt >= 5:
            grade = "high"
        elif diversity_ratio >= 0.40:
            grade = "moderate"
        else:
            grade = "low"

        # Cuisines and categories from catalog
        cuisines_seen: Set[str] = set()
        categories_seen: Set[str] = set()
        for fid in food_counter.keys():
            try:
                dish = self._catalog_service.get_dish_by_id(fid)
                if dish.cuisine:
                    cuisines_seen.add(dish.cuisine.lower())
                if dish.primary_category:
                    categories_seen.add(dish.primary_category.lower())
            except Exception:
                pass

        diversity_metrics = FoodDiversityMetrics(
            unique_foods_count=unique_foods_cnt,
            total_logged_entries=total_curr_meals,
            diversity_ratio=diversity_ratio,
            shannon_entropy=entropy,
            diversity_grade=grade,
            unique_cuisines_count=len(cuisines_seen),
            unique_categories_count=len(categories_seen),
        )

        # 6. Week-over-Week Trend Comparisons
        curr_trends = self._compute_period_nutrient_averages(curr_meals, curr_start_dt, curr_end_dt, tz)
        prev_trends = self._compute_period_nutrient_averages(prev_meals, prev_start_dt, prev_end_dt, tz)

        def make_delta(key: str, prec: int = 1) -> WeekOverWeekDelta:
            c_val = curr_trends.get(key)
            p_val = prev_trends.get(key)
            if c_val is not None and p_val is not None:
                abs_d = round(c_val - p_val, prec)
                pct_d = round(((c_val - p_val) / p_val * 100), 1) if p_val > 0 else None
                if pct_d is not None:
                    if pct_d > 5.0:
                        direction = "increased"
                    elif pct_d < -5.0:
                        direction = "decreased"
                    else:
                        direction = "stable"
                else:
                    direction = "stable"
                return WeekOverWeekDelta(
                    current_period_average=round(c_val, prec),
                    previous_period_average=round(p_val, prec),
                    absolute_delta=abs_d,
                    percentage_delta=pct_d,
                    direction=direction,
                )
            elif c_val is not None:
                return WeekOverWeekDelta(
                    current_period_average=round(c_val, prec),
                    previous_period_average=None,
                    absolute_delta=None,
                    percentage_delta=None,
                    direction="insufficient_data",
                )
            else:
                return WeekOverWeekDelta(
                    current_period_average=None,
                    previous_period_average=None,
                    absolute_delta=None,
                    percentage_delta=None,
                    direction="insufficient_data",
                )

        curr_logged_days = len(self._get_logged_calendar_days(curr_meals, tz))
        prev_logged_days = len(self._get_logged_calendar_days(prev_meals, tz))

        wow_comparison = NutritionalTrendComparison(
            calories=make_delta("calories_kcal", 1),
            protein_g=make_delta("protein_g", 2),
            carbs_g=make_delta("carbohydrates_g", 2),
            fat_g=make_delta("fat_g", 2),
            fiber_g=make_delta("fiber_g", 2),
            sodium_mg=make_delta("sodium_mg", 1),
            current_logged_days=curr_logged_days,
            previous_logged_days=prev_logged_days,
            completeness_note=f"Current period has {curr_logged_days} of {days} eligible days logged; previous period has {prev_logged_days} days.",
        )

        # 7. Repeated Food Patterns & Monotony
        repeated_patterns: List[RepeatedMealPattern] = []
        for fid, count in food_counter.most_common():
            dish_name = next((m.dish_name for m in curr_meals if m.food_id == fid), fid)
            pct = round((count / total_curr_meals * 100), 1)
            is_monotony = count >= 3
            suggestion = (
                f"You have logged {dish_name} {count} times this period. Consider rotating with similar nutrient-dense alternatives to enhance micronutrient diversity."
                if is_monotony
                else f"Balanced frequency ({count} logs)."
            )
            repeated_patterns.append(
                RepeatedMealPattern(
                    food_id=fid,
                    dish_name=dish_name,
                    log_count=count,
                    percentage_of_meals=pct,
                    monotony_flag=is_monotony,
                    suggestion=suggestion,
                )
            )

        # 8. Cuisine Exposure
        cuisine_counts: Counter = Counter()
        for fid in food_ids:
            try:
                dish = self._catalog_service.get_dish_by_id(fid)
                if dish.cuisine:
                    cuisine_counts[dish.cuisine.title()] += 1
            except Exception:
                pass

        cuisine_exposure = [
            {"cuisine": cuis, "count": c, "percentage": round((c / total_curr_meals * 100), 1)}
            for cuis, c in cuisine_counts.most_common()
        ]

        # 9. Key Summary Takeaways
        takeaways: List[str] = []
        takeaways.append(
            f"Dietary Variety: You consumed {unique_foods_cnt} unique foods across {len(cuisines_seen)} cuisines ({grade} diversity grade)."
        )
        if wow_comparison.calories.direction in ("increased", "decreased") and wow_comparison.calories.percentage_delta:
            takeaways.append(
                f"Energy Trend: Daily average calorie intake {wow_comparison.calories.direction} by {abs(wow_comparison.calories.percentage_delta):.1f}% compared to the previous {days}-day window."
            )
        monotony_foods = [r.dish_name for r in repeated_patterns if r.monotony_flag]
        if monotony_foods:
            takeaways.append(
                f"Monotony Alert: High repetition detected for {', '.join(monotony_foods[:2])}. Exploring new recipe variations can boost nutrient coverage."
            )

        return AdvancedNutritionInsightsResponse(
            success=True,
            has_data=True,
            profile_id=profile_id,
            analysis_period=f"{days}d",
            start_date=curr_start_str,
            end_date=curr_end_str,
            total_meals_logged=total_curr_meals,
            logged_days_count=curr_logged_days,
            frequency_patterns=frequency_patterns,
            diversity_metrics=diversity_metrics,
            week_over_week_trends=wow_comparison,
            repeated_patterns=repeated_patterns,
            cuisine_exposure=cuisine_exposure,
            summary_takeaways=takeaways,
            disclaimers=STANDARD_DISCLAIMERS,
        )

    def get_personalized_recommendations(
        self,
        profile_id: str = DEFAULT_PROFILE_ID,
        limit: int = 6,
        tz_identifier: str = "Asia/Kolkata",
    ) -> PersonalizedRecommendationsResponse:
        """
        Generates deterministic, explainable food recommendations based on profile targets,
        dietary constraints, and recent logging gaps.
        """
        if limit < 1 or limit > 20:
            raise ValueError(f"limit must be between 1 and 20 (got {limit})")

        profile = user_nutrition_service.get_or_create_profile(profile_id)
        prefs = profile.dietary

        # 1. Identify active dietary constraints
        active_constraints: List[str] = []
        if prefs.is_vegetarian:
            active_constraints.append("vegetarian")
        if prefs.is_vegan:
            active_constraints.append("vegan")
        if prefs.is_gluten_free:
            active_constraints.append("gluten_free")
        if prefs.is_dairy_free:
            active_constraints.append("dairy_free")
        if prefs.is_nut_free:
            active_constraints.append("nut_free")

        # 2. Get recent 14-day history to analyze gaps and habits
        tz = ZoneInfo(tz_identifier)
        today = datetime.now(tz).date()
        two_weeks_ago = (today - timedelta(days=13)).strftime("%Y-%m-%d")
        history = user_nutrition_service.get_meal_history(
            profile_id=profile_id,
            start_date=two_weeks_ago,
            end_date=today.strftime("%Y-%m-%d"),
            tz_identifier=tz_identifier,
            limit=200,
        )
        recent_meals = history.items
        recent_food_ids = {m.food_id for m in recent_meals}
        recent_cuisines = set()
        for fid in recent_food_ids:
            try:
                d = self._catalog_service.get_dish_by_id(fid)
                if d.cuisine:
                    recent_cuisines.add(d.cuisine.lower())
            except Exception:
                pass

        # 3. Check targets and nutrient gaps
        targets = profile.targets
        target_calories = targets.calories_kcal if targets else 2000.0
        target_protein = targets.protein_g if targets else 100.0
        target_fiber = targets.fiber_g if targets and targets.fiber_g is not None else 28.0

        # Compute logged averages to detect gaps
        recent_days = self._get_logged_calendar_days(recent_meals, tz)
        avg_protein = None
        avg_fiber = None
        if recent_days:
            prot_sum = sum(m.nutrients.protein_g for m in recent_meals if m.nutrients and m.nutrients.protein_g is not None)
            avg_protein = prot_sum / len(recent_days)
            fiber_meals = [m for m in recent_meals if m.nutrients and m.nutrients.fiber_g is not None]
            if fiber_meals:
                avg_fiber = sum(m.nutrients.fiber_g for m in fiber_meals) / len(recent_days)

        protein_gap = avg_protein is not None and avg_protein < (target_protein * 0.85)
        fiber_gap = avg_fiber is not None and avg_fiber < (target_fiber * 0.85)

        # 4. Filter candidate catalog items
        catalog_dishes = self._catalog_service._foods
        eligible_candidates: List[Dict[str, Any]] = []

        for item in catalog_dishes:
            flags = item.get("dietary_flags", {})
            # Strict constraint filtering
            if prefs.is_vegetarian and not flags.get("is_vegetarian"):
                continue
            if prefs.is_vegan and not flags.get("is_vegan"):
                continue
            if prefs.is_gluten_free and not flags.get("is_gluten_free"):
                continue
            if prefs.is_dairy_free and not flags.get("is_dairy_free"):
                continue
            if prefs.is_nut_free and not flags.get("is_nut_free"):
                continue

            # Check excluded ingredients
            if prefs.excluded_ingredients:
                ing_list = [i.lower() for i in item.get("ingredients", [])]
                if any(ai.lower() in " ".join(ing_list) for ai in prefs.excluded_ingredients):
                    continue

            eligible_candidates.append(item)

        # 5. Score candidates deterministically
        scored_recommendations: List[PersonalizedFoodRecommendation] = []

        for item in eligible_candidates:
            fid = item.get("food_id", "")
            d_name = item.get("name") or item.get("display_name") or fid.replace("_", " ").title()
            cuis = (item.get("cuisine") or "General").title()
            cat = item.get("category") or "entree"
            flags = item.get("dietary_flags", {})
            nut = item.get("nutrition_summary") or {}
            cals = float(nut.get("calories_kcal", 300.0))
            prot = float(nut.get("protein_g", 10.0))
            carbs = float(nut.get("carbohydrates_g", 40.0))
            fat = float(nut.get("fat_g", 10.0))
            fiber = float(nut.get("fiber_g")) if nut.get("fiber_g") is not None else None

            # Serving weight
            serv_assump = item.get("serving_assumptions") or {}
            serv_g = float(serv_assump.get("portion_weight_g", 200.0))

            # Strategy 1: Variety & Unexplored Cuisine
            is_unexplored = cuis.lower() not in recent_cuisines
            not_logged_recently = fid not in recent_food_ids

            rec_type: str = "variety"
            reason: str = ""
            score: float = 0.0

            if fiber_gap and fiber is not None and fiber >= 5.0:
                rec_type = "nutrient_gap"
                reason = f"High-fiber option ({fiber:.1f}g) to help bridge your current daily fiber average ({avg_fiber:.1f}g) towards your {target_fiber:.0f}g target."
                score += 15.0 + fiber
            elif protein_gap and prot >= 18.0:
                rec_type = "nutrient_gap"
                reason = f"High-protein choice ({prot:.1f}g) to support your daily protein goal ({target_protein:.0f}g) while complying with your dietary preferences."
                score += 12.0 + prot
            elif is_unexplored and not_logged_recently:
                rec_type = "variety"
                reason = f"Cuisine Diversity: You have not logged {cuis} food in the past 14 days. This adds culinary variety to your diet."
                score += 10.0
            elif not_logged_recently:
                rec_type = "low_repetition"
                reason = f"Nutrient-dense alternative to diversify your meals without exceeding typical calorie density."
                score += 5.0
            else:
                score += 1.0
                rec_type = "substitution"
                reason = "Balanced reference dish matching your dietary profile."

            satisfied_constraints = [c for c in active_constraints if flags.get(f"is_{c}")]

            scored_recommendations.append(
                (
                    score,
                    PersonalizedFoodRecommendation(
                        recommendation_id=f"rec_{fid[:12]}_{uuid.uuid4().hex[:6]}",
                        food_id=fid,
                        food_name=d_name,
                        cuisine=cuis,
                        category=cat,
                        serving_weight_g=serv_g,
                        calories_kcal=cals,
                        protein_g=prot,
                        carbs_g=carbs,
                        fat_g=fat,
                        fiber_g=fiber,
                        recommendation_type=rec_type,  # type: ignore[arg-type]
                        reason=reason,
                        source_data="FoodVision Reference Catalog / USDA FoodData Central",
                        applicable_dietary_constraints=satisfied_constraints,
                        uncertainty_or_limitation="Standard reference portion. Actual home-cooked preparation and portion weight will vary.",
                        disclaimer="Informational dietary suggestion only; not a prescribed clinical medical diet.",
                    ),
                )
            )

        # Sort descending by deterministic score
        scored_recommendations.sort(key=lambda x: x[0], reverse=True)
        top_recs = [r[1] for r in scored_recommendations[:limit]]

        explanation = (
            f"Recommendations generated for {profile_id} enforcing {len(active_constraints)} dietary constraints "
            f"({', '.join(active_constraints) if active_constraints else 'standard'}). "
            f"Prioritizes variety, nutrient density, and target gap closure."
        )

        return PersonalizedRecommendationsResponse(
            success=True,
            profile_id=profile_id,
            active_dietary_constraints=active_constraints,
            total_recommendations=len(top_recs),
            recommendations=top_recs,
            explanation_summary=explanation,
            disclaimer="Recommendations are deterministic educational suggestions based on your personal profile targets.",
        )

    def get_contextual_substitutions(
        self,
        food_id: str,
        profile_id: str = DEFAULT_PROFILE_ID,
    ) -> ContextualSubstitutionsResponse:
        """
        Retrieves smart food substitutions filtered by user dietary profile.
        """
        profile = user_nutrition_service.get_or_create_profile(profile_id)
        prefs = profile.dietary

        try:
            base_dish = self._catalog_service.get_dish_by_id(food_id)
            base_name = base_dish.name or base_dish.display_name or food_id.replace("_", " ").title()
            base_nut = base_dish.nutrition_summary
            base_cal = float(base_nut.calories_kcal) if base_nut else 350.0
            base_prot = float(base_nut.protein_g) if base_nut else 10.0
        except Exception:
            raise DishNotFoundError(f"Requested dish '{food_id}' not found in catalog.")

        substitutes: List[ContextualSubstitutionItem] = []
        for item in self._catalog_service._foods:
            sub_id = item.get("food_id")
            if sub_id == food_id:
                continue

            # Same or compatible category
            if item.get("category") != base_dish.category and item.get("cuisine") != base_dish.cuisine:
                continue

            flags = item.get("dietary_flags", {})
            # Check dietary compatibility with user preferences
            dietary_compat = True
            if prefs.is_vegetarian and not flags.get("is_vegetarian"):
                dietary_compat = False
            if prefs.is_vegan and not flags.get("is_vegan"):
                dietary_compat = False
            if prefs.is_gluten_free and not flags.get("is_gluten_free"):
                dietary_compat = False
            if prefs.is_dairy_free and not flags.get("is_dairy_free"):
                dietary_compat = False
            if prefs.is_nut_free and not flags.get("is_nut_free"):
                dietary_compat = False

            nut = item.get("nutrition_summary") or {}
            sub_cal = float(nut.get("calories_kcal", 300.0))
            sub_prot = float(nut.get("protein_g", 10.0))

            delta_cal = round(sub_cal - base_cal, 1)
            delta_prot = round(sub_prot - base_prot, 2)

            sub_name = item.get("name") or item.get("display_name") or sub_id.replace("_", " ").title()
            cuis_comp = 1.0 if item.get("cuisine") == base_dish.cuisine else 0.75

            # Trade-off narrative
            cal_str = f"{abs(delta_cal):.0f} kcal {'fewer' if delta_cal < 0 else 'more'}"
            prot_str = f"{abs(delta_prot):.1f}g {'more' if delta_prot > 0 else 'less'} protein"
            tradeoff = f"{sub_name} offers {cal_str} and {prot_str} compared to {base_name}."

            substitutes.append(
                ContextualSubstitutionItem(
                    original_food_id=food_id,
                    original_dish_name=base_name,
                    substitute_food_id=sub_id,
                    substitute_dish_name=sub_name,
                    cuisine_compatibility=cuis_comp,
                    dietary_compatibility=dietary_compat,
                    calories_delta=delta_cal,
                    protein_delta_g=delta_prot,
                    tradeoff_explanation=tradeoff,
                )
            )

        # Prioritize dietary compatible ones first
        substitutes.sort(key=lambda s: (1 if s.dietary_compatibility else 0, s.cuisine_compatibility), reverse=True)

        return ContextualSubstitutionsResponse(
            success=True,
            base_food_id=food_id,
            base_dish_name=base_name,
            substitutions=substitutes[:5],
            disclaimer="Substitutions provide culinary and nutritional reference alternatives matching your preferences.",
        )

    # --- Helper methods ---

    def _get_logged_calendar_days(self, meals: List[Any], tz: ZoneInfo) -> Set[str]:
        """Extracts unique local calendar dates (YYYY-MM-DD) from consumed_at timestamps."""
        dates: Set[str] = set()
        for m in meals:
            try:
                # consumed_at is ISO timestamp in UTC
                dt = datetime.fromisoformat(m.consumed_at.replace("Z", "+00:00")).astimezone(tz)
                dates.add(dt.strftime("%Y-%m-%d"))
            except Exception:
                pass
        return dates

    def _compute_period_nutrient_averages(
        self,
        meals: List[Any],
        start_date: Any,
        end_date: Any,
        tz: ZoneInfo,
    ) -> Dict[str, Optional[float]]:
        """
        Computes average daily nutrient consumption for eligible days with logged meals.
        Unlogged days are omitted (not assumed to be zero).
        Missing nutrient values remain None.
        """
        if not meals:
            return {}

        # Group meals by local calendar day
        daily_sums: Dict[str, Dict[str, Optional[float]]] = {}
        for m in meals:
            try:
                dt = datetime.fromisoformat(m.consumed_at.replace("Z", "+00:00")).astimezone(tz)
                day_str = dt.strftime("%Y-%m-%d")
            except Exception:
                continue

            if day_str not in daily_sums:
                daily_sums[day_str] = {
                    "calories_kcal": 0.0,
                    "protein_g": 0.0,
                    "carbohydrates_g": 0.0,
                    "fat_g": 0.0,
                    "fiber_g": None,
                    "sodium_mg": None,
                }

            nut = m.nutrients
            if nut:
                if nut.calories_kcal is not None:
                    daily_sums[day_str]["calories_kcal"] = (daily_sums[day_str]["calories_kcal"] or 0.0) + nut.calories_kcal
                if nut.protein_g is not None:
                    daily_sums[day_str]["protein_g"] = (daily_sums[day_str]["protein_g"] or 0.0) + nut.protein_g
                if nut.carbohydrates_g is not None:
                    daily_sums[day_str]["carbohydrates_g"] = (daily_sums[day_str]["carbohydrates_g"] or 0.0) + nut.carbohydrates_g
                if nut.fat_g is not None:
                    daily_sums[day_str]["fat_g"] = (daily_sums[day_str]["fat_g"] or 0.0) + nut.fat_g
                if nut.fiber_g is not None:
                    daily_sums[day_str]["fiber_g"] = (daily_sums[day_str]["fiber_g"] or 0.0) + nut.fiber_g
                if nut.sodium_mg is not None:
                    daily_sums[day_str]["sodium_mg"] = (daily_sums[day_str]["sodium_mg"] or 0.0) + nut.sodium_mg

        # Compute average across eligible days per nutrient
        averages: Dict[str, Optional[float]] = {}
        for nutrient in ["calories_kcal", "protein_g", "carbohydrates_g", "fat_g", "fiber_g", "sodium_mg"]:
            eligible_values = [
                d[nutrient] for d in daily_sums.values() if d[nutrient] is not None
            ]
            if eligible_values:
                averages[nutrient] = sum(eligible_values) / len(eligible_values)
            else:
                averages[nutrient] = None

        return averages


# Global singleton instance
advanced_nutrition_service = AdvancedNutritionService()
