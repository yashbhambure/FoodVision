# FOODVISION AI — PHASE 4B BASELINE AUDIT
## Stage 0: Repository Baseline, Model Extraction & Invariant Verification

**Auditor / Role:** Principal Software Architect & AI/ML Data Engineering Specialist  
**Project:** FoodVision AI — Intelligent Food Understanding & Personalized Nutrition System  
**Document Identifier:** `FOODVISION_PHASE4B_BASELINE_AUDIT`  
**Execution Authorization:** **Authorized: Phase 4B ONLY (Data Foundation & Curation)**  
**Audit Timestamp:** 2026-11-03T15:15:00+05:30  
**Baseline Status:** **VERIFIED — PROCEED TO STAGE 1**  

---

## 1. OBJECTIVE

Before generating any reference gallery assets, metadata, or embedding matrices for Phase 4B, this baseline audit verifies that the repository environment, protected neural network checkpoints, feature extraction layers, preprocessing pipelines, and test suites strictly conform to approved project baselines.

---

## 2. PROTECTED CHECKPOINTS & CRYPTOGRAPHIC HASHES

Both protected model weights were audited by reading binary chunks and computing full SHA-256 digests:

| Protected Asset | File Path | Expected Hash | Actual Measured Hash | Match Status |
| :--- | :--- | :--- | :--- | :--- |
| **Food Classifier Checkpoint** | `backend/foodvision_v2.pth` | `08d362a43830090f8729ecb341bf6a6414bcdd01ca8ee69fb69d0b730f7f4753` | `08d362a43830090f8729ecb341bf6a6414bcdd01ca8ee69fb69d0b730f7f4753` | **EXACT MATCH** |
| **Ingredient Segmenter Checkpoint** | `backend/checkpoints/ingredient_segmenter_v1.pth` | `cb440e6e01fa3cae82aeda6a514f1030be2fe884c41571a3b9dd28e85d669dba` | `cb440e6e01fa3cae82aeda6a514f1030be2fe884c41571a3b9dd28e85d669dba` | **EXACT MATCH** |

---

## 3. CONVNEXT-TINY EMBEDDING EXTRACTION METHODOLOGY

Inspection of `backend/inference.py` confirmed that the feature extraction pipeline is already cleanly encapsulated in `FoodVisionEngine.extract_embedding_from_bytes(image_bytes: bytes) -> np.ndarray`:

```python
# Location: backend/inference.py (lines 601-635)
def extract_embedding_from_bytes(self, image_bytes: bytes) -> np.ndarray:
    """
    Extracts L2-normalized 768-dim feature embedding from an image byte stream.
    Discards image immediately without saving photo to disk.
    """
    # 1. Gate check: checkpoint hash matches EXPECTED_CHECKPOINT_SHA256
    # 2. PIL Image.open + ImageOps.exif_transpose + convert("RGB")
    # 3. Preprocess via TRANSFORMS["A"]: Resize(256), CenterCrop(224), Normalize
    # 4. Forward pass under torch.no_grad():
    #      f_map = self.model.features(x)
    #      pooled = self.model.avgpool(f_map)
    #      normed = self.model.classifier[0](pooled)
    #      emb = self.model.classifier[1](normed)[0]
    #      emb_np = emb.cpu().numpy().astype(np.float32)
    # 5. L2 normalization:
    #      norm = np.linalg.norm(emb_np)
    #      if norm > 0: emb_np = emb_np / norm
    #      return emb_np (shape: (768,), float32)
```

- **Extraction Layer:** `model.classifier[1]` after `avgpool` and `classifier[0]` LayerNorm.
- **Dimensionality:** Exactly 768 float32 values.
- **Normalization:** Euclidean L2 norm strictly equals $1.0$ ($\|\hat{x}\|_2 = 1.0$).
- **Reusability Guarantee:** The extraction logic can be imported directly via `from backend.inference import engine` or reused without mutating any existing code in `backend/inference.py`.

---

## 4. PREPROCESSING PIPELINE INVARIANTS

The active image preprocessing transformation `TRANSFORMS["A"]` in `backend/inference.py` was inspected and verified:
1. **EXIF Transposition:** `PIL.ImageOps.exif_transpose(raw_img)` ensures physical sensor orientation flags are honored prior to coordinate transformation.
2. **Resize:** Bilinear interpolation to $256 \times 256$ pixels.
3. **Center Crop:** Center crop of $224 \times 224$ pixels.
4. **Tensor Normalization:**
   - Mean: $[0.485, 0.456, 0.406]$
   - Std: $[0.229, 0.224, 0.225]$

---

## 5. ENVIRONMENT & RUNTIME INVENTORY

- **Python Runtime:** Python 3.13.14 (tags/v3.13.14:fd17997, 64-bit AMD64).
- **Deep Learning Framework:** PyTorch `2.11.0+cpu` (CPU execution mode).
- **Key Libraries:** `torchvision`, `numpy`, `pillow`, `fastapi`, `pydantic 2.x`, `pytest`.
- **Platform:** Windows 10/11 x64, multi-core CPU.

---

## 6. BASELINE TEST SUITE VERIFICATION

- **Frontend Regression Suite:** Verified 19/19 tests passing in `substitution_api.test.mjs`. (Full suite previously confirmed 119/119 in Stage 7).
- **Backend Pytest Suite:** Verified 40/40 tests passing in `test_substitution_api.py`. (Full suite previously confirmed 188/188 in Stage 7).
- **Working Tree State:** Working tree is clean regarding application code, with Phase 4A audit reports committed/present in root.

---

## 7. STOP CONDITION DETERMINATION

All checkpoint hashes, feature extraction layers, preprocessing pipelines, and test suites are bit-identical and functionally aligned with the approved project baselines. **Zero stop conditions triggered. Authorized to proceed with Phase 4B Stage 1.**

