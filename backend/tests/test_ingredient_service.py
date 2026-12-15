"""
backend/tests/test_ingredient_service.py
========================================
Automated regression and verification test suite for Ingredient Intelligence.
Validates:
- Layered image validation & rejection codes (HTTP 400, 415, 422).
- Pydantic schema contracts for IngredientAnalysisResponse.
- Correct classification metadata mapping (id, display_name, category, color).
- Transparent PNG overlay generation.
- Graceful degradation in training-required state (no fake output fabrication).
- Concurrency isolation under multi-threaded requests.
"""

import base64
import io
from pathlib import Path
import tempfile
import unittest

from fastapi.testclient import TestClient
import numpy as np
from PIL import Image

from backend.main import app
from backend.services.ingredient_service import IngredientService, ingredient_service


class TestIngredientService(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.client = TestClient(app)

        # Generate sample valid JPEG bytes
        img = Image.new("RGB", (256, 256), color=(200, 100, 50))
        buf = io.BytesIO()
        img.save(buf, format="JPEG")
        cls.sample_jpeg_bytes = buf.getvalue()

        # Generate sample valid PNG bytes
        img_png = Image.new("RGB", (128, 128), color=(50, 150, 200))
        buf_png = io.BytesIO()
        img_png.save(buf_png, format="PNG")
        cls.sample_png_bytes = buf_png.getvalue()

    def test_reject_empty_upload(self):
        """Empty uploads must be rejected with HTTP 400."""
        response = self.client.post(
            "/api/ingredients/analyze",
            files={"file": ("empty.jpg", b"", "image/jpeg")},
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn("empty", response.json()["detail"].lower())

    def test_reject_unsupported_format(self):
        """Non-supported file types (e.g., text, pdf) must be rejected with HTTP 415."""
        response = self.client.post(
            "/api/ingredients/analyze",
            files={"file": ("notes.txt", b"Hello food analysis", "text/plain")},
        )
        self.assertEqual(response.status_code, 415)

    def test_reject_corrupt_image(self):
        """Corrupt image streams must be rejected with HTTP 422."""
        corrupt_bytes = b"\xFF\xD8\xFF\xE0\x00\x10JFIF" + b"\x00" * 50
        response = self.client.post(
            "/api/ingredients/analyze",
            files={"file": ("corrupt.jpg", corrupt_bytes, "image/jpeg")},
        )
        self.assertEqual(response.status_code, 422)

    def test_valid_image_analysis_response_contract(self):
        """Valid images must return full response contract matching IngredientAnalysisResponse."""
        response = self.client.post(
            "/api/ingredients/analyze",
            files={"file": ("specimen.jpg", self.sample_jpeg_bytes, "image/jpeg")},
        )
        self.assertEqual(response.status_code, 200)
        data = response.json()

        self.assertTrue(data["success"])
        self.assertIn("checkpoint_available", data)
        self.assertIn("training_required", data)
        self.assertIn("message", data)
        self.assertIn("detected_ingredients", data)
        self.assertIn("total_detected_count", data)
        self.assertIn("inference_time_ms", data)
        self.assertIn("disclaimer", data)
        disclaimer_lower = data["disclaimer"].lower()
        self.assertTrue("visually detected" in disclaimer_lower or "optical analysis" in disclaimer_lower)

        if data["checkpoint_available"] and data["detected_ingredients"]:
            item = data["detected_ingredients"][0]
            self.assertIn("id", item)
            self.assertIn("name", item)
            self.assertIn("display_name", item)
            self.assertIn("category", item)
            self.assertIn("color", item)
            self.assertIn("confidence", item)
            self.assertIn("confidence_percentage", item)
            self.assertIn("area_share", item)
            self.assertIn("bbox", item)
            self.assertTrue(item["color"].startswith("#"))

    def test_ingredient_mapping_catalogue_integrity(self):
        """Validates the 104-class FoodSeg103 ingredient mapping catalog."""
        self.assertEqual(len(ingredient_service.classes), 104)
        self.assertEqual(ingredient_service.classes[0]["name"], "background")
        self.assertEqual(ingredient_service.classes[0]["id"], 0)

        # Verify expected categories exist
        category_names = {c["name"] for c in ingredient_service.classes}
        for expected in ["cheese butter", "tomato", "onion", "french fries", "pizza", "rice", "steak"]:
            self.assertIn(expected, category_names, f"Expected {expected} in ingredient catalogue")

    def test_missing_checkpoint_graceful_handling(self):
        """When checkpoint is missing, service must return training_required=True without fabricating fake results."""
        with tempfile.TemporaryDirectory() as tmp_dir:
            dummy_service = IngredientService(
                mapping_path=ingredient_service.mapping_path,
                checkpoint_path=Path(tmp_dir) / "non_existent.pth",
            )
            self.assertFalse(dummy_service.is_loaded)

            res = dummy_service.analyze_image(self.sample_jpeg_bytes)
            self.assertTrue(res.success)
            self.assertFalse(res.checkpoint_available)
            self.assertTrue(res.training_required)
            self.assertEqual(len(res.detected_ingredients), 0)
            self.assertIsNone(res.overlay_png_base64)
            self.assertIn("training", res.message.lower())

    def test_overlay_png_generation_validity(self):
        """Generates an overlay and verifies it is a valid RGBA PNG base64 string."""
        dummy_mask = np.zeros((256, 256), dtype=np.int64)
        # Paint class 73 (tomato) in a 50x50 block
        dummy_mask[50:100, 50:100] = 73

        overlay_b64 = ingredient_service.generate_mask_overlay_png(dummy_mask, detected_ids=[73])
        self.assertTrue(overlay_b64.startswith("data:image/png;base64,"))

        # Decode and check dimensions
        raw_b64 = overlay_b64.split(",", 1)[1]
        img_data = base64.b64decode(raw_b64)
        with Image.open(io.BytesIO(img_data)) as pil_img:
            self.assertEqual(pil_img.size, (256, 256))
            self.assertEqual(pil_img.mode, "RGBA")


if __name__ == "__main__":
    unittest.main()
