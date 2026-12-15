"""
backend/routers/discovery.py
============================
FastAPI Router for FoodVision Visual Similarity Search & Food Discovery (Phase 4C).
Provides production endpoints:
  - GET  /api/discovery/health               -> Service readiness and diagnostics
  - GET  /api/discovery/catalog              -> Paginated reference catalog with filtering
  - POST /api/discovery/similar              -> Visual similarity search with Top-K candidates
  - GET  /api/discovery/dishes/{dish_id}     -> Detailed reference dish metadata
  - GET  /api/discovery/assets/{asset_type}/{filename} -> Secure, traversal-proof asset serving

Architecture Principles:
- Reuses ConvNeXt-Tiny feature tap under torch.inference_mode().
- Vectorized cosine similarity dot products against precomputed 160x768 gallery.
- Concurrency bounded via asyncio.Semaphore to prevent CPU exhaustion.
- CPU operations offloaded to threadpool via run_in_threadpool.
- Zero permanent disk storage of query images.
- Strict upload validation (magic bytes, Pillow integrity, dimension bounds, 10MB limit).
- Path traversal protection on all asset-serving requests.
"""

import asyncio
import logging
from pathlib import Path
import time
from typing import Optional

from fastapi import (
    APIRouter,
    Depends,
    File,
    Form,
    HTTPException,
    Query,
    UploadFile,
    status,
)
from fastapi.responses import FileResponse
from starlette.concurrency import run_in_threadpool

from backend import config
from backend.schemas.discovery import (
    DiscoveryCatalogResponse,
    DiscoveryDishDetails,
    DiscoveryErrorResponse,
    DiscoveryHealthResponse,
    DiscoverySearchResponse,
    DiscoverySuggestionsResponse,
    VisualSimilarityQuery,
    VisualSimilarityResponse,
    VisualSimilarityResult,
)
from backend.services.discovery_catalog_service import (
    DishNotFoundError,
    DiscoveryCatalogService,
    get_discovery_catalog_service,
)
from backend.services.discovery_embedding_service import (
    DiscoveryEmbeddingError,
    DiscoveryEmbeddingService,
    DiscoveryModelNotReadyError,
    get_discovery_embedding_service,
)
from backend.services.visual_similarity_service import (
    InvalidQueryVectorError,
    SimilaritySearchError,
    VisualSimilarityService,
    get_visual_similarity_service,
)
from backend.utils.discovery_image_validation import (
    MAX_DISCOVERY_UPLOAD_BYTES,
    validate_and_read_discovery_upload,
)

logger = logging.getLogger("foodvision.api.discovery")

router = APIRouter(
    prefix="/api/discovery",
    tags=["discovery"],
)

# Concurrency semaphore to bound simultaneous neural inference on CPU
_discovery_semaphore = asyncio.Semaphore(config.MAX_CONCURRENT_INFERENCES)

_PROJECT_ROOT = Path(__file__).resolve().parent.parent.parent
ASSETS_DIR = _PROJECT_ROOT / "backend" / "data" / "discovery_assets"
ALLOWED_PUBLIC_ASSET_TYPES = {"images", "thumbnails"}


@router.get(
    "/health",
    response_model=DiscoveryHealthResponse,
    summary="Discovery Service Health and Readiness",
    description="Reports model engine status, gallery matrix loading, and catalog readiness.",
)
async def discovery_health_endpoint(
    embedding_service: DiscoveryEmbeddingService = Depends(get_discovery_embedding_service),
    similarity_service: VisualSimilarityService = Depends(get_visual_similarity_service),
    catalog_service: DiscoveryCatalogService = Depends(get_discovery_catalog_service),
) -> DiscoveryHealthResponse:
    """Returns operational readiness and health metrics for the Visual Discovery subsystem."""
    model_ready = embedding_service.is_ready
    gallery_ready = similarity_service.is_loaded
    catalog_ready = catalog_service.is_loaded

    is_all_ok = model_ready and gallery_ready and catalog_ready
    service_status = "ok" if is_all_ok else "degraded"

    return DiscoveryHealthResponse(
        status=service_status,
        service="visual_discovery",
        model_loaded=model_ready,
        gallery_loaded=gallery_ready,
        catalog_loaded=catalog_ready,
        gallery_size=similarity_service.gallery_size,
        embedding_dimension=similarity_service.embedding_dimension,
        checkpoint_sha256_verified=model_ready,
        search_engine_status="operational" if gallery_ready else "offline",
    )


@router.get(
    "/catalog",
    response_model=DiscoveryCatalogResponse,
    summary="Paginated Reference Food Gallery Catalog",
    description="Returns paginated reference dishes with optional cuisine and category filtering.",
)
async def get_discovery_catalog_endpoint(
    page: int = Query(1, ge=1, description="Page number (1-indexed)"),
    page_size: int = Query(20, ge=1, le=50, description="Items per page (max 50)"),
    cuisine: Optional[str] = Query(None, description="Filter by cuisine tradition (case-insensitive)"),
    category: Optional[str] = Query(None, description="Filter by culinary category (case-insensitive)"),
    catalog_service: DiscoveryCatalogService = Depends(get_discovery_catalog_service),
) -> DiscoveryCatalogResponse:
    """Retrieves paginated dishes from the validated 160-dish reference gallery."""
    return catalog_service.get_catalog_page(
        page=page,
        page_size=page_size,
        cuisine=cuisine,
        category=category,
    )


@router.get(
    "/search",
    response_model=DiscoverySearchResponse,
    summary="Full-Catalog Intelligent Search & Multi-Dimensional Filtering",
    description="Executes deterministic full-catalog keyword search, multi-field relevance scoring, and advanced filtering across all 160 reference dishes.",
)
async def search_discovery_catalog_endpoint(
    q: Optional[str] = Query(None, description="Search query string matching dish names, aliases, ingredients, and tags"),
    cuisine: Optional[str] = Query(None, description="Filter by cuisine tradition (case-insensitive)"),
    category: Optional[str] = Query(None, description="Filter by culinary category (case-insensitive)"),
    meal_type: Optional[str] = Query(None, description="Filter by meal type (breakfast, lunch, dinner, snack, dessert)"),
    is_vegetarian: Optional[bool] = Query(None, description="Filter for vegetarian dishes"),
    is_vegan: Optional[bool] = Query(None, description="Filter for vegan dishes"),
    is_gluten_free: Optional[bool] = Query(None, description="Filter for gluten-free dishes"),
    is_dairy_free: Optional[bool] = Query(None, description="Filter for dairy-free dishes"),
    is_nut_free: Optional[bool] = Query(None, description="Filter for nut-free dishes"),
    include_ingredients: Optional[str] = Query(None, description="Comma-separated ingredients that must be present"),
    exclude_ingredients: Optional[str] = Query(None, description="Comma-separated ingredients to exclude (discovery filter, not allergen guarantee)"),
    min_calories: Optional[float] = Query(None, ge=0, description="Minimum energy in kcal"),
    max_calories: Optional[float] = Query(None, ge=0, description="Maximum energy in kcal"),
    min_protein: Optional[float] = Query(None, ge=0, description="Minimum protein in grams"),
    max_protein: Optional[float] = Query(None, ge=0, description="Maximum protein in grams"),
    min_carbs: Optional[float] = Query(None, ge=0, description="Minimum carbohydrates in grams"),
    max_carbs: Optional[float] = Query(None, ge=0, description="Maximum carbohydrates in grams"),
    min_fat: Optional[float] = Query(None, ge=0, description="Minimum fat in grams"),
    max_fat: Optional[float] = Query(None, ge=0, description="Maximum fat in grams"),
    tag: Optional[str] = Query(None, description="Filter by culinary tag"),
    sort: str = Query("relevance", description="Sorting criterion ('relevance', 'name_asc', 'name_desc', 'calories_asc', 'calories_desc', 'protein_desc')"),
    page: int = Query(1, ge=1, description="Page number (1-indexed)"),
    page_size: int = Query(20, ge=1, le=50, description="Items per page (max 50)"),
    catalog_service: DiscoveryCatalogService = Depends(get_discovery_catalog_service),
) -> DiscoverySearchResponse:
    """
    Searches the complete 160-dish reference catalog in memory.
    Implements deterministic relevance scoring across dish names, aliases, ingredients, cuisine, and culinary tags.
    Applies multi-dimensional attribute filtering with logical conjunction.
    """
    # Parse comma-separated ingredients
    inc_list = [i.strip() for i in include_ingredients.split(",") if i.strip()] if include_ingredients else None
    exc_list = [e.strip() for e in exclude_ingredients.split(",") if e.strip()] if exclude_ingredients else None

    # Validate nutrition bounds
    if min_calories is not None and max_calories is not None and min_calories > max_calories:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Parameter 'min_calories' ({min_calories}) cannot exceed 'max_calories' ({max_calories}).",
        )
    if min_protein is not None and max_protein is not None and min_protein > max_protein:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Parameter 'min_protein' ({min_protein}) cannot exceed 'max_protein' ({max_protein}).",
        )
    if min_carbs is not None and max_carbs is not None and min_carbs > max_carbs:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Parameter 'min_carbs' ({min_carbs}) cannot exceed 'max_carbs' ({max_carbs}).",
        )
    if min_fat is not None and max_fat is not None and min_fat > max_fat:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Parameter 'min_fat' ({min_fat}) cannot exceed 'max_fat' ({max_fat}).",
        )

    # Validate sort parameter
    allowed_sorts = {"relevance", "name_asc", "name_desc", "calories_asc", "calories_desc", "protein_desc"}
    if sort.lower() not in allowed_sorts:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Invalid sort option '{sort}'. Allowed options: {sorted(list(allowed_sorts))}",
        )

    return catalog_service.search_catalog(
        q=q,
        cuisine=cuisine,
        category=category,
        meal_type=meal_type,
        is_vegetarian=is_vegetarian,
        is_vegan=is_vegan,
        is_gluten_free=is_gluten_free,
        is_dairy_free=is_dairy_free,
        is_nut_free=is_nut_free,
        include_ingredients=inc_list,
        exclude_ingredients=exc_list,
        min_calories=min_calories,
        max_calories=max_calories,
        min_protein=min_protein,
        max_protein=max_protein,
        min_carbs=min_carbs,
        max_carbs=max_carbs,
        min_fat=min_fat,
        max_fat=max_fat,
        tag=tag,
        sort_by=sort.lower(),
        page=page,
        page_size=page_size,
    )


@router.get(
    "/search/suggestions",
    response_model=DiscoverySuggestionsResponse,
    summary="Search Autocomplete Suggestions",
    description="Returns fast keyword autocomplete suggestions based on reference catalog dish names and ingredients.",
)
async def get_search_suggestions_endpoint(
    q: str = Query(..., min_length=1, description="Query prefix to search suggestions for"),
    limit: int = Query(10, ge=1, le=20, description="Maximum number of suggestions to return (1..20)"),
    catalog_service: DiscoveryCatalogService = Depends(get_discovery_catalog_service),
) -> DiscoverySuggestionsResponse:
    """Retrieves autocomplete suggestions from validated reference dishes and ingredients."""
    return catalog_service.get_search_suggestions(prefix=q, limit=limit)


@router.post(
    "/similar",
    response_model=VisualSimilarityResponse,
    responses={
        400: {"model": DiscoveryErrorResponse, "description": "Invalid image or empty upload"},
        413: {"model": DiscoveryErrorResponse, "description": "Image exceeds 10MB limit"},
        415: {"model": DiscoveryErrorResponse, "description": "Unsupported image format"},
        422: {"model": DiscoveryErrorResponse, "description": "Corrupt image or validation error"},
        503: {"model": DiscoveryErrorResponse, "description": "Model or gallery service unavailable"},
    },
    summary="Visual Similarity Search",
    description="Uploads a food image, extracts a 768-dim ConvNeXt-Tiny embedding, and returns Top-K similar reference dishes.",
)
async def visual_similarity_search_endpoint(
    image: UploadFile = File(..., description="Food image file (JPEG, PNG, or WebP up to 10MB)"),
    top_k: int = Form(5, description="Number of visually similar dishes to return (1..20)"),
    similarity_threshold: Optional[float] = Form(None, description="Optional minimum visual similarity score filter"),
    embedding_service: DiscoveryEmbeddingService = Depends(get_discovery_embedding_service),
    similarity_service: VisualSimilarityService = Depends(get_visual_similarity_service),
) -> VisualSimilarityResponse:
    """
    Executes visual similarity search:
    1. Validates and decodes image bytes safely (rejects corrupt/unsupported images).
    2. Bounds concurrency via semaphore to protect server CPU.
    3. Extracts L2-normalized 768-dim embedding via ConvNeXt-Tiny in threadpool.
    4. Computes vectorized cosine similarity against all 160 gallery embeddings.
    5. Returns Top-K candidates ranked by descending visual similarity score.
    
    Uploaded images are never persisted to disk.
    """
    t_start = time.perf_counter()

    # Validate top_k range
    if top_k < 1 or top_k > 20:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Parameter 'top_k' must be between 1 and 20 (received {top_k}).",
        )

    # Validate similarity_threshold range if provided
    if similarity_threshold is not None:
        if not (-1.0 <= similarity_threshold <= 1.0):
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=f"Parameter 'similarity_threshold' must be between -1.0 and 1.0 (received {similarity_threshold}).",
            )

    # 1. Read and validate upload bytes safely
    image_bytes = await validate_and_read_discovery_upload(
        image,
        max_size_bytes=MAX_DISCOVERY_UPLOAD_BYTES,
    )

    # 2. Extract feature embedding under concurrency semaphore
    try:
        async with _discovery_semaphore:
            query_embedding = await run_in_threadpool(
                embedding_service.extract_embedding_from_bytes,
                image_bytes,
            )
    except DiscoveryModelNotReadyError as e:
        logger.error("Discovery model not ready: %s", e)
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Visual embedding model is currently unavailable: {e}",
        ) from e
    except DiscoveryEmbeddingError as e:
        logger.warning("Discovery embedding extraction error: %s", e)
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Could not process image for feature extraction: {e}",
        ) from e
    except Exception as e:
        logger.error("Unexpected error in feature extraction: %s", e, exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unexpected internal error during visual feature extraction.",
        ) from e

    # 3. Execute Vectorized Cosine Similarity Search
    try:
        results = await run_in_threadpool(
            similarity_service.search_similar,
            query_embedding,
            top_k=top_k,
            similarity_threshold=similarity_threshold,
        )
    except (SimilaritySearchError, InvalidQueryVectorError) as e:
        logger.error("Similarity search failed: %s", e)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Similarity ranking failed: {e}",
        ) from e

    total_latency_ms = (time.perf_counter() - t_start) * 1000.0

    return VisualSimilarityResponse(
        query=VisualSimilarityQuery(
            model="ConvNeXt-Tiny",
            embedding_dimension=768,
            search_method="cosine_similarity",
        ),
        results=results,
        total_results=len(results),
        processing_time_ms=round(total_latency_ms, 2),
    )


@router.get(
    "/dishes/{dish_id}",
    response_model=DiscoveryDishDetails,
    responses={
        404: {"model": DiscoveryErrorResponse, "description": "Dish not found in reference catalog"},
    },
    summary="Get Reference Dish Details",
    description="Retrieves complete culinary, nutritional, and attribution metadata for a catalog dish.",
)
async def get_dish_details_endpoint(
    dish_id: str,
    catalog_service: DiscoveryCatalogService = Depends(get_discovery_catalog_service),
) -> DiscoveryDishDetails:
    """Looks up complete metadata for a reference gallery dish by dish_id."""
    try:
        return catalog_service.get_dish_by_id(dish_id)
    except DishNotFoundError as e:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(e),
        ) from e


@router.get(
    "/assets/{asset_type}/{filename}",
    summary="Serve Reference Gallery Image Assets",
    description="Serves verified gallery display images and thumbnails with path-traversal protection and provenance gating.",
)
async def get_discovery_asset_endpoint(
    asset_type: str,
    filename: str,
    catalog_service: DiscoveryCatalogService = Depends(get_discovery_catalog_service),
) -> FileResponse:
    """
    Safely serves reference gallery images and thumbnails.
    Enforces strict security and provenance boundaries:
    - Only 'images' (512x512 WebP) and 'thumbnails' (128x128 WebP) are publicly accessible.
    - Requests for 'originals' are rejected with HTTP 403 Forbidden.
    - Filename must belong to an active catalog entry with verified provenance.
    - Strictly blocks path traversal sequences (.., /, \\).
    - Guarantees zero host filesystem path leakage in error responses.
    """
    if asset_type == "originals":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Public access to archival original assets is restricted.",
        )

    if asset_type not in ALLOWED_PUBLIC_ASSET_TYPES:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Invalid asset type '{asset_type}'. Allowed public asset types: {sorted(list(ALLOWED_PUBLIC_ASSET_TYPES))}",
        )

    # Sanitize filename (prevent path traversal)
    if ".." in filename or "/" in filename or "\\" in filename:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid asset filename specification.",
        )

    # Provenance and catalog eligibility gating
    if not catalog_service.is_public_asset_eligible(asset_type, filename):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Asset '{filename}' is not recognized in the reference catalog or not approved for distribution.",
        )

    asset_dir = ASSETS_DIR / asset_type
    target_file = (asset_dir / filename).resolve()

    # Path traversal assertion
    try:
        target_file.relative_to(asset_dir.resolve())
    except ValueError:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Asset path escapes allowed directory boundary.",
        )

    if not target_file.is_file():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Asset file '{filename}' was not found on disk.",
        )

    return FileResponse(
        path=str(target_file),
        media_type="image/webp",
        headers={
            "Cache-Control": "public, max-age=86400",  # Cache for 24 hours
            "X-Content-Type-Options": "nosniff",
        },
    )

