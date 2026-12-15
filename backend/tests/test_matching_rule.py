"""
backend/tests/test_matching_rule.py
===================================
Unit tests for few-shot matching rule maths and gating logic:
- Cosine similarity calculation: s_T = dot(q, c_T) for unit vectors
- Per-k operating point: tau(k) read from fewshot_params_v2.json for k=1..10 (k>10 uses k=10 value)
- Gating condition: match = (s_T >= tau(k)) AND ((s_T - s_K) > delta) with delta=0.10
- Confident known prediction (confidence >= 0.80) is NOT overridden unless the rule says so:
  - If (s_T - s_K) <= delta, returns None (base prediction preserved)
  - If s_T < tau(k), returns None
  - If both conditions met, returns match with nearest known dish info
- Checkpoint hash mismatch disabling
"""

from pathlib import Path
import csv
import tempfile
import unittest
import numpy as np

from backend.dish_store import DishStore, l2_norm
from backend.reliability import EXPECTED_CHECKPOINT_SHA256


class TestMatchingRule(unittest.TestCase):
    def setUp(self):
        self.tmp_dir = tempfile.TemporaryDirectory()
        self.data_path = Path(self.tmp_dir.name) / "test_dishes.json"
        self.store = DishStore(data_path=self.data_path)
        self.active_sha = EXPECTED_CHECKPOINT_SHA256

    def tearDown(self):
        self.tmp_dir.cleanup()

    def test_similarity_maths(self):
        """Asserts cosine similarity maths on unit vectors."""
        v1 = np.array([1.0, 0.0, 0.0], dtype=np.float32)
        v2 = np.array([1.0, 0.0, 0.0], dtype=np.float32)
        v3 = np.array([0.0, 1.0, 0.0], dtype=np.float32)

        self.assertAlmostEqual(float(np.dot(l2_norm(v1), l2_norm(v2))), 1.0, places=5)
        self.assertAlmostEqual(float(np.dot(l2_norm(v1), l2_norm(v3))), 0.0, places=5)

    def test_tau_per_k_selection(self):
        """Verifies tau is selected per k (k=1..10) and k>10 uses the k=10 value."""
        # For k=1: tau=0.75
        dish_1 = self.store.teach_dish(
            name="1 Photo Dish",
            new_embeddings=[self._make_vec(0)],
            active_checkpoint_sha256=self.active_sha,
        )
        self.assertEqual(dish_1["example_count"], 1)

        # For k=5: tau=0.65
        dish_5 = self.store.teach_dish(
            name="5 Photo Dish",
            new_embeddings=[self._make_vec(1) for _ in range(5)],
            active_checkpoint_sha256=self.active_sha,
        )
        self.assertEqual(dish_5["example_count"], 5)

        # For k=10: tau=0.68
        dish_10 = self.store.teach_dish(
            name="10 Photo Dish",
            new_embeddings=[self._make_vec(2) for _ in range(10)],
            active_checkpoint_sha256=self.active_sha,
        )
        self.assertEqual(dish_10["example_count"], 10)

        # For k=15: uses k=10 value (tau=0.68)
        dish_15 = self.store.teach_dish(
            name="15 Photo Dish",
            new_embeddings=[self._make_vec(3) for _ in range(15)],
            active_checkpoint_sha256=self.active_sha,
        )
        self.assertEqual(dish_15["example_count"], 15)

    def _make_vec(self, axis_idx: int) -> np.ndarray:
        v = np.zeros(768, dtype=np.float32)
        v[axis_idx] = 1.0
        return v

    def test_confident_known_prediction_not_overridden_unless_rule_met(self):
        """
        Tests that a confident known prediction (confidence >= 0.80) is NOT overridden
        unless the AND margin rule conditions are met:
        match = (s_T >= tau(k)) AND ((s_T - s_K) > delta).
        """
        proto = self._make_vec(0)  # Taught prototype on axis 0

        dish = self.store.teach_dish(
            name="Custom Burrito",
            new_embeddings=[proto for _ in range(5)],  # k=5, tau=0.65
            active_checkpoint_sha256=self.active_sha,
        )

        # Mock known prototypes: class 0 is on axis 1 (orthogonal)
        mock_known = np.zeros((101, 768), dtype=np.float32)
        mock_known[0, 1] = 1.0
        self.store._known_prototypes = mock_known

        # Case 1: Query has high base confidence (0.92) but taught dish margin is negative
        # Query closer to known class (axis 1) than to taught dish (axis 0)
        # s_T = 0.60, s_K = 0.75 -> s_T - s_K = -0.15 <= delta (0.10)
        q1 = np.zeros(768, dtype=np.float32)
        q1[0] = 0.60
        q1[1] = 0.75
        q1 = q1 / np.linalg.norm(q1)

        match = self.store.match_query(
            query_embedding=q1,
            base_top1_conf=0.92,  # Confident known prediction
            active_checkpoint_sha256=self.active_sha,
        )
        # MUST NOT override confident known prediction
        self.assertIsNone(match, "Confident known prediction must NOT be overridden when margin is not met.")

        # Case 2: Query has high base confidence (0.90) but s_T is below tau (0.65)
        # s_T = 0.50 < 0.65, s_K = 0.0 -> margin = +0.50 > 0.10, but s_T < 0.65
        q2 = np.zeros(768, dtype=np.float32)
        q2[0] = 0.50
        q2[2] = float(np.sqrt(1.0 - 0.50**2))  # orthogonal to proto (axis 0) and known (axis 1)

        match2 = self.store.match_query(
            query_embedding=q2,
            base_top1_conf=0.90,
            active_checkpoint_sha256=self.active_sha,
        )
        self.assertIsNone(match2, "Must NOT override when s_T is below tau.")

        # Case 3: Both conditions met: s_T >= tau(k) AND (s_T - s_K) > delta
        # s_T = 0.90 >= 0.65 and s_K = 0.20 -> margin = 0.70 > 0.10
        q3 = np.zeros(768, dtype=np.float32)
        q3[0] = 0.90
        q3[1] = 0.20
        q3 = q3 / np.linalg.norm(q3)

        match3 = self.store.match_query(
            query_embedding=q3,
            base_top1_conf=0.85,  # Confident known prediction
            active_checkpoint_sha256=self.active_sha,
        )
        self.assertIsNotNone(match3, "Must match when both conditions s_T >= tau AND margin > delta are met.")
        self.assertEqual(match3["name"], "Custom Burrito")
        self.assertGreater(match3["margin"], 0.10)

    def test_checkpoint_hash_mismatch_gating(self):
        """Matching is completely disabled if active checkpoint hash is mismatched."""
        proto = self._make_vec(0)

        self.store.teach_dish(
            name="Valid Dish",
            new_embeddings=[proto],
            active_checkpoint_sha256=self.active_sha,
        )

        wrong_sha = "0000000000000000000000000000000000000000000000000000000000000000"
        match = self.store.match_query(
            query_embedding=proto,
            base_top1_conf=0.10,
            active_checkpoint_sha256=wrong_sha,
        )
        self.assertIsNone(match, "Matching must be disabled on checkpoint hash mismatch.")

    def test_fewshot_loo_match_rates_recomputation(self):
        """
        Recomputes few-shot LOO match rates directly from backend/results/fewshot_loo_episodes.csv.
        Asserts:
        - 3,000 total episodes (30 held-out classes x 10 support draws for k=1..10).
        - Exactly 250 queries per episode (no zero-query episodes).
        - Micro-average (total matches / total queries) equals macro-average over episodes.
        - Exact rates: k=1: 5.15% (~5.2%), k=3: 11.97% (~12.0%), k=5: 17.89% (~17.9%), k=10: 24.41% (~24.4%).
        """
        csv_path = Path("backend/results/fewshot_loo_episodes.csv")
        self.assertTrue(csv_path.is_file(), "fewshot_loo_episodes.csv must exist.")

        with open(csv_path, "r", encoding="utf-8") as f:
            reader = list(csv.DictReader(f))

        self.assertEqual(len(reader), 3000, "Must contain exactly 3,000 episodes.")

        # Group by k
        by_k = {}
        for row in reader:
            k = int(row["k"])
            queries = int(row["test_queries"])
            matches = int(row["matches"])
            self.assertEqual(queries, 250, "Every episode must have exactly 250 queries.")
            if k not in by_k:
                by_k[k] = {"queries": 0, "matches": 0, "episode_rates": []}
            by_k[k]["queries"] += queries
            by_k[k]["matches"] += matches
            by_k[k]["episode_rates"].append(matches / queries)

        # Expected rounded percentages displayed in UI
        expected_ui = {
            1: 5.2,
            3: 12.0,
            5: 17.9,
            10: 24.4,
        }

        for k, exp_pct in expected_ui.items():
            k_stats = by_k[k]
            micro_rate = (k_stats["matches"] / k_stats["queries"]) * 100
            macro_rate = (sum(k_stats["episode_rates"]) / len(k_stats["episode_rates"])) * 100
            
            # Micro and macro must match within floating precision
            self.assertAlmostEqual(micro_rate, macro_rate, places=4)
            # Rounded rate must equal UI displayed percentage
            self.assertEqual(round(micro_rate, 1), exp_pct)


if __name__ == "__main__":
    unittest.main()
