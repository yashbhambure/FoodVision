"""
backend/schemas/nutrition.py
============================
Pydantic data contracts for Smart Nutrition Intelligence (Phase 2).
Provides strongly typed models for nutrient values (per 100g and per serving),
traceable provenance citations, portion assumptions, and validation.

Scientific Invariants:
- Unavailable or unassayed nutrients return None (null in JSON), NEVER 0.0.
- Measured zeros (e.g. 0.0g fiber in steak) are preserved as 0.0.
- Custom serving weights are strictly validated (0.0 < grams <= 2000.0).
- Explicit units: kcal, grams (g), milligrams (mg), micrograms RAE (ug).
"""

from typing import Any, Dict, List, Literal, Optional, Tuple
from pydantic import BaseModel, Field, model_validator


class NutrientValues(BaseModel):
    """
    Standardized nutrient breakdown per 100g or per serving.
    
    Macronutrients are required numbers (>= 0.0).
    Fiber and all micronutrients are Optional; unassayed values MUST be None (null),
    distinguishing unknown from a genuine measured zero.
    """
    # Macronutrients (explicit units in field names)
    calories_kcal: float = Field(..., ge=0.0, description="Energy in kilocalories (kcal)")
    protein_g: float = Field(..., ge=0.0, description="Protein in grams (g)")
    carbohydrates_g: float = Field(..., ge=0.0, description="Total carbohydrates in grams (g)")
    fat_g: float = Field(..., ge=0.0, description="Total lipids / fat in grams (g)")
    fiber_g: Optional[float] = Field(None, ge=0.0, description="Total dietary fiber in grams (g); null if unavailable")

    # Micronutrients (Minerals in mg, Vitamins in mg or ug RAE)
    sodium_mg: Optional[float] = Field(None, ge=0.0, description="Sodium in milligrams (mg); null if unavailable")
    potassium_mg: Optional[float] = Field(None, ge=0.0, description="Potassium in milligrams (mg); null if unavailable")
    calcium_mg: Optional[float] = Field(None, ge=0.0, description="Calcium in milligrams (mg); null if unavailable")
    iron_mg: Optional[float] = Field(None, ge=0.0, description="Iron in milligrams (mg); null if unavailable")
    magnesium_mg: Optional[float] = Field(None, ge=0.0, description="Magnesium in milligrams (mg); null if unavailable")
    vitamin_a_rae_ug: Optional[float] = Field(None, ge=0.0, description="Vitamin A in micrograms RAE (ug); null if unavailable")
    vitamin_c_mg: Optional[float] = Field(None, ge=0.0, description="Vitamin C (ascorbic acid) in milligrams (mg); null if unavailable")
    cholesterol_mg: Optional[float] = Field(None, ge=0.0, description="Cholesterol in milligrams (mg); null if unavailable")
    saturated_fat_g: Optional[float] = Field(None, ge=0.0, description="Saturated fatty acids in grams (g); null if unavailable")


class ProvenanceInfo(BaseModel):
    """
    Traceable scientific citation and provenance metadata for reference data.
    """
    source_name: str = Field(..., description="Authoritative repository or agency name (e.g. USDA FoodData Central)")
    source_id: str = Field(..., description="Unique accession identifier (e.g. FDC ID 170419 or IFCT code)")
    source_url: str = Field(..., description="Verifiable canonical URL or permanent document locator")
    data_type: str = Field(..., description="Underlying assay category (e.g. SR Legacy, Foundation Foods, FNDDS Survey)")
    verification_status: Literal["verified_authoritative", "provisional_reference", "unverified_baseline"] = Field(
        ..., description="Verification status based on laboratory methodology and preparation concordance"
    )
    retrieval_date: str = Field(..., description="ISO 8601 date of data retrieval (YYYY-MM-DD)")
    citation_notes: Optional[str] = Field(None, description="Specific academic or survey reference details")
    licensing_notes: Optional[str] = Field(None, description="Licensing and redistribution terms")


class ServingAssumptions(BaseModel):
    """
    Dish-specific portion definitions and gram weight mappings.
    Portions vary systematically across dish types (e.g. a slice of pizza vs a bowl of salad).
    """
    standard_unit: str = Field(..., description="Natural portion unit descriptor (e.g. slice, bowl, order, piece)")
    weights_g: Dict[str, float] = Field(
        ..., description="Standard weights in grams mapping 'small', 'medium', 'large' keys"
    )
    density_notes: Optional[str] = Field(None, description="Physical dimensions or portion basis explanation")

    @model_validator(mode="after")
    def validate_weights(self) -> "ServingAssumptions":
        required_keys = {"small", "medium", "large"}
        missing = required_keys - set(self.weights_g.keys())
        if missing:
            raise ValueError(f"ServingAssumptions.weights_g missing required keys: {sorted(missing)}")
        
        for k in required_keys:
            val = self.weights_g[k]
            if not isinstance(val, (int, float)) or val <= 0.0 or val > 2000.0:
                raise ValueError(f"Serving weight for '{k}' must be between 0.1g and 2000.0g (got {val})")
        
        if not (self.weights_g["small"] < self.weights_g["medium"] < self.weights_g["large"]):
            raise ValueError(
                f"Serving weights must be strictly ascending: "
                f"small ({self.weights_g['small']}g) < medium ({self.weights_g['medium']}g) < large ({self.weights_g['large']}g)"
            )
        return self


class NutritionReferenceRecord(BaseModel):
    """
    Complete reference catalog record for a recognized food dish.
    """
    food_id: str = Field(..., description="Stable unique record identifier (e.g. usda_fdc_170419_pizza)")
    food_key: str = Field(..., description="Normalized snake_case class key matching classifier taxonomy (e.g. pizza)")
    display_name: str = Field(..., description="Human-readable dish name (e.g. Cheese Pizza)")
    food_category: str = Field(..., description="Broad culinary category (e.g. Baked Dishes & Entrees)")
    reference_description: str = Field(..., description="Exact laboratory or survey specimen description")
    preparation_type: str = Field(..., description="Preparation style (e.g. Restaurant baked, regular crust)")
    serving_assumptions: ServingAssumptions
    nutrients_per_100g: NutrientValues
    provenance: ProvenanceInfo
    limitations: Dict[str, str] = Field(
        default_factory=dict,
        description="Specific caveats regarding regional variations, cooking methods, and optical limitations"
    )


class NutritionEstimateRequest(BaseModel):
    """
    Request model for serving-scaled nutritional calculation.
    """
    food_key: str = Field(..., description="Food class key or registered dish key")
    serving_size: Literal["small", "medium", "large", "custom"] = Field(
        "medium", description="Desired serving size tier or 'custom'"
    )
    custom_weight_g: Optional[float] = Field(
        None, description="Custom portion weight in grams; strictly required when serving_size == 'custom'"
    )
    preparation_id: Optional[str] = Field(
        None, description="Optional specific reference preparation ID if multiple exist"
    )

    @model_validator(mode="after")
    def validate_serving_choice(self) -> "NutritionEstimateRequest":
        if self.serving_size == "custom":
            if self.custom_weight_g is None:
                raise ValueError("custom_weight_g is strictly required when serving_size is 'custom'")
            if self.custom_weight_g <= 0.0:
                raise ValueError(f"custom_weight_g must be strictly positive (> 0.0g), got {self.custom_weight_g}")
            if self.custom_weight_g > 2000.0:
                raise ValueError(f"custom_weight_g exceeds maximum sensible portion limit (2000.0g), got {self.custom_weight_g}")
        return self


class NutritionEstimateResponse(BaseModel):
    """
    Response model delivering deterministic nutritional estimates with full provenance.
    """
    success: bool = True
    food_key: str = Field(..., description="Queried food class key")
    food_id: str = Field(..., description="Source reference identifier")
    display_name: str = Field(..., description="Human-readable dish name")
    reference_description: str = Field(..., description="Detailed description of analyzed reference dish")
    preparation_type: str = Field(..., description="Reference preparation style")
    serving_size: str = Field(..., description="Applied serving size tier ('small', 'medium', 'large', 'custom')")
    serving_weight_g: float = Field(..., description="Calculated portion weight in grams")
    serving_label: str = Field(..., description="Human-friendly portion descriptor (e.g. '1 medium slice (107.0g)')")
    nutrients_per_100g: NutrientValues = Field(..., description="Reference values per 100 grams")
    nutrients_per_serving: NutrientValues = Field(..., description="Calculated values scaled to selected portion weight")
    available_micronutrients: List[str] = Field(default_factory=list, description="List of micronutrients with valid assay data")
    missing_micronutrients: List[str] = Field(default_factory=list, description="List of unsupported or unassayed micronutrients")
    provenance: ProvenanceInfo = Field(..., description="Data source, citation, and verification status")
    serving_assumptions: Optional[ServingAssumptions] = Field(None, description="Standard portion weight mappings")
    disclaimer: str = Field(
        "Nutritional values are calculated from verified laboratory reference profiles scaled to the selected portion weight. "
        "Photographic analysis classifies dish type only and cannot measure physical weight, dissolved sodium, "
        "or hidden cooking oils. This estimate is for informational purposes only.",
        description="Scientific limitation and optical estimation disclaimer"
    )
    limitations: Dict[str, str] = Field(default_factory=dict, description="Regional and preparation variations")


def calculate_serving_nutrients(nutrients_100g: NutrientValues, weight_g: float) -> Tuple[NutrientValues, List[str], List[str]]:
    """
    Deterministically computes nutrient values for a specific portion weight.
    Formula: Nutrient_per_serving = Nutrient_per_100g * (weight_g / 100.0)

    Preserves None as None (unavailable).
    Preserves 0.0 as 0.0 (measured zero).
    Rounds calories to 1 decimal place; macros and micros to 2 decimal places.

    Returns:
        (serving_nutrients, available_micronutrients, missing_micronutrients)
    """
    scale = weight_g / 100.0
    raw_dict = nutrients_100g.model_dump()
    scaled_dict: Dict[str, Any] = {}

    # Macronutrients
    scaled_dict["calories_kcal"] = round(raw_dict["calories_kcal"] * scale, 1)
    scaled_dict["protein_g"] = round(raw_dict["protein_g"] * scale, 2)
    scaled_dict["carbohydrates_g"] = round(raw_dict["carbohydrates_g"] * scale, 2)
    scaled_dict["fat_g"] = round(raw_dict["fat_g"] * scale, 2)
    
    if raw_dict.get("fiber_g") is not None:
        scaled_dict["fiber_g"] = round(raw_dict["fiber_g"] * scale, 2)
    else:
        scaled_dict["fiber_g"] = None

    # Micronutrient tracking
    available_micros: List[str] = []
    missing_micros: List[str] = []

    micro_fields = [
        "sodium_mg", "potassium_mg", "calcium_mg", "iron_mg", "magnesium_mg",
        "vitamin_a_rae_ug", "vitamin_c_mg", "cholesterol_mg", "saturated_fat_g"
    ]

    for field in micro_fields:
        val = raw_dict.get(field)
        if val is None:
            scaled_dict[field] = None
            missing_micros.append(field)
        else:
            scaled_dict[field] = round(val * scale, 2)
            available_micros.append(field)

    return NutrientValues(**scaled_dict), available_micros, missing_micros

