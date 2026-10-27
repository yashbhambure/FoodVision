import argparse
import csv
import json
import math
import os
import random
import time

from PIL import Image, ImageDraw
import torch
import torch.nn as nn
from torch.utils.data import DataLoader, Dataset
from torchvision import models, transforms

HERE = os.path.dirname(os.path.abspath(__file__))
BACKEND_DIR = os.path.dirname(HERE)  # backend/ directory
ROOT_DIR = os.path.dirname(BACKEND_DIR)  # project root (for data/)
DEFAULT_DATA_DIR = os.path.join(ROOT_DIR, "data", "food-101", "food-101")
DEFAULT_MODEL_PATH = os.path.join(BACKEND_DIR, "foodvision.pth")
DEFAULT_RESULTS_DIR = os.path.join(BACKEND_DIR, "results")

MEAN = [0.485, 0.456, 0.406]
STD = [0.229, 0.224, 0.225]

eval_tf = transforms.Compose([
    transforms.Resize(256),
    transforms.CenterCrop(224),
    transforms.ToTensor(),
    transforms.Normalize(MEAN, STD),
])


class Food101Dataset(Dataset):
    """Dataset supporting both test split and deterministic stratified validation split."""

    def __init__(self, data_dir, class_to_idx, split="val", limit_per_class=None, seed=42):
        self.data_dir = data_dir
        self.images_dir = os.path.join(data_dir, "images")

        if split == "test":
            txt_path = os.path.join(data_dir, "meta", "test.txt")
        else:
            txt_path = os.path.join(data_dir, "meta", "train.txt")

        if not os.path.isfile(txt_path):
            raise FileNotFoundError(f"Split file not found: {txt_path}")

        with open(txt_path, "r", encoding="utf-8") as f:
            lines = [line.strip() for line in f if line.strip()]

        by_class = {}
        for line in lines:
            c = line.split("/")[0]
            if c in class_to_idx:
                by_class.setdefault(c, []).append((line, class_to_idx[c]))

        rng = random.Random(seed)
        self.items = []

        for c in sorted(by_class.keys()):
            bucket = by_class[c]
            if split == "val":
                # For validation from train.txt, take from the tail of the list after deterministic shuffle
                # to keep it isolated from typical head samples
                rng.shuffle(bucket)
                if limit_per_class is not None and limit_per_class > 0:
                    bucket = bucket[:limit_per_class]
            else:
                if limit_per_class is not None and limit_per_class > 0:
                    bucket = bucket[:limit_per_class]

            self.items.extend(bucket)

    def __len__(self):
        return len(self.items)

    def __getitem__(self, idx):
        rel_path, label = self.items[idx]
        full_path = os.path.join(self.images_dir, rel_path + ".jpg")
        with Image.open(full_path) as img:
            tensor = eval_tf(img.convert("RGB"))
        return tensor, label, rel_path


def render_confusion_matrix_png(cm, classes, out_path, title="Confusion Matrix"):
    """Renders a row-normalized confusion matrix heatmap as a PNG using PIL."""
    n = len(classes)
    cell_size = 6
    margin_left = 120
    margin_top = 80
    margin_right = 60
    margin_bottom = 60

    img_w = margin_left + n * cell_size + margin_right
    img_h = margin_top + n * cell_size + margin_bottom

    img = Image.new("RGB", (img_w, img_h), color=(255, 255, 255))
    draw = ImageDraw.Draw(img)

    # Title
    draw.text((margin_left, 25), title, fill=(20, 20, 20))

    # Normalize rows
    row_sums = cm.sum(dim=1, keepdim=True).clamp(min=1)
    norm_cm = (cm.float() / row_sums).numpy()

    for i in range(n):
        for j in range(n):
            val = float(norm_cm[i, j])
            # Palette: White (0.0) -> Cyan -> Dark Blue (1.0)
            r = int(255 * (1.0 - val * 0.9))
            g = int(255 * (1.0 - val * 0.6))
            b = int(255 * (1.0 - val * 0.1))
            x0 = margin_left + j * cell_size
            y0 = margin_top + i * cell_size
            draw.rectangle([x0, y0, x0 + cell_size - 1, y0 + cell_size - 1], fill=(r, g, b))

    # Outer border
    draw.rectangle(
        [margin_left - 1, margin_top - 1, margin_left + n * cell_size, margin_top + n * cell_size],
        outline=(100, 100, 100),
    )

    # Axis labels
    draw.text((margin_left + (n * cell_size) // 2 - 40, img_h - 40), "Predicted Class Index", fill=(50, 50, 50))
    draw.text((15, margin_top + (n * cell_size) // 2 - 10), "True Class Index", fill=(50, 50, 50))

    img.save(out_path)


def compute_paired_statistics(n11, n10, n01, n00, total):
    """
    Computes contingency table, net gains, McNemar's test with continuity correction,
    exact binomial test p-value, paired standard error, and 95% confidence interval.
    """
    b = n01  # baseline wrong, TTA right (corrected by TTA)
    c = n10  # baseline right, TTA wrong (made incorrect by TTA)
    net_gain = b - c
    abs_diff_pct = (net_gain / total) * 100.0

    # Paired standard error for difference between two correlated proportions
    # SE = sqrt((b + c) - (b - c)^2 / N) / N
    variance = (b + c) - ((b - c) ** 2) / total
    se_pct = (math.sqrt(max(0.0, variance)) / total) * 100.0
    ci_lower = abs_diff_pct - 1.95996 * se_pct
    ci_upper = abs_diff_pct + 1.95996 * se_pct

    # McNemar's test with Edwards continuity correction
    discordant = b + c
    if discordant > 0:
        chi2 = ((abs(b - c) - 1.0) ** 2) / discordant
        p_value_mcnemar = math.erfc(math.sqrt(chi2 / 2.0))

        # Exact binomial two-sided p-value
        k = min(b, c)
        if discordant <= 1000:
            p_single_tail = sum(math.comb(discordant, i) for i in range(k + 1)) / (2 ** discordant)
            p_value_exact = min(1.0, 2.0 * p_single_tail)
        else:
            z = (abs(b - c) - 1.0) / math.sqrt(discordant)
            p_value_exact = math.erfc(z / math.sqrt(2.0))
    else:
        chi2 = 0.0
        p_value_mcnemar = 1.0
        p_value_exact = 1.0

    return {
        "contingency_table": {
            "both_correct_n11": n11,
            "baseline_only_correct_n10": n10,
            "tta_only_correct_n01": n01,
            "both_incorrect_n00": n00,
        },
        "net_additional_correct_top1": net_gain,
        "absolute_accuracy_diff_pct": round(abs_diff_pct, 4),
        "paired_std_error_pct": round(se_pct, 4),
        "ci_95_lower_pct": round(ci_lower, 4),
        "ci_95_upper_pct": round(ci_upper, 4),
        "mcnemar_chi2": round(chi2, 4),
        "mcnemar_p_value": float(f"{p_value_mcnemar:.6e}") if p_value_mcnemar < 0.0001 else round(p_value_mcnemar, 5),
        "exact_binomial_p_value": float(f"{p_value_exact:.6e}") if p_value_exact < 0.0001 else round(p_value_exact, 5),
    }


def compare_tta_on_split(
    model_path=DEFAULT_MODEL_PATH,
    data_dir=DEFAULT_DATA_DIR,
    split="val",
    limit_per_class=10,
    batch_size=32,
    output_dir=DEFAULT_RESULTS_DIR,
):
    os.makedirs(output_dir, exist_ok=True)
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    if device.type == "cpu":
        torch.set_num_threads(8)

    print(f"Device: {device} (PyTorch threads: {torch.get_num_threads()})")
    print(f"Loading model: {model_path}")

    ckpt = torch.load(model_path, map_location=device)
    classes = ckpt["classes"]
    n_classes = len(classes)
    class_to_idx = {c: i for i, c in enumerate(classes)}

    model = models.efficientnet_b0()
    model.classifier[1] = nn.Linear(model.classifier[1].in_features, n_classes)
    model.load_state_dict(ckpt["model"])
    model.to(device)
    if device.type == "cpu":
        model = model.to(memory_format=torch.channels_last)
    model.eval()

    # Normalize limit_per_class: 0 or None means evaluate full split
    actual_limit = None if (limit_per_class is None or limit_per_class <= 0) else limit_per_class

    print(f"\nLoading '{split}' dataset split (limit_per_class={actual_limit if actual_limit else 'ALL'})...")
    ds = Food101Dataset(data_dir, class_to_idx, split=split, limit_per_class=actual_limit, seed=42)
    total_samples = len(ds)
    print(f"Total evaluated samples: {total_samples} across {n_classes} classes")
    dl = DataLoader(ds, batch_size=batch_size, shuffle=False, num_workers=0)

    # Accumulators for Baseline
    base_loss_sum = 0.0
    base_correct_top1 = 0
    base_correct_top5 = 0
    base_time_sec = 0.0

    # Accumulators for TTA
    tta_loss_sum = 0.0
    tta_correct_top1 = 0
    tta_correct_top5 = 0
    tta_time_sec = 0.0

    all_targets = []
    all_base_preds = []
    all_tta_preds = []

    # Paired sample records
    paired_records = []

    # Contingency counts
    n11 = 0  # both correct
    n10 = 0  # baseline correct, TTA incorrect
    n01 = 0  # baseline incorrect, TTA correct
    n00 = 0  # both incorrect

    print("\n--- Running Paired Evaluation (Standard Single Pass vs TTA on Identical Samples) ---")
    start_total_wall = time.time()

    with torch.inference_mode():
        for batch_idx, (images, targets, rel_paths) in enumerate(dl):
            b = images.size(0)
            images_dev = images.to(device)
            if device.type == "cpu":
                images_dev = images_dev.to(memory_format=torch.channels_last)
            targets_dev = targets.to(device)

            # 1. Baseline Inference timing
            t_b0 = time.perf_counter()
            logits_orig = model(images_dev)
            probs_orig = torch.softmax(logits_orig, dim=1)
            base_elapsed_batch = time.perf_counter() - t_b0
            base_time_sec += base_elapsed_batch

            # 2. TTA Flipped Inference timing
            t_t0 = time.perf_counter()
            images_flipped = torch.flip(images_dev, dims=[-1])
            logits_flipped = model(images_flipped)
            probs_flipped = torch.softmax(logits_flipped, dim=1)
            probs_tta = 0.5 * (probs_orig + probs_flipped)
            tta_elapsed_batch = (time.perf_counter() - t_t0) + base_elapsed_batch
            tta_time_sec += tta_elapsed_batch

            # Loss calculations
            base_gather_p = probs_orig.gather(1, targets_dev.unsqueeze(1)).clamp(min=1e-12)
            base_loss = -torch.log(base_gather_p).sum().item()
            base_loss_sum += base_loss

            tta_gather_p = probs_tta.gather(1, targets_dev.unsqueeze(1)).clamp(min=1e-12)
            tta_loss = -torch.log(tta_gather_p).sum().item()
            tta_loss_sum += tta_loss

            # Predictions
            base_confs, base_preds = probs_orig.max(dim=1)
            base_top5 = probs_orig.topk(min(5, n_classes), dim=1).indices

            tta_confs, tta_preds = probs_tta.max(dim=1)
            tta_top5 = probs_tta.topk(min(5, n_classes), dim=1).indices

            base_top1_hits = (base_preds == targets_dev).cpu()
            base_top5_hits = (base_top5 == targets_dev.unsqueeze(1)).any(dim=1).cpu()

            tta_top1_hits = (tta_preds == targets_dev).cpu()
            tta_top5_hits = (tta_top5 == targets_dev.unsqueeze(1)).any(dim=1).cpu()

            base_correct_top1 += base_top1_hits.sum().item()
            base_correct_top5 += base_top5_hits.sum().item()

            tta_correct_top1 += tta_top1_hits.sum().item()
            tta_correct_top5 += tta_top5_hits.sum().item()

            all_targets.append(targets.cpu())
            all_base_preds.append(base_preds.cpu())
            all_tta_preds.append(tta_preds.cpu())

            # Paired sample analysis
            for i in range(b):
                rel_p = rel_paths[i]
                t_idx = targets[i].item()

                bp_idx = base_preds[i].item()
                bp_conf = base_confs[i].item()
                b_corr = bool(base_top1_hits[i].item())

                tp_idx = tta_preds[i].item()
                tp_conf = tta_confs[i].item()
                t_corr = bool(tta_top1_hits[i].item())

                # Categorize change
                if not b_corr and t_corr:
                    change_cat = "corrected_by_tta"
                    n01 += 1
                elif b_corr and not t_corr:
                    change_cat = "made_incorrect_by_tta"
                    n10 += 1
                elif b_corr and t_corr:
                    change_cat = "unchanged_correct"
                    n11 += 1
                else:
                    change_cat = "unchanged_incorrect"
                    n00 += 1

                gt_prob_base = probs_orig[i, t_idx].item()
                gt_prob_tta = probs_tta[i, t_idx].item()
                gt_prob_diff = gt_prob_tta - gt_prob_base

                b_top5_list = [classes[idx] for idx in base_top5[i].tolist()]
                t_top5_list = [classes[idx] for idx in tta_top5[i].tolist()]

                paired_records.append({
                    "image_path": rel_p + ".jpg",
                    "ground_truth": classes[t_idx],
                    "ground_truth_idx": t_idx,
                    "baseline_pred": classes[bp_idx],
                    "baseline_conf": round(bp_conf, 4),
                    "baseline_correct": b_corr,
                    "tta_pred": classes[tp_idx],
                    "tta_conf": round(tp_conf, 4),
                    "tta_correct": t_corr,
                    "change_category": change_cat,
                    "confidence_shift": round(tp_conf - bp_conf, 4),
                    "ground_truth_prob_baseline": round(gt_prob_base, 4),
                    "ground_truth_prob_tta": round(gt_prob_tta, 4),
                    "ground_truth_prob_gain": round(gt_prob_diff, 4),
                    "baseline_top5": ";".join(b_top5_list),
                    "tta_top5": ";".join(t_top5_list),
                })

            if (batch_idx + 1) % 50 == 0 or (batch_idx + 1) == len(dl):
                processed_count = min((batch_idx + 1) * batch_size, total_samples)
                pct = (processed_count / total_samples) * 100.0
                elapsed_now = time.time() - start_total_wall
                print(
                    f"  [{processed_count:5d}/{total_samples}] images ({pct:5.1f}%) | "
                    f"Wall: {elapsed_now:5.1f}s | "
                    f"Baseline Acc: {(base_correct_top1 / processed_count) * 100:.2f}% | "
                    f"TTA Acc: {(tta_correct_top1 / processed_count) * 100:.2f}%",
                    flush=True,
                )

    wall_total_sec = time.time() - start_total_wall
    y_true = torch.cat(all_targets)
    y_base = torch.cat(all_base_preds)
    y_tta = torch.cat(all_tta_preds)

    # 1. Summary metrics
    base_top1_acc = (base_correct_top1 / total_samples) * 100.0
    base_top5_acc = (base_correct_top5 / total_samples) * 100.0
    base_avg_loss = base_loss_sum / total_samples
    base_latency_ms = (base_time_sec / total_samples) * 1000.0
    base_throughput = total_samples / base_time_sec

    tta_top1_acc = (tta_correct_top1 / total_samples) * 100.0
    tta_top5_acc = (tta_correct_top5 / total_samples) * 100.0
    tta_avg_loss = tta_loss_sum / total_samples
    tta_latency_ms = (tta_time_sec / total_samples) * 1000.0
    tta_throughput = total_samples / tta_time_sec

    # 2. Paired statistical analysis
    stats = compute_paired_statistics(n11, n10, n01, n00, total_samples)

    # 3. Per-class metrics & Confusion Matrices
    cm_base = torch.bincount(y_true * n_classes + y_base, minlength=n_classes * n_classes).reshape(n_classes, n_classes)
    cm_tta = torch.bincount(y_true * n_classes + y_tta, minlength=n_classes * n_classes).reshape(n_classes, n_classes)

    tp_b = cm_base.diag().float()
    support = cm_base.sum(dim=1).float()
    pred_b = cm_base.sum(dim=0).float()
    recall_b = (tp_b / support.clamp(min=1)).numpy()
    prec_b = (tp_b / pred_b.clamp(min=1)).numpy()
    f1_b = 2 * prec_b * recall_b / (prec_b + recall_b + 1e-9)

    tp_t = cm_tta.diag().float()
    pred_t = cm_tta.sum(dim=0).float()
    recall_t = (tp_t / support.clamp(min=1)).numpy()
    prec_t = (tp_t / pred_t.clamp(min=1)).numpy()
    f1_t = 2 * prec_t * recall_t / (prec_t + recall_t + 1e-9)

    improved_classes = []
    regressed_classes = []
    unchanged_classes = []
    diff_rows = []

    for i in range(n_classes):
        c_name = classes[i]
        b_acc = round(float(recall_b[i] * 100.0), 2)
        t_acc = round(float(recall_t[i] * 100.0), 2)
        diff_acc = round(t_acc - b_acc, 2)

        b_pr = round(float(prec_b[i] * 100.0), 2)
        t_pr = round(float(prec_t[i] * 100.0), 2)
        b_f1 = round(float(f1_b[i] * 100.0), 2)
        t_f1 = round(float(f1_t[i] * 100.0), 2)

        diff_rows.append({
            "class": c_name,
            "support": int(support[i].item()),
            "baseline_accuracy": b_acc,
            "tta_accuracy": t_acc,
            "accuracy_diff": diff_acc,
            "baseline_precision": b_pr,
            "tta_precision": t_pr,
            "baseline_f1": b_f1,
            "tta_f1": t_f1,
            "f1_diff": round(t_f1 - b_f1, 2),
        })

        if diff_acc > 0:
            improved_classes.append((c_name, diff_acc))
        elif diff_acc < 0:
            regressed_classes.append((c_name, diff_acc))
        else:
            unchanged_classes.append(c_name)

    # 4. Save artifacts
    # A. Paired prediction changes CSV
    paired_csv = os.path.join(output_dir, f"tta_paired_prediction_changes_{split}.csv")
    fieldnames = [
        "image_path", "ground_truth", "ground_truth_idx",
        "baseline_pred", "baseline_conf", "baseline_correct",
        "tta_pred", "tta_conf", "tta_correct",
        "change_category", "confidence_shift",
        "ground_truth_prob_baseline", "ground_truth_prob_tta", "ground_truth_prob_gain",
        "baseline_top5", "tta_top5",
    ]
    with open(paired_csv, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=fieldnames)
        w.writeheader()
        w.writerows(paired_records)

    # B. Per-class diff CSV
    diff_csv = os.path.join(output_dir, f"tta_per_class_diff_{split}.csv")
    with open(diff_csv, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=[
            "class", "support", "baseline_accuracy", "tta_accuracy", "accuracy_diff",
            "baseline_precision", "tta_precision", "baseline_f1", "tta_f1", "f1_diff",
        ])
        w.writeheader()
        w.writerows(diff_rows)

    # C. Confusion matrix PNGs
    cm_base_png = os.path.join(output_dir, f"confusion_matrix_baseline_{split}.png")
    cm_tta_png = os.path.join(output_dir, f"confusion_matrix_tta_{split}.png")
    render_confusion_matrix_png(cm_base, classes, cm_base_png, title=f"Baseline Food-101 Confusion Matrix ({split.upper()})")
    render_confusion_matrix_png(cm_tta, classes, cm_tta_png, title=f"TTA Food-101 Confusion Matrix ({split.upper()})")

    # D. Summary JSON
    summary_json = os.path.join(output_dir, f"tta_comparison_{split}.json")
    comparison_data = {
        "split": split,
        "samples_evaluated": total_samples,
        "total_wall_time_sec": round(wall_total_sec, 2),
        "baseline": {
            "top1_acc": round(base_top1_acc, 2),
            "top5_acc": round(base_top5_acc, 2),
            "loss": round(base_avg_loss, 4),
            "latency_ms": round(base_latency_ms, 2),
            "throughput_img_sec": round(base_throughput, 2),
            "macro_precision": round(float(prec_b.mean() * 100.0), 2),
            "macro_recall": round(float(recall_b.mean() * 100.0), 2),
            "macro_f1": round(float(f1_b.mean() * 100.0), 2),
        },
        "tta": {
            "top1_acc": round(tta_top1_acc, 2),
            "top5_acc": round(tta_top5_acc, 2),
            "loss": round(tta_avg_loss, 4),
            "latency_ms": round(tta_latency_ms, 2),
            "throughput_img_sec": round(tta_throughput, 2),
            "macro_precision": round(float(prec_t.mean() * 100.0), 2),
            "macro_recall": round(float(recall_t.mean() * 100.0), 2),
            "macro_f1": round(float(f1_t.mean() * 100.0), 2),
        },
        "paired_analysis": stats,
        "class_breakdown": {
            "num_classes_improved": len(improved_classes),
            "num_classes_regressed": len(regressed_classes),
            "num_classes_unchanged": len(unchanged_classes),
            "top_improved": sorted(improved_classes, key=lambda x: x[1], reverse=True)[:5],
            "top_regressed": sorted(regressed_classes, key=lambda x: x[1])[:5],
        },
    }
    with open(summary_json, "w", encoding="utf-8") as f:
        json.dump(comparison_data, f, indent=2)

    # 5. Print comprehensive console report
    print("\n" + "=" * 80)
    print(f"TEST-TIME AUGMENTATION (TTA) COMPREHENSIVE BENCHMARK -- '{split.upper()}' SPLIT")
    print("=" * 80)
    print(f"{'Metric':<30} | {'Baseline (Standard)':<20} | {'TTA (Horizontal Flip)':<22} | {'Change':<15}")
    print("-" * 80)
    print(f"{'Top-1 Accuracy':<30} | {base_top1_acc:18.2f}% | {tta_top1_acc:20.2f}% | {stats['absolute_accuracy_diff_pct']:+13.2f}%")
    print(f"{'Top-5 Accuracy':<30} | {base_top5_acc:18.2f}% | {tta_top5_acc:20.2f}% | {tta_top5_acc - base_top5_acc:+13.2f}%")
    print(f"{'Cross-Entropy Loss':<30} | {base_avg_loss:18.4f}  | {tta_avg_loss:20.4f}  | {tta_avg_loss - base_avg_loss:+13.4f}")
    print(f"{'Macro F1 Score':<30} | {float(f1_b.mean()*100.0):18.2f}% | {float(f1_t.mean()*100.0):20.2f}% | {float((f1_t.mean()-f1_b.mean())*100.0):+13.2f}%")
    print(f"{'Inference Latency':<30} | {base_latency_ms:15.1f} ms | {tta_latency_ms:17.1f} ms | +{tta_latency_ms - base_latency_ms:10.1f} ms ({tta_latency_ms / max(base_latency_ms, 1e-5):.2f}x)")
    print(f"{'Throughput':<30} | {base_throughput:13.1f} img/s | {tta_throughput:15.1f} img/s | {tta_throughput - base_throughput:+12.1f} img/s")
    print("=" * 80)
    print("PAIRED PREDICTION CONTINGENCY TABLE & STATISTICAL SIGNIFICANCE:")
    print(f"  Both Correct (n11):               {n11:6d} ({n11 / total_samples * 100:.2f}%)")
    print(f"  Both Incorrect (n00):             {n00:6d} ({n00 / total_samples * 100:.2f}%)")
    print(f"  Corrected by TTA (n01):           {n01:6d} (Incorrect -> Correct)")
    print(f"  Made Incorrect by TTA (n10):      {n10:6d} (Correct -> Incorrect)")
    print(f"  Net Top-1 Predictions Gained:     {stats['net_additional_correct_top1']:+6d} ({stats['absolute_accuracy_diff_pct']:+.2f} percentage points)")
    print(f"  Paired 95% Confidence Interval:   [{stats['ci_95_lower_pct']:+.2f}%, {stats['ci_95_upper_pct']:+.2f}%] (SE = {stats['paired_std_error_pct']:.4f}%)")
    print(f"  McNemar Chi-Square (corrected):   {stats['mcnemar_chi2']:.4f} (p-value = {stats['mcnemar_p_value']})")
    print(f"  Exact Two-Sided Binomial p-value: {stats['exact_binomial_p_value']}")
    print("-" * 80)
    print(f"Per-Class Breakdown: {len(improved_classes)} improved, {len(regressed_classes)} regressed, {len(unchanged_classes)} unchanged")
    if improved_classes:
        print("\nTop Improved Classes:")
        for c, d in sorted(improved_classes, key=lambda x: x[1], reverse=True)[:5]:
            print(f"  + {c:<24}: +{d:.2f}%")
    if regressed_classes:
        print("\nTop Regressed Classes:")
        for c, d in sorted(regressed_classes, key=lambda x: x[1])[:5]:
            print(f"  - {c:<24}: {d:.2f}%")
    print("=" * 80)
    print(f"Saved paired prediction changes CSV: {paired_csv}")
    print(f"Saved per-class diff CSV:            {diff_csv}")
    print(f"Saved comparison summary JSON:       {summary_json}")
    print(f"Saved baseline confusion matrix PNG: {cm_base_png}")
    print(f"Saved TTA confusion matrix PNG:      {cm_tta_png}")

    return comparison_data


def main():
    parser = argparse.ArgumentParser(description="Compare standard inference vs Test-Time Augmentation (TTA).")
    parser.add_argument("--model_path", type=str, default=DEFAULT_MODEL_PATH)
    parser.add_argument("--data_dir", type=str, default=DEFAULT_DATA_DIR)
    parser.add_argument("--split", type=str, default="val", choices=["val", "test"])
    parser.add_argument("--limit_per_class", type=int, default=10, help="Number of images per class (0 or omitted for full dataset).")
    parser.add_argument("--batch_size", type=int, default=32)
    parser.add_argument("--output_dir", type=str, default=DEFAULT_RESULTS_DIR)

    args = parser.parse_args()
    compare_tta_on_split(
        model_path=args.model_path,
        data_dir=args.data_dir,
        split=args.split,
        limit_per_class=args.limit_per_class,
        batch_size=args.batch_size,
        output_dir=args.output_dir,
    )


if __name__ == "__main__":
    main()
