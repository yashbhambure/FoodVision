"""
backend/schemas/recognition_v3.py
================================
Pydantic v2 schemas for FoodVision AI Phase 6A Multi-Food Recognition & Detection.
"""

from typing import List, Optional, Dict, Any
from pydantic import BaseModel, Field


class BoundingBoxNormalized(BaseModel):
    """Normalized coordinates within [0.0, 1.0] relative to original image size."""
    x1: float = Field(..., ge=0.0, le=1.0, description="Normalized left coordinate")
    y1: float = Field(..., ge=0.0, le=1.0, description="Normalized top coordinate")
    x2: float = Field(..., ge=0.0, le=1.0, description="Normalized right coordinate")
    y2: float = Field(..., ge=0.0, le=1.0, description="Normalized bottom coordinate")


class BoundingBoxPixels(BaseModel):
    """Integer pixel coordinates mapped onto the unscaled original image."""
    x1: int = Field(..., ge=0, description="Left pixel coordinate")
    y1: int = Field(..., ge=0, description="Top pixel coordinate")
    x2: int = Field(..., ge=0, description="Right pixel coordinate")
    y2: int = Field(..., ge=0, description="Bottom pixel coordinate")
    width: int = Field(..., ge=0, description="Bounding box width in pixels")
    height: int = Field(..., ge=0, description="Bounding box height in pixels")


class FoodDetectionItem(BaseModel):
    """Individual food object detected in the image."""
    detection_id: str = Field(..., description="Unique detection identifier")
    label: str = Field(..., description="Predicted food category label")
    confidence: float = Field(..., ge=0.0, le=1.0, description="Detector confidence score")
    box_normalized: BoundingBoxNormalized = Field(..., description="Normalized bounding box [0.0, 1.0]")
    box_pixels: BoundingBoxPixels = Field(..., description="Original image pixel coordinates")
    fine_grained_class: Optional[str] = Field(None, description="Fine-grained Food-101 class from ConvNeXt-Tiny crop classification")
    fine_grained_confidence: Optional[float] = Field(None, description="Confidence of fine-grained classifier")
    area_percentage: float = Field(..., ge=0.0, le=100.0, description="Percentage of total image area occupied by this box")


class MultiFoodDetectionResponse(BaseModel):
    """Response payload for multi-food object detection."""
    model_name: str = Field(..., description="Active detector architecture name")
    model_version: str = Field(..., description="Detector model version")
    checkpoint_sha256: str = Field(..., description="SHA-256 hash of the active detection checkpoint")
    image_dimensions: Dict[str, int] = Field(..., description="Original image width and height: {'width': int, 'height': int}")
    detections_count: int = Field(..., ge=0, description="Total number of detected food items")
    detections: List[FoodDetectionItem] = Field(default_factory=list, description="Array of detected food items")
    food_inventory: List[str] = Field(default_factory=list, description="Deduplicated list of unique food labels detected")
    processing_time_ms: float = Field(..., description="Total detection and classification latency in milliseconds")
    is_fallback: bool = Field(False, description="Whether the response was generated via whole-image fallback")
    fallback_reason: Optional[str] = Field(None, description="Explanation if fallback mode was engaged")


class V3ClassifyResponse(BaseModel):
    """Direct whole-image classification response under the v3 API contract."""
    model_name: str = Field("ConvNeXt-Tiny", description="Classifier model name")
    predicted_class: str = Field(..., description="Predicted primary food category")
    confidence_percentage: float = Field(..., description="Top prediction confidence (0-100)")
    top_predictions: List[Dict[str, Any]] = Field(default_factory=list, description="Top-5 predicted classes and confidences")
    processing_time_ms: float = Field(..., description="Classification latency in milliseconds")


class RecognitionModelInfo(BaseModel):
    """Model metadata and operational status."""
    model_id: str
    name: str
    role: str
    version: str
    checkpoint_sha256: str
    device: str
    classes_count: int
    status: str


class RecognitionModelsResponse(BaseModel):
    """Inventory of available recognition models under v3."""
    detector: RecognitionModelInfo
    classifier: RecognitionModelInfo

