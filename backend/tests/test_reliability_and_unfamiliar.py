"""
backend/tests/test_reliability_and_unfamiliar.py
================================================
Unit tests verifying that /api/predict produces:
1. Reliability fields from the 43-bin table via reliability.py
2. Unfamiliar flag with max-logit threshold (4.7534)
"""

from pathlib import Path
import unittest

from backend.inference import engine
from backend.reliability import (
    EXPECTED_CHECKPOINT_SHA256,
    MAX_LOGIT_OOD_THRESHOLD,
    round_pct,
)


class TestReliabilityAndUnfamiliar(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        engine.load()

    def test_predict_contains_reliability_and_unfamiliar(self):
        sample_path = Path("frontend/public/samples/apple_pie.jpg")
        self.assertTrue(sample_path.is_file())
        image_bytes = sample_path.read_bytes()

        resp = engine.predict_image(image_bytes, use_tta=False)

        # 1. Verify reliability line
        self.assertIsNotNone(resp.reliability, "Reliability info must be present")
        self.assertGreaterEqual(resp.reliability.empirical_accuracy, 0.0)
        self.assertLessEqual(resp.reliability.empirical_accuracy, 1.0)
        self.assertGreater(resp.reliability.sample_size, 0)
        self.assertGreaterEqual(resp.reliability.ci_low, 0.0)
        self.assertLessEqual(resp.reliability.ci_high, 1.0)
        self.assertIn("In test set, predictions at ~this confidence were correct", resp.reliability.display_string)

        # 2. Verify unfamiliar detector
        self.assertIsNotNone(resp.unfamiliar, "Unfamiliar info must be present")
        self.assertEqual(resp.unfamiliar.max_logit_threshold, MAX_LOGIT_OOD_THRESHOLD)
        self.assertIsInstance(resp.unfamiliar.is_unfamiliar, bool)
        self.assertIsInstance(resp.unfamiliar.max_logit, float)

        # For apple_pie (an in-distribution food image with high confidence), is_unfamiliar should be False
        if resp.confidence > 0.80:
            self.assertFalse(resp.unfamiliar.is_unfamiliar)
            self.assertIsNone(resp.unfamiliar.message)
            self.assertGreaterEqual(resp.unfamiliar.max_logit, MAX_LOGIT_OOD_THRESHOLD)


if __name__ == "__main__":
    unittest.main()
