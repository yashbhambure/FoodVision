"""
backend/routers/ingredients_v3.py
=================================
FastAPI Router for FoodVision AI Phase 6D:
Ingredient Intelligence & Recipe Understanding.

Provides versioned endpoints:
- POST /api/v3/ingredients/analyze
- GET  /api/v3/ingredients/catalog
- GET  /api/v3/recipes/{dish_id}
"""

import logging
from typing import Optional
from fastapi import APIRouter, File, UploadFile, Query, HTTPException, status
from starlette.concurrency import run_in_threadpool

from backend.image_validator import validate_and_read_upload
from backend.schemas.ingredient_v3 import (
    IngredientAnalysisV3Response,
    IngredientCatalogResponse,
    RecipeReferenceV3,
)
from backend.services.ingredient_intelligence_service import ingredient_intelligence_service

logger = logging.getLogger("foodvision.api.ingredients_v3")

router = APIRouter(prefix="/api/v3", tags=["Ingredient Intelligence V3"])


@router.post(
    "/ingredients/analyze",
    response_model=IngredientAnalysisV3Response,
    summary="Analyze visible and recipe-reference ingredients from food image",
    description="Identifies visible surface ingredients using segmentation, recognizes dishes, maps canonical recipe knowledge, and evaluates conservative dietary compliance.",
)
async def analyze_ingredients_v3_endpoint(
    file: UploadFile = File(..., description="Uploaded food photograph (JPEG, PNG, WEBP; max 15MB)"),
    dish_hint: Optional[str] = Query(None, description="Optional food dish key hint (e.g. 'pizza', 'hamburger')"),
    confidence_threshold: float = Query(0.20, ge=0.01, le=0.99, description="Minimum confidence for visual ingredient segmentation"),
    include_recipe_reference: bool = Query(True, description="Whether to include canonical recipe ingredients from knowledge base"),
) -> IngredientAnalysisV3Response:
    """Analyzes visible ingredients and canonical recipe structure."""
    contents, _ = await validate_and_read_upload(file)

    try:
        response = await run_in_threadpool(
            ingredient_intelligence_service.analyze_ingredients,
            contents,
            dish_hint,
            confidence_threshold,
            include_recipe_reference,
        )
        return response
    except Exception as e:
        logger.exception("Unexpected error in /api/v3/ingredients/analyze: %s", e)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Internal error during ingredient analysis: {str(e)}",
        )


@router.get(
    "/ingredients/catalog",
    response_model=IngredientCatalogResponse,
    summary="Retrieve full ingredient catalog and food categories",
    description="Returns all supported ingredient classes, categories, default dietary flags, and visual colors.",
)
async def get_ingredient_catalog_endpoint() -> IngredientCatalogResponse:
    """Returns the comprehensive ingredient knowledge catalog."""
    return ingredient_intelligence_service.get_ingredient_catalog()


@router.get(
    "/recipes/{dish_id}",
    response_model=RecipeReferenceV3,
    summary="Retrieve canonical recipe reference for a specific dish",
    description="Returns canonical ingredients, culinary variations, allergen disclosures, and dietary profiles for a dish.",
)
async def get_recipe_endpoint(dish_id: str) -> RecipeReferenceV3:
    """Retrieves canonical recipe profile for a dish ID."""
    recipe = ingredient_intelligence_service.get_recipe(dish_id)
    if not recipe:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Recipe reference not found for dish: '{dish_id}'",
        )
    return recipe

