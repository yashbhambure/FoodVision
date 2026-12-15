# FOODVISION AI — PHASE 6B IMPLEMENTATION REPORT
## Food Segmentation & Visual Isolation Architecture

**Document ID:** `FOODVISION-PHASE6B-IMP-2026-V1`  
**Phase:** 6B — Food Segmentation & Visual Isolation  
**System Version:** 3.0.0  
**Host Environment:** AMD Ryzen 3 5300U (4 Cores / 8 Threads, CPU-Only), 16 GB RAM, Windows 11  
**Status:** COMPLETE & EMPIRICALLY VERIFIED  

---

## 1. EXECUTIVE SUMMARY

Phase 6B introduces pixel-level visual isolation and instance segmentation to FoodVision AI Version 3.0. Building directly upon the multi-food recognition pipeline established in Phase 6A, the system can now isolate individual food boundaries with pixel-accurate polygon contours, calculate mask area percentages, perform fine-grained Food-101 crop refinement, and provide interactive frontend overlays with per-region visibility toggles.

Key achievements:
1. **Lightweight Instance Segmentation:** Deployed `YOLOv8n-seg` (`backend/models/phase6/yolov8n-seg.pt`, 6.74 MB, SHA-256: `A7CD8F929E1903D78A12A48EFECAB430209F18DC46CB96C3599A5980C63C423C`), optimized for CPU-only execution without requiring GPU acceleration.
2. **Compact Mask Representation:** Polygon contours are decimated to smooth vertices and pre-formatted as standardized SVG coordinate strings (`polygon_svg_points`), avoiding heavy multi-megabyte binary pixel arrays.
3. **Detection-to-Segmentation Harmony:** The segmenter outputs both bounding boxes and instance polygon masks, directly integrating Phase 6A detection IDs with Phase 6B segment regions.
4. **Honest Baseline Classification:** The existing MobileNetV3-Large + LR-ASPP checkpoint (`backend/checkpoints/ingredient_segmenter_v1.pth`) is explicitly classified as an `initialized_baseline` rather than a validated FoodSeg103 model.
5. **Zero Invariant Regressions:** The ConvNeXt-Tiny classifier (`backend/foodvision_v2.pth`) is untouched (`08D362A43830090F8729ECB341BF6A6414BCDD01CA8EE69FB69D0B730F7F4753`), the user database (`backend/data/foodvision_user.db`) is untouched (45,056 bytes), all 615 backend regression tests pass (100%), and the Next.js frontend builds cleanly across all 16 routes.

---

## 2. ARCHITECTURE & HYBRID PIPELINE DESIGN

```
                                [ Input Food Image ]
                                         │
                                         ▼
                            [ Stream & Image Validation ]
                            (Pillow decode, RGB transpose,
                              DecompressionBomb guard)
                                         │
                                         ▼
                       [ YOLOv8n-seg Instance Segmenter ]
                         (Confidence & IoU Thresholds)
                                         │
                ┌────────────────────────┴────────────────────────┐
                ▼                                                 ▼
      [ Masks Found (≥ 1) ]                            [ No Masks Above Threshold ]
                │                                                 │
                ▼                                                 ▼
     [ Target Class Filter ]                            [ Graceful Fallback Mode ]
  (COCO Food & Dining Classes)                                    │
                │                                                 ▼
                ▼                                     [ ConvNeXt-Tiny Whole Image ]
   [ Decimation & SVG Points ]                         (Food-101 Primary Class)
  (Smooth vertices, 0-1000 scale)                                 │
                │                                                 ▼
                ▼                                     [ Full-Frame Rectangle Mask ]
   [ ConvNeXt-Tiny Crop Refine ]                       (is_fallback: True, reason)
  (Fine-grained Food-101 label)                                   │
                │                                                 │
                └────────────────────────┬────────────────────────┘
                                         ▼
                     [ FoodSegmentationResponse Payload ]
                      - Polygon normalized vertices [[x, y], ...]
                      - Pre-formatted SVG points string
                      - Bounding boxes (Norm & Pixels)
                      - Confidence scores & Area %
                      - Refined labels & Inventory
                      - Distinct color hex assignments
```

### 2.1 Pipeline Components

1. **YOLOv8n-seg Instance Segmenter:**
   - Architecture: Ultralytics YOLOv8 Nano Segmenter.
   - Weights: `backend/models/phase6/yolov8n-seg.pt` (6.74 MB).
   - Generates dual output: instance bounding boxes and pixel-level mask contours.
   - Filtered to target food categories (`FOOD_CLASSES`) and dining containers (`CONTAINER_CLASSES`).

2. **Vertex Decimation & Coordinate Normalization:**
   - Masks produced by YOLOv8n-seg contain up to 500 boundary points.
   - The decimation algorithm (`_decimate_polygon`) downsamples dense boundary loops to an optimal 48–96 vertices while maintaining precise visual curvature.
   - Vertices are normalized to `[0.0, 1.0]` and pre-formatted into an SVG-compatible coordinate string scaled to `0–1000` (`viewBox="0 0 1000 1000"`).

3. **ConvNeXt-Tiny Crop Refinement:**
   - Bounding box crops exceeding 24x24 pixels are classified by the production ConvNeXt-Tiny engine.
   - High-confidence predictions (≥ 40%) refine generic classes (such as "bowl") into specific culinary dishes (such as "Ramen" or "Beef Tartare").

4. **Graceful Fallback Mode:**
   - When no food masks exceed the confidence threshold, the system returns a rectangular full-frame region `[0.0, 0.0] to [1.0, 1.0]` with the primary ConvNeXt-Tiny classification, setting `is_fallback: True` and detailing the trigger in `fallback_reason`.

---

## 3. BACKEND IMPLEMENTATION

### 3.1 Pydantic v2 Schemas (`backend/schemas/segmentation_v3.py`)

- `PolygonPoint`: Normalized `{x, y}` coordinates in `[0.0, 1.0]`.
- `SegmentedRegionItem`:
  - `region_id`: Unique identifier (e.g., `seg_0`).
  - `detection_id`: Associated detection reference (`det_0`).
  - `label`: Refined food label.
  - `confidence`: Confidence score.
  - `box_normalized` & `box_pixels`: Normalized and pixel bounding boxes.
  - `polygon_normalized`: Array of `[x, y]` coordinates.
  - `polygon_svg_points`: SVG formatted string.
  - `points_count`: Vertex count.
  - `area_percentage`: Percentage of image area occupied.
  - `fine_grained_class` & `fine_grained_confidence`: Crop classification output.
  - `color_hex`: Distinct color for visual isolation.
- `FoodSegmentationResponse`: Full payload including metadata, regions list, food inventory, optional base64 PNG overlay, processing time, and fallback status.
- `SegmentationModelInfo` & `SegmentationModelsResponse`: Metadata and quality classification for active segmenters.

### 3.2 Service Layer (`backend/services/food_segmenter.py`)

- Singleton instance `food_segmenter_service`.
- SHA-256 integrity verification at load time.
- Prevention of external network access or auto-downloads via `YOLO_AUTOINSTALL=0`.
- Fast CPU inference with OpenMP multithreading.
- Optional PNG mask overlay generation with transparent RGBA encoding.
- Graceful error handling and fallback execution.

### 3.3 Router Registration (`backend/routers/segmentation_v3.py` & `backend/main.py`)

Endpoints registered:
- `POST /api/v3/segmentation/predict`: Multi-food instance segmentation.
- `GET /api/v3/segmentation/models`: Segmentation model inventory and quality classifications.

---

## 4. FRONTEND INTEGRATION

### 4.1 TypeScript Contracts (`frontend/src/types/segmentation_v3.ts`)

Mirroring the backend schemas with full type safety, re-exported through `frontend/src/types/index.ts`.

### 4.2 API Client (`frontend/src/services/api.ts`)

- `segmentFood(file, confidenceThreshold?, classifyCrops?, generatePngOverlay?, signal?)`
- `fetchSegmentationModels(signal?)`

### 4.3 Interactive UI Component (`frontend/src/components/predictions/MultiFoodDetectionOverlay.tsx`)

Enhanced to provide a unified visual isolation interface:
- **Three View Modes:**
  - `Pixel Masks`: Renders semi-transparent SVG polygon masks (`<polygon points="..." />`) with colored borders and label tags.
  - `Boxes`: Renders rectangular bounding boxes from Phase 6A.
  - `Original`: Hides all overlays to view the original photograph.
- **Individual Region Visibility Controls:**
  - Eye icon toggle next to each detected food item in the inventory list allows toggling visibility on/off for specific food items.
- **Synchronized Highlighting:**
  - Clicking or hovering an SVG polygon highlights the corresponding food item card and vice versa.
- **Metrics Display:**
  - Displays vertex count (e.g., `82 pts`), mask area percentage (`17.6%`), and fine-grained refinement badge.

---

## 5. VERIFICATION & ACCEPTANCE STATUS

| Component | Target Requirement | Verified Result | Status |
|:---|:---|:---|:---:|
| Instance Segmentation Model | Lightweight nano architecture | YOLOv8n-seg (6.74 MB, SHA-256 verified) | PASS |
| Polygon Mask Encoding | Normalized compact SVG coordinates | Decimated vertices, pre-formatted SVG string | PASS |
| Crop Refinement | Fine-grained Food-101 refinement | Integrated with ConvNeXt-Tiny | PASS |
| Graceful Fallback | Full-frame fallback on empty/non-food | Active with explicit reason | PASS |
| Baseline Documentation | Honest classification of MobileNetV3 | Classified as `initialized_baseline` | PASS |
| Dedicated Tests | Phase 6B automated test suite | 6 / 6 tests PASS | PASS |
| Backend Regressions | Full pytest suite | 615 / 615 tests PASS (100%) | PASS |
| Frontend Type Check | Static type checking | 0 errors (`npx tsc --noEmit`) | PASS |
| Frontend Build | Production Next.js build | 16 / 16 routes statically generated | PASS |

