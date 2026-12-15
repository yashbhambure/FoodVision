"""
backend/routers/portion_v3.py
=============================
FastAPI Router for FoodVision AI Phase 6C Portion Estimation & Volume Intelligence.
Provides versioned endpoints:
- POST /api/v3/portion/estimate
- POST /api/v3/portion/correct
- GET  /api/v3/portion/profiles
"""

import logging
from typing import Optional, List, Dict, Any
from fastapi import APIRouter, File, UploadFile, Query, HTTPException, status, Body
from starlette.concurrency import run_in_threadpool

from backend.image_validator import validate_and_read_upload
from backend.schemas.portion_v3 import (
    PortionEstimationResponse,
    PortionCorrectionRequest,
    PortionCorrectionResponse,
    FoodDensityProfile,
    ReferenceObjectSpec,
)
from backend.services.portion_estimator import portion_estimator_service

logger = logging.getLogger("foodvision.api.portion_v3")

router = APIRouter(prefix="/api/v3/portion", tags=["Portion Intelligence V3"])


@router.post(
    "/estimate",
    response_model=PortionEstimationResponse,
    summary="Estimate food portion, volume, and weight from image",
    description="Analyzes segmented food masks, applies 3D geometric modeling, reference-object calibration, and culinary density profiles to estimate portion quantity and uncertainty bounds.",
)
async def estimate_portion_endpoint(
    file: UploadFile = File(..., description="Uploaded food photo (JPEG, PNG, WEBP; max 15MB)"),
    confidence_threshold: float = Query(0.25, ge=0.05, le=0.95, description="Detection/segmentation confidence threshold"),
    reference_object_id: Optional[str] = Query(None, description="Optional reference object ID (e.g. 'dining_plate_26cm', 'side_plate_18cm')"),
    custom_pixels_per_cm: Optional[float] = Query(None, ge=1.0, le=200.0, description="Optional calibrated scale in pixels per cm"),
    allow_geometric_heuristics: bool = Query(True, description="Enable 3D geometric modeling for culinary volume estimation"),
) -> PortionEstimationResponse:
    """Estimates food portion size, volume, weight, and scaled nutrition."""
    contents, _ = await validate_and_read_upload(file)

    try:
        response = await run_in_threadpool(
            portion_estimator_service.estimate_portions_from_image,
            contents,
            confidence_threshold=confidence_threshold,
            reference_object_id=reference_object_id,
            custom_pixels_per_cm=custom_pixels_per_cm,
            allow_geometric_heuristics=allow_geometric_heuristics,
        )
        return response
    except Exception as e:
        logger.exception(f"Unexpected error in estimate_portion_endpoint: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Portion estimation failed: {str(e)}",
        )


@router.post(
    "/correct",
    response_model=PortionCorrectionResponse,
    summary="Correct or confirm food portion weight manually",
    description="Allows users to confirm or override image-derived portion estimates with measured scale weights, deterministically recalculating nutrition via Phase 5 formulas.",
)
async def correct_portion_endpoint(
    request: PortionCorrectionRequest = Body(..., description="User portion correction payload"),
) -> PortionCorrectionResponse:
    """Applies user-confirmed weight and recalculates nutritional metrics."""
    try:
        response = await run_in_threadpool(portion_estimator_service.correct_portion, request)
        return response
    except Exception as e:
        logger.exception(f"Error in correct_portion_endpoint: {e}")
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Could not apply portion correction: {str(e)}",
        )


@router.get(
    "/profiles",
    summary="Get culinary food density and reference object catalog",
    description="Returns list of scientific culinary density profiles and supported reference calibration objects.",
)
async def get_portion_profiles_endpoint() -> Dict[str, Any]:
    """Returns density profiles and calibration specifications."""
    try:
        densities = await run_in_threadpool(portion_estimator_service.get_density_profiles)
        references = await run_in_threadpool(portion_estimator_service.get_reference_objects)
        return {
            "density_profiles": [p.model_dump() for p in densities],
            "reference_objects": [r.model_dump() for r in references],
        }
    except Exception as e:
        logger.exception(f"Error fetching portion profiles: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Could not retrieve portion profiles: {str(e)}",
        )

