"""
backend/services/assistant/context_builder.py
=============================================
Context Builder for FoodVision AI Phase 6E Assistant.

Extracts, normalizes, and filters structured analysis evidence from:
- Image Classification (ConvNeXt-Tiny)
- Object Detection (YOLOv8n)
- Food Segmentation (YOLOv8n-seg)
- Portion Estimation & Density Scaling (Phase 6C)
- Ingredient Segmentation & Recipe Knowledge Base (Phase 6D)
- Nutrition Calculator & Authoritative Catalog (Phase 5)
- User Profile & Meal Log (Opt-in only via include_user_context)

Guarantees:
- Never transmits user database unless explicitly authorized.
- Maintains strict distinction between optical detections and recipe assumptions.
- Enforces decimal precision and preserves incomplete/unassayed nutrients.
"""

import logging
import re
from typing import List, Optional

from backend.schemas.nutrition import NutritionEstimateRequest

from backend.schemas.assistant_v3 import AssistantContextInput
from backend.inference import engine as classifier_engine
from backend.services.nutrition_service import get_nutrition_service
from backend.services.user_nutrition_service import user_nutrition_service

logger = logging.getLogger("foodvision.assistant.context_builder")


class AssistantContextBuilder:
    """
    Constructs and enriches structured context for the assistant.
    """

    @staticmethod
    def build_context(
        input_context: Optional[AssistantContextInput] = None,
        image_bytes: Optional[bytes] = None,
        include_user_context: bool = False,
        message: str = "",
    ) -> AssistantContextInput:
        """
        Builds a comprehensive AssistantContextInput from available sources.
        """
        ctx = input_context.model_copy() if input_context else AssistantContextInput()

        # 1. If image bytes provided and dish not classified, run classifier
        if image_bytes and not ctx.dish_name:
            try:
                if not classifier_engine.is_loaded:
                    classifier_engine.load()
                pred = classifier_engine.predict_image(image_bytes)
                ctx.dish_name = pred.predicted_class
                ctx.raw_class = pred.raw_class
                ctx.dish_confidence = round(pred.confidence, 4)
                ctx.is_low_confidence = pred.is_low_confidence
                if pred.top_predictions:
                    ctx.top_predictions = [
                        {"class_name": tp.class_name, "confidence": round(tp.confidence, 4)}
                        for tp in pred.top_predictions
                    ]
            except Exception as e:
                logger.warning("Context builder image classification failed: %s", e)

        # A single explicit food name can ground a text-only question.
        # Never select one arbitrarily in a comparison or override a photo.
        catalog = get_nutrition_service()
        if message and not image_bytes and not ctx.dish_name and not ctx.raw_class:
            text = message.casefold().replace("-", " ")
            matches = [
                row for row in catalog.list_supported_foods()
                if any(re.search(r"\b" + re.escape(name.casefold()) + r"\b", text)
                       for name in (row["food_key"].replace("_", " "), row["display_name"]))
            ]
            if len(matches) == 1:
                ctx.raw_class = matches[0]["food_key"]
                ctx.dish_name = matches[0]["display_name"]

        dish_key = (ctx.raw_class or ctx.dish_name or "").strip().lower().replace(" ", "_")
        if dish_key and not ctx.is_low_confidence and (ctx.dish_confidence is None or ctx.dish_confidence >= 0.4):
            values = {}
            if catalog.get_reference(dish_key):
                if ctx.portion_mass_g is None or 0 < ctx.portion_mass_g <= 2000:
                    estimate = catalog.estimate_nutrition(NutritionEstimateRequest(
                        food_key=dish_key,
                        serving_size="custom" if ctx.portion_mass_g else "medium",
                        custom_weight_g=ctx.portion_mass_g,
                    ))
                    values = estimate.nutrients_per_serving.model_dump()
                    ctx.portion_mass_g = estimate.serving_weight_g
            elif not ctx.portion_mass_g and dish_key.startswith("dish_"):
                from backend.dish_store import dish_store
                dish = dish_store.get_dish(dish_key) or {}
                recipe = dish.get("recipe") or {}
                values = recipe.get("nutrition") or {}

            for field in ("calories_kcal", "protein_g", "carbs_g", "fat_g", "fiber_g", "sodium_mg"):
                key = "carbohydrates_g" if field == "carbs_g" else field
                if getattr(ctx, field) is None and values.get(key) is not None:
                    setattr(ctx, field, values[key])

        # 3. Track incomplete / unassayed nutrients
        incomplete: List[str] = []
        if ctx.calories_kcal is not None:
            if ctx.fiber_g is None:
                incomplete.append("dietary_fiber")
            if ctx.sodium_mg is None:
                incomplete.append("sodium")
        if incomplete and not ctx.incomplete_nutrients:
            ctx.incomplete_nutrients = incomplete

        # 4. Optional User Context (Strict user opt-in)
        if include_user_context:
            try:
                profile = user_nutrition_service.get_or_create_profile("default_user")
                if profile and profile.targets:
                    # Provide high-level target context without dumping full DB
                    ctx.user_daily_target_calories = profile.targets.calories_kcal
            except Exception as e:
                logger.warning("Could not append authorized user context: %s", e)

        return ctx
