"""
backend/scripts/evaluate_ingredient_segmenter.py
===============================================
Standalone evaluation tool for MobileNetV3-Large + LR-ASPP ingredient segmentation checkpoint.
Computes mIoU, Dice, per-class Precision, Recall, and F1-score on a validation split or sample folder.

Usage:
    python backend/scripts/evaluate_ingredient_segmenter.py \
        --checkpoint backend/checkpoints/ingredient_segmenter_v1.pth \
        --data-dir /path/to/FoodSeg103
"""

import argparse
import json
import logging
from pathlib import Path
import time
import torch
from torch.utils.data import DataLoader

import sys
ROOT_DIR = Path(__file__).resolve().parent.parent.parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from backend.models.ingredient_segmenter import build_ingredient_segmenter
from backend.scripts.train_ingredient_segmenter import FoodSeg103Dataset, evaluate_segmenter

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger("evaluate_ingredient_segmenter")


def main():
    parser = argparse.ArgumentParser(description="Evaluate Ingredient Segmentation Checkpoint")
    parser.add_argument("--checkpoint", type=str, required=True, help="Path to .pth checkpoint")
    parser.add_argument("--data-dir", type=str, required=True, help="FoodSeg103 dataset root directory")
    parser.add_argument("--img-size", type=int, default=256, help="Image resolution")
    parser.add_argument("--batch-size", type=int, default=16, help="Batch size")
    parser.add_argument("--device", type=str, default="cuda" if torch.cuda.is_available() else "cpu")
    args = parser.parse_args()

    data_dir = Path(args.data_dir)
    val_img = data_dir / "Images" / "img_dir" / "test"
    val_ann = data_dir / "Images" / "ann_dir" / "test"

    val_ds = FoodSeg103Dataset(val_img, val_ann, img_size=args.img_size, is_train=False)
    val_loader = DataLoader(val_ds, batch_size=args.batch_size, shuffle=False, num_workers=2)

    device = torch.device(args.device)
    logger.info("Loading model from %s on %s...", args.checkpoint, device)
    model, meta = build_ingredient_segmenter(num_classes=104, checkpoint_path=args.checkpoint, device=str(device))

    t0 = time.time()
    metrics = evaluate_segmenter(model, val_loader, device)
    total_time = time.time() - t0

    logger.info("Evaluation Complete in %.2fs (%.2f ms/sample)", total_time, (total_time / len(val_ds)) * 1000)
    print("\n--- INGREDIENT SEGMENTATION EVALUATION REPORT ---")
    print(f"Checkpoint: {args.checkpoint}")
    if meta:
        print(f"Checkpoint Metadata: {json.dumps(meta, indent=2)}")
    print(f"Mean IoU (mIoU):       {metrics['mIoU']:.4f}")
    print(f"Mean Dice Score:       {metrics['mean_dice']:.4f}")
    print(f"Mean Precision:        {metrics['mean_precision']:.4f}")
    print(f"Mean Recall:           {metrics['mean_recall']:.4f}")
    print(f"Mean F1 Score:         {metrics['mean_f1']:.4f}")
    print(f"Active Classes Tested: {metrics['evaluated_classes']} / 104")


if __name__ == "__main__":
    main()

