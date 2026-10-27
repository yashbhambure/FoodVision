"""
backend/tests/test_golden_outputs.py
====================================
Regression test asserting bit-exact reproducibility of /api/predict against
pre-recorded golden outputs across 5 diverse test images.
Asserts probabilities within 1e-6, exact top-5 ordering, and identical calorie guardrail suppression.
"""

import json
from pathlib import Path
import unittest

from backend import config
from backend.inference import engine

_HERE = Path(__file__).resolve().parent
GOLDEN_PATH = _HERE / "golden_outputs_v2.json"


class TestGoldenOutputsRegression(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        engine.load()
        assert GOLDEN_PATH.is_file(), f"Golden outputs file not found: {GOLDEN_PATH}"
        with open(GOLDEN_PATH, "r", encoding="utf-8") as f:
            cls.golden_data = json.load(f)

    def test_golden_outputs_identical(self):
        for name, expected in self.golden_data.items():
            img_path = config.ROOT_DIR / expected["file"]
            self.assertTrue(img_path.is_file(), f"Test image missing: {img_path}")

            contents = img_path.read_bytes()
            resp = engine.predict_image(contents, use_tta=False)

            # 1. Prediction class
            self.assertEqual(
                resp.predicted_class,
                expected["predicted_class"],
                f"Predicted class mismatch for {name}",
            )
            self.assertEqual(
                resp.raw_class,
                expected["raw_class"],
                f"Raw class mismatch for {name}",
            )

            # 2. Confidence within 1e-6
            self.assertAlmostEqual(
                resp.confidence,
                expected["confidence"],
                places=6,
                msg=f"Confidence mismatch for {name}: expected {expected['confidence']}, got {resp.confidence}",
            )

            # 3. Guardrail status
            self.assertEqual(
                resp.is_low_confidence,
                expected["is_low_confidence"],
                f"Guardrail mismatch for {name}",
            )

            # 4. Calorie information
            if expected["calorie_info"] is None:
                self.assertIsNone(
                    resp.calorie_info,
                    f"Expected suppressed calories for {name}",
                )
            else:
                self.assertIsNotNone(
                    resp.calorie_info,
                    f"Expected calories for {name}",
                )
                self.assertEqual(
                    resp.calorie_info.calories,
                    expected["calorie_info"]["calories"],
                )
                self.assertEqual(
                    resp.calorie_info.serving,
                    expected["calorie_info"]["serving"],
                )

            # 5. Top 5 predictions ordering and probabilities
            self.assertEqual(len(resp.top_predictions), len(expected["top_predictions"]))
            for rank_idx, (actual_tp, expected_tp) in enumerate(
                zip(resp.top_predictions, expected["top_predictions"]), 1
            ):
                self.assertEqual(actual_tp.rank, expected_tp["rank"])
                self.assertEqual(actual_tp.class_name, expected_tp["class_name"])
                self.assertEqual(actual_tp.raw_class, expected_tp["raw_class"])
                self.assertAlmostEqual(
                    actual_tp.confidence,
                    expected_tp["confidence"],
                    places=6,
                    msg=f"Rank {rank_idx} confidence mismatch for {name}",
                )


if __name__ == "__main__":
    unittest.main()
