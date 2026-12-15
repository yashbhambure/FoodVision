"""
backend/schemas/portion_v3.py
=============================
Pydantic v2 schemas for FoodVision AI Phase 6C Portion Estimation & Volume Intelligence.
Strictly distinguishes between visible image area, estimated volume, estimated weight,
and user-confirmed weight.
"""

from typing import List, Optional, Dict, Any
from pydantic import BaseModel, Field

from backend.schemas.recognition_v3 import BoundingBoxNormalized, BoundingBoxPixels


class VisibleAreaMetrics(BaseModel):
    """2D Surface area metrics extracted from image masks."""
    pixel_count: int = Field(..., ge=0, description="Total pixels enclosed by the food region mask")
    percentage_of_image: float = Field(..., ge=0.0, le=100.0, description="Fraction of total image area (0-100%)")
    metric_area_cm2: Optional[float] = Field(None, ge=0.0, description="Calibrated metric area in cm² if reference scale is available")


class EstimatedVolumeMetrics(BaseModel):
    """3D Geometric volume metrics."""
    volume_cm3: Optional[float] = Field(None, ge=0.0, description="Estimated volume in cubic centimeters (cm³ or mL)")
    geometric_model: Optional[str] = Field(None, description="Geometric primitive used (e.g. disc_cylinder, ellipsoid, rectangular_prism, bowl)")
    assumed_thickness_cm: Optional[float] = Field(None, ge=0.0, description="Culinary thickness or depth assumption in cm")
    is_depth_modeled: bool = Field(False, description="Whether 3D height/depth geometry was modeled")


class UncertaintyRange(BaseModel):
    """Confidence and uncertainty bounds for estimated values."""
    min_value: float = Field(..., description="Lower bound of uncertainty range")
    max_value: float = Field(..., description="Upper bound of uncertainty range")
    margin_percentage: float = Field(..., description="Estimated margin percentage (e.g. 20.0 for ±20%)")


class PortionNutrientItem(BaseModel):
    """Scaled nutrient quantity for the estimated or confirmed portion."""
    calories_kcal: float
    protein_g: Optional[float] = None
    carbohydrates_g: Optional[float] = None
    fat_g: Optional[float] = None
    fiber_g: Optional[float] = None
    sodium_mg: Optional[float] = None


class PortionItem(BaseModel):
    """Portion intelligence and quantity estimation for an individual food item."""
    item_id: str = Field(..., description="Unique identifier for this portion entry")
    label: str = Field(..., description="Food item name or category")
    food_key: Optional[str] = Field(None, description="Associated database food key if resolved")
    detection_id: Optional[str] = Field(None, description="Linked Phase 6A detection ID")
    region_id: Optional[str] = Field(None, description="Linked Phase 6B segmentation region ID")
    estimation_method: str = Field(
        ...,
        description="Method used: 'area_based', 'reference_calibrated', 'geometric_volume', or 'user_confirmed'"
    )
    visible_area: VisibleAreaMetrics
    estimated_volume: EstimatedVolumeMetrics
    estimated_weight_g: Optional[float] = Field(None, ge=0.0, description="Estimated weight in grams (null for area-only estimation)")
    confirmed_weight_g: Optional[float] = Field(None, ge=0.0, description="User-confirmed weight in grams")
    is_user_confirmed: bool = Field(False, description="Whether this portion weight has been explicitly confirmed/edited by user")
    confirmation_source: str = Field("visual_estimation", description="Origin: 'visual_estimation', 'user_manual_entry', or 'user_scale_weighed'")
    density_g_per_cm3: Optional[float] = Field(None, description="Assumed culinary food density in g/cm³")
    density_source: Optional[str] = Field(None, description="Source provenance of the density figure")
    uncertainty: Optional[UncertaintyRange] = Field(None, description="Uncertainty range for weight estimate")
    calibration_assumptions: List[str] = Field(default_factory=list, description="Explicit list of mathematical assumptions made")
    nutrition_preview: Optional[PortionNutrientItem] = Field(None, description="Nutrition calculated strictly from weight using Phase 5 formula")


class PortionEstimationResponse(BaseModel):
    """Response payload for portion and volume intelligence estimation."""
    model_name: str = Field("FoodVision-Volume-Intelligence-v3", description="Active portion intelligence engine")
    model_version: str = Field("3.0.0", description="Service version")
    image_dimensions: Dict[str, int]
    reference_object_used: Optional[str] = Field(None, description="Reference object used for metric calibration if any")
    pixels_per_cm: Optional[float] = Field(None, description="Metric scale calibration factor in pixels per centimeter")
    portions_count: int
    portions: List[PortionItem] = Field(default_factory=list)
    processing_time_ms: float
    disclaimer: str = Field(
        "Camera-derived portion estimates are visual approximations based on 2D surface projection, "
        "geometric primitives, and typical food densities. They are not precision laboratory or scale measurements. "
        "Users can verify or manually enter exact portion weights for calibrated nutrition tracking.",
        description="Scientific and clinical disclaimer"
    )


class PortionCorrectionRequest(BaseModel):
    """User request to adjust or manually enter exact portion weight."""
    item_id: str = Field(..., description="Portion entry ID to correct")
    label: str = Field(..., description="Food item label")
    corrected_weight_g: float = Field(..., gt=0.0, le=2500.0, description="User-entered weight in grams (0.1g - 2500g)")
    food_key: Optional[str] = Field(None, description="Optional food key to force specific nutrition profile")
    notes: Optional[str] = Field(None, description="Optional user notes (e.g. 'Weighed on kitchen scale')")


class PortionCorrectionResponse(BaseModel):
    """Result of user portion adjustment with recalculated nutrition."""
    success: bool = True
    item_id: str
    label: str
    food_key: Optional[str]
    confirmed_weight_g: float
    is_user_confirmed: bool = True
    confirmation_source: str = "user_manual_entry"
    scaling_formula_applied: str = "N_consumed = N_reference * (W_consumed / W_reference)"
    recalculated_nutrition: Optional[PortionNutrientItem]
    timestamp: int
    notes: Optional[str] = None


class FoodDensityProfile(BaseModel):
    """Culinary density metadata for a specific food category."""
    food_category: str
    density_g_cm3: float
    typical_thickness_cm: float
    geometric_model: str
    source: str
    description: str


class ReferenceObjectSpec(BaseModel):
    """Specification of a known-size reference object for scale calibration."""
    reference_id: str
    name: str
    known_dimension_cm: float
    dimension_type: str
    description: str

