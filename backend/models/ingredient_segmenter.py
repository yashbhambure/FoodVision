"""
backend/models/ingredient_segmenter.py
======================================
Lightweight semantic segmentation architecture for FoodVision AI Ingredient Intelligence.
Utilizes MobileNetV3-Large backbone with Lite Reduced Atrous Spatial Pyramid Pooling (LR-ASPP)
optimized for low-latency CPU inference across 104 FoodSeg103 ingredient categories.

Model Specifications:
- Total Parameters: ~3.24M
- Classes: 104 (0: Background, 1..103: FoodSeg103 ingredient categories)
- Standard Input Resolution: 256x256 or 320x320
- Normalization: ImageNet Mean [0.485, 0.456, 0.406] and Std [0.229, 0.224, 0.225]
"""

import hashlib
from pathlib import Path
from typing import Any, Dict, Optional, Tuple

import torch
import torch.nn as nn
from torchvision.models.segmentation import LRASPP, lraspp_mobilenet_v3_large


class FoodIngredientSegmenter(nn.Module):
    """
    Lightweight semantic segmentation model wrapping MobileNetV3-Large + LR-ASPP.
    Predicts pixel-level class logits across 104 FoodSeg103 categories.
    """

    def __init__(self, num_classes: int = 104, pretrained_backbone: bool = True):
        super().__init__()
        self.num_classes = num_classes
        # Use torchvision's official LR-ASPP implementation
        self.model: LRASPP = lraspp_mobilenet_v3_large(
            num_classes=num_classes,
        )

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        """
        Forward pass.
        Args:
            x: Input image tensor of shape (B, 3, H, W).
        Returns:
            Logits tensor of shape (B, num_classes, H, W).
        """
        out = self.model(x)
        return out["out"]


def build_ingredient_segmenter(
    num_classes: int = 104,
    checkpoint_path: Optional[str] = None,
    device: str = "cpu",
) -> Tuple[FoodIngredientSegmenter, Optional[Dict[str, Any]]]:
    """
    Builds the FoodIngredientSegmenter and optionally loads weights from checkpoint.

    Args:
        num_classes: Number of semantic classes (104 for FoodSeg103).
        checkpoint_path: Path to PyTorch checkpoint (.pth).
        device: Target execution device ('cpu' or 'cuda').

    Returns:
        (model, checkpoint_metadata_dict)
    """
    model = FoodIngredientSegmenter(num_classes=num_classes)
    meta: Optional[Dict[str, Any]] = None

    if checkpoint_path and Path(checkpoint_path).is_file():
        ckpt = torch.load(checkpoint_path, map_location=device)
        if isinstance(ckpt, dict) and "state_dict" in ckpt:
            model.load_state_dict(ckpt["state_dict"])
            meta = ckpt.get("metadata", {})
        elif isinstance(ckpt, dict) and "model" in ckpt:
            model.load_state_dict(ckpt["model"])
            meta = ckpt.get("metadata", {})
        else:
            model.load_state_dict(ckpt)
            meta = {"checkpoint_type": "raw_state_dict"}

    model.to(device)
    model.eval()
    return model, meta


def compute_file_sha256(file_path: Path) -> str:
    """Computes SHA-256 hexadecimal hash of a file."""
    h = hashlib.sha256()
    with open(file_path, "rb") as f:
        while chunk := f.read(65536):
            h.update(chunk)
    return h.hexdigest()

