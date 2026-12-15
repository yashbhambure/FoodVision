"""
backend/tests/test_dish_store.py
================================
Unit tests for DishStore:
- Limits: maximum 20 dishes, maximum 30 examples per dish
- Name sanitization: preserves safe names with HTML characters without crashing; disallows empty/control chars
- Incremental updates: adding examples one-by-one is mathematically equal to teaching them together
- Concurrency: thread lock protects simultaneous updates from losing data
- PATCH /api/dishes/{id}: rename and optional kcal estimate labeled "your estimate"
- Export and import: validates schema, limits, and checkpoint hash binding
- Invariant: NEVER persists photos (only 768-dim L2-normalized embeddings and running sums)
- Checkpoint SHA-256 mismatch: disabled with explicit explanation, never silently matched
"""

from concurrent.futures import ThreadPoolExecutor
import csv
import json
from pathlib import Path
import tempfile
import unittest
import numpy as np

from backend.dish_store import (
    DishStore,
    MAX_TAUGHT_DISHES,
    MAX_EXAMPLES_PER_DISH,
    sanitize_dish_name,
    l2_norm,
)
from backend.reliability import EXPECTED_CHECKPOINT_SHA256


class TestDishStore(unittest.TestCase):
    def setUp(self):
        self.tmp_dir = tempfile.TemporaryDirectory()
        self.data_path = Path(self.tmp_dir.name) / "test_dishes.json"
        self.store = DishStore(data_path=self.data_path)
        self.active_sha = EXPECTED_CHECKPOINT_SHA256

    def tearDown(self):
        self.tmp_dir.cleanup()

    def _random_emb(self):
        v = np.random.randn(768).astype(np.float32)
        return v / np.linalg.norm(v)

    def test_dish_name_with_html_characters(self):
        """
        Tests that dish names containing HTML characters are safely stored
        without crashing and preserved since frontend escapes on display.
        """
        names_to_test = [
            "<b>Grandma's</b> Meatloaf",
            "<script>alert('xss')</script> Dish",
            "Fish & Chips",
            "Mom's \"Secret\" Pasta <3",
        ]
        for name in names_to_test:
            sanitized = sanitize_dish_name(name)
            self.assertTrue(len(sanitized) > 0)
            res = self.store.teach_dish(
                name=name,
                new_embeddings=[self._random_emb()],
                active_checkpoint_sha256=self.active_sha,
            )
            self.assertEqual(res["name"], sanitized)
            dish = self.store.get_dish(res["id"])
            self.assertEqual(dish["name"], sanitized)
            self.store.clear()

        # Disallow empty or whitespace-only
        with self.assertRaises(ValueError):
            sanitize_dish_name("")
        with self.assertRaises(ValueError):
            sanitize_dish_name("   ")
        with self.assertRaises(ValueError):
            sanitize_dish_name("A" * 65)  # exceeds 64 chars

    def test_adding_examples_one_by_one_equals_teaching_together(self):
        """
        Verifies that adding examples one by one produces an identical prototype
        to teaching all examples together, via the running sum of normalized embeddings.
        """
        np.random.seed(42)
        embs = [self._random_emb() for _ in range(5)]

        # Dish A: Taught together in bulk
        dish_a = self.store.teach_dish(
            name="Bulk Dish",
            new_embeddings=embs,
            active_checkpoint_sha256=self.active_sha,
        )

        # Dish B: Taught one by one
        dish_b = self.store.teach_dish(
            name="Incremental Dish",
            new_embeddings=[embs[0]],
            active_checkpoint_sha256=self.active_sha,
        )
        for e in embs[1:]:
            dish_b = self.store.add_examples_to_dish(
                dish_id=dish_b["id"],
                new_embeddings=[e],
                active_checkpoint_sha256=self.active_sha,
            )

        data_a = self.store.get_dish(dish_a["id"])
        data_b = self.store.get_dish(dish_b["id"])

        self.assertEqual(data_a["example_count"], 5)
        self.assertEqual(data_b["example_count"], 5)

        # Running sums must match
        np.testing.assert_allclose(
            np.array(data_a["running_sum"]),
            np.array(data_b["running_sum"]),
            atol=1e-6,
            err_msg="Running sums differ between bulk and incremental addition!"
        )

        # Prototypes must match
        np.testing.assert_allclose(
            np.array(data_a["prototype"]),
            np.array(data_b["prototype"]),
            atol=1e-6,
            err_msg="Prototypes differ between bulk and incremental addition!"
        )

    def test_concurrent_read_modify_write_thread_lock(self):
        """
        Tests that concurrent requests from multiple threads cannot lose an update.
        Spawns 10 threads adding examples simultaneously to the same dish.
        """
        initial_dish = self.store.teach_dish(
            name="Concurrent Stew",
            new_embeddings=[self._random_emb()],
            active_checkpoint_sha256=self.active_sha,
        )
        dish_id = initial_dish["id"]

        def worker(_):
            emb = self._random_emb()
            self.store.add_examples_to_dish(
                dish_id=dish_id,
                new_embeddings=[emb],
                active_checkpoint_sha256=self.active_sha,
            )

        num_threads = 10
        with ThreadPoolExecutor(max_workers=num_threads) as executor:
            list(executor.map(worker, range(num_threads)))

        dish = self.store.get_dish(dish_id)
        # 1 initial + 10 threaded additions = 11 examples total, exactly!
        self.assertEqual(dish["example_count"], 11)

    def test_patch_dish(self):
        """Tests PATCH /api/dishes/{id} for rename and optional estimated calories."""
        dish = self.store.teach_dish(
            name="Original Pie",
            new_embeddings=[self._random_emb()],
            active_checkpoint_sha256=self.active_sha,
        )
        dish_id = dish["id"]

        patched = self.store.patch_dish(
            dish_id=dish_id,
            name="Grandma's Apple Tart",
            estimated_calories=380,
        )
        self.assertEqual(patched["name"], "Grandma's Apple Tart")
        self.assertEqual(patched["estimated_calories"], 380)
        self.assertEqual(patched["calories_label"], "your estimate")

        # Verify disk re-loadability
        dish_reloaded = self.store.get_dish(dish_id)
        self.assertEqual(dish_reloaded["name"], "Grandma's Apple Tart")
        self.assertEqual(dish_reloaded["estimated_calories"], 380)
        self.assertEqual(dish_reloaded["calories_label"], "your estimate")

    def test_export_and_import_dishes(self):
        """Tests export and import of dishes.json with schema and hash validation."""
        self.store.teach_dish(
            name="Export Dish 1",
            new_embeddings=[self._random_emb()],
            active_checkpoint_sha256=self.active_sha,
        )
        self.store.teach_dish(
            name="Export Dish 2",
            new_embeddings=[self._random_emb()],
            active_checkpoint_sha256=self.active_sha,
        )

        exported = self.store.export_dishes(self.active_sha)
        self.assertEqual(exported["checkpoint_sha256"], self.active_sha)
        self.assertEqual(exported["dish_count"], 2)
        self.assertEqual(len(exported["dishes"]), 2)

        # Import into fresh store
        tmp2 = tempfile.TemporaryDirectory()
        store2 = DishStore(data_path=Path(tmp2.name) / "imported.json")
        res = store2.import_dishes(exported, active_checkpoint_sha256=self.active_sha)
        self.assertTrue(res["success"])
        self.assertEqual(res["imported_count"], 2)
        self.assertEqual(len(store2.get_all_dishes(self.active_sha)), 2)

        # Mismatched checkpoint hash must be rejected
        with self.assertRaises(ValueError):
            store2.import_dishes(exported, active_checkpoint_sha256="wrong_hash_12345")

        # Import exceeding MAX_TAUGHT_DISHES (20) must be rejected
        overflow_dishes = {
            "checkpoint_sha256": self.active_sha,
            "dishes": [
                {
                    "id": f"dish_{i}",
                    "name": f"Dish {i}",
                    "example_count": 1,
                    "prototype": self._random_emb().tolist(),
                }
                for i in range(MAX_TAUGHT_DISHES + 1)
            ]
        }
        with self.assertRaises(ValueError) as ctx:
            store2.import_dishes(overflow_dishes, active_checkpoint_sha256=self.active_sha)
        self.assertIn(f"exceeding limit of {MAX_TAUGHT_DISHES}", str(ctx.exception))

        tmp2.cleanup()

    def test_dish_capacity_limit_20(self):
        """Asserts that adding more than 20 dishes is blocked."""
        for i in range(MAX_TAUGHT_DISHES):
            self.store.teach_dish(
                name=f"Custom Dish {i+1}",
                new_embeddings=[self._random_emb()],
                active_checkpoint_sha256=self.active_sha,
            )

        with self.assertRaises(ValueError) as ctx:
            self.store.teach_dish(
                name="Custom Dish 21",
                new_embeddings=[self._random_emb()],
                active_checkpoint_sha256=self.active_sha,
            )
        self.assertIn("Limit of 20", str(ctx.exception))

    def test_example_limit_30_per_dish(self):
        """Asserts that adding more than 30 examples to a dish is blocked."""
        # Initial 20 examples
        dish = self.store.teach_dish(
            name="Many Examples Dish",
            new_embeddings=[self._random_emb() for _ in range(20)],
            active_checkpoint_sha256=self.active_sha,
        )
        dish_id = dish["id"]

        # Add 10 more (total 30) -> OK
        dish = self.store.add_examples_to_dish(
            dish_id=dish_id,
            new_embeddings=[self._random_emb() for _ in range(10)],
            active_checkpoint_sha256=self.active_sha,
        )
        self.assertEqual(dish["example_count"], 30)

        # Adding 1 more (total 31) -> ValueError
        with self.assertRaises(ValueError) as ctx:
            self.store.add_examples_to_dish(
                dish_id=dish_id,
                new_embeddings=[self._random_emb()],
                active_checkpoint_sha256=self.active_sha,
            )
        self.assertIn("exceed maximum of 30", str(ctx.exception))

    def test_no_photos_persisted(self):
        """Asserts that raw photos are never written to disk; only embeddings and sums."""
        self.store.teach_dish(
            name="Embedding Only Dish",
            new_embeddings=[self._random_emb()],
            active_checkpoint_sha256=self.active_sha,
        )

        with open(self.data_path, "r", encoding="utf-8") as f:
            data = json.load(f)
        dish = list(data["dishes"].values())[0]
        self.assertIn("running_sum", dish)
        self.assertIn("prototype", dish)
        self.assertNotIn("image", dish)
        self.assertNotIn("photo", dish)
        self.assertNotIn("base64", dish)
        self.assertEqual(len(dish["running_sum"]), 768)
        self.assertEqual(len(dish["prototype"]), 768)

    def test_hash_mismatch_behavior(self):
        """Asserts that a dish created with a different checkpoint SHA-256 is disabled."""
        old_hash = "deadbeef1234567890abcdef1234567890abcdef1234567890abcdef12345678"
        self.store.teach_dish(
            name="Old Model Dish",
            new_embeddings=[self._random_emb()],
            active_checkpoint_sha256=old_hash,
        )

        dishes = self.store.get_all_dishes(active_checkpoint_sha256=self.active_sha)
        self.assertEqual(len(dishes), 1)
        dish = dishes[0]
        self.assertFalse(dish["is_active"])
        self.assertEqual(dish["status_message"], "created with a different model, teach it again")

        match = self.store.match_query(
            query_embedding=self._random_emb(),
            base_top1_conf=0.20,
            active_checkpoint_sha256=self.active_sha,
        )
        self.assertIsNone(match, "Mismatched hash dish must NEVER be matched.")

    def test_lookalike_certification_all_12_pairs_and_k(self):
        """
        Validates that pair-level risk disclosures generated by DishStore
        match scratch/lookalike_certification_full.csv across all 12 pairs and all k=1..10.
        """
        csv_path = Path("scratch/lookalike_certification_full.csv")
        self.assertTrue(csv_path.is_file(), "Certification CSV must exist.")

        # Read CSV rows
        with open(csv_path, "r", encoding="utf-8") as f:
            reader = list(csv.DictReader(f))

        self.assertEqual(len(reader), 120, "Must contain exactly 120 rows (12 pairs x 10 k).")

        for row in reader:
            pair = row["pair"]
            cls_a, cls_b = [p.strip() for p in pair.split("<->")]
            k = int(row["k"])
            tot_h = int(row["total_hijacks"])
            tot_n = int(row["total_trials"])
            tot_rate = float(row["total_rate_pct"].rstrip("%"))

            # Determine taught class that has the other as top distinct neighbor
            taught_cls, known_cls = cls_a, cls_b
            if pair == "chocolate_mousse <-> tiramisu":
                taught_cls, known_cls = "tiramisu", "chocolate_mousse"
            elif pair == "prime_rib <-> steak":
                taught_cls, known_cls = "prime_rib", "steak"

            # Prototype for taught_cls from known prototypes
            idx_t = self.store._known_classes.index(taught_cls)
            proto_t = self.store._known_prototypes[idx_t]

            nearest, risk_note = self.store.get_nearest_known_dishes(
                proto_t, top_k=3, example_count=k, taught_dish_name=taught_cls
            )

            # Check format and exact figures
            expected_prefix = f"In tests with {k} photos, {tot_h} of {tot_n:,} {known_cls.replace('_', ' ')} photos were claimed by a new {taught_cls.replace('_', ' ')} dish ({tot_rate:.1f}%"
            self.assertIn(
                expected_prefix,
                risk_note,
                f"Mismatch for pair {pair} at k={k}: got '{risk_note}'",
            )
            self.assertIn("95% CI", risk_note)

        # Unmeasured pair disclosure
        random_emb = self._random_emb()
        _, unmeasured_note = self.store.get_nearest_known_dishes(
            random_emb, top_k=3, example_count=5, taught_dish_name="Grandma's Secret Recipe"
        )
        self.assertIn("no pair-level measurement", unmeasured_note)

        # k > 10 uses k=10 row and states so
        idx_steak = self.store._known_classes.index("steak")
        proto_steak = self.store._known_prototypes[idx_steak]
        _, k15_note = self.store.get_nearest_known_dishes(
            proto_steak, top_k=3, example_count=15, taught_dish_name="steak"
        )
        self.assertIn("using k = 10 row for k above 10", k15_note)
        self.assertIn("494 of 5,000", k15_note)


if __name__ == "__main__":
    unittest.main()
