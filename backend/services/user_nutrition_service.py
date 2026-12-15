"""
backend/services/user_nutrition_service.py
==========================================
Service managing user nutrition profiles, targets, dietary preferences,
and daily meal logging / consumption tracking.
"""

from collections import Counter
import csv
from datetime import datetime, timedelta, timezone
import io
import json
import logging
from typing import Any, Dict, List, Optional
import uuid
from zoneinfo import ZoneInfo

from backend.database.repository import NutritionRepository, get_nutrition_repository
from backend.schemas.nutrition_intelligence import (
    CategoryDistributionItem,
    CuisineDistributionItem,
    CuisineInsightsResponse,
    DailyAnalyticsResponse,
    DailyLogsResponse,
    DailyNutrientRemaining,
    DailyNutrientSummary,
    DailyNutrientTotals,
    DailyNutrientValues,
    DataCompletenessSummary,
    DayPlanProgress,
    DeleteAllUserDataRequest,
    DeleteAllUserDataResponse,
    DietaryPreferences,
    ExportMetadata,
    FrequentFoodItem,
    FrequentFoodsResponse,
    LogMealRequest,
    LoggedMealRecord,
    MealCategoryDistribution,
    MealHistoryResponse,
    MealPlanResponse,
    NutrientAverageMetric,
    NutrientDifferenceValues,
    NutritionDataExportJSON,
    NutritionTargets,
    PlanCompletionStatus,
    PlanDetailProgressResponse,
    PlanProgressSummary,
    PlansProgressResponse,
    PrivacyInventoryItem,
    PrivacyInventoryResponse,
    ProvenanceSummary,
    ResetProfileResponse,
    SlotNutrientComparison,
    SUPPORTED_MEAL_CATEGORIES,
    TargetProgress,
    UpdateMealLogRequest,
    UpdateProfileRequest,
    UserNutritionProfile,
    WeeklyAnalyticsResponse,
    WeeklyCompletenessSummary,
    WeeklyNutrientAverages,
)
from backend.services.nutrition_calculator_service import (
    NutritionCalculatorService,
    get_nutrition_calculator_service,
)

logger = logging.getLogger("foodvision.nutrition.user_service")

DEFAULT_PROFILE_ID = "default_user"


def normalize_timestamp_to_utc(ts_str: Optional[str]) -> str:
    """
    Normalizes an ISO-8601 timestamp string to canonical UTC ISO-8601 representation.
    If None or empty, returns current UTC timestamp.
    If string contains timezone offset or 'Z', converts accurately to UTC.
    Documented compatibility rule for naive timestamps:
      Naive timestamps without an explicit timezone are interpreted as UTC (the system's baseline)
      and tagged with +00:00 to prevent arbitrary local machine drift.
    """
    if not ts_str:
        return datetime.now(timezone.utc).isoformat()
    clean = ts_str.strip()
    if clean.endswith("Z") or clean.endswith("z"):
        clean = clean[:-1] + "+00:00"
    try:
        dt = datetime.fromisoformat(clean)
    except Exception as e:
        raise ValueError(f"Invalid timestamp format '{ts_str}'. Expected valid ISO-8601 string: {e}")

    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    else:
        dt = dt.astimezone(timezone.utc)
    return dt.isoformat()


def parse_local_date_bounds_to_utc(
    start_date: Optional[str],
    end_date: Optional[str],
    tz_identifier: str = "Asia/Kolkata",
) -> tuple[Optional[str], Optional[str]]:
    """
    Converts local calendar date range [start_date, end_date] into UTC half-open interval [start_utc, end_utc).
    Validates timezone via Python standard library zoneinfo.
    DST safe: Calculates the end boundary by advancing the local date by 1 day and finding its local midnight,
    avoiding fixed 24-hour assumptions across 23-hour or 25-hour DST transitions.
    """
    try:
        tz = ZoneInfo(tz_identifier)
    except Exception as e:
        raise ValueError(f"Invalid IANA timezone identifier '{tz_identifier}': {e}")

    start_utc = None
    if start_date:
        try:
            s_dt = datetime.strptime(start_date.strip(), "%Y-%m-%d")
        except ValueError:
            raise ValueError(f"Invalid start_date '{start_date}'. Expected format YYYY-MM-DD.")
        local_start = datetime(s_dt.year, s_dt.month, s_dt.day, 0, 0, 0, tzinfo=tz)
        start_utc = local_start.astimezone(timezone.utc).isoformat()

    end_utc = None
    if end_date:
        try:
            e_dt = datetime.strptime(end_date.strip(), "%Y-%m-%d")
        except ValueError:
            raise ValueError(f"Invalid end_date '{end_date}'. Expected format YYYY-MM-DD.")
        # Advance by 1 local calendar day to get the exclusive midnight boundary
        next_day = e_dt.date() + timedelta(days=1)
        local_end_midnight = datetime(next_day.year, next_day.month, next_day.day, 0, 0, 0, tzinfo=tz)
        end_utc = local_end_midnight.astimezone(timezone.utc).isoformat()

    if start_date and end_date and start_date.strip() > end_date.strip():
        raise ValueError(f"start_date '{start_date}' cannot be after end_date '{end_date}'")

    return start_utc, end_utc


class UserNutritionService:
    """Service providing profile management and meal consumption tracking."""

    def __init__(
        self,
        repository: Optional[NutritionRepository] = None,
        calculator: Optional[NutritionCalculatorService] = None,
    ):
        self._repo = repository or get_nutrition_repository()
        self._calculator = calculator or get_nutrition_calculator_service()

    # -----------------------------------------------------------------------
    # Profile Management
    # -----------------------------------------------------------------------

    def get_or_create_profile(self, profile_id: str = DEFAULT_PROFILE_ID) -> UserNutritionProfile:
        """
        Retrieves the user's nutrition profile, or creates a default profile if not exists.
        
        Invariant:
        - disclaimer_acknowledged strictly defaults to False.
        """
        raw = self._repo.get_profile(profile_id)
        if raw:
            return self._row_to_profile(raw)

        # Create new default profile
        now_iso = datetime.now(timezone.utc).isoformat()
        targets = NutritionTargets()
        dietary = DietaryPreferences()

        profile_dict = {
            "profile_id": profile_id,
            "calories_target": targets.calories_kcal,
            "protein_target_g": targets.protein_g,
            "carbs_target_g": targets.carbohydrates_g,
            "fat_target_g": targets.fat_g,
            "fiber_target_g": targets.fiber_g,
            "sodium_target_mg": targets.sodium_mg,
            "is_vegetarian": int(dietary.is_vegetarian),
            "is_vegan": int(dietary.is_vegan),
            "is_gluten_free": int(dietary.is_gluten_free),
            "is_dairy_free": int(dietary.is_dairy_free),
            "is_nut_free": int(dietary.is_nut_free),
            "excluded_ingredients_json": json.dumps(dietary.excluded_ingredients),
            "preferred_cuisines_json": json.dumps(dietary.preferred_cuisines),
            "preferred_meal_categories_json": json.dumps([]),
            "nutrition_goals_json": json.dumps([]),
            "meal_frequency": dietary.meal_frequency,
            "disclaimer_acknowledged": 0,  # Strictly False by default
            "created_at": now_iso,
            "updated_at": now_iso,
        }

        self._repo.create_profile(profile_dict)
        return self._row_to_profile(profile_dict)

    def update_profile(
        self,
        update_req: UpdateProfileRequest,
        profile_id: str = DEFAULT_PROFILE_ID,
    ) -> UserNutritionProfile:
        """Updates nutrition targets, dietary constraints, or disclaimer status."""
        # Ensure profile exists
        self.get_or_create_profile(profile_id)

        now_iso = datetime.now(timezone.utc).isoformat()
        updates: Dict[str, Any] = {"updated_at": now_iso}

        if update_req.targets is not None:
            t = update_req.targets
            updates["calories_target"] = t.calories_kcal
            updates["protein_target_g"] = t.protein_g
            updates["carbs_target_g"] = t.carbohydrates_g
            updates["fat_target_g"] = t.fat_g
            updates["fiber_target_g"] = t.fiber_g
            updates["sodium_target_mg"] = t.sodium_mg

        if update_req.dietary is not None:
            d = update_req.dietary
            updates["is_vegetarian"] = int(d.is_vegetarian)
            updates["is_vegan"] = int(d.is_vegan)
            updates["is_gluten_free"] = int(d.is_gluten_free)
            updates["is_dairy_free"] = int(d.is_dairy_free)
            updates["is_nut_free"] = int(d.is_nut_free)
            updates["excluded_ingredients_json"] = json.dumps(d.excluded_ingredients)
            updates["preferred_cuisines_json"] = json.dumps(d.preferred_cuisines)
            updates["meal_frequency"] = d.meal_frequency

        if update_req.preferred_meal_categories is not None:
            updates["preferred_meal_categories_json"] = json.dumps(update_req.preferred_meal_categories)

        if update_req.nutrition_goals is not None:
            updates["nutrition_goals_json"] = json.dumps(update_req.nutrition_goals)

        if update_req.disclaimer_acknowledged is not None:
            updates["disclaimer_acknowledged"] = int(update_req.disclaimer_acknowledged)

        updated_row = self._repo.update_profile(profile_id, updates)
        if not updated_row:
            raise RuntimeError(f"Failed to update profile {profile_id}")

        return self._row_to_profile(updated_row)

    def acknowledge_disclaimer(self, profile_id: str = DEFAULT_PROFILE_ID) -> UserNutritionProfile:
        """Sets disclaimer_acknowledged to True upon explicit user confirmation."""
        return self.update_profile(
            UpdateProfileRequest(disclaimer_acknowledged=True),
            profile_id=profile_id,
        )

    def _row_to_profile(self, r: Dict[str, Any]) -> UserNutritionProfile:
        """Helper to map SQLite row to typed UserNutritionProfile."""
        targets = NutritionTargets(
            calories_kcal=float(r["calories_target"]),
            protein_g=float(r["protein_target_g"]),
            carbohydrates_g=float(r["carbs_target_g"]),
            fat_g=float(r["fat_target_g"]),
            fiber_g=float(r["fiber_target_g"]) if r["fiber_target_g"] is not None else None,
            sodium_mg=float(r["sodium_target_mg"]) if r["sodium_target_mg"] is not None else None,
        )

        try:
            ex_ing = json.loads(r.get("excluded_ingredients_json") or "[]")
        except Exception:
            ex_ing = []

        try:
            pref_cuis = json.loads(r.get("preferred_cuisines_json") or "[]")
        except Exception:
            pref_cuis = []

        dietary = DietaryPreferences(
            is_vegetarian=bool(r.get("is_vegetarian", 0)),
            is_vegan=bool(r.get("is_vegan", 0)),
            is_gluten_free=bool(r.get("is_gluten_free", 0)),
            is_dairy_free=bool(r.get("is_dairy_free", 0)),
            is_nut_free=bool(r.get("is_nut_free", 0)),
            excluded_ingredients=ex_ing,
            preferred_cuisines=pref_cuis,
            meal_frequency=r.get("meal_frequency", 3),
        )

        try:
            pref_cats = json.loads(r.get("preferred_meal_categories_json") or "[]")
            if not isinstance(pref_cats, list):
                pref_cats = []
        except Exception:
            pref_cats = []

        try:
            nut_goals = json.loads(r.get("nutrition_goals_json") or "[]")
            if not isinstance(nut_goals, list):
                nut_goals = []
        except Exception:
            nut_goals = []

        return UserNutritionProfile(
            profile_id=r["profile_id"],
            created_at=r["created_at"],
            updated_at=r["updated_at"],
            targets=targets,
            dietary=dietary,
            preferred_meal_categories=pref_cats,
            nutrition_goals=nut_goals,
            disclaimer_acknowledged=bool(r.get("disclaimer_acknowledged", 0)),
        )

    # -----------------------------------------------------------------------
    # Meal Logging & Consumption Tracking
    # -----------------------------------------------------------------------

    def log_meal(
        self,
        request: LogMealRequest,
        profile_id: str = DEFAULT_PROFILE_ID,
    ) -> LoggedMealRecord:
        """
        Records a consumed meal in the database with portion-scaled nutrition.
        Validates food_id against catalog.
        """
        # Ensure profile exists
        self.get_or_create_profile(profile_id)

        # Calculate portioned nutrients from authoritative catalog
        nutrients, dish_name, ref_portion_g, prov, _ = self._calculator.calculate_portion_nutrients(
            request.food_id,
            request.consumed_weight_g,
        )

        log_id = f"log_{uuid.uuid4().hex[:12]}"
        now_iso = datetime.now(timezone.utc).isoformat()
        consumed_at = normalize_timestamp_to_utc(request.consumed_at or now_iso)

        log_data = {
            "log_id": log_id,
            "profile_id": profile_id,
            "food_id": request.food_id,
            "dish_name": dish_name,
            "meal_category": request.meal_category,
            "consumed_weight_g": request.consumed_weight_g,
            "reference_portion_g": ref_portion_g,
            "consumed_at": consumed_at,
            "notes": request.notes,
            "calories_kcal": nutrients.calories_kcal,
            "protein_g": nutrients.protein_g,
            "carbohydrates_g": nutrients.carbohydrates_g,
            "fat_g": nutrients.fat_g,
            "fiber_g": nutrients.fiber_g,
            "sodium_mg": nutrients.sodium_mg,
            "nutrition_provenance": prov,
            "plan_id": request.plan_id,
            "slot_id": request.slot_id,
            "created_at": now_iso,
            "updated_at": now_iso,
        }

        self._repo.create_meal_log(log_data)
        return self._row_to_meal_record(log_data)

    def get_daily_logs(
        self,
        date_str: str,
        profile_id: str = DEFAULT_PROFILE_ID,
    ) -> DailyLogsResponse:
        """
        Retrieves all meals logged for a given date (YYYY-MM-DD), along with
        aggregated nutrient totals and progress against profile targets.
        """
        profile = self.get_or_create_profile(profile_id)
        raw_logs = self._repo.get_meal_logs_for_date(profile_id, date_str)
        logs = [self._row_to_meal_record(r) for r in raw_logs]

        # Aggregate nutrients
        nutrients_list = [l.nutrients for l in logs]
        consumed_totals, incomplete_nutrients = self._calculator.aggregate_nutrients(nutrients_list)

        # Meal distribution
        meal_distribution: Dict[str, DailyNutrientValues] = {}
        for cat in ["breakfast", "lunch", "snack", "dinner"]:
            cat_nutrients = [l.nutrients for l in logs if l.meal_category == cat]
            if cat_nutrients:
                cat_tot, _ = self._calculator.aggregate_nutrients(cat_nutrients)
                meal_distribution[cat] = cat_tot
            else:
                meal_distribution[cat] = DailyNutrientValues(
                    calories_kcal=0.0,
                    protein_g=0.0,
                    carbohydrates_g=0.0,
                    fat_g=0.0,
                    fiber_g=0.0,
                    sodium_mg=0.0,
                )

        # Calculate progress against targets
        target_progress = self._calculator.calculate_target_progress(
            consumed_totals,
            profile.targets,
        )

        daily_summary = DailyNutrientSummary(
            consumed_totals=consumed_totals,
            target_progress=target_progress,
            meal_distribution=meal_distribution,
            incomplete_nutrients=incomplete_nutrients,
        )

        return DailyLogsResponse(
            date=date_str,
            total_meals_logged=len(logs),
            logs=logs,
            daily_summary=daily_summary,
        )

    def update_meal_log(
        self,
        log_id: str,
        request: UpdateMealLogRequest,
        profile_id: str = DEFAULT_PROFILE_ID,
    ) -> LoggedMealRecord:
        """Updates portion weight, category, timestamp, or notes of an existing log."""
        existing = self._repo.get_meal_log(log_id, profile_id)
        if not existing:
            raise KeyError(f"Meal log '{log_id}' not found for profile '{profile_id}'")

        updates: Dict[str, Any] = {
            "updated_at": datetime.now(timezone.utc).isoformat(),
        }

        if request.meal_category is not None:
            updates["meal_category"] = request.meal_category

        if request.consumed_at is not None:
            updates["consumed_at"] = normalize_timestamp_to_utc(request.consumed_at)

        if request.notes is not None:
            updates["notes"] = request.notes

        if request.plan_id is not None:
            updates["plan_id"] = request.plan_id

        if request.slot_id is not None:
            updates["slot_id"] = request.slot_id

        # If portion weight changed, recalculate nutrients
        if request.consumed_weight_g is not None and request.consumed_weight_g != existing["consumed_weight_g"]:
            nutrients, _, _, prov, _ = self._calculator.calculate_portion_nutrients(
                existing["food_id"],
                request.consumed_weight_g,
            )
            updates["consumed_weight_g"] = request.consumed_weight_g
            updates["calories_kcal"] = nutrients.calories_kcal
            updates["protein_g"] = nutrients.protein_g
            updates["carbohydrates_g"] = nutrients.carbohydrates_g
            updates["fat_g"] = nutrients.fat_g
            updates["fiber_g"] = nutrients.fiber_g
            updates["sodium_mg"] = nutrients.sodium_mg
            updates["nutrition_provenance"] = prov

        updated_row = self._repo.update_meal_log(log_id, profile_id, updates)
        if not updated_row:
            raise RuntimeError(f"Failed to update meal log {log_id}")

        return self._row_to_meal_record(updated_row)

    def delete_meal_log(self, log_id: str, profile_id: str = DEFAULT_PROFILE_ID) -> bool:
        """Deletes a specific meal log record."""
        return self._repo.delete_meal_log(log_id, profile_id)

    def get_meal_history(
        self,
        profile_id: str = DEFAULT_PROFILE_ID,
        start_date: Optional[str] = None,
        end_date: Optional[str] = None,
        meal_category: Optional[str] = None,
        query: Optional[str] = None,
        tz_identifier: str = "Asia/Kolkata",
        limit: int = 50,
        offset: int = 0,
    ) -> MealHistoryResponse:
        """
        Retrieves paginated meal history with IANA timezone-aware local date conversions.
        """
        # Ensure profile exists
        self.get_or_create_profile(profile_id)

        # Validate category if provided
        valid_cat = None
        if meal_category and meal_category.strip().lower() != "all":
            c = meal_category.strip().lower()
            if c not in SUPPORTED_MEAL_CATEGORIES:
                raise ValueError(
                    f"Invalid meal category '{meal_category}'. Supported: {sorted(SUPPORTED_MEAL_CATEGORIES)}"
                )
            valid_cat = c

        # Convert local dates to UTC half-open interval [start_utc, end_utc)
        start_utc, end_utc = parse_local_date_bounds_to_utc(start_date, end_date, tz_identifier)

        # Clamp and validate pagination
        if limit < 1 or limit > 200:
            raise ValueError("limit must be between 1 and 200")
        if offset < 0:
            raise ValueError("offset must be non-negative")

        total_count = self._repo.count_meal_history(
            profile_id=profile_id,
            start_utc=start_utc,
            end_utc=end_utc,
            category=valid_cat,
            query=query,
        )

        raw_items = self._repo.get_meal_history(
            profile_id=profile_id,
            start_utc=start_utc,
            end_utc=end_utc,
            category=valid_cat,
            query=query,
            limit=limit,
            offset=offset,
        )

        items = [self._row_to_meal_record(r) for r in raw_items]
        has_more = (offset + len(items)) < total_count

        return MealHistoryResponse(
            total_count=total_count,
            limit=limit,
            offset=offset,
            has_more=has_more,
            timezone=tz_identifier,
            start_date=start_date.strip() if start_date else None,
            end_date=end_date.strip() if end_date else None,
            meal_category=valid_cat,
            query=query.strip() if query else None,
            items=items,
        )

    def get_daily_analytics(
        self,
        profile_id: str = DEFAULT_PROFILE_ID,
        date: Optional[str] = None,
        tz_identifier: str = "Asia/Kolkata",
    ) -> DailyAnalyticsResponse:
        """
        Calculates comprehensive daily nutrition analytics for a local calendar day.
        Source of truth: actual persisted meal_logs within local day's half-open interval.
        Planned meals are strictly excluded.
        """
        # Validate timezone
        try:
            tz = ZoneInfo(tz_identifier)
        except Exception as e:
            raise ValueError(f"Invalid IANA timezone identifier '{tz_identifier}': {e}")

        # Resolve and validate local calendar date
        if date is None or not date.strip():
            date_str = datetime.now(tz).strftime("%Y-%m-%d")
        else:
            date_str = date.strip()

        try:
            parsed_date = datetime.strptime(date_str, "%Y-%m-%d").date()
        except ValueError:
            raise ValueError(f"Invalid date '{date}'. Expected valid YYYY-MM-DD.")

        # Ensure user profile exists
        profile = self.get_or_create_profile(profile_id)
        targets = profile.targets

        # Compute exact local midnight bounds converted independently to UTC
        start_utc, end_utc = parse_local_date_bounds_to_utc(date_str, date_str, tz_identifier)

        # Retrieve actual meal logs
        rows = self._repo.get_meal_logs_in_interval(profile_id, start_utc, end_utc)

        # If no meals logged
        if not rows:
            return DailyAnalyticsResponse(
                success=True,
                date=date_str,
                timezone=tz_identifier,
                day_status="no_data",
                logged_meal_count=0,
                nutrients=DailyNutrientTotals(),
                targets=targets,
                remaining=DailyNutrientRemaining(),
                progress={
                    "calories_kcal": None,
                    "protein_g": None,
                    "carbohydrates_g": None,
                    "fat_g": None,
                    "fiber_g": None,
                    "sodium_mg": None,
                },
                meal_distribution=MealCategoryDistribution(is_overall_complete=True),
                provenance_summary=ProvenanceSummary(),
                data_completeness=DataCompletenessSummary(
                    is_calories_complete=True,
                    is_protein_complete=True,
                    is_carbs_complete=True,
                    is_fat_complete=True,
                    is_fiber_complete=True,
                    is_sodium_complete=True,
                    missing_nutrients=[],
                    status_description="No meal logs for this day",
                ),
            )

        # Meals exist - calculate aggregations
        logged_meal_count = len(rows)
        expected_categories = (
            {"breakfast", "lunch", "dinner"}
            if profile.dietary.meal_frequency == 3
            else {"breakfast", "lunch", "snack", "dinner"}
        )
        logged_categories = {r["meal_category"] for r in rows}
        day_status = "logged" if expected_categories.issubset(logged_categories) else "partial"

        # Nutrient accumulators
        total_cal = 0.0
        total_prot = 0.0
        total_carb = 0.0
        total_fat = 0.0
        fiber_vals: List[float] = []
        sodium_vals: List[float] = []

        is_cal_comp = True
        is_prot_comp = True
        is_carb_comp = True
        is_fat_comp = True
        is_fib_comp = True
        is_sod_comp = True
        missing_nutrients: List[str] = []
        incomplete_count = 0

        verified_count = 0
        estimated_count = 0

        category_counts: Dict[str, int] = {"breakfast": 0, "lunch": 0, "snack": 0, "dinner": 0}
        category_cals: Dict[str, float] = {"breakfast": 0.0, "lunch": 0.0, "snack": 0.0, "dinner": 0.0}

        for r in rows:
            c = r.get("calories_kcal")
            if c is not None:
                total_cal += float(c)
            else:
                is_cal_comp = False

            p = r.get("protein_g")
            if p is not None:
                total_prot += float(p)
            else:
                is_prot_comp = False

            cb = r.get("carbohydrates_g")
            if cb is not None:
                total_carb += float(cb)
            else:
                is_carb_comp = False

            f = r.get("fat_g")
            if f is not None:
                total_fat += float(f)
            else:
                is_fat_comp = False

            fib = r.get("fiber_g")
            if fib is not None:
                fiber_vals.append(float(fib))
            else:
                is_fib_comp = False

            sod = r.get("sodium_mg")
            if sod is not None:
                sodium_vals.append(float(sod))
            else:
                is_sod_comp = False

            if fib is None or sod is None:
                incomplete_count += 1

            prov = r.get("nutrition_provenance", "estimated_reference_match")
            if prov == "verified_reference_match":
                verified_count += 1
            else:
                estimated_count += 1

            cat = r.get("meal_category")
            if cat in category_counts:
                category_counts[cat] += 1
                if c is not None:
                    category_cals[cat] += float(c)

        if not is_fib_comp:
            missing_nutrients.append("fiber")
        if not is_sod_comp:
            missing_nutrients.append("sodium")
        if not is_cal_comp:
            missing_nutrients.append("calories")

        status_desc = (
            f"Incomplete data: missing {', '.join(missing_nutrients)} across {incomplete_count} meal(s)"
            if missing_nutrients
            else "Complete nutrient data"
        )

        consumed_fib = round(sum(fiber_vals), 2) if fiber_vals else None
        consumed_sod = round(sum(sodium_vals), 1) if sodium_vals else None

        nutrients = DailyNutrientTotals(
            calories_kcal=round(total_cal, 1) if is_cal_comp else None,
            protein_g=round(total_prot, 2) if is_prot_comp else None,
            carbohydrates_g=round(total_carb, 2) if is_carb_comp else None,
            fat_g=round(total_fat, 2) if is_fat_comp else None,
            fiber_g=consumed_fib,
            sodium_mg=consumed_sod,
        )

        # Remaining & Progress (calculated only when consumed value is complete and target is defined)
        progress: Dict[str, Optional[TargetProgress]] = {}
        remaining = DailyNutrientRemaining()

        eval_pairs = [
            ("calories_kcal", targets.calories_kcal, nutrients.calories_kcal, is_cal_comp, 1),
            ("protein_g", targets.protein_g, nutrients.protein_g, is_prot_comp, 2),
            ("carbohydrates_g", targets.carbohydrates_g, nutrients.carbohydrates_g, is_carb_comp, 2),
            ("fat_g", targets.fat_g, nutrients.fat_g, is_fat_comp, 2),
            ("fiber_g", targets.fiber_g, nutrients.fiber_g, is_fib_comp, 2),
            ("sodium_mg", targets.sodium_mg, nutrients.sodium_mg, is_sod_comp, 1),
        ]

        for field, target_v, consumed_v, is_comp, prec in eval_pairs:
            if not is_comp or consumed_v is None or target_v is None:
                progress[field] = None
                setattr(remaining, field, None)
                continue

            rem_val = round(target_v - consumed_v, prec)
            setattr(remaining, field, rem_val)

            if target_v <= 0.0:
                progress[field] = TargetProgress(
                    target_value=round(target_v, prec),
                    consumed_value=round(consumed_v, prec),
                    remaining_value=rem_val,
                    progress_pct=None,
                    is_exceeded=consumed_v > target_v,
                    surplus_value=round(max(0.0, consumed_v - target_v), prec),
                )
            else:
                progress_pct = round((consumed_v / target_v) * 100.0, 1)
                is_exceeded = consumed_v > target_v
                surplus = round(max(0.0, consumed_v - target_v), prec)
                progress[field] = TargetProgress(
                    target_value=round(target_v, prec),
                    consumed_value=round(consumed_v, prec),
                    remaining_value=rem_val,
                    progress_pct=progress_pct,
                    is_exceeded=is_exceeded,
                    surplus_value=surplus,
                )

        # Meal Category Distribution
        can_compute_percentages = is_cal_comp and total_cal > 0.0
        distribution_items: Dict[str, CategoryDistributionItem] = {}
        for cat in ["breakfast", "lunch", "snack", "dinner"]:
            count = category_counts[cat]
            cals = round(category_cals[cat], 1)
            pct = round((cals / total_cal) * 100.0, 1) if can_compute_percentages else None
            distribution_items[cat] = CategoryDistributionItem(
                logged_meal_count=count,
                calories_kcal=cals,
                calorie_percentage=pct,
                is_complete=is_cal_comp,
            )

        meal_dist = MealCategoryDistribution(
            breakfast=distribution_items["breakfast"],
            lunch=distribution_items["lunch"],
            snack=distribution_items["snack"],
            dinner=distribution_items["dinner"],
            is_overall_complete=is_cal_comp,
        )

        provenance = ProvenanceSummary(
            total_logged_meals=logged_meal_count,
            verified_reference_count=verified_count,
            estimated_reference_count=estimated_count,
            incomplete_nutrient_record_count=incomplete_count,
        )

        completeness = DataCompletenessSummary(
            is_calories_complete=is_cal_comp,
            is_protein_complete=is_prot_comp,
            is_carbs_complete=is_carb_comp,
            is_fat_complete=is_fat_comp,
            is_fiber_complete=is_fib_comp,
            is_sodium_complete=is_sod_comp,
            missing_nutrients=missing_nutrients,
            status_description=status_desc,
        )

        return DailyAnalyticsResponse(
            success=True,
            date=date_str,
            timezone=tz_identifier,
            day_status=day_status,
            logged_meal_count=logged_meal_count,
            nutrients=nutrients,
            targets=targets,
            remaining=remaining,
            progress=progress,
            meal_distribution=meal_dist,
            provenance_summary=provenance,
            data_completeness=completeness,
        )

    def get_weekly_analytics(
        self,
        profile_id: str = DEFAULT_PROFILE_ID,
        end_date: Optional[str] = None,
        days: int = 7,
        tz_identifier: str = "Asia/Kolkata",
    ) -> WeeklyAnalyticsResponse:
        """
        Calculates multi-day / weekly nutrition analytics across consecutive calendar days.
        Days are computed independently and returned in strict chronological order.
        Logged-day averages strictly exclude no_data days and days with incomplete nutrient data.
        Planned meals are strictly excluded.
        """
        # Validate timezone
        try:
            tz = ZoneInfo(tz_identifier)
        except Exception as e:
            raise ValueError(f"Invalid IANA timezone identifier '{tz_identifier}': {e}")

        # Validate days
        if days < 1 or days > 31:
            raise ValueError("days parameter must be between 1 and 31")

        # Resolve end_date
        if end_date is None or not end_date.strip():
            end_dt = datetime.now(tz).date()
        else:
            try:
                end_dt = datetime.strptime(end_date.strip(), "%Y-%m-%d").date()
            except ValueError:
                raise ValueError(f"Invalid end_date '{end_date}'. Expected valid YYYY-MM-DD.")

        # Compute start_date (days consecutive calendar days ending on end_dt)
        start_dt = end_dt - timedelta(days=days - 1)
        profile = self.get_or_create_profile(profile_id)

        # Generate each day's analytics in chronological order
        daily_breakdown: List[DailyAnalyticsResponse] = []
        cur_dt = start_dt
        while cur_dt <= end_dt:
            day_str = cur_dt.strftime("%Y-%m-%d")
            day_analytics = self.get_daily_analytics(
                profile_id=profile_id,
                date=day_str,
                tz_identifier=tz_identifier,
            )
            daily_breakdown.append(day_analytics)
            cur_dt += timedelta(days=1)

        # Compute summary counts
        days_with_data = sum(1 for d in daily_breakdown if d.day_status != "no_data")
        days_with_partial_data = sum(1 for d in daily_breakdown if d.day_status == "partial")
        days_without_data = sum(1 for d in daily_breakdown if d.day_status == "no_data")

        # Provenance summary across the week
        total_logged = sum(d.provenance_summary.total_logged_meals for d in daily_breakdown)
        verified_tot = sum(d.provenance_summary.verified_reference_count for d in daily_breakdown)
        estimated_tot = sum(d.provenance_summary.estimated_reference_count for d in daily_breakdown)
        incomplete_tot = sum(d.provenance_summary.incomplete_nutrient_record_count for d in daily_breakdown)
        week_provenance = ProvenanceSummary(
            total_logged_meals=total_logged,
            verified_reference_count=verified_tot,
            estimated_reference_count=estimated_tot,
            incomplete_nutrient_record_count=incomplete_tot,
        )

        complete_nutrient_days_count = sum(
            1 for d in daily_breakdown
            if d.day_status != "no_data"
            and d.data_completeness.is_calories_complete
            and d.data_completeness.is_protein_complete
            and d.data_completeness.is_carbs_complete
            and d.data_completeness.is_fat_complete
            and d.data_completeness.is_fiber_complete
            and d.data_completeness.is_sodium_complete
        )

        week_completeness = WeeklyCompletenessSummary(
            total_days=days,
            days_with_data=days_with_data,
            days_with_partial_data=days_with_partial_data,
            days_without_data=days_without_data,
            complete_nutrient_days_count=complete_nutrient_days_count,
            provenance_summary=week_provenance,
        )

        # Weekly logged-day averages calculation
        def _compute_avg(nutrient_name: str, completeness_attr: str, prec: int) -> NutrientAverageMetric:
            included_sum = 0.0
            included_count = 0
            excl_no_data = 0
            excl_incomplete = 0

            for d in daily_breakdown:
                if d.day_status == "no_data":
                    excl_no_data += 1
                else:
                    is_complete = getattr(d.data_completeness, completeness_attr)
                    val = getattr(d.nutrients, nutrient_name)
                    if is_complete and val is not None:
                        included_sum += val
                        included_count += 1
                    else:
                        excl_incomplete += 1

            if included_count > 0:
                avg_val = round(included_sum / included_count, prec)
                is_elig = True
                explanation = f"Average based on {included_count} complete logged day{'s' if included_count != 1 else ''}."
            else:
                avg_val = None
                is_elig = False
                explanation = "No eligible days with complete data for this nutrient."

            return NutrientAverageMetric(
                average_value=avg_val,
                included_days_count=included_count,
                excluded_no_data_days_count=excl_no_data,
                excluded_incomplete_days_count=excl_incomplete,
                is_eligible=is_elig,
                explanation=explanation,
            )

        averages = WeeklyNutrientAverages(
            calories_kcal=_compute_avg("calories_kcal", "is_calories_complete", 1),
            protein_g=_compute_avg("protein_g", "is_protein_complete", 1),
            carbohydrates_g=_compute_avg("carbohydrates_g", "is_carbs_complete", 1),
            fat_g=_compute_avg("fat_g", "is_fat_complete", 1),
            fiber_g=_compute_avg("fiber_g", "is_fiber_complete", 1),
            sodium_mg=_compute_avg("sodium_mg", "is_sodium_complete", 1),
        )

        now_iso = datetime.now(timezone.utc).isoformat()

        return WeeklyAnalyticsResponse(
            success=True,
            start_date=start_dt.strftime("%Y-%m-%d"),
            end_date=end_dt.strftime("%Y-%m-%d"),
            timezone=tz_identifier,
            daily_breakdown=daily_breakdown,
            days_with_data=days_with_data,
            days_with_partial_data=days_with_partial_data,
            days_without_data=days_without_data,
            averages=averages,
            targets=profile.targets,
            data_completeness=week_completeness,
            generated_at=now_iso,
        )

    def _row_to_meal_record(self, r: Dict[str, Any]) -> LoggedMealRecord:
        """Helper to map SQLite row to typed LoggedMealRecord."""
        nutrients = DailyNutrientValues(
            calories_kcal=float(r["calories_kcal"]),
            protein_g=float(r["protein_g"]),
            carbohydrates_g=float(r["carbohydrates_g"]),
            fat_g=float(r["fat_g"]),
            fiber_g=float(r["fiber_g"]) if r["fiber_g"] is not None else None,
            sodium_mg=float(r["sodium_mg"]) if r["sodium_mg"] is not None else None,
        )

        return LoggedMealRecord(
            log_id=r["log_id"],
            profile_id=r["profile_id"],
            food_id=r["food_id"],
            dish_name=r["dish_name"],
            meal_category=r["meal_category"],
            consumed_weight_g=float(r["consumed_weight_g"]),
            reference_portion_g=float(r["reference_portion_g"]),
            consumed_at=r["consumed_at"],
            nutrients=nutrients,
            nutrition_provenance=r["nutrition_provenance"],
            notes=r.get("notes"),
            plan_id=r.get("plan_id"),
            slot_id=r.get("slot_id"),
            created_at=r["created_at"],
            updated_at=r["updated_at"],
        )

    # -----------------------------------------------------------------------
    # Phase 5E Stage 5: Saved Plan & Meal Progress Insights
    # -----------------------------------------------------------------------

    def get_saved_plans_progress(
        self,
        profile_id: str = DEFAULT_PROFILE_ID,
    ) -> PlansProgressResponse:
        """
        Retrieves high-level progress summaries for all saved meal plans.
        Calculates eligible slot counts, explicitly linked logged meals, and completion status.
        """
        self.get_or_create_profile(profile_id)
        raw_plans = self._repo.list_saved_meal_plans(profile_id)
        summaries: List[PlanProgressSummary] = []

        for p in raw_plans:
            try:
                plan_dict = json.loads(p["plan_data_json"])
                plan = MealPlanResponse(**plan_dict)
            except Exception as e:
                logger.warning("Could not deserialize saved plan '%s': %s", p["plan_id"], e)
                continue

            all_slots = [slot for day in plan.days for slot in day.slots]
            eligible_slots = [slot for slot in all_slots if slot.dish is not None]

            # Query explicitly linked meal logs
            linked_logs = self._repo.get_meal_logs_for_plan(profile_id, plan.plan_id)
            linked_slot_ids = {l["slot_id"] for l in linked_logs if l.get("slot_id")}

            linked_slots_count = sum(1 for slot in eligible_slots if slot.slot_id in linked_slot_ids)
            unlinked_slots_count = len(eligible_slots) - linked_slots_count

            # Determine completion status
            if len(eligible_slots) == 0:
                status: PlanCompletionStatus = "unavailable"
                completion_pct: Optional[float] = None
            elif linked_slots_count == 0:
                status = "not_started"
                completion_pct = 0.0
            elif linked_slots_count == len(eligible_slots):
                status = "completed"
                completion_pct = 100.0
            else:
                status = "in_progress"
                completion_pct = round((linked_slots_count / len(eligible_slots)) * 100.0, 1)

            # Planned vs Logged Nutrition Summary
            if linked_slots_count > 0:
                logged_records = [self._row_to_meal_record(r) for r in linked_logs]
                logged_summary, _ = self._calculator.aggregate_nutrients([r.nutrients for r in logged_records])
                is_comp_avail = True
            else:
                logged_summary = None
                is_comp_avail = False

            # Factual, non-judgmental observations
            obs: List[str] = [
                f"Plan '{plan.plan_name}' contains {len(all_slots)} planned slots across {len(plan.days)} days.",
            ]
            if status == "completed":
                obs.append("All eligible planned slots have been explicitly logged as consumed.")
            elif status == "in_progress":
                obs.append(f"{linked_slots_count} of {len(eligible_slots)} eligible slots logged ({completion_pct}%).")
            elif status == "not_started":
                obs.append("No meals from this plan have been logged yet.")
            elif status == "unavailable":
                obs.append("Plan completion unavailable: no eligible dish slots in plan.")

            if is_comp_avail:
                obs.append(f"Nutrition comparison is available for {linked_slots_count} explicitly linked slots.")

            summaries.append(
                PlanProgressSummary(
                    plan_id=plan.plan_id,
                    plan_name=plan.plan_name,
                    planning_period=plan.planning_period,
                    created_at=p["created_at"],
                    total_days=len(plan.days),
                    total_slots=len(all_slots),
                    eligible_slots_count=len(eligible_slots),
                    linked_slots_count=linked_slots_count,
                    unlinked_slots_count=unlinked_slots_count,
                    completion_status=status,
                    completion_percentage=completion_pct,
                    planned_nutrition_summary=plan.plan_nutrition_summary,
                    logged_nutrition_summary=logged_summary,
                    is_comparison_available=is_comp_avail,
                    observations=obs,
                )
            )

        return PlansProgressResponse(
            total_plans=len(summaries),
            plans=summaries,
        )

    def get_plan_progress_detail(
        self,
        plan_id: str,
        profile_id: str = DEFAULT_PROFILE_ID,
    ) -> PlanDetailProgressResponse:
        """
        Retrieves detailed progress breakdown and slot-by-slot nutrient comparisons
        for an individual saved meal plan.
        """
        self.get_or_create_profile(profile_id)
        p = self._repo.get_saved_meal_plan(plan_id, profile_id)
        if not p:
            raise KeyError(f"Saved meal plan '{plan_id}' not found for profile '{profile_id}'")

        try:
            plan_dict = json.loads(p["plan_data_json"])
            plan = MealPlanResponse(**plan_dict)
        except Exception as e:
            raise RuntimeError(f"Failed to parse saved plan data for '{plan_id}': {e}")

        all_slots = [slot for day in plan.days for slot in day.slots]
        eligible_slots = [slot for slot in all_slots if slot.dish is not None]

        # Query explicitly linked meal logs
        linked_logs = self._repo.get_meal_logs_for_plan(profile_id, plan_id)
        logs_by_slot: Dict[str, Dict[str, Any]] = {
            l["slot_id"]: l for l in linked_logs if l.get("slot_id")
        }

        linked_slots_count = sum(1 for slot in eligible_slots if slot.slot_id in logs_by_slot)
        unlinked_slots_count = len(eligible_slots) - linked_slots_count

        if len(eligible_slots) == 0:
            status: PlanCompletionStatus = "unavailable"
            completion_pct = None
        elif linked_slots_count == 0:
            status = "not_started"
            completion_pct = 0.0
        elif linked_slots_count == len(eligible_slots):
            status = "completed"
            completion_pct = 100.0
        else:
            status = "in_progress"
            completion_pct = round((linked_slots_count / len(eligible_slots)) * 100.0, 1)

        daily_breakdown: List[DayPlanProgress] = []

        for day in plan.days:
            slot_comps: List[SlotNutrientComparison] = []
            day_linked_nutrients: List[DailyNutrientValues] = []

            for slot in day.slots:
                is_eligible = (slot.dish is not None)
                linked_raw = logs_by_slot.get(slot.slot_id)

                if linked_raw and is_eligible:
                    log_rec = self._row_to_meal_record(linked_raw)
                    logged_nut = log_rec.nutrients
                    day_linked_nutrients.append(logged_nut)
                    planned_nut = slot.dish.nutrients

                    diff = NutrientDifferenceValues(
                        calories_kcal=round(logged_nut.calories_kcal - planned_nut.calories_kcal, 1),
                        protein_g=round(logged_nut.protein_g - planned_nut.protein_g, 1),
                        carbohydrates_g=round(logged_nut.carbohydrates_g - planned_nut.carbohydrates_g, 1),
                        fat_g=round(logged_nut.fat_g - planned_nut.fat_g, 1),
                        fiber_g=(
                            round(logged_nut.fiber_g - planned_nut.fiber_g, 1)
                            if (logged_nut.fiber_g is not None and planned_nut.fiber_g is not None)
                            else None
                        ),
                        sodium_mg=(
                            round(logged_nut.sodium_mg - planned_nut.sodium_mg, 1)
                            if (logged_nut.sodium_mg is not None and planned_nut.sodium_mg is not None)
                            else None
                        ),
                    )
                    slot_comps.append(
                        SlotNutrientComparison(
                            slot_id=slot.slot_id,
                            day_number=slot.day_number,
                            meal_category=slot.meal_category,
                            food_id=slot.dish.food_id,
                            dish_name=slot.dish.name,
                            portion_weight_g=slot.dish.portion_weight_g,
                            is_eligible=True,
                            is_linked=True,
                            linked_log_id=log_rec.log_id,
                            planned_nutrients=planned_nut,
                            logged_nutrients=logged_nut,
                            nutrient_differences=diff,
                            is_comparison_available=True,
                            status_note="Logged as consumed",
                        )
                    )
                else:
                    slot_comps.append(
                        SlotNutrientComparison(
                            slot_id=slot.slot_id,
                            day_number=slot.day_number,
                            meal_category=slot.meal_category,
                            food_id=slot.dish.food_id if slot.dish else None,
                            dish_name=slot.dish.name if slot.dish else None,
                            portion_weight_g=slot.dish.portion_weight_g if slot.dish else None,
                            is_eligible=is_eligible,
                            is_linked=False,
                            linked_log_id=None,
                            planned_nutrients=slot.dish.nutrients if slot.dish else None,
                            logged_nutrients=None,
                            nutrient_differences=None,
                            is_comparison_available=False,
                            status_note="Not logged" if is_eligible else "No dish assigned",
                        )
                    )

            day_logged_totals: Optional[DailyNutrientValues] = None
            if day_linked_nutrients:
                day_logged_totals, _ = self._calculator.aggregate_nutrients(day_linked_nutrients)

            day_complete = all(sc.is_linked for sc in slot_comps if sc.is_eligible) if any(sc.is_eligible for sc in slot_comps) else False

            daily_breakdown.append(
                DayPlanProgress(
                    day_number=day.day_number,
                    slots=slot_comps,
                    planned_totals=day.total_nutrients,
                    logged_totals=day_logged_totals,
                    is_day_complete=day_complete,
                )
            )

        # Plan-level aggregated comparison
        if linked_slots_count > 0:
            all_logged_records = [self._row_to_meal_record(r) for r in linked_logs]
            logged_totals, _ = self._calculator.aggregate_nutrients([r.nutrients for r in all_logged_records])
            diff_totals = NutrientDifferenceValues(
                calories_kcal=round(logged_totals.calories_kcal - plan.plan_nutrition_summary.calories_kcal, 1),
                protein_g=round(logged_totals.protein_g - plan.plan_nutrition_summary.protein_g, 1),
                carbohydrates_g=round(logged_totals.carbohydrates_g - plan.plan_nutrition_summary.carbohydrates_g, 1),
                fat_g=round(logged_totals.fat_g - plan.plan_nutrition_summary.fat_g, 1),
                fiber_g=(
                    round(logged_totals.fiber_g - plan.plan_nutrition_summary.fiber_g, 1)
                    if (logged_totals.fiber_g is not None and plan.plan_nutrition_summary.fiber_g is not None)
                    else None
                ),
                sodium_mg=(
                    round(logged_totals.sodium_mg - plan.plan_nutrition_summary.sodium_mg, 1)
                    if (logged_totals.sodium_mg is not None and plan.plan_nutrition_summary.sodium_mg is not None)
                    else None
                ),
            )
            is_comp_avail = True
        else:
            logged_totals = None
            diff_totals = None
            is_comp_avail = False

        obs = [
            f"Plan '{plan.plan_name}' contains {len(all_slots)} planned slots across {len(plan.days)} days.",
            f"{linked_slots_count} of {len(eligible_slots)} eligible slots have been logged as consumed.",
        ]
        if status == "completed":
            obs.append("All planned slots for this meal plan have been explicitly confirmed.")
        elif status == "not_started":
            obs.append("No planned meals have been logged yet.")

        return PlanDetailProgressResponse(
            plan_id=plan.plan_id,
            plan_name=plan.plan_name,
            planning_period=plan.planning_period,
            created_at=p["created_at"],
            completion_status=status,
            completion_percentage=completion_pct,
            total_slots=len(all_slots),
            eligible_slots_count=len(eligible_slots),
            linked_slots_count=linked_slots_count,
            unlinked_slots_count=unlinked_slots_count,
            daily_breakdown=daily_breakdown,
            planned_totals=plan.plan_nutrition_summary,
            logged_totals=logged_totals,
            nutrient_differences=diff_totals,
            is_comparison_available=is_comp_avail,
            observations=obs,
        )

    def get_frequently_logged_foods(
        self,
        profile_id: str = DEFAULT_PROFILE_ID,
        period: str = "30d",
        limit: int = 10,
        tz_identifier: str = "Asia/Kolkata",
    ) -> FrequentFoodsResponse:
        """
        Identifies frequently logged dishes using stable canonical food_id groupings.
        Strictly excludes planned meals.
        """
        self.get_or_create_profile(profile_id)

        if period not in ("7d", "30d", "90d", "all"):
            raise ValueError(f"Invalid period '{period}'. Must be one of: 7d, 30d, 90d, all.")

        if limit < 1 or limit > 100:
            raise ValueError("Limit must be between 1 and 100.")

        try:
            tz = ZoneInfo(tz_identifier)
        except Exception as e:
            raise ValueError(f"Invalid IANA timezone identifier '{tz_identifier}': {e}")

        now_local = datetime.now(tz)
        today_date = now_local.date()

        if period == "all":
            start_utc = None
            end_utc = None
            start_date_str = None
            end_date_str = today_date.isoformat()
            logs = self._repo.get_all_meal_logs_for_profile(profile_id)
        else:
            days_map = {"7d": 7, "30d": 30, "90d": 90}
            num_days = days_map[period]
            start_date = today_date - timedelta(days=num_days - 1)
            start_local_dt = datetime(start_date.year, start_date.month, start_date.day, 0, 0, 0, tzinfo=tz)
            end_local_dt = datetime(today_date.year, today_date.month, today_date.day, 0, 0, 0, tzinfo=tz) + timedelta(days=1)
            start_utc = start_local_dt.astimezone(timezone.utc).isoformat()
            end_utc = end_local_dt.astimezone(timezone.utc).isoformat()
            start_date_str = start_date.isoformat()
            end_date_str = today_date.isoformat()
            logs = self._repo.get_meal_logs_in_interval(profile_id, start_utc, end_utc)

        if not logs:
            return FrequentFoodsResponse(
                period=period,
                start_date=start_date_str,
                end_date=end_date_str,
                timezone=tz_identifier,
                total_unique_foods=0,
                total_logged_meals=0,
                items=[],
                observations=["No meal logs recorded for this period."],
            )

        # Group logs by food_id
        logs_by_food: Dict[str, List[Dict[str, Any]]] = {}
        for l in logs:
            fid = l["food_id"].strip().lower()
            logs_by_food.setdefault(fid, []).append(l)

        items: List[FrequentFoodItem] = []

        for fid, food_logs in logs_by_food.items():
            count = len(food_logs)
            first_log = food_logs[0]
            dish_name = first_log["dish_name"]
            prov = first_log["nutrition_provenance"]
            last_logged = max(l["consumed_at"] for l in food_logs)
            total_weight = sum(l["consumed_weight_g"] for l in food_logs)
            avg_weight = round(total_weight / count, 1)

            cal_sum = sum(l["calories_kcal"] for l in food_logs)
            prot_sum = sum(l["protein_g"] for l in food_logs)
            carb_sum = sum(l["carbohydrates_g"] for l in food_logs)
            fat_sum = sum(l["fat_g"] for l in food_logs)

            fiber_valid = [l["fiber_g"] for l in food_logs if l.get("fiber_g") is not None]
            fiber_avg = round(sum(fiber_valid) / count, 1) if len(fiber_valid) == count else None

            sodium_valid = [l["sodium_mg"] for l in food_logs if l.get("sodium_mg") is not None]
            sodium_avg = round(sum(sodium_valid) / count, 1) if len(sodium_valid) == count else None

            avg_nutrients = DailyNutrientValues(
                calories_kcal=round(cal_sum / count, 1),
                protein_g=round(prot_sum / count, 1),
                carbohydrates_g=round(carb_sum / count, 1),
                fat_g=round(fat_sum / count, 1),
                fiber_g=fiber_avg,
                sodium_mg=sodium_avg,
            )

            # Resolve catalog metadata
            cat_item = self._calculator._catalog_service._by_id.get(fid)
            cuisine = cat_item.get("cuisine") if cat_item else None
            category = cat_item.get("category") if cat_item else None

            items.append(
                FrequentFoodItem(
                    food_id=fid,
                    dish_name=dish_name,
                    logged_count=count,
                    last_logged_at=last_logged,
                    total_weight_g=round(total_weight, 1),
                    average_portion_g=avg_weight,
                    total_calories_kcal=round(cal_sum, 1),
                    average_calories_kcal=round(cal_sum / count, 1),
                    average_nutrients=avg_nutrients,
                    nutrition_provenance=prov,
                    cuisine=cuisine,
                    category=category,
                )
            )

        # Sort by logged_count DESC, then last_logged_at DESC
        items.sort(key=lambda x: (x.logged_count, x.last_logged_at), reverse=True)
        items = items[:limit]

        # Deterministic observations
        obs: List[str] = []
        if len(logs_by_food) < 3:
            obs.append("Limited logging history for this period. Frequency patterns will become clearer with continued logging.")
        else:
            obs.append(f"You logged {len(logs_by_food)} unique dishes across {len(logs)} total meals.")
            obs.append(f"Most frequently logged dish is '{items[0].dish_name}' (logged {items[0].logged_count} times).")

        return FrequentFoodsResponse(
            period=period,
            start_date=start_date_str,
            end_date=end_date_str,
            timezone=tz_identifier,
            total_unique_foods=len(logs_by_food),
            total_logged_meals=len(logs),
            items=items,
            observations=obs,
        )

    def get_cuisine_insights(
        self,
        profile_id: str = DEFAULT_PROFILE_ID,
        period: str = "30d",
        tz_identifier: str = "Asia/Kolkata",
    ) -> CuisineInsightsResponse:
        """
        Analyzes cuisine diversity and distributions based on actual logged meals.
        Presents profile preferences and planned meal plan cuisines separately.
        """
        profile = self.get_or_create_profile(profile_id)

        if period not in ("7d", "30d", "90d", "all"):
            raise ValueError(f"Invalid period '{period}'. Must be one of: 7d, 30d, 90d, all.")

        try:
            tz = ZoneInfo(tz_identifier)
        except Exception as e:
            raise ValueError(f"Invalid IANA timezone identifier '{tz_identifier}': {e}")

        now_local = datetime.now(tz)
        today_date = now_local.date()

        if period == "all":
            start_utc = None
            end_utc = None
            start_date_str = None
            end_date_str = today_date.isoformat()
            logs = self._repo.get_all_meal_logs_for_profile(profile_id)
        else:
            days_map = {"7d": 7, "30d": 30, "90d": 90}
            num_days = days_map[period]
            start_date = today_date - timedelta(days=num_days - 1)
            start_local_dt = datetime(start_date.year, start_date.month, start_date.day, 0, 0, 0, tzinfo=tz)
            end_local_dt = datetime(today_date.year, today_date.month, today_date.day, 0, 0, 0, tzinfo=tz) + timedelta(days=1)
            start_utc = start_local_dt.astimezone(timezone.utc).isoformat()
            end_utc = end_local_dt.astimezone(timezone.utc).isoformat()
            start_date_str = start_date.isoformat()
            end_date_str = today_date.isoformat()
            logs = self._repo.get_meal_logs_in_interval(profile_id, start_utc, end_utc)

        # Explicit user cuisines from profile
        explicit_profile_cuisines = list(profile.dietary.preferred_cuisines)

        # Cuisines from saved meal plans (collected separately)
        planned_plan_cuisines: Set[str] = set()
        saved_plans = self._repo.list_saved_meal_plans(profile_id)
        for sp in saved_plans:
            try:
                p_data = json.loads(sp["plan_data_json"])
                for d in p_data.get("days", []):
                    for s in d.get("slots", []):
                        dish = s.get("dish")
                        if dish and dish.get("cuisine"):
                            planned_plan_cuisines.add(dish["cuisine"].strip().lower())
            except Exception:
                pass

        if not logs:
            return CuisineInsightsResponse(
                period=period,
                start_date=start_date_str,
                end_date=end_date_str,
                timezone=tz_identifier,
                total_logged_meals=0,
                total_identified_meals=0,
                unclassified_count=0,
                distribution=[],
                explicit_profile_cuisines=explicit_profile_cuisines,
                planned_plan_cuisines=sorted(planned_plan_cuisines),
                observations=["No meal logs recorded for this period."],
            )

        # Map logged meals to cuisines
        cuisine_counts: Counter[str] = Counter()

        for l in logs:
            fid = l["food_id"].strip().lower()
            cat_item = self._calculator._catalog_service._by_id.get(fid)
            raw_c = cat_item.get("cuisine") if cat_item else None
            if raw_c and raw_c.strip():
                clean_c = raw_c.strip().lower().replace("-", "_").replace(" ", "_")
                cuisine_counts[clean_c] += 1
            else:
                cuisine_counts["unclassified"] += 1

        unclassified_count = cuisine_counts.get("unclassified", 0)
        total_logged = len(logs)
        total_identified = total_logged - unclassified_count

        distribution: List[CuisineDistributionItem] = []

        for c, count in cuisine_counts.most_common():
            pct = round((count / total_logged) * 100.0, 1) if total_logged > 0 else 0.0
            display_name = "Unclassified" if c == "unclassified" else c.replace("_", " ").title()
            distribution.append(
                CuisineDistributionItem(
                    cuisine=c,
                    display_name=display_name,
                    logged_count=count,
                    percentage=pct,
                    is_unclassified=(c == "unclassified"),
                )
            )

        # Deterministic observations
        obs: List[str] = [
            f"You logged {total_logged} meals across {len(distribution)} cuisine categories in the selected period.",
        ]
        identified_items = [d for d in distribution if not d.is_unclassified]
        if identified_items:
            top = identified_items[0]
            obs.append(f"Most frequently logged cuisine is {top.display_name} ({top.percentage}% of logged meals).")
        if unclassified_count > 0:
            obs.append(f"{unclassified_count} meals have unclassified cuisine metadata.")
        if explicit_profile_cuisines:
            obs.append(f"Your profile explicitly prefers: {', '.join(explicit_profile_cuisines)}.")

        return CuisineInsightsResponse(
            period=period,
            start_date=start_date_str,
            end_date=end_date_str,
            timezone=tz_identifier,
            total_logged_meals=total_logged,
            total_identified_meals=total_identified,
            unclassified_count=unclassified_count,
            distribution=distribution,
            explicit_profile_cuisines=explicit_profile_cuisines,
            planned_plan_cuisines=sorted(planned_plan_cuisines),
            observations=obs,
        )

    # -----------------------------------------------------------------------
    # Phase 5E Stage 6: Privacy Management, Export & Deletion
    # -----------------------------------------------------------------------

    def get_privacy_inventory(self, profile_id: str = DEFAULT_PROFILE_ID) -> PrivacyInventoryResponse:
        """
        Gathers personal data inventory and transparency metrics across all user tables.
        """
        counts = self._repo.get_privacy_inventory(profile_id)
        raw_db_path = getattr(self._repo._db, "db_path", "backend/data/foodvision_user.db")
        if raw_db_path == ":memory:":
            db_path = ":memory:"
        else:
            db_path = "backend/data/foodvision_user.db"

        items = [
            PrivacyInventoryItem(
                category="nutrition_profile",
                display_name="Personal Nutrition Profile",
                description="Daily calorie and macronutrient targets, dietary restrictions, preferred cuisines, and medical disclaimer status.",
                record_count=counts["profile_count"],
                is_exportable=True,
                is_deletable=True,
                last_updated=counts["profile_updated_at"],
            ),
            PrivacyInventoryItem(
                category="meal_logs",
                display_name="Consumed Meal Journal",
                description="Individual consumed meal records, portion weights, timestamps, custom notes, and assayed/scaled nutrient intake.",
                record_count=counts["meal_logs_count"],
                is_exportable=True,
                is_deletable=True,
                last_updated=counts["meal_logs_latest_consumed"],
            ),
            PrivacyInventoryItem(
                category="saved_meal_plans",
                display_name="Saved Meal Plans",
                description="Generated meal plans saved by you, including day assignments and slot structures.",
                record_count=counts["saved_plans_count"],
                is_exportable=True,
                is_deletable=True,
                last_updated=counts["saved_plans_latest_updated"],
            ),
            PrivacyInventoryItem(
                category="nutrition_analytics",
                display_name="Nutrition Analytics & Trends",
                description="Aggregated 7-day intake trends, macro distributions, and logged-day averages computed from your meal journal.",
                record_count=counts["meal_logs_count"],
                is_exportable=True,
                is_deletable=False,
                last_updated=counts["meal_logs_latest_consumed"],
            ),
        ]

        return PrivacyInventoryResponse(
            success=True,
            profile_id=profile_id,
            storage_type="Local SQLite Database",
            database_path=db_path,
            items=items,
            total_user_records=counts["total_records"],
        )

    def export_nutrition_data_json(
        self,
        profile_id: str = DEFAULT_PROFILE_ID,
        include_profile: bool = True,
        include_meal_logs: bool = True,
        include_saved_plans: bool = True,
        include_analytics: bool = True,
    ) -> NutritionDataExportJSON:
        """
        Generates a complete, structured JSON export snapshot of user-associated data.
        Read-only transaction; does not mutate source data.
        """
        included: List[str] = []
        excluded: List[str] = []
        counts: Dict[str, int] = {}

        # Profile
        profile_data = None
        if include_profile:
            profile_data = self.get_or_create_profile(profile_id)
            included.append("profile")
            counts["profile"] = 1
        else:
            excluded.append("profile")
            counts["profile"] = 0

        # Meal Logs
        meal_logs_data = None
        if include_meal_logs:
            raw_logs = self._repo.get_all_meal_logs_for_profile(profile_id)
            meal_logs_data = [self._row_to_meal_record(r) for r in raw_logs]
            included.append("meal_logs")
            counts["meal_logs"] = len(meal_logs_data)
        else:
            excluded.append("meal_logs")
            counts["meal_logs"] = 0

        # Saved Meal Plans
        saved_plans_data = None
        if include_saved_plans:
            raw_plans = self._repo.list_saved_meal_plans(profile_id)
            saved_plans_data = []
            for rp in raw_plans:
                try:
                    p_doc = json.loads(rp["plan_data_json"])
                except Exception:
                    p_doc = {"raw_json": rp["plan_data_json"]}
                saved_plans_data.append({
                    "plan_id": rp["plan_id"],
                    "plan_name": rp["plan_name"],
                    "planning_period": rp["planning_period"],
                    "created_at": rp["created_at"],
                    "updated_at": rp["updated_at"],
                    "plan": p_doc,
                })
            included.append("saved_meal_plans")
            counts["saved_meal_plans"] = len(saved_plans_data)
        else:
            excluded.append("saved_meal_plans")
            counts["saved_meal_plans"] = 0

        # Analytics
        analytics_data = None
        if include_analytics:
            try:
                weekly = self.get_weekly_analytics(days=7, profile_id=profile_id)
                analytics_data = weekly.model_dump()
                included.append("nutrition_analytics")
                counts["analytics_days"] = len(weekly.daily_breakdown)
            except Exception as e:
                logger.warning("Could not generate analytics section for export: %s", e)
                analytics_data = {"error": "Unable to calculate analytics snapshot"}
                included.append("nutrition_analytics")
                counts["analytics_days"] = 0
        else:
            excluded.append("nutrition_analytics")
            counts["analytics_days"] = 0

        metadata = ExportMetadata(
            format="json",
            schema_version="1.0.0",
            application="FoodVision AI",
            export_timestamp_utc=datetime.now(timezone.utc).isoformat(),
            profile_id=profile_id,
            record_counts=counts,
            included_sections=included,
            excluded_sections=excluded,
            data_provenance="FoodVision AI Local SQLite Database",
        )

        dictionary = {
            "calories_kcal": "Energy content scaled exactly by portion weight relative to reference.",
            "protein_g": "Protein in grams. Missing assays preserved as null.",
            "carbohydrates_g": "Carbohydrates in grams. Missing assays preserved as null.",
            "fat_g": "Total fat in grams. Missing assays preserved as null.",
            "fiber_g": "Dietary fiber in grams. Preserves null if unassayed in source data.",
            "sodium_mg": "Sodium in milligrams. Preserves null if unassayed in source data.",
            "nutrition_provenance": "Verified scientific catalog reference vs estimated match.",
            "plan_id": "Identifier of saved meal plan if this meal was logged against a planned slot.",
            "slot_id": "Identifier of specific day/slot within a saved meal plan.",
        }

        warnings = []
        if counts.get("meal_logs", 0) == 0:
            warnings.append("No meal logs exist in this export.")
        if counts.get("saved_meal_plans", 0) == 0:
            warnings.append("No saved meal plans exist in this export.")

        return NutritionDataExportJSON(
            export_metadata=metadata,
            profile=profile_data,
            meal_logs=meal_logs_data,
            saved_meal_plans=saved_plans_data,
            nutrition_analytics=analytics_data,
            data_dictionary=dictionary,
            export_warnings=warnings,
        )

    def export_nutrition_data_csv(
        self,
        profile_id: str = DEFAULT_PROFILE_ID,
        section: str = "meal_logs",
    ) -> str:
        """
        Exports tabular user records as RFC 4180 compliant CSV string.
        Preserves genuine 0.0 values distinctly from unassayed null values (empty string).
        """
        output = io.StringIO()
        writer = csv.writer(output, lineterminator="\n")

        if section == "meal_logs":
            headers = [
                "log_id",
                "food_id",
                "dish_name",
                "meal_category",
                "consumed_weight_g",
                "reference_portion_g",
                "consumed_at",
                "notes",
                "calories_kcal",
                "protein_g",
                "carbohydrates_g",
                "fat_g",
                "fiber_g",
                "sodium_mg",
                "nutrition_provenance",
                "plan_id",
                "slot_id",
                "created_at",
            ]
            writer.writerow(headers)

            logs = self._repo.get_all_meal_logs_for_profile(profile_id)
            for l in logs:
                row = [
                    l["log_id"],
                    l["food_id"],
                    l["dish_name"],
                    l["meal_category"],
                    str(l["consumed_weight_g"]),
                    str(l["reference_portion_g"]),
                    l["consumed_at"],
                    l["notes"] or "",
                    str(l["calories_kcal"]) if l.get("calories_kcal") is not None else "",
                    str(l["protein_g"]) if l.get("protein_g") is not None else "",
                    str(l["carbohydrates_g"]) if l.get("carbohydrates_g") is not None else "",
                    str(l["fat_g"]) if l.get("fat_g") is not None else "",
                    str(l["fiber_g"]) if l.get("fiber_g") is not None else "",
                    str(l["sodium_mg"]) if l.get("sodium_mg") is not None else "",
                    l["nutrition_provenance"],
                    l.get("plan_id") or "",
                    l.get("slot_id") or "",
                    l["created_at"],
                ]
                writer.writerow(row)

        elif section == "saved_plans":
            headers = [
                "plan_id",
                "profile_id",
                "plan_name",
                "planning_period",
                "total_slots",
                "daily_calories_avg",
                "created_at",
                "updated_at",
            ]
            writer.writerow(headers)

            plans = self._repo.list_saved_meal_plans(profile_id)
            for p in plans:
                try:
                    p_doc = json.loads(p["plan_data_json"])
                    tot_slots = p_doc.get("total_slots", 0)
                    cal_avg = p_doc.get("daily_averages", {}).get("calories_kcal", 0.0)
                except Exception:
                    tot_slots = 0
                    cal_avg = 0.0
                writer.writerow([
                    p["plan_id"],
                    p["profile_id"],
                    p["plan_name"],
                    p["planning_period"],
                    str(tot_slots),
                    str(cal_avg),
                    p["created_at"],
                    p["updated_at"],
                ])

        elif section == "profile":
            headers = [
                "profile_id",
                "calories_target",
                "protein_target_g",
                "carbs_target_g",
                "fat_target_g",
                "fiber_target_g",
                "sodium_target_mg",
                "is_vegetarian",
                "is_vegan",
                "is_gluten_free",
                "is_dairy_free",
                "is_nut_free",
                "excluded_ingredients",
                "preferred_cuisines",
                "preferred_meal_categories",
                "nutrition_goals",
                "meal_frequency",
                "disclaimer_acknowledged",
                "created_at",
                "updated_at",
            ]
            writer.writerow(headers)

            p = self.get_or_create_profile(profile_id)
            writer.writerow([
                p.profile_id,
                str(p.targets.calories_kcal),
                str(p.targets.protein_g),
                str(p.targets.carbohydrates_g),
                str(p.targets.fat_g),
                str(p.targets.fiber_g) if p.targets.fiber_g is not None else "",
                str(p.targets.sodium_mg) if p.targets.sodium_mg is not None else "",
                "1" if p.dietary.is_vegetarian else "0",
                "1" if p.dietary.is_vegan else "0",
                "1" if p.dietary.is_gluten_free else "0",
                "1" if p.dietary.is_dairy_free else "0",
                "1" if p.dietary.is_nut_free else "0",
                ";".join(p.dietary.excluded_ingredients),
                ";".join(p.dietary.preferred_cuisines),
                ";".join(p.preferred_meal_categories),
                ";".join(p.nutrition_goals),
                str(p.dietary.meal_frequency),
                "1" if p.disclaimer_acknowledged else "0",
                p.created_at,
                p.updated_at,
            ])
        else:
            raise ValueError(f"Unsupported export section '{section}'. Must be one of: meal_logs, saved_plans, profile.")

        return output.getvalue()

    def reset_nutrition_profile(self, profile_id: str = DEFAULT_PROFILE_ID) -> ResetProfileResponse:
        """
        Resets user profile fields to documented application defaults.
        Guarantees disclaimer_acknowledged is reset to False.
        Leaves meal logs and saved meal plans intact.
        """
        raw = self._repo.reset_profile(profile_id)
        if not raw:
            # Fallback if profile didn't exist yet
            self.get_or_create_profile(profile_id)
            raw = self._repo.reset_profile(profile_id)

        profile = self._row_to_profile(raw)
        return ResetProfileResponse(
            success=True,
            profile_id=profile_id,
            profile=profile,
        )

    def delete_all_user_data(
        self,
        profile_id: str = DEFAULT_PROFILE_ID,
        confirmation_phrase: str = "",
    ) -> DeleteAllUserDataResponse:
        """
        Transactionally purges all personal meal logs and saved plans for profile_id,
        and resets profile to documented defaults.
        Requires exact confirmation phrase 'DELETE MY FOODVISION DATA'.
        """
        expected_phrase = "DELETE MY FOODVISION DATA"
        if confirmation_phrase.strip() != expected_phrase:
            raise ValueError(
                f"Confirmation phrase mismatch. Expected '{expected_phrase}', got '{confirmation_phrase}'."
            )

        logs_del, plans_del, profile_reset = self._repo.delete_all_user_data(profile_id)

        return DeleteAllUserDataResponse(
            success=True,
            profile_id=profile_id,
            meal_logs_deleted=logs_del,
            saved_plans_deleted=plans_del,
            profile_reset=profile_reset,
            personal_records_remaining=0,
        )



# Global service singleton
user_nutrition_service = UserNutritionService()


def get_user_nutrition_service() -> UserNutritionService:
    """FastAPI dependency provider."""
    return user_nutrition_service

