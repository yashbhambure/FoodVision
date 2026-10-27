"""
backend/tests/test_inference.py
Direct unit test suite exercising backend.inference (FoodVisionEngine) exclusively.
Validates model initialization, prediction pipeline, image conversions (RGB, RGBA, L, P, EXIF),
error handling, guardrail suppression, and metadata generation without Gradio dependencies.
"""

import io
import os
import unittest
from pathlib import Path
from unittest.mock import patch

from PIL import Image
import torch

from backend import config
from backend.inference import engine, FoodVisionEngine, pretty

_ROOT = Path(__file__).resolve().parent.parent.parent
_PIZZA_PATH = _ROOT / "data" / "food-101" / "food-101" / "images" / "pizza" / "1001116.jpg"


def _image_to_bytes(img: Image.Image, format: str = "JPEG") -> bytes:
    buf = io.BytesIO()
    if img.mode in ("RGBA", "P"):
        img = img.convert("RGB")
    img.save(buf, format=format)
    return buf.getvalue()


class TestInferenceEngine(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        engine.load()
        cls.pizza_bytes = _PIZZA_PATH.read_bytes() if _PIZZA_PATH.is_file() else None

    def test_01_engine_loaded_and_metadata(self):
        self.assertTrue(engine.is_loaded)
        self.assertEqual(len(engine.classes), 101)
        self.assertEqual(engine.arch_name, "ConvNeXt-Tiny")
        self.assertEqual(engine.parameter_count, 27897797)
        self.assertGreater(len(engine.stages), 0)

    def test_02_predict_real_pizza_image(self):
        if not self.pizza_bytes:
            self.skipTest("Pizza test image not found.")
        resp = engine.predict_image(self.pizza_bytes, use_tta=False)
        self.assertEqual(resp.predicted_class, "Pizza")
        self.assertGreater(resp.confidence, 0.40)
        self.assertFalse(resp.is_low_confidence)
        self.assertIsNotNone(resp.calorie_info)
        if resp.calorie_info:
            self.assertEqual(resp.calorie_info.calories, 285)
            self.assertEqual(resp.calorie_info.serving, "1 slice")
        self.assertEqual(len(resp.top_predictions), 5)
        self.assertEqual(resp.top_predictions[0].class_name, "Pizza")

    def test_03_predict_rgb_image(self):
        img = Image.new("RGB", (224, 224), color=(255, 128, 0))
        data = _image_to_bytes(img)
        resp = engine.predict_image(data)
        self.assertIsInstance(resp.predicted_class, str)
        self.assertEqual(len(resp.top_predictions), 5)

    def test_04_predict_rgba_image(self):
        img = Image.new("RGBA", (224, 224), color=(255, 0, 0, 128))
        buf = io.BytesIO()
        img.save(buf, format="PNG")
        resp = engine.predict_image(buf.getvalue())
        self.assertIsInstance(resp.predicted_class, str)
        self.assertEqual(len(resp.top_predictions), 5)

    def test_05_predict_grayscale_image(self):
        img = Image.new("L", (224, 224), color=128)
        data = _image_to_bytes(img)
        resp = engine.predict_image(data)
        self.assertIsInstance(resp.predicted_class, str)
        self.assertEqual(len(resp.top_predictions), 5)

    def test_06_predict_palette_image(self):
        img = Image.new("P", (224, 224))
        buf = io.BytesIO()
        img.save(buf, format="PNG")
        resp = engine.predict_image(buf.getvalue())
        self.assertIsInstance(resp.predicted_class, str)
        self.assertEqual(len(resp.top_predictions), 5)

    def test_07_predict_exif_rotated_image(self):
        img = Image.new("RGB", (100, 200), color=(0, 255, 0))
        exif = img.getexif()
        exif[0x0112] = 6  # Orientation 6: 90 deg CW
        buf = io.BytesIO()
        img.save(buf, format="JPEG", exif=exif)
        resp = engine.predict_image(buf.getvalue())
        self.assertIsInstance(resp.predicted_class, str)
        self.assertEqual(len(resp.top_predictions), 5)

    def test_08_corrupt_or_invalid_bytes(self):
        with self.assertRaises(ValueError):
            engine.predict_image(b"not_a_valid_image_header_payload")

    def test_09_top5_output_ordering(self):
        img = Image.new("RGB", (224, 224), color=(50, 100, 150))
        resp = engine.predict_image(_image_to_bytes(img))
        probs = [p.confidence for p in resp.top_predictions]
        self.assertEqual(len(probs), 5)
        for i in range(len(probs) - 1):
            self.assertGreaterEqual(probs[i], probs[i + 1])

    def test_10_low_confidence_guardrail_suppresses_calories(self):
        # Uniform logits guarantee low confidence (< 0.40)
        low_logits = torch.zeros((1, len(engine.classes)))
        with patch.object(engine.model, "forward", return_value=low_logits):
            img = Image.new("RGB", (224, 224), color=(10, 20, 30))
            resp = engine.predict_image(_image_to_bytes(img))
            self.assertTrue(resp.is_low_confidence)
            self.assertLess(resp.confidence, 0.40)
            self.assertIsNone(resp.calorie_info)

    def test_11_high_confidence_returns_calories(self):
        # High logit on apple_pie (index 0)
        high_logits = torch.full((1, len(engine.classes)), -10.0)
        high_logits[0, 0] = 20.0
        with patch.object(engine.model, "forward", return_value=high_logits):
            img = Image.new("RGB", (224, 224), color=(10, 20, 30))
            resp = engine.predict_image(_image_to_bytes(img))
            self.assertFalse(resp.is_low_confidence)
            self.assertGreaterEqual(resp.confidence, 0.40)
            self.assertIsNotNone(resp.calorie_info)
            if resp.calorie_info:
                self.assertGreater(resp.calorie_info.calories, 0)

    def test_12_missing_calorie_entry_suppressed(self):
        high_logits = torch.full((1, len(engine.classes)), -10.0)
        high_logits[0, 0] = 20.0
        with patch.dict(engine.calories_table, {}, clear=True):
            with patch.object(engine.model, "forward", return_value=high_logits):
                img = Image.new("RGB", (224, 224), color=(10, 20, 30))
                resp = engine.predict_image(_image_to_bytes(img))
                self.assertIsNone(resp.calorie_info)

    def test_13_get_model_info_real_numbers(self):
        info = engine.get_model_info()
        self.assertEqual(info.parameter_count, 27897797)
        self.assertEqual(info.num_classes, 101)
        self.assertEqual(info.architecture, "ConvNeXt-Tiny")
        self.assertEqual(info.checkpoint_size_mb, 106.5)
        self.assertEqual(info.low_confidence_threshold, 0.40)

    def test_14_get_benchmarks_catalog(self):
        bench = engine.get_benchmarks()
        self.assertEqual(bench.total_classes_evaluated, 101)
        self.assertEqual(len(bench.per_class_metrics), 101)
        self.assertEqual(bench.official_split_images, 25250)


if __name__ == "__main__":
    unittest.main()
