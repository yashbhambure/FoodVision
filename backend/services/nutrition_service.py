"""
backend/services/nutrition_service.py
=====================================
Production service for Smart Nutrition Intelligence (Phase 2).
Provides deterministic nutritional estimation, verified laboratory reference lookups,
and portion scaling across Food-101 and regional dishes.

Scientific Invariants:
- Deterministic calculation: Nutrient_per_serving = Nutrient_100g * (weight_g / 100.0)
- Preserves None (null) as unavailable; preserves 0.0 as genuine measured zero.
- Rejects unverified / uncatalogued dishes with clean 404 / FoodNotFoundError.
- Strict portion weight bounds (0.0 < grams <= 2000.0).
- Fully decoupled from unverified ingredient segmentation.
- In-memory cached catalog loaded at startup to prevent per-request disk reads.
"""

import json
import logging
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from backend import config
from backend.schemas.nutrition import (
    NutrientValues,
    NutritionEstimateRequest,
    NutritionEstimateResponse,
    NutritionReferenceRecord,
    calculate_serving_nutrients,
)

logger = logging.getLogger("foodvision.nutrition_service")

DEFAULT_NUTRITION_PATH = getattr(
    config, "NUTRITION_REFERENCE_PATH", config.BACKEND_DIR / "data" / "nutrition_reference.json"
)


class NutritionError(Exception):
    """Base exception for nutrition service operations."""
    pass


class FoodNotFoundError(NutritionError):
    """Raised when the requested food class key has no verified reference entry."""
    pass


class InvalidServingError(NutritionError):
    """Raised when serving size or custom weight parameters are invalid."""
    pass


class CatalogLoadError(NutritionError):
    """Raised when the reference catalog cannot be loaded or parsed."""
    pass


class NutritionService:
    """
    Singleton service managing the nutritional reference catalog and deterministic portion scaling.
    """

    def __init__(self, catalog_path: Optional[Path] = None):
        self.catalog_path = Path(catalog_path or DEFAULT_NUTRITION_PATH)
        self.metadata: Dict[str, Any] = {}
        self.records_by_key: Dict[str, NutritionReferenceRecord] = {}
        self.records_by_id: Dict[str, NutritionReferenceRecord] = {}
        self.is_loaded: bool = False

        self.load_catalog()

    def _normalize_key(self, key: str) -> str:
        """Converts arbitrary strings into canonical snake_case class keys."""
        if not key:
            return ""
        return key.strip().lower().replace(" ", "_").replace("-", "_")

    def load_catalog(self) -> None:
        """Loads and validates all food records from nutrition_reference.json."""
        if not self.catalog_path.is_file():
            logger.error("Nutrition reference catalog not found at: %s", self.catalog_path)
            self.is_loaded = False
            raise CatalogLoadError(f"Nutrition reference file not found at: {self.catalog_path}")

        try:
            with open(self.catalog_path, "r", encoding="utf-8") as f:
                data = json.load(f)

            self.metadata = data.get("metadata", {})
            raw_foods = data.get("foods", [])
            if not raw_foods:
                logger.warning("Nutrition catalog contains no food entries: %s", self.catalog_path)

            records_by_key: Dict[str, NutritionReferenceRecord] = {}
            records_by_id: Dict[str, NutritionReferenceRecord] = {}

            for item in raw_foods:
                record = NutritionReferenceRecord(**item)
                norm_key = self._normalize_key(record.food_key)
                records_by_key[norm_key] = record
                records_by_id[record.food_id] = record

            self.records_by_key = records_by_key
            self.records_by_id = records_by_id
            self.is_loaded = True
            logger.info(
                "Loaded %d verified nutrition reference records from %s",
                len(self.records_by_key),
                self.catalog_path,
            )
        except Exception as e:
            logger.exception("Failed to parse nutrition reference catalog: %s", e)
            self.is_loaded = False
            raise CatalogLoadError(f"Failed to parse nutrition catalog: {e}") from e

    def get_reference(self, food_key: str) -> Optional[NutritionReferenceRecord]:
        """
        Retrieves reference record for a normalized food key.
        Returns None if not found in catalog.
        """
        norm_key = self._normalize_key(food_key)
        return self.records_by_key.get(norm_key)

    def list_supported_foods(self) -> List[Dict[str, str]]:
        """Returns brief summaries of all supported food dishes."""
        return [
            {
                "food_key": r.food_key,
                "display_name": r.display_name,
                "food_category": r.food_category,
                "standard_unit": r.serving_assumptions.standard_unit,
                "source_name": r.provenance.source_name,
            }
            for r in self.records_by_key.values()
        ]

    def estimate_nutrition(self, request: NutritionEstimateRequest) -> NutritionEstimateResponse:
        """
        Calculates deterministic serving-scaled nutritional values for a dish.
        
        Formula:
            Nutrient_serving = Nutrient_100g * (weight_g / 100.0)

        Raises:
            FoodNotFoundError: If food_key is uncatalogued.
            InvalidServingError: If serving parameters are invalid.
        """
        norm_key = self._normalize_key(request.food_key)
        record = self.records_by_key.get(norm_key)

        if not record:
            raise FoodNotFoundError(
                f"Nutritional reference not found for '{request.food_key}'. "
                f"Supported dishes: {sorted(list(self.records_by_key.keys()))}"
            )

        # 1. Resolve portion weight
        sa = record.serving_assumptions
        serving_size = request.serving_size

        if serving_size in ("small", "medium", "large"):
            weight_g = float(sa.weights_g[serving_size])
            serving_label = f"1 {serving_size} {sa.standard_unit} ({weight_g:.1f}g)"
        elif serving_size == "custom":
            if request.custom_weight_g is None or request.custom_weight_g <= 0.0:
                raise InvalidServingError("custom_weight_g must be strictly positive for 'custom' serving size.")
            if request.custom_weight_g > 2000.0:
                raise InvalidServingError(f"custom_weight_g exceeds maximum portion bound (2000g): {request.custom_weight_g}")
            weight_g = float(request.custom_weight_g)
            serving_label = f"Custom portion ({weight_g:.1f}g)"
        else:
            raise InvalidServingError(f"Invalid serving size '{serving_size}'. Must be small, medium, large, or custom.")

        # 2. Deterministic nutrient calculation
        nutrients_per_serving, avail_micros, missing_micros = calculate_serving_nutrients(
            record.nutrients_per_100g, weight_g
        )

        return NutritionEstimateResponse(
            success=True,
            food_key=record.food_key,
            food_id=record.food_id,
            display_name=record.display_name,
            reference_description=record.reference_description,
            preparation_type=record.preparation_type,
            serving_size=serving_size,
            serving_weight_g=weight_g,
            serving_label=serving_label,
            nutrients_per_100g=record.nutrients_per_100g,
            nutrients_per_serving=nutrients_per_serving,
            available_micronutrients=avail_micros,
            missing_micronutrients=missing_micros,
            provenance=record.provenance,
            serving_assumptions=record.serving_assumptions,
            limitations=record.limitations,
        )


# Global singleton instance
_nutrition_service_instance: Optional[NutritionService] = None


def get_nutrition_service() -> NutritionService:
    """Returns singleton instance of NutritionService, initializing lazily if needed."""
    global _nutrition_service_instance
    if _nutrition_service_instance is None:
        _nutrition_service_instance = NutritionService()
    return _nutrition_service_instance

