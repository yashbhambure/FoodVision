"""
backend/tests/test_flowers_mat_parser.py
========================================
Unit test for standalone Python zlib/struct parsing of Flowers102 imagelabels.mat.
Verifies that the handwritten binary parser accurately decodes the MATLAB 5.0 file
without requiring scipy:
- Exactly 8,189 labels
- Exactly 102 distinct classes (indexed 1 through 102)
- Minimum class frequency is 40 images (Class 1)
- Maximum class frequency is 258 images (Class 51)
"""

from pathlib import Path
import struct
import unittest
import zlib

import numpy as np

from backend import config

_MAT_FILE = config.ROOT_DIR / "ood_datasets" / "flowers-102" / "imagelabels.mat"


def parse_flowers102_labels(mat_path: Path) -> np.ndarray:
    """Parses MATLAB 5.0 imagelabels.mat with standard library zlib and struct."""
    b = mat_path.read_bytes()
    dtype, nbytes = struct.unpack("<II", b[128:136])
    if dtype != 15:  # miCOMPRESSED
        raise ValueError(f"Expected compressed element (type 15), got {dtype}")
    decomp = zlib.decompress(b[136 : 136 + nbytes])
    # The uint8 array begins at byte offset 64 of the decompressed stream
    labels = np.frombuffer(decomp[64 : 64 + 8189], dtype=np.uint8)
    return labels


class TestFlowers102MatParser(unittest.TestCase):
    def test_flowers102_labels_integrity(self):
        if not _MAT_FILE.is_file():
            self.skipTest(f"Flowers102 imagelabels.mat not found at {_MAT_FILE}")

        labels = parse_flowers102_labels(_MAT_FILE)

        # 1. Total labels count
        self.assertEqual(len(labels), 8189, f"Expected 8,189 labels, got {len(labels)}")

        # 2. Number of unique classes
        unique_classes, counts = np.unique(labels, return_counts=True)
        self.assertEqual(len(unique_classes), 102, f"Expected 102 classes, got {len(unique_classes)}")
        self.assertEqual(int(unique_classes.min()), 1)
        self.assertEqual(int(unique_classes.max()), 102)

        # 3. Per-class frequency bounds
        self.assertEqual(int(counts.min()), 40, f"Expected min class frequency 40, got {counts.min()}")
        self.assertEqual(int(counts.max()), 258, f"Expected max class frequency 258, got {counts.max()}")


if __name__ == "__main__":
    unittest.main()
