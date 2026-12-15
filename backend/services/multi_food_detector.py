"""
backend/services/multi_food_detector.py
=======================================
Phase 6A Multi-Food Object Detection Service for FoodVision AI.
Integrates lightweight YOLOv8n object detector with fine-grained ConvNeXt-Tiny
crop classification and graceful full-image fallback.
"""

import hashlib
import io
import logging
import os
import time
from typing import List, Optional, Tuple, Dict, Any
import numpy as np
from PIL import Image

from backend.schemas.recognition_v3 import (
    BoundingBoxNormalized,
    BoundingBoxPixels,
    FoodDetectionItem,
    MultiFoodDetectionResponse,
    RecognitionModelInfo,
    RecognitionModelsResponse,
    V3ClassifyResponse,
)
from backend.inference import engine as classifier_engine

logger = logging.getLogger("foodvision.detector")

# Phase 6A Constants
DETECTOR_MODEL_PATH = os.path.join("backend", "models", "phase6", "yolov8n.pt")
EXPECTED_DETECTOR_SHA256 = "F59B3D833E2FF32E194B5BB8E08D211DC7C5BDF144B90D2C8412C47CCFC83B36"
DETECTOR_VERSION = "3.0.0"

# COCO food & container class names recognized by YOLOv8
FOOD_CLASSES = {
    "banana", "apple", "sandwich", "orange", "broccoli",
    "carrot", "hot dog", "pizza", "donut", "cake"
}
CONTAINER_CLASSES = {"bowl", "cup", "bottle"}
TARGET_CLASSES = FOOD_CLASSES | CONTAINER_CLASSES


class MultiFoodDetectorService:
    """Manages lightweight multi-food object detection and hybrid classification."""

    def __init__(self, model_path: str = DETECTOR_MODEL_PATH):
        self.model_path = model_path
        self._model = None
        self._sha256 = None
        self._initialized = False

    def _verify_and_load(self):
        """Verifies checkpoint SHA-256 and lazily loads the YOLO model."""
        if self._initialized:
            return

        if not os.path.exists(self.model_path):
            logger.warning(f"Detector checkpoint not found at {self.model_path}. Fallback mode active.")
            return

        # Compute SHA-256
        h = hashlib.sha256()
        with open(self.model_path, "rb") as f:
            while chunk := f.read(65536):
                h.update(chunk)
        self._sha256 = h.hexdigest().upper()

        if self._sha256 != EXPECTED_DETECTOR_SHA256:
            logger.warning(
                f"Detector SHA-256 mismatch! Expected {EXPECTED_DETECTOR_SHA256}, got {self._sha256}"
            )

        try:
            os.environ["YOLO_AUTOINSTALL"] = "0"
            os.environ["YOLO_VERBOSE"] = "False"
            from ultralytics import YOLO
            self._model = YOLO(self.model_path)
            self._initialized = True
            logger.info(f"YOLOv8n food detector initialized from {self.model_path} (SHA-256: {self._sha256[:12]}...)")
        except Exception as e:
            logger.exception(f"Failed to initialize YOLOv8n detector: {e}")
            self._model = None

    @property
    def is_available(self) -> bool:
        self._verify_and_load()
        return self._model is not None

    def detect_multi_food(
        self,
        image_bytes: bytes,
        confidence_threshold: float = 0.25,
        iou_threshold: float = 0.45,
        classify_crops: bool = True,
    ) -> MultiFoodDetectionResponse:
        """
        Executes multi-food detection across the input image.
        Returns bounding boxes, labels, confidences, and optional fine-grained crop predictions.
        Falls back to ConvNeXt-Tiny whole-image classification if no food items are detected.
        """
        t0 = time.perf_counter()
        self._verify_and_load()

        # Decode image to inspect dimensions
        pil_img = Image.open(io.BytesIO(image_bytes))
        orig_w, orig_h = pil_img.size

        # Fallback if model unavailable
        if not self.is_available:
            return self._execute_fallback(
                image_bytes, orig_w, orig_h, t0, "Object detector checkpoint unavailable"
            )

        try:
            # Run YOLO detection
            results = self._model(
                pil_img,
                conf=confidence_threshold,
                iou=iou_threshold,
                verbose=False,
            )

            boxes = results[0].boxes
            detections: List[FoodDetectionItem] = []
            detected_labels = set()

            # Ensure classifier engine is warm if crop classification requested
            if classify_crops and not classifier_engine.is_loaded:
                classifier_engine.load()

            det_idx = 1
            for b in boxes:
                cls_id = int(b.cls[0])
                cls_name = self._model.names.get(cls_id, f"class_{cls_id}")
                conf = float(b.conf[0])

                # Check if detected object is food or a container holding food
                if cls_name not in TARGET_CLASSES:
                    continue

                xyxy = b.xyxy[0].tolist()
                x1_px = max(0, int(round(xyxy[0])))
                y1_px = max(0, int(round(xyxy[1])))
                x2_px = min(orig_w, int(round(xyxy[2])))
                y2_px = min(orig_h, int(round(xyxy[3])))
                box_w = max(1, x2_px - x1_px)
                box_h = max(1, y2_px - y1_px)

                # Normalized coordinates [0.0, 1.0]
                norm_box = BoundingBoxNormalized(
                    x1=round(x1_px / orig_w, 4),
                    y1=round(y1_px / orig_h, 4),
                    x2=round(x2_px / orig_w, 4),
                    y2=round(y2_px / orig_h, 4),
                )
                pixel_box = BoundingBoxPixels(
                    x1=x1_px,
                    y1=y1_px,
                    x2=x2_px,
                    y2=y2_px,
                    width=box_w,
                    height=box_h,
                )

                area_pct = round((box_w * box_h) / (orig_w * orig_h) * 100.0, 2)

                # Fine-grained crop classification using ConvNeXt-Tiny
                fine_class = None
                fine_conf = None
                display_label = cls_name

                if classify_crops and box_w >= 24 and box_h >= 24:
                    try:
                        crop = pil_img.crop((x1_px, y1_px, x2_px, y2_px))
                        crop_buf = io.BytesIO()
                        crop.save(crop_buf, format="JPEG", quality=85)
                        crop_bytes = crop_buf.getvalue()
                        crop_res = classifier_engine.predict_image(crop_bytes)

                        crop_conf = float(crop_res.confidence)
                        # If crop prediction is high confidence, refine display label
                        if crop_conf >= 0.40:
                            fine_class = crop_res.predicted_class
                            fine_conf = round(crop_conf, 4)
                            # If detector identified a generic container like 'bowl', use fine-grained food name
                            if cls_name in CONTAINER_CLASSES or fine_conf > conf:
                                display_label = fine_class
                    except Exception as ce:
                        logger.debug(f"Crop classification skipped for det {det_idx}: {ce}")

                display_label = display_label.title()
                detected_labels.add(display_label)
                detections.append(
                    FoodDetectionItem(
                        detection_id=f"det_{det_idx}",
                        label=display_label,
                        confidence=round(conf, 4),
                        box_normalized=norm_box,
                        box_pixels=pixel_box,
                        fine_grained_class=fine_class,
                        fine_grained_confidence=fine_conf,
                        area_percentage=area_pct,
                    )
                )
                det_idx += 1

            # If no food objects detected, fall back gracefully to whole-image classifier
            if len(detections) == 0:
                return self._execute_fallback(
                    image_bytes, orig_w, orig_h, t0, "No food bounding boxes detected above threshold"
                )

            total_ms = round((time.perf_counter() - t0) * 1000.0, 2)
            return MultiFoodDetectionResponse(
                model_name="YOLOv8n-FoodVision-Hybrid",
                model_version=DETECTOR_VERSION,
                checkpoint_sha256=self._sha256 or EXPECTED_DETECTOR_SHA256,
                image_dimensions={"width": orig_w, "height": orig_h},
                detections_count=len(detections),
                detections=detections,
                food_inventory=sorted(list(detected_labels)),
                processing_time_ms=total_ms,
                is_fallback=False,
                fallback_reason=None,
            )

        except Exception as e:
            logger.exception(f"Error during multi-food detection: {e}")
            return self._execute_fallback(image_bytes, orig_w, orig_h, t0, f"Detection exception: {str(e)}")

    def _execute_fallback(
        self, image_bytes: bytes, width: int, height: int, t0: float, reason: str
    ) -> MultiFoodDetectionResponse:
        """Executes full-image ConvNeXt-Tiny classification as fallback."""
        if not classifier_engine.is_loaded:
            classifier_engine.load()

        res = classifier_engine.predict_image(image_bytes)
        label = res.predicted_class
        conf = round(float(res.confidence), 4)

        fallback_item = FoodDetectionItem(
            detection_id="det_fallback_1",
            label=label,
            confidence=conf,
            box_normalized=BoundingBoxNormalized(x1=0.0, y1=0.0, x2=1.0, y2=1.0),
            box_pixels=BoundingBoxPixels(x1=0, y1=0, x2=width, y2=height, width=width, height=height),
            fine_grained_class=label,
            fine_grained_confidence=conf,
            area_percentage=100.0,
        )

        total_ms = round((time.perf_counter() - t0) * 1000.0, 2)
        return MultiFoodDetectionResponse(
            model_name="ConvNeXt-Tiny-Fallback",
            model_version="2.0.0",
            checkpoint_sha256="08D362A43830090F8729ECB341BF6A6414BCDD01CA8EE69FB69D0B730F7F4753",
            image_dimensions={"width": width, "height": height},
            detections_count=1,
            detections=[fallback_item],
            food_inventory=[label],
            processing_time_ms=total_ms,
            is_fallback=True,
            fallback_reason=reason,
        )

    def classify_v3(self, image_bytes: bytes) -> V3ClassifyResponse:
        """Direct whole-image classification endpoint under v3 contract."""
        t0 = time.perf_counter()
        if not classifier_engine.is_loaded:
            classifier_engine.load()

        res = classifier_engine.predict_image(image_bytes)
        dt = round((time.perf_counter() - t0) * 1000.0, 2)

        top_preds = []
        if res.top_predictions:
            for p in res.top_predictions:
                if hasattr(p, "model_dump"):
                    top_preds.append(p.model_dump())
                elif hasattr(p, "dict"):
                    top_preds.append(p.dict())
                else:
                    top_preds.append({
                        "rank": getattr(p, "rank", 0),
                        "class_name": getattr(p, "class_name", ""),
                        "confidence": getattr(p, "confidence", 0.0),
                        "percentage": getattr(p, "percentage", ""),
                    })

        return V3ClassifyResponse(
            model_name="ConvNeXt-Tiny",
            predicted_class=res.predicted_class,
            confidence_percentage=round(float(res.confidence * 100.0), 2),
            top_predictions=top_preds,
            processing_time_ms=dt,
        )

    def get_models_metadata(self) -> RecognitionModelsResponse:
        """Returns inventory of detection and classification models."""
        self._verify_and_load()
        detector_info = RecognitionModelInfo(
            model_id="foodvision_detector_v3",
            name="YOLOv8n Food Detector",
            role="multi_food_object_detection",
            version=DETECTOR_VERSION,
            checkpoint_sha256=self._sha256 or EXPECTED_DETECTOR_SHA256,
            device="cpu",
            classes_count=len(TARGET_CLASSES),
            status="available" if self.is_available else "unavailable",
        )
        classifier_info = RecognitionModelInfo(
            model_id="foodvision_classifier_v2",
            name="ConvNeXt-Tiny Food-101 Classifier",
            role="fine_grained_classification_and_fallback",
            version="2.0.0",
            checkpoint_sha256="08D362A43830090F8729ECB341BF6A6414BCDD01CA8EE69FB69D0B730F7F4753",
            device="cpu",
            classes_count=101,
            status="available",
        )
        return RecognitionModelsResponse(detector=detector_info, classifier=classifier_info)


# Global singleton instance
multi_food_detector_service = MultiFoodDetectorService()
