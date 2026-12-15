# FoodVision AI — Intelligent Food Understanding & Personalized Nutrition System
## Feature Integration & Architectural Audit (Phase 0)

**Date:** 2026-11-02  
**Baseline Git HEAD:** `8d86f43` (Working tree clean on core invariants)  
**Authoritative Checkpoint:** `backend/foodvision_v2.pth` (ConvNeXt-Tiny, SHA-256 verified)  
**Document Purpose:** Comprehensive pre-implementation audit, feasibility evaluation, and migration plan across all four roadmap features without violating production stability or model invariants.

---

## 1. Executive Audit Summary

FoodVision AI currently operates as a high-precision, production-grade food classification, few-shot dish customization, and interpretability platform. The core classifier identifies food images across 101 Food-101 classes using an optimized ConvNeXt-Tiny backbone, backed by empirical reliability calibration (Wilson 95% confidence intervals), out-of-distribution (OOD) max-logit unfamiliar dish detection, custom dish few-shot matching ($\tau=0.75, \delta=0.10$), and 2D Grad-CAM saliency explanations.

To evolve FoodVision AI into an **Intelligent Food Understanding & Personalized Nutrition System**, four major capabilities are required:
1. **Feature 1 — Ingredient Intelligence (P0):** Semantic segmentation of visible food ingredients (FoodSeg103 benchmark: 103 ingredient categories + background).
2. **Feature 2 — Smart Nutrition Intelligence (P0):** Comprehensive macronutrient estimation (calories, protein, carbohydrates, fat) scaled by selectable serving sizes (Small, Medium, Large, Custom grams) with verified reference attribution and estimation disclaimers.
3. **Feature 3 — Personalized Food Alternatives (P1):** Multi-factor recommendation engine driven by visual embeddings, ingredient overlap, nutritional profiles, and editable dietary preferences.
4. **Feature 4 — Visual Food Discovery (P2):** Nearest-neighbor visual discovery over reference food collections leveraging the existing 768-dimensional normalized ConvNeXt embeddings and thumbnail pipeline.

All additions will be implemented as **modular, additive services** that leave the existing 19-field `/api/predict` response contract, ConvNeXt-Tiny weights, preprocessing pipeline, and validation layers completely untouched.

---

## 2. Existing System Architecture & Reusable Modules

### 2.1 Backend Architecture

- **Server Framework:** FastAPI (`0.143.1`) hosted via Uvicorn (`0.54.0`) on Python 3.12 with async lifespan management and bounded concurrency (`asyncio.Semaphore(MAX_CONCURRENT_INFERENCES=4)`).
- **Core Model Engine (`backend/inference.py`):**
  - Singleton `FoodVisionEngine` (`engine`).
  - Checkpoint: `backend/foodvision_v2.pth` (111.66 MB).
  - Backbone: ConvNeXt-Tiny with `classifier[0]` (LayerNorm), `classifier[1]` (Linear 768 $\to$ 768 embedding), `classifier[2]` (Linear 768 $\to$ 101 logits).
  - Preprocessing: Option A (`transforms.Resize(256)`, `transforms.CenterCrop(224)`, ImageNet normalization).
  - EXIF handling: `ImageOps.exif_transpose` applied to raw decoded bytes.
- **Image Validation Layer (`backend/image_validator.py`):**
  - Layer A: Declared MIME type inspection.
  - Layer B: File signature / magic byte sniffing (`FF D8 FF` for JPEG, `89 50 4E 47` for PNG, `RIFF...WEBP` for WebP).
  - Layer C: Pillow decoding, dimension boundary checks (min $16\times 16$, max 25 MP), decompression bomb protection.
  - Rejection codes: HTTP 400 (empty), HTTP 413 (>10 MB), HTTP 415 (unsupported media type/GIF/BMP/PDF), HTTP 422 (corrupt stream).
- **Few-Shot Store & Vector Matching (`backend/dish_store.py`):**
  - Manages custom user-taught dishes stored in `user_data/taught_dishes.json`.
  - Never stores raw user photos; only stores running sum of L2-normalized 768-dim embeddings.
  - Thread-safe atomic file writing (`tempfile.NamedTemporaryFile` + `os.replace`).
  - Gated by active checkpoint SHA-256 (`EXPECTED_CHECKPOINT_SHA256`).
- **Explainability Engine (`backend/explain.py`):**
  - Computes Grad-CAM on `features[7]` (empirical layer choice).
  - Computes connected salient regions and bounding boxes.
- **Reference Vector Cache & Thumbnail Server (`backend/inference.py`, `backend/main.py`):**
  - Pre-computed 25,250 normalized test embeddings (`backend/results/features_v2/test_embeddings.npy`, 38.78 MB).
  - Test files mapping (`backend/results/features_v2/test_files.json`) and labels (`test_labels.npy`).
  - Active thumbnail server: `GET /api/reference/{id}` serving cached $128\times 128$ benchmark thumbnails.
- **Existing Calorie Table (`backend/calories.csv`):**
  - Simple 3-column CSV (`label,serving,calories`) with 101 rows.
  - Lacks macronutrients (protein, carbs, fat), gram weights, data source citations, and custom serving scaling.

### 2.2 Frontend Architecture

- **Stack:** Next.js 16 (App Router), React 19, TypeScript (~6.0), Tailwind CSS v4.
- **Design System:** Custom CSS design tokens (`--space-1` to `--space-12`, glassmorphic surfaces, navy base `#0a0e1a`, cyan/purple/emerald cyber accents, Google Sans typography).
- **Current App Routes:**
  - `/`: Overview, random test sampler, architecture specs.
  - `/analyzer`: Specimen scanner (`ImageScanner`), prediction panel (`PredictionPanel`), pattern explainer tabs (`PatternExplainer`), timing metrics (`RunTimingPanel`).
  - `/dishes`: Few-shot custom dish teaching and management (`DishesPanel`).
  - `/history`: Local history log with Wilson score interval calculations.
  - `/insights`: 101x101 interactive confusion matrix, recall distribution.
  - `/settings`: TTA controls, theme selector, health monitoring.
- **API Client (`frontend/src/services/api.ts`):**
  - Strongly typed fetch wrappers with error handling (`ApiError`), timeout controllers (`AbortController`), and payload type guards.

---

## 3. Analysis of Existing Capabilities vs Missing Capabilities

| Feature Area | Existing Reusable Capability in Repository | Missing Capability to be Built |
| :--- | :--- | :--- |
| **Prediction Core** | Full ConvNeXt-Tiny inference, Top-5 ranking, 19-field response contract, EXIF correction, concurrency gating. | None. Must remain 100% untouched. |
| **Feature 1: Ingredient Intelligence** | Secure image validation (`image_validator.py`), threadpool execution pattern, canvas/overlay rendering patterns. | • FoodSeg103 dataset pipeline & loader<br>• Lightweight semantic segmentation model (e.g. MobileNetV3-DeepLabV3+ or lightweight U-Net)<br>• Independent checkpoint & inference service (`ingredient_service.py`)<br>• Segmentation mask to visual overlay encoder (PNG/JSON polygon/mask data)<br>• `POST /api/ingredients/analyze`<br>• Frontend `IngredientIntelligence` overlay UI |
| **Feature 2: Smart Nutrition Intelligence** | Basic single-value calorie lookup (`calories.csv`), serving label display. | • Structured nutritional reference (`nutrition_reference.json`) with per-100g values for kcal, protein, carbs, fat, fiber, standard serving grams, USDA/regional source tags<br>• Serving size calculation engine (Small, Medium, Large, Custom grams)<br>• Ingredient-augmented nutrition adjustment<br>• `POST /api/nutrition/estimate`<br>• Frontend `NutritionIntelligence` breakdown with charts & toggles |
| **Feature 3: Personalized Food Alternatives** | Custom dish matching and margin rules (`dish_store.py`), cosine similarity math. | • Structured alternative dishes catalog (`food_alternatives.json`)<br>• Hybrid scoring engine ($0.40 \text{ visual} + 0.35 \text{ ingredient} + 0.25 \text{ nutrition}$)<br>• User dietary preference profile (veg/non-veg, cuisines, allergens, calorie targets)<br>• `POST /api/recommendations/alternatives`<br>• `GET/PUT /api/food/preferences`<br>• Frontend `PersonalizedAlternatives` cards |
| **Feature 4: Visual Food Discovery** | 768-dim normalized embedding extractor (`engine.extract_embedding_from_bytes`), 25,250 test embeddings matrix (`test_embeddings.npy`), fast matrix dot-product search, `/api/reference/{id}` thumbnail server. | • Discovery service wrapper (`food_discovery_service.py`)<br>• Multi-class diversity filter (preventing 5 identical images of same dish if diverse alternatives desired)<br>• `POST /api/discovery/similar`<br>• Frontend `VisualFoodDiscovery` carousel/grid |

---

## 4. Detailed Evaluation of the Four Features

### 4.1 Feature 1 — Ingredient Intelligence (P0)

#### Dataset Audit: FoodSeg103
- **Source:** ACM Multimedia 2021 ("A Large-Scale Benchmark for Food Image Segmentation", LARC-CMU-SMU).
- **Scale:** 7,118 images (4,983 training images, 2,135 validation/test images).
- **Annotations:** Pixel-level semantic masks across 104 categories (Class 0 = Background, Classes 1–103 = Ingredients including cheese, tomato, onion, capsicum, olives, mushrooms, beef, chicken, egg, etc.).
- **License & Use:** Code is Apache 2.0; image dataset is available for academic and non-commercial research benchmarking.
- **Scientific Limitation:** Visible ingredients only. A 2D RGB photograph cannot detect dissolved salt, refined sugar, emulsified cooking oil, ground spices, or internal fillings. All UI copy must prominently label outputs as **"Visually Detected Ingredients"**.

#### Model Selection for Local CPU Constraints:
- Heavy segmenters (e.g., Swin-Large, Mask2Former, DeepLabV3+ with ResNet-101) require >200MB memory and exceed 2,000ms latency on CPU.
- **Optimal Architecture:** MobileNetV3-Large backbone with a lightweight LR-ASPP (Lite Reduced Atrous Spatial Pyramid Pooling) or MobileNetV3-DeepLabV3+ head.
  - Parameter count: ~3.2M to ~4.5M (compared to 27.9M for ConvNeXt).
  - Input resolution: $256\times 256$ or $320\times 320$.
  - Target CPU inference latency: $\le 120\text{ms}$ on 8-core CPU.
  - Evaluation metrics: Mean IoU (mIoU), Dice coefficient, per-class Precision/Recall/F1.

---

### 4.2 Feature 2 — Smart Nutrition Intelligence (P0)

#### Nutritional Reference Data Strategy:
- Replace the legacy 3-column `calories.csv` with a comprehensive, verified `backend/data/nutrition_reference.json`.
- **Schema per dish entry (101 Food-101 classes + extensible for regional recipes):**
  - `class_key`: e.g., `pizza`
  - `display_name`: "Pizza"
  - `per_100g`: `{ calories: 266, protein_g: 11.4, carbs_g: 33.3, fat_g: 9.8, fiber_g: 2.3 }`
  - `servings`:
    - `small`: `{ label: "Small (1 slice, 107g)", weight_g: 107 }`
    - `medium`: `{ label: "Medium (2 slices, 214g)", weight_g: 214 }`
    - `large`: `{ label: "Large (Half pie, 428g)", weight_g: 428 }`
    - `standard_default`: "medium"
  - `primary_sources`: ["USDA FoodData Central #173292", "Food Composition Reference Tables"]
  - `regional_notes`: "Nutritional values represent standard thin-crust cheese pizza; toppings and crust variations adjust fat and carb densities."
- **Calculation Formula:**
  $$\text{Nutrient}_{\text{serving}} = \frac{\text{Serving Weight (g)}}{100} \times \text{Nutrient}_{\text{per 100g}}$$
- Applied independently to Calories (kcal), Protein (g), Carbohydrates (g), and Fat (g).
- Zero hallucination / zero fabrication: missing data fields return explicit `null` with attribution notes.

---

### 4.3 Feature 3 — Personalized Food Alternatives (P1)

#### Recommendation Engine Strategy:
- Catalog of alternative dishes and healthy substitutions: `backend/data/food_alternatives.json`.
- **Multi-Factor Scoring Formula:**
  $$\text{Score} = w_{\text{vis}} \cdot S_{\text{visual}} + w_{\text{ing}} \cdot S_{\text{ingredient}} + w_{\text{nutr}} \cdot S_{\text{nutritional}}$$
  Default baseline weights: $w_{\text{vis}} = 0.40, w_{\text{ing}} = 0.35, w_{\text{nutr}} = 0.25$ (configurable in service).
- **Preference Filters (Stored in `user_data/preferences.json` and client-side storage):**
  - `dietary_type`: `all` | `vegetarian` | `vegan` | `pescatarian`
  - `avoid_allergens`: `["dairy", "gluten", "nuts", "shellfish", "eggs", "soy"]`
  - `calorie_goal`: `lower_calorie` | `balanced` | `high_energy`
  - `protein_preference`: `high_protein` | `standard`
  - `preferred_cuisines`: `["Italian", "Mexican", "Asian", "American", "Indian", "Mediterranean"]`
- **Safety Rule:** When ingredient data is incomplete, the system **never guarantees allergen-free status**. It outputs a clear cautionary badge: "Check with food preparer. Optical recognition cannot confirm absence of trace allergens or hidden cross-contamination."

---

### 4.4 Feature 4 — Visual Food Discovery (P2)

#### Visual Vector Discovery Strategy:
- **Reuse Existing Infrastructure:**
  - `engine.extract_embedding_from_bytes(contents)` extracts L2-normalized 768-dim vector.
  - `backend/results/features_v2/test_embeddings.npy` contains 25,250 pre-indexed L2-normalized benchmark vectors.
  - Fast vector search using vectorized BLAS matrix multiplication:
    $$\mathbf{s} = \mathbf{E}_{\text{test}} \cdot \mathbf{e}_{\text{query}} \quad (\text{latency } < 1.5\text{ms on CPU})$$
- **Enhancement over Raw Neighbors:**
  - Raw `explain_neighbors` returns the top-5 closest benchmark images directly (often multiple photos of the identical dish).
  - `food_discovery_service.py` provides:
    1. **Visual Similarity Match:** Top visually closest photos with similarity scores.
    2. **Cross-Dish Visual Analogs:** Top similar dishes from *different* food categories (e.g. discovering that a waffle resembles a crepe or pancake in visual texture).
    3. Linkage to reference thumbnails served via `/api/reference/{id}`.

---

## 5. Proposed File Changes & Modular Additions

### 5.1 New Backend Files (Additive Architecture)

```
backend/
├── data/
│   ├── food_alternatives.json             # Curated alternative dish mappings & substitutions
│   ├── ingredient_mapping.json            # 104 FoodSeg103 classes with display names & colors
│   └── nutrition_reference.json           # Comprehensive per-100g and serving reference database
├── models/
│   └── ingredient_segmenter.py            # Lightweight MobileNetV3-based segmentation PyTorch module
├── services/
│   ├── food_discovery_service.py          # Visual similarity search & catalog matching
│   ├── ingredient_service.py              # Segmentation inference & mask-to-overlay generator
│   ├── nutrition_service.py               # Serving scaling, macronutrient calculator, source attribution
│   └── recommendation_service.py          # Preference filtering & multi-factor alternative ranking
└── tests/
    ├── test_discovery_service.py          # Unit tests for visual vector search
    ├── test_ingredient_service.py         # Unit tests for ingredient segmentation & overlay format
    ├── test_nutrition_service.py          # Unit tests for nutrition calculation & edge cases
    └── test_recommendation_service.py     # Unit tests for preference filtering & scoring
```

### 5.2 Modified Backend Files (Minimal Non-Breaking Extensions)

- `backend/main.py`:
  - Mount new additive routers/endpoints:
    - `POST /api/ingredients/analyze`
    - `POST /api/nutrition/estimate`
    - `POST /api/recommendations/alternatives`
    - `GET /api/food/preferences`, `PUT /api/food/preferences`
    - `POST /api/discovery/similar`
  - Re-use existing `validate_and_read_upload` and `inference_semaphore`.
  - Zero modification to existing `/api/predict` endpoint or response structure.
- `backend/schemas.py`:
  - Add additive Pydantic schemas:
    - `IngredientAnalysisResponse`, `DetectedIngredient`, `SegmentationMaskData`
    - `NutritionEstimateRequest`, `NutritionEstimateResponse`, `MacroNutrientBreakdown`
    - `RecommendationRequest`, `RecommendationResponse`, `AlternativeDishItem`
    - `UserPreferencesSchema`, `SimilarDishesResponse`, `SimilarDishItem`
- `backend/config.py`:
  - Add default paths for `data/nutrition_reference.json`, `data/food_alternatives.json`, and ingredient model checkpoints.

### 5.3 New Frontend Files (Modular Components)

```
frontend/src/
├── components/
│   ├── discovery/
│   │   ├── SimilarDishCard.tsx            # Card displaying visually similar dish with thumbnail
│   │   └── VisualFoodDiscovery.tsx        # Carousel/grid container for discovery
│   ├── ingredients/
│   │   ├── IngredientLegend.tsx           # Color-coded ingredient pill legend
│   │   ├── IngredientOverlay.tsx          # Dual-layer interactive image/mask overlay canvas
│   │   └── IngredientSection.tsx          # Container for Ingredient Intelligence
│   ├── nutrition/
│   │   ├── MacroBar.tsx                   # Visual stacked/radial macronutrient proportion bar
│   │   ├── NutritionBreakdown.tsx         # Detailed per-serving vs per-100g table & details
│   │   └── ServingSelector.tsx            # Small/Medium/Large/Custom gram weight selector
│   └── recommendations/
│       ├── AlternativeDishCard.tsx        # Card with comparison badges, reasons, and macros
│       ├── PreferenceModal.tsx            # Modal/drawer for editing dietary & cuisine preferences
│       └── RecommendationsSection.tsx     # Filtered list of personalized alternatives
```

### 5.4 Modified Frontend Files

- `frontend/src/types/index.ts`: Add corresponding TypeScript interfaces for all new responses and state.
- `frontend/src/services/api.ts`: Add typed API client fetchers (`analyzeIngredients`, `estimateNutrition`, `getRecommendations`, `getSimilarDishes`, `getPreferences`, `updatePreferences`).
- `frontend/src/app/analyzer/page.tsx`: Integrate new sections below the primary prediction panel with lazy loading and independent error boundaries.

---

## 6. Dependency, Hardware & Resource Requirements

### 6.1 Hardware Budget & CPU Constraints
- Environment: Windows 11, 8 logical CPU cores, 16 GB RAM, no local CUDA.
- **Constraints:**
  - ConvNeXt-Tiny currently requires ~28M parameters (~112 MB RAM).
  - New ingredient segmenter must be strictly lightweight ($\le 5\text{M}$ parameters, $\le 25\text{MB}$ checkpoint).
  - Segmentation inference must be lazy-loaded on demand (or executed concurrently within the bounded worker pool).
  - Training of the segmentation model should be executed in an external GPU environment (e.g. Google Colab / Kaggle T4 or A100 GPU) with the trained PyTorch state dict exported for CPU inference.

### 6.2 Python Dependencies
- Existing `requirements.txt`:
  - `torch==2.14.1`
  - `torchvision==0.29.1`
  - `pillow==12.3.0`
  - `numpy==2.5.4`
  - `fastapi==0.143.1`
  - `uvicorn==0.54.0`
  - `pydantic==2.14.1`
- **New dependencies required:** None!
  - `torchvision.models.segmentation` or standard PyTorch modules provide MobileNetV3 and DeepLabV3+/LR-ASPP primitives out of the box.
  - JSON data processing uses Python's standard `json` and `pathlib` modules.
  - No database engines, vector DB daemons, or heavy dependencies required.

### 6.3 Frontend Dependencies
- Existing `package.json`:
  - `react@19.2.8`, `next@16.4.2`, `lucide-react@1.58.0`, `tailwindcss@4.3.3`, `clsx`, `tailwind-merge`.
- **New dependencies required:** None. All charts, visual bars, interactive canvas overlays, and modals can be built cleanly using native React, SVG/Canvas, and existing Tailwind classes.

---

## 7. Risks, Invariants & Open Questions

### 7.1 Non-Negotiable Invariants
1. `backend/foodvision_v2.pth` and its SHA-256 hash `d40d5ba...` must NEVER be retrained, modified, or overwritten.
2. The 19-field `/api/predict` response schema must remain bit-for-bit identical.
3. EXIF orientation correction and Pillow image decode validation must be reused uniformly across all new upload endpoints.
4. User photographs must NEVER be persisted to disk. All inference must process in-memory byte buffers.
5. Few-shot matching rules ($\tau=0.75, \delta=0.10$) and calibrated reliability statistics must remain intact.

### 7.2 Key Risks & Mitigations
- **Risk 1: CPU Latency Spike from Running Both Models Concurrently.**
  - *Mitigation:* Decouple endpoints. The user journey begins with the fast ConvNeXt prediction. Ingredient segmentation and Visual Discovery run asynchronously via independent lazy-loading API requests triggered only when the corresponding section is viewed or explicitly requested.
- **Risk 2: Ingredient Hallucination & Public Perception.**
  - *Mitigation:* Explicit disclaimers in UI and API responses: "Visually detected ingredients from surface pixels. Optical recognition cannot detect seasoning, dissolved sugar, oils, or internal fillings."
- **Risk 3: Nutritional Inaccuracy.**
  - *Mitigation:* Clear distinction between calculated estimates and laboratory measurements. Display data source citations (USDA FoodData Central) and serving gram assumptions for all displayed nutrients.
- **Risk 4: Dietary / Allergy Misinterpretation.**
  - *Mitigation:* Prominent warning that optical food recognition is NOT an allergy-safety device.

### 7.3 Open Architectural Questions for User Confirmation
1. **Ingredient Model Training & Baseline Checkpoint:**
   - Should we provide an exportable PyTorch training script for FoodSeg103 designed for Colab/Kaggle GPU training, while providing a verified lightweight pre-trained CPU baseline for local offline verification?
2. **Dashboard Placement on `/analyzer`:**
   - In `/analyzer`, should the new features appear as lazy-loaded progressive disclosure cards stacked below `PredictionPanel` (following the existing pattern established by `PatternExplainer`), or as dedicated sub-tabs? (Recommended: stacked progressive cards with independent loading skeletons).

---

## 8. Proposed Phased Implementation Plan

```mermaid
flowchart TD
    P0["Phase 0: Pre-Implementation Audit & Contracts (CURRENT)"] --> P1["Phase 1: Feature 1 — Ingredient Intelligence"]
    P1 --> P2["Phase 2: Feature 2 — Smart Nutrition Intelligence"]
    P2 --> P3["Phase 3: Feature 3 — Personalized Food Alternatives"]
    P3 --> P4["Phase 4: Feature 4 — Visual Food Discovery"]
    P4 --> P5["Phase 5: Full Integration, Responsive Audit & Final Verification"]
```

- **Phase 0 (Current):** System Audit & Architectural Strategy (`FOODVISION_FEATURE_INTEGRATION_AUDIT.md`).
- **Phase 1:** Feature 1 — Ingredient Intelligence (FoodSeg103 dataset pipeline, MobileNetV3 segmenter, overlay generator, `/api/ingredients/analyze`, tests, and UI).
- **Phase 2:** Feature 2 — Smart Nutrition Intelligence (`nutrition_reference.json`, serving scaling, macronutrients, `/api/nutrition/estimate`, tests, and UI).
- **Phase 3:** Feature 3 — Personalized Food Alternatives (`food_alternatives.json`, hybrid scoring engine, preference persistence, `/api/recommendations/alternatives`, tests, and UI).
- **Phase 4:** Feature 4 — Visual Food Discovery (25,250 embedding vector search, diversity filtering, `/api/discovery/similar`, tests, and UI).
- **Phase 5:** End-to-end integration, performance profiling on CPU, accessibility audit, dual-theme verification across all 8 viewports, and `FOODVISION_FINAL_INTEGRATION_REPORT.md`.

