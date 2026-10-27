"""
backend/tests/test_explain.py
=============================
Unit tests for Grad-CAM explanation engine:
- Output shapes for features[7] (7x7) and features[5] (14x14)
- Range validation: values strictly within [0.0, 1.0] with max == 1.0
- Determinism: consecutive runs produce bit-exact identical heatmaps
- Verification that evaluation script and inference engine share the identical function
"""

from pathlib import Path
import unittest
import numpy as np
import torch

from backend.explain import compute_gradcam, compute_gradcam_both
import backend.scripts.eval_explain as eval_explain_mod
from backend.inference import engine


class TestExplainGradCAM(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        engine.load()
        cls.model = engine.model
        cls.transform = engine.preprocess_tf

    def test_same_function_as_evaluation(self):
        """Asserts single source of truth: eval_explain imports compute_gradcam from backend.explain."""
        self.assertIs(
            eval_explain_mod.compute_gradcam,
            compute_gradcam,
            "Evaluation script must use the identical compute_gradcam function as backend.",
        )

    def test_gradcam_shape_features7(self):
        """features[7] output must be exactly 7x7."""
        x = torch.randn(1, 3, 224, 224, device=engine.device)
        cam = compute_gradcam(self.model, x, target_class_idx=0, layer_name="features[7]")
        self.assertEqual(cam.shape, (7, 7))

    def test_gradcam_shape_features5(self):
        """features[5] output must be exactly 14x14."""
        x = torch.randn(1, 3, 224, 224, device=engine.device)
        cam = compute_gradcam(self.model, x, target_class_idx=0, layer_name="features[5]")
        self.assertEqual(cam.shape, (14, 14))

    def test_gradcam_value_range(self):
        """Grad-CAM heatmap values must be strictly in [0.0, 1.0] with peak normalized to 1.0."""
        x = torch.randn(1, 3, 224, 224, device=engine.device)
        cam = compute_gradcam(self.model, x, target_class_idx=0, layer_name="features[7]")
        self.assertGreaterEqual(float(np.min(cam)), 0.0)
        self.assertLessEqual(float(np.max(cam)), 1.0)
        if np.any(cam > 0):
            self.assertAlmostEqual(float(np.max(cam)), 1.0, places=5)

    def test_gradcam_determinism(self):
        """Two calls with identical input tensor and class index must yield identical heatmap."""
        x = torch.randn(1, 3, 224, 224, device=engine.device)
        cam1 = compute_gradcam(self.model, x, target_class_idx=42, layer_name="features[7]")
        cam2 = compute_gradcam(self.model, x, target_class_idx=42, layer_name="features[7]")
        diff = float(np.max(np.abs(cam1 - cam2)))
        self.assertEqual(diff, 0.0, "Grad-CAM computation must be 100% deterministic")

    def test_engine_explain_image_method(self):
        """Tests the high-level engine.explain_image method on real test sample."""
        sample_path = Path("frontend/public/samples/apple_pie.jpg")
        self.assertTrue(sample_path.is_file(), f"Sample image not found: {sample_path}")
        image_bytes = sample_path.read_bytes()

        resp = engine.explain_image(image_bytes, layer_name="features[7]")
        self.assertTrue(resp.success)
        self.assertEqual(resp.layer, "features[7]")
        self.assertEqual(resp.heatmap_size, [7, 7])
        self.assertEqual(len(resp.heatmap), 7)
        self.assertEqual(len(resp.heatmap[0]), 7)
        self.assertGreater(resp.latency_ms, 0.0)
        self.assertIn("Shows the regions", resp.explanation_text)


if __name__ == "__main__":
    unittest.main()
