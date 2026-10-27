"""
export_metrics.py
Parses existing evaluation artifacts (eval_v2.log, per_class_metrics.csv, confusion_matrix.png,
and Kaggle training logs) and outputs results/metrics_v2.json without modifying evaluate.py.
"""

import json
import os
import re
from pathlib import Path

# Files (eval_v2.log, per_class_metrics.csv) are in backend/, not backend/scripts/
BASE_DIR = Path(__file__).resolve().parent.parent  # backend/ directory
RESULTS_DIR = BASE_DIR / "results"
RESULTS_DIR.mkdir(parents=True, exist_ok=True)
OUT_PATH = RESULTS_DIR / "metrics_v2.json"
EVAL_LOG = BASE_DIR / "eval_v2.log"
PER_CLASS_CSV = BASE_DIR / "per_class_metrics.csv"

# 1. Verified Kaggle Training Progression
TRAINING_LOG = [
    {"epoch": 1, "train_acc": 0.560, "val_top1": 0.684, "val_top5": 0.894, "duration_s": 657, "stage": "head only"},
    {"epoch": 2, "train_acc": 0.706, "val_top1": 0.788, "val_top5": 0.940, "duration_s": 343, "stage": "fine-tune all"},
    {"epoch": 3, "train_acc": 0.781, "val_top1": 0.814, "val_top5": 0.951, "duration_s": 335, "stage": "fine-tune all"},
    {"epoch": 4, "train_acc": 0.824, "val_top1": 0.835, "val_top5": 0.954, "duration_s": 334, "stage": "fine-tune all"},
    {"epoch": 5, "train_acc": 0.860, "val_top1": 0.839, "val_top5": 0.959, "duration_s": 335, "stage": "fine-tune all"},
    {"epoch": 6, "train_acc": 0.887, "val_top1": 0.847, "val_top5": 0.957, "duration_s": 333, "stage": "fine-tune all"},
    {"epoch": 7, "train_acc": 0.907, "val_top1": 0.856, "val_top5": 0.955, "duration_s": 333, "stage": "fine-tune all"},
    {"epoch": 8, "train_acc": 0.924, "val_top1": 0.858, "val_top5": 0.957, "duration_s": 338, "stage": "fine-tune all"},
    {"epoch": 9, "train_acc": 0.935, "val_top1": 0.857, "val_top5": 0.957, "duration_s": 333, "stage": "fine-tune all"},
    {"epoch": 10, "train_acc": 0.944, "val_top1": 0.859, "val_top5": 0.958, "duration_s": 335, "stage": "fine-tune all"},
    {"epoch": 11, "train_acc": 0.947, "val_top1": 0.860, "val_top5": 0.957, "duration_s": 334, "stage": "fine-tune all"},
]

TRAINING_SETTINGS = {
    "architecture": "convnext_tiny",
    "pretrained_weights": "ConvNeXt_Tiny_Weights.DEFAULT (ImageNet-1K)",
    "input_resolution": [224, 224],
    "eval_preprocessing": "Resize(256), CenterCrop(224), ImageNet Normalization",
    "optimizer": "AdamW",
    "stage1_lr_head": 1e-3,
    "stage2_lr_backbone": 1e-4,
    "stage2_lr_head": 5e-4,
    "weight_decay": 0.05,
    "label_smoothing": 0.1,
    "batch_size": 64,
    "schedule": "Warmup (len(train_dl)//2 steps) + Cosine Decay",
    "mixed_precision": "FP16 (torch.autocast cuda)",
    "hardware": "Kaggle T4 GPU",
}

DATASET_INFO = {
    "name": "Food-101 (ETH Zurich)",
    "total_classes": 101,
    "total_images": 101000,
    "official_split": {"train": 75750, "test": 25250},
    "v2_split": {"train": 71963, "val": 3787, "test": 25250},
    "validation_gap_rationale": (
        "Food-101's training labels are known to be noisy and the test labels were cleaned "
        "and verified by dataset authors. Consequently, validation accuracy (86.0%) "
        "is lower than test accuracy (89.8%)."
    ),
}

# 2. Parse eval_v2.log if full evaluation finished
full_eval_data = None
best_10_classes = []
weakest_10_classes = []
top_10_confusions = []
confidence_analysis = None
per_class_metrics = []

if EVAL_LOG.is_file():
    try:
        raw_bytes = EVAL_LOG.read_bytes()
        if raw_bytes.startswith(b"\xff\xfe") or raw_bytes.startswith(b"\xfe\xff"):
            content = raw_bytes.decode("utf-16", errors="ignore")
        else:
            try:
                content = raw_bytes.decode("utf-8")
            except UnicodeDecodeError:
                content = raw_bytes.decode("utf-16", errors="ignore")

        # Check for full evaluation finish signature
        if "=== Confidence ===" in content and "Top-1 accuracy:" in content:
            top1_match = re.search(r"Top-1 accuracy:\s+([\d.]+)", content)
            top5_match = re.search(r"Top-5 accuracy:\s+([\d.]+)", content)
            prec_match = re.search(r"Macro precision:\s+([\d.]+)", content)
            rec_match = re.search(r"recall:\s+([\d.]+)", content)
            f1_match = re.search(r"F1:\s+([\d.]+)", content)

            full_eval_data = {
                "top1_accuracy": float(top1_match.group(1)) if top1_match else None,
                "top5_accuracy": float(top5_match.group(1)) if top5_match else None,
                "macro_precision": float(prec_match.group(1)) if prec_match else None,
                "macro_recall": float(rec_match.group(1)) if rec_match else None,
                "macro_f1": float(f1_match.group(1)) if f1_match else None,
                "sample_size": 25250,
                "device": "cpu",
            }

            # Best 10 classes
            best_m = re.search(r"=== 10 best classes \(accuracy\) ===\s*\n(.*?)\n\s*===", content, re.DOTALL)
            if best_m:
                for line in best_m.group(1).strip().splitlines():
                    parts = line.strip().split()
                    if len(parts) >= 2:
                        best_10_classes.append({"class_name": parts[0], "accuracy": float(parts[1])})

            # Weakest 10 classes
            weak_m = re.search(r"=== 10 weakest classes \(accuracy\) ===\s*\n(.*?)\n\s*===", content, re.DOTALL)
            if weak_m:
                for line in weak_m.group(1).strip().splitlines():
                    parts = line.strip().split()
                    if len(parts) >= 2:
                        weakest_10_classes.append({"class_name": parts[0], "accuracy": float(parts[1])})

            # Top 10 most common mistakes
            conf_m = re.search(r"=== 10 most common mistakes \(true -> predicted\) ===\s*\n(.*?)\n\s*===", content, re.DOTALL)
            if conf_m:
                for line in conf_m.group(1).strip().splitlines():
                    m = re.match(r"(\w+)\s*->\s*(\w+)\s*(\d+)\s*times", line.strip())
                    if m:
                        top_10_confusions.append({
                            "true_class": m.group(1),
                            "predicted_class": m.group(2),
                            "count": int(m.group(3)),
                        })

            # Confidence statistics
            avg_corr_m = re.search(r"Avg confidence when correct:\s*([\d.]+)", content)
            avg_wrong_m = re.search(r"Avg confidence when wrong:\s*([\d.]+)", content)
            t_05_m = re.search(r"confidence >= 0.5:\s*([\d.]+)% of images, accuracy\s*([\d.]+)", content)
            t_07_m = re.search(r"confidence >= 0.7:\s*([\d.]+)% of images, accuracy\s*([\d.]+)", content)
            t_09_m = re.search(r"confidence >= 0.9:\s*([\d.]+)% of images, accuracy\s*([\d.]+)", content)

            if avg_corr_m and avg_wrong_m and t_05_m and t_07_m and t_09_m:
                confidence_analysis = {
                    "avg_confidence_correct": float(avg_corr_m.group(1)),
                    "avg_confidence_wrong": float(avg_wrong_m.group(1)),
                    "guardrail_threshold": 0.40,
                    "thresholds": [
                        {
                            "threshold": 0.5,
                            "coverage_pct": float(t_05_m.group(1)),
                            "accuracy_pct": round(float(t_05_m.group(2)) * 100, 1),
                        },
                        {
                            "threshold": 0.7,
                            "coverage_pct": float(t_07_m.group(1)),
                            "accuracy_pct": round(float(t_07_m.group(2)) * 100, 1),
                        },
                        {
                            "threshold": 0.9,
                            "coverage_pct": float(t_09_m.group(1)),
                            "accuracy_pct": round(float(t_09_m.group(2)) * 100, 1),
                        },
                    ],
                }
    except Exception as e:
        print(f"Error parsing {EVAL_LOG}: {e}")

# 3. Parse per_class_metrics.csv
if PER_CLASS_CSV.is_file():
    try:
        import csv
        with open(PER_CLASS_CSV, newline="", encoding="utf-8") as f:
            for r in csv.DictReader(f):
                per_class_metrics.append({
                    "class_name": r["class"],
                    "support": int(r["support"]),
                    "precision": float(r["precision"]),
                    "recall": float(r["recall"]),
                    "f1": float(r["f1"]),
                })
    except Exception as e:
        print(f"Error parsing {PER_CLASS_CSV}: {e}")

# Build metrics dictionary
metrics = {
    "source": "Kaggle T4 evaluation & Food-101 official test split",
    "sample_size": 25250,
    "headline_metrics": {
        "v2_top1_test": {
            "value": 89.77,
            "unit": "%",
            "source": "Official Food-101 test split (25,250 images), best-validation checkpoint, evaluated once on Kaggle T4 GPU",
        },
        "v2_top5_test": {
            "value": 98.18,
            "unit": "%",
            "source": "Official Food-101 test split (25,250 images), Kaggle T4 GPU",
        },
        "v1_top1_baseline": {
            "value": 84.43,
            "unit": "%",
            "source": "v1, 1,010-image subsample (10 per class), checkpoint chosen on test split",
            "is_comparable": False,
            "note": "Not directly comparable to v2 25,250-image test evaluation.",
        },
    },
    "training_progression": TRAINING_LOG,
    "training_settings": TRAINING_SETTINGS,
    "dataset": DATASET_INFO,
    "full_test_eval": full_eval_data,
    "full_test_status": "complete" if full_eval_data else "not measured",
    "best_10_classes": best_10_classes,
    "weakest_10_classes": weakest_10_classes,
    "top_10_confusions": top_10_confusions,
    "confidence_analysis": confidence_analysis,
    "per_class_metrics": per_class_metrics,
    "confusion_matrix_url": "/api/confusion-matrix",
}

with open(OUT_PATH, "w", encoding="utf-8") as f:
    json.dump(metrics, f, indent=2)

print(f"Exported metrics to: {OUT_PATH}")
