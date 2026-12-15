"""
backend/tests/test_upload_status_codes.py
=========================================
Tests HTTP 413 (Content Too Large), 415 (Unsupported Media Type),
and 422 (Unprocessable Content) error handling across all upload endpoints:
- POST /api/predict
- POST /api/explain
- POST /api/dishes/teach
- POST /api/dishes/{id}/examples
- POST /api/dishes/import
"""

import io
import unittest
from fastapi.testclient import TestClient
from PIL import Image

from backend.main import app
from backend.dish_store import dish_store
from backend.inference import engine
from backend.reliability import EXPECTED_CHECKPOINT_SHA256


class TestUploadStatusCodes(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.client = TestClient(app)
        engine.load()
        dish_store.clear()

        # Generate a small valid JPEG for setup
        buf = io.BytesIO()
        img = Image.new("RGB", (32, 32), color=(200, 100, 50))
        img.save(buf, format="JPEG")
        cls.valid_jpg_bytes = buf.getvalue()

        # Create a dish for example upload tests
        res = cls.client.post(
            "/api/dishes/teach",
            data={"name": "Status Test Dish"},
            files=[("files", ("test.jpg", cls.valid_jpg_bytes, "image/jpeg"))],
        )
        cls.test_dish_id = res.json()["dish"]["id"]

    @classmethod
    def tearDownClass(cls):
        dish_store.clear()

    # 1. POST /api/predict
    def test_predict_413_too_large(self):
        huge_bytes = b"0" * (10 * 1024 * 1024 + 1024)  # > 10MB
        res = self.client.post(
            "/api/predict",
            files={"file": ("huge.jpg", huge_bytes, "image/jpeg")},
        )
        self.assertEqual(res.status_code, 413)

    def test_predict_415_unsupported_media_type(self):
        text_bytes = b"Hello this is not an image."
        res = self.client.post(
            "/api/predict",
            files={"file": ("document.txt", text_bytes, "text/plain")},
        )
        self.assertEqual(res.status_code, 415)

    def test_predict_422_corrupt_bytes(self):
        corrupt_bytes = b"\xff\xd8\xff\xe0\x00\x10JFIF" + b"broken_garbage_data_here"
        res = self.client.post(
            "/api/predict",
            files={"file": ("corrupt.jpg", corrupt_bytes, "image/jpeg")},
        )
        self.assertEqual(res.status_code, 422)

    # 2. POST /api/explain
    def test_explain_413_too_large(self):
        huge_bytes = b"0" * (10 * 1024 * 1024 + 1024)
        res = self.client.post(
            "/api/explain",
            files={"file": ("huge.jpg", huge_bytes, "image/jpeg")},
            data={"layer": "features[7]"},
        )
        self.assertEqual(res.status_code, 413)

    def test_explain_415_unsupported_media_type(self):
        text_bytes = b"Not an image file."
        res = self.client.post(
            "/api/explain",
            files={"file": ("readme.txt", text_bytes, "text/plain")},
            data={"layer": "features[7]"},
        )
        self.assertEqual(res.status_code, 415)

    def test_explain_422_corrupt_bytes(self):
        corrupt_bytes = b"not_a_valid_image_at_all"
        res = self.client.post(
            "/api/explain",
            files={"file": ("corrupt.jpg", corrupt_bytes, "image/jpeg")},
            data={"layer": "features[7]"},
        )
        self.assertEqual(res.status_code, 422)

    # 3. POST /api/dishes/teach
    def test_teach_413_too_large(self):
        huge_bytes = b"0" * (10 * 1024 * 1024 + 1024)
        res = self.client.post(
            "/api/dishes/teach",
            data={"name": "Big Dish"},
            files=[("files", ("huge.jpg", huge_bytes, "image/jpeg"))],
        )
        self.assertEqual(res.status_code, 413)

    def test_teach_415_unsupported_media_type(self):
        res = self.client.post(
            "/api/dishes/teach",
            data={"name": "Text Dish"},
            files=[("files", ("recipe.pdf", b"%PDF-1.4...", "application/pdf"))],
        )
        self.assertEqual(res.status_code, 415)

    def test_teach_422_corrupt_bytes(self):
        corrupt_bytes = b"corrupted_image_stream"
        res = self.client.post(
            "/api/dishes/teach",
            data={"name": "Corrupt Dish"},
            files=[("files", ("bad.jpg", corrupt_bytes, "image/jpeg"))],
        )
        self.assertEqual(res.status_code, 422)

    # 4. POST /api/dishes/{dish_id}/examples
    def test_add_examples_413_too_large(self):
        huge_bytes = b"0" * (10 * 1024 * 1024 + 1024)
        res = self.client.post(
            f"/api/dishes/{self.test_dish_id}/examples",
            files=[("files", ("huge.jpg", huge_bytes, "image/jpeg"))],
        )
        self.assertEqual(res.status_code, 413)

    def test_add_examples_415_unsupported_media_type(self):
        res = self.client.post(
            f"/api/dishes/{self.test_dish_id}/examples",
            files=[("files", ("audio.mp3", b"ID3...", "audio/mpeg"))],
        )
        self.assertEqual(res.status_code, 415)

    def test_add_examples_422_corrupt_bytes(self):
        res = self.client.post(
            f"/api/dishes/{self.test_dish_id}/examples",
            files=[("files", ("corrupt.png", b"corrupted_png_bytes", "image/png"))],
        )
        self.assertEqual(res.status_code, 422)

    # 5. POST /api/dishes/import
    def test_import_422_mismatched_checkpoint_hash(self):
        payload = {
            "checkpoint_sha256": "wrong_hash_0000000000000000000000000000000000000000000000000000000000000000",
            "dishes": [],
        }
        res = self.client.post("/api/dishes/import", json=payload)
        self.assertEqual(res.status_code, 422)

    def test_import_422_invalid_schema(self):
        payload = {
            "checkpoint_sha256": EXPECTED_CHECKPOINT_SHA256,
            "dishes": "not_a_list",
        }
        res = self.client.post("/api/dishes/import", json=payload)
        self.assertEqual(res.status_code, 422)


if __name__ == "__main__":
    unittest.main()
