"""
backend/schemas/ingredient_v3.py
================================
Pydantic v2 data contracts for FoodVision AI Phase 6D:
Ingredient Intelligence & Recipe Understanding.

Strictly distinguishes between visually detected surface ingredients,
model-inferred dish components, and recipe-reference knowledge.
"""

from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, Field


class DietaryCompliance(BaseModel):
    """
    Conservative dietary evaluation across five major lifestyle/dietary categories.
    Three-state semantics:
      True  = verified compliant with reliable recipe or laboratory data
      False = incompatible (e.g. contains animal meat, dairy, gluten)
      None  = unverified / recipe-dependent / insufficient evidence
    """
    vegetarian: Optional[bool] = Field(None, description="Lacto-ovo vegetarian suitability (null if unverified/recipe-dependent)")
    vegan: Optional[bool] = Field(None, description="Strict vegan plant-based suitability (null if unverified)")
    gluten_free: Optional[bool] = Field(None, description="Gluten-free suitability (null if cross-contact or flour unverified)")
    dairy_free: Optional[bool] = Field(None, description="Dairy-free suitability (null if whey/butter unverified)")
    nut_free: Optional[bool] = Field(None, description="Tree nut and peanut absence (null if cross-contact unverified)")
    evidence_status: Literal["verified_compliant", "incompatible", "recipe_dependent", "unverified"] = Field(
        "recipe_dependent",
        description="Audit verification confidence for dietary claims"
    )
    notes: Optional[str] = Field(None, description="Scientific context or ingredient variation caveats")


class IngredientItemV3(BaseModel):
    """
    Structured ingredient representation with explicit provenance and visual status.
    """
    ingredient_id: str = Field(..., description="Canonical ingredient key (e.g. 'tomato_sauce', 'mozzarella_cheese')")
    name: str = Field(..., description="Raw ingredient label")
    display_name: str = Field(..., description="Human-readable title case name")
    category: str = Field(..., description="High-level food group category")
    source: Literal["visually_detected", "model_inferred", "recipe_reference", "user_confirmed"] = Field(
        ...,
        description="Detection provenance: visually detected in image, inferred from dish, from reference recipe, or user-confirmed"
    )
    confidence: Optional[float] = Field(
        None,
        ge=0.0,
        le=1.0,
        description="Softmax confidence score if model-derived; null for deterministic recipe lookups"
    )
    confidence_percentage: Optional[str] = Field(None, description="Formatted confidence string or null")
    is_visible: bool = Field(False, description="True ONLY if ingredient is visually discernible on the surface")
    region_id: Optional[str] = Field(None, description="Linked Phase 6B segmentation region or bounding box ID")
    area_percentage: Optional[float] = Field(None, description="Visible surface area percentage [0.0 - 100.0] if segmented")
    dietary_attributes: Optional[DietaryCompliance] = Field(None, description="Dietary classification for this ingredient")
    common_allergens: List[str] = Field(default_factory=list, description="Common food allergens associated with ingredient")
    color_hex: Optional[str] = Field(None, description="Color code used for visual mask overlay")
    provenance: Optional[str] = Field(None, description="Database or literature provenance citation")


class RecipeVariationV3(BaseModel):
    """
    Alternative culinary preparation or recipe variation for a dish.
    """
    variation_id: str = Field(..., description="Unique variation slug (e.g. 'thin_crust', 'veggie_supreme')")
    variation_name: str = Field(..., description="Display title for recipe variation")
    description: str = Field(..., description="Summary of culinary alterations")
    added_ingredients: List[str] = Field(default_factory=list, description="Ingredients introduced in this variation")
    substituted_ingredients: Dict[str, str] = Field(
        default_factory=dict,
        description="Substitutions made (e.g. {'beef_patty': 'black_bean_patty'})"
    )
    dietary_impact: Optional[DietaryCompliance] = Field(None, description="Modified dietary status for this variation")


class RecipeReferenceV3(BaseModel):
    """
    Authoritative culinary recipe profile mapping dishes to canonical and optional ingredients.
    """
    dish_id: str = Field(..., description="Canonical dish key (e.g. 'pizza', 'hamburger')")
    display_name: str = Field(..., description="Dish title name")
    cuisine: str = Field(..., description="Culinary tradition or origin")
    primary_category: str = Field(..., description="Course role: entree, side, dessert, salad, snack")
    canonical_ingredients: List[IngredientItemV3] = Field(
        default_factory=list,
        description="Core ingredients standard in canonical recipes"
    )
    variations: List[RecipeVariationV3] = Field(
        default_factory=list,
        description="Documented culinary variations"
    )
    dietary_profile: DietaryCompliance = Field(..., description="Default baseline dietary classification")
    allergens_present: List[str] = Field(default_factory=list, description="Allergens present in canonical formulation")
    source_citation: str = Field(..., description="Scientific or culinary source (e.g. USDA FoodData Central)")
    notes: Optional[str] = Field(None, description="Audit notes on hidden ingredients or preparation caveats")


class IngredientAnalysisV3Response(BaseModel):
    """
    Comprehensive response for Phase 6D Ingredient Intelligence & Recipe Understanding.
    """
    success: bool = True
    dish_detected: Optional[str] = Field(None, description="Identified food dish key if recognized")
    dish_display_name: Optional[str] = Field(None, description="Human-readable dish name")
    dish_confidence: Optional[float] = Field(None, description="Confidence of dish classification if available")
    ingredients_count: int = Field(0, description="Total unique ingredients catalogued in this response")
    visually_detected_count: int = Field(0, description="Count of ingredients visually confirmed on surface")
    recipe_inferred_count: int = Field(0, description="Count of ingredients added from recipe knowledge base")
    ingredients: List[IngredientItemV3] = Field(default_factory=list, description="Full ingredient item list")
    recipe_reference: Optional[RecipeReferenceV3] = Field(
        None,
        description="Complete recipe profile if dish is in knowledge base"
    )
    dietary_summary: DietaryCompliance = Field(..., description="Conservative aggregate dietary suitability")
    potential_allergens: List[str] = Field(default_factory=list, description="Informational allergen references")
    overlay_png_base64: Optional[str] = Field(None, description="Base64 RGBA PNG mask overlay if visual masks exist")
    model_metadata: Dict[str, Any] = Field(
        default_factory=dict,
        description="Active model versions, checkpoint hashes, and validation status"
    )
    processing_time_ms: float = Field(..., description="Total pipeline latency in milliseconds")
    disclaimers: List[str] = Field(
        default_factory=lambda: [
            "Visible Surface Limitation: Optical analysis identifies visible surface elements. It cannot verify dissolved seasonings, salt, sugar, cooking oils, or internal fillings.",
            "Recipe Knowledge Caveat: Recipe ingredients represent canonical preparations and possible compositions, not an empirical chemical assay of this specific plate.",
            "Allergen & Clinical Notice: Ingredient predictions cannot guarantee allergen absence or detect cross-contact. Not intended for clinical or medical management."
        ],
        description="Required safety and scientific disclaimers"
    )


class IngredientCatalogItem(BaseModel):
    """
    Catalog entry for an individual ingredient in the knowledge base.
    """
    ingredient_id: str
    name: str
    display_name: str
    category: str
    common_aliases: List[str] = Field(default_factory=list)
    common_allergens: List[str] = Field(default_factory=list)
    dietary_flags: DietaryCompliance
    color_hex: str
    reference_source: str


class IngredientCatalogResponse(BaseModel):
    """
    Full catalog of supported ingredients and food categories.
    """
    total_count: int
    categories: List[str]
    ingredients: List[IngredientCatalogItem]
    disclaimer: str = Field(
        "Catalog provides standardized nutritional and culinary attributes for known ingredients. "
        "Dietary flags reflect pure, unadulterated ingredient baselines.",
        description="Catalog disclaimer"
    )

