"""
backend/services/food_segmenter.py
==================================
Phase 6B Food Segmentation & Visual Isolation Service for FoodVision AI.
Integrates lightweight YOLOv8n-seg instance segmenter with fine-grained
ConvNeXt-Tiny crop refinement and graceful fallback.
"""

import base64
import hashlib
import io
import logging
import os
import time
from typing import List, Optional, Tuple, Dict, Any
import numpy as np
from PIL import Image, ImageDraw, ImageOps

from backend.schemas.recognition_v3 import BoundingBoxNormalized, BoundingBoxPixels
from backend.schemas.segmentation_v3 import (
    FoodSegmentationResponse,
    SegmentedRegionItem,
    SegmentationModelInfo,
    SegmentationModelsResponse,
)
from backend.inference import engine as classifier_engine

logger = logging.getLogger("foodvision.segmenter")

# Model Constants
SEGMENTER_MODEL_PATH = os.path.join("backend", "models", "phase6", "yolov8n-seg.pt")
EXPECTED_SEGMENTER_SHA256 = "A7CD8F929E1903D78A12A48EFECAB430209F18DC46CB96C3599A5980C63C423C"
SEGMENTER_VERSION = "3.0.0"

BASELINE_CHECKPOINT_PATH = os.path.join("backend", "checkpoints", "ingredient_segmenter_v1.pth")
EXPECTED_BASELINE_SHA256 = "CB440E6E01FA3CAE82AEDA6A514F1030BE2FE884C41571A3B9DD28E85D669DBA"

# Target Food & Dining Classes
FOOD_CLASSES = {
    "banana", "apple", "sandwich", "orange", "broccoli",
    "carrot", "hot dog", "pizza", "donut", "cake"
}
CONTAINER_CLASSES = {"bowl", "cup"}
TARGET_CLASSES = FOOD_CLASSES | CONTAINER_CLASSES

# Distinct visual isolation palette
ISOLATION_PALETTE = [
    "#10B981",  # Emerald
    "#06B6D4",  # Cyan
    "#F59E0B",  # Amber
    "#EC4899",  # Pink
    "#8B5CF6",  # Purple
    "#3B82F6",  # Blue
    "#14B8A6",  # Teal
    "#F97316",  # Orange
]


def _hex_to_rgba(hex_code: str, alpha: int = 140) -> Tuple[int, int, int, int]:
    h = hex_code.lstrip("#")
    if len(h) >= 6:
        return int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), alpha
    return 16, 185, 129, alpha


def _decimate_polygon(pts: np.ndarray, max_points: int = 96) -> np.ndarray:
    """Downsamples dense polygon vertices to keep SVG payloads ultra-compact and fast."""
    n = len(pts)
    if n <= max_points:
        return pts
    step = int(np.ceil(n / max_points))
    sampled = pts[::step]
    # Ensure polygon remains closed or has at least 3 points
    if len(sampled) < 3:
        return pts[:3]
    return sampled


class FoodSegmenterService:
    """
    Singleton service managing the YOLOv8n-seg instance segmentation pipeline
    and technical integration with Phase 6A detection outputs.
    """

    def __init__(self, model_path: str = SEGMENTER_MODEL_PATH):
        self.model_path = model_path
        self._model = None
        self._sha256 = None
        self._initialized = False

    def _verify_and_load(self):
        """Lazily verifies checksum and loads YOLOv8n-seg model."""
        if self._initialized:
            return

        if not os.path.isfile(self.model_path):
            logger.error(f"Segmentation checkpoint not found at: {self.model_path}")
            return

        h = hashlib.sha256()
        with open(self.model_path, "rb") as f:
            while chunk := f.read(65536):
                h.update(chunk)
        self._sha256 = h.hexdigest().upper()

        if self._sha256 != EXPECTED_SEGMENTER_SHA256:
            logger.warning(
                f"Segmenter SHA-256 mismatch! Expected {EXPECTED_SEGMENTER_SHA256}, got {self._sha256}"
            )

        try:
            os.environ["YOLO_AUTOINSTALL"] = "0"
            os.environ["YOLO_VERBOSE"] = "False"
            from ultralytics import YOLO
            self._model = YOLO(self.model_path)
            self._initialized = True
            logger.info(
                f"YOLOv8n-seg food segmenter initialized from {self.model_path} "
                f"(SHA-256: {self._sha256[:12]}...)"
            )
        except Exception as e:
            logger.exception(f"Failed to initialize YOLOv8n-seg segmenter: {e}")
            self._model = None

    @property
    def is_available(self) -> bool:
        self._verify_and_load()
        return self._model is not None

    def segment_food(
        self,
        image_bytes: bytes,
        confidence_threshold: float = 0.25,
        iou_threshold: float = 0.45,
        classify_crops: bool = True,
        generate_png_overlay: bool = False,
    ) -> FoodSegmentationResponse:
        """
        Executes instance segmentation on food image, producing pixel-accurate
        polygon masks, normalized SVG coordinates, and fine-grained labels.
        """
        t0 = time.perf_counter()
        self._verify_and_load()

        # Decode and inspect image safely
        try:
            stream = io.BytesIO(image_bytes)
            with Image.open(stream) as raw_img:
                raw_img.load()
                img_transposed = ImageOps.exif_transpose(raw_img)
                pil_img = img_transposed.convert("RGB")
                orig_w, orig_h = pil_img.size
        except Exception as e:
            logger.error(f"Failed to decode image for segmentation: {e}")
            raise ValueError(f"Corrupt or unreadable image: {e}") from e

        # If model is unavailable, gracefully fall back
        if not self._model:
            return self._execute_fallback(
                image_bytes, orig_w, orig_h, t0, "Segmentation model checkpoint unavailable"
            )

        try:
            # Run YOLOv8n-seg inference
            results = self._model(
                pil_img,
                conf=confidence_threshold,
                iou=iou_threshold,
                verbose=False,
            )

            if not results or len(results) == 0:
                return self._execute_fallback(
                    image_bytes, orig_w, orig_h, t0, "No segmentation instances detected"
                )

            res = results[0]
            boxes = res.boxes
            masks = res.masks

            if boxes is None or len(boxes) == 0 or masks is None or len(masks) == 0:
                return self._execute_fallback(
                    image_bytes, orig_w, orig_h, t0, "No food masks found above threshold"
                )

            regions: List[SegmentedRegionItem] = []
            detected_labels = set()
            reg_idx = 0

            # Extract image names dictionary
            names_dict = getattr(self._model, "names", {})

            for i in range(len(boxes)):
                cls_id = int(boxes.cls[i].item())
                cls_name = names_dict.get(cls_id, f"class_{cls_id}").lower()

                # Filter target food & dining classes
                if cls_name not in TARGET_CLASSES:
                    continue

                conf = float(boxes.conf[i].item())
                if conf < confidence_threshold:
                    continue

                # Pixel coordinates
                xyxy = boxes.xyxy[i].cpu().numpy().astype(int)
                x1_px, y1_px, x2_px, y2_px = int(xyxy[0]), int(xyxy[1]), int(xyxy[2]), int(xyxy[3])
                x1_px = max(0, min(x1_px, orig_w - 1))
                y1_px = max(0, min(y1_px, orig_h - 1))
                x2_px = max(x1_px + 1, min(x2_px, orig_w))
                y2_px = max(y1_px + 1, min(y2_px, orig_h))
                box_w = x2_px - x1_px
                box_h = y2_px - y1_px

                # Normalized bounding box
                norm_box = BoundingBoxNormalized(
                    x1=round(x1_px / orig_w, 4),
                    y1=round(y1_px / orig_h, 4),
                    x2=round(x2_px / orig_w, 4),
                    y2=round(y2_px / orig_h, 4),
                )
                pixel_box = BoundingBoxPixels(
                    x1=x1_px, y1=y1_px, x2=x2_px, y2=y2_px, width=box_w, height=box_h
                )

                # Extract polygon coordinates
                if i < len(masks.xyn):
                    raw_xyn = masks.xyn[i]
                else:
                    continue

                if len(raw_xyn) < 3:
                    continue

                # Decimate dense vertices if necessary
                decimated_xyn = _decimate_polygon(raw_xyn, max_points=96)
                polygon_norm_list = [[round(float(pt[0]), 4), round(float(pt[1]), 4)] for pt in decimated_xyn]

                # Format pre-calculated SVG points string scaled to 0-1000
                svg_points_str = " ".join(
                    f"{round(float(pt[0]) * 1000.0, 1)},{round(float(pt[1]) * 1000.0, 1)}"
                    for pt in decimated_xyn
                )

                # Calculate mask area percentage
                if hasattr(masks, "data") and i < len(masks.data):
                    mask_tensor = masks.data[i].cpu().numpy()
                    area_pct = round(float(np.sum(mask_tensor > 0.5) / mask_tensor.size) * 100.0, 2)
                else:
                    area_pct = round((box_w * box_h) / (orig_w * orig_h) * 100.0, 2)

                # Fine-grained crop refinement using ConvNeXt-Tiny
                fine_class = None
                fine_conf = None
                display_label = cls_name.title()

                if classify_crops and box_w >= 24 and box_h >= 24:
                    try:
                        crop = pil_img.crop((x1_px, y1_px, x2_px, y2_px))
                        crop_buf = io.BytesIO()
                        crop.save(crop_buf, format="JPEG", quality=85)
                        crop_bytes = crop_buf.getvalue()
                        crop_res = classifier_engine.predict_image(crop_bytes)

                        crop_conf = float(crop_res.confidence)
                        if crop_conf >= 0.40:
                            fine_class = crop_res.predicted_class
                            fine_conf = round(crop_conf, 4)
                            if cls_name in CONTAINER_CLASSES or fine_conf > conf:
                                display_label = fine_class
                    except Exception as ce:
                        logger.debug(f"Crop refinement skipped for seg {reg_idx}: {ce}")

                display_label = display_label.title()
                detected_labels.add(display_label)
                color = ISOLATION_PALETTE[reg_idx % len(ISOLATION_PALETTE)]

                regions.append(
                    SegmentedRegionItem(
                        region_id=f"seg_{reg_idx}",
                        detection_id=f"det_{reg_idx}",
                        label=display_label,
                        confidence=round(conf, 4),
                        box_normalized=norm_box,
                        box_pixels=pixel_box,
                        polygon_normalized=polygon_norm_list,
                        polygon_svg_points=svg_points_str,
                        points_count=len(decimated_xyn),
                        area_percentage=area_pct,
                        fine_grained_class=fine_class,
                        fine_grained_confidence=fine_conf,
                        color_hex=color,
                    )
                )
                reg_idx += 1

            if len(regions) == 0:
                return self._execute_fallback(
                    image_bytes, orig_w, orig_h, t0, "No food segmentation masks detected above threshold"
                )

            # Optional PNG overlay generation
            overlay_b64 = None
            if generate_png_overlay:
                overlay_b64 = self._render_png_overlay(regions, orig_w, orig_h)

            total_ms = round((time.perf_counter() - t0) * 1000.0, 2)
            return FoodSegmentationResponse(
                model_name="YOLOv8n-Seg-FoodVision-Hybrid",
                model_version=SEGMENTER_VERSION,
                checkpoint_sha256=self._sha256 or EXPECTED_SEGMENTER_SHA256,
                image_dimensions={"width": orig_w, "height": orig_h},
                regions_count=len(regions),
                regions=regions,
                food_inventory=sorted(list(detected_labels)),
                overlay_png_base64=overlay_b64,
                processing_time_ms=total_ms,
                is_fallback=False,
                fallback_reason=None,
            )

        except Exception as e:
            logger.exception(f"Error during food segmentation: {e}")
            return self._execute_fallback(
                image_bytes, orig_w, orig_h, t0, f"Segmentation exception: {str(e)}"
            )

    def _render_png_overlay(
        self, regions: List[SegmentedRegionItem], width: int, height: int
    ) -> str:
        """Renders transparent RGBA overlay image with tinted polygons."""
        overlay = Image.new("RGBA", (width, height), (0, 0, 0, 0))
        draw = ImageDraw.Draw(overlay)

        for reg in regions:
            r, g, b, a = _hex_to_rgba(reg.color_hex, alpha=130)
            poly_px = [
                (int(pt[0] * width), int(pt[1] * height))
                for pt in reg.polygon_normalized
            ]
            if len(poly_px) >= 3:
                draw.polygon(poly_px, fill=(r, g, b, a), outline=(r, g, b, 240))

        buf = io.BytesIO()
        overlay.save(buf, format="PNG", optimize=True)
        b64 = base64.b64encode(buf.getvalue()).decode("utf-8")
        return f"data:image/png;base64,{b64}"

    def _execute_fallback(
        self, image_bytes: bytes, width: int, height: int, t0: float, reason: str
    ) -> FoodSegmentationResponse:
        """Executes full-image ConvNeXt-Tiny classification as fallback."""
        if not classifier_engine.is_loaded:
            classifier_engine.load()

        res = classifier_engine.predict_image(image_bytes)
        label = res.predicted_class
        conf = round(float(res.confidence), 4)

        fallback_region = SegmentedRegionItem(
            region_id="seg_fallback_1",
            detection_id="det_fallback_1",
            label=label,
            confidence=conf,
            box_normalized=BoundingBoxNormalized(x1=0.0, y1=0.0, x2=1.0, y2=1.0),
            box_pixels=BoundingBoxPixels(x1=0, y1=0, x2=width, y2=height, width=width, height=height),
            polygon_normalized=[[0.0, 0.0], [1.0, 0.0], [1.0, 1.0], [0.0, 1.0]],
            polygon_svg_points="0,0 1000,0 1000,1000 0,1000",
            points_count=4,
            area_percentage=100.0,
            fine_grained_class=label,
            fine_grained_confidence=conf,
            color_hex="#10B981",
        )

        total_ms = round((time.perf_counter() - t0) * 1000.0, 2)
        return FoodSegmentationResponse(
            model_name="ConvNeXt-Tiny-Fallback",
            model_version="2.0.0",
            checkpoint_sha256="08D362A43830090F8729ECB341BF6A6414BCDD01CA8EE69FB69D0B730F7F4753",
            image_dimensions={"width": width, "height": height},
            regions_count=1,
            regions=[fallback_region],
            food_inventory=[label],
            overlay_png_base64=None,
            processing_time_ms=total_ms,
            is_fallback=True,
            fallback_reason=reason,
        )

    def get_models_metadata(self) -> SegmentationModelsResponse:
        """Returns inventory and quality status of segmentation models."""
        self._verify_and_load()

        # Check baseline status
        baseline_sha = None
        baseline_exists = os.path.isfile(BASELINE_CHECKPOINT_PATH)
        if baseline_exists:
            bh = hashlib.sha256()
            with open(BASELINE_CHECKPOINT_PATH, "rb") as f:
                while chunk := f.read(65536):
                    bh.update(chunk)
            baseline_sha = bh.hexdigest().upper()

        instance_info = SegmentationModelInfo(
            model_id="foodvision_segmenter_v3",
            name="YOLOv8n-Seg Food Instance Segmenter",
            role="multi_food_visual_isolation_and_pixel_masks",
            version=SEGMENTER_VERSION,
            checkpoint_sha256=self._sha256 or EXPECTED_SEGMENTER_SHA256,
            device="cpu",
            classes_count=len(TARGET_CLASSES),
            quality_classification="validated_instance_segmenter",
            status="available" if self.is_available else "unavailable",
        )

        baseline_info = SegmentationModelInfo(
            model_id="foodvision_ingredient_baseline_v1",
            name="MobileNetV3-Large + LR-ASPP Ingredient Baseline",
            role="semantic_ingredient_segmentation",
            version="1.0.0",
            checkpoint_sha256=baseline_sha or EXPECTED_BASELINE_SHA256,
            device="cpu",
            classes_count=104,
            quality_classification="initialized_baseline",
            status="available" if baseline_exists else "unavailable",
        )

        return SegmentationModelsResponse(
            instance_segmenter=instance_info,
            ingredient_baseline=baseline_info,
        )


# Global singleton instance
food_segmenter_service = FoodSegmenterService()

