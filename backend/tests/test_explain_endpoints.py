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
import json
from pathlib import Path
import unittest
from concurrent.futures import ThreadPoolExecutor
from unittest.mock import patch

from fastapi.testclient import TestClient
from PIL import Image

from backend import config
from backend.main import app
from backend.inference import engine
from backend.reliability import EXPECTED_CHECKPOINT_SHA256
from backend.schemas import (
    ExplainContrastResponse,
    ExplainFeaturesResponse,
    ExplainNeighborsResponse,
    ExplainRegionsResponse,
    RegionItem,
)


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

    # ---- 9. Checkpoint Hash Gating Verification ----

    def test_checkpoint_hash_gating_matching_succeeds(self):
        """Condition 1: Matching active checkpoint hash succeeds (200 OK)."""
        self.assertEqual(engine.checkpoint_sha256, EXPECTED_CHECKPOINT_SHA256)
        res = self.client.post(
            "/api/explain/neighbors",
            files={"file": ("food.jpg", self.sample_image_bytes, "image/jpeg")},
        )
        self.assertEqual(res.status_code, 200)
        self.assertTrue(res.json()["success"])

    def test_checkpoint_hash_gating_mismatched_fails_safely(self):
        """Condition 2: Mismatched active checkpoint hash fails safely across all 5 explanation endpoints (503 Service Unavailable)."""
        orig_sha = engine.checkpoint_sha256
        try:
            engine.checkpoint_sha256 = "0000000000000000000000000000000000000000000000000000000000000000"
            engine._pattern_index = None
            engine._test_embeddings_norm = None

            # 1. /api/explain/neighbors
            res_nei = self.client.post(
                "/api/explain/neighbors",
                files={"file": ("food.jpg", self.sample_image_bytes, "image/jpeg")},
            )
            self.assertEqual(res_nei.status_code, 503)
            self.assertIn("service unavailable", res_nei.json()["detail"].lower())

            # 2. /api/explain/features
            res_fea = self.client.post(
                "/api/explain/features",
                files={"file": ("food.jpg", self.sample_image_bytes, "image/jpeg")},
            )
            self.assertEqual(res_fea.status_code, 503)

            # 3. /api/explain/regions
            res_reg = self.client.post(
                "/api/explain/regions",
                files={"file": ("food.jpg", self.sample_image_bytes, "image/jpeg")},
            )
            self.assertEqual(res_reg.status_code, 503)

            # 4. /api/explain/contrast
            res_con = self.client.post(
                "/api/explain/contrast",
                files={"file": ("food.jpg", self.sample_image_bytes, "image/jpeg")},
                data={"alternative_class_idx": 1},
            )
            self.assertEqual(res_con.status_code, 503)

            # 5. /api/reference/{id}
            res_ref = self.client.get("/api/reference/0")
            self.assertEqual(res_ref.status_code, 503)
        finally:
            engine.checkpoint_sha256 = orig_sha
            engine._pattern_index = None
            engine._test_embeddings_norm = None

    def test_checkpoint_hash_gating_missing_metadata_fails_safely(self):
        """Condition 3: Missing hash metadata in artifacts fails safely for both feature_exemplars.json and features_v2/metadata.json (503 Service Unavailable)."""
        orig_index = engine._pattern_index
        orig_test_emb = engine._test_embeddings_norm
        try:
            # 3a. Missing metadata in feature_exemplars.json -> /api/explain/features and /api/reference/{id} fail safely
            engine._pattern_index = {
                "metadata": {
                    "created_at": "2026-10-31",
                    # missing 'checkpoint_sha256'
                },
                "features": [],
                "reference_index": [],
            }
            res_fea = self.client.post(
                "/api/explain/features",
                files={"file": ("food.jpg", self.sample_image_bytes, "image/jpeg")},
            )
            self.assertEqual(res_fea.status_code, 503)
            self.assertIn("missing", res_fea.json()["detail"].lower())

            res_ref = self.client.get("/api/reference/0")
            self.assertEqual(res_ref.status_code, 503)
            self.assertIn("missing", res_ref.json()["detail"].lower())

            # 3b. Missing metadata in features_v2/metadata.json -> /api/explain/neighbors fails safely
            engine._test_embeddings_norm = None
            with patch("backend.inference.json.load") as mock_json:
                mock_json.return_value = {"created_at": "2026-10-31"}  # missing 'checkpoint_sha256'
                res_nei = self.client.post(
                    "/api/explain/neighbors",
                    files={"file": ("food.jpg", self.sample_image_bytes, "image/jpeg")},
                )
                self.assertEqual(res_nei.status_code, 503)
                self.assertIn("missing", res_nei.json()["detail"].lower())
        finally:
            engine._pattern_index = orig_index
            engine._test_embeddings_norm = orig_test_emb

    def test_checkpoint_hash_gating_modified_metadata_fails_safely(self):
        """Condition 4: Modified or stale artifact metadata fails safely for both feature_exemplars.json and features_v2/metadata.json (503 Service Unavailable)."""
        orig_index = engine._pattern_index
        orig_test_emb = engine._test_embeddings_norm
        try:
            # 4a. Stale metadata in feature_exemplars.json -> /api/explain/features and /api/reference/{id} fail safely
            engine._pattern_index = {
                "metadata": {
                    "checkpoint_sha256": "deadbeef12345678deadbeef12345678deadbeef12345678deadbeef12345678"
                },
                "features": [],
                "reference_index": [],
            }
            res_fea = self.client.post(
                "/api/explain/features",
                files={"file": ("food.jpg", self.sample_image_bytes, "image/jpeg")},
            )
            self.assertEqual(res_fea.status_code, 503)
            self.assertIn("mismatch", res_fea.json()["detail"].lower())

            res_ref = self.client.get("/api/reference/0")
            self.assertEqual(res_ref.status_code, 503)
            self.assertIn("mismatch", res_ref.json()["detail"].lower())

            # 4b. Stale metadata in features_v2/metadata.json -> /api/explain/neighbors fails safely
            engine._test_embeddings_norm = None
            with patch("backend.inference.json.load") as mock_json:
                mock_json.return_value = {
                    "checkpoint_sha256": "deadbeef12345678deadbeef12345678deadbeef12345678deadbeef12345678"
                }
                res_nei = self.client.post(
                    "/api/explain/neighbors",
                    files={"file": ("food.jpg", self.sample_image_bytes, "image/jpeg")},
                )
                self.assertEqual(res_nei.status_code, 503)
                self.assertIn("mismatch", res_nei.json()["detail"].lower())
        finally:
            engine._pattern_index = orig_index
            engine._test_embeddings_norm = orig_test_emb

    # ---- 10. Deterministic Golden Output Verification ----

    def test_golden_outputs_match(self):
        """
        Compares live responses from all 5 endpoints against frozen golden fixtures:
        - Exact equality (assertEqual) for deterministic fields: strings, class labels, indices, counts, dimensions, MIME types.
        - Numerical tolerance (assertAlmostEqual, places=3, delta < 0.0005) for floating-point fields: scores, similarities, coordinates, areas.
        """
        fixture_path = config.ROOT_DIR / "backend" / "tests" / "fixtures" / "explain_golden_outputs.json"
        self.assertTrue(fixture_path.is_file(), f"Golden fixture not found at {fixture_path}")

        with open(fixture_path, "r", encoding="utf-8") as f:
            golden = json.load(f)

        # 1. /api/explain/regions
        res_reg = self.client.post(
            "/api/explain/regions",
            files={"file": ("apple_pie.jpg", self.sample_image_bytes, "image/jpeg")},
            data={"target_class_idx": 0},
        )
        self.assertEqual(res_reg.status_code, 200)
        live_reg = res_reg.json()
        gold_reg = golden["endpoints"]["/api/explain/regions"]

        self.assertEqual(live_reg["target_class"], gold_reg["target_class"])
        self.assertEqual(live_reg["raw_class"], gold_reg["raw_class"])
        self.assertEqual(live_reg["target_class_idx"], gold_reg["target_class_idx"])
        self.assertEqual(live_reg["grid_size"], gold_reg["grid_size"])
        self.assertEqual(live_reg["disclaimer"], gold_reg["disclaimer"])
        self.assertEqual(len(live_reg["regions"]), len(gold_reg["regions"]))

        for lr, gr in zip(live_reg["regions"], gold_reg["regions"]):
            self.assertEqual(lr["id"], gr["id"])
            self.assertEqual(lr["location_word"], gr["location_word"])
            self.assertEqual(lr["area_percentage"], gr["area_percentage"])
            self.assertEqual(lr["crop_disclaimer"], gr["crop_disclaimer"])
            for lb, gb in zip(lr["bbox"], gr["bbox"]):
                self.assertAlmostEqual(lb, gb, places=3)
            for lc, gc in zip(lr["crop_top3"], gr["crop_top3"]):
                self.assertEqual(lc["rank"], gc["rank"])
                self.assertEqual(lc["class_name"], gc["class_name"])
                self.assertEqual(lc["raw_class"], gc["raw_class"])
                self.assertAlmostEqual(lc["confidence"], gc["confidence"], places=3)

        # 2. /api/explain/neighbors
        res_nei = self.client.post(
            "/api/explain/neighbors",
            files={"file": ("apple_pie.jpg", self.sample_image_bytes, "image/jpeg")},
        )
        self.assertEqual(res_nei.status_code, 200)
        live_nei = res_nei.json()
        gold_nei = golden["endpoints"]["/api/explain/neighbors"]

        self.assertEqual(live_nei["plurality_class"], gold_nei["plurality_class"])
        self.assertEqual(live_nei["model_agrees_with_vote"], gold_nei["model_agrees_with_vote"])
        self.assertEqual(live_nei["benchmark_qualification"], gold_nei["benchmark_qualification"])
        self.assertEqual(len(live_nei["neighbors"]), len(gold_nei["neighbors"]))

        for ln, gn in zip(live_nei["neighbors"], gold_nei["neighbors"]):
            self.assertEqual(ln["id"], gn["id"])
            self.assertEqual(ln["class_name"], gn["class_name"])
            self.assertEqual(ln["raw_class"], gn["raw_class"])
            self.assertEqual(ln["thumbnail_url"], gn["thumbnail_url"])
            self.assertAlmostEqual(ln["similarity"], gn["similarity"], places=3)

        for lv, gv in zip(live_nei["vote_distribution"], gold_nei["vote_distribution"]):
            self.assertEqual(lv["class_name"], gv["class_name"])
            self.assertEqual(lv["raw_class"], gv["raw_class"])
            self.assertEqual(lv["votes"], gv["votes"])

        # 3. /api/explain/features
        res_fea = self.client.post(
            "/api/explain/features",
            files={"file": ("apple_pie.jpg", self.sample_image_bytes, "image/jpeg")},
            data={"target_class_idx": 0},
        )
        self.assertEqual(res_fea.status_code, 200)
        live_fea = res_fea.json()
        gold_fea = golden["endpoints"]["/api/explain/features"]

        self.assertEqual(live_fea["target_class"], gold_fea["target_class"])
        self.assertEqual(live_fea["disclaimer"], gold_fea["disclaimer"])
        self.assertAlmostEqual(live_fea["total_positive_evidence"], gold_fea["total_positive_evidence"], places=3)
        self.assertEqual(len(live_fea["features"]), len(gold_fea["features"]))

        for lf, gf in zip(live_fea["features"], gold_fea["features"]):
            self.assertEqual(lf["feature_idx"], gf["feature_idx"])
            self.assertAlmostEqual(lf["contribution"], gf["contribution"], places=3)
            self.assertEqual(lf["top_class"], gf["top_class"])
            self.assertEqual(lf["purity_percentage"], gf["purity_percentage"])
            self.assertEqual(len(lf["exemplars"]), len(gf["exemplars"]))
            for le, ge in zip(lf["exemplars"], gf["exemplars"]):
                self.assertEqual(le["id"], ge["id"])
                self.assertEqual(le["class_name"], ge["class_name"])
                self.assertAlmostEqual(le["feature_value"], ge["feature_value"], places=3)

        # 4. /api/explain/contrast
        res_con = self.client.post(
            "/api/explain/contrast",
            files={"file": ("apple_pie.jpg", self.sample_image_bytes, "image/jpeg")},
            data={"target_class_idx": 0, "alternative_class_idx": 1},
        )
        self.assertEqual(res_con.status_code, 200)
        live_con = res_con.json()
        gold_con = golden["endpoints"]["/api/explain/contrast"]

        self.assertEqual(live_con["target_class"], gold_con["target_class"])
        self.assertEqual(live_con["alternative_class"], gold_con["alternative_class"])
        self.assertAlmostEqual(live_con["logit_difference"], gold_con["logit_difference"], places=3)
        self.assertEqual(live_con["contrast_heatmap_size"], gold_con["contrast_heatmap_size"])
        self.assertEqual(live_con["disclaimer"], gold_con["disclaimer"])

        # 5. /api/reference/{id}
        res_ref = self.client.get("/api/reference/0")
        self.assertEqual(res_ref.status_code, 200)
        gold_ref = golden["endpoints"]["/api/reference/{id}"]
        self.assertEqual(res_ref.headers.get("content-type"), gold_ref["content_type"])
        self.assertIn("public, max-age=86400", res_ref.headers.get("cache-control"))
        img = Image.open(io.BytesIO(res_ref.content))
        self.assertEqual(list(img.size), gold_ref["image_dimensions"])
        self.assertEqual(img.format, gold_ref["format"])

    # ---- 11. Template-Number Equality Verification ----

    def test_template_number_equality(self):
        """Verifies that explanation templates and API copy match registered numbers bit-exact."""
        register_path = config.ROOT_DIR / "backend" / "results" / "numbers_register.json"
        self.assertTrue(register_path.is_file())
        with open(register_path, "r", encoding="utf-8") as f:
            reg = json.load(f)

        reg_by_id = {e["id"]: e for e in reg.get("entries", [])}

        # Neighbor qualification copy
        nei_qual = ExplainNeighborsResponse.model_fields["benchmark_qualification"].default
        self.assertIn(reg_by_id["explain_neighbor_agree_acc"]["formatted_display"], nei_qual)
        self.assertIn(reg_by_id["explain_neighbor_disagree_acc"]["formatted_display"], nei_qual)
        self.assertIn(reg_by_id["explain_reference_sample_size"]["formatted_display"], nei_qual)

        # Disclaimers
        self.assertEqual(
            ExplainRegionsResponse.model_fields["disclaimer"].default,
            "Shows the regions that most raised this dish's score. Coarse and not proof of how the model reasons.",
        )
        self.assertEqual(
            RegionItem.model_fields["crop_disclaimer"].default,
            "region only; small crops are blurry after enlargement",
        )
        self.assertEqual(
            ExplainFeaturesResponse.model_fields["disclaimer"].default,
            "Features are learned automatically and may respond to several kinds of patterns.",
        )
        self.assertEqual(
            ExplainContrastResponse.model_fields["disclaimer"].default,
            "Contrasts the visual regions and learned features that distinguish the predicted dish from the alternative.",
        )


if __name__ == "__main__":
    unittest.main()

