"""
backend/tests/test_validation_split.py
======================================
Scientific split verification test.
Asserts that the validation split reproduces train_kaggle_v2.py exactly:
- Reads meta/train.txt in file order
- Shuffled with random.Random(42)
- Takes first int(75,750 * 0.05) = 3,787 images
- Asserts exactly 3,787 images
- Asserts zero overlap with the 25,250 test split images.
"""

from pathlib import Path
import random
import unittest

from backend import config


class TestValidationSplitInvariants(unittest.TestCase):
    def test_validation_split_reproducibility(self):
        data_dir = config.ROOT_DIR / "data" / "food-101" / "food-101"
        meta_dir = data_dir / "meta"
        train_file = meta_dir / "train.txt"
        test_file = meta_dir / "test.txt"

        self.assertTrue(train_file.is_file(), f"Missing train.txt at {train_file}")
        self.assertTrue(test_file.is_file(), f"Missing test.txt at {test_file}")

        # 1. Read files
        train_lines = [l.strip() for l in train_file.read_text(encoding="utf-8").splitlines() if l.strip()]
        test_lines = [l.strip() for l in test_file.read_text(encoding="utf-8").splitlines() if l.strip()]

        self.assertEqual(len(train_lines), 75750, f"Expected 75,750 train lines, got {len(train_lines)}")
        self.assertEqual(len(test_lines), 25250, f"Expected 25,250 test lines, got {len(test_lines)}")

        # 2. Reproduce validation split logic from train_kaggle_v2.py
        all_train = list(train_lines)
        random.Random(42).shuffle(all_train)
        val_fraction = 0.05
        n_val = int(len(all_train) * val_fraction)
        val_items = all_train[:n_val]
        train_sub_items = all_train[n_val:]

        # 3. Assert count
        self.assertEqual(n_val, 3787)
        self.assertEqual(len(val_items), 3787)
        self.assertEqual(len(train_sub_items), 71963)

        # 4. Assert zero overlap with test split
        test_set = set(test_lines)
        val_set = set(val_items)
        overlap = val_set.intersection(test_set)
        self.assertEqual(
            len(overlap),
            0,
            f"Validation set contaminated with {len(overlap)} test set samples! Contaminants: {list(overlap)[:5]}",
        )


if __name__ == "__main__":
    unittest.main()
