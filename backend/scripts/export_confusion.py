"""
backend/scripts/export_confusion.py
===================================
Authoritative export script for the FoodVision 101x101 Confusion Matrix
and Per-Image Test Predictions.

Evaluates the official Food-101 test split (25,250 images, exactly 250 per class)
using the exact preprocessing transforms and model loaded via backend.inference.FoodVisionEngine.
Runs on CPU in fp32 to ensure bit-exact reproducibility.

Artifacts produced:
- backend/results/confusion_v2.json
- backend/results/predictions_v2.csv
"""

import argparse
import csv
import datetime
import hashlib
import json
import os
from pathlib import Path
import sys
import time

import numpy as np
from PIL import Image
import torch
from torch.utils.data import DataLoader, Dataset

# Ensure project root is in sys.path
_HERE = Path(__file__).resolve().parent
_BACKEND_DIR = _HERE.parent
_ROOT_DIR = _BACKEND_DIR.parent
if str(_ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(_ROOT_DIR))

from backend import config
from backend.inference import FoodVisionEngine


class Food101TestDataset(Dataset):
    """Dataset for Food-101 official test partition."""

    def __init__(self, images_dir: Path, meta_file: Path, classes: list[str], transform, limit: int | None = None):
        self.images_dir = images_dir
        self.transform = transform
        self.class_to_idx = {c: i for i, c in enumerate(classes)}

        with open(meta_file, "r", encoding="utf-8") as f:
            lines = [line.strip() for line in f if line.strip()]

        self.items = []
        for line in lines:
            class_name = line.split("/")[0]
            if class_name in self.class_to_idx:
                self.items.append((line, self.class_to_idx[class_name]))

        if limit is not None and limit > 0:
            import random
            random.Random(42).shuffle(self.items)
            self.items = self.items[:limit]

    def __len__(self) -> int:
        return len(self.items)

    def __getitem__(self, idx: int):
        rel_path, label_idx = self.items[idx]
        img_path = self.images_dir / f"{rel_path}.jpg"
        img = Image.open(img_path).convert("RGB")
        tensor = self.transform(img)
        return tensor, label_idx, rel_path


def compute_sha256(file_path: Path) -> str:
    """Computes SHA-256 digest of a binary file in chunks."""
    h = hashlib.sha256()
    with open(file_path, "rb") as f:
        while chunk := f.read(65536):
            h.update(chunk)
    return h.hexdigest()


def compute_order_by_confusion(counts: np.ndarray, seed: int = 42) -> list[int]:
    """
    Computes a deterministic 1D class seriation ordering grouping look-alike dishes.

    Method: Spectral Seriation via Graph Laplacian Fiedler Vector.
    1. Extracts off-diagonal error counts: O = C - diag(diag(C)).
    2. Constructs symmetric mutual confusion affinity: S = (O + O^T) / 2.
    3. Adds a tiny epsilon (1e-6) to ensure global graph connectivity across isolated classes.
    4. Computes Laplacian L = D - S, where D = diag(S * 1).
    5. Computes eigendecomposition of L using numpy.linalg.eigh.
    6. Extracts the Fiedler vector (eigenvector corresponding to the 2nd smallest eigenvalue lambda_2 > 0).
    7. Fixes eigenvector sign orientation deterministically (ensures maximum absolute entry is positive).
    8. Returns indices sorted by Fiedler vector value.
    """
    n = counts.shape[0]
    np.random.seed(seed)

    off = counts.copy().astype(float)
    np.fill_diagonal(off, 0.0)

    # Symmetrized mutual confusion
    sym = (off + off.T) / 2.0
    sym = sym + 1e-6  # Regularization for disconnected components

    degree = np.diag(sym.sum(axis=1))
    laplacian = degree - sym

    eigenvalues, eigenvectors = np.linalg.eigh(laplacian)
    fiedler = eigenvectors[:, 1]

    # Deterministic sign orientation
    max_idx = int(np.argmax(np.abs(fiedler)))
    if fiedler[max_idx] < 0:
        fiedler = -fiedler

    order = [int(i) for i in np.argsort(fiedler)]
    return order


def compute_order_by_recall(counts: np.ndarray) -> list[int]:
    """
    Orders classes by ascending per-class recall (weakest dishes first).
    """
    diag = np.diag(counts).astype(float)
    support = np.maximum(counts.sum(axis=1).astype(float), 1.0)
    recalls = diag / support
    order = [int(i) for i in np.argsort(recalls)]
    return order


def run_export(
    model_path: Path = config.MODEL_PATH,
    data_dir: Path = config.ROOT_DIR / "data" / "food-101" / "food-101",
    out_dir: Path = config.BACKEND_DIR / "results",
    batch_size: int = 64,
    limit: int | None = None,
    device: str = "cpu",
):
    """Executes the full evaluation and writes confusion_v2.json and predictions_v2.csv."""
    out_dir.mkdir(parents=True, exist_ok=True)
    images_dir = data_dir / "images"
    meta_file = data_dir / "meta" / "test.txt"

    if not model_path.is_file():
        raise FileNotFoundError(f"Model checkpoint not found at: {model_path}")
    if not meta_file.is_file():
        raise FileNotFoundError(f"Test split meta file not found at: {meta_file}")
    if not images_dir.is_dir():
        raise FileNotFoundError(f"Images directory not found at: {images_dir}")

    print("=" * 60)
    print("FOODVISION AI: CONFUSION MATRIX & PREDICTION EXPORT")
    print("=" * 60)
    print(f"Start time : {datetime.datetime.now(datetime.timezone.utc).isoformat()}")
    print(f"Model file : {model_path} ({model_path.stat().st_size / (1024 * 1024):.1f} MB)")
    print(f"Target CPU : {device} (fp32)")
    print(f"Batch size : {batch_size}")
    print(f"Sample cap : {limit if limit else 'Full 25,250 test set'}")
    sys.stdout.flush()

    # 1. Checkpoint SHA-256
    print("Computing checkpoint SHA-256...", end=" ", flush=True)
    ckpt_sha256 = compute_sha256(model_path)
    print(f"{ckpt_sha256}")
    sys.stdout.flush()

    # 2. Engine and Preprocessing via backend.inference (Single Source of Truth)
    print("Loading inference engine and weights...", flush=True)
    engine = FoodVisionEngine(model_path=str(model_path))
    engine.device = torch.device(device)
    engine.load()

    # Ensure model is strictly on requested device in fp32
    model = engine.model.to(device).eval().float()
    transform = engine.preprocess_tf
    classes = engine.classes
    n_classes = len(classes)
    print(f"Engine Ready: {engine.arch_name} with {n_classes} classes")
    sys.stdout.flush()

    # 3. Dataset & DataLoader
    print("Preparing test dataset...", flush=True)
    dataset = Food101TestDataset(images_dir, meta_file, classes, transform, limit=limit)
    dataloader = DataLoader(
        dataset,
        batch_size=batch_size,
        shuffle=False,
        num_workers=0,  # Single-process for deterministic unbuffered execution
        drop_last=False,
    )
    total_samples = len(dataset)
    print(f"Loaded {total_samples} test samples across {len(dataloader)} batches.")
    sys.stdout.flush()

    # 4. Evaluation Loop
    all_trues = []
    all_preds = []
    all_confs = []
    all_top5s = []
    all_files = []
    top5_hits = 0

    t_start = time.time()
    last_print = t_start

    print("\n--- Starting Inference Loop ---")
    sys.stdout.flush()

    with torch.no_grad():
        for batch_idx, (x_batch, y_batch, file_batch) in enumerate(dataloader, 1):
            x_batch = x_batch.to(device).float()
            logits = model(x_batch)
            probs = torch.softmax(logits, dim=1).cpu()

            batch_confs, batch_preds = probs.max(dim=1)
            batch_top5 = probs.topk(5, dim=1).indices

            y_cpu = y_batch.cpu()
            top5_hits += (batch_top5 == y_cpu[:, None]).any(dim=1).sum().item()

            all_trues.extend(y_cpu.tolist())
            all_preds.extend(batch_preds.tolist())
            all_confs.extend(batch_confs.tolist())
            all_top5s.extend(batch_top5.tolist())
            all_files.extend(file_batch)

            now = time.time()
            if batch_idx == 1 or batch_idx % 25 == 0 or batch_idx == len(dataloader) or (now - last_print) >= 30.0:
                elapsed = now - t_start
                processed = len(all_trues)
                rate = processed / elapsed if elapsed > 0 else 0
                pct = (processed / total_samples) * 100
                eta_s = (total_samples - processed) / rate if rate > 0 else 0
                eta_min = eta_s / 60
                print(
                    f"[{datetime.datetime.now().strftime('%H:%M:%S')}] "
                    f"Batch {batch_idx}/{len(dataloader)} ({pct:5.1f}%) | "
                    f"{processed}/{total_samples} images | "
                    f"{rate:.1f} img/s | ETA: {eta_min:.1f} min",
                    flush=True,
                )
                last_print = now

    t_total = time.time() - t_start
    print(f"\nInference completed in {t_total:.1f}s ({t_total / 60:.2f} min).")
    print(f"Average throughput: {total_samples / t_total:.1f} img/s")
    sys.stdout.flush()

    # 5. Matrix Assembly
    y_true_np = np.array(all_trues, dtype=int)
    y_pred_np = np.array(all_preds, dtype=int)
    conf_np = np.array(all_confs, dtype=float)

    cm = np.zeros((n_classes, n_classes), dtype=int)
    for t_idx, p_idx in zip(y_true_np, y_pred_np):
        cm[t_idx, p_idx] += 1

    correct_count = int(np.trace(cm))
    top1_acc = float(correct_count / total_samples)
    top5_acc = float(top5_hits / total_samples)

    print(f"Top-1 Accuracy: {top1_acc * 100:.2f}% ({correct_count}/{total_samples})")
    print(f"Top-5 Accuracy: {top5_acc * 100:.2f}% ({top5_hits}/{total_samples})")
    sys.stdout.flush()

    # 6. Seriations
    print("Computing deterministic matrix seriations...", flush=True)
    order_by_confusion = compute_order_by_confusion(cm, seed=42)
    order_by_recall = compute_order_by_recall(cm)

    # 7. Metadata Object
    metadata = {
        "checkpoint_file": model_path.name,
        "checkpoint_sha256": ckpt_sha256,
        "device": device,
        "dtype": "float32",
        "date": datetime.datetime.now(datetime.timezone.utc).isoformat(),
        "n": int(total_samples),
        "correct_count": correct_count,
        "top1_accuracy": round(top1_acc, 6),
        "top5_accuracy": round(top5_acc, 6),
    }

    # 8. Write confusion_v2.json
    confusion_json_path = out_dir / "confusion_v2.json"
    print(f"Writing {confusion_json_path}...", end=" ", flush=True)
    confusion_payload = {
        "classes": classes,
        "counts": cm.tolist(),
        "order_by_confusion": order_by_confusion,
        "order_by_recall": order_by_recall,
        "metadata": metadata,
    }
    with open(confusion_json_path, "w", encoding="utf-8") as f:
        json.dump(confusion_payload, f, indent=2)
    print(f"Done ({confusion_json_path.stat().st_size:,} bytes)")
    sys.stdout.flush()

    # 9. Write predictions_v2.csv
    predictions_csv_path = out_dir / "predictions_v2.csv"
    print(f"Writing {predictions_csv_path}...", end=" ", flush=True)
    with open(predictions_csv_path, "w", newline="", encoding="utf-8") as f:
        writer = csv.writer(f)
        writer.writerow(["file", "true", "predicted", "confidence", "top5"])
        for file_path, t_idx, p_idx, conf_val, t5_indices in zip(all_files, all_trues, all_preds, all_confs, all_top5s):
            top5_class_names = ";".join([classes[i] for i in t5_indices])
            writer.writerow([
                file_path,
                classes[t_idx],
                classes[p_idx],
                f"{conf_val:.4f}",
                top5_class_names,
            ])
    print(f"Done ({predictions_csv_path.stat().st_size:,} bytes)")
    sys.stdout.flush()

    # 10. Summary Report & Reconciliation Preview
    print("\n" + "=" * 60)
    print("EVALUATION RECONCILIATION SUMMARY")
    print("=" * 60)
    off_diag = cm.copy()
    np.fill_diagonal(off_diag, 0)
    top_indices = np.argsort(off_diag.flatten())[::-1][:10]
    print("Top 10 Most Common Confusions (True -> Predicted):")
    for rank, flat_idx in enumerate(top_indices, 1):
        t_i, p_i = divmod(flat_idx, n_classes)
        cnt = off_diag[t_i, p_i]
        print(f"  {rank:2d}. {classes[t_i]:<20} -> {classes[p_i]:<20} : {cnt:2d}")

    recalls = np.diag(cm).astype(float) / np.maximum(cm.sum(axis=1), 1)
    weak_indices = np.argsort(recalls)[:5]
    print("\n5 Weakest Dishes by Recall:")
    for rank, w_i in enumerate(weak_indices, 1):
        print(f"  {rank:2d}. {classes[w_i]:<20} : {recalls[w_i] * 100:.1f}% ({cm[w_i, w_i]}/{cm[w_i].sum()})")

    print("\nAll export tasks successfully completed.")
    return confusion_payload


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Export Food-101 Confusion Matrix and Predictions")
    parser.add_argument("--limit", type=int, default=None, help="Limit number of test images (for testing/dry-run)")
    parser.add_argument("--batch-size", type=int, default=64, help="Batch size for DataLoader")
    parser.add_argument("--device", type=str, default="cpu", help="Inference device (cpu or cuda)")
    args = parser.parse_args()

    run_export(
        batch_size=args.batch_size,
        limit=args.limit,
        device=args.device,
    )
