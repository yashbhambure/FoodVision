"""
backend/routers/segmentation_v3.py
==================================
FastAPI Router for FoodVision AI Phase 6B Food Segmentation & Visual Isolation.
Provides versioned endpoints:
- POST /api/v3/segmentation/predict
- GET  /api/v3/segmentation/models
"""

import logging
from fastapi import APIRouter, File, UploadFile, Query, HTTPException, status
from starlette.concurrency import run_in_threadpool

from backend.image_validator import validate_and_read_upload
from backend.schemas.segmentation_v3 import (
    FoodSegmentationResponse,
    SegmentationModelsResponse,
)
from backend.services.food_segmenter import food_segmenter_service

logger = logging.getLogger("foodvision.api.segmentation_v3")

router = APIRouter(prefix="/api/v3/segmentation", tags=["Segmentation V3"])


@router.post(
    "/predict",
    response_model=FoodSegmentationResponse,
    summary="Segment multiple food items and isolate regions",
    description="Identifies pixel-level food boundaries, normalized polygon contours, SVG points, confidence scores, and crop refinement. Gracefully falls back to full-image classification if no masks are detected.",
)
async def predict_food_segmentation_endpoint(
    file: UploadFile = File(..., description="Uploaded food photo (JPEG, PNG, WEBP; max 15MB)"),
    confidence_threshold: float = Query(0.25, ge=0.05, le=0.95, description="Segmenter confidence threshold"),
    iou_threshold: float = Query(0.45, ge=0.10, le=0.90, description="Non-Maximum Suppression IoU threshold"),
    classify_crops: bool = Query(True, description="Run fine-grained ConvNeXt-Tiny classification on detected food crops"),
    generate_png_overlay: bool = Query(False, description="Generate optional base64 RGBA transparent mask overlay"),
) -> FoodSegmentationResponse:
    """Executes multi-food visual isolation and instance segmentation."""
    contents, _ = await validate_and_read_upload(file)

    try:
        response = await run_in_threadpool(
            food_segmenter_service.segment_food,
            contents,
            confidence_threshold=confidence_threshold,
            iou_threshold=iou_threshold,
            classify_crops=classify_crops,
            generate_png_overlay=generate_png_overlay,
        )
        return response
    except Exception as e:
        logger.exception(f"Unexpected error in predict_food_segmentation_endpoint: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Segmentation failed: {str(e)}",
        )


@router.get(
    "/models",
    response_model=SegmentationModelsResponse,
    summary="Get active segmentation models metadata",
    description="Returns version, checkpoint SHA-256 digest, execution device, class counts, and quality classifications for active segmentation models.",
)
async def get_segmentation_models_endpoint() -> SegmentationModelsResponse:
    """Returns inventory and metadata of active segmentation models."""
    try:
        response = await run_in_threadpool(food_segmenter_service.get_models_metadata)
        return response
    except Exception as e:
        logger.exception(f"Failed to fetch segmentation models metadata: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Could not retrieve models metadata: {str(e)}",
        )

