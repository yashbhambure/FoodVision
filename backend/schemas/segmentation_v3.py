"""
backend/schemas/segmentation_v3.py
==================================
Pydantic v2 schemas for FoodVision AI Phase 6B Food Segmentation & Visual Isolation.
"""

from typing import List, Optional, Dict, Any
from pydantic import BaseModel, Field

from backend.schemas.recognition_v3 import BoundingBoxNormalized, BoundingBoxPixels


class PolygonPoint(BaseModel):
    """Normalized 2D coordinate for polygon vertices within [0.0, 1.0]."""
    x: float = Field(..., ge=0.0, le=1.0, description="Normalized horizontal coordinate")
    y: float = Field(..., ge=0.0, le=1.0, description="Normalized vertical coordinate")


class SegmentedRegionItem(BaseModel):
    """Individual segmented food region with pixel-accurate polygon boundary."""
    region_id: str = Field(..., description="Unique segmentation region identifier (e.g. seg_0)")
    detection_id: str = Field(..., description="Associated Phase 6A detection identifier")
    label: str = Field(..., description="Predicted food category label")
    confidence: float = Field(..., ge=0.0, le=1.0, description="Confidence score for this segmented instance")
    box_normalized: BoundingBoxNormalized = Field(..., description="Normalized bounding box enclosing the region")
    box_pixels: BoundingBoxPixels = Field(..., description="Pixel bounding box enclosing the region")
    polygon_normalized: List[List[float]] = Field(
        default_factory=list,
        description="Array of [x, y] normalized vertices in [0.0, 1.0] defining region perimeter"
    )
    polygon_svg_points: str = Field(
        ...,
        description="Pre-formatted SVG coordinate string 'x1,y1 x2,y2 ...' normalized to 0-1000 scale"
    )
    points_count: int = Field(..., ge=3, description="Total number of vertices in polygon boundary")
    area_percentage: float = Field(..., ge=0.0, le=100.0, description="Percentage of total image area occupied by region")
    fine_grained_class: Optional[str] = Field(None, description="Refined Food-101 class from ConvNeXt-Tiny crop classifier")
    fine_grained_confidence: Optional[float] = Field(None, description="Confidence score from fine-grained classifier")
    color_hex: str = Field(..., description="Designated distinct color hex for visual isolation rendering")


class FoodSegmentationResponse(BaseModel):
    """Response payload for multi-food visual isolation and pixel segmentation."""
    model_name: str = Field(..., description="Active segmenter architecture name")
    model_version: str = Field(..., description="Segmentation model version")
    checkpoint_sha256: str = Field(..., description="SHA-256 hash of active segmentation checkpoint")
    image_dimensions: Dict[str, int] = Field(..., description="Original image dimensions: {'width': int, 'height': int}")
    regions_count: int = Field(..., ge=0, description="Total count of segmented food regions")
    regions: List[SegmentedRegionItem] = Field(default_factory=list, description="List of segmented food regions")
    food_inventory: List[str] = Field(default_factory=list, description="Deduplicated list of unique food labels identified")
    overlay_png_base64: Optional[str] = Field(None, description="Optional RGBA transparent mask overlay as data URI")
    processing_time_ms: float = Field(..., description="Total segmentation and classification latency in milliseconds")
    is_fallback: bool = Field(False, description="Whether fallback mode was engaged")
    fallback_reason: Optional[str] = Field(None, description="Explanation if fallback mode was engaged")


class SegmentationModelInfo(BaseModel):
    """Metadata describing a segmentation model and its operational status."""
    model_id: str
    name: str
    role: str
    version: str
    checkpoint_sha256: str
    device: str
    classes_count: int
    quality_classification: str = Field(
        ...,
        description="Classification: 'validated_instance_segmenter' or 'initialized_baseline'"
    )
    status: str


class SegmentationModelsResponse(BaseModel):
    """Inventory of available segmentation models."""
    instance_segmenter: SegmentationModelInfo
    ingredient_baseline: SegmentationModelInfo

