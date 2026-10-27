"""
backend/scripts/download_ood.py
===============================
Downloads approved OOD datasets (Flowers102 and DTD) into git-ignored folder d:\\FoodVision\\ood_datasets.
Exact archive sizes:
- Flowers102: 328.89 MB (102flowers.tgz + imagelabels.mat + setid.mat)
- DTD: 596.28 MB (dtd-r1.0.1.tar.gz)
Total download: ~925 MB.
"""

from pathlib import Path
import sys
from torchvision.datasets import Flowers102, DTD

ROOT_DIR = Path(__file__).resolve().parent.parent.parent
OOD_DIR = ROOT_DIR / "ood_datasets"
OOD_DIR.mkdir(parents=True, exist_ok=True)

print(f"Target OOD directory: {OOD_DIR}")
print("1. Downloading Flowers102 (~329 MB)...", flush=True)
try:
    ds_flowers = Flowers102(root=str(OOD_DIR), split="test", download=True)
    print(f"Flowers102 ready: {len(ds_flowers)} test samples.")
except Exception as e:
    print(f"Flowers102 download/load error: {e}", file=sys.stderr)

print("2. Downloading DTD (~596 MB)...", flush=True)
try:
    ds_dtd = DTD(root=str(OOD_DIR), split="test", download=True)
    print(f"DTD ready: {len(ds_dtd)} test samples.")
except Exception as e:
    print(f"DTD download/load error: {e}", file=sys.stderr)

print("OOD download phase complete.")
