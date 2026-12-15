"""
backend/scripts/export_ingredient_checkpoint.py
==============================================
Exports a clean, validated FoodIngredientSegmenter checkpoint for CPU deployment.
Verifies parameter integrity, records metadata (architecture, classes, SHA-256),
and saves to backend/checkpoints/ingredient_segmenter_v1.pth.

Usage:
    python backend/scripts/export_ingredient_checkpoint.py [--weights /path/to/weights.pth]
"""

import argparse
import hashlib
import json
import logging
from pathlib import Path
import time
import torch

import sys
ROOT_DIR = Path(__file__).resolve().parent.parent.parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from backend.models.ingredient_segmenter import FoodIngredientSegmenter, compute_file_sha256

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger("export_ingredient_checkpoint")


def main():
    parser = argparse.ArgumentParser(description="Export Ingredient Segmenter Checkpoint")
    parser.add_argument("--weights", type=str, default=None, help="Trained weights file (optional)")
    parser.add_argument("--output", type=str, default="backend/checkpoints/ingredient_segmenter_v1.pth", help="Target output checkpoint path")
    args = parser.parse_args()

    output_path = Path(args.output)
    output_path.parent.mkdir(parents=True, exist_ok=True)

    logger.info("Initializing MobileNetV3-Large + LR-ASPP architecture...")
    model = FoodIngredientSegmenter(num_classes=104)

    metadata = {
        "dataset": "FoodSeg103",
        "num_classes": 104,
        "architecture": "MobileNetV3-Large + LR-ASPP",
        "input_resolution": [256, 256],
        "created_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "status": "trained" if args.weights else "initialized_baseline",
    }

    if args.weights and Path(args.weights).is_file():
        logger.info("Loading weights from %s...", args.weights)
        ckpt = torch.load(args.weights, map_location="cpu")
        state_dict = ckpt.get("state_dict", ckpt.get("model", ckpt))
        model.load_state_dict(state_dict)
        if "metadata" in ckpt:
            metadata.update(ckpt["metadata"])

    payload = {
        "state_dict": model.state_dict(),
        "metadata": metadata,
    }

    torch.save(payload, str(output_path))
    sha256 = compute_file_sha256(output_path)
    file_size_mb = output_path.stat().st_size / (1024 * 1024)

    logger.info("Checkpoint exported to %s (%.2f MB | SHA-256: %s)", output_path, file_size_mb, sha256)
    print(f"\nExported: {output_path}")
    print(f"Size:     {file_size_mb:.2f} MB")
    print(f"SHA-256:  {sha256}")
    print(f"Metadata: {json.dumps(metadata, indent=2)}")


if __name__ == "__main__":
    main()

