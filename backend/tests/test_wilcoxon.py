"""
backend/tests/test_wilcoxon.py
==============================
Unit tests for Wilcoxon signed-rank test against textbook examples with known analytical answers.
"""

import unittest
from backend.wilcoxon import wilcoxon_signed_rank_test


class TestWilcoxonSignedRank(unittest.TestCase):
    def test_known_textbook_sample(self):
        """
        Known textbook example:
        Differences: [1, 2, 3, 5, 7, 8, 12, 13, 14, 15] (all positive, n=10)
        Sum of positive ranks: 1+2+3+4+5+6+7+8+9+10 = 55
        Mean: 10 * 11 / 4 = 27.5
        Variance: 10 * 11 * 21 / 24 = 96.25 -> std = 9.8107
        z with continuity correction: (55 - 27.5 - 0.5) / 9.8107 = 27.0 / 9.8107 = 2.7521
        p-value (two-sided): 0.00592
        """
        x = [1, 2, 3, 5, 7, 8, 12, 13, 14, 15]
        y = [0] * 10
        w_pos, z, p = wilcoxon_signed_rank_test(x, y)

        self.assertEqual(w_pos, 55.0)
        self.assertAlmostEqual(z, 2.7521, places=3)
        self.assertAlmostEqual(p, 0.00592, places=4)

    def test_identical_inputs(self):
        """When inputs are identical (all diffs = 0), p-value must be 1.0."""
        x = [1.0, 2.0, 3.0]
        y = [1.0, 2.0, 3.0]
        w_pos, z, p = wilcoxon_signed_rank_test(x, y)
        self.assertEqual(w_pos, 0.0)
        self.assertEqual(z, 0.0)
        self.assertEqual(p, 1.0)

    def test_ties_correction(self):
        """Tied values receive average ranks and reduce variance via tie correction."""
        x = [10, 10, 10, 20, 20, 20, 30, 30]
        y = [0] * 8
        w_pos, z, p = wilcoxon_signed_rank_test(x, y)
        self.assertEqual(w_pos, 36.0)
        self.assertTrue(p < 0.05)


if __name__ == "__main__":
    unittest.main()
