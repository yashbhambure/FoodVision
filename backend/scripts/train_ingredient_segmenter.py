"""
backend/scripts/train_ingredient_segmenter.py
============================================
Reproducible training and validation pipeline for FoodSeg103 ingredient semantic segmentation.
Designed for execution on GPU environments (Google Colab / Kaggle A100/T4) and CPU export.

Dataset: FoodSeg103
- 7,118 images total (4,983 training images, 2,135 validation images).
- 104 semantic classes (Class 0: Background, Classes 1-103: FoodSeg103 ingredients).
- Loss: Combined Cross-Entropy + Soft Dice Loss.
- Metrics: mIoU, Dice coefficient, Per-Class Precision, Recall, and F1-Score.

Usage (Google Colab / Kaggle):
    python backend/scripts/train_ingredient_segmenter.py \
        --data-dir /path/to/FoodSeg103 \
        --epochs 30 \
        --batch-size 16 \
        --lr 5e-4 \
        --output-dir backend/checkpoints \
        --device cuda
"""

import argparse
import json
import logging
import os
from pathlib import Path
import time
from typing import Dict, List, Optional, Tuple

import numpy as np
from PIL import Image
import torch
import torch.nn as nn
import torch.nn.functional as F
from torch.utils.data import DataLoader, Dataset
import torchvision.transforms.functional as TF

import sys
ROOT_DIR = Path(__file__).resolve().parent.parent.parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from backend.models.ingredient_segmenter import FoodIngredientSegmenter, compute_file_sha256

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger("train_ingredient_segmenter")

NUM_CLASSES = 104
IMAGE_MEAN = [0.485, 0.456, 0.406]
IMAGE_STD = [0.229, 0.224, 0.225]


class FoodSeg103Dataset(Dataset):
    """
    Standard PyTorch Dataset for FoodSeg103 images and PNG semantic masks.
    Directory structure expected:
        data_dir/
            Images/
                img_dir/
                    train/
                        *.jpg
                    test/
                        *.jpg
                ann_dir/
                    train/
                        *.png
                    test/
                        *.png
    """

    def __init__(
        self,
        img_dir: Path,
        ann_dir: Path,
        img_size: int = 256,
        is_train: bool = True,
    ):
        self.img_dir = Path(img_dir)
        self.ann_dir = Path(ann_dir)
        self.img_size = img_size
        self.is_train = is_train

        # Scan images
        self.image_files: List[Path] = sorted(
            [p for p in self.img_dir.glob("*.jpg")] + [p for p in self.img_dir.glob("*.png")]
        )
        if not self.image_files:
            raise FileNotFoundError(f"No image files found in {self.img_dir}")

    def __len__(self) -> int:
        return len(self.image_files)

    def __getitem__(self, idx: int) -> Tuple[torch.Tensor, torch.Tensor]:
        img_path = self.image_files[idx]
        ann_path = self.ann_dir / (img_path.stem + ".png")

        image = Image.open(img_path).convert("RGB")
        if ann_path.is_file():
            mask = Image.open(ann_path)
        else:
            # Fallback blank background mask
            mask = Image.new("L", image.size, 0)

        # Joint transforms
        if self.is_train:
            # Random horizontal flip
            if torch.rand(1).item() > 0.5:
                image = TF.hflip(image)
                mask = TF.hflip(mask)

        # Resize
        image = TF.resize(image, [self.img_size, self.img_size], interpolation=TF.InterpolationMode.BILINEAR)
        mask = TF.resize(mask, [self.img_size, self.img_size], interpolation=TF.InterpolationMode.NEAREST)

        # To tensor & normalize
        img_tensor = TF.to_tensor(image)
        img_tensor = TF.normalize(img_tensor, mean=IMAGE_MEAN, std=IMAGE_STD)

        mask_np = np.array(mask, dtype=np.int64)
        # Clip any invalid index to background (0)
        mask_np[mask_np >= NUM_CLASSES] = 0
        mask_tensor = torch.from_numpy(mask_np)

        return img_tensor, mask_tensor


class CombinedCEDiceLoss(nn.Module):
    """Combined Cross-Entropy and Soft Dice Loss for segmentation."""

    def __init__(self, ce_weight: float = 0.6, dice_weight: float = 0.4, smooth: float = 1.0):
        super().__init__()
        self.ce_weight = ce_weight
        self.dice_weight = dice_weight
        self.smooth = smooth
        self.ce = nn.CrossEntropyLoss()

    def forward(self, logits: torch.Tensor, targets: torch.Tensor) -> torch.Tensor:
        ce_loss = self.ce(logits, targets)

        # Soft Dice Loss
        probs = F.softmax(logits, dim=1)
        targets_one_hot = F.one_hot(targets, num_classes=logits.shape[1]).permute(0, 3, 1, 2).float()

        dims = (0, 2, 3)
        intersection = torch.sum(probs * targets_one_hot, dims)
        cardinality = torch.sum(probs + targets_one_hot, dims)
        dice_score = (2.0 * intersection + self.smooth) / (cardinality + self.smooth)
        dice_loss = 1.0 - torch.mean(dice_score)

        return self.ce_weight * ce_loss + self.dice_weight * dice_loss


def compute_confusion_matrix(preds: np.ndarray, targets: np.ndarray, num_classes: int) -> np.ndarray:
    """Computes confusion matrix of shape (num_classes, num_classes)."""
    mask = (targets >= 0) & (targets < num_classes)
    return np.bincount(
        num_classes * targets[mask].astype(int) + preds[mask].astype(int),
        minlength=num_classes**2,
    ).reshape(num_classes, num_classes)


def evaluate_segmenter(
    model: nn.Module,
    val_loader: DataLoader,
    device: torch.device,
) -> Dict[str, float]:
    """Computes mIoU, Dice, per-class Precision, Recall, and F1 on validation split."""
    model.eval()
    total_conf_matrix = np.zeros((NUM_CLASSES, NUM_CLASSES), dtype=np.int64)

    with torch.no_grad():
        for images, masks in val_loader:
            images = images.to(device)
            masks = masks.numpy()

            logits = model(images)
            preds = torch.argmax(logits, dim=1).cpu().numpy()

            total_conf_matrix += compute_confusion_matrix(preds, masks, NUM_CLASSES)

    # Per-class metrics
    tp = np.diag(total_conf_matrix)
    fp = np.sum(total_conf_matrix, axis=0) - tp
    fn = np.sum(total_conf_matrix, axis=1) - tp

    union = tp + fp + fn
    ious = np.where(union > 0, tp / union, 0.0)
    dices = np.where((2 * tp + fp + fn) > 0, (2 * tp) / (2 * tp + fp + fn), 0.0)

    precisions = np.where((tp + fp) > 0, tp / (tp + fp), 0.0)
    recalls = np.where((tp + fn) > 0, tp / (tp + fn), 0.0)
    f1s = np.where((precisions + recalls) > 0, (2 * precisions * recalls) / (precisions + recalls), 0.0)

    # Active classes in evaluation split (present in ground truth)
    active_mask = np.sum(total_conf_matrix, axis=1) > 0
    mean_iou = float(np.mean(ious[active_mask])) if np.any(active_mask) else 0.0
    mean_dice = float(np.mean(dices[active_mask])) if np.any(active_mask) else 0.0
    mean_f1 = float(np.mean(f1s[active_mask])) if np.any(active_mask) else 0.0
    mean_precision = float(np.mean(precisions[active_mask])) if np.any(active_mask) else 0.0
    mean_recall = float(np.mean(recalls[active_mask])) if np.any(active_mask) else 0.0

    return {
        "mIoU": round(mean_iou, 4),
        "mean_dice": round(mean_dice, 4),
        "mean_f1": round(mean_f1, 4),
        "mean_precision": round(mean_precision, 4),
        "mean_recall": round(mean_recall, 4),
        "evaluated_classes": int(np.sum(active_mask)),
    }


def main():
    parser = argparse.ArgumentParser(description="FoodSeg103 Ingredient Segmentation Training Pipeline")
    parser.add_argument("--data-dir", type=str, required=True, help="Root directory of FoodSeg103 dataset")
    parser.add_argument("--epochs", type=int, default=30, help="Training epochs (default: 30)")
    parser.add_argument("--batch-size", type=int, default=16, help="Batch size (default: 16)")
    parser.add_argument("--lr", type=float, default=5e-4, help="Learning rate (default: 5e-4)")
    parser.add_argument("--img-size", type=int, default=256, help="Input resolution (default: 256)")
    parser.add_argument("--output-dir", type=str, default="backend/checkpoints", help="Output directory")
    parser.add_argument("--device", type=str, default="cuda" if torch.cuda.is_available() else "cpu")
    args = parser.parse_args()

    data_dir = Path(args.data_dir)
    train_img = data_dir / "Images" / "img_dir" / "train"
    train_ann = data_dir / "Images" / "ann_dir" / "train"
    val_img = data_dir / "Images" / "img_dir" / "test"
    val_ann = data_dir / "Images" / "ann_dir" / "test"

    logger.info("Initializing datasets from %s...", data_dir)
    train_ds = FoodSeg103Dataset(train_img, train_ann, img_size=args.img_size, is_train=True)
    val_ds = FoodSeg103Dataset(val_img, val_ann, img_size=args.img_size, is_train=False)

    train_loader = DataLoader(train_ds, batch_size=args.batch_size, shuffle=True, num_workers=2, pin_memory=True)
    val_loader = DataLoader(val_ds, batch_size=args.batch_size, shuffle=False, num_workers=2)

    device = torch.device(args.device)
    logger.info("Building MobileNetV3-Large + LR-ASPP on %s...", device)
    model = FoodIngredientSegmenter(num_classes=NUM_CLASSES)
    model.to(device)

    criterion = CombinedCEDiceLoss(ce_weight=0.6, dice_weight=0.4)
    optimizer = torch.optim.AdamW(model.parameters(), lr=args.lr, weight_decay=1e-4)
    scheduler = torch.optim.lr_scheduler.CosineAnnealingLR(optimizer, T_max=args.epochs)

    output_dir = Path(args.output_dir)
    output_dir.mkdir(parents=True, exist_ok=True)
    best_ckpt_path = output_dir / "ingredient_segmenter_v1.pth"

    best_mIoU = 0.0
    logger.info("Commencing training for %d epochs...", args.epochs)

    for epoch in range(1, args.epochs + 1):
        model.train()
        epoch_loss = 0.0
        t0 = time.time()

        for step, (images, masks) in enumerate(train_loader):
            images, masks = images.to(device), masks.to(device)
            optimizer.zero_grad()
            logits = model(images)
            loss = criterion(logits, masks)
            loss.backward()
            optimizer.step()
            epoch_loss += loss.item()

        scheduler.step()
        epoch_time = time.time() - t0
        avg_loss = epoch_loss / len(train_loader)

        # Validation
        val_metrics = evaluate_segmenter(model, val_loader, device)
        logger.info(
            "Epoch [%d/%d] (%.1fs) | Train Loss: %.4f | Val mIoU: %.4f | Val Dice: %.4f | Val F1: %.4f",
            epoch, args.epochs, epoch_time, avg_loss,
            val_metrics["mIoU"], val_metrics["mean_dice"], val_metrics["mean_f1"]
        )

        if val_metrics["mIoU"] > best_mIoU:
            best_mIoU = val_metrics["mIoU"]
            meta = {
                "dataset": "FoodSeg103",
                "num_classes": NUM_CLASSES,
                "architecture": "MobileNetV3-Large + LR-ASPP",
                "img_size": args.img_size,
                "best_epoch": epoch,
                "val_mIoU": best_mIoU,
                "val_dice": val_metrics["mean_dice"],
                "val_f1": val_metrics["mean_f1"],
                "val_precision": val_metrics["mean_precision"],
                "val_recall": val_metrics["mean_recall"],
                "timestamp": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
            }
            torch.save({"state_dict": model.state_dict(), "metadata": meta}, best_ckpt_path)
            logger.info("Saved new best checkpoint to %s (mIoU: %.4f)", best_ckpt_path, best_mIoU)

    logger.info("Training complete. Best checkpoint: %s (mIoU: %.4f)", best_ckpt_path, best_mIoU)


if __name__ == "__main__":
    main()

