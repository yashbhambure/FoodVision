import os
import time

import torch
import torch.nn as nn
from PIL import Image
from torch.utils.data import DataLoader, Dataset
from torchvision import models, transforms

# ---------------- Settings ----------------
_HERE = os.path.dirname(os.path.abspath(__file__))
_BACKEND_DIR = os.path.dirname(_HERE)    # backend/
_ROOT_DIR = os.path.dirname(_BACKEND_DIR) # project root
BASE = os.path.join(_ROOT_DIR, "data", "food-101", "food-101")  # folder containing images/ and meta/
NUM_CLASSES = 10        # start small on a laptop; set to 101 for the full dataset
HEAD_EPOCHS = 2         # stage 1: train only the new classifier head
FINETUNE_EPOCHS = 1    # stage 2: fine-tune the whole network
BATCH_SIZE = 32
NUM_WORKERS = 4         # set to 0 if you get DataLoader errors on Windows
SAVE_PATH = os.path.join(_BACKEND_DIR, "foodvision.pth")
# ------------------------------------------

device = "cuda" if torch.cuda.is_available() else "cpu"

MEAN, STD = [0.485, 0.456, 0.406], [0.229, 0.224, 0.225]
train_tf = transforms.Compose([
    transforms.RandomResizedCrop(224, scale=(0.7, 1.0)),
    transforms.RandomHorizontalFlip(),
    transforms.ColorJitter(0.2, 0.2, 0.2),
    transforms.ToTensor(),
    transforms.Normalize(MEAN, STD),
])
test_tf = transforms.Compose([
    transforms.Resize(256),
    transforms.CenterCrop(224),
    transforms.ToTensor(),
    transforms.Normalize(MEAN, STD),
])


class Food101Subset(Dataset):
    """Reads the official meta/train.txt or meta/test.txt split."""

    def __init__(self, split, transform, class_to_idx):
        with open(os.path.join(BASE, "meta", f"{split}.txt")) as f:
            lines = f.read().split()
        self.items = [
            (line, class_to_idx[line.split("/")[0]])
            for line in lines
            if line.split("/")[0] in class_to_idx
        ]
        self.transform = transform

    def __len__(self):
        return len(self.items)

    def __getitem__(self, i):
        path, label = self.items[i]
        img = Image.open(os.path.join(BASE, "images", path + ".jpg")).convert("RGB")
        return self.transform(img), label


def run_epoch(model, loader, criterion, optimizer=None):
    training = optimizer is not None
    model.train(training)
    total_loss, correct, count = 0.0, 0, 0
    with torch.set_grad_enabled(training):
        for x, y in loader:
            x, y = x.to(device), y.to(device)
            out = model(x)
            loss = criterion(out, y)
            if training:
                optimizer.zero_grad()
                loss.backward()
                optimizer.step()
            total_loss += loss.item() * x.size(0)
            correct += (out.argmax(1) == y).sum().item()
            count += x.size(0)
    return total_loss / count, correct / count


def main():
    with open(os.path.join(BASE, "meta", "classes.txt")) as f:
        classes = sorted(f.read().split())[:NUM_CLASSES]
    class_to_idx = {c: i for i, c in enumerate(classes)}

    train_ds = Food101Subset("train", train_tf, class_to_idx)
    test_ds = Food101Subset("test", test_tf, class_to_idx)
    print(f"Device: {device} | classes: {len(classes)} | "
          f"train: {len(train_ds)} | test: {len(test_ds)}")

    train_dl = DataLoader(train_ds, batch_size=BATCH_SIZE, shuffle=True,
                          num_workers=NUM_WORKERS, pin_memory=(device == "cuda"))
    test_dl = DataLoader(test_ds, batch_size=BATCH_SIZE, shuffle=False,
                         num_workers=NUM_WORKERS, pin_memory=(device == "cuda"))

    model = models.efficientnet_b0(weights=models.EfficientNet_B0_Weights.DEFAULT)
    model.classifier[1] = nn.Linear(model.classifier[1].in_features, len(classes))
    model = model.to(device)
    criterion = nn.CrossEntropyLoss()

    best_acc = 0.0
    stages = [
        ("head only", HEAD_EPOCHS, 1e-3, False),
        ("fine-tune all", FINETUNE_EPOCHS, 1e-4, True),
    ]
    epoch_no = 0
    for name, epochs, lr, unfreeze in stages:
        for p in model.features.parameters():
            p.requires_grad = unfreeze
        optimizer = torch.optim.AdamW(
            [p for p in model.parameters() if p.requires_grad], lr=lr)
        for _ in range(epochs):
            epoch_no += 1
            t0 = time.time()
            tr_loss, tr_acc = run_epoch(model, train_dl, criterion, optimizer)
            te_loss, te_acc = run_epoch(model, test_dl, criterion)
            print(f"[{name}] epoch {epoch_no}: "
                  f"train acc {tr_acc:.3f} | test acc {te_acc:.3f} | "
                  f"{time.time() - t0:.0f}s")
            if te_acc > best_acc:
                best_acc = te_acc
                torch.save({"model": model.state_dict(), "classes": classes}, SAVE_PATH)
                print(f"  saved best model ({best_acc:.3f}) -> {SAVE_PATH}")

    print("Done. Best test accuracy:", round(best_acc, 3))


if __name__ == "__main__":   # required on Windows when num_workers > 0
    main()