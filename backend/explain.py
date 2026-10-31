"""
backend/explain.py
==================
Authoritative, single-source-of-truth Grad-CAM saliency extraction and evaluation engine.
Used identically across /api/explain and offline evaluation scripts (eval_explain.py).

Features:
- Thread-safe Grad-CAM generation with dedicated lock isolation
- Zero parameter-gradient accumulation via torch.autograd.grad()
- Strict forward hook cleanup in try/finally blocks
- Thread-ID filtering to prevent concurrent forward inference interference
- Comprehensive masking support: top, least-influential, and random cells with zero/blur modes
"""

import threading
from typing import Optional, Tuple
import numpy as np
import torch
import torch.nn as nn
import torch.nn.functional as F
import torchvision.transforms.functional as TF

# Dedicated lock for explainability calculations to serialize forward-hook attachments
# and prevent state corruption between concurrent explain requests.
# Regular inference (/api/predict) does NOT acquire this lock.
_explain_lock = threading.Lock()


def compute_gradcam(
    model: nn.Module,
    x: torch.Tensor,
    target_class_idx: int,
    layer_name: str = "features[7]",
) -> np.ndarray:
    """
    Computes 2D Grad-CAM saliency heatmap for the specified target layer.
    
    Args:
        model: Loaded PyTorch classification model (e.g. ConvNeXt-Tiny).
        x: Preprocessed input tensor of shape (1, 3, 224, 224).
        target_class_idx: Class index to explain (typically argmax of prediction).
        layer_name: Target layer, either "features[7]" (7x7) or "features[5]" (14x14).
        
    Returns:
        2D numpy array of float32 values in range [0.0, 1.0] representing
        the spatial importance of each feature grid cell.
    """
    model.eval()

    if layer_name == "features[7]":
        target_layer = model.features[7]
    elif layer_name == "features[5]":
        target_layer = model.features[5]
    else:
        raise ValueError(f"Unsupported layer '{layer_name}'. Supported: 'features[7]', 'features[5]'")

    activations = None
    owner_thread_id = threading.get_ident()

    def f_hook(module, inp, out):
        nonlocal activations
        # Filter to ensure only this thread's forward pass captures activations,
        # protecting against any concurrent prediction passes.
        if threading.get_ident() == owner_thread_id:
            activations = out

    with _explain_lock:
        h_f = target_layer.register_forward_hook(f_hook)
        try:
            with torch.enable_grad():
                x_in = x.clone().detach().requires_grad_(True)
                logits = model(x_in)
                score = logits[0, target_class_idx]
                
                if activations is None:
                    raise RuntimeError("Grad-CAM hook failed to capture forward activations.")
                
                # Compute gradient of score w.r.t layer activations directly.
                # Avoids parameter gradient accumulation (model.parameters() remain grad-free).
                gradients = torch.autograd.grad(
                    score,
                    activations,
                    retain_graph=False,
                    create_graph=False,
                )[0]
        finally:
            h_f.remove()
            model.zero_grad(set_to_none=True)

    if gradients is None:
        raise RuntimeError("Grad-CAM autograd failed to compute feature gradients.")

    # Spatial global average pooling of gradients -> weights: (C,)
    weights = torch.mean(gradients[0], dim=(1, 2))

    # Weighted linear combination of forward activation maps -> (H, W)
    cam = torch.zeros(activations.shape[2:], dtype=torch.float32, device=x.device)
    for c, w in enumerate(weights):
        cam += w * activations[0, c]

    # ReLU: keep only features with a positive influence on target class
    cam = F.relu(cam)
    cam_np = cam.detach().cpu().numpy()

    # Normalize to [0.0, 1.0]
    max_val = float(np.max(cam_np))
    if max_val > 0.0:
        cam_np = cam_np / max_val
    else:
        cam_np = np.zeros_like(cam_np)

    return cam_np.astype(np.float32)


def compute_gradcam_both(
    model: nn.Module,
    x: torch.Tensor,
    target_class_idx: int,
) -> Tuple[np.ndarray, np.ndarray]:
    """
    Computes Grad-CAM for both features[7] and features[5] in a single autograd pass.
    """
    model.eval()
    act_7 = None
    act_5 = None
    owner_thread_id = threading.get_ident()

    def f_hook_7(m, inp, out):
        nonlocal act_7
        if threading.get_ident() == owner_thread_id:
            act_7 = out

    def f_hook_5(m, inp, out):
        nonlocal act_5
        if threading.get_ident() == owner_thread_id:
            act_5 = out

    with _explain_lock:
        h_f7 = model.features[7].register_forward_hook(f_hook_7)
        h_f5 = model.features[5].register_forward_hook(f_hook_5)
        try:
            with torch.enable_grad():
                x_in = x.clone().detach().requires_grad_(True)
                logits = model(x_in)
                score = logits[0, target_class_idx]
                
                if act_7 is None or act_5 is None:
                    raise RuntimeError("Grad-CAM hooks failed to capture forward activations.")
                
                # Single joint autograd pass for both feature layers
                grad_7, grad_5 = torch.autograd.grad(
                    score,
                    (act_7, act_5),
                    retain_graph=False,
                    create_graph=False,
                )
        finally:
            h_f7.remove()
            h_f5.remove()
            model.zero_grad(set_to_none=True)

    # CAM 7
    w7 = torch.mean(grad_7[0], dim=(1, 2))
    cam7 = torch.zeros(act_7.shape[2:], dtype=torch.float32, device=x.device)
    for c, w in enumerate(w7):
        cam7 += w * act_7[0, c]
    cam7 = F.relu(cam7).detach().cpu().numpy()
    max7 = float(np.max(cam7))
    if max7 > 0:
        cam7 = cam7 / max7
    else:
        cam7 = np.zeros_like(cam7)

    # CAM 5
    w5 = torch.mean(grad_5[0], dim=(1, 2))
    cam5 = torch.zeros(act_5.shape[2:], dtype=torch.float32, device=x.device)
    for c, w in enumerate(w5):
        cam5 += w * act_5[0, c]
    cam5 = F.relu(cam5).detach().cpu().numpy()
    max5 = float(np.max(cam5))
    if max5 > 0:
        cam5 = cam5 / max5
    else:
        cam5 = np.zeros_like(cam5)

    return cam7.astype(np.float32), cam5.astype(np.float32)


def mask_cells_by_order(
    x: torch.Tensor,
    cam: np.ndarray,
    top_fraction: float = 0.20,
    least: bool = False,
    random_cells: bool = False,
    seed: Optional[int] = None,
    mask_mode: str = "zero",
) -> torch.Tensor:
    """
    Symmetric discrete feature-cell masking supporting Top, Least, and Random conditions
    across multiple masking modes (zero/mean replacement, blur replacement, black replacement).
    
    Args:
        x: Input image tensor (1, 3, 224, 224) normalized.
        cam: 2D numpy array of shape (H, W).
        top_fraction: Fraction of grid cells to mask (default 0.20 = 20%).
        least: If True, masks the least influential cells (bottom 20%).
        random_cells: If True, selects 20% random cells on the same spatial grid.
        seed: Random seed for deterministic tie-breaking or random cell selection.
        mask_mode: 'zero' (normalized 0.0 = dataset mean color),
                   'blur' (Gaussian blur replacement), or
                   'black' (true black pixels in normalized space).
                   
    Returns:
        Masked image tensor of shape (1, 3, 224, 224).
    """
    h, w = cam.shape
    total_cells = h * w
    num_to_mask = max(1, int(round(total_cells * top_fraction)))

    flat = cam.flatten()
    if random_cells:
        rng = np.random.RandomState(seed) if seed is not None else np.random.RandomState()
        order = rng.permutation(total_cells)
    elif least:
        if seed is not None:
            rng = np.random.RandomState(seed)
            jitter = rng.uniform(0.0, 1e-9, size=total_cells)
            order = np.argsort(flat + jitter)
        else:
            order = np.argsort(flat)
    else:
        if seed is not None:
            rng = np.random.RandomState(seed)
            jitter = rng.uniform(0.0, 1e-9, size=total_cells)
            order = np.argsort(flat - jitter)[::-1]
        else:
            order = np.argsort(flat)[::-1]  # highest first

    mask_flat = np.zeros(total_cells, dtype=bool)
    mask_flat[order[:num_to_mask]] = True
    mask_2d = mask_flat.reshape(h, w)

    mask_tensor = torch.from_numpy(mask_2d).unsqueeze(0).unsqueeze(0).float().to(x.device)
    mask_upsampled = F.interpolate(mask_tensor, size=(224, 224), mode="nearest")[0]
    mask_3ch = mask_upsampled.bool().repeat(3, 1, 1).unsqueeze(0)

    x_masked = x.clone()

    if mask_mode == "zero":
        x_masked[mask_3ch] = 0.0
    elif mask_mode == "blur":
        # Apply Gaussian blur kernel (kernel_size=21, sigma=10.0) across spatial dimensions
        x_blurred = TF.gaussian_blur(x, kernel_size=[21, 21], sigma=[10.0, 10.0])
        x_masked = torch.where(mask_3ch, x_blurred, x_masked)
    elif mask_mode == "black":
        mean = torch.tensor([0.485, 0.456, 0.406], device=x.device).view(1, 3, 1, 1)
        std = torch.tensor([0.229, 0.224, 0.225], device=x.device).view(1, 3, 1, 1)
        black_val = (0.0 - mean) / std
        x_masked = torch.where(mask_3ch, black_val, x_masked)
    else:
        raise ValueError(f"Unsupported mask_mode '{mask_mode}'. Supported: 'zero', 'blur', 'black'")

    return x_masked


def extract_connected_regions(
    cam: np.ndarray,
    threshold: float = 0.05,
    max_regions: int = 3,
) -> list[dict]:
    """
    Extracts up to max_regions 4-connected salient regions from a 2D Grad-CAM heatmap.
    Each region contains normalized bounding box [ymin, xmin, ymax, xmax], area share,
    location word from a 3x3 grid, and cell coordinates.
    """
    h, w = cam.shape
    visited = np.zeros((h, w), dtype=bool)
    regions = []

    for r in range(h):
        for c in range(w):
            if cam[r, c] >= threshold and not visited[r, c]:
                comp = []
                q = [(r, c)]
                visited[r, c] = True
                while q:
                    cr, cc = q.pop(0)
                    comp.append((cr, cc))
                    for dr, dc in [(-1, 0), (1, 0), (0, -1), (0, 1)]:
                        nr, nc = cr + dr, cc + dc
                        if 0 <= nr < h and 0 <= nc < w:
                            if cam[nr, nc] >= threshold and not visited[nr, nc]:
                                visited[nr, nc] = True
                                q.append((nr, nc))
                sum_inf = float(sum(cam[cr, cc] for cr, cc in comp))
                regions.append((sum_inf, comp))

    regions.sort(key=lambda item: item[0], reverse=True)

    # Fallback to highest single cell if no cells meet threshold
    if not regions:
        r_max, c_max = np.unravel_index(np.argmax(cam), cam.shape)
        regions = [(float(cam[r_max, c_max]), [(int(r_max), int(c_max))])]

    extracted = []
    for reg_id, (sum_inf, comp) in enumerate(regions[:max_regions], 1):
        cell_count = len(comp)
        area_share = cell_count / float(h * w)

        rmin = min(r for r, c in comp)
        rmax = max(r for r, c in comp)
        cmin = min(c for r, c in comp)
        cmax = max(c for r, c in comp)

        bbox = [
            round(rmin / float(h), 4),
            round(cmin / float(w), 4),
            round((rmax + 1) / float(h), 4),
            round((cmax + 1) / float(w), 4),
        ]

        # Centroid on 3x3 grid
        cr = sum(r for r, c in comp) / float(cell_count)
        cc = sum(c for r, c in comp) / float(cell_count)

        if cr < 2.33:
            v_word = "upper"
        elif cr > 4.66:
            v_word = "lower"
        else:
            v_word = "middle"

        if cc < 2.33:
            h_word = "left"
        elif cc > 4.66:
            h_word = "right"
        else:
            h_word = "center"

        if v_word == "middle" and h_word == "center":
            loc_word = "center"
        elif v_word == "middle":
            loc_word = f"{h_word}"
        elif h_word == "center":
            loc_word = f"{v_word} center"
        else:
            loc_word = f"{v_word} {h_word}"

        extracted.append({
            "id": reg_id,
            "cells": comp,
            "cell_count": cell_count,
            "area_share": round(area_share, 4),
            "area_percentage": f"{area_share * 100:.1f}%",
            "location_word": loc_word,
            "bbox": bbox,
            "sum_influence": round(sum_inf, 4),
        })

    return extracted


def classify_region_crop(
    model: nn.Module,
    x: torch.Tensor,
    bbox: list[float],
    classes: list[str],
) -> list[dict]:
    """
    Crops region bounding box from normalized image tensor x, resizes back to 224x224,
    and returns top 3 predictions with label 'region only; small crops are blurry after enlargement'.
    """
    _, _, H, W = x.shape
    r0 = int(round(bbox[0] * H))
    r1 = max(r0 + 1, int(round(bbox[2] * H)))
    c0 = int(round(bbox[1] * W))
    c1 = max(c0 + 1, int(round(bbox[3] * W)))

    crop = x[:, :, r0:r1, c0:c1]
    crop_resized = F.interpolate(crop, size=(224, 224), mode="bilinear", align_corners=False)

    with torch.no_grad():
        logits = model(crop_resized)
        probs = F.softmax(logits, dim=-1)[0]
        top3_vals, top3_idxs = torch.topk(probs, 3)

    results = []
    for rank, (val, idx) in enumerate(zip(top3_vals, top3_idxs), 1):
        c_idx = int(idx.item())
        c_prob = float(val.item())
        raw_name = classes[c_idx]
        pretty_name = raw_name.replace("_", " ").title()
        results.append({
            "rank": rank,
            "class_name": pretty_name,
            "raw_class": raw_name,
            "confidence": round(c_prob, 4),
            "percentage": f"{c_prob * 100:.1f}%",
        })

    return results


def mask_region_and_predict(
    model: nn.Module,
    x: torch.Tensor,
    region_cells: list[tuple[int, int]],
    target_class_idx: int,
    classes: list[str],
    original_confidence: float,
) -> dict:
    """
    Masks cells of top region with 0.0 in normalized space, performs forward pass,
    and calculates confidence drop and new top-3 predictions.
    """
    mask_flat = np.zeros(49, dtype=bool)
    for r, c in region_cells:
        mask_flat[r * 7 + c] = True
    mask_2d = mask_flat.reshape(7, 7)

    mask_tensor = torch.from_numpy(mask_2d).unsqueeze(0).unsqueeze(0).float().to(x.device)
    mask_upsampled = F.interpolate(mask_tensor, size=(224, 224), mode="nearest")[0]
    mask_3ch = mask_upsampled.bool().repeat(3, 1, 1).unsqueeze(0)

    x_masked = x.clone()
    x_masked[mask_3ch] = 0.0

    with torch.no_grad():
        logits = model(x_masked)
        probs = F.softmax(logits, dim=-1)[0]
        new_conf = float(probs[target_class_idx].item())
        new_pred_idx = int(torch.argmax(probs).item())
        top3_vals, top3_idxs = torch.topk(probs, 3)

    new_top3 = []
    for rank, (val, idx) in enumerate(zip(top3_vals, top3_idxs), 1):
        c_idx = int(idx.item())
        c_prob = float(val.item())
        raw_name = classes[c_idx]
        new_top3.append({
            "rank": rank,
            "class_name": raw_name.replace("_", " ").title(),
            "raw_class": raw_name,
            "confidence": round(c_prob, 4),
            "percentage": f"{c_prob * 100:.1f}%",
        })

    prob_drop = (original_confidence - new_conf) * 100.0
    orig_raw = classes[target_class_idx]

    return {
        "original_predicted_class": orig_raw.replace("_", " ").title(),
        "original_confidence": round(original_confidence, 4),
        "new_confidence": round(new_conf, 4),
        "probability_drop_pp": round(prob_drop, 2),
        "probability_drop_percentage": f"{prob_drop:+.1f} pp",
        "new_predicted_class": classes[new_pred_idx].replace("_", " ").title(),
        "is_prediction_flipped": bool(new_pred_idx != target_class_idx),
        "new_top3": new_top3,
    }


def compute_contrast_gradcam(
    model: nn.Module,
    x: torch.Tensor,
    target_class_idx: int,
    alt_class_idx: int,
) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """
    Computes separate Grad-CAM heatmaps for target and alternative classes,
    plus a ReLU differential contrast map: ReLU(CAM_target - CAM_alt).
    """
    cam_target = compute_gradcam(model, x, target_class_idx, layer_name="features[7]")
    cam_alt = compute_gradcam(model, x, alt_class_idx, layer_name="features[7]")

    diff = np.maximum(0.0, cam_target - cam_alt)
    max_d = float(np.max(diff))
    if max_d > 0.0:
        diff_norm = diff / max_d
    else:
        diff_norm = np.zeros_like(diff)

    return cam_target, cam_alt, diff_norm.astype(np.float32)

