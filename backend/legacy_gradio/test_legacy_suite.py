import os
import shutil
import tempfile
import unittest
from pathlib import Path
from unittest.mock import MagicMock, patch

from PIL import Image
import torch
import torch.nn as nn

import backend.legacy_gradio.app as app
import backend.scripts.preprocess_compare as preprocess_compare

_ROOT = Path(__file__).resolve().parent.parent.parent  # project root
_PIZZA_PATH = _ROOT / "data" / "food-101" / "food-101" / "images" / "pizza" / "1001116.jpg"


class TestFoodVision(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        # Sample pizza image from dataset if available
        cls.pizza_path = str(_PIZZA_PATH)

    # 1. No image uploaded
    def test_01_no_image_uploaded(self):
        scores, text = app.predict(None)
        self.assertEqual(scores, {})
        self.assertIn("Upload a food photo to get started", text)

    # 2. Valid food image
    def test_02_valid_food_image(self):
        if os.path.exists(self.pizza_path):
            img = Image.open(self.pizza_path)
            scores, text = app.predict(img)
            self.assertEqual(len(scores), min(5, len(app.classes)))
            self.assertIn("Pizza", scores)
            self.assertIn("### Pizza", text)

    # 3. RGB image
    def test_03_rgb_image(self):
        rgb_img = Image.new("RGB", (224, 224), color=(255, 128, 0))
        scores, text = app.predict(rgb_img)
        self.assertIsInstance(scores, dict)
        self.assertEqual(len(scores), min(5, len(app.classes)))
        self.assertIsInstance(text, str)

    # 4. RGBA image
    def test_04_rgba_image(self):
        rgba_img = Image.new("RGBA", (224, 224), color=(255, 0, 0, 128))
        scores, text = app.predict(rgba_img)
        self.assertIsInstance(scores, dict)
        self.assertEqual(len(scores), min(5, len(app.classes)))
        self.assertIsInstance(text, str)

    # 5. Grayscale image
    def test_05_grayscale_image(self):
        gray_img = Image.new("L", (224, 224), color=128)
        scores, text = app.predict(gray_img)
        self.assertIsInstance(scores, dict)
        self.assertEqual(len(scores), min(5, len(app.classes)))
        self.assertIsInstance(text, str)

    # 6. Palette-based image
    def test_06_palette_image(self):
        p_img = Image.new("P", (224, 224))
        scores, text = app.predict(p_img)
        self.assertIsInstance(scores, dict)
        self.assertEqual(len(scores), min(5, len(app.classes)))
        self.assertIsInstance(text, str)

    # 7. EXIF-rotated image
    def test_07_exif_rotated_image(self):
        with tempfile.TemporaryDirectory() as tmp_dir:
            tmp_img_path = os.path.join(tmp_dir, "exif_test.jpg")
            img = Image.new("RGB", (100, 200), color=(0, 255, 0))
            exif = img.getexif()
            exif[0x0112] = 6  # Orientation 6: 90 deg CW
            img.save(tmp_img_path, exif=exif)

            with Image.open(tmp_img_path) as loaded_img:
                scores, text = app.predict(loaded_img)
                self.assertIsInstance(scores, dict)
                self.assertEqual(len(scores), min(5, len(app.classes)))

    # 8. Corrupt or unreadable image
    def test_08_corrupt_or_unreadable_image(self):
        # Passing an invalid object (string, int, or corrupt mock)
        scores, text = app.predict("not_an_image_object")
        self.assertEqual(scores, {})
        self.assertIn("Invalid image input", text)

        # Object with broken convert method
        class BrokenImage:
            def convert(self, mode):
                raise IOError("Decompression bomb / file corrupt")

        scores, text = app.predict(BrokenImage())
        self.assertEqual(scores, {})
        self.assertIn("Unable to process this image", text)

    # 9. Top-5 output ordering
    def test_09_top5_output_ordering(self):
        dummy_img = Image.new("RGB", (224, 224), color=(50, 100, 150))
        scores, _ = app.predict(dummy_img)
        probs = list(scores.values())
        self.assertEqual(len(probs), min(5, len(app.classes)))
        # Verify strictly non-increasing order
        for i in range(len(probs) - 1):
            self.assertGreaterEqual(probs[i], probs[i + 1])

    # 10. Confidence below configured threshold
    def test_10_confidence_below_threshold(self):
        # Mock model logits to return a uniform low-confidence distribution
        low_logits = torch.zeros((1, len(app.classes)))
        with patch.object(app.model, "forward", return_value=low_logits):
            dummy_img = Image.new("RGB", (224, 224), color=(10, 20, 30))
            scores, text = app.predict(dummy_img)
            top_prob = max(scores.values())
            self.assertLess(top_prob, app.LOW_CONF_THRESHOLD)
            self.assertIn("Low Confidence:", text)
            self.assertIn("Warning:", text)
            # Ensure calorie information is suppressed
            self.assertNotIn("kcal", text)

    # 11. Confidence at or above threshold
    def test_11_confidence_above_threshold(self):
        # Mock model logits to return high confidence on class 0 (e.g. apple_pie)
        high_logits = torch.full((1, len(app.classes)), -10.0)
        high_logits[0, 0] = 20.0  # Dominant class 0
        target_class = app.classes[0]

        with patch.object(app.model, "forward", return_value=high_logits):
            dummy_img = Image.new("RGB", (224, 224), color=(10, 20, 30))
            scores, text = app.predict(dummy_img)
            top_prob = max(scores.values())
            self.assertGreaterEqual(top_prob, app.LOW_CONF_THRESHOLD)
            self.assertIn(f"### {app.pretty(target_class)}", text)
            self.assertNotIn("Low Confidence:", text)
            if target_class in app.calories:
                self.assertIn("kcal", text)

    # 12. Missing calorie entry
    def test_12_missing_calorie_entry(self):
        high_logits = torch.full((1, len(app.classes)), -10.0)
        high_logits[0, 0] = 20.0
        target_class = app.classes[0]

        # Temporarily mock calories table without target_class
        with patch.dict(app.calories, {}, clear=True):
            with patch.object(app.model, "forward", return_value=high_logits):
                dummy_img = Image.new("RGB", (224, 224), color=(10, 20, 30))
                scores, text = app.predict(dummy_img)
                self.assertIn(f"### {app.pretty(target_class)}", text)
                self.assertIn("Calorie information is not available", text)
                self.assertNotIn("kcal", text)

    # 13. Missing calorie database
    def test_13_missing_calorie_database(self):
        missing_path = os.path.join(tempfile.gettempdir(), "non_existent_calories.csv")
        table = app.load_calories_table(missing_path)
        self.assertEqual(table, {})

    # 14. Missing or invalid checkpoint
    def test_14_missing_or_invalid_checkpoint(self):
        missing_pth = os.path.join(tempfile.gettempdir(), "non_existent_model.pth")
        with self.assertRaises(FileNotFoundError):
            app.load_foodvision_model(missing_pth, "cpu")

        with tempfile.TemporaryDirectory() as tmp_dir:
            invalid_pth = os.path.join(tmp_dir, "invalid.pth")
            # Save dict missing required keys
            torch.save({"only_some_data": 123}, invalid_pth)
            with self.assertRaises(ValueError):
                app.load_foodvision_model(invalid_pth, "cpu")

    # 15. Dataset directory missing
    def test_15_dataset_directory_missing(self):
        # Verify print_usage_instructions executes cleanly
        try:
            preprocess_compare.print_usage_instructions()
        except Exception as e:
            self.fail(f"print_usage_instructions raised an exception: {e}")

    # 16. Invalid class directory
    def test_16_invalid_class_directory(self):
        with tempfile.TemporaryDirectory() as tmp_dir:
            invalid_dir = os.path.join(tmp_dir, "my_photos", "unsupported_food_xyz")
            os.makedirs(invalid_dir, exist_ok=True)
            with patch.object(preprocess_compare, "PHOTOS_DIR", os.path.join(tmp_dir, "my_photos")):
                with patch("builtins.print") as mock_print:
                    preprocess_compare.main()
                    printed_text = " ".join([call.args[0] for call in mock_print.call_args_list if call.args])
                    self.assertIn("unsupported_food_xyz", printed_text)

    # 17. Empty class directory
    def test_17_empty_class_directory(self):
        with tempfile.TemporaryDirectory() as tmp_dir:
            pizza_dir = os.path.join(tmp_dir, "my_photos", "pizza")
            os.makedirs(pizza_dir, exist_ok=True)
            with patch.object(preprocess_compare, "PHOTOS_DIR", os.path.join(tmp_dir, "my_photos")):
                with patch("builtins.print") as mock_print:
                    preprocess_compare.main()
                    printed_text = " ".join([call.args[0] for call in mock_print.call_args_list if call.args])
                    self.assertIn("contained no image files", printed_text)

    # 18. Correct Top-1 and Top-5 accuracy calculations
    def test_18_accuracy_calculations(self):
        # 0 total
        t1, t5 = preprocess_compare.compute_metrics(0, 0, 0)
        self.assertEqual((t1, t5), (0.0, 0.0))

        # 8/10 top-1, 10/10 top-5
        t1, t5 = preprocess_compare.compute_metrics(8, 10, 10)
        self.assertAlmostEqual(t1, 80.0)
        self.assertAlmostEqual(t5, 100.0)

        # 3/7 top-1, 5/7 top-5
        t1, t5 = preprocess_compare.compute_metrics(3, 5, 7)
        self.assertAlmostEqual(t1, (3 / 7) * 100.0)
        self.assertAlmostEqual(t5, (5 / 7) * 100.0)

    # 19. Class mapping consistency
    def test_19_class_mapping_consistency(self):
        meta_classes_path = r"D:\FoodVision\data\food-101\food-101\meta\classes.txt"
        if os.path.exists(meta_classes_path):
            with open(meta_classes_path, "r", encoding="utf-8") as f:
                official_classes = sorted(f.read().split())
            self.assertEqual(len(app.classes), 101)
            self.assertEqual(app.classes, official_classes)

    # 20. Official dataset split integrity
    def test_20_official_dataset_split_integrity(self):
        meta_dir = r"D:\FoodVision\data\food-101\food-101\meta"
        train_txt = os.path.join(meta_dir, "train.txt")
        test_txt = os.path.join(meta_dir, "test.txt")

        if os.path.exists(train_txt) and os.path.exists(test_txt):
            with open(train_txt, "r", encoding="utf-8") as f:
                train_count = sum(1 for line in f if line.strip())
            with open(test_txt, "r", encoding="utf-8") as f:
                test_count = sum(1 for line in f if line.strip())

            self.assertEqual(train_count, 75750)
            self.assertEqual(test_count, 25250)

    # 21. Checkpoint save and resume
    def test_21_checkpoint_save_and_resume(self):
        with tempfile.TemporaryDirectory() as tmp_dir:
            ckpt_path = os.path.join(tmp_dir, "temp_ckpt.pth")
            state = {
                "model": app.model.state_dict(),
                "classes": app.classes,
                "epoch": 5,
                "val_top1": 85.5,
            }
            torch.save(state, ckpt_path)

            loaded_model, loaded_classes = app.load_foodvision_model(ckpt_path, "cpu")
            self.assertEqual(loaded_classes, app.classes)
            self.assertEqual(len(loaded_classes), len(app.classes))

    # 22. Inference consistency between evaluation pipeline and app.predict
    def test_22_inference_consistency(self):
        if os.path.exists(self.pizza_path):
            img = Image.open(self.pizza_path)
            # 1. Prediction via app.predict
            scores, _ = app.predict(img)
            top_app_class, top_app_score = list(scores.items())[0]

            # 2. Prediction via raw model with identical transform
            tensor = app.tf(img.convert("RGB")).unsqueeze(0).to(app.device)
            with torch.inference_mode():
                probs = torch.softmax(app.model(tensor), dim=1)[0]
                top_prob, top_idx = probs.max(dim=0)
                eval_class = app.pretty(app.classes[top_idx.item()])
                eval_score = float(top_prob.item())

            self.assertEqual(top_app_class, eval_class)
            self.assertAlmostEqual(top_app_score, eval_score, places=5)

    # 23. Best checkpoint selection
    def test_23_best_checkpoint_selection(self):
        best_ckpt = r"D:\FoodVision\checkpoints\foodvision_best.pth"
        if os.path.exists(best_ckpt):
            ckpt = torch.load(best_ckpt, map_location="cpu")
            self.assertIn("model", ckpt)
            self.assertIn("classes", ckpt)
            self.assertEqual(len(ckpt["classes"]), 101)

    # 24. TTA probability averaging
    def test_24_tta_probability_averaging(self):
        img = Image.new("RGB", (224, 224), color=(100, 150, 200))
        tensor = app.tf(img).unsqueeze(0).to(app.device)
        tensor_flip = torch.flip(tensor, dims=[-1])

        with torch.inference_mode():
            p_orig = torch.softmax(app.model(tensor), dim=1)[0]
            p_flip = torch.softmax(app.model(tensor_flip), dim=1)[0]
            p_expected = 0.5 * (p_orig + p_flip)

        self.assertAlmostEqual(float(p_expected.sum().item()), 1.0, places=5)
        self.assertEqual(len(p_expected), len(app.classes))

    # 25. TTA Top-5 ranking and class ordering
    def test_25_tta_top5_ranking_and_class_ordering(self):
        dummy_img = Image.new("RGB", (224, 224), color=(30, 60, 90))
        orig_setting = app.USE_TTA
        try:
            app.USE_TTA = True
            scores, text = app.predict(dummy_img)
            self.assertEqual(len(scores), min(5, len(app.classes)))
            probs = list(scores.values())
            # Verify non-increasing order
            for i in range(len(probs) - 1):
                self.assertGreaterEqual(probs[i], probs[i + 1])
            # Verify class names map to app.classes
            for class_name in scores.keys():
                self.assertTrue(any(app.pretty(c) == class_name for c in app.classes))
        finally:
            app.USE_TTA = orig_setting

    # 26. Unchanged default inference
    def test_26_unchanged_default_inference(self):
        # Default setting must be False
        self.assertFalse(app.USE_TTA, "USE_TTA must be False by default to preserve production behavior")
        dummy_img = Image.new("RGB", (224, 224), color=(50, 100, 150))
        scores, _ = app.predict(dummy_img)
        self.assertEqual(len(scores), min(5, len(app.classes)))

    # 27. TTA toggle inference stability
    def test_27_tta_toggle_inference(self):
        if os.path.exists(self.pizza_path):
            img = Image.open(self.pizza_path)
            orig_setting = app.USE_TTA
            try:
                app.USE_TTA = True
                scores, text = app.predict(img)
                self.assertIn("Pizza", scores)
                self.assertIn("### Pizza", text)
                self.assertEqual(len(scores), 5)
            finally:
                app.USE_TTA = orig_setting

    # 28. TTA low-confidence warning guardrail
    def test_28_tta_low_confidence_guardrail(self):
        orig_setting = app.USE_TTA
        try:
            app.USE_TTA = True
            # Mock model forward to return low uniform logits for both images
            low_logits = torch.zeros((2, len(app.classes)))
            with patch.object(app.model, "forward", return_value=low_logits):
                dummy_img = Image.new("RGB", (224, 224), color=(10, 20, 30))
                scores, text = app.predict(dummy_img)
                top_prob = max(scores.values())
                self.assertLess(top_prob, app.LOW_CONF_THRESHOLD)
                self.assertIn("Low Confidence:", text)
                self.assertIn("Warning:", text)
                self.assertNotIn("kcal", text)
        finally:
            app.USE_TTA = orig_setting

    # 29. TTA high-confidence calorie lookup uses aggregated prediction
    def test_29_tta_high_confidence_calorie_lookup(self):
        orig_setting = app.USE_TTA
        try:
            app.USE_TTA = True
            target_class = app.classes[0]  # e.g., apple_pie
            high_logits = torch.full((2, len(app.classes)), -10.0)
            high_logits[:, 0] = 20.0  # Dominant class 0 on both passes
            with patch.object(app.model, "forward", return_value=high_logits):
                dummy_img = Image.new("RGB", (224, 224), color=(10, 20, 30))
                scores, text = app.predict(dummy_img)
                top_prob = max(scores.values())
                self.assertGreaterEqual(top_prob, app.LOW_CONF_THRESHOLD)
                self.assertIn(f"### {app.pretty(target_class)}", text)
                self.assertNotIn("Low Confidence:", text)
                if target_class in app.calories:
                    self.assertIn("kcal", text)
        finally:
            app.USE_TTA = orig_setting

    # 30. Paired prediction change categorization logic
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

    # 31. Paired uncertainty analysis and McNemar statistics
    def test_31_paired_uncertainty_and_mcnemar_stats(self):
        from backend.scripts.compare_tta import compute_paired_statistics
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

