"""
backend/tests/test_explain_endpoints.py
======================================
Automated integration tests for Phase F2 Additive Explanation API endpoints:
- POST /api/explain/regions
- POST /api/explain/neighbors
- POST /api/explain/features
- POST /api/explain/contrast
- GET  /api/reference/{id}

Verifies:
1. Valid 200 responses with exact response schemas and disclaimers.
2. HTTP 400 for empty upload or missing filename.
3. HTTP 413 for payload > 10MB.
4. HTTP 415 for unsupported media types.
5. HTTP 422 for corrupt image bytes or invalid class parameters.
6. HTTP 404/422 for out-of-range or invalid reference IDs (and path traversal prevention).
7. Non-regression of existing POST /api/predict (exactly 19 response fields).
8. Concurrency between prediction and explanation requests.
"""

import io
from pathlib import Path
import unittest
from concurrent.futures import ThreadPoolExecutor

from fastapi.testclient import TestClient
from PIL import Image

from backend import config
from backend.main import app
from backend.inference import engine
from backend.reliability import EXPECTED_CHECKPOINT_SHA256


class TestExplainEndpoints(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.client = TestClient(app)
        engine.load()

        sample_path = config.ROOT_DIR / "frontend" / "public" / "samples" / "apple_pie.jpg"
        if sample_path.is_file():
            with open(sample_path, "rb") as f:
                cls.sample_image_bytes = f.read()
        else:
            # Fallback synthetic image if sample is missing
            buf = io.BytesIO()
            img = Image.new("RGB", (224, 224), color=(180, 100, 40))
            img.save(buf, format="JPEG")
            cls.sample_image_bytes = buf.getvalue()

    # ---- 1. POST /api/explain/regions ----

    def test_explain_regions_success(self):
        res = self.client.post(
            "/api/explain/regions",
            files={"file": ("food.jpg", self.sample_image_bytes, "image/jpeg")},
        )
        self.assertEqual(res.status_code, 200, res.text)
        data = res.json()
        self.assertTrue(data["success"])
        self.assertIn("target_class", data)
        self.assertIn("raw_class", data)
        self.assertIsInstance(data["target_class_idx"], int)
        self.assertEqual(data["grid_size"], [7, 7])
        self.assertEqual(len(data["heatmap"]), 7)
        self.assertEqual(len(data["heatmap"][0]), 7)

        # Saliency regions
        self.assertIn("regions", data)
        self.assertGreaterEqual(len(data["regions"]), 1)
        self.assertLessEqual(len(data["regions"]), 3)
        reg0 = data["regions"][0]
        self.assertIn("id", reg0)
        self.assertIn("bbox", reg0)
        self.assertEqual(len(reg0["bbox"]), 4)
        for coord in reg0["bbox"]:
            self.assertGreaterEqual(coord, 0.0)
            self.assertLessEqual(coord, 1.0)
        self.assertIn("location_word", reg0)
        self.assertIn("crop_top3", reg0)
        self.assertEqual(len(reg0["crop_top3"]), 3)
        self.assertEqual(reg0["crop_disclaimer"], "region only; small crops are blurry after enlargement")

        # Top region masking / ablation
        self.assertIn("ablated_prediction", data)
        abl = data["ablated_prediction"]
        self.assertIsNotNone(abl)
        self.assertEqual(abl["hidden_region_id"], 1)
        self.assertIn("probability_drop_pp", abl)
        self.assertIn("new_predicted_class", abl)
        self.assertIn("new_top3", abl)
        self.assertEqual(len(abl["new_top3"]), 3)

        # Mandatory disclaimer
        self.assertEqual(
            data["disclaimer"],
            "Shows the regions that most raised this dish's score. Coarse and not proof of how the model reasons.",
        )
        self.assertGreater(data["latency_ms"], 0.0)

    def test_explain_regions_with_explicit_target_class(self):
        res = self.client.post(
            "/api/explain/regions",
            files={"file": ("food.jpg", self.sample_image_bytes, "image/jpeg")},
            data={"target_class_idx": 0},
        )
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertEqual(data["target_class_idx"], 0)
        self.assertEqual(data["raw_class"], engine.classes[0])

    def test_explain_regions_invalid_target_class_idx(self):
        res = self.client.post(
            "/api/explain/regions",
            files={"file": ("food.jpg", self.sample_image_bytes, "image/jpeg")},
            data={"target_class_idx": 999},
        )
        self.assertEqual(res.status_code, 422)

    # ---- 2. POST /api/explain/neighbors ----

    def test_explain_neighbors_success(self):
        res = self.client.post(
            "/api/explain/neighbors",
            files={"file": ("food.jpg", self.sample_image_bytes, "image/jpeg")},
        )
        self.assertEqual(res.status_code, 200, res.text)
        data = res.json()
        self.assertTrue(data["success"])

        # Top-5 neighbours
        self.assertEqual(len(data["neighbors"]), 5)
        for item in data["neighbors"]:
            self.assertGreaterEqual(item["id"], 0)
            self.assertLess(item["id"], 25250)
            self.assertIn("class_name", item)
            self.assertIn("raw_class", item)
            self.assertGreaterEqual(item["similarity"], -1.0)
            self.assertLessEqual(item["similarity"], 1.0)
            self.assertEqual(item["thumbnail_url"], f"/api/reference/{item['id']}")

        # Vote distribution
        self.assertIn("vote_distribution", data)
        self.assertGreaterEqual(len(data["vote_distribution"]), 1)
        total_votes = sum(v["votes"] for v in data["vote_distribution"])
        self.assertEqual(total_votes, 5)

        self.assertIn("plurality_class", data)
        self.assertIn("model_agrees_with_vote", data)
        self.assertIsInstance(data["model_agrees_with_vote"], bool)

        # Qualified benchmark disclaimer
        self.assertIn("benchmark_qualification", data)
        self.assertIn("93.5%", data["benchmark_qualification"])
        self.assertIn("54.0%", data["benchmark_qualification"])
        self.assertIn("not a universal guarantee", data["benchmark_qualification"])

    # ---- 3. POST /api/explain/features ----

    def test_explain_features_success(self):
        res = self.client.post(
            "/api/explain/features",
            files={"file": ("food.jpg", self.sample_image_bytes, "image/jpeg")},
        )
        self.assertEqual(res.status_code, 200, res.text)
        data = res.json()
        self.assertTrue(data["success"])
        self.assertIn("target_class", data)
        self.assertIn("total_positive_evidence", data)
        self.assertGreater(data["total_positive_evidence"], 0.0)

        # Top-6 features
        self.assertEqual(len(data["features"]), 6)
        for feat in data["features"]:
            self.assertGreaterEqual(feat["feature_idx"], 0)
            self.assertLess(feat["feature_idx"], 768)
            self.assertGreater(feat["contribution"], 0.0)
            self.assertGreater(feat["share_of_positive_evidence"], 0.0)
            self.assertIn("purity", feat)
            self.assertIn("purity_percentage", feat)
            self.assertIn("top_class", feat)
            self.assertIn("class_distribution_top50", feat)
            # Up to 4 exemplars
            self.assertGreaterEqual(len(feat["exemplars"]), 1)
            self.assertLessEqual(len(feat["exemplars"]), 4)
            for ex in feat["exemplars"]:
                self.assertGreaterEqual(ex["id"], 0)
                self.assertLess(ex["id"], 25250)
                self.assertEqual(ex["thumbnail_url"], f"/api/reference/{ex['id']}")

        # Polysemantic disclaimer
        self.assertEqual(
            data["disclaimer"],
            "Features are learned automatically and may respond to several kinds of patterns.",
        )

    # ---- 4. POST /api/explain/contrast ----

    def test_explain_contrast_success(self):
        # Alternative class index 1 (baklava or beef_carpaccio depending on sort)
        res = self.client.post(
            "/api/explain/contrast",
            files={"file": ("food.jpg", self.sample_image_bytes, "image/jpeg")},
            data={"alternative_class_idx": 1},
        )
        self.assertEqual(res.status_code, 200, res.text)
        data = res.json()
        self.assertTrue(data["success"])
        self.assertIn("target_class", data)
        self.assertIn("alternative_class", data)
        self.assertEqual(data["alternative_class_idx"], 1)
        self.assertIn("logit_difference", data)
        self.assertEqual(data["contrast_heatmap_size"], [7, 7])
        self.assertEqual(len(data["contrast_heatmap"]), 7)

        # Features favoring target vs alt
        self.assertGreaterEqual(len(data["features_favoring_target"]), 1)
        self.assertGreaterEqual(len(data["features_favoring_alternative"]), 1)
        for feat in data["features_favoring_target"]:
            self.assertTrue(feat["favors_target"])
            self.assertGreater(feat["differential_contribution"], 0.0)
        for feat in data["features_favoring_alternative"]:
            self.assertFalse(feat["favors_target"])

        self.assertIn("disclaimer", data)

    def test_explain_contrast_same_class_rejected(self):
        res = self.client.post(
            "/api/explain/contrast",
            files={"file": ("food.jpg", self.sample_image_bytes, "image/jpeg")},
            data={"target_class_idx": 0, "alternative_class_idx": 0},
        )
        self.assertEqual(res.status_code, 422)

    def test_explain_contrast_invalid_alt_idx(self):
        res = self.client.post(
            "/api/explain/contrast",
            files={"file": ("food.jpg", self.sample_image_bytes, "image/jpeg")},
            data={"alternative_class_idx": -5},
        )
        self.assertEqual(res.status_code, 422)

    # ---- 5. GET /api/reference/{id} ----

    def test_reference_thumbnail_success(self):
        # Test reference IDs 0 and 100
        for ref_id in [0, 100]:
            res = self.client.get(f"/api/reference/{ref_id}")
            self.assertEqual(res.status_code, 200)
            self.assertEqual(res.headers.get("content-type"), "image/jpeg")
            self.assertIn("public, max-age=86400", res.headers.get("cache-control", ""))

            # Open image bytes to verify dimension
            img = Image.open(io.BytesIO(res.content))
            self.assertEqual(img.size, (128, 128))

    def test_reference_thumbnail_out_of_bounds(self):
        # Out of bounds positive
        res = self.client.get("/api/reference/25250")
        self.assertEqual(res.status_code, 404)

        # Out of bounds negative
        res = self.client.get("/api/reference/-1")
        self.assertEqual(res.status_code, 404)

    def test_reference_thumbnail_path_traversal_prevention(self):
        # String path traversal attempts should fail schema validation (422) or not found (404)
        res1 = self.client.get("/api/reference/../etc/passwd")
        self.assertIn(res1.status_code, [404, 422])

        res2 = self.client.get("/api/reference/non_integer_id")
        self.assertEqual(res2.status_code, 422)

    # ---- 6. Security and Input Validation across new endpoints ----

    def test_explain_regions_413_payload_too_large(self):
        huge_bytes = b"0" * (10 * 1024 * 1024 + 1024)
        res = self.client.post(
            "/api/explain/regions",
            files={"file": ("huge.jpg", huge_bytes, "image/jpeg")},
        )
        self.assertEqual(res.status_code, 413)

    def test_explain_neighbors_415_unsupported_media_type(self):
        res = self.client.post(
            "/api/explain/neighbors",
            files={"file": ("bad.txt", b"plain text", "text/plain")},
        )
        self.assertEqual(res.status_code, 415)

    def test_explain_features_400_empty_file(self):
        res = self.client.post(
            "/api/explain/features",
            files={"file": ("empty.jpg", b"", "image/jpeg")},
        )
        self.assertEqual(res.status_code, 400)

    def test_explain_contrast_422_corrupt_image(self):
        res = self.client.post(
            "/api/explain/contrast",
            files={"file": ("corrupt.jpg", b"corrupted bytes", "image/jpeg")},
            data={"alternative_class_idx": 1},
        )
        self.assertEqual(res.status_code, 422)

    # ---- 7. Invariance of /api/predict (Exactly 19 fields) ----

    def test_predict_contract_invariance(self):
        res = self.client.post(
            "/api/predict",
            files={"file": ("food.jpg", self.sample_image_bytes, "image/jpeg")},
        )
        self.assertEqual(res.status_code, 200)
        data = res.json()
        keys = list(data.keys())
        self.assertEqual(
            len(keys),
            19,
            f"Expected exactly 19 fields in /api/predict response, but got {len(keys)}: {keys}",
        )

    # ---- 8. Concurrency between prediction and explanation ----

    def test_concurrent_predict_and_explain(self):
        def call_predict():
            return self.client.post(
                "/api/predict",
                files={"file": ("test.jpg", self.sample_image_bytes, "image/jpeg")},
            )

        def call_regions():
            return self.client.post(
                "/api/explain/regions",
                files={"file": ("test.jpg", self.sample_image_bytes, "image/jpeg")},
            )

        with ThreadPoolExecutor(max_workers=2) as pool:
            f1 = pool.submit(call_predict)
            f2 = pool.submit(call_regions)
            r1 = f1.result()
            r2 = f2.result()

        self.assertEqual(r1.status_code, 200)
        self.assertEqual(r2.status_code, 200)
        self.assertEqual(len(r1.json().keys()), 19)
        self.assertTrue(r2.json()["success"])


if __name__ == "__main__":
    unittest.main()
