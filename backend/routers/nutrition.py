"""
backend/routers/nutrition.py
============================
FastAPI additive router for FoodVision AI Phase 5: Personalized Nutrition Intelligence.
Exposes endpoints:
  - GET  /api/nutrition/profile        -> Retrieve active nutrition profile & targets
  - PUT  /api/nutrition/profile        -> Update targets, dietary constraints, disclaimer
  - POST /api/nutrition/calculate      -> Portion-scaled nutrient calculations & aggregations
  - POST /api/nutrition/logs           -> Log a consumed meal entry
  - GET  /api/nutrition/logs/daily     -> Retrieve daily logs, totals, and target progress
  - PUT  /api/nutrition/logs/{log_id}  -> Update portion weight or category on a meal log
  - DELETE /api/nutrition/logs/{log_id}-> Delete a meal log entry
"""

from datetime import datetime, timezone
import json
import logging
import re
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query, Response, status

from backend.schemas.nutrition_intelligence import (
    CuisineInsightsResponse,
    DailyAnalyticsResponse,
    DailyLogsResponse,
    DeleteAllUserDataRequest,
    DeleteAllUserDataResponse,
    DeleteLogResponse,
    DeleteSavedPlanResponse,
    FrequentFoodsResponse,
    GenerateMealPlanRequest,
    LoggedMealRecord,
    LogMealRequest,
    MealHistoryResponse,
    MealPlanResponse,
    NutritionDataExportJSON,
    PlanDetailProgressResponse,
    PlansProgressResponse,
    PortionCalculationRequest,
    PortionCalculationResponse,
    PrivacyInventoryResponse,
    ReplaceSlotItemRequest,
    ReplaceSlotItemResponse,
    ResetProfileResponse,
    SaveMealPlanRequest,
    SavedPlanMetadata,
    SavedPlansListResponse,
    UpdateMealLogRequest,
    UpdateProfileRequest,
    UserNutritionProfile,
    WeeklyAnalyticsResponse,
)
from backend.services.discovery_catalog_service import DishNotFoundError
from backend.services.meal_planner_service import (
    CandidateExhaustionError,
    MealPlannerError,
    MealPlannerService,
    get_meal_planner_service,
)
from backend.services.nutrition_calculator_service import (
    NutritionCalculationError,
    NutritionCalculatorService,
    get_nutrition_calculator_service,
)
from backend.services.user_nutrition_service import (
    UserNutritionService,
    get_user_nutrition_service,
)

logger = logging.getLogger("foodvision.api.nutrition")

router = APIRouter(prefix="/api/nutrition", tags=["Nutrition Intelligence"])

DATE_REGEX = re.compile(r"^\d{4}-\d{2}-\d{2}$")


# ---------------------------------------------------------------------------
# Profile Endpoints
# ---------------------------------------------------------------------------

@router.get(
    "/profile",
    response_model=UserNutritionProfile,
    summary="Retrieve active nutrition profile",
    description="Returns the active local user nutrition profile, targets, and dietary constraints.",
)
async def get_nutrition_profile_endpoint(
    service: UserNutritionService = Depends(get_user_nutrition_service),
) -> UserNutritionProfile:
    """Retrieves or auto-initializes the local user profile."""
    try:
        return service.get_or_create_profile()
    except Exception as e:
        logger.exception("Failed to retrieve nutrition profile: %s", e)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to retrieve nutrition profile.",
        )


@router.put(
    "/profile",
    response_model=UserNutritionProfile,
    summary="Update nutrition profile",
    description="Updates daily targets, dietary restrictions, exclusions, or disclaimer acknowledgement.",
)
async def update_nutrition_profile_endpoint(
    request: UpdateProfileRequest,
    service: UserNutritionService = Depends(get_user_nutrition_service),
) -> UserNutritionProfile:
    """Updates user nutrition profile parameters."""
    try:
        return service.update_profile(request)
    except ValueError as ve:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(ve))
    except Exception as e:
        logger.exception("Failed to update nutrition profile: %s", e)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to update nutrition profile.",
        )


@router.post(
    "/profile/acknowledge-disclaimer",
    response_model=UserNutritionProfile,
    summary="Acknowledge nutrition disclaimer",
    description="Explicitly acknowledges the nutrition and dietary advisory disclaimer for the active profile.",
)
async def acknowledge_disclaimer_endpoint(
    service: UserNutritionService = Depends(get_user_nutrition_service),
) -> UserNutritionProfile:
    """Explicitly acknowledges the nutrition and dietary advisory disclaimer."""
    try:
        return service.acknowledge_disclaimer()
    except Exception as e:
        logger.exception("Failed to acknowledge disclaimer: %s", e)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to acknowledge disclaimer.",
        )


# ---------------------------------------------------------------------------
# Dynamic Calculation Endpoint
# ---------------------------------------------------------------------------

@router.post(
    "/calculate",
    response_model=PortionCalculationResponse,
    summary="Calculate portion-scaled nutrients",
    description="Calculates exact portion-scaled nutrient values for catalog dishes and returns items plus combined totals.",
)
async def calculate_portion_nutrients_endpoint(
    request: PortionCalculationRequest,
    calculator: NutritionCalculatorService = Depends(get_nutrition_calculator_service),
) -> PortionCalculationResponse:
    """Performs deterministic portion scaling across requested dishes."""
    try:
        return calculator.process_calculation_request(request.items)
    except DishNotFoundError as dnfe:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(dnfe))
    except ValueError as ve:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(ve))
    except NutritionCalculationError as nce:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(nce))
    except Exception as e:
        logger.exception("Portion calculation error: %s", e)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Internal error during portion calculation.",
        )


# ---------------------------------------------------------------------------
# Meal Logging Endpoints
# ---------------------------------------------------------------------------

@router.post(
    "/logs",
    response_model=LoggedMealRecord,
    status_code=status.HTTP_201_CREATED,
    summary="Record a consumed meal",
    description="Logs a consumed catalog food item with portion weight, meal category, and timestamp.",
)
async def log_meal_endpoint(
    request: LogMealRequest,
    service: UserNutritionService = Depends(get_user_nutrition_service),
) -> LoggedMealRecord:
    """Creates a new meal log record."""
    try:
        return service.log_meal(request)
    except DishNotFoundError as dnfe:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(dnfe))
    except ValueError as ve:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(ve))
    except Exception as e:
        logger.exception("Failed to log meal: %s", e)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to record consumed meal.",
        )


@router.get(
    "/logs/daily",
    response_model=DailyLogsResponse,
    summary="Retrieve daily logs and nutrient summary",
    description="Retrieves all logged meals for a given date (YYYY-MM-DD) along with daily totals and target progress.",
)
async def get_daily_logs_endpoint(
    date: Optional[str] = Query(
        None,
        description="Date in YYYY-MM-DD format. Defaults to current UTC date.",
    ),
    service: UserNutritionService = Depends(get_user_nutrition_service),
) -> DailyLogsResponse:
    """Retrieves logs and calculated aggregations for the specified date."""
    if date is None:
        date = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    elif not DATE_REGEX.match(date):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Invalid date format. Expected YYYY-MM-DD.",
        )

    try:
        return service.get_daily_logs(date)
    except Exception as e:
        logger.exception("Failed to retrieve daily meal logs: %s", e)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to retrieve daily meal logs.",
        )


@router.get(
    "/logs/history",
    response_model=MealHistoryResponse,
    summary="Retrieve paginated meal history",
    description="Returns filtered and paginated meal consumption history with IANA timezone-aware date boundaries.",
)
async def get_meal_history_endpoint(
    start_date: Optional[str] = Query(None, description="Start date in YYYY-MM-DD format"),
    end_date: Optional[str] = Query(None, description="End date in YYYY-MM-DD format"),
    meal_category: Optional[str] = Query(None, description="Filter by meal category (breakfast, lunch, snack, dinner, or all)"),
    query: Optional[str] = Query(None, description="Search term for food title"),
    timezone: str = Query("Asia/Kolkata", description="Active IANA timezone identifier (e.g. Asia/Kolkata, America/New_York)"),
    limit: int = Query(50, ge=1, le=200, description="Page limit (1–200)"),
    offset: int = Query(0, ge=0, description="Record offset (>= 0)"),
    service: UserNutritionService = Depends(get_user_nutrition_service),
) -> MealHistoryResponse:
    """Retrieves paginated meal history according to the specified query filters."""
    try:
        return service.get_meal_history(
            start_date=start_date,
            end_date=end_date,
            meal_category=meal_category,
            query=query,
            tz_identifier=timezone,
            limit=limit,
            offset=offset,
        )
    except ValueError as ve:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=str(ve),
        )
    except Exception as e:
        logger.exception("Failed to retrieve meal history: %s", e)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to retrieve meal history.",
        )


@router.put(
    "/logs/{log_id}",
    response_model=LoggedMealRecord,
    summary="Update a meal log entry",
    description="Modifies portion weight, category, timestamp, or notes of an existing meal log record.",
)
async def update_meal_log_endpoint(
    log_id: str,
    request: UpdateMealLogRequest,
    service: UserNutritionService = Depends(get_user_nutrition_service),
) -> LoggedMealRecord:
    """Updates portion weight or metadata of an existing log entry."""
    try:
        return service.update_meal_log(log_id, request)
    except KeyError as ke:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(ke))
    except ValueError as ve:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(ve))
    except Exception as e:
        logger.exception("Failed to update meal log: %s", e)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to update meal log entry.",
        )


@router.delete(
    "/logs/{log_id}",
    response_model=DeleteLogResponse,
    summary="Delete a meal log entry",
    description="Removes a specific meal log record from the database.",
)
async def delete_meal_log_endpoint(
    log_id: str,
    service: UserNutritionService = Depends(get_user_nutrition_service),
) -> DeleteLogResponse:
    """Deletes a meal log record."""
    try:
        deleted = service.delete_meal_log(log_id)
        if not deleted:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Meal log '{log_id}' not found.",
            )
        return DeleteLogResponse(deleted=True, log_id=log_id)
    except HTTPException:
        raise
    except Exception as e:
        logger.exception("Failed to delete meal log: %s", e)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to delete meal log entry.",
        )


# ---------------------------------------------------------------------------
# Phase 5E Stage 4: Nutrition Analytics Endpoints
# ---------------------------------------------------------------------------

@router.get(
    "/analytics/daily",
    response_model=DailyAnalyticsResponse,
    summary="Retrieve daily nutrition analytics",
    description="Returns comprehensive daily analytics, totals, target progress, and category distribution for a local calendar day.",
)
async def get_daily_analytics_endpoint(
    date: Optional[str] = Query(
        None,
        description="Local calendar date in YYYY-MM-DD format. Defaults to today in selected timezone.",
    ),
    timezone: str = Query(
        "Asia/Kolkata",
        description="Active IANA timezone identifier (e.g. Asia/Kolkata, America/New_York)",
    ),
    service: UserNutritionService = Depends(get_user_nutrition_service),
) -> DailyAnalyticsResponse:
    """Retrieves daily nutrition analytics for the requested local date."""
    try:
        return service.get_daily_analytics(date=date, tz_identifier=timezone)
    except ValueError as ve:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(ve))
    except Exception as e:
        logger.exception("Failed to retrieve daily nutrition analytics: %s", e)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to retrieve daily nutrition analytics.",
        )


@router.get(
    "/analytics/weekly",
    response_model=WeeklyAnalyticsResponse,
    summary="Retrieve multi-day and weekly nutrition analytics",
    description="Returns consecutive calendar days of analytics, trends, category distributions, and logged-day averages.",
)
async def get_weekly_analytics_endpoint(
    end_date: Optional[str] = Query(
        None,
        description="End local calendar date in YYYY-MM-DD. Defaults to today in selected timezone.",
    ),
    days: int = Query(
        7,
        ge=1,
        le=31,
        description="Number of consecutive calendar days ending on end_date (1–31). Default 7.",
    ),
    timezone: str = Query(
        "Asia/Kolkata",
        description="Active IANA timezone identifier (e.g. Asia/Kolkata, America/New_York)",
    ),
    service: UserNutritionService = Depends(get_user_nutrition_service),
) -> WeeklyAnalyticsResponse:
    """Retrieves weekly/multi-day nutrition analytics."""
    try:
        return service.get_weekly_analytics(end_date=end_date, days=days, tz_identifier=timezone)
    except ValueError as ve:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(ve))
    except Exception as e:
        logger.exception("Failed to retrieve weekly nutrition analytics: %s", e)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to retrieve weekly nutrition analytics.",
        )


# ---------------------------------------------------------------------------
# Phase 5E Stage 5: Saved Plan & Meal Progress Insights Endpoints
# ---------------------------------------------------------------------------

@router.get(
    "/analytics/plans",
    response_model=PlansProgressResponse,
    summary="Retrieve saved meal plan progress summaries",
    description="Returns high-level planned slots, linked meal logs count, and completion status for all saved plans.",
)
async def get_saved_plans_progress_endpoint(
    service: UserNutritionService = Depends(get_user_nutrition_service),
) -> PlansProgressResponse:
    """Retrieves progress and completion summaries for all saved meal plans."""
    try:
        return service.get_saved_plans_progress()
    except Exception as e:
        logger.exception("Failed to retrieve saved plans progress: %s", e)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to retrieve saved plans progress.",
        )


@router.get(
    "/analytics/plans/{plan_id}",
    response_model=PlanDetailProgressResponse,
    summary="Retrieve detailed progress and comparisons for an individual saved plan",
    description="Returns slot-by-slot planned vs. logged nutrition comparisons and completion breakdown.",
)
async def get_plan_progress_detail_endpoint(
    plan_id: str,
    service: UserNutritionService = Depends(get_user_nutrition_service),
) -> PlanDetailProgressResponse:
    """Retrieves slot-level progress detail and nutrient comparisons for a saved plan."""
    try:
        return service.get_plan_progress_detail(plan_id=plan_id)
    except KeyError:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Saved meal plan '{plan_id}' not found.",
        )
    except Exception as e:
        logger.exception("Failed to retrieve plan progress detail: %s", e)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to retrieve plan progress detail.",
        )


@router.get(
    "/analytics/foods",
    response_model=FrequentFoodsResponse,
    summary="Retrieve frequently logged foods intelligence",
    description="Aggregates meal logs by canonical food_id across 7d, 30d, 90d, or all history.",
)
async def get_frequently_logged_foods_endpoint(
    period: str = Query(
        "30d",
        description="Time period horizon: '7d', '30d', '90d', or 'all'. Default '30d'.",
    ),
    limit: int = Query(
        10,
        ge=1,
        le=100,
        description="Maximum number of foods to return (1-100). Default 10.",
    ),
    timezone: str = Query(
        "Asia/Kolkata",
        description="Active IANA timezone identifier for day boundaries.",
    ),
    service: UserNutritionService = Depends(get_user_nutrition_service),
) -> FrequentFoodsResponse:
    """Retrieves frequently logged food metrics and portions."""
    try:
        return service.get_frequently_logged_foods(period=period, limit=limit, tz_identifier=timezone)
    except ValueError as ve:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(ve))
    except Exception as e:
        logger.exception("Failed to retrieve frequently logged foods: %s", e)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to retrieve frequently logged foods.",
        )


@router.get(
    "/analytics/cuisines",
    response_model=CuisineInsightsResponse,
    summary="Retrieve cuisine diversity and logging distribution insights",
    description="Aggregates logged foods by authentic cuisine and presents profile preferences separately.",
)
async def get_cuisine_insights_endpoint(
    period: str = Query(
        "30d",
        description="Time period horizon: '7d', '30d', '90d', or 'all'. Default '30d'.",
    ),
    timezone: str = Query(
        "Asia/Kolkata",
        description="Active IANA timezone identifier for day boundaries.",
    ),
    service: UserNutritionService = Depends(get_user_nutrition_service),
) -> CuisineInsightsResponse:
    """Retrieves cuisine diversity and distribution insights from actual meal logs."""
    try:
        return service.get_cuisine_insights(period=period, tz_identifier=timezone)
    except ValueError as ve:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(ve))
    except Exception as e:
        logger.exception("Failed to retrieve cuisine insights: %s", e)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to retrieve cuisine insights.",
        )


# ---------------------------------------------------------------------------
# Phase 5C: Smart Meal Planning Endpoints
# ---------------------------------------------------------------------------

@router.post(
    "/plan/generate",
    response_model=MealPlanResponse,
    summary="Generate personalized meal plan",
    description="Generates a deterministic, rule-based personalized meal plan for single-meal, 1-day, 3-day, or 7-day horizons.",
)
async def generate_meal_plan_endpoint(
    request: GenerateMealPlanRequest,
    planner: MealPlannerService = Depends(get_meal_planner_service),
) -> MealPlanResponse:
    """Generates a complete deterministic meal plan."""
    try:
        return planner.generate_plan(request)
    except ValueError as ve:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(ve))
    except Exception as e:
        logger.exception("Failed to generate meal plan: %s", e)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to generate meal plan: {str(e)}",
        )


@router.post(
    "/plan/replace-item",
    response_model=ReplaceSlotItemResponse,
    summary="Replace individual slot item",
    description="Replaces a single dish in a meal plan slot with the next-best deterministic candidate.",
)
async def replace_slot_item_endpoint(
    request: ReplaceSlotItemRequest,
    planner: MealPlannerService = Depends(get_meal_planner_service),
) -> ReplaceSlotItemResponse:
    """Replaces a single slot dish."""
    try:
        return planner.replace_slot_item(request)
    except CandidateExhaustionError as cee:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=cee.diagnostics)
    except DishNotFoundError as dnfe:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(dnfe))
    except ValueError as ve:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(ve))
    except Exception as e:
        logger.exception("Failed to replace slot item: %s", e)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to replace slot item: {str(e)}",
        )


@router.post(
    "/plans",
    response_model=SavedPlanMetadata,
    status_code=status.HTTP_201_CREATED,
    summary="Save a generated meal plan",
    description="Persists a generated meal plan into the local database.",
)
async def save_meal_plan_endpoint(
    request: SaveMealPlanRequest,
    planner: MealPlannerService = Depends(get_meal_planner_service),
) -> SavedPlanMetadata:
    """Saves a generated meal plan."""
    try:
        return planner.save_plan(request.plan, request.plan_name)
    except Exception as e:
        logger.exception("Failed to save meal plan: %s", e)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to save meal plan: {str(e)}",
        )


@router.get(
    "/plans",
    response_model=SavedPlansListResponse,
    summary="List saved meal plans",
    description="Retrieves metadata for all meal plans saved by the active profile.",
)
async def list_saved_meal_plans_endpoint(
    planner: MealPlannerService = Depends(get_meal_planner_service),
) -> SavedPlansListResponse:
    """Lists saved meal plans."""
    try:
        return planner.list_saved_plans()
    except Exception as e:
        logger.exception("Failed to list saved meal plans: %s", e)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to list saved meal plans.",
        )


@router.get(
    "/plans/{plan_id}",
    response_model=MealPlanResponse,
    summary="Retrieve a saved meal plan",
    description="Retrieves the full details of a saved meal plan by its plan_id.",
)
async def get_saved_meal_plan_endpoint(
    plan_id: str,
    planner: MealPlannerService = Depends(get_meal_planner_service),
) -> MealPlanResponse:
    """Retrieves full saved meal plan details."""
    try:
        plan = planner.get_saved_plan(plan_id)
        if not plan:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Saved meal plan '{plan_id}' not found.",
            )
        return plan
    except HTTPException:
        raise
    except Exception as e:
        logger.exception("Failed to retrieve saved meal plan: %s", e)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to retrieve saved meal plan.",
        )


@router.delete(
    "/plans/{plan_id}",
    response_model=DeleteSavedPlanResponse,
    summary="Delete a saved meal plan",
    description="Deletes a saved meal plan from the database.",
)
async def delete_saved_meal_plan_endpoint(
    plan_id: str,
    planner: MealPlannerService = Depends(get_meal_planner_service),
) -> DeleteSavedPlanResponse:
    """Deletes a saved meal plan."""
    try:
        deleted = planner.delete_saved_plan(plan_id)
        if not deleted:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Saved meal plan '{plan_id}' not found.",
            )
        return DeleteSavedPlanResponse(deleted=True, plan_id=plan_id)
    except HTTPException:
        raise
    except Exception as e:
        logger.exception("Failed to delete saved meal plan: %s", e)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to delete saved meal plan.",
        )


# ---------------------------------------------------------------------------
# Phase 5E Stage 6: Privacy Management, Data Export & Deletion
# ---------------------------------------------------------------------------

@router.get(
    "/privacy/inventory",
    response_model=PrivacyInventoryResponse,
    summary="Retrieve personal data inventory",
    description="Returns an audit of all stored user-associated records, record counts, and storage transparency metadata.",
)
async def get_privacy_inventory_endpoint(
    service: UserNutritionService = Depends(get_user_nutrition_service),
) -> PrivacyInventoryResponse:
    """Retrieves personal data inventory and transparency metrics."""
    try:
        return service.get_privacy_inventory()
    except Exception as e:
        logger.exception("Failed to retrieve privacy inventory: %s", e)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to retrieve privacy inventory.",
        )


@router.get(
    "/export",
    summary="Export personal nutrition data (alias)",
    description="Exports personal nutrition records in JSON or CSV format.",
)
@router.get(
    "/privacy/export",
    summary="Export personal nutrition data",
    description="Exports personal nutrition records in JSON or CSV format with configurable sections.",
)
async def export_nutrition_data_endpoint(
    format: str = Query("json", description="Export format: 'json' or 'csv'"),
    section: str = Query("meal_logs", description="For CSV: target section ('meal_logs', 'saved_plans', or 'profile')"),
    include_profile: bool = Query(True, description="Include personal profile in JSON export"),
    include_meal_logs: bool = Query(True, description="Include meal logs in JSON export"),
    include_saved_plans: bool = Query(True, description="Include saved meal plans in JSON export"),
    include_analytics: bool = Query(True, description="Include 7-day analytics in JSON export"),
    service: UserNutritionService = Depends(get_user_nutrition_service),
):
    """Exports personal data snapshot in requested format."""
    fmt = format.strip().lower()
    if fmt not in ("json", "csv"):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Unsupported export format '{format}'. Must be 'json' or 'csv'.",
        )

    ts_slug = datetime.now(timezone.utc).strftime("%Y%m%d_%H%M%S")

    if fmt == "json":
        try:
            data = service.export_nutrition_data_json(
                include_profile=include_profile,
                include_meal_logs=include_meal_logs,
                include_saved_plans=include_saved_plans,
                include_analytics=include_analytics,
            )
            json_bytes = data.model_dump_json(indent=2).encode("utf-8")
            filename = f"foodvision_nutrition_export_{ts_slug}.json"
            return Response(
                content=json_bytes,
                media_type="application/json",
                headers={
                    "Content-Disposition": f'attachment; filename="{filename}"',
                    "Cache-Control": "no-store, no-cache, must-revalidate",
                },
            )
        except Exception as e:
            logger.exception("Failed to generate JSON export: %s", e)
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Failed to generate JSON export.",
            )

    # CSV Format
    sec = section.strip().lower()
    if sec not in ("meal_logs", "saved_plans", "profile"):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Unsupported CSV section '{section}'. Must be one of: meal_logs, saved_plans, profile.",
        )

    try:
        csv_str = service.export_nutrition_data_csv(section=sec)
        filename = f"foodvision_{sec}_{ts_slug}.csv"
        return Response(
            content=csv_str.encode("utf-8"),
            media_type="text/csv; charset=utf-8",
            headers={
                "Content-Disposition": f'attachment; filename="{filename}"',
                "Cache-Control": "no-store, no-cache, must-revalidate",
            },
        )
    except Exception as e:
        logger.exception("Failed to generate CSV export: %s", e)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to generate CSV export.",
        )


@router.post(
    "/privacy/reset-profile",
    response_model=ResetProfileResponse,
    summary="Reset personal nutrition profile",
    description="Resets user targets, dietary preferences, and exclusions to application defaults. Preserves meal logs.",
)
async def reset_nutrition_profile_endpoint(
    service: UserNutritionService = Depends(get_user_nutrition_service),
) -> ResetProfileResponse:
    """Resets user nutrition profile to application defaults."""
    try:
        return service.reset_nutrition_profile()
    except Exception as e:
        logger.exception("Failed to reset nutrition profile: %s", e)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to reset nutrition profile.",
        )


@router.delete(
    "/privacy/user-data",
    response_model=DeleteAllUserDataResponse,
    summary="Delete all personal nutrition data",
    description="Transactionally purges all consumed meal logs and saved meal plans while retaining and resetting the default profile row to baseline targets. Requires exact confirmation phrase 'DELETE MY FOODVISION DATA'.",
)
async def delete_all_user_data_endpoint(
    request: DeleteAllUserDataRequest,
    service: UserNutritionService = Depends(get_user_nutrition_service),
) -> DeleteAllUserDataResponse:
    """Permanently deletes all personal user data across all tables."""
    try:
        return service.delete_all_user_data(
            confirmation_phrase=request.confirmation_phrase
        )
    except ValueError as ve:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=str(ve),
        )
    except Exception as e:
        logger.exception("Failed to delete all user data: %s", e)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to delete user data.",
        )



