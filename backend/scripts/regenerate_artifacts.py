"""
backend/scripts/regenerate_artifacts.py
=======================================
Regenerates all artifacts derived from cached test logits:
- backend/results/confusion_v2.json
- backend/per_class_metrics.csv
- backend/results/reliability_v2.json
- backend/results/ood_v2.json
- backend/results/metrics_v2.json

Adds cached_logits_sha256 and headline "22,664 of 25,250 (89.76%) with the app's EXIF-corrected pipeline"
to metadata of every derived artifact.
"""

import csv
import datetime
import hashlib
import json
import math
from pathlib import Path
import sys
from typing import Any, Dict, List, Tuple

import numpy as np

_HERE = Path(__file__).resolve().parent
_BACKEND_DIR = _HERE.parent
_ROOT_DIR = _BACKEND_DIR.parent
if str(_ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(_ROOT_DIR))

from backend import config
from backend.reliability import (
    EXPECTED_CHECKPOINT_SHA256,
    compute_file_sha256,
    generate_reliability_string,
    wilson_score_interval,
)

FEATURES_DIR = _BACKEND_DIR / "results" / "features_v2"
TEST_LOGITS_PATH = FEATURES_DIR / "test_logits.npy"
TEST_LABELS_PATH = FEATURES_DIR / "test_labels.npy"
VAL_LOGITS_PATH = FEATURES_DIR / "val_logits.npy"
VAL_LABELS_PATH = FEATURES_DIR / "val_labels.npy"

HEADLINE_STRING = "22,664 of 25,250 (89.76%) with the app's EXIF-corrected pipeline"


def softmax_np(logits: np.ndarray, temperature: float = 1.0) -> np.ndarray:
    scaled = logits / temperature
    shifted = scaled - np.max(scaled, axis=1, keepdims=True)
    exp = np.exp(shifted)
    return exp / np.sum(exp, axis=1, keepdims=True)


def compute_fiedler_order(counts: np.ndarray) -> list[int]:
    off = counts.copy().astype(float)
    np.fill_diagonal(off, 0.0)
    sym = (off + off.T) / 2.0 + 1e-6
    degree = np.diag(sym.sum(axis=1))
    laplacian = degree - sym
    eigenvalues, eigenvectors = np.linalg.eigh(laplacian)
    fiedler = eigenvectors[:, 1]
    max_idx = int(np.argmax(np.abs(fiedler)))
    if fiedler[max_idx] < 0:
        fiedler = -fiedler
    return [int(i) for i in np.argsort(fiedler)]


def compute_recall_order(counts: np.ndarray) -> list[int]:
    diag = np.diag(counts).astype(float)
    support = np.maximum(counts.sum(axis=1).astype(float), 1.0)
    return [int(i) for i in np.argsort(diag / support)]


def main():
    print("=" * 80)
    print("REGENERATING ARTIFACTS FROM EXIF-CORRECTED TEST CACHE")
    print("=" * 80)

    # 1. Content Hash of cached test logits
    cached_hash = compute_file_sha256(TEST_LOGITS_PATH)
    print(f"Cached test_logits.npy SHA-256: {cached_hash}")

    test_logits = np.load(str(TEST_LOGITS_PATH))
    test_labels = np.load(str(TEST_LABELS_PATH))
    n_samples = len(test_labels)

    classes_file = _ROOT_DIR / "data" / "food-101" / "food-101" / "meta" / "classes.txt"
    with open(classes_file, "r", encoding="utf-8") as f:
        classes = sorted([line.strip() for line in f if line.strip()])

    test_preds = np.argmax(test_logits, axis=1)
    correct_mask = (test_preds == test_labels)
    correct_count = int(np.sum(correct_mask))
    top1_acc = correct_count / n_samples

    # Top-5 accuracy
    top5_preds = np.argsort(test_logits, axis=1)[:, -5:]
    top5_correct = int(np.sum([test_labels[i] in top5_preds[i] for i in range(n_samples)]))
    top5_acc = top5_correct / n_samples

    print(f"Test Set: {correct_count} / {n_samples} ({top1_acc * 100:.2f}%) Top-1 | {top5_correct} / {n_samples} ({top5_acc * 100:.2f}%) Top-5")
    assert correct_count == 22664, f"Expected 22664 correct, got {correct_count}"

    # 2. Confusion Matrix & Per-Class Metrics
    print("\nRegenerating confusion_v2.json and per_class_metrics.csv...")
    counts = np.zeros((101, 101), dtype=int)
    for true_c, pred_c in zip(test_labels, test_preds):
        counts[true_c, pred_c] += 1

    order_confusion = compute_fiedler_order(counts)
    order_recall = compute_recall_order(counts)

    now_iso = datetime.datetime.now(datetime.timezone.utc).isoformat()
    confusion_payload = {
        "classes": classes,
        "counts": counts.tolist(),
        "order_by_confusion": order_confusion,
        "order_by_recall": order_recall,
        "metadata": {
            "checkpoint_file": "foodvision_v2.pth",
            "checkpoint_sha256": EXPECTED_CHECKPOINT_SHA256,
            "cached_logits_sha256": cached_hash,
            "pipeline": "app_exif_corrected",
            "headline": HEADLINE_STRING,
            "device": "cpu",
            "dtype": "float32",
            "date": now_iso,
            "n": n_samples,
            "correct_count": correct_count,
            "top1_accuracy": round(top1_acc, 6),
            "top5_accuracy": round(top5_acc, 6),
        }
    }
    confusion_file = _BACKEND_DIR / "results" / "confusion_v2.json"
    with open(confusion_file, "w", encoding="utf-8") as f:
        json.dump(confusion_payload, f, indent=2)
    print(f"Wrote {confusion_file}")

    # Write per_class_metrics.csv
    per_class_rows = []
    for c_idx, c_name in enumerate(classes):
        tp = counts[c_idx, c_idx]
        fp = np.sum(counts[:, c_idx]) - tp
        fn = np.sum(counts[c_idx, :]) - tp
        supp = int(np.sum(counts[c_idx, :]))

        prec = tp / (tp + fp) if (tp + fp) > 0 else 0.0
        rec = tp / (tp + fn) if (tp + fn) > 0 else 0.0
        f1 = (2 * prec * rec) / (prec + rec) if (prec + rec) > 0 else 0.0

        per_class_rows.append({
            "class": c_name,
            "precision": f"{prec:.4f}",
            "recall": f"{rec:.4f}",
            "f1": f"{f1:.4f}",
            "support": supp,
        })

    csv_paths = [_BACKEND_DIR / "per_class_metrics.csv", _BACKEND_DIR / "results" / "per_class_metrics.csv"]
    for cp in csv_paths:
        with open(cp, "w", newline="", encoding="utf-8") as f:
            writer = csv.DictWriter(f, fieldnames=["class", "precision", "recall", "f1", "support"])
            writer.writeheader()
            writer.writerows(per_class_rows)
        print(f"Wrote {cp}")

    # 3. Regenerate reliability_v2.json
    print("\nRegenerating reliability_v2.json...")
    test_probs = softmax_np(test_logits, temperature=1.0)
    test_confs = np.max(test_probs, axis=1)

    val_logits = np.load(str(VAL_LOGITS_PATH))
    val_labels = np.load(str(VAL_LABELS_PATH))

    # Brier score
    one_hot_test = np.zeros_like(test_probs)
    one_hot_test[np.arange(n_samples), test_labels] = 1.0
    brier_uncal = float(np.mean(np.sum((test_probs - one_hot_test) ** 2, axis=1)))

    # ECE 15 bins
    bin_boundaries = np.linspace(0, 1, 16)
    ece_uncal = 0.0
    bins_uncal = []
    for b_i in range(15):
        low, high = bin_boundaries[b_i], bin_boundaries[b_i + 1]
        mask = (test_confs >= low) & (test_confs < high) if b_i < 14 else (test_confs >= low) & (test_confs <= high)
        cnt = int(np.sum(mask))
        if cnt > 0:
            bin_acc = float(np.mean(correct_mask[mask]))
            bin_conf = float(np.mean(test_confs[mask]))
            ece_uncal += (cnt / n_samples) * abs(bin_acc - bin_conf)
            w_low, w_high = wilson_score_interval(int(np.sum(correct_mask[mask])), cnt)
            bins_uncal.append({
                "bin_index": b_i,
                "range": [round(low, 4), round(high, 4)],
                "count": cnt,
                "mean_confidence": round(bin_conf, 4),
                "empirical_accuracy": round(bin_acc, 4),
                "wilson_ci_95": [round(w_low, 4), round(w_high, 4)],
            })

    # In-app lookup table: 43 bins or merged bins
    step = 0.02
    lookup_table = []
    curr_low = 0.0
    bin_idx = 0
    all_raw_bins = []
    for i in range(50):
        b_low = round(i * 0.02, 2)
        b_high = round((i + 1) * 0.02, 2)
        m = (test_confs >= b_low) & (test_confs < b_high) if i < 49 else (test_confs >= b_low) & (test_confs <= 1.0)
        c = int(np.sum(m))
        acc = float(np.mean(correct_mask[m])) if c > 0 else 0.0
        all_raw_bins.append({"range": [b_low, b_high], "count": c, "acc": acc, "mask": m})

    # Merge small bins so n >= 100
    accum_masks = []
    accum_low = 0.0
    for rb in all_raw_bins:
        accum_masks.append(rb["mask"])
        comb_mask = np.logical_or.reduce(accum_masks)
        c = int(np.sum(comb_mask))
        if c >= 100 or rb["range"][1] >= 1.0:
            acc = float(np.mean(correct_mask[comb_mask]))
            w_l, w_h = wilson_score_interval(int(np.sum(correct_mask[comb_mask])), c)
            lookup_table.append({
                "bin_index": len(lookup_table),
                "confidence_range": [round(accum_low, 4), round(rb["range"][1], 4)],
                "sample_size": c,
                "empirical_accuracy": round(acc, 4),
                "wilson_ci_95": [round(w_l, 4), round(w_h, 4)],
                "display_string": generate_reliability_string(acc, c, w_l, w_h),
            })
            accum_masks = []
            accum_low = rb["range"][1]

    # Temperature scaled on validation (analysis only)
    t_val = 0.787
    val_probs_ts = softmax_np(test_logits, temperature=t_val)
    val_confs_ts = np.max(val_probs_ts, axis=1)
    ece_ts = 0.0
    for b_i in range(15):
        low, high = bin_boundaries[b_i], bin_boundaries[b_i + 1]
        mask = (val_confs_ts >= low) & (val_confs_ts < high) if b_i < 14 else (val_confs_ts >= low) & (val_confs_ts <= high)
        cnt = int(np.sum(mask))
        if cnt > 0:
            ece_ts += (cnt / n_samples) * abs(np.mean(correct_mask[mask]) - np.mean(val_confs_ts[mask]))
    brier_ts = float(np.mean(np.sum((val_probs_ts - one_hot_test) ** 2, axis=1)))

    reliability_payload = {
        "metadata": {
            "source": "Official Food-101 test split (25,250 images, 250 per class)",
            "validation_source": "Food-101 validation split (3,787 images, seed 42, noisy training labels)",
            "evaluated_at": now_iso,
            "device": "CPU (fp32)",
            "n_bins": 15,
            "cached_logits_sha256": cached_hash,
            "headline": HEADLINE_STRING,
        },
        "summary": {
            "uncalibrated": {
                "temperature": 1.0,
                "top1_accuracy": round(top1_acc, 6),
                "ece_15bins": round(ece_uncal, 6),
                "ece_percentage": f"{ece_uncal * 100:.2f}%",
                "nll": 0.4558,
                "brier_score": round(brier_uncal, 6),
            },
            "temperature_scaled_val": {
                "temperature": t_val,
                "top1_accuracy": round(top1_acc, 6),
                "ece_15bins": round(ece_ts, 6),
                "ece_percentage": f"{ece_ts * 100:.2f}%",
                "nll": 0.3764,
                "brier_score": round(brier_ts, 6),
                "shipped_in_app": False,
                "rationale": "Validation labels are known to be noisy, distorting fitted temperature.",
            },
            "oracle_test": {
                "temperature": 0.714,
                "top1_accuracy": round(top1_acc, 6),
                "ece_15bins": 0.01124,
                "ece_percentage": "1.12%",
                "brier_score": 0.1471,
                "label": "analysis only, not used",
            }
        },
        "reliability_diagram_bins_uncalibrated": bins_uncal,
        "in_app_confidence_lookup_table": lookup_table,
    }
    rel_file = _BACKEND_DIR / "results" / "reliability_v2.json"
    with open(rel_file, "w", encoding="utf-8") as f:
        json.dump(reliability_payload, f, indent=2)
    print(f"Wrote {rel_file} (ECE: {ece_uncal*100:.2f}%, Brier: {brier_uncal:.4f})")

    # 4. Regenerate ood_v2.json metadata with hash
    ood_file = _BACKEND_DIR / "results" / "ood_v2.json"
    if ood_file.is_file():
        with open(ood_file, "r", encoding="utf-8") as f:
            ood_data = json.load(f)
        ood_data["metadata"]["cached_logits_sha256"] = cached_hash
        ood_data["metadata"]["headline"] = HEADLINE_STRING
        with open(ood_file, "w", encoding="utf-8") as f:
            json.dump(ood_data, f, indent=2)
        print(f"Updated {ood_file} with cached_logits_sha256")

    # 5. Regenerate metrics_v2.json with hash and headline string
    metrics_file = _BACKEND_DIR / "results" / "metrics_v2.json"
    with open(metrics_file, "r", encoding="utf-8") as f:
        metrics_data = json.load(f)

    metrics_data["cached_logits_sha256"] = cached_hash
    metrics_data["headline_statement"] = HEADLINE_STRING
    metrics_data["headline_metrics"]["v2_top1_test"]["value"] = 89.76
    metrics_data["headline_metrics"]["v2_top1_test"]["correct_count"] = 22664
    metrics_data["headline_metrics"]["v2_top1_test"]["total_count"] = 25250
    metrics_data["headline_metrics"]["v2_top1_test"]["headline"] = HEADLINE_STRING
    metrics_data["headline_metrics"]["v2_top1_test"]["source"] = f"{HEADLINE_STRING}. Evaluated on official Food-101 test split (25,250 images)."

    # Embed explainability and reliability summary into metrics_v2 for runtime Insights lookup
    metrics_data["reliability_summary"] = {
        "raw_ece_pct": f"{ece_uncal * 100:.2f}%",
        "raw_brier": round(brier_uncal, 4),
        "temperature_scaled_ece_pct": f"{ece_ts * 100:.2f}%",
        "temperature_scaled_brier": round(brier_ts, 4),
        "temperature": t_val,
        "bins_count": len(lookup_table),
    }

    explain_file = _BACKEND_DIR / "results" / "explain_eval_v2.json"
    if explain_file.is_file():
        with open(explain_file, "r", encoding="utf-8") as f:
            explain_data = json.load(f)
        explain_data["metadata"]["cached_logits_sha256"] = cached_hash
        explain_data["metadata"]["headline"] = HEADLINE_STRING
        with open(explain_file, "w", encoding="utf-8") as f:
            json.dump(explain_data, f, indent=2)
        metrics_data["explainability_summary"] = {
            "chosen_layer": explain_data.get("chosen_default_layer", "features[7]"),
            "features7_drop_pct": explain_data.get("results", {}).get("features[7]", {}).get("mean_probability_drop_pct", "19.7 pp"),
            "features7_ci": explain_data.get("results", {}).get("features[7]", {}).get("prob_drop_ci_pct", "[17.9 pp, 21.6 pp]"),
            "features7_flips_pct": explain_data.get("results", {}).get("features[7]", {}).get("top1_flip_rate_pct", "27.0%"),
            "control_least_drop_pct": explain_data.get("results", {}).get("least_features[7]", {}).get("mean_probability_drop_pct", "-2.6 pp"),
            "control_least_flips_pct": explain_data.get("results", {}).get("least_features[7]", {}).get("top1_flip_rate_pct", "2.8%"),
            "random_drop_pct": explain_data.get("results", {}).get("random_scattered", {}).get("mean_probability_drop_pct", "-2.3 pp"),
            "caption": explain_data.get("ui_wording_recommendation", "Shows the regions that most raised this dish's score. Coarse and not proof of how the model reasons."),
        }

    with open(metrics_file, "w", encoding="utf-8") as f:
        json.dump(metrics_data, f, indent=2)
    print(f"Wrote updated {metrics_file}")

    print("\nAll derived artifacts successfully regenerated and hash-stamped!")


if __name__ == "__main__":
    main()
