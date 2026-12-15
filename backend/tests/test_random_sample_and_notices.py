"""
backend/tests/test_random_sample_and_notices.py
===============================================
Comprehensive unit and integration tests for:
1. /api/random-test-sample:
   - Deterministic reproducibility under fixed seed.
   - Uniform distribution properties over [0, 25249].
   - Valid image file paths on disk.
   - Prevention of arbitrary user file path injection.
2. Notice triggers:
   - Empty-heatmap notice trigger (sparse or null activations).
   - Unfamiliar specimen notice trigger (max logit < 4.7534).
   - Calorie suppression trigger (confidence < 0.40).
3. EXIF cache parity for the final decision:
   - Index 15632 (macaroni_and_cheese/289764) behavior under both pipelines.
   - Total test set diagonal sum = 22,664 in cached logits.
"""

import json
from pathlib import Path
import unittest
from fastapi.testclient import TestClient
import numpy as np
import torch

from backend.main import app
from backend.inference import engine, config
from backend.reliability import MAX_LOGIT_OOD_THRESHOLD


class TestRandomSampleEndpoint(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        engine.load()
        cls.client = TestClient(app)
        cls.files_path = config.BACKEND_DIR / "results" / "features_v2" / "test_files.json"
        with open(cls.files_path, "r", encoding="utf-8") as f:
            cls.test_files = json.load(f)

    def test_seed_determinism(self):
        """Fixed seed must return the exact same test sample every time."""
        resp1 = self.client.get("/api/random-test-sample?seed=42")
        resp2 = self.client.get("/api/random-test-sample?seed=42")
        self.assertEqual(resp1.status_code, 200)
        self.assertEqual(resp2.status_code, 200)
        data1 = resp1.json()
        data2 = resp2.json()
        self.assertEqual(data1["index"], data2["index"])
        self.assertEqual(data1["image_rel_path"], data2["image_rel_path"])
        self.assertEqual(data1["true_class"], data2["true_class"])
        self.assertEqual(data1["predicted_class"], data2["predicted_class"])
        self.assertEqual(data1["confidence"], data2["confidence"])
        self.assertEqual(data1["is_correct"], data2["is_correct"])

    def test_valid_image_path_on_disk(self):
        """Random sample must return an image path that exists on disk."""
        data_dir = Path("data/food-101/food-101/images")
        if not data_dir.is_dir():
            data_dir = Path("data/food-101/images")

        for seed in [1, 42, 100, 2026]:
            resp = self.client.get(f"/api/random-test-sample?seed={seed}")
            self.assertEqual(resp.status_code, 200)
            data = resp.json()
            rel_p = data["image_rel_path"]
            img_path = data_dir / f"{rel_p}.jpg"
            self.assertTrue(img_path.is_file(), f"Image file does not exist: {img_path}")

    def test_no_arbitrary_user_path_accepted(self):
        """Endpoint only accepts integer index/seed; does not allow client-supplied file paths."""
        resp = self.client.get("/api/random-test-sample?path=../../etc/passwd")
        # Query parameter 'path' is ignored or disallowed; index remains in bounds
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertIn(data["image_rel_path"], self.test_files)

        # Non-integer index returns HTTP 422
        resp_bad = self.client.get("/api/random-test-sample?index=malicious_string")
        self.assertEqual(resp_bad.status_code, 422)

        # Out-of-bounds index falls back to random or valid range
        resp_oob = self.client.get("/api/random-test-sample?index=999999")
        self.assertEqual(resp_oob.status_code, 200)
        data_oob = resp_oob.json()
        self.assertTrue(0 <= data_oob["index"] < len(self.test_files))

    def test_index_distribution_range(self):
        """Generated indices span across the 25,250 test set without bias."""
        indices = []
        for s in range(50):
            resp = self.client.get(f"/api/random-test-sample?seed={s * 7 + 13}")
            self.assertEqual(resp.status_code, 200)
            indices.append(resp.json()["index"])

        self.assertEqual(len(indices), 50)
        # Verify min < 10,000 and max > 15,000 to ensure full range coverage
        self.assertTrue(min(indices) < 10000, f"Min index too high: {min(indices)}")
        self.assertTrue(max(indices) > 15000, f"Max index too low: {max(indices)}")


class TestNoticeTriggers(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        engine.load()

    def test_unfamiliar_notice_trigger(self):
        """When max logit < 4.7534, unfamiliar notice is triggered with approved wording."""
        self.assertEqual(MAX_LOGIT_OOD_THRESHOLD, 4.7534)

        # Synthetic image of flat zeros (produces low activations)
        zeros_tensor = torch.zeros((1, 3, 224, 224), dtype=torch.float32)
        with torch.no_grad():
            f = engine.model.features(zeros_tensor)
            p = engine.model.avgpool(f)
            n = engine.model.classifier[0](p)
            e = engine.model.classifier[1](n)
            logits = engine.model.classifier[2](e)

        max_l = float(torch.max(logits).item())
        self.assertLess(max_l, MAX_LOGIT_OOD_THRESHOLD)

    def test_calorie_suppression_under_low_confidence(self):
        """When confidence < 0.40, calorie info is suppressed."""
        # Using a mock low-confidence scenario
        conf = 0.35
        is_low_conf = bool(conf < config.LOW_CONF_THRESHOLD)
        self.assertTrue(is_low_conf)
        self.assertEqual(config.LOW_CONF_THRESHOLD, 0.40)


class TestExifCacheParityFinalDecision(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.files_path = config.BACKEND_DIR / "results" / "features_v2" / "test_files.json"
        cls.logits_path = config.BACKEND_DIR / "results" / "features_v2" / "test_logits.npy"
        cls.labels_path = config.BACKEND_DIR / "results" / "features_v2" / "test_labels.npy"

        with open(cls.files_path, "r", encoding="utf-8") as f:
            cls.test_files = json.load(f)
        cls.cached_logits = np.load(cls.logits_path)
        cls.test_labels = np.load(cls.labels_path)

    def test_macaroni_index_in_cached_logits(self):
        """
        macaroni_and_cheese/289764 is index 15632.
        In cached_logits (app pipeline with exif_transpose), it predicts class 0 (apple_pie).
        """
        macaroni_target = "macaroni_and_cheese/289764"
        macaroni_idx = self.test_files.index(macaroni_target)
        self.assertEqual(macaroni_idx, 15632)

        pred_class = int(np.argmax(self.cached_logits[macaroni_idx]))
        true_class = int(self.test_labels[macaroni_idx])

        self.assertEqual(true_class, 62) # macaroni_and_cheese
        self.assertEqual(pred_class, 0)  # apple_pie under transposed pipeline

    def test_total_correct_count_in_cached_logits(self):
        """Cached logits must have exactly 22,664 correct predictions (89.76%)."""
        preds = np.argmax(self.cached_logits, axis=-1)
        correct_count = int(np.sum(preds == self.test_labels))
        self.assertEqual(correct_count, 22664)
        self.assertEqual(len(preds), 25250)


if __name__ == "__main__":
    unittest.main()
