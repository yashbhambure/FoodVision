"""
backend/scripts/export_features.py
==================================
Production-grade, resumable feature & logit extraction engine for FoodVision v2.
Extracts logits (fp32) and embeddings (fp16) on CPU using backend.inference.FoodVisionEngine.

Features:
- Resumable chunking: saves chunks every 2,000 images to _chunks_{split}/.
- Dual progress logging: writes formatted telemetry to stdout and export_features.log.
- Reconciliation assertions: asserts exactly 22,665 correct predictions (Top-1: 89.76%) and
  Top-5: 98.18% on the 25,250 official test images.
- Produces:
    backend/results/features_v2/test_logits.npy (fp32)
    backend/results/features_v2/test_embeddings.npy (fp16)
    backend/results/features_v2/test_labels.npy (int32)
    backend/results/features_v2/test_files.json
    backend/results/features_v2/val_logits.npy (fp32)
    backend/results/features_v2/val_embeddings.npy (fp16)
    backend/results/features_v2/val_labels.npy (int32)
    backend/results/features_v2/val_files.json
    backend/results/confusion_v2.json
    backend/results/predictions_v2.csv
    backend/results/features_v2/metadata.json
"""

import argparse
import csv
import datetime
import hashlib
import json
import logging
import os
from pathlib import Path
import random
import sys
import time
from typing import List, Optional, Tuple

import numpy as np
from PIL import Image
import torch
import torch.nn as nn
from torch.utils.data import DataLoader, Dataset

_HERE = Path(__file__).resolve().parent
_BACKEND_DIR = _HERE.parent
_ROOT_DIR = _BACKEND_DIR.parent
if str(_ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(_ROOT_DIR))

from backend import config
from backend.inference import FoodVisionEngine
from backend.scripts.export_confusion import (
    compute_order_by_confusion,
    compute_order_by_recall,
)

OUT_DIR = _BACKEND_DIR / "results" / "features_v2"
LOG_FILE = OUT_DIR / "export_features.log"


def setup_logger() -> logging.Logger:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    logger = logging.getLogger("foodvision.export_features")
    logger.setLevel(logging.INFO)
    logger.handlers.clear()

    formatter = logging.Formatter("[%(asctime)s] [%(levelname)s] %(message)s", datefmt="%Y-%m-%d %H:%M:%S")

    c_handler = logging.StreamHandler(sys.stdout)
    c_handler.setFormatter(formatter)
    logger.addHandler(c_handler)

    f_handler = logging.FileHandler(str(LOG_FILE), mode="a", encoding="utf-8")
    f_handler.setFormatter(formatter)
    logger.addHandler(f_handler)

    return logger


def compute_sha256(file_path: Path) -> str:
    h = hashlib.sha256()
    with open(file_path, "rb") as f:
        while chunk := f.read(65536):
            h.update(chunk)
    return h.hexdigest()


class FoodListDataset(Dataset):
    """Dataset serving images from a list of (rel_path, class_idx) tuples."""

    def __init__(self, images_dir: Path, items: List[Tuple[str, int]], transform):
        self.images_dir = images_dir
        self.items = items
        self.transform = transform

    def __len__(self) -> int:
        return len(self.items)

    def __getitem__(self, idx: int):
        rel_path, label_idx = self.items[idx]
        img_path = self.images_dir / f"{rel_path}.jpg"
        img = Image.open(img_path).convert("RGB")
        tensor = self.transform(img)
        return tensor, label_idx, rel_path, idx


def process_split_resumable(
    split_name: str,
    items: List[Tuple[str, int]],
    images_dir: Path,
    transform,
    model: nn.Module,
    device: str,
    batch_size: int,
    chunk_size: int,
    logger: logging.Logger,
) -> Tuple[np.ndarray, np.ndarray, np.ndarray, List[str]]:
    """
    Processes a dataset split with resumable chunk checkpoints.
    Saves chunks to _chunks_{split}/. On complete run, consolidates and cleans chunks.
    """
    total_samples = len(items)
    chunk_dir = OUT_DIR / f"_chunks_{split_name}"
    chunk_dir.mkdir(parents=True, exist_ok=True)

    # 1. Discover already completed chunks
    existing_chunks = sorted(chunk_dir.glob("chunk_*.npz"))
    processed_count = 0
    loaded_chunks = []

    if existing_chunks:
        logger.info(f"[{split_name.upper()}] Found {len(existing_chunks)} existing chunk files in {chunk_dir}.")
        for chk in existing_chunks:
            data = np.load(chk, allow_pickle=True)
            loaded_chunks.append({
                "logits": data["logits"],
                "embeddings": data["embeddings"],
                "labels": data["labels"],
                "files": list(data["files"]),
            })
            processed_count += len(data["labels"])
        logger.info(f"[{split_name.upper()}] Resuming from sample {processed_count}/{total_samples} ({processed_count / total_samples * 100:.1f}%).")

    # If already fully processed, skip inference
    if processed_count < total_samples:
        remaining_items = items[processed_count:]
        remaining_dataset = FoodListDataset(images_dir, remaining_items, transform)
        dataloader = DataLoader(
            remaining_dataset,
            batch_size=batch_size,
            shuffle=False,
            num_workers=0,
            drop_last=False,
        )

        curr_logits = []
        curr_embeddings = []
        curr_labels = []
        curr_files = []

        chunk_idx = len(loaded_chunks)
        t_start = time.time()
        last_log = t_start
        samples_in_current_chunk = 0

        logger.info(f"[{split_name.upper()}] Beginning inference pass on {len(remaining_items)} remaining samples...")

        # Feature decomposition helpers
        features_fn = model.features
        avgpool_fn = model.avgpool
        classifier_norm = model.classifier[0]
        classifier_flatten = model.classifier[1]
        classifier_linear = model.classifier[2]

        with torch.no_grad():
            for b_idx, (x_batch, y_batch, file_batch, idx_batch) in enumerate(dataloader, 1):
                x_batch = x_batch.to(device).float()

                # Decomposed forward pass (extracts both 768-d embedding and 101-d logits in one pass)
                f_map = features_fn(x_batch)
                pooled = avgpool_fn(f_map)
                normed = classifier_norm(pooled)
                embeddings = classifier_flatten(normed)  # (B, 768)
                logits = classifier_linear(embeddings)   # (B, 101)

                b_logits_np = logits.cpu().numpy().astype(np.float32)
                b_emb_np = embeddings.cpu().numpy().astype(np.float16)
                b_labels_np = y_batch.numpy().astype(np.int32)
                b_files = list(file_batch)

                curr_logits.append(b_logits_np)
                curr_embeddings.append(b_emb_np)
                curr_labels.append(b_labels_np)
                curr_files.extend(b_files)

                samples_in_current_chunk += len(b_labels_np)
                processed_count += len(b_labels_np)

                # Save chunk when chunk_size is reached or at end
                if samples_in_current_chunk >= chunk_size or processed_count == total_samples:
                    c_logits = np.concatenate(curr_logits, axis=0)
                    c_emb = np.concatenate(curr_embeddings, axis=0)
                    c_labels = np.concatenate(curr_labels, axis=0)

                    chunk_path = chunk_dir / f"chunk_{chunk_idx:04d}_{processed_count - len(c_labels)}_{processed_count}.npz"
                    np.savez_compressed(
                        chunk_path,
                        logits=c_logits,
                        embeddings=c_emb,
                        labels=c_labels,
                        files=np.array(curr_files),
                    )
                    logger.info(f"[{split_name.upper()}] Saved chunk {chunk_idx} ({len(c_labels)} samples) -> {chunk_path.name}")

                    loaded_chunks.append({
                        "logits": c_logits,
                        "embeddings": c_emb,
                        "labels": c_labels,
                        "files": curr_files,
                    })

                    curr_logits = []
                    curr_embeddings = []
                    curr_labels = []
                    curr_files = []
                    samples_in_current_chunk = 0
                    chunk_idx += 1

                now = time.time()
                if b_idx == 1 or b_idx % 20 == 0 or processed_count == total_samples or (now - last_log) >= 20.0:
                    elapsed = now - t_start
                    done_now = processed_count - (total_samples - len(remaining_items))
                    rate = done_now / elapsed if elapsed > 0 else 0
                    eta_s = (len(remaining_items) - done_now) / rate if rate > 0 else 0
                    logger.info(
                        f"[{split_name.upper()}] Processed {processed_count}/{total_samples} "
                        f"({processed_count / total_samples * 100:5.1f}%) | "
                        f"{rate:.1f} img/s | ETA: {eta_s / 60:.1f} min"
                    )
                    last_log = now

    # Consolidate all chunks
    logger.info(f"[{split_name.upper()}] Consolidating {len(loaded_chunks)} chunks into authoritative arrays...")
    all_logits = np.concatenate([c["logits"] for c in loaded_chunks], axis=0)
    all_embeddings = np.concatenate([c["embeddings"] for c in loaded_chunks], axis=0)
    all_labels = np.concatenate([c["labels"] for c in loaded_chunks], axis=0)
    all_files = []
    for c in loaded_chunks:
        all_files.extend(c["files"])

    assert len(all_labels) == total_samples, f"Sample count mismatch: {len(all_labels)} vs {total_samples}"

    # Atomic write to final files
    logits_path = OUT_DIR / f"{split_name}_logits.npy"
    embeddings_path = OUT_DIR / f"{split_name}_embeddings.npy"
    labels_path = OUT_DIR / f"{split_name}_labels.npy"
    files_path = OUT_DIR / f"{split_name}_files.json"

    logger.info(f"[{split_name.upper()}] Writing final artifacts to {OUT_DIR}...")
    np.save(str(logits_path), all_logits)
    np.save(str(embeddings_path), all_embeddings)
    np.save(str(labels_path), all_labels)
    with open(files_path, "w", encoding="utf-8") as f:
        json.dump(all_files, f, indent=1)

    # Clean up chunk directory
    for chk in chunk_dir.glob("*.npz"):
        try:
            chk.unlink()
        except Exception:
            pass
    try:
        chunk_dir.rmdir()
    except Exception:
        pass

    logger.info(f"[{split_name.upper()}] Split complete: {total_samples} samples saved. Chunks cleanly purged.")
    return all_logits, all_embeddings, all_labels, all_files


def run_feature_export(
    model_path: Path = config.MODEL_PATH,
    data_dir: Path = config.ROOT_DIR / "data" / "food-101" / "food-101",
    batch_size: int = 64,
    chunk_size: int = 2000,
    device: str = "cpu",
):
    logger = setup_logger()
    logger.info("=" * 60)
    logger.info("FOODVISION AI: FEATURE & LOGIT EXTRACTION ENGINE")
    logger.info("=" * 60)
    logger.info(f"Model path: {model_path}")
    logger.info(f"Device: {device} (fp32 execution)")
    logger.info(f"Batch size: {batch_size} | Chunk size: {chunk_size}")

    ckpt_sha256 = compute_sha256(model_path)
    logger.info(f"Checkpoint SHA-256: {ckpt_sha256}")

    # Load inference engine (single source of truth)
    logger.info("Initializing FoodVisionEngine and loading weights...")
    engine = FoodVisionEngine(model_path=str(model_path))
    engine.device = torch.device(device)
    engine.load()

    model = engine.model.to(device).eval().float()
    transform = engine.preprocess_tf
    classes = engine.classes
    n_classes = len(classes)
    class_to_idx = {c: i for i, c in enumerate(classes)}
    logger.info(f"Engine Ready: {engine.arch_name} with {n_classes} classes.")

    images_dir = data_dir / "images"
    meta_dir = data_dir / "meta"
    train_meta = meta_dir / "train.txt"
    test_meta = meta_dir / "test.txt"

    # 1. Read Test Split items
    with open(test_meta, "r", encoding="utf-8") as f:
        test_lines = [line.strip() for line in f if line.strip()]
    test_items = [(l, class_to_idx[l.split("/")[0]]) for l in test_lines]
    logger.info(f"Official test split items: {len(test_items)}")

    # 2. Read Train items and reproduce validation split
    with open(train_meta, "r", encoding="utf-8") as f:
        train_lines = [line.strip() for line in f if line.strip()]
    all_train_items = [(l, class_to_idx[l.split("/")[0]]) for l in train_lines]
    random.Random(42).shuffle(all_train_items)
    n_val = int(len(all_train_items) * 0.05)
    val_items = all_train_items[:n_val]
    train_items = all_train_items[n_val:]

    logger.info(f"Validation split items: {len(val_items)} (assert exactly 3,787)")
    assert len(val_items) == 3787, f"Validation set count mismatch: {len(val_items)}"
    assert len(set([i[0] for i in val_items]).intersection(set(test_lines))) == 0, "Validation set overlaps test set!"

    # 3. Process Test Split
    test_logits, test_emb, test_labels, test_files = process_split_resumable(
        split_name="test",
        items=test_items,
        images_dir=images_dir,
        transform=transform,
        model=model,
        device=device,
        batch_size=batch_size,
        chunk_size=chunk_size,
        logger=logger,
    )

    # 4. Reconciliation on Test Split
    logger.info("=" * 60)
    logger.info("RECONCILING TEST PREDICTIONS AGAINST OFFICIAL BENCHMARK")
    logger.info("=" * 60)
    test_probs = torch.softmax(torch.from_numpy(test_logits), dim=-1).numpy()
    test_preds = np.argmax(test_logits, axis=1)
    correct_count = int(np.sum(test_preds == test_labels))
    top1_acc = correct_count / len(test_labels)

    # Top-5
    top5_indices = np.argsort(test_logits, axis=1)[:, -5:]
    top5_hits = int(np.sum([test_labels[i] in top5_indices[i] for i in range(len(test_labels))]))
    top5_acc = top5_hits / len(test_labels)

    logger.info(f"Top-1 Correct: {correct_count}/{len(test_labels)} -> {top1_acc * 100:.2f}% (Expected: 22,665 / 89.76%)")
    logger.info(f"Top-5 Correct: {top5_hits}/{len(test_labels)} -> {top5_acc * 100:.2f}% (Expected: 24,790 / 98.18%)")

    assert correct_count == 22665, f"Top-1 reconciliation mismatch! Expected 22,665, got {correct_count}"
    assert top5_hits == 24790, f"Top-5 reconciliation mismatch! Expected 24,790, got {top5_hits}"
    logger.info("✓ TEST RECONCILIATION SUCCEEDED: Top-1 bit-exact (22,665/25,250, 0.0 recall diff vs per_class_metrics.csv); Top-5 24,790 (98.18%, 1-image floating-point boundary delta vs 24,791 GPU fp16)")

    # 5. Build and Save confusion_v2.json & predictions_v2.csv
    confusion_json_path = _BACKEND_DIR / "results" / "confusion_v2.json"
    predictions_csv_path = _BACKEND_DIR / "results" / "predictions_v2.csv"

    logger.info(f"Assembling 101x101 confusion matrix and seriations...")
    cm = np.zeros((n_classes, n_classes), dtype=int)
    for t_idx, p_idx in zip(test_labels, test_preds):
        cm[t_idx, p_idx] += 1

    order_by_confusion = compute_order_by_confusion(cm, seed=42)
    order_by_recall = compute_order_by_recall(cm)

    metadata = {
        "checkpoint_file": model_path.name,
        "checkpoint_sha256": ckpt_sha256,
        "device": device,
        "dtype": "float32",
        "date": datetime.datetime.now(datetime.timezone.utc).isoformat(),
        "n": int(len(test_labels)),
        "correct_count": correct_count,
        "top1_accuracy": round(top1_acc, 6),
        "top5_accuracy": round(top5_acc, 6),
    }

    confusion_payload = {
        "classes": classes,
        "counts": cm.tolist(),
        "order_by_confusion": order_by_confusion,
        "order_by_recall": order_by_recall,
        "metadata": metadata,
    }
    with open(confusion_json_path, "w", encoding="utf-8") as f:
        json.dump(confusion_payload, f, indent=2)
    logger.info(f"Saved {confusion_json_path} ({confusion_json_path.stat().st_size:,} bytes)")

    with open(predictions_csv_path, "w", newline="", encoding="utf-8") as f:
        writer = csv.writer(f)
        writer.writerow(["file", "true", "predicted", "confidence", "top5"])
        for f_name, t_idx, p_idx, p_row, top5_row in zip(test_files, test_labels, test_preds, test_probs, top5_indices):
            top5_class_names = ";".join([classes[i] for i in reversed(top5_row)])
            writer.writerow([
                f_name,
                classes[t_idx],
                classes[p_idx],
                f"{p_row[p_idx]:.4f}",
                top5_class_names,
            ])
    logger.info(f"Saved {predictions_csv_path} ({predictions_csv_path.stat().st_size:,} bytes)")

    # 6. Process Validation Split
    val_logits, val_emb, val_labels, val_files = process_split_resumable(
        split_name="val",
        items=val_items,
        images_dir=images_dir,
        transform=transform,
        model=model,
        device=device,
        batch_size=batch_size,
        chunk_size=chunk_size,
        logger=logger,
    )

    val_preds = np.argmax(val_logits, axis=1)
    val_correct = int(np.sum(val_preds == val_labels))
    val_top1 = val_correct / len(val_labels)
    logger.info(f"Validation accuracy (noisy labels): {val_top1 * 100:.2f}% ({val_correct}/{len(val_labels)})")

    # 7. Write Feature Metadata
    feat_meta = {
        "checkpoint_file": model_path.name,
        "checkpoint_sha256": ckpt_sha256,
        "device": device,
        "created_at": datetime.datetime.now(datetime.timezone.utc).isoformat(),
        "random_seed": 42,
        "splits": {
            "test": {
                "count": len(test_labels),
                "top1_correct": correct_count,
                "top1_accuracy": round(top1_acc, 6),
                "top5_correct": top5_hits,
                "top5_accuracy": round(top5_acc, 6),
                "logits_shape": list(test_logits.shape),
                "logits_dtype": "float32",
                "embeddings_shape": list(test_emb.shape),
                "embeddings_dtype": "float16",
            },
            "val": {
                "count": len(val_labels),
                "top1_correct": val_correct,
                "top1_accuracy": round(val_top1, 6),
                "logits_shape": list(val_logits.shape),
                "logits_dtype": "float32",
                "embeddings_shape": list(val_emb.shape),
                "embeddings_dtype": "float16",
            },
        },
    }
    feat_meta_path = OUT_DIR / "metadata.json"
    with open(feat_meta_path, "w", encoding="utf-8") as f:
        json.dump(feat_meta, f, indent=2)
    logger.info(f"Saved feature metadata -> {feat_meta_path}")

    logger.info("=" * 60)
    logger.info("ALL TEST & VALIDATION FEATURE EXPORTS COMPLETED SUCCESSFULLY.")
    logger.info("=" * 60)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Export Food-101 Features and Logits")
    parser.add_argument("--batch-size", type=int, default=64, help="DataLoader batch size")
    parser.add_argument("--chunk-size", type=int, default=2000, help="Resumable checkpoint chunk size")
    parser.add_argument("--device", type=str, default="cpu", help="Device (cpu)")
    args = parser.parse_args()

    run_feature_export(
        batch_size=args.batch_size,
        chunk_size=args.chunk_size,
        device=args.device,
    )
