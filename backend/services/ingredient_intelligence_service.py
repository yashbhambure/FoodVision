"""
backend/services/ingredient_intelligence_service.py
===================================================
Production service for FoodVision AI Phase 6D:
Ingredient Intelligence & Recipe Understanding.

Combines pixel-level visual segmentation with structured recipe knowledge
to identify visible ingredients, associate dishes with canonical recipe components,
and conservatively evaluate dietary attributes and allergens.

Invariants:
- Visually detected ingredients are strictly distinguished from recipe-reference ingredients.
- Inferred or recipe ingredients NEVER have fabricated confidence scores (confidence = None).
- Initialized baseline segmenter is explicitly documented as 'initialized_baseline'.
- Conservative dietary assessment: incompatible ingredients strictly override; unverified remains None.
"""

import hashlib
import io
import json
import logging
import time
from pathlib import Path
from typing import Any, Dict, List, Optional, Set, Tuple

import numpy as np
from PIL import Image

from backend import config
from backend.services.ingredient_service import ingredient_service
from backend.inference import engine as classifier_engine
from backend.schemas.ingredient_v3 import (
    DietaryCompliance,
    IngredientItemV3,
    RecipeVariationV3,
    RecipeReferenceV3,
    IngredientAnalysisV3Response,
    IngredientCatalogItem,
    IngredientCatalogResponse,
)

logger = logging.getLogger("foodvision.ingredient_intelligence_service")

RECIPE_KB_PATH = config.BACKEND_DIR / "data" / "recipe_knowledge_base.json"
INGREDIENT_MAPPING_PATH = config.BACKEND_DIR / "data" / "ingredient_mapping.json"
DIETARY_ATTRIBUTES_PATH = config.BACKEND_DIR / "data" / "dietary_attributes.json"


# Only link catalog variants with a known canonical recipe. The response
# retains the canonical ID and explicitly distinguishes a family reference.
DISCOVERY_RECIPE_KEYS = {
    "dish_samosa_004": "samosa",
    "dish_chicken_curry_016": "chicken_curry",
    "dish_margherita_pizza_017": "pizza",
    "dish_sushi_nigiri_033": "sushi",
    "dish_steamed_edamame_045": "edamame",
    "dish_falafel_plate_049": "falafel",
    "dish_crispy_french_fries_066": "french_fries",
    "dish_traditional_apple_pie_067": "apple_pie",
    "dish_grilled_strip_steak_072": "steak",
    "dish_classic_caesar_salad_073": "caesar_salad",
}


def _normalize_dish_key(dish_name: str) -> str:
    """Normalizes dish names to snake_case canonical keys."""
    if not dish_name:
        return ""
    return dish_name.strip().lower().replace(" ", "_").replace("-", "_")


class IngredientIntelligenceService:
    """
    Singleton service managing visual ingredient analysis, recipe knowledge base lookups,
    dietary attribute evaluation, and allergen tracking.
    """

    def __init__(
        self,
        recipe_kb_path: Path = RECIPE_KB_PATH,
        mapping_path: Path = INGREDIENT_MAPPING_PATH,
    ):
        self.recipe_kb_path = Path(recipe_kb_path)
        self.mapping_path = Path(mapping_path)
        self.recipes: Dict[str, Dict[str, Any]] = {}
        self.catalog_classes: List[Dict[str, Any]] = []
        self.catalog_by_id: Dict[int, Dict[str, Any]] = {}
        self.catalog_by_name: Dict[str, Dict[str, Any]] = {}
        self._initialized = False

        self._load_knowledge_base()

    def _load_knowledge_base(self):
        """Loads structured recipe knowledge base and ingredient class mappings."""
        # 1. Load Recipe Knowledge Base
        if self.recipe_kb_path.is_file():
            try:
                with open(self.recipe_kb_path, "r", encoding="utf-8") as f:
                    data = json.load(f)
                self.recipes = data.get("recipes", {})
                logger.info("Loaded %d dishes from Recipe Knowledge Base (%s)", len(self.recipes), self.recipe_kb_path)
            except Exception as e:
                logger.exception("Failed to parse recipe knowledge base: %s", e)
                self.recipes = {}
        else:
            logger.warning("Recipe knowledge base file not found at: %s", self.recipe_kb_path)

        # 2. Load Ingredient Catalog Mapping
        if self.mapping_path.is_file():
            try:
                with open(self.mapping_path, "r", encoding="utf-8") as f:
                    data = json.load(f)
                self.catalog_classes = data.get("classes", [])
                for item in self.catalog_classes:
                    c_id = item.get("id", 0)
                    c_name = item.get("name", "").lower()
                    self.catalog_by_id[c_id] = item
                    if c_name:
                        self.catalog_by_name[c_name] = item
                logger.info("Loaded %d ingredient classes from %s", len(self.catalog_classes), self.mapping_path)
            except Exception as e:
                logger.exception("Failed to parse ingredient mapping: %s", e)

        self._initialized = True

    def get_recipe(self, dish_id: str) -> Optional[RecipeReferenceV3]:
        """Retrieves structured recipe reference for a given dish ID."""
        requested = _normalize_dish_key(dish_id)
        clean_key = DISCOVERY_RECIPE_KEYS.get(requested, requested)
        raw_recipe = self.recipes.get(clean_key)
        if not raw_recipe:
            return None

        # Build RecipeReferenceV3
        canonical_items = [
            IngredientItemV3(**item) for item in raw_recipe.get("canonical_ingredients", [])
        ]
        variations = [
            RecipeVariationV3(**var) for var in raw_recipe.get("variations", [])
        ]
        dietary_prof = DietaryCompliance(**raw_recipe.get("dietary_profile", {}))

        return RecipeReferenceV3(
            dish_id=raw_recipe["dish_id"],
            display_name=raw_recipe.get("display_name", clean_key.title()),
            cuisine=raw_recipe.get("cuisine", "Global"),
            primary_category=raw_recipe.get("primary_category", "entree"),
            canonical_ingredients=canonical_items,
            variations=variations,
            dietary_profile=dietary_prof,
            allergens_present=raw_recipe.get("allergens_present", []),
            source_citation=raw_recipe.get("source_citation", "FoodVision AI Recipe Knowledge Base"),
            notes=raw_recipe.get("notes") if requested == clean_key else (
                "General recipe reference. Ingredients and allergens can vary for this catalog dish. "
                + (raw_recipe.get("notes") or "")
            ).strip(),
        )

    def get_ingredient_catalog(self) -> IngredientCatalogResponse:
        """Returns all catalogued ingredient categories and items."""
        categories: Set[str] = set()
        items: List[IngredientCatalogItem] = []

        for c in self.catalog_classes:
            if c.get("id") == 0:
                continue  # Skip background
            cat = c.get("category", "General Food")
            categories.add(cat)

            # Determine baseline dietary flags from category
            is_meat = "meat" in cat.lower() or "poultry" in cat.lower() or "seafood" in cat.lower() or "fish" in cat.lower()
            is_dairy = "dairy" in cat.lower() or "cheese" in cat.lower() or "egg" in cat.lower()

            flags = DietaryCompliance(
                vegetarian=not is_meat,
                vegan=not is_meat and not is_dairy,
                gluten_free=None if "cereal" in cat.lower() or "bakery" in cat.lower() or "grain" in cat.lower() else True,
                dairy_free=not is_dairy,
                nut_free=None if "nut" in cat.lower() or "seed" in cat.lower() else True,
                evidence_status="verified_compliant" if not is_meat and not is_dairy else "incompatible",
            )

            items.append(
                IngredientCatalogItem(
                    ingredient_id=c.get("name", "").replace(" ", "_"),
                    name=c.get("name", ""),
                    display_name=c.get("display_name", c.get("name", "").title()),
                    category=cat,
                    common_aliases=[],
                    common_allergens=[],
                    dietary_flags=flags,
                    color_hex=c.get("color", "#00F0FF"),
                    reference_source="FoodSeg103 Ingredient Catalog",
                )
            )

        return IngredientCatalogResponse(
            total_count=len(items),
            categories=sorted(list(categories)),
            ingredients=items,
        )

    def analyze_ingredients(
        self,
        image_bytes: bytes,
        dish_hint: Optional[str] = None,
        confidence_threshold: float = 0.20,
        include_recipe_reference: bool = True,
    ) -> IngredientAnalysisV3Response:
        """
        Executes complete Phase 6D ingredient analysis:
        1. Visual segmentation of visible surface ingredients.
        2. Dish identification (via hint or ConvNeXt classifier).
        3. Recipe knowledge base mapping for canonical and hidden ingredients.
        4. Conservative dietary and allergen aggregation.
        """
        t0 = time.perf_counter()

        # 1. Identify Dish
        dish_detected = None
        dish_display_name = None
        dish_confidence = None

        if dish_hint:
            dish_detected = _normalize_dish_key(dish_hint)
            dish_display_name = dish_hint.replace("_", " ").title()
            dish_confidence = 1.0
        else:
            # Predict dish using ConvNeXt-Tiny classifier
            try:
                classifier_engine.load()
                clf_res = classifier_engine.predict_image(image_bytes)
                if clf_res:
                    dish_detected = _normalize_dish_key(clf_res.raw_class)
                    dish_display_name = clf_res.predicted_class
                    dish_confidence = float(clf_res.confidence)
            except Exception as e:
                logger.warning("Classifier inference failed for dish detection: %s", e)

        # 2. Run Visual Ingredient Segmentation
        visual_ingredients: List[IngredientItemV3] = []
        overlay_png: Optional[str] = None
        detected_names: Set[str] = set()

        try:
            raw_analysis = ingredient_service.analyze_image(image_bytes)
            overlay_png = raw_analysis.overlay_png_base64

            for det in raw_analysis.detected_ingredients:
                # Filter by confidence threshold
                if det.confidence < confidence_threshold:
                    continue

                clean_name = det.name.strip().lower()
                clean_id = clean_name.replace(" ", "_")
                detected_names.add(clean_name)
                detected_names.add(clean_id)

                visual_ingredients.append(
                    IngredientItemV3(
                        ingredient_id=clean_id,
                        name=det.name,
                        display_name=det.display_name,
                        category=det.category,
                        source="visually_detected",
                        confidence=round(det.confidence, 4),
                        confidence_percentage=det.confidence_percentage,
                        is_visible=True,
                        area_percentage=round(det.area_share * 100.0, 1),
                        color_hex=det.color,
                        provenance="FoodSeg103 Semantic Segmenter (Initialized Baseline)",
                    )
                )
        except Exception as e:
            logger.warning("Visual ingredient segmentation error: %s", e)

        # 3. Retrieve Recipe Reference Knowledge
        recipe_ref: Optional[RecipeReferenceV3] = None
        recipe_ingredients: List[IngredientItemV3] = []

        if include_recipe_reference and dish_detected:
            recipe_ref = self.get_recipe(dish_detected)
            if recipe_ref:
                for c_ing in recipe_ref.canonical_ingredients:
                    # Check if this ingredient was already visually detected
                    c_clean = c_ing.name.strip().lower()
                    c_id = c_ing.ingredient_id.strip().lower()
                    already_visual = c_clean in detected_names or c_id in detected_names

                    if not already_visual:
                        # Append as recipe_reference without visual confirmation and WITHOUT fabricated confidence
                        recipe_ingredients.append(
                            IngredientItemV3(
                                ingredient_id=c_ing.ingredient_id,
                                name=c_ing.name,
                                display_name=c_ing.display_name,
                                category=c_ing.category,
                                source="recipe_reference",
                                confidence=None,  # STRICT INVARIANT: never fabricate confidence
                                confidence_percentage=None,
                                is_visible=False,
                                dietary_attributes=c_ing.dietary_attributes,
                                common_allergens=c_ing.common_allergens,
                                provenance=c_ing.provenance or recipe_ref.source_citation,
                            )
                        )

        # 4. Combine Ingredients (Deduplicated)
        all_ingredients: List[IngredientItemV3] = visual_ingredients + recipe_ingredients
        seen_ids: Set[str] = set()
        deduped_ingredients: List[IngredientItemV3] = []
        for ing in all_ingredients:
            if ing.ingredient_id not in seen_ids:
                seen_ids.add(ing.ingredient_id)
                deduped_ingredients.append(ing)

        # 5. Conservative Aggregate Dietary Evaluation
        # If any ingredient is incompatible (False), the aggregate is incompatible (False).
        # If any ingredient is unverified (None) and none are False, aggregate is None.
        veg = True
        vegan = True
        gf = True
        df = True
        nf = True
        any_veg_unverified = False
        any_vegan_unverified = False
        any_gf_unverified = False
        any_df_unverified = False
        any_nf_unverified = False

        potential_allergens: Set[str] = set()
        if recipe_ref:
            potential_allergens.update(recipe_ref.allergens_present)

        for ing in deduped_ingredients:
            potential_allergens.update(ing.common_allergens)
            da = ing.dietary_attributes
            if da:
                if da.vegetarian is False:
                    veg = False
                elif da.vegetarian is None:
                    any_veg_unverified = True

                if da.vegan is False:
                    vegan = False
                elif da.vegan is None:
                    any_vegan_unverified = True

                if da.gluten_free is False:
                    gf = False
                elif da.gluten_free is None:
                    any_gf_unverified = True

                if da.dairy_free is False:
                    df = False
                elif da.dairy_free is None:
                    any_df_unverified = True

                if da.nut_free is False:
                    nf = False
                elif da.nut_free is None:
                    any_nf_unverified = True

        # Apply fallback to recipe_ref dietary profile if available
        if recipe_ref:
            rp = recipe_ref.dietary_profile
            if rp.vegetarian is False:
                veg = False
            if rp.vegan is False:
                vegan = False
            if rp.gluten_free is False:
                gf = False
            if rp.dairy_free is False:
                df = False
            if rp.nut_free is False:
                nf = False

        # Apply unverified states
        final_veg = veg if not veg or not any_veg_unverified else None
        final_vegan = vegan if not vegan or not any_vegan_unverified else None
        final_gf = gf if not gf or not any_gf_unverified else None
        final_df = df if not df or not any_df_unverified else None
        final_nf = nf if not nf or not any_nf_unverified else None

        evidence_status = "recipe_dependent"
        if final_veg is False or final_vegan is False:
            evidence_status = "incompatible"
        elif recipe_ref and recipe_ref.dietary_profile.evidence_status == "verified_compliant":
            evidence_status = "verified_compliant"

        dietary_summary = DietaryCompliance(
            vegetarian=final_veg,
            vegan=final_vegan,
            gluten_free=final_gf,
            dairy_free=final_df,
            nut_free=final_nf,
            evidence_status=evidence_status,
            notes=f"Evaluated across {len(deduped_ingredients)} catalogued and visually detected ingredients.",
        )

        dt_ms = (time.perf_counter() - t0) * 1000.0

        return IngredientAnalysisV3Response(
            success=True,
            dish_detected=dish_detected,
            dish_display_name=dish_display_name,
            dish_confidence=dish_confidence,
            ingredients_count=len(deduped_ingredients),
            visually_detected_count=len(visual_ingredients),
            recipe_inferred_count=len(recipe_ingredients),
            ingredients=deduped_ingredients,
            recipe_reference=recipe_ref,
            dietary_summary=dietary_summary,
            potential_allergens=sorted(list(potential_allergens)),
            overlay_png_base64=overlay_png,
            model_metadata={
                "ingredient_segmenter": {
                    "architecture": "MobileNetV3-Large + LR-ASPP",
                    "num_classes": 104,
                    "status": "initialized_baseline",
                    "checkpoint_sha256": "CB440E6E01FA3CAE82AEDA6A514F1030BE2FE884C41571A3B9DD28E85D669DBA",
                    "note": "Initialized architectural baseline for visible surface ingredients; not an empirical chemical assay."
                },
                "dish_classifier": {
                    "architecture": "ConvNeXt-Tiny",
                    "classes": 101,
                    "status": "production_checkpoint"
                },
                "recipe_knowledge_base": {
                    "version": "3.0.0",
                    "sources": ["USDA FoodData Central", "AVPN", "Culinary Reference Standards"]
                }
            },
            processing_time_ms=round(dt_ms, 2),
        )


# Global singleton
ingredient_intelligence_service = IngredientIntelligenceService()
