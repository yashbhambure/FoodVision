"""
backend/services/portion_estimator.py
=====================================
Phase 6C Portion Estimation & Volume Intelligence Service for FoodVision AI.
Provides approximate portion estimation, 3D geometric modeling, reference-object
scale calibration, culinary density mapping, uncertainty bounds, and user-confirmed
nutrition recalculation.
"""

import logging
import math
import time
from typing import List, Optional, Tuple, Dict, Any

from backend.schemas.portion_v3 import (
    VisibleAreaMetrics,
    EstimatedVolumeMetrics,
    UncertaintyRange,
    PortionNutrientItem,
    PortionItem,
    PortionEstimationResponse,
    PortionCorrectionRequest,
    PortionCorrectionResponse,
    FoodDensityProfile,
    ReferenceObjectSpec,
)
from backend.services.food_segmenter import food_segmenter_service
from backend.services.nutrition_service import get_nutrition_service
from backend.schemas.nutrition import calculate_serving_nutrients
from backend.inference import engine as classifier_engine

logger = logging.getLogger("foodvision.portion")

# Standard Dining Reference Objects
REFERENCE_OBJECTS: Dict[str, ReferenceObjectSpec] = {
    "dining_plate_26cm": ReferenceObjectSpec(
        reference_id="dining_plate_26cm",
        name="Standard Dinner Plate (26 cm)",
        known_dimension_cm=26.0,
        dimension_type="diameter",
        description="Standard adult dining plate with ~26.0 cm outer diameter (~530.9 cm² area)",
    ),
    "side_plate_18cm": ReferenceObjectSpec(
        reference_id="side_plate_18cm",
        name="Side / Salad Plate (18 cm)",
        known_dimension_cm=18.0,
        dimension_type="diameter",
        description="Salad, dessert, or bread plate with ~18.0 cm diameter (~254.5 cm² area)",
    ),
    "beverage_can_6.6cm": ReferenceObjectSpec(
        reference_id="beverage_can_6.6cm",
        name="Standard Beverage Can (6.6 cm)",
        known_dimension_cm=6.6,
        dimension_type="diameter",
        description="Standard 330ml / 355ml aluminum beverage can top diameter (~6.6 cm)",
    ),
    "credit_card_8.5cm": ReferenceObjectSpec(
        reference_id="credit_card_8.5cm",
        name="Standard ID / Payment Card (8.56 cm)",
        known_dimension_cm=8.56,
        dimension_type="length",
        description="Standard ISO/IEC 7810 ID-1 card (8.56 cm x 5.398 cm)",
    ),
}

# Scientific Culinary Density & Geometric Profiles
# Derived from USDA FoodData Central and FAO Food Density Reference Tables
FOOD_DENSITY_PROFILES: Dict[str, FoodDensityProfile] = {
    "pizza": FoodDensityProfile(
        food_category="pizza",
        density_g_cm3=0.68,
        typical_thickness_cm=1.2,
        geometric_model="disc_cylinder",
        source="USDA FoodData Central / Culinary Reference",
        description="Crust with cheese, sauce, and baked toppings",
    ),
    "hamburger": FoodDensityProfile(
        food_category="hamburger",
        density_g_cm3=0.55,
        typical_thickness_cm=4.5,
        geometric_model="rectangular_prism",
        source="USDA Standard Reference",
        description="Bun, cooked beef patty, condiments, and vegetables stack",
    ),
    "sandwich": FoodDensityProfile(
        food_category="sandwich",
        density_g_cm3=0.42,
        typical_thickness_cm=3.5,
        geometric_model="rectangular_prism",
        source="USDA Standard Reference",
        description="Sliced bread sandwich with airy crumb and fillings",
    ),
    "apple": FoodDensityProfile(
        food_category="apple",
        density_g_cm3=0.84,
        typical_thickness_cm=6.5,
        geometric_model="ellipsoid",
        source="FAO Food Density Table",
        description="Whole fresh apple (flesh and core)",
    ),
    "banana": FoodDensityProfile(
        food_category="banana",
        density_g_cm3=0.92,
        typical_thickness_cm=3.2,
        geometric_model="ellipsoid",
        source="FAO Food Density Table",
        description="Peeled fresh banana",
    ),
    "orange": FoodDensityProfile(
        food_category="orange",
        density_g_cm3=0.88,
        typical_thickness_cm=7.0,
        geometric_model="ellipsoid",
        source="USDA FoodData Central",
        description="Whole fresh orange",
    ),
    "broccoli": FoodDensityProfile(
        food_category="broccoli",
        density_g_cm3=0.38,
        typical_thickness_cm=4.0,
        geometric_model="truncated_cone",
        source="USDA FoodData Central",
        description="Broccoli florets with airy stalk spaces",
    ),
    "carrot": FoodDensityProfile(
        food_category="carrot",
        density_g_cm3=0.72,
        typical_thickness_cm=2.5,
        geometric_model="ellipsoid",
        source="USDA Standard Reference",
        description="Whole or sliced raw carrots",
    ),
    "hot dog": FoodDensityProfile(
        food_category="hot dog",
        density_g_cm3=0.65,
        typical_thickness_cm=2.8,
        geometric_model="ellipsoid",
        source="USDA Standard Reference",
        description="Sausage in bun with condiments",
    ),
    "donut": FoodDensityProfile(
        food_category="donut",
        density_g_cm3=0.38,
        typical_thickness_cm=3.0,
        geometric_model="disc_cylinder",
        source="USDA FoodData Central",
        description="Fried leavened dough ring with icing",
    ),
    "cake": FoodDensityProfile(
        food_category="cake",
        density_g_cm3=0.45,
        typical_thickness_cm=4.0,
        geometric_model="rectangular_prism",
        source="USDA Standard Reference",
        description="Baked sponge or layered dessert cake",
    ),
    "ramen": FoodDensityProfile(
        food_category="ramen",
        density_g_cm3=0.95,
        typical_thickness_cm=4.5,
        geometric_model="bowl",
        source="Culinary Density Reference",
        description="Broth, wheat noodles, meat, and vegetables in dining bowl",
    ),
    "sushi": FoodDensityProfile(
        food_category="sushi",
        density_g_cm3=0.78,
        typical_thickness_cm=2.5,
        geometric_model="rectangular_prism",
        source="USDA FoodData Central",
        description="Seasoned sushi rice rolls or nigiri",
    ),
    "french_fries": FoodDensityProfile(
        food_category="french_fries",
        density_g_cm3=0.48,
        typical_thickness_cm=3.0,
        geometric_model="rectangular_prism",
        source="USDA FoodData Central",
        description="Fried potato batons stacked with air gaps",
    ),
    "caesar_salad": FoodDensityProfile(
        food_category="caesar_salad",
        density_g_cm3=0.22,
        typical_thickness_cm=4.0,
        geometric_model="bowl",
        source="USDA FoodData Central",
        description="Loose romaine leaves, dressing, croutons, and parmesan",
    ),
    "steak": FoodDensityProfile(
        food_category="steak",
        density_g_cm3=1.05,
        typical_thickness_cm=2.0,
        geometric_model="disc_cylinder",
        source="USDA Standard Reference",
        description="Dense cooked beef muscle steak",
    ),
}

DEFAULT_DENSITY_PROFILE = FoodDensityProfile(
    food_category="default_solid",
    density_g_cm3=0.70,
    typical_thickness_cm=2.0,
    geometric_model="disc_cylinder",
    source="General Food Composition Table",
    description="Standard mixed solid food composite",
)


def _normalize_key(label: str) -> str:
    """Normalizes food labels to snake_case dictionary key."""
    return label.strip().lower().replace(" ", "_").replace("-", "_")


class PortionEstimatorService:
    """
    Singleton service implementing Phase 6C Portion Estimation & Volume Intelligence.
    Integrates visual segmentation masks, geometric modeling, and nutrition scaling.
    """

    def __init__(self):
        pass

    def estimate_portions_from_image(
        self,
        image_bytes: bytes,
        confidence_threshold: float = 0.25,
        reference_object_id: Optional[str] = None,
        custom_pixels_per_cm: Optional[float] = None,
        allow_geometric_heuristics: bool = True,
    ) -> PortionEstimationResponse:
        """
        Executes end-to-end portion estimation by invoking Phase 6B segmentation
        and computing calibrated volume and weight bounds.
        """
        t0 = time.perf_counter()

        # Step 1: Run Phase 6B segmentation
        seg_res = food_segmenter_service.segment_food(
            image_bytes,
            confidence_threshold=confidence_threshold,
            classify_crops=True,
            generate_png_overlay=False,
        )

        w = seg_res.image_dimensions["width"]
        h = seg_res.image_dimensions["height"]
        total_image_pixels = w * h

        # Step 2: Establish metric scale (pixels per cm)
        pixels_per_cm, ref_name = self._determine_metric_scale(
            w, h, reference_object_id, custom_pixels_per_cm, seg_res.regions
        )

        portions: List[PortionItem] = []

        # Step 3: Compute portion metrics for each segmented food region
        for reg in seg_res.regions:
            item = self._calculate_portion_for_region(
                reg, total_image_pixels, w, h, pixels_per_cm, ref_name, allow_geometric_heuristics
            )
            portions.append(item)

        total_ms = round((time.perf_counter() - t0) * 1000.0, 2)

        return PortionEstimationResponse(
            image_dimensions={"width": w, "height": h},
            reference_object_used=ref_name,
            pixels_per_cm=round(pixels_per_cm, 2) if pixels_per_cm else None,
            portions_count=len(portions),
            portions=portions,
            processing_time_ms=total_ms,
        )

    def _determine_metric_scale(
        self,
        img_w: int,
        img_h: int,
        reference_object_id: Optional[str],
        custom_pixels_per_cm: Optional[float],
        regions: List[Any],
    ) -> Tuple[Optional[float], Optional[str]]:
        """Determines pixel-to-metric ratio based on reference objects or dining ware."""
        # 1. Custom scale specified by caller
        if custom_pixels_per_cm and custom_pixels_per_cm > 0.0:
            return float(custom_pixels_per_cm), "custom_calibrated_scale"

        # 2. Known reference object requested
        if reference_object_id and reference_object_id in REFERENCE_OBJECTS:
            ref_spec = REFERENCE_OBJECTS[reference_object_id]
            # Standard dinner plate / can ratio based on typical tabletop framing
            # For a 26cm plate filling ~65% of the frame width:
            assumed_plate_pixel_dia = 0.65 * min(img_w, img_h)
            px_per_cm = assumed_plate_pixel_dia / ref_spec.known_dimension_cm
            return px_per_cm, ref_spec.name

        # 3. Automatic Dining Ware Detection (e.g. bowl / plate detected)
        for reg in regions:
            raw_label = reg.label.lower()
            if "bowl" in raw_label or "cup" in raw_label:
                # Typical dining bowl has 16.0 cm rim diameter
                bowl_w_px = reg.box_pixels.width
                px_per_cm = bowl_w_px / 16.0
                return px_per_cm, "Detected Dining Bowl (~16 cm reference)"

        # 4. Standard Tabletop Perspective Heuristic (if enabled)
        # In typical smartphone dining photography (~35 cm distance), 640px image ~ 24.0 pixels/cm
        baseline_scale = (min(img_w, img_h) / 480.0) * 18.5
        return baseline_scale, "Standard Tabletop Perspective Model (~35 cm distance)"

    def _calculate_portion_for_region(
        self,
        reg: Any,
        total_image_pixels: int,
        img_w: int,
        img_h: int,
        pixels_per_cm: Optional[float],
        ref_name: Optional[str],
        allow_geometric_heuristics: bool,
    ) -> PortionItem:
        """Computes area, 3D volume, culinary weight, and nutrition preview for a region."""
        label = reg.label
        clean_key = _normalize_key(label)

        # 1. Visible Surface Area Metrics
        area_pct = reg.area_percentage
        pixel_count = int((area_pct / 100.0) * total_image_pixels)
        metric_area_cm2 = None
        if pixels_per_cm and pixels_per_cm > 0.0:
            metric_area_cm2 = round(pixel_count / (pixels_per_cm ** 2), 2)

        visible_area = VisibleAreaMetrics(
            pixel_count=pixel_count,
            percentage_of_image=round(area_pct, 2),
            metric_area_cm2=metric_area_cm2,
        )

        # 2. Density & Geometric Profile
        profile = FOOD_DENSITY_PROFILES.get(clean_key, DEFAULT_DENSITY_PROFILE)

        # Check if crop refinement provides a more specific Food-101 profile
        if hasattr(reg, "fine_grained_class") and reg.fine_grained_class:
            fg_key = _normalize_key(reg.fine_grained_class)
            if fg_key in FOOD_DENSITY_PROFILES:
                profile = FOOD_DENSITY_PROFILES[fg_key]

        # 3. Geometric 3D Volume Estimation
        volume_cm3 = None
        assumed_h = profile.typical_thickness_cm
        is_modeled = False
        method = "area_based"
        assumptions: List[str] = []

        if metric_area_cm2 is not None and allow_geometric_heuristics:
            box_w_cm = reg.box_pixels.width / pixels_per_cm
            box_h_cm = reg.box_pixels.height / pixels_per_cm

            model = profile.geometric_model
            if model == "disc_cylinder":
                # Flat disc / cylinder: Volume = Area * thickness
                volume_cm3 = metric_area_cm2 * assumed_h
                assumptions.append(f"Modeled as flat disc/cylinder with {assumed_h:.1f} cm uniform thickness")
            elif model == "ellipsoid":
                # Ellipsoidal fruit/food: Volume = (2/3) * Area * min_diameter
                effective_depth = min(box_w_cm, box_h_cm, assumed_h)
                volume_cm3 = (2.0 / 3.0) * metric_area_cm2 * effective_depth
                assumptions.append(f"Modeled as 3D prolate ellipsoid with {effective_depth:.1f} cm minor axis")
            elif model == "rectangular_prism":
                # Stack / sandwich: Volume = Area * stack_height
                volume_cm3 = metric_area_cm2 * assumed_h
                assumptions.append(f"Modeled as rectangular prism stack with {assumed_h:.1f} cm height")
            elif model == "bowl":
                # Bowl volume: Volume = Area * depth * fill_factor (0.65)
                volume_cm3 = metric_area_cm2 * assumed_h * 0.65
                assumptions.append(f"Modeled as dining bowl cavity with {assumed_h:.1f} cm depth and 65% fill factor")
            else:
                volume_cm3 = metric_area_cm2 * assumed_h
                assumptions.append(f"Modeled as generic slab with {assumed_h:.1f} cm thickness")

            volume_cm3 = round(volume_cm3, 2)
            is_modeled = True
            method = "geometric_volume" if not ref_name or "Tabletop" in ref_name else "reference_calibrated"
        else:
            assumptions.append("Visible surface area only; metric volume uncalibrated without scale reference")

        estimated_vol = EstimatedVolumeMetrics(
            volume_cm3=volume_cm3,
            geometric_model=profile.geometric_model if is_modeled else None,
            assumed_thickness_cm=assumed_h if is_modeled else None,
            is_depth_modeled=is_modeled,
        )

        # 4. Weight Estimation
        estimated_weight_g = None
        uncertainty = None
        if volume_cm3 is not None:
            raw_weight = volume_cm3 * profile.density_g_cm3
            # Clamp to realistic culinary bounds (5g to 1500g)
            clamped_weight = max(5.0, min(1500.0, raw_weight))
            estimated_weight_g = round(clamped_weight, 1)

            # Uncertainty margins: ±18% with known reference, ±30% with heuristic scale
            margin_pct = 18.0 if ref_name and "Plate" in ref_name else 30.0
            min_w = round(max(1.0, estimated_weight_g * (1.0 - margin_pct / 100.0)), 1)
            max_w = round(estimated_weight_g * (1.0 + margin_pct / 100.0), 1)

            uncertainty = UncertaintyRange(
                min_value=min_w,
                max_value=max_w,
                margin_percentage=margin_pct,
            )
            assumptions.append(f"Culinary density: {profile.density_g_cm3:.2f} g/cm³ ({profile.source})")

        # 5. Nutrition Preview using Phase 5 Calculator
        nutrition_preview = None
        if estimated_weight_g is not None:
            nutrition_preview = self._compute_nutrition_preview(clean_key, label, estimated_weight_g)

        return PortionItem(
            item_id=f"portion_{reg.region_id}",
            label=label,
            food_key=clean_key,
            detection_id=reg.detection_id,
            region_id=reg.region_id,
            estimation_method=method,
            visible_area=visible_area,
            estimated_volume=estimated_vol,
            estimated_weight_g=estimated_weight_g,
            confirmed_weight_g=None,
            is_user_confirmed=False,
            confirmation_source="visual_estimation",
            density_g_per_cm3=profile.density_g_cm3 if is_modeled else None,
            density_source=profile.source if is_modeled else None,
            uncertainty=uncertainty,
            calibration_assumptions=assumptions,
            nutrition_preview=nutrition_preview,
        )

    def _compute_nutrition_preview(
        self, clean_key: str, label: str, weight_g: float
    ) -> Optional[PortionNutrientItem]:
        """Calculates scaled nutrients strictly using the Phase 5 formula."""
        nutrition_svc = get_nutrition_service()
        record = nutrition_svc.get_reference(clean_key)

        if record:
            # Deterministic USDA nutrient calculation from Phase 5
            nutrients, _, _ = calculate_serving_nutrients(record.nutrients_per_100g, weight_g)
            return PortionNutrientItem(
                calories_kcal=nutrients.calories_kcal,
                protein_g=nutrients.protein_g,
                carbohydrates_g=nutrients.carbohydrates_g,
                fat_g=nutrients.fat_g,
                fiber_g=nutrients.fiber_g,
                sodium_mg=nutrients.sodium_mg,
            )

        # Fallback to Food-101 calories database from Phase 1
        cal_tuple = classifier_engine.calories_table.get(label) or classifier_engine.calories_table.get(clean_key)
        if cal_tuple:
            serving_str, ref_kcal = cal_tuple
            # Extract standard serving weight if available (e.g. '100g', '1 slice (107g)')
            import re
            m = re.search(r"(\d+)\s*g", serving_str)
            ref_g = float(m.group(1)) if m else 100.0
            scaled_kcal = round((weight_g / ref_g) * ref_kcal, 1)
            return PortionNutrientItem(calories_kcal=scaled_kcal)

        return None

    def correct_portion(self, req: PortionCorrectionRequest) -> PortionCorrectionResponse:
        """
        Processes a user-confirmed portion adjustment and deterministically recalculates
        nutritional metrics using the Phase 5 formula.
        """
        weight_g = float(req.corrected_weight_g)
        clean_key = _normalize_key(req.food_key or req.label)

        recalculated = self._compute_nutrition_preview(clean_key, req.label, weight_g)

        return PortionCorrectionResponse(
            success=True,
            item_id=req.item_id,
            label=req.label,
            food_key=clean_key,
            confirmed_weight_g=weight_g,
            is_user_confirmed=True,
            confirmation_source="user_manual_entry",
            scaling_formula_applied="N_consumed = N_reference * (W_consumed / W_reference)",
            recalculated_nutrition=recalculated,
            timestamp=int(time.time()),
            notes=req.notes,
        )

    def get_density_profiles(self) -> List[FoodDensityProfile]:
        """Returns catalog of food-specific density and geometric profiles."""
        return list(FOOD_DENSITY_PROFILES.values())

    def get_reference_objects(self) -> List[ReferenceObjectSpec]:
        """Returns catalog of supported reference calibration objects."""
        return list(REFERENCE_OBJECTS.values())


# Global singleton instance
portion_estimator_service = PortionEstimatorService()
