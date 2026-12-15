"""
backend/tests/test_confusion_export.py
======================================
Comprehensive test suite for confusion matrix export logic, seriation determinism,
matrix invariants, and reconciliation against verified FoodVision v2 ground truth.
Uses standard unittest (zero external test dependencies).
"""

import json
import os
from pathlib import Path
import sys
import unittest

import numpy as np

# Ensure project root is in sys.path
_HERE = Path(__file__).resolve().parent
_BACKEND_DIR = _HERE.parent
_ROOT_DIR = _BACKEND_DIR.parent
if str(_ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(_ROOT_DIR))

from backend.scripts.export_confusion import (
    compute_order_by_confusion,
    compute_order_by_recall,
)

CONFUSION_FILE = _BACKEND_DIR / "results" / "confusion_v2.json"
PER_CLASS_CSV = _BACKEND_DIR / "per_class_metrics.csv"


class TestConfusionExportUnit(unittest.TestCase):
    """Unit tests for matrix calculations, invariants, and seriations."""

    def setUp(self):
        # Synthetic 4x4 confusion matrix with 100 samples per class
        self.synthetic_matrix = np.array([
            [75, 20,  3,  2],  # Class 0: Recall 75%
            [18, 80,  1,  1],  # Class 1: Recall 80%
            [ 2,  1, 90,  7],  # Class 2: Recall 90%
            [ 1,  2,  9, 88],  # Class 3: Recall 88%
        ], dtype=int)

    def test_synthetic_matrix_invariants(self):
        row_sums = self.synthetic_matrix.sum(axis=1)
        self.assertTrue(np.all(row_sums == 100), f"Row sums: {row_sums}")
        self.assertEqual(self.synthetic_matrix.sum(), 400)
        self.assertEqual(int(np.trace(self.synthetic_matrix)), 75 + 80 + 90 + 88)

    def test_order_by_confusion_determinism(self):
        order1 = compute_order_by_confusion(self.synthetic_matrix, seed=42)
        order2 = compute_order_by_confusion(self.synthetic_matrix, seed=42)
        self.assertEqual(order1, order2)
        self.assertEqual(sorted(order1), [0, 1, 2, 3])

        # Verify look-alike pairing: (0, 1) and (2, 3) must be adjacent in the 1D ordering
        pos_0 = order1.index(0)
        pos_1 = order1.index(1)
        pos_2 = order1.index(2)
        pos_3 = order1.index(3)
        self.assertEqual(abs(pos_0 - pos_1), 1)
        self.assertEqual(abs(pos_2 - pos_3), 1)

    def test_order_by_recall_ordering(self):
        order = compute_order_by_recall(self.synthetic_matrix)
        # Recalls: Class 0 (75%), Class 1 (80%), Class 3 (88%), Class 2 (90%)
        self.assertEqual(order, [0, 1, 3, 2])


class TestConfusionRealArtifactReconciliation(unittest.TestCase):
    """Validates real exported confusion_v2.json against verified benchmark targets."""

    RECONCILIATION_TARGETS = [
        ("steak", "filet_mignon", 36),
        ("filet_mignon", "steak", 24),
        ("chocolate_mousse", "chocolate_cake", 21),
        ("prime_rib", "steak", 20),
        ("beef_tartare", "tuna_tartare", 20),
        ("steak", "prime_rib", 19),
        ("chocolate_cake", "chocolate_mousse", 19),
        ("tuna_tartare", "beef_tartare", 18),
        ("pork_chop", "steak", 17),
        ("apple_pie", "bread_pudding", 15),
    ]

    WEAKEST_RECALL_TARGETS = [
        ("steak", 0.648),
        ("apple_pie", 0.720),
        ("pork_chop", 0.724),
        ("bread_pudding", 0.748),
        ("foie_gras", 0.760),
    ]

    def test_real_confusion_file_reconciliation(self):
        if not CONFUSION_FILE.is_file():
            self.skipTest("backend/results/confusion_v2.json has not been exported yet.")

        with open(CONFUSION_FILE, "r", encoding="utf-8") as f:
            data = json.load(f)

        classes = data["classes"]
        counts = np.array(data["counts"], dtype=int)
        n = len(classes)

        self.assertEqual(n, 101)
        self.assertEqual(counts.shape, (101, 101))

        # 1. Every row sums to exactly 250
        row_sums = counts.sum(axis=1)
        self.assertTrue(np.all(row_sums == 250), f"Row sums: min={row_sums.min()}, max={row_sums.max()}")

        # 2. Total is exactly 25,250
        self.assertEqual(counts.sum(), 25250)

        # 3. Diagonal sum is 22,664 (89.76% accuracy across 25,250 test images)
        diag_sum = int(np.trace(counts))
        self.assertEqual(diag_sum, 22664)

        # 4. Top 10 most common confusions match ground truth targets exactly
        class_to_idx = {c: i for i, c in enumerate(classes)}
        for true_dish, pred_dish, expected_count in self.RECONCILIATION_TARGETS:
            t_i = class_to_idx[true_dish]
            p_i = class_to_idx[pred_dish]
            actual_count = counts[t_i, p_i]
            self.assertEqual(
                actual_count,
                expected_count,
                f"Mismatch for {true_dish} -> {pred_dish}: expected {expected_count}, got {actual_count}",
            )

        # 5. 5 weakest per-class recalls match targets exactly (rounded to 3 decimals)
        recalls = np.diag(counts) / 250.0
        for dish, expected_recall in self.WEAKEST_RECALL_TARGETS:
            d_i = class_to_idx[dish]
            actual_recall = round(float(recalls[d_i]), 3)
            self.assertEqual(
                actual_recall,
                expected_recall,
                f"Recall mismatch for {dish}: expected {expected_recall}, got {actual_recall}",
            )


if __name__ == "__main__":
    unittest.main()
