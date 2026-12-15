"""
backend/routers/substitutions.py
================================
FastAPI router for Smart Food Substitution Engine (Phase 3C).
Exposes production recommendation, comparison, and stateless preference endpoints:
  - POST /api/substitutions/recommend
  - POST /api/substitutions/compare
  - GET  /api/substitutions/preferences

Specification Baseline:
- Phase 3A Architecture Audit Revision 2.3.
- Phase 3B Recommendation Engine + Corrective Audit.
- Stateless preference architecture: Preferences are client-managed in localStorage.
- Pure REST conventions: 404 for unknown foods, 400 for business validation (self-comparison),
  422 for malformed schemas, 503 for catalog availability.
"""

import logging
from fastapi import APIRouter, Depends, HTTPException, status
from starlette.concurrency import run_in_threadpool

from backend.schemas.substitution import (
    SubstitutionCompareRequest,
    SubstitutionCompareResponse,
    SubstitutionPreferencesConfigResponse,
    SubstitutionRecommendationRequest,
    SubstitutionRecommendationResponse,
)
from backend.services.nutrition_service import (
    CatalogLoadError as NutritionCatalogLoadError,
    FoodNotFoundError as NutritionFoodNotFoundError,
)
from backend.services.substitution_service import (
    DietaryMetadataLoadError,
    FoodNotFoundError as SubstitutionFoodNotFoundError,
    SubstitutionError,
    SubstitutionService,
    get_substitution_service,
)

logger = logging.getLogger("foodvision.api.substitutions")

router = APIRouter(
    prefix="/api/substitutions",
    tags=["substitutions"],
)


@router.post(
    "/recommend",
    response_model=SubstitutionRecommendationResponse,
    summary="Generate ranked food substitution recommendations",
    response_description="Ranked eligible alternatives, trade-offs, and zero-match diagnostics",
)
async def recommend_substitutions_endpoint(
    request: SubstitutionRecommendationRequest,
    service: SubstitutionService = Depends(get_substitution_service),
) -> SubstitutionRecommendationResponse:
    """
    Generates personalized, data-driven food recommendations based on:
    1. Stage 1 Hard Eligibility Filters (dietary restrictions, explicit user exclusions, self-substitution, macro viability).
    2. Stage 2 Soft Scoring (macronutrient similarity, culinary compatibility, directional wellness goals, user preferences).
    3. Independent goal-specific evaluability tracking for missing nutrient values.
    """
    try:
        return await run_in_threadpool(service.recommend, request)
    except (SubstitutionFoodNotFoundError, NutritionFoodNotFoundError) as fe:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(fe),
        )
    except (DietaryMetadataLoadError, NutritionCatalogLoadError) as cle:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Substitution catalog unavailable: {cle}",
        )
    except ValueError as ve:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(ve),
        )
    except Exception as e:
        logger.exception("Unexpected error in /api/substitutions/recommend: %s", e)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal error while processing food substitution recommendations.",
        )


@router.post(
    "/compare",
    response_model=SubstitutionCompareResponse,
    summary="Compare base food with one or more alternatives",
    response_description="Detailed side-by-side nutritional deltas, trade-offs, and dietary attributes",
)
async def compare_substitutions_endpoint(
    request: SubstitutionCompareRequest,
    service: SubstitutionService = Depends(get_substitution_service),
) -> SubstitutionCompareResponse:
    """
    Conducts deterministic side-by-side nutritional comparisons between a base food
    and one or more selected alternative dishes.
    Supports either per-100g baseline or portion-scaled comparisons.
    Preserves null-versus-zero nutrient distinctions without fabrication.
    """
    try:
        return await run_in_threadpool(service.compare, request)
    except (SubstitutionFoodNotFoundError, NutritionFoodNotFoundError) as fe:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(fe),
        )
    except ValueError as ve:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(ve),
        )
    except (DietaryMetadataLoadError, NutritionCatalogLoadError) as cle:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Substitution catalog unavailable: {cle}",
        )
    except Exception as e:
        logger.exception("Unexpected error in /api/substitutions/compare: %s", e)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal error while comparing food alternatives.",
        )


@router.get(
    "/preferences",
    response_model=SubstitutionPreferencesConfigResponse,
    summary="Retrieve supported preference options and default configuration",
    response_description="Discovery schema for categories, cuisines, restrictions, goals, and localStorage defaults",
)
async def get_substitution_preferences_endpoint(
    service: SubstitutionService = Depends(get_substitution_service),
) -> SubstitutionPreferencesConfigResponse:
    """
    Returns supported preference options, allowable filter values, and default state.
    Preferences are strictly client-managed in browser localStorage; no user state is persisted on the backend.
    """
    try:
        return await run_in_threadpool(service.get_preferences_config)
    except (DietaryMetadataLoadError, NutritionCatalogLoadError) as cle:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Substitution catalog unavailable: {cle}",
        )
    except Exception as e:
        logger.exception("Unexpected error in /api/substitutions/preferences: %s", e)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal error while retrieving substitution preferences configuration.",
        )
