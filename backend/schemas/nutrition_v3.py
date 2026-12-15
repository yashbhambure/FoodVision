"""
backend/schemas/nutrition_v3.py
===============================
Pydantic v2 schemas for FoodVision AI Phase 6F:
Advanced Personalized Nutrition Intelligence.

Invariants:
- Preserves explicit null vs. zero distinction across all nutrient values.
- Differentiates confirmed logged meal consumption from unconfirmed planned slots.
- Provides explainable, non-medical dietary recommendations.
- Guarantees deterministic, reproducible metric calculations.
"""

import math
from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, Field


class MealFrequencyInsight(BaseModel):
    """Distribution of logged meals across standard dining slots."""
    meal_category: Literal["breakfast", "lunch", "dinner", "snack"] = Field(..., description="Meal slot category")
    count: int = Field(..., ge=0, description="Total meals logged in this category")
    percentage: float = Field(..., ge=0.0, le=100.0, description="Percentage of total logged meals")
    average_calories: Optional[float] = Field(None, ge=0.0, description="Average calories for meals in this category")


class FoodDiversityMetrics(BaseModel):
    """Quantitative measurement of dietary variety and culinary breadth."""
    unique_foods_count: int = Field(..., ge=0, description="Count of distinct foods logged")
    total_logged_entries: int = Field(..., ge=0, description="Total food entries logged")
    diversity_ratio: float = Field(..., ge=0.0, le=1.0, description="Ratio of unique foods to total entries")
    shannon_entropy: float = Field(..., ge=0.0, description="Shannon entropy score of food distribution")
    diversity_grade: Literal["low", "moderate", "high", "diverse"] = Field(..., description="Categorical diversity grading")
    unique_cuisines_count: int = Field(..., ge=0, description="Count of distinct cuisines logged")
    unique_categories_count: int = Field(..., ge=0, description="Count of distinct food categories logged")


class WeekOverWeekDelta(BaseModel):
    """Comparative delta between consecutive multi-day observation windows."""
    current_period_average: Optional[float] = Field(None, description="Average in the current observation window")
    previous_period_average: Optional[float] = Field(None, description="Average in the preceding comparison window")
    absolute_delta: Optional[float] = Field(None, description="Current minus previous average (preserves sign)")
    percentage_delta: Optional[float] = Field(None, description="Percentage change ((current - prev) / prev * 100)")
    direction: Literal["increased", "decreased", "stable", "insufficient_data"] = Field(
        ..., description="Direction of trend change"
    )


class NutritionalTrendComparison(BaseModel):
    """Trend comparison for core nutrients between consecutive observation windows."""
    calories: WeekOverWeekDelta = Field(..., description="Energy trend in kcal")
    protein_g: WeekOverWeekDelta = Field(..., description="Protein trend in grams")
    carbs_g: WeekOverWeekDelta = Field(..., description="Carbohydrates trend in grams")
    fat_g: WeekOverWeekDelta = Field(..., description="Dietary fat trend in grams")
    fiber_g: Optional[WeekOverWeekDelta] = Field(None, description="Dietary fiber trend (nullable if unassayed)")
    sodium_mg: Optional[WeekOverWeekDelta] = Field(None, description="Sodium trend (nullable if unassayed)")
    current_logged_days: int = Field(..., ge=0, description="Days with eligible logs in current period")
    previous_logged_days: int = Field(..., ge=0, description="Days with eligible logs in previous period")
    completeness_note: str = Field(..., description="Data completeness disclosure notice")


class RepeatedMealPattern(BaseModel):
    """Identification of repeated foods and potential dietary monotony."""
    food_id: str = Field(..., description="Canonical food identifier")
    dish_name: str = Field(..., description="Human-readable dish label")
    log_count: int = Field(..., ge=1, description="Times logged during analysis period")
    percentage_of_meals: float = Field(..., ge=0.0, le=100.0, description="Percentage of total meals consumed")
    monotony_flag: bool = Field(..., description="True if food frequency exceeds monotony threshold (>= 3 times)")
    suggestion: str = Field(..., description="Explainable variety suggestion")


class AdvancedNutritionInsightsResponse(BaseModel):
    """Comprehensive advanced nutrition insights and consumption patterns."""
    success: bool = Field(True, description="Operation status indicator")
    has_data: bool = Field(..., description="True if sufficient logged meals exist; False for empty/new user state")
    profile_id: str = Field(..., description="Target profile identifier")
    analysis_period: str = Field(..., description="Descriptive time horizon (e.g. '7d', '14d')")
    start_date: str = Field(..., description="Start of current observation window (YYYY-MM-DD)")
    end_date: str = Field(..., description="End of current observation window (YYYY-MM-DD)")
    total_meals_logged: int = Field(..., ge=0, description="Total confirmed meals logged in current window")
    logged_days_count: int = Field(..., ge=0, description="Distinct calendar days with logged meals")
    frequency_patterns: List[MealFrequencyInsight] = Field(default_factory=list, description="Meal category breakdowns")
    diversity_metrics: FoodDiversityMetrics = Field(..., description="Quantitative food variety metrics")
    week_over_week_trends: NutritionalTrendComparison = Field(..., description="Nutrient comparative trends")
    repeated_patterns: List[RepeatedMealPattern] = Field(default_factory=list, description="Repeated food analysis")
    cuisine_exposure: List[Dict[str, Any]] = Field(default_factory=list, description="Cuisine distribution and unexplored cuisines")
    summary_takeaways: List[str] = Field(default_factory=list, description="Key actionable dietary observations")
    disclaimers: List[str] = Field(default_factory=list, description="Medical and dietary limitation notices")


class PersonalizedFoodRecommendation(BaseModel):
    """Deterministic, explainable food recommendation."""
    recommendation_id: str = Field(..., description="Unique recommendation item identifier")
    food_id: str = Field(..., description="Catalog dish identifier")
    food_name: str = Field(..., description="Human-readable dish name")
    cuisine: str = Field(..., description="Authentic culinary cuisine")
    category: str = Field(..., description="Primary dining category")
    serving_weight_g: float = Field(..., ge=1.0, description="Reference serving size in grams")
    calories_kcal: float = Field(..., ge=0.0, description="Energy per serving in kcal")
    protein_g: float = Field(..., ge=0.0, description="Protein per serving in grams")
    carbs_g: float = Field(..., ge=0.0, description="Carbohydrates per serving in grams")
    fat_g: float = Field(..., ge=0.0, description="Fat per serving in grams")
    fiber_g: Optional[float] = Field(None, description="Fiber per serving in grams (nullable if unassayed)")
    recommendation_type: Literal["variety", "nutrient_gap", "substitution", "low_repetition"] = Field(
        ..., description="Driver of this recommendation"
    )
    reason: str = Field(..., description="Transparent, human-readable rationale citing user targets or habits")
    source_data: str = Field(..., description="Provenance citation (e.g. 'FoodVision Catalog / USDA FDC')")
    applicable_dietary_constraints: List[str] = Field(default_factory=list, description="Verified dietary constraints satisfied")
    uncertainty_or_limitation: str = Field(..., description="Portion and preparation variance disclosure")
    disclaimer: str = Field(..., description="Non-medical advice disclosure notice")


class PersonalizedRecommendationsResponse(BaseModel):
    """List of explainable food recommendations tailored to user profile."""
    success: bool = Field(True, description="Operation status indicator")
    profile_id: str = Field(..., description="Target profile identifier")
    active_dietary_constraints: List[str] = Field(default_factory=list, description="User's active dietary constraints applied")
    total_recommendations: int = Field(..., ge=0, description="Count of recommendations returned")
    recommendations: List[PersonalizedFoodRecommendation] = Field(default_factory=list, description="Ranked recommendations")
    explanation_summary: str = Field(..., description="High-level narrative explaining recommendation strategy")
    disclaimer: str = Field(..., description="Medical and dietary limitation notice")


class ContextualSubstitutionItem(BaseModel):
    """Specific food substitution with nutritional delta and culinary rationale."""
    original_food_id: str = Field(..., description="Target food being substituted")
    original_dish_name: str = Field(..., description="Original dish label")
    substitute_food_id: str = Field(..., description="Recommended alternative food ID")
    substitute_dish_name: str = Field(..., description="Recommended alternative dish name")
    cuisine_compatibility: float = Field(..., ge=0.0, le=1.0, description="Culinary compatibility score")
    dietary_compatibility: bool = Field(..., description="True if substitute satisfies user dietary constraints")
    calories_delta: float = Field(..., description="Substitute minus original calories (preserves sign)")
    protein_delta_g: float = Field(..., description="Substitute minus original protein in grams")
    tradeoff_explanation: str = Field(..., description="Explainable description of culinary and nutritional trade-offs")


class ContextualSubstitutionsResponse(BaseModel):
    """Response containing profile-tailored smart substitutions."""
    success: bool = Field(True, description="Operation status indicator")
    base_food_id: str = Field(..., description="Dish identifier requested")
    base_dish_name: str = Field(..., description="Base dish display name")
    substitutions: List[ContextualSubstitutionItem] = Field(default_factory=list, description="Tailored substitutes")
    disclaimer: str = Field(..., description="Standard nutritional substitution notice")

