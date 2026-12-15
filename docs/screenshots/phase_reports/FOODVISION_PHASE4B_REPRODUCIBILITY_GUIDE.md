# FOODVISION AI — PHASE 4B
## Reference Gallery & Embedding Foundation Reproducibility Guide

**Document Version:** 1.0.0  
**Phase:** 4B — Reference Gallery, Dataset Curation & Embedding Foundation  
**Target Environment:** Local Python 3.13 AMD64 / PyTorch CPU Execution  
**Model Architecture:** ConvNeXt-Tiny (Approved Checkpoint `foodvision_v2.pth`)  
**Feature Extractor:** `model.classifier[1]` (768-dimensional, L2-normalized)  

---

## 1. SYSTEM & RUNTIME PREREQUISITES

### 1.1 Python & Machine Learning Environment
- **Python Version:** Python 3.13.x (64-bit AMD64).
- **Core Dependencies:**
  - `torch >= 2.0.0` (Verified on `2.11.0+cpu`)
  - `torchvision >= 0.15.0`
  - `numpy >= 1.24.0` (Verified on `2.2.6`)
  - `pillow >= 10.0.0` (Verified on `12.2.0` with WebP encoding enabled)
  - `pytest >= 7.0.0`
- **Operating System:** Windows 10/11 x64 or Linux/macOS equivalent.
- **Network Access:** Required during Stage 1 asset acquisition to query the Wikimedia Commons MediaWiki API (`commons.wikimedia.org`). Fully offline execution supported thereafter via cached local assets.

### 1.2 Model Checkpoint Invariants
The pre-trained visual food classifier must be present and bit-identical to the approved Phase 2D/3D release baseline:

| File Path | Architecture | Layer Dimensions | Expected SHA-256 Digest |
|---|---|---|---|
| `backend/foodvision_v2.pth` | ConvNeXt-Tiny | $768 \to 101$ classes | `08d362a43830090f8729ecb341bf6a6414bcdd01ca8ee69fb69d0b730f7f4753` |

Verification command:
```powershell
python -c "import hashlib; print(hashlib.sha256(open('backend/foodvision_v2.pth', 'rb').read()).hexdigest())"
```

---

## 2. DIRECTORY STRUCTURE & ARTIFACT LOCATIONS

```
FoodVision/
├── backend/
│   ├── foodvision_v2.pth                  # [PROTECTED] Approved ConvNeXt-Tiny weights
│   ├── inference.py                       # [PROTECTED] Feature extractor and transforms
│   ├── data/
│   │   ├── nutrition_reference.json       # [PROTECTED] 12 USDA authoritative references
│   │   ├── dietary_attributes.json        # [PROTECTED] Ingredient and dietary rules
│   │   ├── discovery_catalog.json         # [GENERATED] 160-dish reference metadata
│   │   ├── discovery_asset_provenance.json# [GENERATED] Licensing & provenance manifest
│   │   ├── discovery_embeddings.npy       # [GENERATED] (160, 768) float16 embedding matrix
│   │   ├── discovery_index.json           # [GENERATED] Deterministic row-to-dish mapping
│   │   ├── discovery_assets/
│   │   │   ├── originals/                 # Archival source photographs
│   │   │   ├── images/                    # Standardized 512x512 WebP master assets
│   │   │   └── thumbnails/                # Standardized 128x128 WebP thumbnail assets
│   │   └── discovery_scripts/
│   │       ├── compile_catalog.py         # Curated catalog definition compiler
│   │       ├── build_discovery_catalog.py # Wikimedia asset fetcher & WebP processor
│   │       ├── generate_discovery_embeddings.py # 768-d ConvNeXt-Tiny embedding builder
│   │       └── validate_discovery_catalog.py    # 5-area integrity validation auditor
│   └── tests/
│       └── test_discovery_catalog.py      # Automated 15-area pytest suite
```

---

## 3. STEP-BY-STEP REPRODUCTION SEQUENCE

To reproduce the catalog, image assets, embeddings, and validation from scratch:

### Step 1: Baseline Checkpoint Audit
Ensure all pre-existing models and files are intact and unmutated:
```powershell
python -c "
import hashlib
h = hashlib.sha256(open('backend/foodvision_v2.pth', 'rb').read()).hexdigest()
assert h == '08d362a43830090f8729ecb341bf6a6414bcdd01ca8ee69fb69d0b730f7f4753', 'Checkpoint mismatch!'
print('Baseline check passed.')
"
```

### Step 2: Compile Dish Definitions
Compiles the 160 structured culinary definitions across 10 global cuisines into `catalog_data.py`:
```powershell
python backend/data/discovery_scripts/compile_catalog.py
```
*Expected Output:* `Successfully compiled 160 dishes to backend\data\discovery_scripts\catalog_data.py`

### Step 3: Fetch Photographic Assets & Build Catalog
Queries Wikimedia Commons, validates CC0/CC-BY/CC-BY-SA/PD licensing, converts images to 512x512 and 128x128 WebP with EXIF correction, computes SHA-256 digests, and generates `discovery_asset_provenance.json` and `discovery_catalog.json`:
```powershell
python backend/data/discovery_scripts/build_discovery_catalog.py
```
*Execution Characteristics:* Uses `ThreadPoolExecutor(max_workers=6)` to respect MediaWiki API rate guidelines. Cached assets are recognized and verified on re-runs without redownloading.

### Step 4: Extract Embeddings & Build Index
Loads `backend/foodvision_v2.pth` through `backend.inference.engine` with `torch.no_grad()`, runs `TRANSFORMS["A"]` (Resize 256, CenterCrop 224, ImageNet norm), extracts 768-d vectors from `model.classifier[1]`, enforces $L_2$ unit normalization ($\|v\|_2 \approx 1.0$), serializes `discovery_embeddings.npy` ($160 \times 768$, `float16`), and outputs `discovery_index.json`:
```powershell
python backend/data/discovery_scripts/generate_discovery_embeddings.py
```

### Step 5: Run Catalog Integrity Validation
Audits all 5 integrity domains (Catalog, Licensing, Nutrition, Embeddings, Assets):
```powershell
python backend/data/discovery_scripts/validate_discovery_catalog.py
```
*Exit Code:* `0` on success; `1` on any detected schema violation or missing asset.

### Step 6: Execute Automated Pytest Test Suite
Runs the 15-area automated regression and discovery test suite:
```powershell
python -m pytest backend/tests/test_discovery_catalog.py -v
```

### Step 7: Verify Regression Invariants
Confirms that existing substitution services and classifiers remain 100% operational:
```powershell
python -m pytest backend/tests/test_substitution_api.py -v
```

---

## 4. IMAGE PREPROCESSING SPECIFICATION

Images are processed through two distinct stages:

### 4.1 Asset Storage Derivation (PIL / WebP)
1. **EXIF Transposition:** `PIL.ImageOps.exif_transpose(raw_img)` orients camera sensor data upright.
2. **Color Mode Normalization:** Converted to RGB mode (alpha channels removed, grayscale mapped to 3-channel RGB).
3. **Master Generation:** `PIL.ImageOps.fit(im, (512, 512), Image.Resampling.LANCZOS)` generates centered square display images saved as WebP (quality=85).
4. **Thumbnail Generation:** `PIL.ImageOps.fit(im, (128, 128), Image.Resampling.LANCZOS)` generates square thumbnails saved as WebP (quality=80).

### 4.2 Embedding Feature Preprocessing (`TRANSFORMS["A"]`)
Directly executed by `FoodVisionEngine.extract_embedding_from_bytes(bytes)` in `backend/inference.py`:
1. EXIF orientation correction.
2. `transforms.Resize(256)` with bilinear interpolation.
3. `transforms.CenterCrop(224)`.
4. `transforms.ToTensor()`.
5. `transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225])`.
6. Tensor shape: `(1, 3, 224, 224)`.

---

## 5. RECOVERY & TROUBLESHOOTING

| Symptom | Probable Cause | Corrective Action |
|---|---|---|
| Wikimedia HTTP 403 Forbidden | Missing or disallowed User-Agent header. | Ensure `User-Agent: FoodVisionDataCuration/1.0 (contact: admin@foodvision.ai)` is included in request headers. |
| Incomplete image download or connection timeout | Transient CDN network reset. | Re-run `build_discovery_catalog.py`. The script is fully idempotent and resumes remaining dishes without re-downloading completed assets. |
| Non-finite embedding detected | Image file corrupted or empty tensor. | Verify image file decodability with `PIL.Image.open()`. Re-run `build_discovery_catalog.py` with `force_download=True` for affected dish. |
| Checkpoint SHA-256 mismatch | Accidental model overwrite or Git checkout issue. | Restore original `backend/foodvision_v2.pth` from repository Git baseline (`git checkout backend/foodvision_v2.pth`). |

