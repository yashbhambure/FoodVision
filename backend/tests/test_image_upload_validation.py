"""
backend/tests/test_image_upload_validation.py
=============================================
Automated test suite verifying the comprehensive fix for HTTP 415 in My Dishes.

Covers all 16 required test cases:
1. Valid JPEG with image/jpeg -> Accepted (200)
2. Valid PNG with image/png -> Accepted (200)
3. Valid WebP with image/webp -> Accepted (200)
4. Valid JPEG with application/octet-stream -> Accepted (200)
5. Valid PNG with application/octet-stream -> Accepted (200)
6. Valid WebP with application/octet-stream -> Accepted (200)
7. Valid image with empty MIME type -> Accepted (200)
8. JPEG filename containing PNG data -> Accepted as PNG (200)
9. Unsupported GIF -> Rejected (415)
10. Unsupported BMP -> Rejected (415)
11. Arbitrary binary file -> Rejected (415)
12. Corrupt JPEG (valid header + truncated / corrupt stream) -> Rejected (422)
13. Truncated PNG -> Rejected (422)
14. Oversized image (> 10 MB) -> Rejected (413)
15. Multiple valid reference photos -> Accepted (200)
16. Mixed valid and invalid uploads -> Handled consistently without silently accepting invalid files

Also tests:
- Exact reproduction case: Filename without extension 'RedVelvetCake' with application/octet-stream
- Adding examples to existing dish with application/octet-stream
- End-to-end multipart form upload simulation
"""

import io
import unittest
from fastapi.testclient import TestClient
from PIL import Image

from backend.main import app
from backend.dish_store import dish_store
from backend.inference import engine


def make_test_image(format_name: str, size=(64, 64), color=(220, 80, 40)) -> bytes:
    """Creates a valid in-memory image byte stream."""
    buf = io.BytesIO()
    img = Image.new("RGB", size, color=color)
    img.save(buf, format=format_name)
    return buf.getvalue()


class TestImageUploadValidation(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.client = TestClient(app)
        engine.load()
        dish_store.clear()

        cls.valid_jpeg = make_test_image("JPEG")
        cls.valid_png = make_test_image("PNG")
        cls.valid_webp = make_test_image("WEBP")

        # Unsupported formats
        cls.unsupported_gif = make_test_image("GIF")
        cls.unsupported_bmp = make_test_image("BMP")

        # Arbitrary non-image binary
        cls.arbitrary_binary = b"PK\x03\x04arbitrary_zip_or_binary_data_0123456789"

        # Corrupted / truncated streams
        # Starts with valid JPEG marker 0xFFD8FF followed by garbage
        cls.corrupt_jpeg = b"\xff\xd8\xff\xe0\x00\x10JFIF\x00\x01\x01\x00\x00\x01\x00\x01\x00\x00" + b"broken_corrupt_data_payload"

        # Starts with valid PNG header but truncated immediately
        cls.truncated_png = b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR"

        # Oversized byte buffer (> 10MB)
        cls.oversized_bytes = b"0" * (10 * 1024 * 1024 + 2048)

    def tearDown(self):
        dish_store.clear()

    # 1. Valid JPEG with image/jpeg
    def test_01_valid_jpeg_with_image_jpeg(self):
        res = self.client.post(
            "/api/dishes/teach",
            data={"name": "T1_JPEG"},
            files=[("files", ("photo.jpg", self.valid_jpeg, "image/jpeg"))],
        )
        self.assertEqual(res.status_code, 200, res.text)
        self.assertTrue(res.json()["success"])

    # 2. Valid PNG with image/png
    def test_02_valid_png_with_image_png(self):
        res = self.client.post(
            "/api/dishes/teach",
            data={"name": "T2_PNG"},
            files=[("files", ("photo.png", self.valid_png, "image/png"))],
        )
        self.assertEqual(res.status_code, 200, res.text)
        self.assertTrue(res.json()["success"])

    # 3. Valid WebP with image/webp
    def test_03_valid_webp_with_image_webp(self):
        res = self.client.post(
            "/api/dishes/teach",
            data={"name": "T3_WEBP"},
            files=[("files", ("photo.webp", self.valid_webp, "image/webp"))],
        )
        self.assertEqual(res.status_code, 200, res.text)
        self.assertTrue(res.json()["success"])

    # 4. Valid JPEG with application/octet-stream (includes RedVelvetCake reproduction)
    def test_04_valid_jpeg_with_application_octet_stream(self):
        # Exact reproduction of user problem: filename without extension 'RedVelvetCake'
        res = self.client.post(
            "/api/dishes/teach",
            data={"name": "RedVelvetCake"},
            files=[("files", ("RedVelvetCake", self.valid_jpeg, "application/octet-stream"))],
        )
        self.assertEqual(res.status_code, 200, f"Failed for RedVelvetCake: {res.text}")
        data = res.json()
        self.assertTrue(data["success"])
        self.assertEqual(data["dish"]["name"], "RedVelvetCake")
        self.assertEqual(data["dish"]["example_count"], 1)

    # 5. Valid PNG with application/octet-stream
    def test_05_valid_png_with_application_octet_stream(self):
        res = self.client.post(
            "/api/dishes/teach",
            data={"name": "T5_PNG_Octet"},
            files=[("files", ("dish_reference", self.valid_png, "application/octet-stream"))],
        )
        self.assertEqual(res.status_code, 200, res.text)
        self.assertTrue(res.json()["success"])

    # 6. Valid WebP with application/octet-stream
    def test_06_valid_webp_with_application_octet_stream(self):
        res = self.client.post(
            "/api/dishes/teach",
            data={"name": "T6_WEBP_Octet"},
            files=[("files", ("sample_photo", self.valid_webp, "application/octet-stream"))],
        )
        self.assertEqual(res.status_code, 200, res.text)
        self.assertTrue(res.json()["success"])

    # 7. Valid image with empty MIME type
    def test_07_valid_image_with_empty_mime_type(self):
        res = self.client.post(
            "/api/dishes/teach",
            data={"name": "T7_EmptyMime"},
            files=[("files", ("untyped_food", self.valid_jpeg, ""))],
        )
        self.assertEqual(res.status_code, 200, res.text)
        self.assertTrue(res.json()["success"])

    # 8. JPEG filename containing PNG data (format sniffed from magic bytes)
    def test_08_mislabeled_filename_handled_by_actual_format(self):
        res = self.client.post(
            "/api/dishes/teach",
            data={"name": "T8_Mislabeled"},
            files=[("files", ("fake_jpeg.jpg", self.valid_png, "image/jpeg"))],
        )
        self.assertEqual(res.status_code, 200, res.text)
        self.assertTrue(res.json()["success"])

    # 9. Unsupported GIF -> 415
    def test_09_unsupported_gif_rejected(self):
        res = self.client.post(
            "/api/dishes/teach",
            data={"name": "T9_GIF"},
            files=[("files", ("animation.gif", self.unsupported_gif, "image/gif"))],
        )
        self.assertEqual(res.status_code, 415)
        self.assertIn("Unsupported", res.json()["detail"])

    # 10. Unsupported BMP -> 415
    def test_10_unsupported_bmp_rejected(self):
        res = self.client.post(
            "/api/dishes/teach",
            data={"name": "T10_BMP"},
            files=[("files", ("bitmap.bmp", self.unsupported_bmp, "image/bmp"))],
        )
        self.assertEqual(res.status_code, 415)
        self.assertIn("Unsupported", res.json()["detail"])

    # 11. Arbitrary binary file -> 415
    def test_11_arbitrary_binary_rejected(self):
        res = self.client.post(
            "/api/dishes/teach",
            data={"name": "T11_Binary"},
            files=[("files", ("data.bin", self.arbitrary_binary, "application/octet-stream"))],
        )
        self.assertEqual(res.status_code, 415)
        self.assertIn("Unsupported", res.json()["detail"])

    # 12. Corrupt JPEG -> 422
    def test_12_corrupt_jpeg_rejected(self):
        res = self.client.post(
            "/api/dishes/teach",
            data={"name": "T12_Corrupt"},
            files=[("files", ("broken.jpg", self.corrupt_jpeg, "image/jpeg"))],
        )
        self.assertEqual(res.status_code, 422)

    # 13. Truncated PNG -> 422
    def test_13_truncated_png_rejected(self):
        res = self.client.post(
            "/api/dishes/teach",
            data={"name": "T13_Truncated"},
            files=[("files", ("truncated.png", self.truncated_png, "image/png"))],
        )
        self.assertEqual(res.status_code, 422)

    # 14. Oversized image (> 10MB) -> 413
    def test_14_oversized_image_rejected(self):
        res = self.client.post(
            "/api/dishes/teach",
            data={"name": "T14_Huge"},
            files=[("files", ("huge.jpg", self.oversized_bytes, "image/jpeg"))],
        )
        self.assertEqual(res.status_code, 413)

    # 15. Multiple valid reference photos accepted
    def test_15_multiple_valid_photos_accepted(self):
        res = self.client.post(
            "/api/dishes/teach",
            data={"name": "T15_Multi"},
            files=[
                ("files", ("p1.jpg", self.valid_jpeg, "image/jpeg")),
                ("files", ("p2", self.valid_png, "application/octet-stream")),
                ("files", ("p3.webp", self.valid_webp, "image/webp")),
            ],
        )
        self.assertEqual(res.status_code, 200, res.text)
        data = res.json()
        self.assertEqual(data["dish"]["example_count"], 3)

    # 16. Mixed valid and invalid uploads -> rejected consistently
    def test_16_mixed_valid_and_invalid_rejected(self):
        res = self.client.post(
            "/api/dishes/teach",
            data={"name": "T16_Mixed"},
            files=[
                ("files", ("good.jpg", self.valid_jpeg, "image/jpeg")),
                ("files", ("bad.gif", self.unsupported_gif, "image/gif")),
            ],
        )
        self.assertEqual(res.status_code, 415)
        # Verify dish was NOT created
        all_dishes = dish_store.get_all_dishes(engine.checkpoint_sha256)
        self.assertFalse(any(d["name"] == "T16_Mixed" for d in all_dishes))

    # 17. Add examples to existing dish with application/octet-stream
    def test_17_add_examples_with_octet_stream(self):
        # Create base dish first
        teach_res = self.client.post(
            "/api/dishes/teach",
            data={"name": "Incremental Dish"},
            files=[("files", ("base.jpg", self.valid_jpeg, "image/jpeg"))],
        )
        self.assertEqual(teach_res.status_code, 200)
        dish_id = teach_res.json()["dish"]["id"]

        # Add example with application/octet-stream and no extension
        add_res = self.client.post(
            f"/api/dishes/{dish_id}/examples",
            files=[("files", ("extra_photo", self.valid_png, "application/octet-stream"))],
        )
        self.assertEqual(add_res.status_code, 200, add_res.text)
        self.assertEqual(add_res.json()["dish"]["example_count"], 2)


if __name__ == "__main__":
    unittest.main()
