"""
backend/routers/nutrition_v3.py
===============================
FastAPI additive router for FoodVision AI Phase 6F:
Advanced Personalized Nutrition Intelligence.

Endpoints:
- GET /api/v3/nutrition/insights        - Advanced consumption patterns, diversity, and WoW trends
- GET /api/v3/nutrition/recommendations - Deterministic, explainable personalized food recommendations
- GET /api/v3/nutrition/patterns       - Detailed meal frequency and slot distribution
- GET /api/v3/nutrition/substitutions  - Profile-tailored smart substitutions
"""

import logging
from typing import Optional
from fastapi import APIRouter, HTTPException, Query, status

from backend.schemas.nutrition_v3 import (
    AdvancedNutritionInsightsResponse,
    ContextualSubstitutionsResponse,
    PersonalizedRecommendationsResponse,
)
from backend.services.advanced_nutrition_service import advanced_nutrition_service
from backend.services.discovery_catalog_service import DishNotFoundError
from backend.services.user_nutrition_service import DEFAULT_PROFILE_ID

logger = logging.getLogger("foodvision.api.nutrition_v3")

router = APIRouter(
    prefix="/api/v3/nutrition",
    tags=["Phase 6F - Advanced Personalized Nutrition Intelligence"],
)


@router.get("/insights", response_model=AdvancedNutritionInsightsResponse)
async def get_advanced_nutrition_insights_endpoint(
    end_date: Optional[str] = Query(
        None,
        description="End local date in YYYY-MM-DD. Defaults to today in selected timezone.",
    ),
    days: int = Query(
        7,
        ge=1,
        le=31,
        description="Number of consecutive calendar days ending on end_date (1-31). Default 7.",
    ),
    timezone: str = Query(
        "Asia/Kolkata",
        description="Active IANA timezone identifier for day boundaries.",
    ),
    profile_id: str = Query(
        DEFAULT_PROFILE_ID,
        description="Target profile identifier.",
    ),
):
    """
    Computes advanced consumption patterns, food diversity metrics, and week-over-week
    nutritional trend comparisons strictly derived from confirmed logged meals.
    """
    try:
        return advanced_nutrition_service.get_advanced_insights(
            profile_id=profile_id,
            end_date=end_date,
            days=days,
            tz_identifier=timezone,
        )
    except ValueError as ve:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=str(ve),
        )
    except Exception as e:
        logger.exception("Failed to compute advanced nutrition insights: %s", e)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to compute advanced nutrition insights: {str(e)}",
        )


@router.get("/recommendations", response_model=PersonalizedRecommendationsResponse)
async def get_personalized_recommendations_endpoint(
    limit: int = Query(
        6,
        ge=1,
        le=20,
        description="Maximum number of recommendations to return (1-20). Default 6.",
    ),
    timezone: str = Query(
        "Asia/Kolkata",
        description="Active IANA timezone identifier.",
    ),
    profile_id: str = Query(
        DEFAULT_PROFILE_ID,
        description="Target profile identifier.",
    ),
):
    """
    Generates deterministic, explainable food recommendations grounded in the user's
    dietary preferences, nutritional targets, and recent logging history.
    """
    try:
        return advanced_nutrition_service.get_personalized_recommendations(
            profile_id=profile_id,
            limit=limit,
            tz_identifier=timezone,
        )
    except ValueError as ve:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=str(ve),
        )
    except Exception as e:
        logger.exception("Failed to generate personalized recommendations: %s", e)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to generate recommendations: {str(e)}",
        )


@router.get("/patterns")
async def get_nutrition_patterns_endpoint(
    days: int = Query(
        14,
        ge=1,
        le=31,
        description="Observation window in days (1-31). Default 14.",
    ),
    timezone: str = Query(
        "Asia/Kolkata",
        description="Active IANA timezone identifier.",
    ),
    profile_id: str = Query(
        DEFAULT_PROFILE_ID,
        description="Target profile identifier.",
    ),
):
    """
    Returns granular meal frequency, dining slot distribution, and cuisine diversity metrics.
    """
    try:
        insights = advanced_nutrition_service.get_advanced_insights(
            profile_id=profile_id,
            days=days,
            tz_identifier=timezone,
        )
        return {
            "success": True,
            "has_data": insights.has_data,
            "frequency_patterns": insights.frequency_patterns,
            "diversity_metrics": insights.diversity_metrics,
            "cuisine_exposure": insights.cuisine_exposure,
            "repeated_patterns": insights.repeated_patterns,
        }
    except ValueError as ve:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=str(ve),
        )
    except Exception as e:
        logger.exception("Failed to compute nutrition patterns: %s", e)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to compute nutrition patterns: {str(e)}",
        )


@router.get("/substitutions", response_model=ContextualSubstitutionsResponse)
async def get_contextual_substitutions_endpoint(
    food_id: str = Query(
        ...,
        description="Catalog dish identifier to substitute.",
    ),
    profile_id: str = Query(
        DEFAULT_PROFILE_ID,
        description="Target profile identifier.",
    ),
):
    """
    Returns profile-tailored smart substitutions with explicit macronutrient trade-offs
    and culinary compatibility.
    """
    try:
        return advanced_nutrition_service.get_contextual_substitutions(
            food_id=food_id,
            profile_id=profile_id,
        )
    except DishNotFoundError as dnfe:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(dnfe),
        )
    except Exception as e:
        logger.exception("Failed to retrieve contextual substitutions: %s", e)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to retrieve substitutions: {str(e)}",
        )

