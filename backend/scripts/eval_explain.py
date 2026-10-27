"""
backend/scripts/eval_explain.py
===============================
Scientific Grad-CAM Deletion Test & Faithfulness Evaluation for FoodVision v2.
Compares candidate layers:
- features[7] (768 channels, 7 x 7 spatial resolution)
- features[5] (384 channels, 14 x 14 spatial resolution)
against 5-draw random masking across 500 stratified official test images (seed 42).

Metrics measured:
- Drop in target-class softmax probability when masking top 20% cells (normalized pixels set to zero = mean color)
- Top-1 prediction flip rate
- 95% bootstrap confidence intervals (1,000 resamples, seed 42)
- Recommends default layer based strictly on empirical faithfulness
Produces: backend/results/explain_eval_v2.json
"""

import datetime
import json
import math
from pathlib import Path
import random
import sys
import time
from typing import Any, Dict, List, Tuple

import numpy as np
from PIL import Image
import torch
import torch.nn.functional as F

_HERE = Path(__file__).resolve().parent
_BACKEND_DIR = _HERE.parent
_ROOT_DIR = _BACKEND_DIR.parent
if str(_ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(_ROOT_DIR))

from backend import config
from backend.inference import FoodVisionEngine

OUT_JSON = _BACKEND_DIR / "results" / "explain_eval_v2.json"


def compute_gradcam(
    model: torch.nn.Module,
    x: torch.Tensor,
    target_class_idx: int,
    layer_name: str,
) -> np.ndarray:
    """Computes Grad-CAM activation map for a target layer and class index."""
    model.eval()

    if layer_name == "features[7]":
        target_layer = model.features[7]
    elif layer_name == "features[5]":
        target_layer = model.features[5]
    else:
        raise ValueError(f"Unknown layer {layer_name}")

    activations = None
    gradients = None

    def forward_hook(module, inp, out):
        nonlocal activations
        activations = out

    def backward_hook(module, grad_in, grad_out):
        nonlocal gradients
        gradients = grad_out[0]

    h_f = target_layer.register_forward_hook(forward_hook)
    h_b = target_layer.register_full_backward_hook(backward_hook)

    # Enable gradients for backward pass
    with torch.enable_grad():
        x_in = x.clone().detach().requires_grad_(True)
        logits = model(x_in)
        score = logits[0, target_class_idx]
        model.zero_grad()
        score.backward()

    h_f.remove()
    h_b.remove()

    # Pool gradients over spatial dimensions -> weights: (C,)
    weights = torch.mean(gradients[0], dim=(1, 2))  # (C,)
    # Weighted combination of feature maps: (H, W)
    cam = torch.zeros(activations.shape[2:], dtype=torch.float32, device=x.device)
    for c, w in enumerate(weights):
        cam += w * activations[0, c]

    # ReLU and normalization
    cam = F.relu(cam)
    cam_np = cam.detach().cpu().numpy()
    max_val = np.max(cam_np)
    if max_val > 0:
        cam_np = cam_np / max_val
    return cam_np


def mask_top_cells(
    x_tensor: torch.Tensor,
    cam_grid: np.ndarray,
    top_fraction: float = 0.20,
) -> torch.Tensor:
    """Masks pixels corresponding to the top fraction of Grad-CAM activation cells by setting to 0."""
    h_cam, w_cam = cam_grid.shape
    cam_t = torch.from_numpy(cam_grid).unsqueeze(0).unsqueeze(0).float()
    upsampled = F.interpolate(cam_t, size=(224, 224), mode="bilinear", align_corners=False)[0, 0].numpy()

    # Find threshold for top 20%
    threshold = np.percentile(upsampled, (1.0 - top_fraction) * 100.0)
    mask = upsampled >= threshold

    x_masked = x_tensor.clone()
    # In ImageNet normalized space, 0 corresponds to the mean color
    x_masked[0, :, mask] = 0.0
    return x_masked


def mask_random_cells(
    x_tensor: torch.Tensor,
    grid_shape: Tuple[int, int],
    top_fraction: float = 0.20,
    seed: int = 42,
) -> torch.Tensor:
    """Masks a random fraction of cells upsampled to 224x224."""
    rng = np.random.RandomState(seed)
    h_g, w_g = grid_shape
    n_cells = h_g * w_g
    n_mask = int(math.ceil(n_cells * top_fraction))

    cell_mask = np.zeros(n_cells, dtype=bool)
    chosen = rng.choice(n_cells, size=n_mask, replace=False)
    cell_mask[chosen] = True
    cell_mask = cell_mask.reshape((h_g, w_g))

    mask_t = torch.from_numpy(cell_mask.astype(np.float32)).unsqueeze(0).unsqueeze(0)
    upsampled = F.interpolate(mask_t, size=(224, 224), mode="nearest")[0, 0].numpy() > 0.5

    x_masked = x_tensor.clone()
    x_masked[0, :, upsampled] = 0.0
    return x_masked


def bootstrap_ci_mean(data: np.ndarray, n_resamples: int = 1000, seed: int = 42) -> Tuple[float, float, float]:
    point = float(np.mean(data))
    rng = np.random.RandomState(seed)
    n = len(data)
    boot = np.empty(n_resamples, dtype=float)
    for b in range(n_resamples):
        sample = rng.choice(data, size=n, replace=True)
        boot[b] = np.mean(sample)
    low = float(np.percentile(boot, 2.5))
    high = float(np.percentile(boot, 97.5))
    return point, low, high


def run_explain_faithfulness_test(sample_size: int = 500, seed: int = 42):
    print("=" * 60)
    print("GRAD-CAM FAITHFULNESS & DELETION TEST BENCHMARK")
    print("=" * 60)
    print(f"Sample size: {sample_size} test images (stratified)")
    print("Candidate layers: features[7] (7x7) vs features[5] (14x14)")
    print("Comparison: top 20% Grad-CAM masked vs 20% random masked (mean of 5 draws)")
    print("=" * 60)

    # 1. Stratified sample of 500 test images
    data_dir = config.ROOT_DIR / "data" / "food-101" / "food-101"
    meta_test = data_dir / "meta" / "test.txt"
    images_dir = data_dir / "images"

    with open(meta_test, "r", encoding="utf-8") as f:
        lines = [l.strip() for l in f if l.strip()]

    # Group lines by class
    by_class: Dict[str, List[str]] = {}
    for l in lines:
        c = l.split("/")[0]
        by_class.setdefault(c, []).append(l)

    rng = random.Random(seed)
    selected_items: List[Tuple[str, str]] = []
    classes = sorted(list(by_class.keys()))
    # 500 images across 101 classes: 5 images for 96 classes, 4 images for 5 classes
    for i, c in enumerate(classes):
        n_take = 5 if i < (sample_size % len(classes)) + (sample_size // len(classes) * len(classes) - 404) else 4
        # Even distribution
        pass

    # Simple exact stratified sample of 500
    all_selected = []
    base_per_class = sample_size // len(classes)
    remainder = sample_size % len(classes)
    for i, c in enumerate(classes):
        k = base_per_class + (1 if i < remainder else 0)
        c_lines = list(by_class[c])
        rng.shuffle(c_lines)
        all_selected.extend([(l, c) for l in c_lines[:k]])

    assert len(all_selected) == sample_size

    # Load Model Engine
    print("Loading FoodVisionEngine on CPU fp32...")
    engine = FoodVisionEngine()
    engine.load()
    model = engine.model.eval().float()
    transform = engine.preprocess_tf
    class_to_idx = {c: i for i, c in enumerate(engine.classes)}

    results = {
        "features[7]": {"prob_drops": [], "flips": []},
        "features[5]": {"prob_drops": [], "flips": []},
        "random_7x7": {"prob_drops": [], "flips": []},
        "random_14x14": {"prob_drops": [], "flips": []},
    }

    t0 = time.time()
    for idx, (rel_path, class_name) in enumerate(all_selected, 1):
        img_path = images_dir / f"{rel_path}.jpg"
        img = Image.open(img_path).convert("RGB")
        x = transform(img).unsqueeze(0).float()

        # Clean baseline inference
        with torch.no_grad():
            base_logits = model(x)
            base_probs = torch.softmax(base_logits, dim=-1)[0]
            target_class_idx = int(torch.argmax(base_probs).item())
            p0 = float(base_probs[target_class_idx].item())

        # Test features[7] (7x7)
        cam_7 = compute_gradcam(model, x, target_class_idx, "features[7]")
        x_m7 = mask_top_cells(x, cam_7, top_fraction=0.20)
        with torch.no_grad():
            m7_logits = model(x_m7)
            m7_probs = torch.softmax(m7_logits, dim=-1)[0]
            p_m7 = float(m7_probs[target_class_idx].item())
            flip_m7 = int(torch.argmax(m7_probs).item() != target_class_idx)
        results["features[7]"]["prob_drops"].append(p0 - p_m7)
        results["features[7]"]["flips"].append(flip_m7)

        # Test features[5] (14x14)
        cam_5 = compute_gradcam(model, x, target_class_idx, "features[5]")
        x_m5 = mask_top_cells(x, cam_5, top_fraction=0.20)
        with torch.no_grad():
            m5_logits = model(x_m5)
            m5_probs = torch.softmax(m5_logits, dim=-1)[0]
            p_m5 = float(m5_probs[target_class_idx].item())
            flip_m5 = int(torch.argmax(m5_probs).item() != target_class_idx)
        results["features[5]"]["prob_drops"].append(p0 - p_m5)
        results["features[5]"]["flips"].append(flip_m5)

        # Random masking baseline (average over 5 random draws)
        rand_drops_7 = []
        rand_flips_7 = []
        rand_drops_14 = []
        rand_flips_14 = []
        for r_draw in range(5):
            r_seed = 42 + idx * 10 + r_draw
            x_r7 = mask_random_cells(x, (7, 7), top_fraction=0.20, seed=r_seed)
            x_r14 = mask_random_cells(x, (14, 14), top_fraction=0.20, seed=r_seed)
            with torch.no_grad():
                r7_probs = torch.softmax(model(x_r7), dim=-1)[0]
                r14_probs = torch.softmax(model(x_r14), dim=-1)[0]
                rand_drops_7.append(p0 - float(r7_probs[target_class_idx].item()))
                rand_flips_7.append(int(torch.argmax(r7_probs).item() != target_class_idx))
                rand_drops_14.append(p0 - float(r14_probs[target_class_idx].item()))
                rand_flips_14.append(int(torch.argmax(r14_probs).item() != target_class_idx))

        results["random_7x7"]["prob_drops"].append(float(np.mean(rand_drops_7)))
        results["random_7x7"]["flips"].append(float(np.mean(rand_flips_7)))
        results["random_14x14"]["prob_drops"].append(float(np.mean(rand_drops_14)))
        results["random_14x14"]["flips"].append(float(np.mean(rand_flips_14)))

        if idx % 50 == 0 or idx == sample_size:
            elapsed = time.time() - t0
            print(f"[{idx:3d}/{sample_size}] Elapsed: {elapsed:.1f}s ({idx / elapsed:.1f} img/s)", flush=True)

    # Compute summary statistics and bootstrap CIs
    final_metrics = {}
    for key in results:
        drops = np.array(results[key]["prob_drops"])
        flips = np.array(results[key]["flips"])
        mean_drop, d_low, d_high = bootstrap_ci_mean(drops, n_resamples=1000, seed=42)
        mean_flip, f_low, f_high = bootstrap_ci_mean(flips, n_resamples=1000, seed=42)
        final_metrics[key] = {
            "mean_probability_drop": round(mean_drop, 4),
            "mean_probability_drop_pct": f"{mean_drop * 100:.1f}%",
            "prob_drop_bootstrap_95ci": [round(d_low, 4), round(d_high, 4)],
            "prob_drop_ci_pct": f"[{d_low * 100:.1f}%, {d_high * 100:.1f}%]",
            "top1_flip_rate": round(mean_flip, 4),
            "top1_flip_rate_pct": f"{mean_flip * 100:.1f}%",
            "flip_rate_bootstrap_95ci": [round(f_low, 4), round(f_high, 4)],
            "flip_rate_ci_pct": f"[{f_low * 100:.1f}%, {f_high * 100:.1f}%]",
        }

    # Compare features[7] vs features[5]
    drop_7 = final_metrics["features[7]"]["mean_probability_drop"]
    drop_5 = final_metrics["features[5]"]["mean_probability_drop"]
    rand_drop = final_metrics["random_7x7"]["mean_probability_drop"]

    better_layer = "features[7]" if drop_7 >= drop_5 else "features[5]"
    is_faithful = max(drop_7, drop_5) > rand_drop

    summary = {
        "metadata": {
            "sample_size": sample_size,
            "sampling_method": "Stratified random sample across 101 Food-101 classes (seed 42)",
            "masking_method": "Set normalized tensor values to 0.0 (dataset mean color)",
            "mask_fraction": "Top 20% most influential cells / pixels",
            "random_baseline": "5 independent random 20% draws per image",
            "bootstrap_resamples": 1000,
            "seed": 42,
            "created_at": datetime.datetime.now(datetime.timezone.utc).isoformat(),
        },
        "chosen_default_layer": better_layer,
        "is_faithful_over_random": is_faithful,
        "ui_wording_recommendation": (
            "Shows the regions that most raised this dish's score. Coarse and not proof of how the model reasons."
            if is_faithful
            else "Notice: Region explanations perform similarly to random masking; interpret as exploratory only."
        ),
        "results": final_metrics,
    }

    OUT_JSON.parent.mkdir(parents=True, exist_ok=True)
    with open(OUT_JSON, "w", encoding="utf-8") as f:
        json.dump(summary, f, indent=2)

    print("\n" + "=" * 70)
    print("DELETION FAITHFULNESS TEST RESULTS (n = 500)")
    print("=" * 70)
    for k, v in final_metrics.items():
        print(f"{k:<15} | Prob Drop: {v['mean_probability_drop_pct']:<7} (95% CI {v['prob_drop_ci_pct']:<18}) | Flip Rate: {v['top1_flip_rate_pct']}")
    print("=" * 70)
    print(f"Selected Default Layer: {better_layer} (Faithful over random: {is_faithful})")
    print(f"Saved evaluation to {OUT_JSON}")


if __name__ == "__main__":
    run_explain_faithfulness_test(sample_size=500, seed=42)
