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
from typing import Any, Dict, List, Optional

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

        # 2. If dish is known but nutrition is missing, look up baseline serving
        dish_key = (ctx.raw_class or ctx.dish_name or "").strip().lower().replace(" ", "_")
        if dish_key and ctx.calories_kcal is None:
            try:
                nut_service = get_nutrition_service()
                food_ref = nut_service.get_food_reference(dish_key)
                if food_ref:
                    ctx.calories_kcal = float(food_ref.calories_per_serving)
                    ctx.protein_g = float(food_ref.protein_g) if food_ref.protein_g is not None else None
                    ctx.carbs_g = float(food_ref.carbs_g) if food_ref.carbs_g is not None else None
                    ctx.fat_g = float(food_ref.fat_g) if food_ref.fat_g is not None else None
                    if food_ref.serving_weight_g and ctx.portion_mass_g is None:
                        ctx.portion_mass_g = float(food_ref.serving_weight_g)
                        ctx.portion_is_user_confirmed = False
                else:
                    # Check custom dishes store
                    from backend.dish_store import dish_store
                    custom = dish_store.get_dish(dish_key) or dish_store.get_dish(dish_key.replace("_", " "))
                    if custom and custom.recipe and custom.recipe.nutrition:
                        nut = custom.recipe.nutrition
                        ctx.calories_kcal = float(nut.calories_per_serving)
                        ctx.protein_g = float(nut.protein_g) if nut.protein_g is not None else None
                        ctx.carbs_g = float(nut.carbs_g) if nut.carbs_g is not None else None
                        ctx.fat_g = float(nut.fat_g) if nut.fat_g is not None else None
                        if ctx.portion_mass_g is None and nut.serving_weight_g:
                            ctx.portion_mass_g = float(nut.serving_weight_g)
                        if not ctx.ingredients_assumed and custom.recipe.ingredients:
                            ctx.ingredients_assumed = [ing.name for ing in custom.recipe.ingredients]
            except Exception as e:
                logger.debug("Baseline nutrition lookup skipped: %s", e)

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
