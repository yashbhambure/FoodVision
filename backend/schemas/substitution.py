"""
backend/schemas/substitution.py
===============================
Pydantic data contracts for Smart Food Substitution Engine (Phase 3B).
Provides strongly typed, validated models for dietary eligibility,
macronutrient similarity, wellness-goal alignment, culinary compatibility,
user preferences, transparent trade-offs, and zero-match suggestions.

Specification Baseline:
- Phase 3A Architecture Audit Revision 2.3.
- Enforces two-stage pipeline: Stage 1 hard eligibility, Stage 2 soft scoring.
- Three-state boolean semantics (true, false, null) for dietary attributes.
- Independent goal-specific evaluability tracking (never conflated with Stage 1 dietary filters).
- Transparent disclaimer: Recommendations are nutritional comparisons, not medical advice.
"""

from enum import Enum
from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, Field, field_validator, model_validator

from backend.schemas.nutrition import NutrientValues


class DietaryRestriction(str, Enum):
    """Supported lifestyle dietary restrictions for hard Stage 1 eligibility filtering."""
    VEGAN = "vegan"
    VEGETARIAN = "vegetarian"
    DAIRY_FREE = "dairy_free"
    GLUTEN_FREE = "gluten_free"


class WellnessGoal(str, Enum):
    """Supported directional wellness goals for continuous piecewise Stage 2 scoring."""
    CALORIE_REDUCTION = "calorie_reduction"
    HIGH_PROTEIN = "high_protein"
    LOW_SODIUM = "low_sodium"
    LOW_SATURATED_FAT = "low_saturated_fat"
    HIGH_FIBER = "high_fiber"


class DietaryFlags(BaseModel):
    """
    Three-state boolean dietary attributes.
    - True: Supported by authoritative evidence and canonical recipe assumptions.
    - False: Incompatible with the restriction.
    - None (null): Insufficient evidence or recipe-dependent variability.
    """
    vegan: Optional[bool] = Field(None, description="True=verified vegan, False=contains animal products, None=recipe-dependent")
    vegetarian: Optional[bool] = Field(None, description="True=lacto-ovo vegetarian, False=meat/poultry/fish, None=recipe-dependent enzyme/broth")
    dairy_free: Optional[bool] = Field(None, description="True=verified dairy-free, False=contains dairy, None=recipe-dependent ghee/butter")
    gluten_free: Optional[bool] = Field(None, description="True=verified naturally gluten-free, False=wheat/barley/rye, None=cross-contact / starch dusting")


class DietaryProfile(BaseModel):
    """
    Exhaustive dietary metadata and culinary classification for a reference food dish.
    """
    food_key: str = Field(..., description="Canonical snake_case class key")
    display_name: str = Field(..., description="Human-readable dish name")
    food_id: str = Field(..., description="Unique record identifier")
    fdc_id: str = Field(..., description="USDA FoodData Central accession ID")
    dietary_flags: DietaryFlags = Field(..., description="Three-state dietary compliance attributes")
    common_allergens: List[str] = Field(default_factory=list, description="Informational list of common allergens")
    evidence_status: Literal["verified_authoritative", "verified_canonical", "canonical_basis", "recipe_dependent"] = Field(
        ..., description="Evidence reliability category"
    )
    canonical_recipe_assumptions: str = Field(..., description="Standard ingredient formulation evaluated")
    audit_notes: str = Field(..., description="Detailed peer-reviewed audit and preparation caveats")
    primary_category: str = Field(..., description="Broad culinary classification (entree, side, snack_appetizer, dessert, salad)")
    specific_role: str = Field(..., description="Specific functional role in meal architecture")
    secondary_role: str = Field(..., description="Secondary / adjacent functional role")
    cuisine: str = Field(..., description="Primary culinary culture or tradition")
    cuisines: List[str] = Field(default_factory=list, description="Array of matching regional cuisines")


class UserPreferences(BaseModel):
    """
    User preference inputs managed client-side and submitted per request.
    """
    preferred_categories: List[str] = Field(
        default_factory=list,
        description="List of preferred food categories (e.g. ['Legumes & Appetizers', 'Seafood & Rice Dishes'])"
    )
    preferred_cuisines: List[str] = Field(
        default_factory=list,
        description="List of preferred cuisine traditions (e.g. ['Mediterranean', 'Japanese'])"
    )
    excluded_food_keys: List[str] = Field(
        default_factory=list,
        description="Explicit food class keys to reject in Stage 1 hard filtering"
    )


class DataCompletenessInfo(BaseModel):
    """
    Evaluates reporting depth of 14 standard reference nutrients.
    Distinct from classifier confidence or nutritional quality.
    """
    coverage_ratio: float = Field(..., ge=0.0, le=1.0, description="Proportion of 14 core nutrients assayed")
    evaluated_nutrients_count: int = Field(..., ge=0, le=14, description="Number of assayed nutrients with valid data")
    total_nutrients_count: int = Field(14, description="Total benchmark nutrients (14 core nutrients)")
    badge: Literal["HIGH", "MODERATE", "LIMITED"] = Field(
        ..., description="HIGH (>=90%), MODERATE (70-89%), LIMITED (<70%)"
    )
    missing_nutrients: List[str] = Field(default_factory=list, description="Names of unassayed nutrients")


class NutrientDelta(BaseModel):
    """
    Quantitative absolute and relative difference between original and candidate foods for a single nutrient.
    """
    nutrient_name: str = Field(..., description="Standard nutrient identifier")
    unit: str = Field(..., description="Measurement unit (kcal, g, mg, ug)")
    base_value: Optional[float] = Field(None, description="Nutrient value in base dish")
    candidate_value: Optional[float] = Field(None, description="Nutrient value in candidate dish")
    absolute_delta: Optional[float] = Field(None, description="Candidate - Base value")
    percentage_delta: Optional[float] = Field(
        None, description="((Candidate - Base) / Base) * 100; None if base is zero or unassayed"
    )
    trade_off_type: Literal["favorable", "neutral", "adverse", "uncomparable"] = Field(
        ..., description="Directional nutritional assessment relative to common health targets"
    )


class NutritionalComparison(BaseModel):
    """
    Comprehensive nutritional comparison between base dish and alternative dish.
    """
    mode: Literal["per_100g", "per_serving"] = Field("per_100g", description="Comparison normalization basis")
    base_serving_weight_g: Optional[float] = None
    candidate_serving_weight_g: Optional[float] = None
    deltas: Dict[str, NutrientDelta] = Field(default_factory=dict, description="Nutrient deltas mapped by nutrient name")
    key_trade_offs: List[str] = Field(default_factory=list, description="Plain-language disclosures of nutritional compromises")


class ScoringBreakdown(BaseModel):
    """
    Detailed, unrounded mathematical components composing the final recommendation score.
    S(A, B) = 100 * (0.30*N + 0.25*C + 0.30*G + 0.15*P)
    """
    macronutrient_distance: Optional[float] = Field(None, ge=0.0, description="Euclidean distance in normalized macro space (d_macro)")
    macronutrient_similarity: Optional[float] = Field(None, ge=0.0, le=1.0, description="Exponential profile similarity N = exp(-0.5 * d_macro)")
    culinary_compatibility: float = Field(..., ge=0.0, le=1.0, description="Taxonomy-derived culinary role compatibility (C)")
    goal_alignment_score: Optional[float] = Field(None, ge=0.0, le=1.0, description="Aggregate active wellness-goal score (G); None if unevaluable")
    individual_goal_scores: Dict[str, Optional[float]] = Field(
        default_factory=dict, description="Continuous score per active goal g_k in [0, 1]; None if unevaluable"
    )
    preference_score: float = Field(..., ge=0.0, le=1.0, description="Deterministic user preference affinity (P)")
    raw_composite_score: Optional[float] = Field(None, ge=0.0, le=100.0, description="Full precision unrounded score in [0, 100]; None if unevaluable")
    composite_score: Optional[float] = Field(None, ge=0.0, le=100.0, description="Final score rounded to 1 decimal place; None if unevaluable")
    active_goals_evaluated: List[str] = Field(default_factory=list, description="Active goals successfully scored")
    unevaluable_goals: List[str] = Field(default_factory=list, description="Active goals that could not be scored due to missing data")
    ranking_status: Literal["ranked", "unevaluable_goals"] = Field(
        "ranked", description="Whether candidate has a fully computed composite score or is unranked due to unevaluable active goals"
    )
    unevaluable_reason: Optional[str] = Field(None, description="Detailed explanation if ranking_status is unevaluable_goals")


class SubstitutionCandidate(BaseModel):
    """
    Fully scored and substantiated alternative dish result.
    """
    rank: Optional[int] = Field(None, ge=1, description="Recommendation rank order (1-indexed); None if unrankable")
    food_key: str = Field(..., description="Canonical snake_case class key of alternative dish")
    display_name: str = Field(..., description="Human-readable dish name")
    food_id: str = Field(..., description="Source reference identifier")
    food_category: str = Field(..., description="Broad culinary category")
    cuisine: str = Field(..., description="Cuisine tradition")
    composite_score: Optional[float] = Field(None, ge=0.0, le=100.0, description="Final recommendation score in [0, 100]; None if unevaluable_goals")
    ranking_status: Literal["ranked", "unevaluable_goals"] = Field("ranked", description="Explicit ranking evaluability status")
    is_rankable: bool = Field(True, description="True if candidate has complete evaluable goal data for composite scoring")
    scoring_breakdown: ScoringBreakdown = Field(..., description="Transparent breakdown of all score components")
    nutritional_comparison: NutritionalComparison = Field(..., description="Deltas and trade-offs against original food")
    data_completeness: DataCompletenessInfo = Field(..., description="Empirical assay completeness for candidate dish")
    dietary_flags: DietaryFlags = Field(..., description="Three-state dietary compliance attributes")
    common_allergens: List[str] = Field(default_factory=list, description="Informational allergen notices")
    dominant_trade_off: str = Field(..., description="Primary nutritional compromise or benefit statement")


class RejectionBreakdown(BaseModel):
    """Tally of candidates excluded during Stage 1 filtering."""
    rejected_by_dietary_filter: int = 0
    rejected_by_user_exclusion: int = 0
    rejected_by_self_substitution: int = 0
    rejected_by_insufficient_macro_data: int = 0


class InformationalSuggestion(BaseModel):
    """Actionable guidance presented to the user when filters produce zero or constrained matches."""
    action_type: Literal["TOGGLE_FILTER", "REMOVE_EXCLUSION", "DESELECT_GOAL"]
    filter_name: Optional[str] = None
    food_key: Optional[str] = None
    description: str
    projected_eligible_count: int = Field(..., ge=0)


class ZeroMatchContext(BaseModel):
    """Context returned when no candidates satisfy active hard filters."""
    reason: str = "NO_ELIGIBLE_CANDIDATES"
    summary: str = "No alternatives in the reference database meet your active dietary restrictions and exclusions."
    rejection_breakdown: RejectionBreakdown
    active_filters: Dict[str, Any]
    informational_suggestions: List[InformationalSuggestion] = Field(default_factory=list)


class SubstitutionRecommendationRequest(BaseModel):
    """
    Request model for generating food substitution recommendations.
    """
    base_food_key: str = Field(..., description="Food class key of the analyzed or selected dish")
    dietary_restrictions: List[DietaryRestriction] = Field(
        default_factory=list, description="Hard lifestyle filters (vegan, vegetarian, dairy_free, gluten_free)"
    )
    wellness_goals: List[WellnessGoal] = Field(
        default_factory=list, description="Directional health goals (calorie_reduction, high_protein, low_sodium, low_saturated_fat, high_fiber)"
    )
    preferences: Optional[UserPreferences] = Field(
        None, description="Optional user preferences (categories, cuisines, exclusions)"
    )
    serving_size: Optional[Literal["small", "medium", "large", "custom"]] = Field(
        None, description="Optional portion size tier for scaled comparisons"
    )
    custom_weight_g: Optional[float] = Field(
        None, ge=0.1, le=2000.0, description="Custom portion weight in grams (required if serving_size == 'custom')"
    )
    max_results: int = Field(5, ge=1, le=20, description="Maximum number of recommendations to return")

    @model_validator(mode="after")
    def validate_custom_serving(self) -> "SubstitutionRecommendationRequest":
        if self.serving_size == "custom" and self.custom_weight_g is None:
            raise ValueError("custom_weight_g is strictly required when serving_size is 'custom'")
        return self


class SubstitutionRecommendationResponse(BaseModel):
    """
    Top-level response payload delivering ranked food recommendations.
    Supports canonical catalog dishes, saved custom dishes, and recognized foods with graceful limitation disclosures.
    """
    success: bool = True
    base_food_key: str = Field(..., description="Food key of original analyzed food")
    base_display_name: str = Field(..., description="Display name of original food")
    total_candidates_evaluated: int = Field(..., description="Total reference catalog foods evaluated")
    eligible_candidates_count: int = Field(..., description="Number of candidates passing Stage 1 hard filters")
    ranked_candidates_count: int = Field(0, description="Number of candidates with evaluable composite scores")
    unevaluable_candidates_count: int = Field(0, description="Number of candidates with unevaluable active goals")
    recommendations: List[SubstitutionCandidate] = Field(
        default_factory=list, description="Ranked list of eligible substitution candidates (or unevaluable if none ranked)"
    )
    unevaluable_candidates: List[SubstitutionCandidate] = Field(
        default_factory=list, description="Eligible candidates that could not be ranked due to unevaluable active wellness goals"
    )
    zero_match_context: Optional[ZeroMatchContext] = Field(
        None, description="Diagnostics and suggestions if eligible_candidates_count == 0"
    )
    source_type: Literal[
        "verified_catalog",
        "custom_recipe",
        "partial_data",
        "unsupported_food",
        "no_recommendations",
    ] = Field("verified_catalog", description="Data resolution source type")
    catalog_availability: bool = Field(True, description="True if food exists in nutrition reference catalog")
    recipe_availability: bool = Field(False, description="True if recipe is available (custom dish or canonical)")
    available_nutrition: Optional[NutrientValues] = Field(None, description="Available baseline nutrition values, or None if unassayed")
    data_completeness_status: Optional[str] = Field("complete", description="Data completeness status")
    explicit_limitations: Optional[str] = Field(None, description="Notice explaining limitations or absence of reference data")
    disclaimer: str = Field(
        "Nutritional recommendations are data-driven comparisons derived from authoritative food composition databases "
        "and deterministic culinary taxonomies. They do not constitute medical, clinical nutrition, or allergy advice, "
        "nor do they guarantee specific health outcomes. Always consult a qualified healthcare provider for personalized medical nutrition therapy.",
        description="Mandatory scientific and clinical disclaimer"
    )


class CandidateComparisonItem(BaseModel):
    """
    Direct comparison profile for an alternative food against the base food.
    """
    food_key: str = Field(..., description="Canonical snake_case class key")
    display_name: str = Field(..., description="Human-readable dish name")
    food_id: str = Field(..., description="Unique record identifier")
    food_category: str = Field(..., description="Broad culinary classification")
    cuisine: str = Field(..., description="Primary culinary culture or tradition")
    culinary_compatibility: float = Field(..., ge=0.0, le=1.0, description="Taxonomy-derived culinary role compatibility score")
    nutritional_comparison: NutritionalComparison = Field(..., description="Nutrient deltas, percentage differences, and trade-offs")
    data_completeness: DataCompletenessInfo = Field(..., description="Empirical assay completeness for candidate dish")
    dietary_flags: DietaryFlags = Field(..., description="Three-state dietary compliance attributes")
    common_allergens: List[str] = Field(default_factory=list, description="Informational allergen notices")
    dominant_trade_off: str = Field(..., description="Primary nutritional trade-off summary")


class SubstitutionCompareRequest(BaseModel):
    """
    Request model for comparing a base food against one or more explicitly specified candidates.
    """
    base_food_key: str = Field(..., description="Canonical class key of original food")
    candidate_food_keys: List[str] = Field(
        ...,
        min_length=1,
        max_length=10,
        description="List of alternative food class keys to compare against (1 to 10 candidates)",
    )
    serving_size: Optional[Literal["small", "medium", "large", "custom"]] = Field(
        None, description="Optional portion size tier for scaled comparisons (default: per_100g)"
    )
    custom_weight_g: Optional[float] = Field(
        None, ge=0.1, le=2000.0, description="Custom portion weight in grams (required if serving_size == 'custom')"
    )

    @model_validator(mode="after")
    def validate_compare_request(self) -> "SubstitutionCompareRequest":
        if self.serving_size == "custom" and self.custom_weight_g is None:
            raise ValueError("custom_weight_g is strictly required when serving_size is 'custom'")
        return self


class SubstitutionCompareResponse(BaseModel):
    """
    Response model for direct side-by-side comparison of base food with candidates.
    """
    success: bool = True
    base_food_key: str = Field(..., description="Canonical class key of original food")
    base_display_name: str = Field(..., description="Display name of original food")
    base_food_id: str = Field(..., description="Record identifier of original food")
    base_food_category: str = Field(..., description="Broad culinary classification of original food")
    base_cuisine: str = Field(..., description="Cuisine tradition of original food")
    base_serving_weight_g: Optional[float] = Field(None, description="Serving weight in grams evaluated (if serving-scaled)")
    base_nutrients: NutrientValues = Field(..., description="Baseline nutrient values (per-100g or serving-scaled)")
    comparisons: List[CandidateComparisonItem] = Field(
        default_factory=list, description="Comparative evaluation for each requested candidate food"
    )
    disclaimer: str = Field(
        "Nutritional comparisons are data-driven evaluations derived from authoritative food composition databases "
        "and deterministic culinary taxonomies. They do not constitute medical, clinical nutrition, or allergy advice, "
        "nor do they guarantee specific health outcomes. Always consult a qualified healthcare provider for personalized medical nutrition therapy.",
        description="Mandatory scientific and clinical disclaimer"
    )


class SubstitutionPreferencesConfigResponse(BaseModel):
    """
    Stateless discovery model exposing supported preference dimensions,
    filter enums, culinary categories, and client-side default state.
    """
    success: bool = True
    supported_categories: List[str] = Field(
        default_factory=list,
        description="Supported culinary categories derived from reference database (e.g. entree, side, dessert, salad)"
    )
    supported_cuisines: List[str] = Field(
        default_factory=list,
        description="Supported regional cuisines derived from reference database"
    )
    supported_dietary_restrictions: List[str] = Field(
        default_factory=list,
        description="Supported Stage 1 hard lifestyle filters"
    )
    supported_wellness_goals: List[str] = Field(
        default_factory=list,
        description="Supported Stage 2 continuous wellness goals"
    )
    default_preferences: UserPreferences = Field(
        ...,
        description="Default client preference configuration for fresh user sessions"
    )
    storage_notice: str = Field(
        "User preferences are client-managed in browser localStorage. FoodVision AI does not persist, "
        "track, or synchronize user preferences on backend servers.",
        description="Explicit client-managed storage architecture notice"
    )
    disclaimer: str = Field(
        "Nutritional preferences are used to align recommendation ranking with personal taste and lifestyle targets. "
        "They do not replace individualized medical advice or allergen management protocols.",
        description="Informational disclaimer"
    )
