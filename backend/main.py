"""
backend/main.py
===============
Production-hardened FastAPI application for FoodVision AI.
Serves prediction API endpoints, health monitoring, model metadata,
and verified benchmark analytics with bounded concurrency and timeouts.
"""

import asyncio
from contextlib import asynccontextmanager
import logging
import os
from pathlib import Path

from typing import Any, Dict, List, Optional
from fastapi import Body, FastAPI, File, Form, HTTPException, UploadFile, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from starlette.concurrency import run_in_threadpool

import json
import sys

# Ensure project root is in sys.path when executed directly
_ROOT_DIR = Path(__file__).resolve().parent.parent
if str(_ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(_ROOT_DIR))

from backend import config
from backend.dish_store import (
    MAX_EXAMPLES_PER_DISH,
    MAX_TAUGHT_DISHES,
    MAX_UPLOAD_SIZE_BYTES,
    dish_store,
)
from backend.inference import engine
from backend.schemas import (
    BenchmarkResponse,
    ConfusionResponse,
    DeleteDishResponse,
    ExplainResponse,
    ExportDishesResponse,
    HealthResponse,
    ImportDishesResponse,
    MetricsResponse,
    ModelInfoResponse,
    PatchDishRequest,
    PredictionResponse,
    TaughtDishItem,
    TaughtDishListResponse,
    TeachDishResponse,
)

logger = logging.getLogger("foodvision.api")
logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(name)s: %(message)s")

# Global semaphore to prevent uncontrolled CPU/GPU thrashing
inference_semaphore = asyncio.Semaphore(config.MAX_CONCURRENT_INFERENCES)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Initializes PyTorch checkpoint once during application startup."""
    logger.info("Initializing FoodVision AI Model Engine...")
    engine.load()
    logger.info("Engine Ready: %s on %s with %d classes.", engine.arch_name, engine.device, len(engine.classes))
    yield
    logger.info("Shutting down FoodVision AI Model Engine.")


app = FastAPI(
    title="FoodVision AI — Neural Gastronomy Intelligence API",
    description="Deep Learning Food Recognition & Nutritional Energy Estimation API",
    version="2.0.0",
    lifespan=lifespan,
)

# Configure CORS with explicitly permitted origins (no wildcard with credentials)
app.add_middleware(
    CORSMiddleware,
    allow_origins=config.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["*"],
)


@app.get("/api/health", response_model=HealthResponse)
async def health_check():
    """Returns service operational health and model readiness status."""
    return HealthResponse(
        status="ok",
        model_loaded=engine.is_loaded,
        architecture=engine.arch_name,
        num_classes=len(engine.classes),
        tta_supported=True,
        device=str(engine.device),
    )


@app.post("/api/predict", response_model=PredictionResponse)
async def predict_food_image(
    file: UploadFile = File(..., description="Uploaded food photo (JPEG, PNG, WEBP)"),
    use_tta: bool = Form(False, description="Enable horizontal-flip Test-Time Augmentation"),
):
    """
    Classifies a food photo into 101 Food-101 dishes and returns Top-5 predictions,
    confidence metrics, and serving-based calorie estimations.
    Guarded with concurrency limits and bounded execution timeouts.
    """
    if not file.filename:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No filename provided in upload request."
        )

    # 1. Content-Type Validation
    valid_content_types = {"image/jpeg", "image/png", "image/webp", "image/jpg"}
    if file.content_type and file.content_type.lower() not in valid_content_types:
        # Fallback check on extension if MIME type is generic
        ext = os.path.splitext(file.filename)[1].lower()
        if ext not in (".jpg", ".jpeg", ".png", ".webp"):
            raise HTTPException(
                status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
                detail=f"Unsupported image format '{file.content_type}'. Please upload JPEG, PNG, or WebP images."
            )

    # 2. File Size and Content Reading
    try:
        contents = await file.read()
    except Exception as e:
        logger.warning("Error reading uploaded file: %s", e)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Error reading uploaded file data."
        )

    if len(contents) > config.MAX_UPLOAD_SIZE_BYTES:
        raise HTTPException(
            status_code=getattr(status, "HTTP_413_CONTENT_TOO_LARGE", status.HTTP_413_REQUEST_ENTITY_TOO_LARGE),
            detail=f"Uploaded file exceeds maximum limit of {config.MAX_UPLOAD_SIZE_BYTES // (1024*1024)}MB."
        )

    if len(contents) == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file is empty (0 bytes)."
        )

    # 3. Model Inference Execution in Threadpool with Timeout & Concurrency Guard
    try:
        async with inference_semaphore:
            response = await asyncio.wait_for(
                run_in_threadpool(engine.predict_image, contents, use_tta=use_tta),
                timeout=config.INFERENCE_TIMEOUT_SECONDS,
            )
            return response
    except asyncio.TimeoutError:
        logger.error("Inference timed out after %s seconds", config.INFERENCE_TIMEOUT_SECONDS)
        raise HTTPException(
            status_code=status.HTTP_504_GATEWAY_TIMEOUT,
            detail=f"Inference request timed out after {config.INFERENCE_TIMEOUT_SECONDS}s. Try a smaller image or disable TTA."
        )
    except ValueError as ve:
        raise HTTPException(
            status_code=getattr(status, "HTTP_422_UNPROCESSABLE_CONTENT", status.HTTP_422_UNPROCESSABLE_ENTITY),
            detail=f"Unprocessable image: {ve}"
        )
    except Exception as e:
        logger.exception("Unexpected inference failure: %s", e)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Inference failure: An internal error occurred while processing the image."
        )


@app.get("/api/model-info", response_model=ModelInfoResponse)
async def get_model_info():
    """Returns verified model specifications, architecture, and class catalog."""
    return engine.get_model_info()


METRICS_V2_PATH = config.BACKEND_DIR / "results" / "metrics_v2.json"


@app.get("/api/metrics", response_model=MetricsResponse)
async def get_metrics():
    """Serves real measured metrics from results/metrics_v2.json if available."""
    if METRICS_V2_PATH.is_file():
        try:
            with open(str(METRICS_V2_PATH), "r", encoding="utf-8") as f:
                data = json.load(f)
            return MetricsResponse(
                available=True,
                source=data.get("source", "Food-101 official test split"),
                sample_size=data.get("sample_size", 25250),
                message=data.get("message", "Measured evaluation metrics"),
                metrics=data,
            )
        except Exception as e:
            logger.warning("Could not parse metrics_v2.json: %s", e)
    return MetricsResponse(
        available=False,
        message="Metrics v2 not measured yet or full test evaluation in progress.",
        metrics=None,
    )


@app.get("/api/benchmarks", response_model=BenchmarkResponse)
async def get_benchmarks():
    """Returns verified diagnostic evaluation metrics and per-class analytics (legacy)."""
    return engine.get_benchmarks()


CONFUSION_MATRIX_PATH = config.BACKEND_DIR / "confusion_matrix.png"


@app.get("/api/confusion-matrix")
async def get_confusion_matrix():
    """Serves the generated confusion matrix heatmap image from the 25,250-image test run."""
    if CONFUSION_MATRIX_PATH.is_file():
        return FileResponse(str(CONFUSION_MATRIX_PATH), media_type="image/png")
    raise HTTPException(
        status_code=status.HTTP_404_NOT_FOUND,
        detail="Confusion matrix image not found."
    )


CONFUSION_V2_PATH = config.BACKEND_DIR / "results" / "confusion_v2.json"


@app.get("/api/confusion", response_model=ConfusionResponse)
async def get_confusion():
    """Serves full 101x101 measured confusion matrix from results/confusion_v2.json if available."""
    if CONFUSION_V2_PATH.is_file():
        try:
            with open(str(CONFUSION_V2_PATH), "r", encoding="utf-8") as f:
                data = json.load(f)
            return ConfusionResponse(
                available=True,
                message="Measured 101x101 confusion matrix",
                classes=data.get("classes"),
                counts=data.get("counts"),
                order_by_confusion=data.get("order_by_confusion"),
                order_by_recall=data.get("order_by_recall"),
                metadata=data.get("metadata"),
            )
        except Exception as e:
            logger.warning("Could not parse confusion_v2.json: %s", e)
    return ConfusionResponse(
        available=False,
        message="Full 101x101 confusion matrix not measured yet. Run export_confusion.py on the official test split.",
    )


# ---- Phase C Additive Endpoints ----

@app.post("/api/explain", response_model=ExplainResponse)
async def explain_food_image(
    file: UploadFile = File(..., description="Uploaded food photo (JPEG, PNG, WEBP)"),
    layer: str = Form("features[7]", description="Target feature layer ('features[7]' or 'features[5]')"),
    target_class_idx: Optional[int] = Form(None, description="Optional class index to explain"),
):
    """
    Computes 2D Grad-CAM saliency explanation heatmap using authoritative backend.explain module.
    Default layer is features[7] (empirically selected for superior faithfulness).
    """
    if not file.filename:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No filename provided in explain request."
        )

    valid_content_types = {"image/jpeg", "image/png", "image/webp", "image/jpg"}
    valid_extensions = {".jpg", ".jpeg", ".png", ".webp"}
    if file.content_type and file.content_type.lower() not in valid_content_types:
        ext = os.path.splitext(file.filename or "")[1].lower()
        if ext not in valid_extensions:
            raise HTTPException(
                status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
                detail=f"Unsupported format '{file.content_type}'. Upload JPEG, PNG, or WebP."
            )

    try:
        contents = await file.read()
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Error reading uploaded file."
        )

    if len(contents) == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file is empty (0 bytes)."
        )

    if len(contents) > config.MAX_UPLOAD_SIZE_BYTES:
        raise HTTPException(
            status_code=getattr(status, "HTTP_413_CONTENT_TOO_LARGE", status.HTTP_413_REQUEST_ENTITY_TOO_LARGE),
            detail=f"Uploaded file exceeds {config.MAX_UPLOAD_SIZE_BYTES // (1024*1024)}MB limit."
        )

    try:
        async with inference_semaphore:
            return await asyncio.wait_for(
                run_in_threadpool(
                    engine.explain_image,
                    contents,
                    layer_name=layer,
                    target_class_idx=target_class_idx,
                ),
                timeout=config.INFERENCE_TIMEOUT_SECONDS * 2,
            )
    except asyncio.TimeoutError:
        raise HTTPException(
            status_code=status.HTTP_504_GATEWAY_TIMEOUT,
            detail="Explain request timed out."
        )
    except ValueError as ve:
        raise HTTPException(
            status_code=getattr(status, "HTTP_422_UNPROCESSABLE_CONTENT", status.HTTP_422_UNPROCESSABLE_ENTITY),
            detail=str(ve)
        )
    except Exception as e:
        logger.exception("Unexpected error in /api/explain: %s", e)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal error while generating Grad-CAM explanation."
        )


@app.get("/api/dishes", response_model=TaughtDishListResponse)
async def list_taught_dishes():
    """
    Lists all custom taught dishes with active/disabled status
    verified against the active model checkpoint SHA-256.
    """
    dishes = dish_store.get_all_dishes(engine.checkpoint_sha256)
    return TaughtDishListResponse(
        total_dishes=len(dishes),
        max_dishes=MAX_TAUGHT_DISHES,
        max_examples_per_dish=MAX_EXAMPLES_PER_DISH,
        active_checkpoint_sha256=engine.checkpoint_sha256,
        dishes=[TaughtDishItem(**d) for d in dishes],
    )


@app.post("/api/dishes/teach", response_model=TeachDishResponse)
async def teach_custom_dish(
    name: str = Form(..., description="Name of the custom dish (e.g. Grandma's Meatloaf)"),
    estimated_calories: Optional[int] = Form(None, description="Optional calorie estimate labelled 'your estimate'"),
    files: List[UploadFile] = File(..., description="1 to 30 sample photos of the dish"),
):
    """
    Teaches a new custom dish or adds reference examples to an existing dish.
    Embeddings (768-dim) are extracted and photos are immediately discarded (never saved to disk).
    Dishes are bound to the active checkpoint SHA-256.
    """
    if not name or not name.strip():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Dish name cannot be blank."
        )

    if not files:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="At least one image must be provided."
        )

    if len(files) > MAX_EXAMPLES_PER_DISH:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Cannot upload more than {MAX_EXAMPLES_PER_DISH} photos at once."
        )

    valid_content_types = {"image/jpeg", "image/png", "image/webp", "image/jpg"}
    valid_extensions = {".jpg", ".jpeg", ".png", ".webp"}

    embeddings = []
    for f in files:
        if f.content_type and f.content_type.lower() not in valid_content_types:
            ext = os.path.splitext(f.filename or "")[1].lower()
            if ext not in valid_extensions:
                raise HTTPException(
                    status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
                    detail=f"Unsupported format '{f.content_type}' for {f.filename}. Upload JPEG, PNG, or WebP."
                )

        try:
            content = await f.read()
        except Exception as e:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Error reading image {f.filename}: {e}"
            )

        if len(content) > MAX_UPLOAD_SIZE_BYTES:
            raise HTTPException(
                status_code=getattr(status, "HTTP_413_CONTENT_TOO_LARGE", status.HTTP_413_REQUEST_ENTITY_TOO_LARGE),
                detail=f"File {f.filename} exceeds {MAX_UPLOAD_SIZE_BYTES // (1024*1024)}MB."
            )

        if len(content) == 0:
            continue

        try:
            emb = await run_in_threadpool(engine.extract_embedding_from_bytes, content)
            embeddings.append(emb)
        except Exception as e:
            raise HTTPException(
                status_code=getattr(status, "HTTP_422_UNPROCESSABLE_CONTENT", status.HTTP_422_UNPROCESSABLE_ENTITY),
                detail=f"Invalid image file {f.filename}: {e}"
            )

    if not embeddings:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No valid image embeddings could be extracted."
        )

    try:
        dish_info = dish_store.teach_dish(
            name=name,
            new_embeddings=embeddings,
            active_checkpoint_sha256=engine.checkpoint_sha256,
            estimated_calories=estimated_calories,
        )
        return TeachDishResponse(
            success=True,
            dish=TaughtDishItem(**dish_info),
            message=f"Dish '{dish_info['name']}' taught successfully with {dish_info['example_count']} examples.",
        )
    except ValueError as ve:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(ve)
        )


@app.patch("/api/dishes/{dish_id}", response_model=TeachDishResponse)
async def patch_taught_dish(dish_id: str, payload: PatchDishRequest):
    """
    Updates a custom dish's name or estimated calories.
    Calories are stored and labelled as 'your estimate'.
    """
    try:
        dish_info = dish_store.patch_dish(
            dish_id=dish_id,
            name=payload.name,
            estimated_calories=payload.estimated_calories,
        )
        return TeachDishResponse(
            success=True,
            dish=TaughtDishItem(**dish_info),
            message=f"Dish '{dish_info['name']}' updated successfully.",
        )
    except KeyError:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Taught dish '{dish_id}' not found."
        )
    except ValueError as ve:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(ve)
        )


@app.post("/api/dishes/{dish_id}/examples", response_model=TeachDishResponse)
async def add_examples_to_taught_dish(
    dish_id: str,
    files: List[UploadFile] = File(..., description="Additional photos for the dish"),
):
    """
    Adds examples to an existing taught dish.
    The dish prototype updates incrementally via running sum of normalized embeddings,
    ensuring that adding examples one-by-one is mathematically identical to teaching them in bulk.
    """
    dish = dish_store.get_dish(dish_id)
    if not dish:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Taught dish '{dish_id}' not found."
        )

    if not files:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="At least one image file must be provided."
        )

    valid_content_types = {"image/jpeg", "image/png", "image/webp", "image/jpg"}
    valid_extensions = {".jpg", ".jpeg", ".png", ".webp"}

    embeddings = []
    for f in files:
        if f.content_type and f.content_type.lower() not in valid_content_types:
            ext = os.path.splitext(f.filename or "")[1].lower()
            if ext not in valid_extensions:
                raise HTTPException(
                    status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
                    detail=f"Unsupported format '{f.content_type}' for {f.filename}. Upload JPEG, PNG, or WebP."
                )

        try:
            content = await f.read()
        except Exception as e:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Error reading image {f.filename}: {e}"
            )

        if len(content) > MAX_UPLOAD_SIZE_BYTES:
            raise HTTPException(
                status_code=getattr(status, "HTTP_413_CONTENT_TOO_LARGE", status.HTTP_413_REQUEST_ENTITY_TOO_LARGE),
                detail=f"File {f.filename} exceeds {MAX_UPLOAD_SIZE_BYTES // (1024*1024)}MB."
            )

        if len(content) == 0:
            continue

        try:
            emb = await run_in_threadpool(engine.extract_embedding_from_bytes, content)
            embeddings.append(emb)
        except Exception as e:
            raise HTTPException(
                status_code=getattr(status, "HTTP_422_UNPROCESSABLE_CONTENT", status.HTTP_422_UNPROCESSABLE_ENTITY),
                detail=f"Invalid image file {f.filename}: {e}"
            )

    if not embeddings:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No valid image embeddings could be extracted."
        )

    try:
        dish_info = dish_store.add_examples_to_dish(
            dish_id=dish_id,
            new_embeddings=embeddings,
            active_checkpoint_sha256=engine.checkpoint_sha256,
        )
        return TeachDishResponse(
            success=True,
            dish=TaughtDishItem(**dish_info),
            message=f"Added {len(embeddings)} examples to dish '{dish_info['name']}'. Total: {dish_info['example_count']}.",
        )
    except KeyError:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Taught dish '{dish_id}' not found."
        )
    except ValueError as ve:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(ve)
        )


@app.delete("/api/dishes/{dish_id}", response_model=DeleteDishResponse)
async def delete_taught_dish(dish_id: str):
    """Deletes a custom taught dish."""
    success = dish_store.delete_dish(dish_id)
    if not success:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Taught dish '{dish_id}' not found."
        )
    return DeleteDishResponse(
        success=True,
        dish_id=dish_id,
        message=f"Taught dish '{dish_id}' deleted successfully."
    )


@app.get("/api/dishes/export", response_model=ExportDishesResponse)
async def export_dishes():
    """Exports all custom dishes with active model checkpoint SHA-256 binding."""
    export_data = dish_store.export_dishes(engine.checkpoint_sha256)
    return ExportDishesResponse(**export_data)


@app.post("/api/dishes/import", response_model=ImportDishesResponse)
async def import_dishes(payload: dict = Body(...)):
    """
    Imports custom dishes from JSON.
    Validates schema, maximum limits (20 dishes, 30 examples), and checkpoint SHA-256.
    Rejects import if checkpoint hash does not match the active model.
    """
    try:
        result = dish_store.import_dishes(payload, engine.checkpoint_sha256)
        return ImportDishesResponse(**result)
    except ValueError as ve:
        raise HTTPException(
            status_code=getattr(status, "HTTP_422_UNPROCESSABLE_CONTENT", status.HTTP_422_UNPROCESSABLE_ENTITY),
            detail=str(ve)
        )




# Serve React production build if available
FRONTEND_DIST = config.ROOT_DIR / "frontend" / "dist"
if FRONTEND_DIST.is_dir():
    app.mount("/", StaticFiles(directory=str(FRONTEND_DIST), html=True), name="static")


if __name__ == "__main__":
    import uvicorn
    from backend.server_utils import assert_single_server_startup

    HOST = "127.0.0.1"
    PORT = 8000
    assert_single_server_startup(HOST, PORT)
    uvicorn.run("backend.main:app", host=HOST, port=PORT, reload=False)
