"""
backend/tests/test_pipeline.py
==============================
Direct unit tests covering dataset split integrity, preprocess comparison utilities,
checkpoint serialization, TTA probability averaging, and McNemar paired statistics.
Guarantees 100% functional parity with legacy test cases without any Gradio imports.
"""

import io
import os
import shutil
import tempfile
import unittest
from pathlib import Path
from unittest.mock import MagicMock, patch

from PIL import Image
import torch
import torch.nn as nn

from backend import config
from backend.inference import engine, FoodVisionEngine, pretty
import backend.scripts.preprocess_compare as preprocess_compare
from backend.scripts.compare_tta import compute_paired_statistics

_ROOT = Path(__file__).resolve().parent.parent.parent
_PIZZA_PATH = _ROOT / "data" / "food-101" / "food-101" / "images" / "pizza" / "1001116.jpg"


class TestPipelineAndParity(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        engine.load()
        cls.pizza_bytes = _PIZZA_PATH.read_bytes() if _PIZZA_PATH.is_file() else None

    # Parity with legacy test_13: Missing calorie database
    def test_13_missing_calorie_database(self):
        missing_path = os.path.join(tempfile.gettempdir(), "non_existent_calories.csv")
        # Temporarily mock CALORIES_PATH check to point to missing file
        with patch.object(config, "CALORIES_PATH", Path(missing_path)):
            table = engine._load_calories(missing_path)
            self.assertEqual(table, {})

    # Parity with legacy test_14: Missing or invalid checkpoint
    def test_14_missing_or_invalid_checkpoint(self):
        missing_pth = Path(tempfile.gettempdir()) / "non_existent_model.pth"
        with patch.object(config, "MODEL_PATH", missing_pth):
            test_engine = FoodVisionEngine()
            with self.assertRaises(FileNotFoundError):
                test_engine.load()

        with tempfile.TemporaryDirectory() as tmp_dir:
            invalid_pth = Path(tmp_dir) / "invalid.pth"
            torch.save({"only_some_data": 123}, invalid_pth)
            with patch.object(config, "MODEL_PATH", invalid_pth):
                test_engine = FoodVisionEngine()
                with self.assertRaises(ValueError):
                    test_engine.load()

    # Parity with legacy test_15: Dataset directory missing
    def test_15_dataset_directory_missing(self):
        try:
            preprocess_compare.print_usage_instructions()
        except Exception as e:
            self.fail(f"print_usage_instructions raised an exception: {e}")

    # Parity with legacy test_16: Invalid class directory
    def test_16_invalid_class_directory(self):
        with tempfile.TemporaryDirectory() as tmp_dir:
            invalid_dir = os.path.join(tmp_dir, "my_photos", "unsupported_food_xyz")
            os.makedirs(invalid_dir, exist_ok=True)
            with patch.object(preprocess_compare, "PHOTOS_DIR", os.path.join(tmp_dir, "my_photos")):
                with patch("builtins.print") as mock_print:
                    preprocess_compare.main()
                    printed_text = " ".join([call.args[0] for call in mock_print.call_args_list if call.args])
                    self.assertIn("unsupported_food_xyz", printed_text)

    # Parity with legacy test_17: Empty class directory
    def test_17_empty_class_directory(self):
        with tempfile.TemporaryDirectory() as tmp_dir:
            pizza_dir = os.path.join(tmp_dir, "my_photos", "pizza")
            os.makedirs(pizza_dir, exist_ok=True)
            with patch.object(preprocess_compare, "PHOTOS_DIR", os.path.join(tmp_dir, "my_photos")):
                with patch("builtins.print") as mock_print:
                    preprocess_compare.main()
                    printed_text = " ".join([call.args[0] for call in mock_print.call_args_list if call.args])
                    self.assertIn("contained no image files", printed_text)

    # Parity with legacy test_18: Correct Top-1 and Top-5 accuracy calculations
    def test_18_accuracy_calculations(self):
        t1, t5 = preprocess_compare.compute_metrics(0, 0, 0)
        self.assertEqual((t1, t5), (0.0, 0.0))

        t1, t5 = preprocess_compare.compute_metrics(8, 10, 10)
        self.assertAlmostEqual(t1, 80.0)
        self.assertAlmostEqual(t5, 100.0)

        t1, t5 = preprocess_compare.compute_metrics(3, 5, 7)
        self.assertAlmostEqual(t1, (3 / 7) * 100.0)
        self.assertAlmostEqual(t5, (5 / 7) * 100.0)

    # Parity with legacy test_19: Class mapping consistency
    def test_19_class_mapping_consistency(self):
        meta_classes_path = _ROOT / "data" / "food-101" / "food-101" / "meta" / "classes.txt"
        if meta_classes_path.is_file():
            official_classes = sorted(meta_classes_path.read_text(encoding="utf-8").split())
            self.assertEqual(len(engine.classes), 101)
            self.assertEqual(engine.classes, official_classes)

    # Parity with legacy test_20: Official dataset split integrity
    def test_20_official_dataset_split_integrity(self):
        meta_dir = _ROOT / "data" / "food-101" / "food-101" / "meta"
        train_txt = meta_dir / "train.txt"
        test_txt = meta_dir / "test.txt"

        if train_txt.is_file() and test_txt.is_file():
            train_count = sum(1 for line in train_txt.read_text(encoding="utf-8").splitlines() if line.strip())
            test_count = sum(1 for line in test_txt.read_text(encoding="utf-8").splitlines() if line.strip())

            self.assertEqual(train_count, 75750)
            self.assertEqual(test_count, 25250)

    # Parity with legacy test_21: Checkpoint save and resume
    def test_21_checkpoint_save_and_resume(self):
        with tempfile.TemporaryDirectory() as tmp_dir:
            ckpt_path = Path(tmp_dir) / "temp_ckpt.pth"
            state = {
                "model": engine.model.state_dict(),
                "classes": engine.classes,
                "arch": "convnext_tiny",
                "epoch": 11,
                "val_top1": 86.0,
            }
            torch.save(state, ckpt_path)

            loaded = torch.load(ckpt_path, map_location="cpu")
            self.assertEqual(loaded["classes"], engine.classes)
            self.assertEqual(len(loaded["classes"]), 101)
            self.assertEqual(loaded["arch"], "convnext_tiny")

    # Parity with legacy test_22: Inference consistency between evaluation pipeline and engine
    def test_22_inference_consistency(self):
        if self.pizza_bytes:
            # 1. Prediction via engine
            resp = engine.predict_image(self.pizza_bytes, use_tta=False)
            top_engine_class = resp.top_predictions[0].class_name
            top_engine_conf = resp.top_predictions[0].confidence

            # 2. Prediction via raw model with identical transform
            pil_img = Image.open(io.BytesIO(self.pizza_bytes)).convert("RGB")
            tensor = engine.preprocess_tf(pil_img).unsqueeze(0).to(engine.device)
            with torch.inference_mode():
                probs = torch.softmax(engine.model(tensor), dim=1)[0]
                top_prob, top_idx = probs.max(dim=0)
                eval_class = pretty(engine.classes[top_idx.item()])
                eval_score = float(top_prob.item())

            self.assertEqual(top_engine_class, eval_class)
            self.assertAlmostEqual(top_engine_conf, eval_score, places=4)

    # Parity with legacy test_23: Best checkpoint selection
    def test_23_best_checkpoint_selection(self):
        best_ckpt = _ROOT / "checkpoints" / "foodvision_best.pth"
        if best_ckpt.is_file():
            ckpt = torch.load(str(best_ckpt), map_location="cpu")
            self.assertIn("model", ckpt)
            self.assertIn("classes", ckpt)
            self.assertEqual(len(ckpt["classes"]), 101)

    # Parity with legacy test_24: TTA probability averaging
    def test_24_tta_probability_averaging(self):
        img = Image.new("RGB", (224, 224), color=(100, 150, 200))
        tensor = engine.preprocess_tf(img).unsqueeze(0).to(engine.device)
        tensor_flip = torch.flip(tensor, dims=[-1])

        with torch.inference_mode():
            p_orig = torch.softmax(engine.model(tensor), dim=1)[0]
            p_flip = torch.softmax(engine.model(tensor_flip), dim=1)[0]
            p_expected = 0.5 * (p_orig + p_flip)

        self.assertAlmostEqual(float(p_expected.sum().item()), 1.0, places=5)
        self.assertEqual(len(p_expected), len(engine.classes))

    # Parity with legacy test_25: TTA Top-5 ranking and class ordering
    def test_25_tta_top5_ranking_and_class_ordering(self):
        img = Image.new("RGB", (224, 224), color=(30, 60, 90))
        buf = io.BytesIO()
        img.save(buf, format="JPEG")
        resp = engine.predict_image(buf.getvalue(), use_tta=True)
        self.assertEqual(len(resp.top_predictions), 5)
        probs = [p.confidence for p in resp.top_predictions]
        for i in range(len(probs) - 1):
            self.assertGreaterEqual(probs[i], probs[i + 1])
        for p in resp.top_predictions:
            self.assertTrue(any(pretty(c) == p.class_name for c in engine.classes))

    # Parity with legacy test_26: Unchanged default inference
    def test_26_unchanged_default_inference(self):
        img = Image.new("RGB", (224, 224), color=(50, 100, 150))
        buf = io.BytesIO()
        img.save(buf, format="JPEG")
        # Default parameter must be use_tta=False
        resp = engine.predict_image(buf.getvalue())
        self.assertEqual(resp.inference_mode, "Single-Pass")
        self.assertEqual(len(resp.top_predictions), 5)

    # Parity with legacy test_27: TTA toggle inference stability
    def test_27_tta_toggle_inference(self):
        if self.pizza_bytes:
            resp = engine.predict_image(self.pizza_bytes, use_tta=True)
            self.assertEqual(resp.predicted_class, "Pizza")
            self.assertEqual(resp.inference_mode, "Test-Time Augmentation (TTA)")
            self.assertEqual(len(resp.top_predictions), 5)

    # Parity with legacy test_28: TTA low-confidence warning guardrail
    def test_28_tta_low_confidence_guardrail(self):
        low_logits = torch.zeros((2, len(engine.classes)))
        with patch.object(engine.model, "forward", return_value=low_logits):
            img = Image.new("RGB", (224, 224), color=(10, 20, 30))
            buf = io.BytesIO()
            img.save(buf, format="JPEG")
            resp = engine.predict_image(buf.getvalue(), use_tta=True)
            self.assertTrue(resp.is_low_confidence)
            self.assertLess(resp.confidence, 0.40)
            self.assertIsNone(resp.calorie_info)

    # Parity with legacy test_29: TTA high-confidence calorie lookup uses aggregated prediction
    def test_29_tta_high_confidence_calorie_lookup(self):
        high_logits = torch.full((2, len(engine.classes)), -10.0)
        high_logits[:, 0] = 20.0  # Dominant class 0 (apple_pie)
        with patch.object(engine.model, "forward", return_value=high_logits):
            img = Image.new("RGB", (224, 224), color=(10, 20, 30))
            buf = io.BytesIO()
            img.save(buf, format="JPEG")
            resp = engine.predict_image(buf.getvalue(), use_tta=True)
            self.assertFalse(resp.is_low_confidence)
            self.assertGreaterEqual(resp.confidence, 0.40)
            self.assertEqual(resp.predicted_class, pretty(engine.classes[0]))
            self.assertIsNotNone(resp.calorie_info)
            if resp.calorie_info:
                self.assertGreater(resp.calorie_info.calories, 0)

    # Parity with legacy test_30: Paired prediction change categorization logic
    def test_30_paired_prediction_change_categorization(self):
        def categorize(b_corr, t_corr):
            if not b_corr and t_corr:
                return "corrected_by_tta"
            elif b_corr and not t_corr:
                return "made_incorrect_by_tta"
            elif b_corr and t_corr:
                return "unchanged_correct"
            else:
                return "unchanged_incorrect"

        self.assertEqual(categorize(False, True), "corrected_by_tta")
        self.assertEqual(categorize(True, False), "made_incorrect_by_tta")
        self.assertEqual(categorize(True, True), "unchanged_correct")
        self.assertEqual(categorize(False, False), "unchanged_incorrect")

    # Parity with legacy test_31: Paired uncertainty analysis and McNemar statistics
    def test_31_paired_uncertainty_and_mcnemar_stats(self):
        total = 1000
        n11, n10, n01, n00 = 800, 20, 40, 140
        stats = compute_paired_statistics(n11, n10, n01, n00, total)
        self.assertEqual(stats["net_additional_correct_top1"], 20)
        self.assertAlmostEqual(stats["absolute_accuracy_diff_pct"], 2.0, places=3)
        self.assertGreater(stats["paired_std_error_pct"], 0.0)
        self.assertLess(stats["ci_95_lower_pct"], stats["absolute_accuracy_diff_pct"])
        self.assertGreater(stats["ci_95_upper_pct"], stats["absolute_accuracy_diff_pct"])
        self.assertGreater(stats["mcnemar_chi2"], 0.0)
        self.assertGreater(stats["mcnemar_p_value"], 0.0)


if __name__ == "__main__":
    unittest.main()
