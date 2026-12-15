"""
backend/schemas/custom_recipe.py
================================
Pydantic schemas for FoodVision AI Version 3.0:
Custom Dish Learning & Recipe Intelligence System.

Covers:
- Structured ingredients with standard measurement units.
- Preparation and cooking steps with duration, temperature, and notes.
- Recipe provenance (manual, AI-suggested, verified reference).
- Approximate recipe-level nutrition estimates calculated via existing nutrition catalog.
- Complete custom dish recipe profiles.
"""

from datetime import datetime, timezone
from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, Field, computed_field, field_validator, model_validator

SUPPORTED_RECIPE_UNITS = [
    "g",
    "kg",
    "ml",
    "litre",
    "teaspoon",
    "tablespoon",
    "cup",
    "piece",
    "slice",
    "pinch",
    "to taste",
]


class RecipeIngredient(BaseModel):
    """
    Structured recipe ingredient record.
    Supports standard culinary units and optional preparation notes.
    """
    id: str = Field(default="", description="Unique identifier for the ingredient entry")
    name: str = Field(..., min_length=1, max_length=100, description="Ingredient name (e.g. Basmati Rice)")
    quantity: float = Field(..., ge=0.0, le=100000.0, description="Numerical quantity")
    unit: str = Field(..., description="Measurement unit (e.g. g, kg, ml, teaspoon, tablespoon, cup, etc.)")
    preparation_notes: Optional[str] = Field(default=None, max_length=200, description="Optional notes (e.g. finely chopped, soaked 15m)")
    order: int = Field(default=0, ge=0, description="Display order index")

    @field_validator("name")
    @classmethod
    def validate_name(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("Ingredient name cannot be empty or whitespace.")
        return cleaned

    @field_validator("unit")
    @classmethod
    def validate_unit(cls, v: str) -> str:
        clean_unit = v.strip().lower()
        if clean_unit not in [u.lower() for u in SUPPORTED_RECIPE_UNITS]:
            raise ValueError(
                f"Unsupported measurement unit '{v}'. Supported units: {', '.join(SUPPORTED_RECIPE_UNITS)}"
            )
        return clean_unit


class RecipeStep(BaseModel):
    """
    Step-by-step preparation or cooking instruction.
    """
    step_number: int = Field(..., ge=1, le=100, description="1-indexed sequence number")
    title: Optional[str] = Field(default=None, max_length=100, description="Optional concise title for the step")
    instructions: str = Field(..., min_length=3, max_length=2000, description="Detailed instruction text")
    duration_minutes: Optional[int] = Field(default=None, ge=0, le=1440, description="Estimated duration in minutes")
    cooking_temperature: Optional[str] = Field(default=None, max_length=80, description="Optional temperature or heat setting")
    cooking_notes: Optional[str] = Field(default=None, max_length=500, description="Optional chef tips or visual cues")
    stage: Literal["preparation", "cooking"] = Field(default="cooking", description="Stage: preparation or cooking")

    @field_validator("stage", mode="before")
    @classmethod
    def normalize_stage(cls, v: Any) -> str:
        if isinstance(v, str):
            clean = v.strip().lower()
            if clean in ("prep", "preparation"):
                return "preparation"
            if clean in ("cooking", "cook"):
                return "cooking"
        return v

    @field_validator("instructions")
    @classmethod
    def validate_instructions(cls, v: str) -> str:
        cleaned = v.strip()
        if len(cleaned) < 3:
            raise ValueError("Step instructions must be at least 3 characters.")
        return cleaned


class RecipeProvenance(BaseModel):
    """
    Traceable recipe provenance record.
    Discloses whether recipe was manually authored, AI-suggested, or adapted from an external source.
    """
    source_type: Literal["manual", "ai_suggested", "verified_reference"] = Field(
        default="manual",
        description="Origin of recipe information"
    )
    source_name: Optional[str] = Field(default=None, max_length=150, description="Author or source title")
    source_url: Optional[str] = Field(default=None, max_length=500, description="Reference URL where applicable")
    retrieval_date: Optional[str] = Field(default=None, description="ISO timestamp of reference retrieval")
    attribution: Optional[str] = Field(default=None, max_length=500, description="Attribution or license note")
    is_ai_generated: bool = Field(default=False, description="Whether content was generated via AI suggestion")
    model_name: Optional[str] = Field(default=None, max_length=100, description="Identifier of the model used")


class RecipeNutritionEstimate(BaseModel):
    """
    Approximate nutritional estimation aggregated from structured ingredients.
    Calculated via FoodVision AI nutrition reference data.
    """
    calories_kcal: Optional[float] = Field(default=None, ge=0.0)
    protein_g: Optional[float] = Field(default=None, ge=0.0)
    carbohydrates_g: Optional[float] = Field(default=None, ge=0.0)
    fat_g: Optional[float] = Field(default=None, ge=0.0)
    fiber_g: Optional[float] = Field(default=None, ge=0.0)
    sodium_mg: Optional[float] = Field(default=None, ge=0.0)
    servings: int = Field(default=1, ge=1, le=50)
    completeness: Literal["complete", "partial", "unassayed"] = Field(
        default="unassayed",
        description="completeness status of the ingredient nutrition assay"
    )
    assayed_ingredients_count: int = Field(default=0, ge=0)
    total_ingredients_count: int = Field(default=0, ge=0)
    disclaimer: str = Field(
        default=(
            "Nutritional values are approximate estimates derived from catalog ingredients and "
            "portion assumptions. They do not constitute certified laboratory nutrition analysis."
        )
    )

    @property
    def calories(self) -> Optional[float]:
        return self.calories_kcal

    @property
    def matched_ingredient_count(self) -> int:
        return self.assayed_ingredients_count


class CustomDishRecipe(BaseModel):
    """
    Full recipe profile for a custom taught dish.
    """
    dish_name: str = Field(..., min_length=1, max_length=64, description="Canonical name of the dish")
    description: Optional[str] = Field(default=None, max_length=500, description="Short culinary summary")
    cuisine: Optional[str] = Field(default=None, max_length=60, description="Culinary tradition or cuisine")
    category: Optional[str] = Field(default=None, max_length=60, description="Meal type or food category")
    prep_time_minutes: Optional[int] = Field(default=None, ge=0, le=720, description="Active prep time in minutes")
    cook_time_minutes: Optional[int] = Field(default=None, ge=0, le=1440, description="Cooking time in minutes")
    servings: int = Field(default=1, ge=1, le=50, description="Number of standard portions produced")
    ingredients: List[RecipeIngredient] = Field(default_factory=list, description="Structured ingredient list")
    preparation_steps: List[RecipeStep] = Field(default_factory=list, description="Mise en place / prep steps")
    cooking_steps: List[RecipeStep] = Field(default_factory=list, description="Cooking instructions")
    cooking_tips: List[str] = Field(default_factory=list, description="Optional culinary advice and notes")
    dietary_flags: List[str] = Field(default_factory=list, description="List of dietary suitability tags")
    dietary_info: Optional[Dict[str, Optional[bool]]] = Field(
        default=None,
        description="Optional dietary suitability flags (vegetarian, vegan, gluten-free, etc.)"
    )
    provenance: RecipeProvenance = Field(default_factory=RecipeProvenance)
    nutrition: Optional[RecipeNutritionEstimate] = None
    created_at: Optional[str] = None
    updated_at: Optional[str] = None

    @model_validator(mode="before")
    @classmethod
    def populate_steps_and_dietary(cls, data: Any) -> Any:
        if isinstance(data, dict):
            # If unified 'steps' is passed in:
            steps = data.get("steps")
            if steps and isinstance(steps, list):
                if not data.get("preparation_steps") and not data.get("cooking_steps"):
                    prep_list = []
                    cook_list = []
                    for s in steps:
                        stage_val = "cooking"
                        if isinstance(s, dict):
                            stage_val = s.get("stage", "cooking")
                        elif hasattr(s, "stage"):
                            stage_val = s.stage
                        
                        if stage_val in ("prep", "preparation"):
                            prep_list.append(s)
                        else:
                            cook_list.append(s)
                    data["preparation_steps"] = prep_list
                    data["cooking_steps"] = cook_list

            # If dietary_flags is passed:
            flags = data.get("dietary_flags")
            if flags and isinstance(flags, list) and not data.get("dietary_info"):
                data["dietary_info"] = {str(f).lower(): True for f in flags}
            elif data.get("dietary_info") and not flags:
                data["dietary_flags"] = [k for k, v in data["dietary_info"].items() if v]

        return data

    @computed_field
    @property
    def steps(self) -> List[RecipeStep]:
        """Unified ordered steps list."""
        all_steps = list(self.preparation_steps) + list(self.cooking_steps)
        return sorted(all_steps, key=lambda s: s.step_number)


class SaveRecipeRequest(BaseModel):
    """
    Payload for creating or updating a custom dish recipe profile.
    """
    recipe: CustomDishRecipe


class SaveRecipeResponse(BaseModel):
    """
    Response after persisting a custom dish recipe profile.
    """
    success: bool = True
    dish_id: str
    dish_name: Optional[str] = None
    recipe: CustomDishRecipe
    message: str = "Recipe profile updated successfully."


class GenerateRecipeRequest(BaseModel):
    """
    Request for AI-assisted recipe suggestion draft.
    Requires only dish_name; cuisine, servings, and preferences are optional.
    """
    dish_name: str = Field(..., max_length=64, description="Dish name (e.g. Hyderabadi Chicken Biryani)")
    cuisine: Optional[str] = Field(default=None, max_length=60, description="Optional cuisine style")
    description: Optional[str] = Field(default=None, max_length=500, description="Optional context or user notes")
    servings: int = Field(default=4, ge=1, le=20, description="Number of portions to scale ingredients")
    key_ingredients: Optional[List[str]] = Field(default=None, description="Optional user-provided ingredients")
    dietary_preferences: Optional[List[str]] = Field(default=None, description="Optional dietary flags (e.g. vegetarian, nut-free)")


class GenerateRecipeResponse(BaseModel):
    """
    AI-assisted suggested draft recipe for user review and editing before saving.
    Supports both .suggested_recipe and .recipe accessors for frontend compatibility.
    """
    success: bool = True
    suggested_recipe: Optional[CustomDishRecipe] = None
    recipe: Optional[CustomDishRecipe] = None
    provider_name: str = "foodvision_recipe_assistant"
    model_name: Optional[str] = None
    message: str = "Recipe draft generated successfully."
    disclaimer: str = (
        "AI-Generated Suggestion: This recipe is an illustrative draft generated from culinary knowledge. "
        "Review and adjust ingredient quantities, cooking times, and temperatures before preparing."
    )

    @model_validator(mode="before")
    @classmethod
    def sync_recipe_fields(cls, data: Any) -> Any:
        if isinstance(data, dict):
            rec = data.get("recipe") or data.get("suggested_recipe")
            if rec is not None:
                if "recipe" not in data or data["recipe"] is None:
                    data["recipe"] = rec
                if "suggested_recipe" not in data or data["suggested_recipe"] is None:
                    data["suggested_recipe"] = rec
        return data


class CalculateNutritionRequest(BaseModel):
    """
    Calculates nutrition for a list of ingredients and servings.
    """
    ingredients: List[RecipeIngredient]
    servings: int = Field(default=1, ge=1, le=50)


class CalculateNutritionResponse(BaseModel):
    """
    Resulting nutrition estimate per serving.
    """
    success: bool = True
    nutrition: RecipeNutritionEstimate
