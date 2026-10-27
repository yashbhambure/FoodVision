import math
import os
import random
import time

import torch
import torch.nn as nn
from PIL import Image
from torch.utils.data import DataLoader, Dataset
from torchvision import models, transforms

# ---------------- Settings ----------------
BASE = "/kaggle/input/datasets/kmader/food41"   # folder with images/ and meta/
ARCH = "convnext_tiny"      # "convnext_tiny" (default) or "convnext_small" (heavier, a bit more accurate)
HEAD_EPOCHS = 1             # stage 1: train only the new classifier
FINETUNE_EPOCHS = 10        # stage 2: fine-tune the whole network with cosine LR
BATCH_SIZE = 64             # lower to 32 if you get an out-of-memory error
NUM_WORKERS = 4
LR_BACKBONE = 1e-4
LR_HEAD = 5e-4
WEIGHT_DECAY = 0.05
LABEL_SMOOTHING = 0.1
VAL_FRACTION = 0.05         # held out from train.txt, used to pick the best epoch
SEED = 42
SAVE_PATH = "/kaggle/working/foodvision_v2.pth"
# ------------------------------------------

random.seed(SEED)
torch.manual_seed(SEED)
device = "cuda" if torch.cuda.is_available() else "cpu"
use_amp = device == "cuda"

# Handle Kaggle mount layouts: Kaggle notebooks mount kmader/food41 at /kaggle/input/food41
if not os.path.exists(BASE):
    for candidate in ["/kaggle/input/food41", "/kaggle/input/food-101", "/kaggle/input/food-101/food-101"]:
        if os.path.exists(candidate):
            BASE = candidate
            break

# This Kaggle copy nests meta/meta; handle both layouts.
META = os.path.join(BASE, "meta", "meta")
if not os.path.exists(os.path.join(META, "train.txt")):
    META = os.path.join(BASE, "meta")
print("Device:", device, "| BASE:", BASE, "| META:", META)

MEAN, STD = [0.485, 0.456, 0.406], [0.229, 0.224, 0.225]
train_tf = transforms.Compose([
    transforms.RandomResizedCrop(224, scale=(0.5, 1.0)),
    transforms.RandomHorizontalFlip(),
    transforms.TrivialAugmentWide(),
    transforms.ToTensor(),
    transforms.Normalize(MEAN, STD),
    transforms.RandomErasing(p=0.25),
])
eval_tf = transforms.Compose([
    transforms.Resize(256),
    transforms.CenterCrop(224),
    transforms.ToTensor(),
    transforms.Normalize(MEAN, STD),
])


class FoodDS(Dataset):
    def __init__(self, items, transform):
        self.items, self.transform = items, transform

    def __len__(self):
        return len(self.items)

    def __getitem__(self, i):
        path, label = self.items[i]
        img = Image.open(os.path.join(BASE, "images", path + ".jpg")).convert("RGB")
        return self.transform(img), label


def read_items(split, class_to_idx):
    with open(os.path.join(META, f"{split}.txt")) as f:
        lines = f.read().split()
    return [(l, class_to_idx[l.split("/")[0]]) for l in lines]


with open(os.path.join(META, "classes.txt")) as f:
    classes = sorted(f.read().split())
class_to_idx = {c: i for i, c in enumerate(classes)}

all_train = read_items("train", class_to_idx)
random.Random(SEED).shuffle(all_train)
n_val = int(len(all_train) * VAL_FRACTION)
val_items, train_items = all_train[:n_val], all_train[n_val:]
test_items = read_items("test", class_to_idx)
print(f"classes: {len(classes)} | train: {len(train_items)} | "
      f"val: {len(val_items)} | test: {len(test_items)}")


def make_loader(items, tf, shuffle):
    return DataLoader(FoodDS(items, tf), batch_size=BATCH_SIZE, shuffle=shuffle,
                      num_workers=NUM_WORKERS, pin_memory=True,
                      persistent_workers=True, drop_last=shuffle)


train_dl = make_loader(train_items, train_tf, True)
val_dl = make_loader(val_items, eval_tf, False)
test_dl = make_loader(test_items, eval_tf, False)

# ---- Model ----
builder = getattr(models, ARCH)
if ARCH == "convnext_tiny":
    model = builder(weights=models.ConvNeXt_Tiny_Weights.DEFAULT)
elif ARCH == "convnext_small":
    model = builder(weights=models.ConvNeXt_Small_Weights.DEFAULT)
else:
    raise ValueError("ARCH must be convnext_tiny or convnext_small")
model.classifier[2] = nn.Linear(model.classifier[2].in_features, len(classes))
model = model.to(device).to(memory_format=torch.channels_last)

criterion = nn.CrossEntropyLoss(label_smoothing=LABEL_SMOOTHING)
scaler = torch.amp.GradScaler("cuda", enabled=use_amp)


def evaluate(loader):
    model.eval()
    top1 = top5 = n = 0
    with torch.no_grad():
        for x, y in loader:
            x = x.to(device, non_blocking=True).to(memory_format=torch.channels_last)
            y = y.to(device, non_blocking=True)
            with torch.autocast(device_type="cuda", dtype=torch.float16, enabled=use_amp):
                out = model(x)
            top1 += (out.argmax(1) == y).sum().item()
            top5 += (out.topk(5, dim=1).indices == y[:, None]).any(1).sum().item()
            n += x.size(0)
    return top1 / n, top5 / n


def train_epoch(optimizer, scheduler=None):
    model.train()
    correct = n = 0
    for x, y in train_dl:
        x = x.to(device, non_blocking=True).to(memory_format=torch.channels_last)
        y = y.to(device, non_blocking=True)
        with torch.autocast(device_type="cuda", dtype=torch.float16, enabled=use_amp):
            out = model(x)
            loss = criterion(out, y)
        optimizer.zero_grad(set_to_none=True)
        scaler.scale(loss).backward()
        scaler.step(optimizer)
        scaler.update()
        if scheduler is not None:
            scheduler.step()
        correct += (out.argmax(1) == y).sum().item()
        n += x.size(0)
    return correct / n


best_val, epoch_no = 0.0, 0


def after_epoch(stage, tr_acc, t0):
    global best_val, epoch_no
    epoch_no += 1
    v1, v5 = evaluate(val_dl)
    print(f"[{stage}] epoch {epoch_no}: train acc {tr_acc:.3f} | "
          f"val top-1 {v1:.3f} | val top-5 {v5:.3f} | {time.time() - t0:.0f}s")
    if v1 > best_val:
        best_val = v1
        torch.save({"model": model.state_dict(), "classes": classes, "arch": ARCH}, SAVE_PATH)
        print(f"  saved best model (val {best_val:.3f})")


# ---- Stage 1: head only ----
for p in model.features.parameters():
    p.requires_grad = False
opt = torch.optim.AdamW(model.classifier.parameters(), lr=1e-3, weight_decay=WEIGHT_DECAY)
for _ in range(HEAD_EPOCHS):
    t0 = time.time()
    after_epoch("head only", train_epoch(opt), t0)

# ---- Stage 2: fine-tune everything with warmup + cosine decay ----
for p in model.features.parameters():
    p.requires_grad = True
opt = torch.optim.AdamW([
    {"params": model.features.parameters(), "lr": LR_BACKBONE},
    {"params": model.classifier.parameters(), "lr": LR_HEAD},
], weight_decay=WEIGHT_DECAY)
total_steps = FINETUNE_EPOCHS * len(train_dl)
warmup = max(1, len(train_dl) // 2)


def lr_lambda(step):
    warm = min(1.0, (step + 1) / warmup)
    return warm * 0.5 * (1 + math.cos(math.pi * min(1.0, step / total_steps)))


sched = torch.optim.lr_scheduler.LambdaLR(opt, lr_lambda)
for _ in range(FINETUNE_EPOCHS):
    t0 = time.time()
    after_epoch("fine-tune all", train_epoch(opt, sched), t0)

# ---- Final: evaluate the best checkpoint on the official test split ONCE ----
ckpt = torch.load(SAVE_PATH, map_location=device)
model.load_state_dict(ckpt["model"])
t1, t5 = evaluate(test_dl)
print(f"\nFINAL (official test split, best-val checkpoint): top-1 {t1:.4f} | top-5 {t5:.4f}")
print("Saved file:", SAVE_PATH, "| size MB:", round(os.path.getsize(SAVE_PATH) / 1e6, 1))