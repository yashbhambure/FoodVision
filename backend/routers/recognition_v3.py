"""
backend/routers/recognition_v3.py
=================================
FastAPI Router for FoodVision AI Phase 6A Multi-Food Recognition & Detection.
Provides versioned endpoints:
- POST /api/v3/recognition/detect
- POST /api/v3/recognition/classify
- GET  /api/v3/recognition/models
"""

import logging
from fastapi import APIRouter, File, UploadFile, Query, HTTPException, status
from starlette.concurrency import run_in_threadpool

from backend.image_validator import validate_and_read_upload
from backend.schemas.recognition_v3 import (
    MultiFoodDetectionResponse,
    V3ClassifyResponse,
    RecognitionModelsResponse,
)
from backend.services.multi_food_detector import multi_food_detector_service

logger = logging.getLogger("foodvision.api.recognition_v3")

router = APIRouter(prefix="/api/v3/recognition", tags=["Recognition V3"])


@router.post(
    "/detect",
    response_model=MultiFoodDetectionResponse,
    summary="Detect multiple food items in a single image",
    description="Identifies bounding boxes, food labels, detector confidences, and optional fine-grained crop classifications. Gracefully falls back to ConvNeXt-Tiny whole-image classification if no food boxes are detected.",
)
async def detect_multi_food_endpoint(
    file: UploadFile = File(..., description="Uploaded food photo (JPEG, PNG, WEBP; max 15MB)"),
    confidence_threshold: float = Query(0.25, ge=0.05, le=0.95, description="Detector confidence threshold"),
    iou_threshold: float = Query(0.45, ge=0.10, le=0.90, description="Non-Maximum Suppression IoU threshold"),
    classify_crops: bool = Query(True, description="Run fine-grained ConvNeXt-Tiny classification on detected food crops"),
) -> MultiFoodDetectionResponse:
    """Executes multi-food object detection on the uploaded image."""
    contents, _ = await validate_and_read_upload(file)

    try:
        response = await run_in_threadpool(
            multi_food_detector_service.detect_multi_food,
            contents,
            confidence_threshold=confidence_threshold,
            iou_threshold=iou_threshold,
            classify_crops=classify_crops,
        )
        return response
    except Exception as e:
        logger.exception(f"Unexpected error in detect_multi_food_endpoint: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Detection failed: {str(e)}",
        )


@router.post(
    "/classify",
    response_model=V3ClassifyResponse,
    summary="Classify primary food item (v3 contract)",
    description="Direct whole-image classification using the production ConvNeXt-Tiny classifier, returning Top-5 predictions.",
)
async def classify_food_v3_endpoint(
    file: UploadFile = File(..., description="Uploaded food photo (JPEG, PNG, WEBP; max 15MB)"),
) -> V3ClassifyResponse:
    """Executes direct whole-image classification under the v3 schema."""
    contents, _ = await validate_and_read_upload(file)

    try:
        response = await run_in_threadpool(
            multi_food_detector_service.classify_v3,
            contents,
        )
        return response
    except Exception as e:
        logger.exception(f"Unexpected error in classify_food_v3_endpoint: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Classification failed: {str(e)}",
        )


@router.get(
    "/models",
    response_model=RecognitionModelsResponse,
    summary="List recognition and detection models",
    description="Returns metadata, active checkpoint hashes, device mapping, and operational status for detection and classification models.",
)
async def get_models_endpoint() -> RecognitionModelsResponse:
    """Retrieves metadata for detection and classification models."""
    return multi_food_detector_service.get_models_metadata()

