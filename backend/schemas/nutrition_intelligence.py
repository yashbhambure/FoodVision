"""
backend/schemas/nutrition_intelligence.py
=========================================
Pydantic V2 schemas for FoodVision AI Phase 5: Personalized Nutrition Intelligence.
Provides data contracts for:
  - DailyNutrientValues (explicit units: calories_kcal, protein_g, carbs_g, fat_g, fiber_g, sodium_mg)
  - TargetProgress (unclamped progress percentage, remaining allowance, surplus)
  - DailyNutrientSummary (aggregate breakdown, meal distribution, incomplete assays)
  - NutritionTargets & DietaryPreferences
  - UserNutritionProfile (local single-installation profile with disclaimer tracking)
  - PortionCalculationRequest & PortionCalculationResponse
  - LogMealRequest, UpdateMealLogRequest, LoggedMealRecord, and DailyLogsResponse
"""

from datetime import datetime
import math
from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, Field, field_validator, model_validator


# ---------------------------------------------------------------------------
# Core Nutrient Values & Scientific Representation
# ---------------------------------------------------------------------------

class DailyNutrientValues(BaseModel):
    """
    Standardized nutrient breakdown for a meal, day, or target.
    
    Invariants:
    - Energy (calories_kcal) rounded to 1 decimal place (>= 0.0).
    - Macronutrients (protein, carbs, fat) rounded to 2 decimal places (>= 0.0).
    - Fiber and Sodium are nullable: None represents unassayed/unavailable data,
      NEVER coerced to 0.0. Measured zero (e.g. 0.0g fiber in meat) is preserved.
    """
    calories_kcal: float = Field(..., ge=0.0, description="Energy in kilocalories (kcal)")
    protein_g: float = Field(..., ge=0.0, description="Protein in grams (g)")
    carbohydrates_g: float = Field(..., ge=0.0, description="Total carbohydrates in grams (g)")
    fat_g: float = Field(..., ge=0.0, description="Total lipids / fat in grams (g)")
    fiber_g: Optional[float] = Field(None, ge=0.0, description="Dietary fiber in grams (g); None if unassayed")
    sodium_mg: Optional[float] = Field(None, ge=0.0, description="Sodium in milligrams (mg); None if unassayed")

    @field_validator("calories_kcal", mode="before")
    @classmethod
    def validate_calories(cls, v: Any) -> float:
        if v is None or math.isnan(float(v)) or math.isinf(float(v)):
            raise ValueError("calories_kcal must be a finite number >= 0.0")
        return round(float(v), 1)

    @field_validator("protein_g", "carbohydrates_g", "fat_g", mode="before")
    @classmethod
    def validate_macros(cls, v: Any) -> float:
        if v is None or math.isnan(float(v)) or math.isinf(float(v)):
            raise ValueError("Macronutrient value must be a finite number >= 0.0")
        return round(float(v), 2)

    @field_validator("fiber_g", mode="before")
    @classmethod
    def validate_fiber(cls, v: Any) -> Optional[float]:
        if v is None:
            return None
        if math.isnan(float(v)) or math.isinf(float(v)):
            raise ValueError("fiber_g must be finite or null")
        return round(float(v), 2)

    @field_validator("sodium_mg", mode="before")
    @classmethod
    def validate_sodium(cls, v: Any) -> Optional[float]:
        if v is None:
            return None
        if math.isnan(float(v)) or math.isinf(float(v)):
            raise ValueError("sodium_mg must be finite or null")
        return round(float(v), 1)


# ---------------------------------------------------------------------------
# Target Progress & Allowance Representation
# ---------------------------------------------------------------------------

class TargetProgress(BaseModel):
    """
    Calculated progress and remaining allowance against a nutrient target.
    
    Mathematical Invariants:
    - remaining_value = target_value - consumed_value (can be negative if exceeded)
    - progress_pct = (consumed_value / target_value) * 100 (never clamped to 100%)
    - is_exceeded = consumed_value > target_value
    - surplus_value = max(0.0, consumed_value - target_value)
    """
    target_value: float = Field(..., ge=0.0, description="User-configured daily target")
    consumed_value: float = Field(..., ge=0.0, description="Total amount consumed so far")
    remaining_value: float = Field(..., description="Target minus consumed (negative if exceeded)")
    progress_pct: Optional[float] = Field(None, ge=0.0, description="Unclamped progress percentage (e.g. 120.0%), or None if target is zero or undefined")
    is_exceeded: bool = Field(..., description="True if consumption exceeds target")
    surplus_value: float = Field(0.0, ge=0.0, description="Amount exceeded above target (0.0 if not exceeded)")


class DailyNutrientSummary(BaseModel):
    """Aggregated daily nutrient summary with progress tracking and meal distribution."""
    consumed_totals: DailyNutrientValues
    target_progress: Dict[str, TargetProgress] = Field(default_factory=dict)
    meal_distribution: Dict[str, DailyNutrientValues] = Field(
        default_factory=dict,
        description="Nutrient totals by meal category (breakfast, lunch, snack, dinner)"
    )
    incomplete_nutrients: List[str] = Field(
        default_factory=list,
        description="Nutrients where at least one consumed dish had unassayed data"
    )


# ---------------------------------------------------------------------------
# Nutrition Profile & User Preferences
# ---------------------------------------------------------------------------

class NutritionTargets(BaseModel):
    """
    User-configured daily nutritional targets.
    These are personal user preferences, NOT medically prescribed targets.
    """
    calories_kcal: float = Field(2000.0, ge=500.0, le=5000.0, description="Daily energy target (500–5000 kcal)")
    protein_g: float = Field(100.0, ge=10.0, le=400.0, description="Daily protein target (10–400 g)")
    carbohydrates_g: float = Field(250.0, ge=10.0, le=600.0, description="Daily carbohydrate target (10–600 g)")
    fat_g: float = Field(65.0, ge=10.0, le=300.0, description="Daily fat target (10–300 g)")
    fiber_g: Optional[float] = Field(28.0, ge=0.0, le=100.0, description="Daily fiber target (0–100 g)")
    sodium_mg: Optional[float] = Field(2300.0, ge=0.0, le=5000.0, description="Daily sodium target (0–5000 mg)")


class DietaryPreferences(BaseModel):
    """
    Active dietary restrictions and discovery exclusions.
    Supports exactly the 5 authentic catalog dietary flags.
    """
    is_vegetarian: bool = Field(False, description="Strict vegetarian filter")
    is_vegan: bool = Field(False, description="Strict vegan filter")
    is_gluten_free: bool = Field(False, description="Gluten-free preference filter")
    is_dairy_free: bool = Field(False, description="Dairy-free preference filter")
    is_nut_free: bool = Field(False, description="Nut-free preference filter")
    excluded_ingredients: List[str] = Field(
        default_factory=list,
        description="Ingredient discovery exclusions (e.g. ['peanuts', 'shrimp']). Informational discovery filter only."
    )
    preferred_cuisines: List[str] = Field(
        default_factory=list,
        description="Preferred cuisines from catalog (e.g. ['indian', 'italian', 'japanese'])"
    )
    meal_frequency: Literal[3, 4] = Field(
        3,
        description="Number of daily meals: 3 (Breakfast, Lunch, Dinner) or 4 (Breakfast, Lunch, Snack, Dinner)"
    )


SUPPORTED_MEAL_CATEGORIES: set[str] = {"breakfast", "lunch", "snack", "dinner"}
SUPPORTED_NUTRITION_GOALS: set[str] = {
    "maintenance",
    "muscle_gain",
    "weight_management",
    "balanced_nutrition",
    "general_wellness",
}


def _validate_categories_list(categories: Optional[List[Any]]) -> Optional[List[str]]:
    if categories is None:
        return None
    if not isinstance(categories, list):
        raise ValueError("preferred_meal_categories must be a list of strings")
    if len(categories) > len(SUPPORTED_MEAL_CATEGORIES):
        raise ValueError(
            f"preferred_meal_categories list cannot exceed {len(SUPPORTED_MEAL_CATEGORIES)} items"
        )
    seen = set()
    cleaned: List[str] = []
    for cat in categories:
        if not isinstance(cat, str):
            raise ValueError(f"Category identifier must be a string, got {type(cat).__name__}")
        c = cat.strip().lower()
        if c not in SUPPORTED_MEAL_CATEGORIES:
            raise ValueError(
                f"Unsupported meal category '{cat}'. Supported categories: {sorted(SUPPORTED_MEAL_CATEGORIES)}"
            )
        if c in seen:
            raise ValueError(f"Duplicate meal category '{c}' is not allowed")
        seen.add(c)
        cleaned.append(c)
    return cleaned


def _validate_goals_list(goals: Optional[List[Any]]) -> Optional[List[str]]:
    if goals is None:
        return None
    if not isinstance(goals, list):
        raise ValueError("nutrition_goals must be a list of strings")
    if len(goals) > len(SUPPORTED_NUTRITION_GOALS):
        raise ValueError(
            f"nutrition_goals list cannot exceed {len(SUPPORTED_NUTRITION_GOALS)} items"
        )
    seen = set()
    cleaned: List[str] = []
    for g in goals:
        if not isinstance(g, str):
            raise ValueError(f"Goal identifier must be a string, got {type(g).__name__}")
        g_norm = g.strip().lower()
        if g_norm not in SUPPORTED_NUTRITION_GOALS:
            raise ValueError(
                f"Unsupported nutrition goal '{g}'. Supported goals: {sorted(SUPPORTED_NUTRITION_GOALS)}"
            )
        if g_norm in seen:
            raise ValueError(f"Duplicate nutrition goal '{g_norm}' is not allowed")
        seen.add(g_norm)
        cleaned.append(g_norm)
    return cleaned


class UserNutritionProfile(BaseModel):
    """
    Local single-installation user profile.
    Maintains self-determined targets and explicit disclaimer tracking.
    """
    profile_id: str = Field("default_user", description="Internal profile identifier")
    created_at: str = Field(..., description="ISO-8601 creation timestamp")
    updated_at: str = Field(..., description="ISO-8601 last update timestamp")
    targets: NutritionTargets = Field(default_factory=NutritionTargets)
    dietary: DietaryPreferences = Field(default_factory=DietaryPreferences)
    preferred_meal_categories: List[str] = Field(
        default_factory=list,
        description="Preferred meal categories from supported set: breakfast, lunch, snack, dinner",
    )
    nutrition_goals: List[str] = Field(
        default_factory=list,
        description="Optional user-defined organizational goals: maintenance, muscle_gain, weight_management, balanced_nutrition, general_wellness",
    )
    disclaimer_acknowledged: bool = Field(
        False,
        description="Strictly defaults to False; only True after explicit user acknowledgement.",
    )

    @field_validator("preferred_meal_categories", mode="before")
    @classmethod
    def validate_categories(cls, v: Any) -> List[str]:
        res = _validate_categories_list(v)
        return res if res is not None else []

    @field_validator("nutrition_goals", mode="before")
    @classmethod
    def validate_goals(cls, v: Any) -> List[str]:
        res = _validate_goals_list(v)
        return res if res is not None else []


class UpdateProfileRequest(BaseModel):
    """Payload to update targets, dietary constraints, preferred categories, goals, or disclaimer status."""
    targets: Optional[NutritionTargets] = None
    dietary: Optional[DietaryPreferences] = None
    preferred_meal_categories: Optional[List[str]] = None
    nutrition_goals: Optional[List[str]] = None
    disclaimer_acknowledged: Optional[bool] = None

    @field_validator("preferred_meal_categories", mode="before")
    @classmethod
    def validate_categories(cls, v: Any) -> Optional[List[str]]:
        return _validate_categories_list(v)

    @field_validator("nutrition_goals", mode="before")
    @classmethod
    def validate_goals(cls, v: Any) -> Optional[List[str]]:
        return _validate_goals_list(v)


# ---------------------------------------------------------------------------
# Portion Calculation Models
# ---------------------------------------------------------------------------

class PortionCalculationItem(BaseModel):
    """Single food item and portion weight to calculate."""
    food_id: str = Field(..., description="Authoritative catalog dish identifier (e.g. dish_masala_dosa_001)")
    consumed_weight_g: float = Field(..., ge=1.0, le=2000.0, description="Consumed portion weight in grams (1.0–2000.0g)")

    @field_validator("consumed_weight_g")
    @classmethod
    def validate_weight(cls, v: float) -> float:
        if math.isnan(v) or math.isinf(v):
            raise ValueError("consumed_weight_g must be a finite number between 1.0g and 2000.0g")
        return round(float(v), 2)


class PortionCalculationRequest(BaseModel):
    """Request model for portion-scaled nutrient calculations."""
    items: List[PortionCalculationItem] = Field(..., min_length=1, max_length=50)


class PortionCalculationResultItem(BaseModel):
    """Calculated nutrient result for a single food portion."""
    food_id: str
    dish_name: str
    consumed_weight_g: float
    reference_portion_g: float
    nutrients: DailyNutrientValues
    nutrition_provenance: Literal["verified_reference_match", "estimated_reference_match"]
    incomplete_nutrients: List[str] = Field(default_factory=list)


class PortionCalculationResponse(BaseModel):
    """Response containing calculated items and aggregate nutrient totals."""
    success: bool = True
    items: List[PortionCalculationResultItem]
    aggregated_nutrients: DailyNutrientValues
    incomplete_nutrients: List[str] = Field(
        default_factory=list,
        description="Nutrients where at least one item had unassayed data"
    )
    disclaimer: str = Field(
        "Nutritional values are calculated from standard culinary reference portions and verified laboratory assays. "
        "Optical classification identifies dish category only and cannot weigh food, measure dissolved sodium, or assess hidden oils."
    )


# ---------------------------------------------------------------------------
# Meal Logging Models
# ---------------------------------------------------------------------------

class LogMealRequest(BaseModel):
    """Request payload to record a consumed meal."""
    food_id: str = Field(..., description="Authoritative catalog dish ID")
    meal_category: Literal["breakfast", "lunch", "snack", "dinner"] = Field(..., description="Meal category")
    consumed_weight_g: float = Field(..., ge=1.0, le=2000.0, description="Consumed weight in grams (1.0–2000.0g)")
    consumed_at: Optional[str] = Field(
        None,
        description="ISO-8601 timestamp of consumption (e.g. 2026-11-04T12:30:00). Defaults to server time."
    )
    notes: Optional[str] = Field(None, max_length=250, description="Optional personal notes (max 250 chars)")
    plan_id: Optional[str] = Field(None, description="Optional saved plan ID if meal was logged from an explicit plan slot")
    slot_id: Optional[str] = Field(None, description="Optional slot ID if meal was logged from an explicit plan slot")

    @field_validator("consumed_weight_g")
    @classmethod
    def validate_weight(cls, v: float) -> float:
        if math.isnan(v) or math.isinf(v):
            raise ValueError("consumed_weight_g must be a finite number between 1.0g and 2000.0g")
        return round(float(v), 2)


class UpdateMealLogRequest(BaseModel):
    """Payload to modify portion weight, category, timestamp, or notes on an existing log."""
    consumed_weight_g: Optional[float] = Field(None, ge=1.0, le=2000.0)
    meal_category: Optional[Literal["breakfast", "lunch", "snack", "dinner"]] = None
    consumed_at: Optional[str] = None
    notes: Optional[str] = Field(None, max_length=250)
    plan_id: Optional[str] = None
    slot_id: Optional[str] = None

    @field_validator("consumed_weight_g")
    @classmethod
    def validate_weight(cls, v: Optional[float]) -> Optional[float]:
        if v is not None:
            if math.isnan(v) or math.isinf(v):
                raise ValueError("consumed_weight_g must be a finite number between 1.0g and 2000.0g")
            return round(float(v), 2)
        return None


class LoggedMealRecord(BaseModel):
    """Persisted meal log record returned from API."""
    log_id: str = Field(..., description="Unique record identifier")
    profile_id: str = Field(..., description="Owning profile identifier")
    food_id: str = Field(..., description="Catalog dish identifier")
    dish_name: str = Field(..., description="Human-readable dish name")
    meal_category: Literal["breakfast", "lunch", "snack", "dinner"]
    consumed_weight_g: float
    reference_portion_g: float
    consumed_at: str
    nutrients: DailyNutrientValues
    nutrition_provenance: Literal["verified_reference_match", "estimated_reference_match"]
    notes: Optional[str] = None
    plan_id: Optional[str] = None
    slot_id: Optional[str] = None
    created_at: str
    updated_at: str


class DailyLogsResponse(BaseModel):
    """All meals recorded for a specific date with aggregated totals and target progress."""
    success: bool = True
    date: str = Field(..., description="Queried date in YYYY-MM-DD format")
    total_meals_logged: int
    logs: List[LoggedMealRecord]
    daily_summary: DailyNutrientSummary


class DeleteLogResponse(BaseModel):
    """Response confirming deletion of a meal log record."""
    success: bool = True
    deleted: bool = True
    log_id: str
    message: str = "Meal log entry deleted successfully."


class MealHistoryResponse(BaseModel):
    """Response containing paginated meal history records and query context."""
    success: bool = True
    total_count: int = Field(..., ge=0, description="Total number of meals matching query filters")
    limit: int = Field(..., ge=1, le=200, description="Page limit applied")
    offset: int = Field(..., ge=0, description="Page offset applied")
    has_more: bool = Field(..., description="True if more records exist beyond offset + limit")
    timezone: str = Field(..., description="Active IANA timezone used for date boundaries")
    start_date: Optional[str] = Field(None, description="Applied start date filter (YYYY-MM-DD)")
    end_date: Optional[str] = Field(None, description="Applied end date filter (YYYY-MM-DD)")
    meal_category: Optional[str] = Field(None, description="Applied meal category filter")
    query: Optional[str] = Field(None, description="Applied food title search query")
    items: List[LoggedMealRecord] = Field(default_factory=list, description="Paginated meal log records")


# ---------------------------------------------------------------------------
# Phase 5C: Smart Meal Planning Schemas
# ---------------------------------------------------------------------------

class MealPlanDishItem(BaseModel):
    """A dish item selected for a meal plan slot."""
    food_id: str = Field(..., description="Unique catalog dish identifier")
    name: str = Field(..., description="Human-readable dish name")
    cuisine: str = Field(..., description="Authentic culinary cuisine")
    category: str = Field(..., description="Catalog category (e.g. main_course, breakfast)")
    meal_type: str = Field(..., description="Primary meal type (e.g. breakfast, lunch, dinner, snack)")
    portion_weight_g: float = Field(..., ge=1.0, le=2000.0, description="Serving weight in grams")
    reference_portion_g: float = Field(..., ge=1.0, description="Standard reference portion weight in grams")
    nutrients: DailyNutrientValues = Field(..., description="Portion-scaled nutrients")
    score: float = Field(..., ge=0.0, le=70.0, description="Deterministic recommendation score bounded in [0.0, 70.0]")
    caloric_fitness_score: float = Field(0.0, ge=0.0, le=50.0, description="Caloric fitness component score (0-50)")
    cuisine_bonus: float = Field(0.0, ge=0.0, le=15.0, description="Cuisine preference bonus (0 or 15)")
    provenance_bonus: float = Field(0.0, ge=0.0, le=5.0, description="Verified reference provenance bonus (0 or 5)")
    variety_penalty: float = Field(0.0, ge=0.0, le=40.0, description="Repetition penalty subtracted (0, 20, or 40)")
    selection_reasons: List[str] = Field(default_factory=list, description="Explainable selection reasoning")
    nutrition_provenance: Literal["verified_reference_match", "estimated_reference_match"] = "estimated_reference_match"
    media_thumbnail_url: Optional[str] = None


class MealPlanSlot(BaseModel):
    """An individual slot in a meal plan (e.g. Day 1 Lunch)."""
    slot_id: str = Field(..., description="Unique slot identifier (e.g. day1_breakfast, day3_lunch)")
    day_number: int = Field(..., ge=1, le=7, description="Day index in planning horizon (1 to 7)")
    meal_category: Literal["breakfast", "lunch", "dinner", "snack"] = Field(..., description="Slot meal category")
    target_calories_kcal: float = Field(..., ge=0.0, description="Caloric target allocated to this slot")
    is_locked: bool = Field(False, description="True if locked by user to prevent regeneration/replacement")
    dish: Optional[MealPlanDishItem] = Field(None, description="Assigned dish item, or None if candidate pool exhausted")
    diagnostics: Optional[str] = Field(None, description="Diagnostic notice if candidate pool was exhausted")


class MealPlanDaySummary(BaseModel):
    """Daily grouping of meal slots with totals and target comparison."""
    day_number: int = Field(..., ge=1, le=7, description="Day index (1 to 7)")
    slots: List[MealPlanSlot] = Field(..., description="Meal slots for this day")
    total_nutrients: DailyNutrientValues = Field(..., description="Combined nutrients for all slots on this day")
    target_progress: Dict[str, TargetProgress] = Field(default_factory=dict, description="Progress against daily targets")


class MealPlanDiversityStats(BaseModel):
    """Diversity and variety statistics across the entire meal plan."""
    unique_dishes_count: int = Field(..., ge=0, description="Count of distinct dish items in plan")
    unique_cuisines_count: int = Field(..., ge=0, description="Count of distinct cuisines represented")
    cuisines_distribution: Dict[str, int] = Field(default_factory=dict, description="Dish count by cuisine")
    repetition_count: int = Field(0, ge=0, description="Number of duplicate dish occurrences in plan")


class GenerateMealPlanRequest(BaseModel):
    """Request payload for generating a personalized meal plan."""
    period: Literal["single_meal", "1_day", "3_day", "7_day"] = Field("1_day", description="Planning period horizon")
    meal_category: Optional[Literal["breakfast", "lunch", "dinner", "snack"]] = Field(
        None,
        description="Target meal category (required if period is 'single_meal')"
    )
    locked_slots: List[MealPlanSlot] = Field(
        default_factory=list,
        description="Pre-existing slots locked by user that must remain unchanged during generation"
    )
    custom_targets: Optional[NutritionTargets] = Field(None, description="Optional override targets for this run")
    custom_dietary: Optional[DietaryPreferences] = Field(None, description="Optional override dietary preferences for this run")


class MealPlanResponse(BaseModel):
    """Full deterministic meal plan response."""
    plan_id: str = Field(..., description="Unique generated plan identifier")
    plan_name: str = Field(..., description="Human-readable plan name")
    planning_period: Literal["single_meal", "1_day", "3_day", "7_day"] = Field(..., description="Horizon")
    total_slots: int = Field(..., ge=1, description="Total number of meal slots")
    days: List[MealPlanDaySummary] = Field(..., description="Day-by-day plan breakdown")
    plan_nutrition_summary: DailyNutrientValues = Field(..., description="Combined nutrients across all days")
    daily_averages: DailyNutrientValues = Field(..., description="Average daily nutrients across planned days")
    diversity_stats: MealPlanDiversityStats = Field(..., description="Variety and diversity analytics")
    disclaimer: str = Field(..., description="Mandatory nutrition advisory disclaimer")
    created_at: str = Field(..., description="ISO-8601 generation timestamp")


class ReplaceSlotItemRequest(BaseModel):
    """Request to replace a single slot dish with the next-best deterministic alternative."""
    slot_id: str = Field(..., description="Slot identifier to replace (e.g. day2_lunch)")
    current_food_id: str = Field(..., description="Food ID currently assigned to the slot to exclude")
    exclude_food_ids: List[str] = Field(default_factory=list, description="Additional food IDs to exclude from consideration")
    existing_slots: List[MealPlanSlot] = Field(default_factory=list, description="Other plan slots for variety scoring context")
    custom_targets: Optional[NutritionTargets] = None
    custom_dietary: Optional[DietaryPreferences] = None


class ReplaceSlotItemResponse(BaseModel):
    """Result of single slot item replacement."""
    success: bool = True
    slot_id: str
    new_dish: MealPlanDishItem
    recalculated_day_nutrients: DailyNutrientValues
    message: str = "Slot item replaced successfully with next-best deterministic candidate."


class SaveMealPlanRequest(BaseModel):
    """Request payload to persist a generated meal plan."""
    plan_name: str = Field(..., min_length=1, max_length=100, description="User-assigned plan name")
    plan: MealPlanResponse = Field(..., description="Full meal plan payload to save")


class SavedPlanMetadata(BaseModel):
    """Lightweight metadata for listing saved meal plans."""
    plan_id: str
    plan_name: str
    planning_period: str
    total_slots: int
    daily_calories_avg: float
    created_at: str
    updated_at: str


class SavedPlansListResponse(BaseModel):
    """List of all saved meal plans for the user."""
    success: bool = True
    total_saved: int
    plans: List[SavedPlanMetadata]


class DeleteSavedPlanResponse(BaseModel):
    """Response confirming deletion of a saved meal plan."""
    success: bool = True
    deleted: bool = True
    plan_id: str
    message: str = "Saved meal plan deleted successfully."


class ExhaustionDiagnostics(BaseModel):
    """Diagnostic details when hard filters eliminate all candidates."""
    slot_id: str
    meal_category: str
    candidate_count: int = 0
    reason: str
    conflicting_constraints: List[str] = Field(default_factory=list)


# ---------------------------------------------------------------------------
# Phase 5E Stage 4: Nutrition Analytics Schemas
# ---------------------------------------------------------------------------

class DailyNutrientTotals(BaseModel):
    """
    Consumed nutrient totals for a local calendar day.
    Explicit null distinguishes unassayed/missing nutrients from true 0.0g.
    If day_status is 'no_data', all nutrient values are null.
    """
    calories_kcal: Optional[float] = None
    protein_g: Optional[float] = None
    carbohydrates_g: Optional[float] = None
    fat_g: Optional[float] = None
    fiber_g: Optional[float] = None
    sodium_mg: Optional[float] = None


class DailyNutrientRemaining(BaseModel):
    """
    Remaining nutrient values relative to profile targets.
    Null when consumed or target is unavailable. Negative indicates surplus.
    """
    calories_kcal: Optional[float] = None
    protein_g: Optional[float] = None
    carbohydrates_g: Optional[float] = None
    fat_g: Optional[float] = None
    fiber_g: Optional[float] = None
    sodium_mg: Optional[float] = None


class CategoryDistributionItem(BaseModel):
    """Calorie and meal count contribution for a single meal category."""
    logged_meal_count: int = 0
    calories_kcal: Optional[float] = None
    calorie_percentage: Optional[float] = None
    is_complete: bool = True


class MealCategoryDistribution(BaseModel):
    """Meal category distribution for actual consumed meals."""
    breakfast: CategoryDistributionItem = Field(default_factory=CategoryDistributionItem)
    lunch: CategoryDistributionItem = Field(default_factory=CategoryDistributionItem)
    snack: CategoryDistributionItem = Field(default_factory=CategoryDistributionItem)
    dinner: CategoryDistributionItem = Field(default_factory=CategoryDistributionItem)
    is_overall_complete: bool = True


class ProvenanceSummary(BaseModel):
    """Data quality and reference provenance counts."""
    total_logged_meals: int = 0
    verified_reference_count: int = 0
    estimated_reference_count: int = 0
    incomplete_nutrient_record_count: int = 0


class DataCompletenessSummary(BaseModel):
    """Detailed nutrient completeness audit."""
    is_calories_complete: bool = True
    is_protein_complete: bool = True
    is_carbs_complete: bool = True
    is_fat_complete: bool = True
    is_fiber_complete: bool = True
    is_sodium_complete: bool = True
    missing_nutrients: List[str] = Field(default_factory=list)
    status_description: str = "Complete nutrient data"


class DailyAnalyticsResponse(BaseModel):
    """Comprehensive daily nutrition analytics response."""
    success: bool = True
    date: str = Field(..., description="Local calendar date in YYYY-MM-DD")
    timezone: str = Field(..., description="Active IANA timezone used for boundaries")
    day_status: Literal["logged", "partial", "no_data"] = Field(
        ...,
        description="Logging coverage status: 'logged', 'partial', or 'no_data'. Describes logging coverage only, does not infer skipped meals."
    )
    logged_meal_count: int = Field(0, ge=0)
    nutrients: DailyNutrientTotals
    targets: NutritionTargets
    remaining: DailyNutrientRemaining
    progress: Dict[str, Optional[TargetProgress]]
    meal_distribution: MealCategoryDistribution
    provenance_summary: ProvenanceSummary
    data_completeness: DataCompletenessSummary


class NutrientAverageMetric(BaseModel):
    """Weekly average calculation for a specific nutrient."""
    average_value: Optional[float] = None
    included_days_count: int = 0
    excluded_no_data_days_count: int = 0
    excluded_incomplete_days_count: int = 0
    is_eligible: bool = False
    explanation: str


class WeeklyNutrientAverages(BaseModel):
    """Weekly logged-day averages computed from complete data days only."""
    calories_kcal: NutrientAverageMetric
    protein_g: NutrientAverageMetric
    carbohydrates_g: NutrientAverageMetric
    fat_g: NutrientAverageMetric
    fiber_g: NutrientAverageMetric
    sodium_mg: NutrientAverageMetric


class WeeklyCompletenessSummary(BaseModel):
    """Overall week data quality summary."""
    total_days: int = 7
    days_with_data: int = 0
    days_with_partial_data: int = 0
    days_without_data: int = 0
    complete_nutrient_days_count: int = 0
    provenance_summary: ProvenanceSummary


class WeeklyAnalyticsResponse(BaseModel):
    """Comprehensive multi-day / weekly nutrition analytics response."""
    success: bool = True
    start_date: str = Field(..., description="Start local date (YYYY-MM-DD)")
    end_date: str = Field(..., description="End local date (YYYY-MM-DD)")
    timezone: str = Field(..., description="Active IANA timezone")
    daily_breakdown: List[DailyAnalyticsResponse]
    days_with_data: int
    days_with_partial_data: int
    days_without_data: int
    averages: WeeklyNutrientAverages
    targets: NutritionTargets
    data_completeness: WeeklyCompletenessSummary
    generated_at: str


# ---------------------------------------------------------------------------
# Phase 5E Stage 5: Saved Meal Plan & Meal Progress Insights
# ---------------------------------------------------------------------------

PlanCompletionStatus = Literal["completed", "in_progress", "not_started", "unavailable"]


class NutrientDifferenceValues(BaseModel):
    """
    Signed differences (logged - planned) for nutritional comparisons.
    Allows negative values (when logged is less than planned).
    Explicit None distinguishes missing/unassayed comparisons from exact 0.0g difference.
    """
    calories_kcal: Optional[float] = None
    protein_g: Optional[float] = None
    carbohydrates_g: Optional[float] = None
    fat_g: Optional[float] = None
    fiber_g: Optional[float] = None
    sodium_mg: Optional[float] = None


class SlotNutrientComparison(BaseModel):
    """Nutrient comparison between a planned slot and its explicitly linked consumed meal log."""
    slot_id: str
    day_number: int
    meal_category: str
    food_id: Optional[str] = None
    dish_name: Optional[str] = None
    portion_weight_g: Optional[float] = None
    is_eligible: bool = True
    is_linked: bool = False
    linked_log_id: Optional[str] = None
    planned_nutrients: Optional[DailyNutrientValues] = None
    logged_nutrients: Optional[DailyNutrientValues] = None
    nutrient_differences: Optional[NutrientDifferenceValues] = None
    is_comparison_available: bool = False
    status_note: Optional[str] = None


class DayPlanProgress(BaseModel):
    """Daily grouping of planned slots and their linked consumption progress."""
    day_number: int
    slots: List[SlotNutrientComparison]
    planned_totals: DailyNutrientValues
    logged_totals: Optional[DailyNutrientValues] = None
    is_day_complete: bool = False


class PlanProgressSummary(BaseModel):
    """High-level progress summary for a saved meal plan."""
    plan_id: str
    plan_name: str
    planning_period: str
    created_at: str
    total_days: int
    total_slots: int
    eligible_slots_count: int
    linked_slots_count: int
    unlinked_slots_count: int
    completion_status: PlanCompletionStatus
    completion_percentage: Optional[float] = None
    planned_nutrition_summary: DailyNutrientValues
    logged_nutrition_summary: Optional[DailyNutrientValues] = None
    is_comparison_available: bool = False
    observations: List[str] = Field(default_factory=list)


class PlansProgressResponse(BaseModel):
    """Response containing progress summaries for all saved meal plans."""
    success: bool = True
    total_plans: int
    plans: List[PlanProgressSummary]


class PlanDetailProgressResponse(BaseModel):
    """Detailed progress breakdown and slot comparisons for a single saved meal plan."""
    success: bool = True
    plan_id: str
    plan_name: str
    planning_period: str
    created_at: str
    completion_status: PlanCompletionStatus
    completion_percentage: Optional[float] = None
    total_slots: int
    eligible_slots_count: int
    linked_slots_count: int
    unlinked_slots_count: int
    daily_breakdown: List[DayPlanProgress]
    planned_totals: DailyNutrientValues
    logged_totals: Optional[DailyNutrientValues] = None
    nutrient_differences: Optional[NutrientDifferenceValues] = None
    is_comparison_available: bool = False
    observations: List[str] = Field(default_factory=list)


class FrequentFoodItem(BaseModel):
    """Aggregated logging frequency and portion metrics for a single canonical food_id."""
    food_id: str
    dish_name: str
    logged_count: int
    last_logged_at: str
    total_weight_g: float
    average_portion_g: float
    total_calories_kcal: Optional[float] = None
    average_calories_kcal: Optional[float] = None
    average_nutrients: DailyNutrientValues
    nutrition_provenance: str
    cuisine: Optional[str] = None
    category: Optional[str] = None


class FrequentFoodsResponse(BaseModel):
    """Frequently logged food intelligence within a specific time period."""
    success: bool = True
    period: str = Field(..., description="Selected query period (7d, 30d, 90d, all)")
    start_date: Optional[str] = None
    end_date: Optional[str] = None
    timezone: str
    total_unique_foods: int
    total_logged_meals: int
    items: List[FrequentFoodItem]
    observations: List[str] = Field(default_factory=list)


class CuisineDistributionItem(BaseModel):
    """Meal count and percentage for an authentic cuisine category."""
    cuisine: str
    display_name: str
    logged_count: int
    percentage: float
    is_unclassified: bool = False


class CuisineInsightsResponse(BaseModel):
    """Cuisine diversity and distribution insights based on actual logged foods."""
    success: bool = True
    period: str = Field(..., description="Selected query period (7d, 30d, 90d, all)")
    start_date: Optional[str] = None
    end_date: Optional[str] = None
    timezone: str
    total_logged_meals: int
    total_identified_meals: int
    unclassified_count: int
    distribution: List[CuisineDistributionItem]
    explicit_profile_cuisines: List[str] = Field(
        default_factory=list,
        description="Explicit user cuisines configured in user profile (presented separately)"
    )
    planned_plan_cuisines: List[str] = Field(
        default_factory=list,
        description="Distinct cuisines appearing in saved meal plans (presented separately)"
    )
    observations: List[str] = Field(default_factory=list)


# ---------------------------------------------------------------------------
# Phase 5E Stage 6: Data Export, Deletion & Privacy Management
# ---------------------------------------------------------------------------

class PrivacyInventoryItem(BaseModel):
    """Inventory item detailing stored personal data categories."""
    category: str
    display_name: str
    description: str
    record_count: int
    is_exportable: bool = True
    is_deletable: bool = True
    last_updated: Optional[str] = None


class PrivacyInventoryResponse(BaseModel):
    """Personal data inventory and storage transparency metadata."""
    success: bool = True
    profile_id: str
    storage_type: str = "Local SQLite Database"
    database_path: str
    items: List[PrivacyInventoryItem]
    total_user_records: int
    architecture_notice: str = (
        "FoodVision AI stores personal nutrition records in a local SQLite database. "
        "No cloud synchronization or external third-party tracking is configured."
    )


class ExportMetadata(BaseModel):
    """Auditable metadata describing an export snapshot."""
    format: str
    schema_version: str = "1.0.0"
    application: str = "FoodVision AI"
    export_timestamp_utc: str
    profile_id: str
    record_counts: Dict[str, int]
    included_sections: List[str]
    excluded_sections: List[str]
    data_provenance: str = "FoodVision AI Local SQLite Database"


class NutritionDataExportJSON(BaseModel):
    """Complete, structured personal nutrition export payload."""
    export_metadata: ExportMetadata
    profile: Optional[UserNutritionProfile] = None
    meal_logs: Optional[List[LoggedMealRecord]] = None
    saved_meal_plans: Optional[List[Dict[str, Any]]] = None
    nutrition_analytics: Optional[Dict[str, Any]] = None
    data_dictionary: Dict[str, str] = Field(default_factory=dict)
    export_warnings: List[str] = Field(default_factory=list)


class ResetProfileResponse(BaseModel):
    """Response confirming reset of nutrition profile to documented application defaults."""
    success: bool = True
    profile_id: str
    message: str = "Nutrition profile reset to application defaults."
    profile: UserNutritionProfile


class DeleteAllUserDataRequest(BaseModel):
    """Request payload requiring explicit high-friction typed confirmation."""
    confirmation_phrase: str = Field(
        ...,
        description="Exact confirmation phrase: 'DELETE MY FOODVISION DATA'"
    )


class DeleteAllUserDataResponse(BaseModel):
    """Audit response confirming transactional deletion of all personal user data."""
    success: bool = True
    profile_id: str
    meal_logs_deleted: int
    saved_plans_deleted: int
    profile_reset: bool = True
    personal_records_remaining: int = 0
    message: str = (
        "All personal nutrition data has been permanently deleted from the local database. "
        "Profile has been reset to defaults with disclaimer acknowledged set to false."
    )





