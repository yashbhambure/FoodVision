# FOODVISION AI — FINAL TECHNICAL DOCUMENTATION
## System Architecture, Subsystems, and Engineering Specifications

**Project:** FoodVision AI  
**Release:** Version 2.0 (Phase 5F Final Release)  
**Document Classification:** Final Technical Reference  
**Date:** November 7, 2026  
**Status:** PRODUCTION-READY (Local Single-User Architecture)  

---

## 1. SYSTEM OVERVIEW & ARCHITECTURAL INVARIANTS

FoodVision AI is an edge-first, privacy-preserving intelligent nutrition and food recognition platform. The system operates entirely within a local computing environment, performing real-time deep learning inference, semantic segmentation, vector similarity search, personalized meal planning, and relational progress tracking on native hardware without external cloud dependencies.

### Core Architectural Invariants:
1. **Local-First Boundary:** All image analysis, machine learning inference, database operations, and user records reside exclusively on the user's host machine. No food imagery, nutrition profiles, or consumption logs are transmitted to third-party cloud services.
2. **Single-User Data Ownership:** The system enforces a server-managed `default_user` profile boundary (`profile_id = 'default_user'`). Multi-tenant infrastructure, remote authentication tokens, and arbitrary caller-supplied user IDs are strictly excluded.
3. **Deterministic Nutrition Scaling:** Nutritional calculations derive from verified catalog reference weights and linear scaling rules:
   $$N_{\text{consumed}} = N_{\text{reference}} \times \left(\frac{W_{\text{consumed}}}{W_{\text{reference}}}\right)$$
4. **Hardware-Native Execution:** Deep learning models execute natively on standard consumer x86_64 CPUs (AMD Ryzen / Intel Core) using PyTorch CPU kernels without requiring dedicated GPU accelerators.
5. **Relational Data Integrity:** Persistent user data is managed by an embedded SQLite engine operating with Write-Ahead Logging (`WAL`), foreign-key constraints enabled, and strict transaction rollback.

---

## 2. END-TO-END SYSTEM ARCHITECTURE

FoodVision AI couples a Next.js App Router static frontend with a high-performance FastAPI asynchronous backend through a unified single-port architecture:

```mermaid
graph TD
    subgraph Frontend ["Frontend (Next.js 16 / React 19 / TypeScript)"]
        UI["14 Static App Routes (/analyzer, /discovery, /nutrition, etc.)"]
        API_Client["Modular API Services (api.ts, discoveryApi.ts, nutritionApi.ts)"]
        LocalStorage["Browser LocalStorage (Theme, Filter UI State)"]
        UI --> API_Client
        UI --> LocalStorage
    end

    subgraph Backend ["Backend Server (FastAPI / Starlette / ASGI)"]
        AppLauncher["Unified Single-Port Launcher (app.py :8000)"]
        StaticMount["Static Asset Mount (frontend/dist)"]
        APIRouter["API Router Layer (/api/*)"]
        AppLauncher --> StaticMount
        AppLauncher --> APIRouter
    end

    subgraph ServiceLayer ["Service & Intelligence Layer"]
        InferenceEngine["FoodVisionEngine (ConvNeXt-Tiny)"]
        FewShotStore["DishStore (Cosine Matching)"]
        Segmenter["IngredientService (MobileNetV3 + LR-ASPP)"]
        DiscoverySvc["DiscoveryCatalogService & VisualSimilarityService"]
        NutritionSvc["UserNutritionService & NutritionCalculatorService"]
        PlannerSvc["MealPlannerService (Heuristic Constraint Engine)"]
        APIRouter --> InferenceEngine
        APIRouter --> FewShotStore
        APIRouter --> Segmenter
        APIRouter --> DiscoverySvc
        APIRouter --> NutritionSvc
        APIRouter --> PlannerSvc
    end

    subgraph Persistence ["Persistence & File Storage"]
        SQLiteDB[("SQLite Database (foodvision_user.db)<br/>WAL Mode, Foreign Keys")]
        ModelWeights[("PyTorch Checkpoints<br/>foodvision_v2.pth (106.5 MB)<br/>ingredient_segmenter_v1.pth")]
        CatalogData[("Discovery Reference Catalog<br/>160 Curated Dishes & WebP Assets")]
        InferenceEngine --> ModelWeights
        Segmenter --> ModelWeights
        DiscoverySvc --> CatalogData
        NutritionSvc --> SQLiteDB
        PlannerSvc --> SQLiteDB
    end

    API_Client -->|HTTP / JSON / Multipart| APIRouter
```

---

## 3. FRONTEND ARCHITECTURE

The frontend is architected as a modern, responsive Single Page Application (SPA) built with React 19 and Next.js 16 App Router, statically compiled and exported to pure static assets (`frontend/dist/`).

### 3.1 Technology Stack
- **Framework:** Next.js 16.4.2 (App Router, Static Export mode: `output: 'export'`)
- **UI Library:** React 19.2.8
- **Language:** TypeScript 6.0.2 with strict type-checking enabled
- **Styling:** Tailwind CSS 4.3.3 utility classes with dark/light theme support
- **State Management:** React hooks (`useState`, `useEffect`, `useCallback`, `useMemo`) combined with local component state.
- **Client Storage:** Browser `localStorage` strictly scoped to non-sensitive UI preferences (theme toggles, search filter histories).

### 3.2 Implemented Application Routes (14 Core Routes)
All 14 application routes are pre-rendered into static HTML/CSS/JS bundles:

| Route Path | Feature Landmark / Title | Purpose & User Journey |
| :--- | :--- | :--- |
| `/` | FoodVision Overview | Product landing, high-level capability overview, quick-start navigation. |
| `/analyzer` | Food Analyzer & Scanner | Drag-and-drop food image classification, confidence gauges, explainability overlays, and ingredient detection. |
| `/discovery` | Visual Food Discovery | 160-dish searchable culinary catalog, visual similarity upload search, dietary filtering, and dish detail drawer. |
| `/dishes` | Few-Shot Dish Teaching | Enrolling custom dishes with 1–5 reference images; managing custom prototypes. |
| `/history` | Prediction History | Local session history of classified food images and inference outcomes. |
| `/insights` | Model Insights & Analytics | Model confusion matrix visualization, top-1/top-5 accuracy breakdowns. |
| `/substitutions` | Smart Food Substitutions | Nutrient-guided dish substitutions with macro comparison tables. |
| `/nutrition` | Nutrition Dashboard | Daily caloric/macro progress rings, daily logged meal list, meal logging modal, and quick stats. |
| `/meal-history` | Paginated Meal History | Infinite/paginated consumption history, date interval filtering, and single-meal deletion. |
| `/meal-planner` | Smart Meal Planning Engine | Automated 1-day, 3-day, and 7-day meal plan generation matching user macro targets. |
| `/meal-plans` | Saved Meal Plans | Reviewing, activating, and deleting saved nutritional meal plans. |
| `/nutrition/insights`| Macro Trends & Analytics | Weekly adherence charts, calorie distribution, frequent foods, and cuisine preferences. |
| `/settings` | System Settings | Diagnostic controls, model metadata inspection, database connection status. |
| `/settings/privacy` | Privacy & Data Management | Storage inventory review, full JSON/CSV data export, profile reset, and atomic data erasure. |

### 3.3 Modular API Service Clients
Network communication is isolated into three typed client modules in `frontend/src/services/`:
1. `api.ts`: Manages classification (`POST /api/predict`), explainability (`POST /api/explain`), few-shot dish management (`/api/dishes`), and legacy serving calculations.
2. `discoveryApi.ts`: Manages 160-dish catalog queries, auto-suggestions, category filtering, and visual similarity matches with strict runtime type guards (`isDiscoveryCatalogResponse`, `isVisualSimilarityResponse`).
3. `nutritionApi.ts`: Encompasses nutrition profile CRUD, meal logging, paginated history, daily/weekly analytics, meal plan generation, and privacy export/deletion contracts.

---

## 4. BACKEND ARCHITECTURE

The backend is built using FastAPI (0.115.0) and Starlette (0.38.6), structuring business logic into discrete routers, services, and repository layers.

### 4.1 Layered Design Pattern
```
FastAPI Router Layer (backend/routers/)
       │
       ▼
Service Layer (backend/services/)
       │
       ▼
Repository & Engine Layer (backend/database/ & backend/inference.py)
       │
       ▼
Storage Layer (SQLite & Checkpoint Files)
```

### 4.2 Router Architecture
- `backend/routers/discovery.py`: Catalog pagination, keyword search, dish metadata, asset streaming, and visual similarity image matching.
- `backend/routers/nutrition.py`: Complete nutrition intelligence API encompassing profile lifecycle, meal logs, daily/weekly aggregations, smart meal plan generation, and privacy data portability.
- `backend/main.py`: Core application factory, CORS middleware configuration (`GET`, `POST`, `PUT`, `PATCH`, `DELETE`, `OPTIONS`), static file mounting, model lifecycle hooks, and root diagnostic endpoints (`/api/health`, `/api/model-info`, `/api/metrics`).

### 4.3 Unified Single-Port Launcher (`app.py`)
In production deployment, `app.py` serves as the authoritative single-port entry point (default port: `8000`). It initializes FastAPI, mounts the compiled static frontend from `frontend/dist` at the web root (`/`), and maps all REST API endpoints under `/api/*`. This eliminates cross-origin browser issues and enables single-command local execution.

---

## 5. MACHINE LEARNING SUBSYSTEMS

FoodVision AI integrates two distinct PyTorch deep learning models alongside a BLAS-accelerated vector search engine:

### 5.1 Production Food Classifier (ConvNeXt-Tiny)
- **Architecture:** ConvNeXt-Tiny convolutional network with LayerNorm and $7\times 7$ depthwise convolutions.
- **Checkpoint Location:** `backend/foodvision_v2.pth` (111,664,577 bytes, 106.49 MB)
- **Authoritative SHA-256 Checksum:** `08D362A43830090F8729ECB341BF6A6414BCDD01CA8EE69FB69D0B730F7F4753`
- **Classes:** 101 discrete food categories derived from the Food-101 benchmark.
- **Preprocessing Pipeline:**
  1. EXIF orientation transposition via `PIL.ImageOps.exif_transpose`.
  2. RGB conversion.
  3. Bilinear Resize to $256 \times 256$ pixels.
  4. Center Crop to $224 \times 224$ pixels.
  5. Tensor conversion and ImageNet normalization: $\mu = [0.485, 0.456, 0.406]$, $\sigma = [0.229, 0.224, 0.225]$.
- **Inference Latency:** **120.02 ms** median on native CPU (AMD Ryzen 3 5300U), delivering 8.33 images/second.

### 5.2 Feature Extraction & Embedding Generation
- **Embedding Tap:** Feature vector extracted from `model.classifier[1]` (pre-logits 768-dimensional dense representation).
- **Normalization:** L2 Euclidean normalization:
  $$\mathbf{e} = \frac{\mathbf{v}}{\max(\|\mathbf{v}\|_2, 10^{-12})}$$
- **Latency:** **123.78 ms** median per image tensor.

### 5.3 Few-Shot Dish Teaching Engine (`DishStore`)
- **Objective:** Allows users to teach new custom dishes with 1–5 reference images without retraining the neural network.
- **Prototype Computation:** Class prototype $\mathbf{p}_c$ is the normalized mean vector of enrolled sample embeddings:
  $$\mathbf{p}_c = \frac{\sum_{i=1}^k \mathbf{e}_i}{\|\sum_{i=1}^k \mathbf{e}_i\|_2}$$
- **Matching Rule:** Matches input query $\mathbf{q}$ to custom class $c$ if and only if:
  $$\cos(\mathbf{q}, \mathbf{p}_c) \ge \tau(k) \quad \text{AND} \quad \cos(\mathbf{q}, \mathbf{p}_c) - \cos(\mathbf{q}, \mathbf{p}_{\text{second}}) > \delta$$
  where adaptive threshold $\tau = 0.75$, safety margin $\delta = 0.10$, and baseline Top-1 probability gating is enforced.
- **Latency:** `< 0.001 ms` for prototype cache lookup and gating.

### 5.4 Semantic Ingredient Segmenter (MobileNetV3-Large + LR-ASPP)
- **Architecture:** Lightweight MobileNetV3-Large backbone with Lite Reduced Atrous Spatial Pyramid Pooling (LR-ASPP) segmentation head.
- **Checkpoint Location:** `backend/checkpoints/ingredient_segmenter_v1.pth` (13,161,503 bytes, 12.55 MB)
- **Status:** Initialized baseline segmenter (disclosed baseline-only).
- **Latency:** **189.73 ms** median on native CPU.

### 5.5 Visual Similarity & Discovery Engine
- **Catalog Scope:** 160 curated Indian and international dishes with pre-computed 768-dimensional reference embeddings.
- **Algorithm:** Vectorized NumPy dot product $\mathbf{S} = \mathbf{G} \cdot \mathbf{q}$ where $\mathbf{G} \in \mathbb{R}^{160 \times 768}$ is the pre-normalized gallery matrix.
- **Gallery Search Latency:** **1.71 ms** median across 160 dishes; **119.78 ms** end-to-end via API including upload, decoding, and embedding extraction.

---

## 6. NUTRITION INTELLIGENCE ENGINE

The nutrition subsystem manages personalized dietary targets, portion-scaled calculations, smart meal planning, and historical analytics.

### 6.1 Nutrition Profile Architecture
- **Canonical Default Profile:** `default_user`
- **Default Targets:**
  - Energy: 2,000.0 kcal (range: 500–5,000 kcal)
  - Protein: 100.0 g (range: 10–400 g)
  - Carbohydrates: 250.0 g (range: 10–600 g)
  - Total Fat: 65.0 g (range: 10–300 g)
  - Dietary Fiber: 28.0 g (range: 0–100 g)
  - Sodium: 2,300.0 mg (range: 0–5,000 mg)
- **Dietary Flags:** Five binary boolean preferences (`is_vegetarian`, `is_vegan`, `is_gluten_free`, `is_dairy_free`, `is_nut_free`).
- **Disclaimer Acknowledgment:** Explicit boolean flag reset to `false` upon any profile reset or full data purge.

### 6.2 Deterministic Portion Scaling
All nutritional calculations for consumed catalog foods use linear portion scaling against authoritative 100g or standard portion catalog definitions:
$$\text{Nutrient}_{\text{consumed}} = \text{Nutrient}_{\text{reference}} \times \left(\frac{\text{Weight}_{\text{consumed (g)}}}{\text{Weight}_{\text{reference (g)}}}\right)$$

### 6.3 Smart Meal Planning Engine
- **Supported Periods:** `single_meal`, `1_day`, `3_day`, `7_day`.
- **Optimization Strategy:** Multi-slot greedy constraint solver matching daily target calories ($\pm 10\%$) and macronutrient ratios while honoring active dietary flags (e.g. vegetarian, gluten-free) and user-excluded ingredients.
- **Latency:** **9.87 ms** median generation time for a complete multi-day plan.

### 6.4 Progress Analytics & Adherence Calculations
- **Daily Analytics:** Aggregates consumed meals for a target date, calculating total calories, macros, target deltas, and macro distribution percentages.
- **Weekly Analytics:** Slices 7 daily windows across a target date, computing daily averages, adherence rates, and trend direction. Days with zero logged meals are excluded from averages rather than treated as zero intake.
- **Timezone Awareness:** Uses IANA timezone identifiers (default: `Asia/Kolkata`) to construct accurate local midnight-to-midnight query windows.

---

## 7. DATA PERSISTENCE & PRIVACY SUBSYSTEM

### 7.1 SQLite Storage Specifications
- **Database File:** `backend/data/foodvision_user.db`
- **Engine Version:** SQLite 3.50.4
- **Runtime Pragmas:**
  ```sql
  PRAGMA foreign_keys = ON;
  PRAGMA journal_mode = WAL;
  PRAGMA synchronous = NORMAL;
  ```
- **Tables:**
  - `user_nutrition_profile`: Stores caloric/macro targets, dietary preferences, excluded ingredients, and disclaimer status.
  - `meal_logs`: Stores logged meals with portion weight, calculated nutrients, timestamps, and optional meal plan linkage.
  - `saved_meal_plans`: Stores generated multi-day meal plans serialized as structured JSON.
- **Decoupling Semantic:** Deleting a saved meal plan cascades `ON DELETE SET NULL` on `meal_logs.plan_id` and `slot_id`, preserving consumed meal history intact.

### 7.2 Data Portability & Export
- **JSON Export (`/api/nutrition/privacy/export?format=json`):** Full structured export containing profile, target preferences, consumed meal logs, and saved meal plans with schema version metadata.
- **CSV Export (`/api/nutrition/privacy/export?format=csv`):** Tabular export of meal logs with individual macro columns and ISO-8601 timestamps.

### 7.3 Data Deletion & Privacy Management
- **Selective Deletion:** Single meal log deletion via `DELETE /api/nutrition/logs/{id}` and plan deletion via `DELETE /api/nutrition/plans/{id}`.
- **Profile Reset:** Resets targets and preferences to baseline while retaining meal logs (`POST /api/nutrition/privacy/profile-reset`).
- **Atomic Full Erasure:** Purges all meal logs, clears saved meal plans, resets profile targets to baseline, and resets disclaimer acknowledgment to `false` inside a single atomic SQLite transaction (`DELETE /api/nutrition/privacy/user-data`). Requires exact confirmation phrase: `'DELETE MY FOODVISION DATA'`.

---

## 8. TECHNICAL SPECIFICATIONS & OPERATIONAL BASELINE

| Characteristic | Specification / Verified Value |
| :--- | :--- |
| **Target OS** | Microsoft Windows 11 / Windows 10 (64-bit AMD64) |
| **Reference CPU** | AMD Ryzen 3 5300U with Radeon Graphics (4 physical cores, 8 logical threads) |
| **Reference RAM** | 15.35 GB DDR4 (~5.5 GB available working baseline) |
| **Storage Architecture** | Local NVMe SSD (Local NTFS filesystem) |
| **Process Baseline Memory** | ~331 MB (Python + PyTorch runtime init) |
| **Post-Model Init Memory** | ~545 MB (ConvNeXt-Tiny weights + computational graph) |
| **Inference Latency** | 120.02 ms median (ConvNeXt-Tiny warm CPU) |
| **Throughput** | 8.33 classifications / second |
| **SQLite Scalability** | < 15 ms P95 read/aggregate latency at 10,000 meal logs |
| **Static Frontend Size** | 2.00 MB total asset bundle |
| **Single-Port Production Port**| Port 8000 (`http://localhost:8000`) |

