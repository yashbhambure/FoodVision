import csv
import os
import random
import time

import torch
import torch.nn as nn
from PIL import Image
from torch.utils.data import DataLoader, Dataset
from torchvision import models, transforms

# ---------------- Settings ----------------
MODEL_FILE = "foodvision_v2.pth"

ON_KAGGLE = os.path.exists("/kaggle/input")
if ON_KAGGLE:
    BASE = "/kaggle/input/datasets/kmader/food41"   # folder with images/ and meta/
    META = os.path.join(BASE, "meta", "meta")        # this Kaggle copy nests meta twice
    MODEL_PATH = os.path.join("/kaggle/working", MODEL_FILE)
    OUT_DIR = "/kaggle/working"
    NUM_WORKERS = 4
else:
    HERE = os.path.dirname(os.path.abspath(__file__))
    BACKEND_DIR = os.path.dirname(HERE)           # backend/
    ROOT_DIR = os.path.dirname(BACKEND_DIR)       # project root
    BASE = os.path.join(ROOT_DIR, "data", "food-101", "food-101")
    META = os.path.join(BASE, "meta")
    MODEL_PATH = os.path.join(BACKEND_DIR, MODEL_FILE)
    OUT_DIR = BACKEND_DIR
    NUM_WORKERS = 0                                  # safest on Windows

BATCH_SIZE = 64
LIMIT = None   # e.g. 2000 for a quick check on a random subset; None = full test set (25,250 images)
# ------------------------------------------

device = "cuda" if torch.cuda.is_available() else "cpu"

tf = transforms.Compose([
    transforms.Resize(256),
    transforms.CenterCrop(224),
    transforms.ToTensor(),
    transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225]),
])


class TestSet(Dataset):
    def __init__(self, class_to_idx, limit=None):
        with open(os.path.join(META, "test.txt")) as f:
            lines = f.read().split()
        self.items = [(l, class_to_idx[l.split("/")[0]]) for l in lines
                      if l.split("/")[0] in class_to_idx]
        if limit:
            random.Random(0).shuffle(self.items)
            self.items = self.items[:limit]

    def __len__(self):
        return len(self.items)

    def __getitem__(self, i):
        path, label = self.items[i]
        img = Image.open(os.path.join(BASE, "images", path + ".jpg")).convert("RGB")
        return tf(img), label


def main():
    ckpt = torch.load(MODEL_PATH, map_location=device)
    classes = ckpt["classes"]
    n = len(classes)
    class_to_idx = {c: i for i, c in enumerate(classes)}

    arch = ckpt.get("arch")
    if not arch:
        model_sd = ckpt.get("model", {})
        if "classifier.2.weight" in model_sd or any("layer_scale" in k for k in model_sd):
            arch = "convnext_tiny"
        else:
            arch = "efficientnet_b0"

    if arch in ("convnext_tiny", "convnext_small"):
        builder = getattr(models, arch)
        model = builder(weights=None)
        model.classifier[2] = nn.Linear(model.classifier[2].in_features, n)
    elif arch == "efficientnet_b0":
        model = models.efficientnet_b0(weights=None)
        model.classifier[1] = nn.Linear(model.classifier[1].in_features, n)
    else:
        raise ValueError(
            f"Unsupported architecture '{arch}' in checkpoint '{MODEL_PATH}'. "
            "Supported architectures are: 'convnext_tiny', 'convnext_small', 'efficientnet_b0'."
        )

    model.load_state_dict(ckpt["model"])
    model = model.to(device).eval()

    ds = TestSet(class_to_idx, LIMIT)
    dl = DataLoader(ds, batch_size=BATCH_SIZE, shuffle=False, num_workers=NUM_WORKERS)
    print(f"Device: {device} | classes: {n} | test images: {len(ds)}")

    trues, preds, confs = [], [], []
    top5_hits = 0
    t0 = time.time()
    with torch.no_grad():
        for x, y in dl:
            probs = torch.softmax(model(x.to(device)), dim=1).cpu()
            conf, pred = probs.max(1)
            top5 = probs.topk(5, dim=1).indices
            top5_hits += (top5 == y[:, None]).any(1).sum().item()
            trues.append(y)
            preds.append(pred)
            confs.append(conf)
    elapsed = time.time() - t0

    y_true = torch.cat(trues)
    y_pred = torch.cat(preds)
    conf = torch.cat(confs)
    total = len(y_true)
    correct = y_pred == y_true

    # ---- Overall ----
    print("\n=== Overall ===")
    print(f"Top-1 accuracy: {correct.float().mean():.4f}")
    print(f"Top-5 accuracy: {top5_hits / total:.4f}")
    print(f"Speed: {total / elapsed:.1f} images/sec ({device})")

    # ---- Per-class metrics ----
    cm = torch.bincount(y_true * n + y_pred, minlength=n * n).reshape(n, n)
    tp = cm.diag().float()
    support = cm.sum(1).float()
    predicted = cm.sum(0).float()
    recall = tp / support.clamp(min=1)
    precision = tp / predicted.clamp(min=1)
    f1 = 2 * precision * recall / (precision + recall).clamp(min=1e-9)

    print(f"Macro precision: {precision.mean():.4f} | "
          f"recall: {recall.mean():.4f} | F1: {f1.mean():.4f}")

    order = recall.argsort(descending=True)
    print("\n=== 10 best classes (accuracy) ===")
    for i in order[:10]:
        print(f"  {classes[i]:<28} {recall[i]:.3f}")
    print("\n=== 10 weakest classes (accuracy) ===")
    for i in order[-10:].flip(0):
        print(f"  {classes[i]:<28} {recall[i]:.3f}")

    # ---- Most confused pairs ----
    off = cm.clone()
    off.fill_diagonal_(0)
    vals, idx = off.flatten().topk(10)
    print("\n=== 10 most common mistakes (true -> predicted) ===")
    for v, k in zip(vals, idx):
        t, p = divmod(k.item(), n)
        print(f"  {classes[t]:<24} -> {classes[p]:<24} {v.item()} times")

    # ---- Confidence analysis ----
    print("\n=== Confidence ===")
    print(f"Avg confidence when correct: {conf[correct].mean():.3f}")
    print(f"Avg confidence when wrong:   {conf[~correct].mean():.3f}")
    for th in (0.5, 0.7, 0.9):
        mask = conf >= th
        if mask.sum() > 0:
            print(f"Predictions with confidence >= {th}: "
                  f"{mask.float().mean():.1%} of images, "
                  f"accuracy {correct[mask].float().mean():.3f}")

    # ---- Save per-class CSV ----
    csv_path = os.path.join(OUT_DIR, "per_class_metrics.csv")
    with open(csv_path, "w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["class", "support", "precision", "recall", "f1"])
        for i in range(n):
            w.writerow([classes[i], int(support[i]),
                        round(precision[i].item(), 4),
                        round(recall[i].item(), 4),
                        round(f1[i].item(), 4)])
    print(f"\nSaved {csv_path}")

    # ---- Confusion matrix image (optional, needs matplotlib) ----
    try:
        import matplotlib
        matplotlib.use("Agg")
        import matplotlib.pyplot as plt

        norm = cm.float() / support.clamp(min=1)[:, None]
        plt.figure(figsize=(14, 12))
        plt.imshow(norm.numpy(), cmap="Blues")
        plt.colorbar(label="Fraction of true class")
        plt.xlabel("Predicted class index")
        plt.ylabel("True class index")
        plt.title("FoodVision confusion matrix (row-normalised)")
        plt.tight_layout()
        png_path = os.path.join(OUT_DIR, "confusion_matrix.png")
        plt.savefig(png_path, dpi=120)
        plt.close()
        print(f"Saved {png_path}")
    except ImportError:
        print("matplotlib not installed, skipped confusion matrix image "
              "(pip install matplotlib)")


if __name__ == "__main__":
    main()