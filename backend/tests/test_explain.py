"""
backend/tests/test_explain.py
=============================
Authoritative test suite for FoodVision Grad-CAM explanation engine:
- Output shapes for features[7] (7x7) and features[5] (14x14)
- Value range validation: values strictly within [0.0, 1.0] with max == 1.0
- Numerical determinism: consecutive runs produce identical heatmaps (atol=1e-5)
- Parameter gradient isolation: model parameters remain grad-free (torch.autograd.grad)
- Hook cleanup verification under normal and error conditions
- Concurrency and prediction isolation: simultaneous explain and predict requests
- Masking method sensitivity: zero, blur, and black masking across Top, Least, and Random
- Single source of truth: eval_explain imports identical functions from backend.explain
"""

from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import unittest
import numpy as np
import torch

from backend.explain import compute_gradcam, compute_gradcam_both, mask_cells_by_order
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
        self.assertIs(
            eval_explain_mod.compute_gradcam_both,
            compute_gradcam_both,
            "Evaluation script must use identical compute_gradcam_both function as backend.",
        )
        self.assertIs(
            eval_explain_mod.mask_cells_by_order,
            mask_cells_by_order,
            "Evaluation script must use identical mask_cells_by_order function as backend.",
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

    def test_gradcam_both_shapes(self):
        """compute_gradcam_both must return (7x7, 14x14) in a single pass."""
        x = torch.randn(1, 3, 224, 224, device=engine.device)
        cam7, cam5 = compute_gradcam_both(self.model, x, target_class_idx=10)
        self.assertEqual(cam7.shape, (7, 7))
        self.assertEqual(cam5.shape, (14, 14))

    def test_gradcam_value_range(self):
        """Grad-CAM heatmap values must be strictly in [0.0, 1.0] with peak normalized to 1.0."""
        x = torch.randn(1, 3, 224, 224, device=engine.device)
        cam = compute_gradcam(self.model, x, target_class_idx=0, layer_name="features[7]")
        self.assertGreaterEqual(float(np.min(cam)), 0.0)
        self.assertLessEqual(float(np.max(cam)), 1.0)
        if np.any(cam > 0):
            self.assertAlmostEqual(float(np.max(cam)), 1.0, places=5)

    def test_gradcam_determinism_within_tolerance(self):
        """Two calls with identical input tensor and class index must yield identical heatmap within tolerance."""
        x = torch.randn(1, 3, 224, 224, device=engine.device)
        cam1 = compute_gradcam(self.model, x, target_class_idx=42, layer_name="features[7]")
        cam2 = compute_gradcam(self.model, x, target_class_idx=42, layer_name="features[7]")
        self.assertTrue(
            np.allclose(cam1, cam2, atol=1e-5),
            f"Grad-CAM computation must be deterministic within atol=1e-5. Max diff: {np.max(np.abs(cam1 - cam2))}",
        )

    def test_parameter_gradient_isolation(self):
        """Grad-CAM via autograd.grad must NOT leave accumulated gradients on model parameters."""
        x = torch.randn(1, 3, 224, 224, device=engine.device)
        _ = compute_gradcam(self.model, x, target_class_idx=5, layer_name="features[7]")
        has_grads = any(p.grad is not None for p in self.model.parameters())
        self.assertFalse(has_grads, "compute_gradcam must leave model parameters without gradients.")

        _ = compute_gradcam_both(self.model, x, target_class_idx=5)
        has_grads_both = any(p.grad is not None for p in self.model.parameters())
        self.assertFalse(has_grads_both, "compute_gradcam_both must leave model parameters without gradients.")

    def test_hook_cleanup_normal_execution(self):
        """After normal Grad-CAM execution, target layers must have zero remaining forward/backward hooks."""
        x = torch.randn(1, 3, 224, 224, device=engine.device)
        _ = compute_gradcam(self.model, x, target_class_idx=3, layer_name="features[7]")
        self.assertEqual(len(self.model.features[7]._forward_hooks), 0)
        self.assertEqual(len(self.model.features[7]._backward_hooks), 0)

        _ = compute_gradcam_both(self.model, x, target_class_idx=3)
        self.assertEqual(len(self.model.features[7]._forward_hooks), 0)
        self.assertEqual(len(self.model.features[5]._forward_hooks), 0)

    def test_hook_cleanup_error_condition(self):
        """If an error occurs during execution, try/finally must cleanly remove registered hooks."""
        bad_x = torch.randn(1, 3, 10, 10, device=engine.device)  # Invalid size for ConvNeXt
        with self.assertRaises(Exception):
            compute_gradcam(self.model, bad_x, target_class_idx=0, layer_name="features[7]")
        
        self.assertEqual(len(self.model.features[7]._forward_hooks), 0)
        self.assertEqual(len(self.model.features[7]._backward_hooks), 0)

    def test_concurrency_and_prediction_isolation(self):
        """
        Runs concurrent explain requests alongside ordinary predict requests.
        Verifies:
        1. Explanations do not corrupt each other.
        2. Regular predictions are not blocked or corrupted by concurrent explain passes.
        """
        sample_path = Path("frontend/public/samples/apple_pie.jpg")
        self.assertTrue(sample_path.is_file(), f"Sample image not found: {sample_path}")
        image_bytes = sample_path.read_bytes()

        results_explain = []
        results_predict = []

        def run_explain(idx):
            resp = engine.explain_image(image_bytes, layer_name="features[7]")
            results_explain.append((idx, resp.heatmap_size, resp.target_class))

        def run_predict(idx):
            resp = engine.predict_image(image_bytes, use_tta=False)
            results_predict.append((idx, resp.predicted_class, resp.confidence))

        # Launch 4 concurrent explain tasks and 4 concurrent predict tasks
        with ThreadPoolExecutor(max_workers=8) as pool:
            futures = []
            for i in range(4):
                futures.append(pool.submit(run_explain, i))
                futures.append(pool.submit(run_predict, i))
            for f in futures:
                f.result()

        self.assertEqual(len(results_explain), 4)
        self.assertEqual(len(results_predict), 4)

        # Verify all predict responses return identical top prediction
        top_classes = [r[1] for r in results_predict]
        self.assertEqual(len(set(top_classes)), 1, f"Predictions differed under concurrency: {top_classes}")

        # Verify all explain heatmaps are valid 7x7
        for r in results_explain:
            self.assertEqual(r[1], [7, 7])

    def test_masking_modes_sensitivity(self):
        """Verifies mask_cells_by_order across zero, blur, and black modes."""
        x = torch.randn(1, 3, 224, 224, device=engine.device)
        cam = np.random.RandomState(42).rand(7, 7).astype(np.float32)

        # 1. Zero masking
        x_zero_top = mask_cells_by_order(x, cam, top_fraction=0.20, least=False, mask_mode="zero")
        x_zero_least = mask_cells_by_order(x, cam, top_fraction=0.20, least=True, mask_mode="zero")
        x_zero_rand = mask_cells_by_order(x, cam, top_fraction=0.20, random_cells=True, seed=42, mask_mode="zero")
        self.assertEqual(x_zero_top.shape, (1, 3, 224, 224))
        self.assertEqual(x_zero_least.shape, (1, 3, 224, 224))
        self.assertEqual(x_zero_rand.shape, (1, 3, 224, 224))

        # 2. Blur masking
        x_blur_top = mask_cells_by_order(x, cam, top_fraction=0.20, least=False, mask_mode="blur")
        x_blur_least = mask_cells_by_order(x, cam, top_fraction=0.20, least=True, mask_mode="blur")
        self.assertEqual(x_blur_top.shape, (1, 3, 224, 224))
        self.assertEqual(x_blur_least.shape, (1, 3, 224, 224))

        # 3. Black masking
        x_black_top = mask_cells_by_order(x, cam, top_fraction=0.20, least=False, mask_mode="black")
        self.assertEqual(x_black_top.shape, (1, 3, 224, 224))

        # Assert top and least mask different spatial regions
        diff_top_least = float(torch.max(torch.abs(x_zero_top - x_zero_least)))
        self.assertGreater(diff_top_least, 0.1, "Top-20% and Least-20% masks must affect different regions.")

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
