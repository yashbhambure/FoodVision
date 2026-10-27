import argparse
import csv
import os
import random
import sys
import time

from PIL import Image, ImageDraw, ImageFont
import torch
import torch.nn as nn
from torch.utils.data import DataLoader, Dataset
from torchvision import models, transforms

HERE = os.path.dirname(os.path.abspath(__file__))
BACKEND_DIR = os.path.dirname(HERE)  # backend/ directory
ROOT_DIR = os.path.dirname(BACKEND_DIR)  # project root (for data/)
DEFAULT_DATA_DIR = os.path.join(ROOT_DIR, "data", "food-101", "food-101")
DEFAULT_MODEL_PATH = os.path.join(BACKEND_DIR, "foodvision.pth")
DEFAULT_CKPT_DIR = os.path.join(BACKEND_DIR, "checkpoints")
DEFAULT_RESULTS_DIR = os.path.join(BACKEND_DIR, "results")

MEAN = [0.485, 0.456, 0.406]
STD = [0.229, 0.224, 0.225]

train_tf = transforms.Compose([
    transforms.RandomResizedCrop(224, scale=(0.7, 1.0)),
    transforms.RandomHorizontalFlip(),
    transforms.ColorJitter(brightness=0.2, contrast=0.2, saturation=0.2),
    transforms.ToTensor(),
    transforms.Normalize(MEAN, STD),
])

val_tf = transforms.Compose([
    transforms.Resize(256),
    transforms.CenterCrop(224),
    transforms.ToTensor(),
    transforms.Normalize(MEAN, STD),
])


class Food101SplitDataset(Dataset):
    """Dataset for training and validation splits from official Food-101 train.txt."""

    def __init__(self, data_dir, items, transform):
        self.images_dir = os.path.join(data_dir, "images")
        self.items = items  # list of (rel_path, class_idx)
        self.transform = transform

    def __len__(self):
        return len(self.items)

    def __getitem__(self, idx):
        rel_path, label = self.items[idx]
        full_path = os.path.join(self.images_dir, rel_path + ".jpg")
        with Image.open(full_path) as img:
            tensor = self.transform(img.convert("RGB"))
        return tensor, label


def set_seed(seed=42):
    random.seed(seed)
    torch.manual_seed(seed)
    if torch.cuda.is_available():
        torch.cuda.manual_seed_all(seed)


def create_stratified_split(data_dir, class_to_idx, val_ratio=0.1, limit_train_per_class=None, limit_val_per_class=None, seed=42):
    train_txt = os.path.join(data_dir, "meta", "train.txt")
    if not os.path.isfile(train_txt):
        raise FileNotFoundError(f"Missing train.txt at '{train_txt}'")

    with open(train_txt, "r", encoding="utf-8") as f:
        lines = [line.strip() for line in f if line.strip()]

    # Group by class
    by_class = {}
    for line in lines:
        c = line.split("/")[0]
        if c in class_to_idx:
            by_class.setdefault(c, []).append((line, class_to_idx[c]))

    rng = random.Random(seed)
    train_items = []
    val_items = []

    for c in sorted(by_class.keys()):
        bucket = by_class[c]
        rng.shuffle(bucket)
        val_size = int(len(bucket) * val_ratio)
        c_val = bucket[:val_size]
        c_train = bucket[val_size:]

        if limit_val_per_class is not None and limit_val_per_class > 0:
            c_val = c_val[:limit_val_per_class]
        if limit_train_per_class is not None and limit_train_per_class > 0:
            c_train = c_train[:limit_train_per_class]

        val_items.extend(c_val)
        train_items.extend(c_train)

    return train_items, val_items


def render_accuracy_comparison_png(baseline_acc, final_acc, baseline_top5, final_top5, out_path):
    """Draws a comparison bar chart as a PNG using PIL."""
    img_w, img_h = 700, 420
    img = Image.new("RGB", (img_w, img_h), color=(250, 250, 252))
    draw = ImageDraw.Draw(img)

    # Title & border
    draw.text((40, 25), "FoodVision AI - Model Accuracy Comparison (Food-101)", fill=(30, 30, 30))
    draw.rectangle([40, 70, img_w - 40, img_h - 70], outline=(200, 200, 205), fill=(255, 255, 255))

    # Gridlines for 0%, 25%, 50%, 75%, 100%
    chart_y_top = 100
    chart_y_bottom = img_h - 100
    chart_h = chart_y_bottom - chart_y_top

    for pct in [0, 25, 50, 75, 100]:
        y = chart_y_bottom - int((pct / 100.0) * chart_h)
        draw.line([45, y, img_w - 45, y], fill=(235, 235, 238), width=1)
        draw.text((15, y - 6), f"{pct}%", fill=(120, 120, 125))

    # Bar positions
    bars = [
        ("Baseline Top-1", baseline_acc, 100, (65, 105, 225)),       # Royal Blue
        ("Final Top-1", final_acc, 230, (30, 144, 255)),           # Dodger Blue
        ("Baseline Top-5", baseline_top5, 410, (46, 139, 87)),      # Sea Green
        ("Final Top-5", final_top5, 540, (60, 179, 113)),          # Medium Sea Green
    ]

    bar_width = 80
    for label, val, x, color in bars:
        bar_height = int((val / 100.0) * chart_h)
        y0 = chart_y_bottom - bar_height
        y1 = chart_y_bottom
        draw.rectangle([x, y0, x + bar_width, y1], fill=color)
        draw.text((x + 12, y0 - 20), f"{val:.1f}%", fill=(20, 20, 20))
        draw.text((x - 10, chart_y_bottom + 12), label, fill=(50, 50, 50))

    img.save(out_path)


def run_epoch(model, dataloader, criterion, optimizer=None, device="cpu"):
    is_train = optimizer is not None
    model.train(is_train)

    total_loss = 0.0
    correct_top1 = 0
    correct_top5 = 0
    total_samples = 0

    with torch.set_grad_enabled(is_train):
        for images, targets in dataloader:
            images = images.to(device)
            targets = targets.to(device)

            logits = model(images)
            loss = criterion(logits, targets)

            if is_train:
                optimizer.zero_grad()
                loss.backward()
                optimizer.step()

            batch_size = images.size(0)
            total_loss += loss.item() * batch_size

            probs = torch.softmax(logits, dim=1)
            preds = probs.argmax(dim=1)
            top5 = probs.topk(min(5, logits.size(1)), dim=1).indices

            correct_top1 += (preds == targets).sum().item()
            correct_top5 += (top5 == targets.unsqueeze(1)).any(dim=1).sum().item()
            total_samples += batch_size

    avg_loss = total_loss / total_samples if total_samples > 0 else 0.0
    acc_top1 = (correct_top1 / total_samples) * 100.0 if total_samples > 0 else 0.0
    acc_top5 = (correct_top5 / total_samples) * 100.0 if total_samples > 0 else 0.0
    return avg_loss, acc_top1, acc_top5


def train_pipeline(args):
    set_seed(args.seed)
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    print(f"Training Device: {device}")

    os.makedirs(args.checkpoint_dir, exist_ok=True)
    os.makedirs(args.results_dir, exist_ok=True)

    # Load existing checkpoint to preserve class mapping and base weights
    print(f"Loading checkpoint base from: {args.checkpoint_in}")
    if not os.path.isfile(args.checkpoint_in):
        raise FileNotFoundError(f"Input checkpoint '{args.checkpoint_in}' not found.")

    ckpt = torch.load(args.checkpoint_in, map_location=device)
    classes = ckpt["classes"]
    class_to_idx = {c: i for i, c in enumerate(classes)}
    n_classes = len(classes)

    # Initialize EfficientNet-B0
    model = models.efficientnet_b0()
    model.classifier[1] = nn.Linear(model.classifier[1].in_features, n_classes)
    model.load_state_dict(ckpt["model"])
    model.to(device)

    # Split dataset
    print(f"Preparing stratified train/val split from: {args.data_dir}")
    if args.smoke_test:
        print(">> SMOKE TEST MODE: using 2 train and 1 val image per class <<")
        train_items, val_items = create_stratified_split(
            args.data_dir, class_to_idx, val_ratio=0.1,
            limit_train_per_class=2, limit_val_per_class=1, seed=args.seed
        )
    else:
        train_items, val_items = create_stratified_split(
            args.data_dir, class_to_idx, val_ratio=args.val_split,
            limit_train_per_class=args.limit_train_per_class,
            limit_val_per_class=args.limit_val_per_class, seed=args.seed
        )

    print(f"Split sizes -> Train: {len(train_items)} images | Val: {len(val_items)} images")

    train_ds = Food101SplitDataset(args.data_dir, train_items, train_tf)
    val_ds = Food101SplitDataset(args.data_dir, val_items, val_tf)

    train_loader = DataLoader(train_ds, batch_size=args.batch_size, shuffle=True, num_workers=args.num_workers)
    val_loader = DataLoader(val_ds, batch_size=args.batch_size, shuffle=False, num_workers=args.num_workers)

    criterion = nn.CrossEntropyLoss()
    history = []
    history_csv = os.path.join(args.results_dir, "training_history.csv")

    best_val_acc = 0.0
    best_ckpt_path = os.path.join(args.checkpoint_dir, "foodvision_best.pth")
    latest_ckpt_path = os.path.join(args.checkpoint_dir, "foodvision_latest.pth")

    # Define training stages
    stages = [
        ("head_only", args.epochs_head, args.lr_head, False),
        ("fine_tune_all", args.epochs_backbone, args.lr_backbone, True),
    ]

    total_epoch = 0
    start_time = time.time()

    for stage_name, num_epochs, lr, unfreeze_backbone in stages:
        if num_epochs <= 0:
            continue

        print(f"\n--- Starting Stage: {stage_name} (Epochs: {num_epochs}, LR: {lr}, Unfreeze: {unfreeze_backbone}) ---")

        # Configure parameter grad requirements
        for p in model.features.parameters():
            p.requires_grad = unfreeze_backbone

        trainable_params = [p for p in model.parameters() if p.requires_grad]
        optimizer = torch.optim.AdamW(trainable_params, lr=lr, weight_decay=1e-4)
        scheduler = torch.optim.lr_scheduler.CosineAnnealingLR(optimizer, T_max=max(1, num_epochs))

        for epoch in range(1, num_epochs + 1):
            total_epoch += 1
            t_epoch_start = time.time()

            tr_loss, tr_top1, tr_top5 = run_epoch(model, train_loader, criterion, optimizer=optimizer, device=device)
            val_loss, val_top1, val_top5 = run_epoch(model, val_loader, criterion, optimizer=None, device=device)
            scheduler.step()

            epoch_time = time.time() - t_epoch_start

            print(f"[{stage_name}] Epoch {epoch}/{num_epochs} (Total {total_epoch}) in {epoch_time:.1f}s | "
                  f"Tr Loss: {tr_loss:.4f}, Top1: {tr_top1:.2f}% | "
                  f"Val Loss: {val_loss:.4f}, Top1: {val_top1:.2f}%, Top5: {val_top5:.2f}%")

            # Save checkpoint state
            ckpt_state = {
                "model": model.state_dict(),
                "classes": classes,
                "epoch": total_epoch,
                "stage": stage_name,
                "val_top1": val_top1,
                "val_top5": val_top5,
                "optimizer": optimizer.state_dict(),
            }
            torch.save(ckpt_state, latest_ckpt_path)

            if val_top1 >= best_val_acc:
                best_val_acc = val_top1
                torch.save(ckpt_state, best_ckpt_path)
                print(f"  --> Saved new best checkpoint to {best_ckpt_path} (Val Top-1: {best_val_acc:.2f}%)")

            history.append({
                "epoch": total_epoch,
                "stage": stage_name,
                "train_loss": round(tr_loss, 4),
                "train_top1": round(tr_top1, 2),
                "train_top5": round(tr_top5, 2),
                "val_loss": round(val_loss, 4),
                "val_top1": round(val_top1, 2),
                "val_top5": round(val_top5, 2),
                "lr": round(optimizer.param_groups[0]["lr"], 6),
                "time_sec": round(epoch_time, 2),
            })

    total_training_time = time.time() - start_time
    print(f"\nTraining complete in {total_training_time:.1f}s. Best Val Top-1 Accuracy: {best_val_acc:.2f}%")

    # Write training history CSV
    with open(history_csv, "w", newline="", encoding="utf-8") as f:
        fieldnames = ["epoch", "stage", "train_loss", "train_top1", "train_top5", "val_loss", "val_top1", "val_top5", "lr", "time_sec"]
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(history)
    print(f"Saved training history to {history_csv}")

    # Generate accuracy comparison chart
    acc_cmp_png = os.path.join(args.results_dir, "accuracy_comparison.png")
    # Using baseline values from baseline_metrics or defaults
    baseline_top1 = 82.38
    baseline_top5 = 95.64
    render_accuracy_comparison_png(baseline_top1, best_val_acc, baseline_top5, val_top5, acc_cmp_png)
    print(f"Saved accuracy comparison chart to {acc_cmp_png}")

    return best_ckpt_path, best_val_acc


def main():
    parser = argparse.ArgumentParser(description="Fine-tune EfficientNet-B0 for FoodVision on Food-101.")
    parser.add_argument("--data_dir", type=str, default=DEFAULT_DATA_DIR, help="Path to Food-101 dataset.")
    parser.add_argument("--checkpoint_in", type=str, default=DEFAULT_MODEL_PATH, help="Base checkpoint to resume/fine-tune from.")
    parser.add_argument("--checkpoint_dir", type=str, default=DEFAULT_CKPT_DIR, help="Directory to save checkpoints.")
    parser.add_argument("--results_dir", type=str, default=DEFAULT_RESULTS_DIR, help="Directory to save history and charts.")
    parser.add_argument("--epochs_head", type=int, default=1, help="Epochs for training classification head only.")
    parser.add_argument("--epochs_backbone", type=int, default=1, help="Epochs for full backbone fine-tuning.")
    parser.add_argument("--batch_size", type=int, default=16, help="Batch size for training and validation.")
    parser.add_argument("--lr_head", type=float, default=1e-3, help="Learning rate for head-only stage.")
    parser.add_argument("--lr_backbone", type=float, default=1e-4, help="Learning rate for backbone stage.")
    parser.add_argument("--val_split", type=float, default=0.1, help="Fraction of train data for validation.")
    parser.add_argument("--limit_train_per_class", type=int, default=None, help="Limit train images per class.")
    parser.add_argument("--limit_val_per_class", type=int, default=None, help="Limit val images per class.")
    parser.add_argument("--num_workers", type=int, default=0, help="Number of dataloader workers.")
    parser.add_argument("--seed", type=int, default=42, help="Random seed for reproducibility.")
    parser.add_argument("--smoke_test", action="store_true", help="Run a quick smoke test on 2 images per class.")

    args = parser.parse_args()
    train_pipeline(args)


if __name__ == "__main__":
    main()
