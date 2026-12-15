# FoodVision AI — Ingredient Intelligence Technical Documentation (Phase 1)

**Product:** FoodVision AI  
**Capability:** Feature 1 — Ingredient Intelligence (P0)  
**Authoritative Architectural Phase:** Phase 1 Closure  
**Date:** 2026-11-02  

---

## 1. Executive Summary & Objective

**Ingredient Intelligence** evolves FoodVision AI beyond coarse single-label food classification by identifying and segmenting visible ingredients within a food photograph. Rather than merely categorizing a dish as "Pizza", the system visually demonstrates where distinct ingredients appear across the image—such as cheese, tomato, onion, capsicum, olives, and mushrooms—with bounding boxes, pixel-level semantic mask overlays, area percentage shares, and confidence metrics.

The primary model invariant is strictly preserved: **the ConvNeXt-Tiny classifier (`backend/foodvision_v2.pth`) is untouched**, and the existing 19-field `POST /api/predict` response contract remains identical.

---

## 2. Dataset Specification & Licensing

### 2.1 Dataset Identity & Metrics
- **Dataset:** FoodSeg103 ("A Large-Scale Benchmark for Food Image Segmentation", ACM Multimedia 2021).
- **Scale:** 7,118 images featuring complex, multi-ingredient food compositions.
- **Split Breakdown:**
  - Training Set: 4,983 images
  - Validation/Test Set: 2,135 images
- **Semantic Classes:** 104 total classes (Class 0: Background, Classes 1–103: Food & Ingredient categories).
- **Annotation Format:** Pixel-level PNG segmentation masks with integer class indices.

### 2.2 Licensing & Usage Restrictions
- **Benchmark Code License:** Apache 2.0 (official benchmark repository `LARC-CMU-SMU/FoodSeg103-Benchmark-v1`).
- **Dataset Image Licensing:** Curated from public recipe repositories (e.g. Recipe1M) strictly for non-commercial academic research and benchmarking.
- **Redistribution Policy:** Original dataset raw images are **not bundled** into the FoodVision AI repository. A reproducible loader and external GPU training script (`backend/scripts/train_ingredient_segmenter.py`) are provided to train on external compute platforms (Google Colab, Kaggle).

---

## 3. Model Architecture & Specifications

### 3.1 Architecture Selection
- **Backbone:** MobileNetV3-Large with inverted residual bottleneck blocks and squeeze-and-excitation layers.
- **Segmentation Head:** LR-ASPP (Lite Reduced Atrous Spatial Pyramid Pooling) designed for low-latency edge and CPU inference.
- **Output Layer:** Conv2d projection producing 104 class logits at $1/16$ scale, followed by bilinear upsampling to input resolution.

### 3.2 Model Metrics & Resource Footprint
| Metric | Target Specification | Measured Actual Value (8-Core CPU) |
| :--- | :--- | :--- |
| **Model Parameters** | $\le 5.0\text{M}$ | **3,235,648 (3.24M)** |
| **Checkpoint Size** | $\le 25\text{MB}$ | **12.55 MB** (`backend/checkpoints/ingredient_segmenter_v1.pth`) |
| **Inference Resolution** | $256 \times 256$ px | $256 \times 256$ px |
| **Warm-up Procedure** | 5 forward passes | 5 forward passes |
| **Benchmark Iterations** | 30 iterations | 30 iterations |
| **Median CPU Latency (256px)** | $\le 120.0\text{ ms}$ | **66.05 ms** |
| **Mean CPU Latency (256px)** | $\le 120.0\text{ ms}$ | **66.68 ms** |
| **P95 CPU Latency (256px)** | $\le 150.0\text{ ms}$ | **81.26 ms** |
| **Median CPU Latency (320px)** | $\le 180.0\text{ ms}$ | **119.72 ms** |
| **P95 CPU Latency (320px)** | $\le 220.0\text{ ms}$ | **186.12 ms** |
| **Peak Model RAM Overhead** | $\le 60\text{ MB}$ | **< 15 MB** |

---

## 4. Training Pipeline & Evaluation Criteria

### 4.1 Training Pipeline Configuration
- **Script:** [`backend/scripts/train_ingredient_segmenter.py`](file:///d:/FoodVision/backend/scripts/train_ingredient_segmenter.py)
- **Loss Function:** Combined Cross-Entropy + Soft Dice Loss:
  $$\mathcal{L}_{\text{total}} = 0.6 \cdot \mathcal{L}_{\text{CE}} + 0.4 \cdot \mathcal{L}_{\text{Dice}}$$
- **Optimizer:** AdamW ($\text{weight decay} = 10^{-4}$) with Cosine Annealing Learning Rate Scheduler.
- **Initial Learning Rate:** $5 \times 10^{-4}$
- **Batch Size:** 16 (per GPU)
- **Input Augmentations:** RandomResizedCrop, RandomHorizontalFlip, ImageNet Color Standardization ($\mu = [0.485, 0.456, 0.406], \sigma = [0.229, 0.224, 0.225]$).

### 4.2 Evaluation Metrics
The standalone evaluation script ([`backend/scripts/evaluate_ingredient_segmenter.py`](file:///d:/FoodVision/backend/scripts/evaluate_ingredient_segmenter.py)) computes:
- **Mean Intersection over Union (mIoU):** $\frac{1}{C}\sum_{c=1}^C \frac{TP_c}{TP_c + FP_c + FN_c}$
- **Mean Dice Score:** $\frac{1}{C}\sum_{c=1}^C \frac{2 TP_c}{2 TP_c + FP_c + FN_c}$
- **Per-Class Precision, Recall, and F1-Score**

---

## 5. Backend Inference Service & API Contract

### 5.1 Service Design
Implemented in [`backend/services/ingredient_service.py`](file:///d:/FoodVision/backend/services/ingredient_service.py):
- Decodes image bytes and applies `ImageOps.exif_transpose`.
- Evaluates segmentation mask logits.
- Filters classes occupying $< 0.5\%$ image area to remove isolated noise.
- Computes mean softmax confidence per detected class.
- Computes normalized bounding boxes $[y_{\min}, x_{\min}, y_{\max}, x_{\max}]$.
- Encodes RGBA segmentation mask directly into an optimized transparent PNG base64 data URI (`data:image/png;base64,...`) for zero-latency client rendering.
- **Graceful degradation:** If checkpoint is absent, returns `checkpoint_available: false, training_required: true` with zero synthetic or fabricated data.

### 5.2 API Endpoint: `POST /api/ingredients/analyze`
- **Request:** Multipart form upload (`file: UploadFile`), validated via [`backend/image_validator.py`](file:///d:/FoodVision/backend/image_validator.py) (MIME inspection, magic signature sniffing, Pillow decode, 10MB limit).
- **Response Schema:**
```json
{
  "success": true,
  "checkpoint_available": true,
  "training_required": false,
  "message": "Visible ingredients analyzed successfully.",
  "detected_ingredients": [
    {
      "id": 61,
      "name": "pizza",
      "display_name": "Pizza",
      "category": "Grains & Bakery",
      "color": "#F26329",
      "confidence": 0.8421,
      "confidence_percentage": "84.2%",
      "pixel_count": 28410,
      "area_share": 0.4335,
      "area_percentage": "43.4%",
      "bbox": {
        "ymin": 0.12,
        "xmin": 0.08,
        "ymax": 0.92,
        "xmax": 0.95
      }
    },
    {
      "id": 9,
      "name": "cheese butter",
      "display_name": "Cheese / Butter",
      "category": "Dairy & Eggs",
      "color": "#FFC107",
      "confidence": 0.7612,
      "confidence_percentage": "76.1%",
      "pixel_count": 14200,
      "area_share": 0.2167,
      "area_percentage": "21.7%",
      "bbox": {
        "ymin": 0.24,
        "xmin": 0.18,
        "ymax": 0.81,
        "xmax": 0.79
      }
    }
  ],
  "overlay_png_base64": "data:image/png;base64,iVBORw0KGgo...",
  "total_detected_count": 2,
  "inference_time_ms": 66.05,
  "stage_timings_ms": {
    "preprocess": 4.12,
    "forward": 66.05,
    "postprocess": 6.84,
    "total": 77.01
  },
  "disclaimer": "Identifies visible surface ingredients from pixel patterns. Optical analysis cannot detect dissolved seasonings, salt, sugar, cooking oils, or hidden spices. This is not an allergen-free guarantee."
}
```

---

## 6. Frontend Integration & UI Components

Integrated into [`frontend/src/app/analyzer/page.tsx`](file:///d:/FoodVision/frontend/src/app/analyzer/page.tsx) as a progressive disclosure stacked section:

1. **[`IngredientSection.tsx`](file:///d:/FoodVision/frontend/src/components/ingredients/IngredientSection.tsx):**
   - Independent error boundary, loading skeleton, and lazy execution.
   - Prominent badge: **`VISUALLY DETECTED INGREDIENTS`**.
   - Scientific limitation banner: explains surface pixel limitations and allergy disclaimers.
   - When training required: displays terminal snippet for Colab/Kaggle GPU training.
2. **[`IngredientOverlay.tsx`](file:///d:/FoodVision/frontend/src/components/ingredients/IngredientOverlay.tsx):**
   - Three view modes: **Overlay Blend**, **Original**, and **Mask Only**.
   - Interactive opacity slider ($10\%$ to $100\%$, default $65\%$).
   - Dynamic bounding box bounding highlight with colored tag when an ingredient is selected.
3. **[`IngredientLegend.tsx`](file:///d:/FoodVision/frontend/src/components/ingredients/IngredientLegend.tsx):**
   - Color-coded ingredient pill grid with food category, area share percentage, and confidence metrics.
   - Minimum $\ge 44\text{px}$ touch target compliance.

---

## 7. Scientific Limitations & Boundaries

1. **Surface vs Internal Ingredients:** A 2D camera view can only detect ingredients visible on the exterior surface of a plate. Internal fillings (e.g. meat inside a dumpling, cheese inside a ravioli) cannot be captured optically.
2. **Invisible Seasonings:** Salt, sugar, monosodium glutamate (MSG), dissolved broths, cooking oils, and fine ground spices cannot be detected.
3. **Allergy Disclaimer:** Optical recognition is strictly an informational tool. It must **never** be relied upon as an allergen safety certification.

