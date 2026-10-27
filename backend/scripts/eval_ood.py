"""
backend/scripts/eval_ood.py
===========================
Scientific Out-Of-Distribution (OOD) / Unfamiliar Photo Detection Benchmark.
Compares:
- Maximum Softmax Probability (MSP)
- Maximum Logit (Max Logit)
- Energy Score: S_Energy(x) = LogSumExp(logits)
Sign convention: Higher means MORE FAMILIAR (in-distribution) across all three metrics.

Datasets:
- In-Distribution (ID): Food-101 test split (n=25,250) and validation split (n=3,787).
- Out-of-Distribution (OOD):
    (a) Flowers102: Seeded subset of 20 classes x 30 images = 600 images (seed 42).
    (b) DTD (Textures): Seeded subset of 20 classes x 30 images = 600 images (seed 42).

Operating Threshold:
- Set strictly at the 5th percentile of the ID validation scores (95% ID TPR).
- Measures AUROC with 1,000 bootstrap resamples (seed 42).
- Measures % OOD rejected at the 95% ID validation operating point with Wilson 95% CI.
Produces: backend/results/ood_v2.json
"""

import datetime
import json
import math
from pathlib import Path
import random
import struct
import sys
import time
from typing import Any, Dict, List, Tuple
import zlib

import numpy as np
from PIL import Image
import torch

_HERE = Path(__file__).resolve().parent
_BACKEND_DIR = _HERE.parent
_ROOT_DIR = _BACKEND_DIR.parent
if str(_ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(_ROOT_DIR))

from backend import config
from backend.inference import FoodVisionEngine

FEATURES_DIR = _BACKEND_DIR / "results" / "features_v2"
OOD_DIR = _ROOT_DIR / "ood_datasets"
OUT_JSON = _BACKEND_DIR / "results" / "ood_v2.json"


def wilson_score_interval(successes: int, total: int) -> Tuple[float, float]:
    if total == 0:
        return 0.0, 0.0
    z = 1.959963984540054
    p = successes / total
    denom = 1.0 + (z**2) / total
    centre = (p + (z**2) / (2.0 * total)) / denom
    spread = (z * math.sqrt((p * (1.0 - p) + (z**2) / (4.0 * total)) / total)) / denom
    return max(0.0, centre - spread), min(1.0, centre + spread)


def compute_auroc(id_scores: np.ndarray, ood_scores: np.ndarray) -> float:
    """Computes exact Area Under the ROC Curve (Mann-Whitney U statistic equivalent)."""
    n_id = len(id_scores)
    n_ood = len(ood_scores)
    if n_id == 0 or n_ood == 0:
        return 0.5

    # Concat scores and true binary labels (1 for ID, 0 for OOD)
    scores = np.concatenate([id_scores, ood_scores])
    labels = np.concatenate([np.ones(n_id, dtype=int), np.zeros(n_ood, dtype=int)])

    # Rank with average ranks for ties
    order = np.argsort(scores)
    ranks = np.empty_like(order, dtype=float)
    ranks[order] = np.arange(1, len(scores) + 1)

    # Handle ties
    unique_scores, inv_idx, counts = np.unique(scores, return_inverse=True, return_counts=True)
    if len(unique_scores) < len(scores):
        tie_ranks = np.zeros_like(unique_scores, dtype=float)
        np.add.at(tie_ranks, inv_idx, ranks)
        tie_ranks /= counts
        ranks = tie_ranks[inv_idx]

    u_id = np.sum(ranks[labels == 1]) - (n_id * (n_id + 1)) / 2.0
    return float(u_id / (n_id * n_ood))


def bootstrap_auroc(
    id_scores: np.ndarray,
    ood_scores: np.ndarray,
    n_resamples: int = 1000,
    seed: int = 42,
) -> Tuple[float, float, float]:
    """Computes AUROC point estimate and 95% bootstrap percentile interval."""
    base_auroc = compute_auroc(id_scores, ood_scores)
    rng = np.random.RandomState(seed)

    n_id = len(id_scores)
    n_ood = len(ood_scores)
    boot_aurocs = np.empty(n_resamples, dtype=float)

    for b in range(n_resamples):
        id_boot = rng.choice(id_scores, size=n_id, replace=True)
        ood_boot = rng.choice(ood_scores, size=n_ood, replace=True)
        boot_aurocs[b] = compute_auroc(id_boot, ood_boot)

    low_ci = float(np.percentile(boot_aurocs, 2.5))
    high_ci = float(np.percentile(boot_aurocs, 97.5))
    return base_auroc, low_ci, high_ci


def extract_three_scores(logits: np.ndarray) -> Dict[str, np.ndarray]:
    """Computes MSP, Max Logit, and Energy Score for an array of logits (N, K)."""
    # 1. MSP
    shifted = logits - np.max(logits, axis=1, keepdims=True)
    exp = np.exp(shifted)
    probs = exp / np.sum(exp, axis=1, keepdims=True)
    msp = np.max(probs, axis=1)

    # 2. Max Logit
    max_logit = np.max(logits, axis=1)

    # 3. Energy Score: T * LogSumExp(logits / T) with T = 1.0 (higher = familiar)
    # LogSumExp(x) = max(x) + log(sum(exp(x - max(x))))
    energy = np.max(logits, axis=1) + np.log(np.sum(exp, axis=1))

    return {
        "msp": msp.astype(np.float32),
        "max_logit": max_logit.astype(np.float32),
        "energy_score": energy.astype(np.float32),
    }


def sample_flowers102_subset(seed: int = 42, n_classes: int = 20, n_per_class: int = 30) -> List[Tuple[Path, int]]:
    """Selects a deterministic subset of 20 classes x 30 images from Flowers102."""
    flowers_root = OOD_DIR / "flowers-102"
    mat_file = flowers_root / "imagelabels.mat"
    jpg_dir = flowers_root / "jpg"

    b = mat_file.read_bytes()
    dtype, nbytes = struct.unpack("<II", b[128:136])
    decomp = zlib.decompress(b[136:136 + nbytes])
    labels = np.frombuffer(decomp[64:64 + 8189], dtype=np.uint8)

    rng = random.Random(seed)
    unique_classes = sorted(list(set(labels.tolist())))
    chosen_classes = sorted(rng.sample(unique_classes, n_classes))

    samples = []
    for c in chosen_classes:
        indices = [i + 1 for i, lab in enumerate(labels) if lab == c]
        rng.shuffle(indices)
        chosen_indices = indices[:n_per_class]
        for img_num in chosen_indices:
            img_p = jpg_dir / f"image_{img_num:05d}.jpg"
            if img_p.is_file():
                samples.append((img_p, c))

    return samples


def sample_dtd_subset(seed: int = 42, n_classes: int = 20, n_per_class: int = 30) -> List[Tuple[Path, str]]:
    """Selects a deterministic subset of 20 classes x 30 images from DTD textures."""
    dtd_images_dir = OOD_DIR / "dtd" / "dtd" / "images"
    class_dirs = sorted([d for d in dtd_images_dir.iterdir() if d.is_dir()])

    rng = random.Random(seed)
    chosen_class_dirs = sorted(rng.sample(class_dirs, n_classes), key=lambda d: d.name)

    samples = []
    for c_dir in chosen_class_dirs:
        img_files = sorted(list(c_dir.glob("*.jpg")))
        rng.shuffle(img_files)
        chosen = img_files[:n_per_class]
        for f in chosen:
            samples.append((f, c_dir.name))

    return samples


def extract_ood_logits(
    image_paths: List[Path],
    transform,
    model: torch.nn.Module,
    batch_size: int = 64,
) -> np.ndarray:
    """Extracts 101-d logits for a list of OOD image paths."""
    all_logits = []
    for start_idx in range(0, len(image_paths), batch_size):
        batch_paths = image_paths[start_idx : start_idx + batch_size]
        tensors = []
        for p in batch_paths:
            img = Image.open(p).convert("RGB")
            tensors.append(transform(img))
        x = torch.stack(tensors, dim=0).float()
        with torch.no_grad():
            f_map = model.features(x)
            pooled = model.avgpool(f_map)
            normed = model.classifier[0](pooled)
            embeddings = model.classifier[1](normed)
            logits = model.classifier[2](embeddings)
            all_logits.append(logits.cpu().numpy().astype(np.float32))
    return np.concatenate(all_logits, axis=0)


def run_ood_evaluation():
    test_logits_path = FEATURES_DIR / "test_logits.npy"
    val_logits_path = FEATURES_DIR / "val_logits.npy"

    if not test_logits_path.is_file() or not val_logits_path.is_file():
        print(f"Error: Required feature arrays missing from {FEATURES_DIR}. Run export_features.py first.")
        sys.exit(1)

    print("Loading in-distribution (ID) test and validation logits...")
    id_test_logits = np.load(str(test_logits_path))
    id_val_logits = np.load(str(val_logits_path))

    id_test_scores = extract_three_scores(id_test_logits)
    id_val_scores = extract_three_scores(id_val_logits)

    print(f"ID Test: {len(id_test_logits):,} | ID Val: {len(id_val_logits):,}")

    # Load Model for OOD extraction
    print("Loading inference engine for OOD feature extraction...")
    engine = FoodVisionEngine()
    engine.load()
    model = engine.model.eval().float()
    transform = engine.preprocess_tf

    # Sample Flowers102 & DTD
    print("\nSampling Flowers102 subset (20 classes x 30 images = 600)...")
    flowers_samples = sample_flowers102_subset(seed=42, n_classes=20, n_per_class=30)
    print(f"Selected {len(flowers_samples)} Flowers102 images.")

    print("Sampling DTD subset (20 classes x 30 images = 600)...")
    dtd_samples = sample_dtd_subset(seed=42, n_classes=20, n_per_class=30)
    print(f"Selected {len(dtd_samples)} DTD texture images.")

    # Extract OOD Logits
    print("\nExtracting Flowers102 logits on CPU fp32...")
    flowers_logits = extract_ood_logits([p for p, _ in flowers_samples], transform, model)
    flowers_scores = extract_three_scores(flowers_logits)

    print("Extracting DTD logits on CPU fp32...")
    dtd_logits = extract_ood_logits([p for p, _ in dtd_samples], transform, model)
    dtd_scores = extract_three_scores(dtd_logits)

    # Save OOD logits/embeddings for few-shot evaluations
    np.save(str(FEATURES_DIR / "flowers_logits.npy"), flowers_logits)
    np.save(str(FEATURES_DIR / "dtd_logits.npy"), dtd_logits)

    score_names = ["msp", "max_logit", "energy_score"]
    score_display = {
        "msp": "Max Softmax Probability (MSP)",
        "max_logit": "Maximum Logit",
        "energy_score": "Energy Score (LogSumExp)",
    }

    ood_eval_results = {}

    print("\n" + "=" * 80)
    print(f"{'Score':<28} | {'OOD Set':<12} | {'AUROC (95% CI)':<22} | {'% OOD Rej @ 95% ID':<18}")
    print("=" * 80)

    for ood_name, ood_dict, ood_n in [
        ("Flowers102", flowers_scores, len(flowers_samples)),
        ("DTD (Textures)", dtd_scores, len(dtd_samples)),
    ]:
        ood_eval_results[ood_name] = {"sample_size": ood_n, "metrics": {}}

        for sc in score_names:
            id_val_s = id_val_scores[sc]
            id_test_s = id_test_scores[sc]
            ood_s = ood_dict[sc]

            # Operating threshold: 5th percentile of validation ID scores (95% ID kept)
            thresh = float(np.percentile(id_val_s, 5.0))

            # AUROC with 1,000 bootstrap resamples
            auroc, auroc_low, auroc_high = bootstrap_auroc(id_test_s, ood_s, n_resamples=1000, seed=42)

            # Rejection rate at threshold
            rejected_count = int(np.sum(ood_s < thresh))
            rej_rate = rejected_count / ood_n
            rej_low, rej_high = wilson_score_interval(rejected_count, ood_n)

            ood_eval_results[ood_name]["metrics"][sc] = {
                "display_name": score_display[sc],
                "val_threshold_5pct": round(thresh, 4),
                "auroc": round(auroc, 4),
                "auroc_bootstrap_95ci": [round(auroc_low, 4), round(auroc_high, 4)],
                "rejection_rate": round(rej_rate, 4),
                "rejection_rate_pct": f"{rej_rate * 100:.1f}%",
                "rejection_wilson_95ci": [round(rej_low, 4), round(rej_high, 4)],
                "rejected_count": rejected_count,
                "total_ood": ood_n,
            }

            ci_str = f"{auroc:.3f} [{auroc_low:.3f}, {auroc_high:.3f}]"
            rej_str = f"{rej_rate * 100:.1f}% [{rej_low * 100:.1f}%, {rej_high * 100:.1f}%]"
            print(f"{score_display[sc]:<28} | {ood_name:<12} | {ci_str:<22} | {rej_str:<18}")

    print("=" * 80)

    # Determine Best Overall Score on Validation Data
    # Recommendation logic: highest average AUROC across both proxy OOD sets
    avg_auroc = {}
    for sc in score_names:
        avg_auroc[sc] = (
            ood_eval_results["Flowers102"]["metrics"][sc]["auroc"]
            + ood_eval_results["DTD (Textures)"]["metrics"][sc]["auroc"]
        ) / 2.0

    best_score_key = max(avg_auroc, key=avg_auroc.get)
    recommended_thresh = ood_eval_results["Flowers102"]["metrics"][best_score_key]["val_threshold_5pct"]

    final_payload = {
        "metadata": {
            "source_id_test": "Food-101 official test split (n=25,250)",
            "source_id_val": "Food-101 validation split (n=3,787, seed 42)",
            "operating_point": "5th percentile of validation ID scores (95% ID kept)",
            "bootstrap_resamples": 1000,
            "seed": 42,
            "created_at": datetime.datetime.now(datetime.timezone.utc).isoformat(),
        },
        "best_score": {
            "metric_key": best_score_key,
            "metric_name": score_display[best_score_key],
            "average_auroc": round(avg_auroc[best_score_key], 4),
            "validation_threshold": recommended_thresh,
            "sign_convention": "Higher means more familiar (in-distribution). If score < threshold, flag as unfamiliar.",
        },
        "benchmarks": ood_eval_results,
    }

    with open(OUT_JSON, "w", encoding="utf-8") as f:
        json.dump(final_payload, f, indent=2)

    print(f"\nSaved OOD results to {OUT_JSON} ({OUT_JSON.stat().st_size:,} bytes).")
    print(f"Recommended Unfamiliar Metric: {score_display[best_score_key]} (Val threshold = {recommended_thresh:.4f})")


if __name__ == "__main__":
    run_ood_evaluation()
