# FOODVISION AI VERSION 3.0 — FINAL TECHNICAL DOCUMENTATION
## Comprehensive System Architecture, Pipelines & Subsystems

**Document ID:** `FV-V3-TECH-001`  
**Release Version:** FoodVision AI Version 3.0  
**Phase:** Phase 6G — Final Release & Verification  
**Date:** November 7, 2026  
**Status:** CANONICAL PRODUCTION DOCUMENTATION  
**Authors:** Senior ML Systems Architect & Full-Stack AI Engineer  

---

### 1. SYSTEM OVERVIEW & ARCHITECTURAL PHILOSOPHY

FoodVision AI Version 3.0 is a local-first, privacy-preserving, AI-powered computer vision and personalized nutrition platform. Operating entirely on consumer-grade CPU hardware (AMD Ryzen 3 5300U, 16 GB RAM), the system delivers real-time multi-food detection, polygon instance segmentation, 3D metric portion estimation, ingredient breakdown, multimodal conversational grounding, and deterministic dietary optimization.

#### Core Architectural Tenets
1. **Local-First & Zero-Telemetry:** All inference, database operations, and conversational reasoning occur on the local device (`default_user` single-user boundary). No images or personal dietary telemetry are transmitted externally.
2. **CPU-Conscious Optimization:** Lightweight neural backbones (YOLOv8 Nano, ConvNeXt-Tiny, MobileNetV3-Large) optimized via PyTorch CPU execution kernels, sub-second inference pipelines, and SVG-accelerated polygon rendering.
3. **Scientific Grounding & Determinism:** Separation of visual evidence from culinary heuristics. Incomplete or unassayed nutritional values are strictly preserved as explicit `null` values; no numbers or portions are hallucinated.
4. **Defense-in-Depth Safety:** Multi-layered image sanitization, strict SQL parameterization, transaction rollback, and prominent non-medical disclaimers.

```
+--------------------------------------------------------------------------------------------------+
| FOODVISION AI VERSION 3.0 — TOP-LEVEL SYSTEM TOPOLOGY                                            |
+--------------------------------------------------------------------------------------------------+
                                        [ Client Browser ]
                               (Next.js App Router, React 19)
                                              |
                          HTTP / JSON / Multipart Form Data (CORS Restricted)
                                              |
                                              v
                              +-------------------------------+
                              |    FastAPI Backend Router     |
                              |   (Uvicorn ASGI, Python 3.13) |
                              +-------------------------------+
                                              |
                 +----------------------------+----------------------------+
                 |                                                         |
                 v                                                         v
    +--------------------------+                              +--------------------------+
    | Computer Vision Pipeline |                              | Nutrition Intelligence   |
    | - ConvNeXt-Tiny Classif. |                              | - SQLite WAL Database    |
    | - YOLOv8n Multi-Food Det |                              | - Catalog Service (160)  |
    | - YOLOv8n-seg Segmenter  |                              | - Advanced Nutrition Svc |
    | - 3D Geometric Volume    |                              | - Meal Planning Engine   |
    | - Recipe Knowledge Base  |                              | - Privacy & Export Svc   |
    +--------------------------+                              +--------------------------+
                 |                                                         |
                 +----------------------------+----------------------------+
                                              |
                                              v
                              +-------------------------------+
                              |  Multimodal Assistant Service |
                              | - Context Builder & Grounding |
                              | - Response Validator & Scrub  |
                              +-------------------------------+
```

---

### 2. FULL TECHNOLOGY STACK SPECIFICATION

#### 2.1 Frontend Architecture
- **Framework:** Next.js 16.4.2 (App Router architecture with React Server Components and Client Components).
- **UI Library:** React 19 (React 19.0.0, strict hooks lifecycle).
- **Language:** TypeScript 5.8 (Strict type checking, `noEmit` verification).
- **Styling:** Tailwind CSS v4 with custom dark-mode token variables (`--color-surface-1`, `--color-line`).
- **Icons:** Lucide React (feather-style clean SVG icon set).
- **Build & Optimization:** Webpack 5 pipeline with static page prerendering across 16 canonical routes.

#### 2.2 Backend Architecture
- **Web Framework:** FastAPI 0.115+ (Asynchronous ASGI application on Uvicorn).
- **Language / Runtime:** Python 3.13.14 (64-bit AMD64 architecture).
- **ML / Tensor Engine:** PyTorch 2.11+ (CPU-only build, multi-threaded MKL/OpenMP backend).
- **Vision Backbones:** Ultralytics YOLOv8.3.82 (Nano detection and segmentation), Torchvision ConvNeXt-Tiny.
- **Image Processing:** Pillow 11.1+ (Layered magic-byte sniffing, safe PIL decoding, and EXIF normalization).
- **Data Serialization:** Pydantic v2 (Strict typing, explicit field constraints, zero coercion of null to zero).

#### 2.3 Storage & Persistence
- **Database:** SQLite 3 with Write-Ahead Logging (`PRAGMA journal_mode = WAL;`) and Foreign Key enforcement (`PRAGMA foreign_keys = ON;`).
- **Database Size:** Canonical baseline preserved at exactly **45,056 bytes**.
- **Reference Catalog:** 160 authentic multi-cuisine dishes grounded in USDA FoodData Central and Indian Food Composition Tables (IFCT).

---

### 3. PHASE 1 THROUGH PHASE 6 ARCHITECTURAL EVOLUTION

```
Phase 1: Baseline Food Classification (ConvNeXt-Tiny, Food-101, 88.4% Accuracy)
   |
Phase 2: Reliability & Model Explainability (Grad-CAM, Out-of-Distribution Rejection, Reliability Bins)
   |
Phase 3: Smart Food Substitution Engine (Macronutrient Deltas, Dietary Preferences, Calorie Targets)
   |
Phase 4: Unified Visual Food Discovery (Vector Embeddings, Similarity Search, Multi-Cuisine Catalog)
   |
Phase 5: Personalized Nutrition Intelligence (Daily/Weekly Analytics, Meal History, Meal Planner, Privacy Export)
   |
Phase 6: Advanced Food Vision & Multimodal Intelligence
   |-- 6A: Multi-Food Recognition & Detection (YOLOv8n + ConvNeXt-Tiny Hybrid Refinement)
   |-- 6B: Food Segmentation & Visual Isolation (YOLOv8n-seg, Polygon Contours, SVG ViewBox)
   |-- 6C: Portion Estimation & Volume Intelligence (3D Geometric Primitives, Calibration Markers)
   |-- 6D: Ingredient Intelligence & Recipe Understanding (Surface Segmentation, Recipe Knowledge Base)
   |-- 6E: Multimodal Assistant (Evidence Grounding, Context Builder, Defense-in-Depth Validation)
   |-- 6F: Advanced Personalized Nutrition Intelligence (Shannon Entropy Diversity, WoW Trends, Monotony Alerts)
   +-- 6G: Scientific Validation, Optimization & Release Sign-Off (Audited, Verified & Closed)
```

---

### 4. PHASE 6 SUBSYSTEM ARCHITECTURES

#### 4.1 Subsystem 6A: Multi-Food Recognition & Detection
- **Router:** `POST /api/v3/recognition/detect`
- **Service:** `MultiFoodDetectorService` (`backend/services/multi_food_detector.py`)
- **Algorithm:** YOLOv8n scans the image identifying food candidate bounding boxes. If detected boxes are generic (e.g. `bowl`, `sandwich`, `cup`), or if crop classification is enabled, the 24x24+ pixel crop is fed to ConvNeXt-Tiny for fine-grained 101-class refinement. If no boxes are found, it gracefully falls back to full-image classification.

#### 4.2 Subsystem 6B: Food Segmentation & Visual Isolation
- **Router:** `POST /api/v3/segmentation/predict`
- **Service:** `FoodSegmenterService` (`backend/services/food_segmenter.py`)
- **Algorithm:** YOLOv8n-seg extracts binary instance masks for each dining item. The masks undergo contour extraction, Douglas-Peucker vertex decimation (reducing 480+ points to 70–85 points for 84% JSON compression), and normalized coordinate projection to SVG ViewBox space (`0 0 1000 1000`).

#### 4.3 Subsystem 6C: Portion Estimation & Volume Intelligence
- **Router:** `POST /api/v3/portion/estimate`, `POST /api/v3/portion/correct`
- **Service:** `PortionEstimatorService` (`backend/services/portion_estimator.py`)
- **Algorithm:** Translates 2D mask pixel areas into metric surface areas using reference calibration objects ($s = \frac{\max(W, H)}{D_{\text{metric}}}$). Applies geometric shape primitives (`disc_cylinder`, `ellipsoid`, `dome_hemisphere`, `rectangular_prism`, `irregular_food_mass`) to compute volume ($V = A \times h$). Combines volume with USDA culinary densities ($\rho$) to compute mass in grams ($W = V \times \rho$).

#### 4.4 Subsystem 6D: Ingredient Intelligence & Recipe Understanding
- **Router:** `POST /api/v3/ingredients/analyze`, `GET /api/v3/recipes/{dish_id}`
- **Service:** `IngredientIntelligenceService` (`backend/services/ingredient_intelligence_service.py`)
- **Algorithm:** Combines visual surface ingredient segmentation with a verified canonical recipe knowledge base (`backend/data/recipe_knowledge_base.json`). Distinguishes visually detected surface components (`is_visible: true`, confidence score) from canonical recipe components (`is_visible: false`, `confidence: null`). Evaluates conservative boolean dietary compliance.

#### 4.5 Subsystem 6E: Multimodal Food Intelligence Assistant
- **Router:** `POST /api/v3/assistant/chat`, `POST /api/v3/assistant/reset`, `GET /api/v3/assistant/status`
- **Service:** `AssistantService` (`backend/services/assistant_service.py`)
- **Algorithm:** Ingests user questions and structured image analysis context via `AssistantContextBuilder`. Dispatches to `FoodAssistantProvider` (defaulting to zero-egress local rule engine `MockGroundedFoodAssistantProvider`, with optional `GeminiAssistantProvider`). Enforces output sanitization and mandatory medical disclaimers via `AssistantResponseValidator`.

#### 4.6 Subsystem 6F: Advanced Personalized Nutrition Intelligence
- **Router:** `GET /api/v3/nutrition/insights`, `GET /api/v3/nutrition/recommendations`, `GET /api/v3/nutrition/patterns`, `GET /api/v3/nutrition/substitutions`
- **Service:** `AdvancedNutritionService` (`backend/services/advanced_nutrition_service.py`)
- **Algorithm:** Computes meal slot frequency distribution across 4 dining slots. Calculates dietary richness and Shannon entropy ($H = -\sum p_i \ln p_i$). Analyzes week-over-week trends while excluding unlogged days from daily averages. Flags repeated foods ($\ge 3$ logs) for monotony mitigation. Generates deterministic, explainable food recommendations closing micronutrient gaps.

---

### 5. DATA FLOW PIPELINES & RUNTIME SEQUENCING

```
[ User Uploads Food Photo ]
             |
             v
[ Layered Upload Validator ] -> [ Magic Bytes Check ] -> [ Pillow Dimension & Integrity Check ]
             |
             v
[ Multi-Food Detection (6A) ] --------+
             |                         |
             v                         |
[ Instance Segmentation (6B) ]         |  (Concurrent or Sequential Chaining)
             |                         |
             v                         |
[ 3D Portion Estimation (6C) ] <-------+
             |
             v
[ Ingredient Intelligence (6D) ]
             |
             v
[ Multimodal Assistant Context Builder (6E) ]
             |
             v
[ Confirmed Meal Log Persisted to SQLite (Phase 5) ]
             |
             v
[ Advanced Analytics, Entropy & Recommendations (6F) ]
```

---

### 6. RUNTIME RESOURCE & THREADING MODEL

- **Process Model:** Single-process asynchronous event loop powered by FastAPI and Uvicorn.
- **CPU Thread Pool:** Heavy PyTorch tensor evaluations and Pillow operations run in Starlette's `run_in_threadpool`, preventing event loop starvation.
- **Memory Footprint:** Peak process RSS during full concurrent multi-modal pipelines is **607.45 MB** (< 4% of 16 GB host memory).
- **Inference Concurrency:** Thread-safe singleton services share frozen PyTorch model weights in read-only evaluation mode (`torch.no_grad()`).

