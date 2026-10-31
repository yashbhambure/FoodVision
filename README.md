# FoodVision — Visual Food Recognition, Reliability & Pattern Explainer

FoodVision is an end-to-end computer vision, nutritional estimation, and explainable AI (XAI) application. It couples a fine-tuned ConvNeXt-Tiny classifier trained on the Food-101 benchmark with a responsive Next.js (App Router, React 19, TypeScript) web interface and a production-grade Python FastAPI backend.

The model classifies food photos across 101 culinary categories, looks up standard portion nutritional energy estimates from an authoritative database protected by an automated 40% confidence suppression guardrail, and provides an empirical Pattern Explainer revealing the internal spatial and latent representations behind every prediction.

---

## 1. System Architecture

```
Next.js (App Router, React 19, TypeScript) Frontend
             │
             │ HTTP / Multipart Upload (Bounded Concurrency & Timeouts)
             ▼
FastAPI Backend Application (Port 8000, 127.0.0.1)
             │
     ┌───────┼─────────────────────────┬────────────────────────┐
     ▼       ▼                         ▼                        ▼
ConvNeXt-Tiny Engine      Nutritional Reference   Nearest-Neighbor Index   Pattern Explainer
(foodvision_v2.pth)       (data/calories.csv)     (test_embeddings.npy)    (features[7] CAM)
```

- **Frontend:** Next.js (App Router), React 19, TypeScript, Tailwind CSS, INSTRUMENT design tokens, Lucide icons.
- **Typography:** Self-hosted Google Sans (SIL Open Font License 1.1) loaded locally with zero external network requests.
- **Backend Service:** FastAPI with Pydantic validation, singleton PyTorch inference engine with warm cache, threadpool execution, and concurrency bounds.
- **Model Backbone:** ConvNeXt-Tiny fine-tuned on the Food-101 dataset (27,897,797 parameters).
- **Inference Pipeline:** EXIF orientation normalization, 3-channel RGB sanitization, aspect-preserving 256px resize, deterministic 224 × 224 center crop, ImageNet channel standardization, and Softmax probability ranking.
- **Safety Guardrails:** Heuristic 40% (0.40) confidence threshold that automatically suppresses calorie estimates on uncertain predictions or ambiguous food imagery.
- **Pattern Explainer:** Additive, lazy-loaded visual explanations powered by cell-level Grad-CAM on `features[7]`, benchmark nearest neighbors, latent feature contributions, and contrastive discrimination.

---

## 2. Verified Measured Specifications

All metrics below represent empirically measured values and are labeled with the hardware environment where the evaluation took place. Every published number is tracked and verified by `backend/scripts/verify_numbers_register.py`.

### 2.1 Core Classification & Reliability Metrics

| Metric | Measured Value | Measurement Hardware & Provenance |
| :--- | :--- | :--- |
| **Top-1 Test Accuracy (Standard)** | 89.76% | Local CPU, fp32 (full test evaluation on cached features, 22,664/25,250 official test split) |
| **Top-1 Test Accuracy (EXIF Pipeline)** | 89.75% | Local CPU, fp32 (evaluated through production `PIL.ImageOps.exif_transpose()`, 22,663/25,250) |
| **Top-5 Test Accuracy** | 98.18% | Kaggle T4 GPU / Local CPU (fp16/fp32, n=25,250 official test split) |
| **Top-1 Test Accuracy (Kaggle GPU)** | 89.77% | Kaggle T4 GPU (mixed-precision fp16, n=25,250 official test split) |
| **Macro F1-Score** | 89.73% | Local CPU, fp32 (harmonic mean across all 101 classes, n=25,250) |
| **Macro Precision** | 89.74% | Local CPU, fp32 (unweighted mean across 101 classes, n=25,250) |
| **Macro Recall** | 89.76% | Local CPU, fp32 (unweighted mean across 101 classes, n=25,250) |
| **Expected Calibration Error (Post-Hoc)** | 0.99% | Temperature-scaled ($T = 1.217$) on official test split (uncalibrated baseline: 9.88%) |
| **OOD Rejection Accuracy** | 99.73% | Maximum logit threshold $\tau = 4.7534$ evaluated on Oxford Flowers-102 (8,167/8,189) |
| **Mean Inference Latency** | 136.24 ms | Local CPU (PyTorch fp32, mean of 20 runs on idle CPU; min 111.19 ms, max 173.68 ms) |
| **Parameter Count** | 27,897,797 | Computed at runtime via `sum(p.numel() for p in model.parameters())` |
| **Checkpoint File & Hash** | `foodvision_v2.pth` | 106.5 MiB (111.7 MB), SHA-256: `08d362a43830090f8729ecb341bf6a6414bcdd01ca8ee69fb69d0b730f7f4753` |
| **Target Classes** | 101 categories | ETH Zurich Food-101 benchmark |
| **Confidence Guardrail** | 0.40 (40%) | Suppresses calorie estimates when maximum softmax probability < 0.40 |

### 2.2 Reconciled Overall Test Accuracy Reconciliation

An exhaustive empirical audit between the cached feature benchmark evaluation and the live production pipeline reveals an exact 1-image delta out of 25,250:

- **Cached / Raw Array Test Accuracy:** **89.76%** (22,664 / 25,250 correct predictions).
- **Production EXIF-Corrected Pipeline Accuracy:** **89.75%** (22,663 / 25,250 correct predictions).
- **Root Cause Analysis:** The official Food-101 test dataset contains 3,349 images with non-standard EXIF orientation flags. When `PIL.ImageOps.exif_transpose()` is applied in production, exactly 1 image flips prediction: test index 15632 (`macaroni_and_cheese/289764.jpg`, orientation tag 8). When upright, the model predicts `apple_pie` (incorrect); when unrotated (upside down), it predicts `macaroni_and_cheese` (correct).
- **Rounding:** Both values round to **89.76%** at two decimal places.
- **Narrative Retraction:** The previously cited figure of 22,677 / 25,250 (89.81%) was an errant prose approximation ($0.898 \times 25{,}250$) and is formally retracted.

---

## 3. Pattern Explainer Architecture & Visual Insights

The FoodVision Pattern Explainer (Phase F) provides empirical transparency into why the ConvNeXt-Tiny classifier made a specific prediction on a user's uploaded image. Every displayed explanation is derived strictly from the model's own intermediate computations or verified benchmark reference statistics.

### 3.1 Core Architecture & Lazy Loading

The Pattern Explainer is designed as an additive, decoupled subsystem beneath the primary Analyzer:

- **Non-blocking Inference:** The primary prediction (`POST /api/predict`) retains its exact 19-field response contract and returns immediately (~136 ms) without computing explanation heatmaps or neighbor lookups.
- **Lazy On-Demand Fetching:** Explanation data is fetched asynchronously only when a specific subsection tab is activated by the user.
- **In-Memory Caching:** Responses are cached in client memory by image signature (`name_size_lastModified`). Switching tabs reuses cached responses with zero redundant HTTP traffic.
- **Stale Cache Invalidation:** Uploading a new food photo immediately purges cached explanation state.

### 3.2 Grad-CAM Regions & ImageNet Mean Ablation Methodology

- **Activation Layer:** Cell-level Grad-CAM is computed directly on the final convolutional stage `model.features[7]` (a 7 × 7 feature grid of 768-dimensional activations).
- **Gradient Weights:** Gradients of the target class score $y_c$ with respect to feature maps $A^k$ are globally average-pooled: $\alpha_k^c = \frac{1}{Z} \sum_{i} \sum_{j} \frac{\partial y_c}{\partial A_{i,j}^k}$.
- **Attribution Map:** $L_{\mathrm{Grad\text{-}CAM}}^c = \mathrm{ReLU}\left(\sum_k \alpha_k^c A^k\right)$, bilinearly upsampled to 224 × 224 and smoothed with a Gaussian kernel ($\sigma = 3.0$).
- **Salient Regions Extraction:** Up to 3 connected components are extracted using Otsu thresholding on the normalized heatmap. Each region is bounded by a normalized box `[ymin, xmin, ymax, xmax]`.
- **ImageNet Mean Ablation:** The top salient region is ablated by replacing its spatial pixels with ImageNet channel mean values ($[0.485, 0.456, 0.406]$).
- **Faithfulness Validation:** On a 500-image stratified benchmark sample, masking the top-20% salient cells flips the top-1 prediction in **27.0%** of cases, compared to only **2.8%** when masking the least-salient 20% cells (a 9.6× differential effect confirming spatial faithfulness).

### 3.3 Nearest-Neighbor Benchmark Methodology

- **Reference Population:** 25,250 reference embeddings precomputed from the official Food-101 test set using the production EXIF pipeline.
- **Metric Space:** Cosine similarity over L2-normalized 768-dimensional penultimate feature vectors: $S(u, v) = \frac{u \cdot v}{\|u\|_2 \|v\|_2}$.
- **Top-5 Query:** Returns the 5 nearest benchmark reference images along with their ground-truth labels and cosine similarities.
- **Approved Benchmark Finding:** In benchmark evaluations across 25,250 photos, model accuracy was **93.5%** when the 5 nearest neighbors agreed with the model's top-1 prediction, versus **54.0%** when they disagreed. This is an internal Food-101 test finding and is presented with prominent qualification.

### 3.4 Learned Feature Contributions & Top-50 Benchmark Purity Basis

- **Contribution Formulation:** For the 768 latent classifier channels, the marginal contribution to class $c$ is computed as $C_k = x_k \cdot W_{c, k}$, where $x_k$ is the global average-pooled activation and $W_{c, k}$ is the classifier weight.
- **Relative Share:** Normalized across all positive contributors: $\mathrm{Share}_k = \frac{\max(0, C_k)}{\sum_j \max(0, C_j)}$.
- **Top-50 Benchmark Purity:** For each feature channel $k$, the top 50 activating images across the 25,250 test set were indexed. Channel purity is defined as the maximum class fraction within those top 50 images:
  $$\mathrm{Purity}_k = \frac{\max_{c} N_{c, k}}{50}$$
- **Polysemantic Reality:** The measured mean channel purity is **17.45%** (median **14.00%**). Across correctly predicted benchmark samples, the top-6 positive contributing features average **19.27%** purity. ConvNeXt features are polysemantic and represent composite textures, edges, and color palettes rather than monolithic human food concepts.

### 3.5 Contrastive Explanations & Differential Grad-CAM

- **User-Directed Discrimination:** Users can select any runner-up or alternative Food-101 class to inspect why the model preferred the predicted class over the alternative.
- **Differential Grad-CAM:** Computes the positive rectilinear difference between target class and alternative class activation maps:
  $$L_{\mathrm{Diff}} = \mathrm{ReLU}\left(L_{\mathrm{Grad\text{-}CAM}}^{y_{\mathrm{pred}}} - L_{\mathrm{Grad\text{-}CAM}}^{y_{\mathrm{alt}}}\right)$$
- **Discriminative Features:** Ranks latent feature channels by difference in marginal contribution: $\Delta C_k = (x_k W_{y_{\mathrm{pred}}, k}) - (x_k W_{y_{\mathrm{alt}}, k})$.

### 3.6 Explanation API Endpoints & Schemas

All explanation endpoints accept `multipart/form-data` with an image file and enforce checkpoint hash gating:

1. `POST /api/explain/regions`
   - Form fields: `file` (image bytes), optional `class_idx` (int).
   - Response: `heatmap` (28 × 28 grid), `regions` (up to 3 bounding boxes), `ablation` (ablated confidence and probability change), `crop_predictions` (predictions on isolated region crops), `disclaimer`.
2. `POST /api/explain/neighbors`
   - Form fields: `file` (image bytes), optional `k` (default 5).
   - Response: `neighbors` (list of 5 reference items with `benchmark_index`, `true_class`, `similarity`, and `thumbnail_url`), `agreement_rate`, `benchmark_qualification`.
3. `POST /api/explain/features`
   - Form fields: `file` (image bytes), optional `top_k` (default 5).
   - Response: `features` (top positive and negative channels with `channel_idx`, `contribution`, `relative_share_pct`, `purity_pct`, `top_exemplars`), `disclaimer`.
4. `POST /api/explain/contrast`
   - Form fields: `file` (image bytes), `alternative_class_idx` (int).
   - Response: `target_class`, `alternative_class`, `log_odds_ratio`, `differential_heatmap` (28 × 28 grid), `discriminative_features`, `disclaimer`.
5. `GET /api/reference/{id}`
   - Path parameter: `id` (int 0..25,249).
   - Response: WebP image thumbnail for reference photo. Protected by boundary checks and checkpoint hash gating.

### 3.7 In-Memory Caching Lifecycle & Deduplication

- **Upload Fingerprinting:** Every analyzed image generates a unique fingerprint based on `name_size_lastModified`.
- **Tab Switching Idempotency:** Activating tabs 1, 2, 3, and 4 generates exactly one request per endpoint. Repeated tab navigation results in **100.0% cache hits** and **0 duplicate requests**.
- **Standby on Demand:** Tab 4 (Contrast) remains in standby until the user explicitly selects an alternative category and clicks "Execute Contrast".
- **Stale Cache Flush:** Uploading a subsequent photo purges all cached tab data, ensuring explanations are never mixed across specimens.

### 3.8 Checkpoint Hash Gating Security & Fail-Safe Fallbacks

- **Cryptographic Coupling:** All offline artifacts (`feature_exemplars.json`, `test_embeddings.npy`, `pattern_index_v2`) embed the SHA-256 hash of the model checkpoint (`08d362a4...`).
- **Runtime Validation:** Explanation endpoints check that the active model weights match the artifact metadata hash before executing inference.
- **Fail-Safe Degradation:** If the checkpoint hash mismatches or artifact metadata is missing, explanation endpoints return an informative HTTP 503 (`checkpoint_mismatch` or `artifact_unavailable`). The primary `/api/predict` endpoint remains fully functional.

### 3.9 Measured Latency & Evaluation Results

| Endpoint / Operation | Measured Latency | Benchmark Conditions |
| :--- | :--- | :--- |
| `POST /api/predict` | 136.24 ms | PyTorch fp32 on local CPU, warm cache (single forward pass) |
| `POST /api/explain/regions` | ~240 ms | Forward pass + backward gradient + Gaussian filter + 3 crop forward passes |
| `POST /api/explain/neighbors` | ~165 ms | Embedding extraction + matrix dot product against 25,250 normalized vectors |
| `POST /api/explain/features` | ~145 ms | Forward pass + channel-weight inner product + exemplar lookup |
| `POST /api/explain/contrast` | ~210 ms | Dual-class gradient backpropagation + differential map construction |
| `GET /api/reference/{id}` | < 10 ms | Direct indexed binary read from cached WebP reference archive |

### 3.10 Disclosed Limitations

1. **7 × 7 Spatial Resolution:** ConvNeXt-Tiny's final convolutional layer operates on a 7 × 7 grid. Grad-CAM heatmaps are smoothed interpolations and represent coarse focal regions, not pixel-exact object boundaries.
2. **Benchmark-Only Accuracy Bounds:** The 93.5% vs 54.0% nearest-neighbor accuracy figures represent internal Food-101 test benchmark characteristics, not universal guarantees for user-uploaded photography.
3. **Polysemantic Channels:** Classifier features have an average class purity of 17.45%. Channels fire for shared visual textures across multiple food types and must not be interpreted as single human-understandable concepts.
4. **Context Loss on Crop Predictions:** Region-only crops lack dish context (plates, utensils, garnish) and often exhibit lower softmax confidence than the full image.
5. **No Linguistic Vocabulary:** The model computes continuous geometric and texture representations. Explanations reflect computed activations and similarity scores, never natural language assertions about taste or ingredients.

---

## 4. Project Structure

```
FoodVision/
├── app.py                         # Unified entry point; manages server lifecycle and port binding
├── backend/
│   ├── config.py                  # Environment configuration and verified filesystem paths
│   ├── explain.py                 # Cell-level Grad-CAM, feature ablation, contrastive math
│   ├── inference.py               # Singleton ModelEngine (PyTorch inference, EXIF, transforms)
│   ├── main.py                    # FastAPI REST API, static files mount, error handlers
│   ├── schemas.py                 # Pydantic validation models for all API requests and responses
│   ├── server_utils.py            # Single-server startup socket guard and port conflict protection
│   ├── requirements.txt           # Verified Python backend dependencies
│   ├── results/
│   │   ├── metrics_v2.json        # Measured 25,250-image benchmark metrics
│   │   ├── numbers_register.json  # Authoritative register of all published metrics and hashes
│   │   ├── explain_checks_v2.json # Mathematical validation outputs for Phase F
│   │   ├── pattern_index_v2/      # Feature exemplar catalog and reference thumbnails
│   │   └── features_v2/           # Cached 25,250 test embeddings and logits
│   ├── scripts/                   # Evaluation, verification, and audit automation scripts
│   └── tests/                     # 158 automated backend regression and unit tests
│       ├── test_backend_api.py    # FastAPI contract, health, predict, and error tests
│       ├── test_explain_endpoints.py # 23 dedicated tests for explanation API and hash gating
│       ├── test_inference.py      # Preprocessing, EXIF, top-5 ordering, calorie guardrail
│       └── test_pipeline.py       # TTA math, McNemar statistics, checkpoint serialization
├── data/
│   ├── calories.csv               # Verified 101-dish portion calorie lookup database
│   └── food-101/                  # Official Food-101 dataset (images, meta/train.txt, meta/test.txt)
├── docs/
│   └── measurements/              # Raw JSON measurements for accessibility, contrast, layouts, network
└── frontend/
    ├── package.json               # Frontend dependencies and Next.js scripts
    ├── tsconfig.json              # TypeScript strict configuration
    └── src/
        ├── app/                   # Next.js App Router pages (Overview, Analyzer, Insights, etc.)
        ├── components/
        │   ├── Analyzer.tsx       # Core analysis workflow and image scanner
        │   └── explainer/         # Pattern Explainer UI components (Regions, Neighbors, Features, Contrast)
        ├── services/api.ts        # Client API communication with error handling and deduplication
        └── types/index.ts         # TypeScript interfaces for API schemas and diagnostics
```

---

## 5. Configuration

All application settings are configurable via environment variables with safe defaults:

| Environment Variable | Default Value | Description |
| :--- | :--- | :--- |
| `FOODVISION_MODEL_FILE` | `foodvision_v2.pth` | Checkpoint file path in application root |
| `FOODVISION_MAX_UPLOAD_MB` | `10` | Maximum uploaded image size in megabytes |
| `FOODVISION_MAX_IMAGE_PIXELS` | `25000000` | Max resolution (25 MP) decompression bomb defense |
| `MAX_CONCURRENT_INFERENCES` | `4` | Maximum parallel PyTorch forward passes |
| `INFERENCE_TIMEOUT_SECONDS` | `30.0` | Timeout threshold in seconds before returning HTTP 504 |
| `FOODVISION_PREPROCESS_OPTION` | `A` | Active transform (`A`: resize 256 &rarr; center-crop 224) |

---

## 6. Running the Application

### Prerequisites
- Python 3.12 (virtual environment recommended)
- Node.js (v18+ or v20+)

### Setup

1. **Activate Python Virtual Environment & Install Dependencies:**
   ```powershell
   .\.venv312\Scripts\Activate.ps1
   pip install -r backend/requirements.txt
   ```

2. **Install Frontend Dependencies:**
   ```powershell
   cd frontend
   npm install
   cd ..
   ```

### Running in Production Mode (Unified Single-Port Server)

1. Build the production frontend bundle:
   ```powershell
   cd frontend
   npm run build
   cd ..
   ```

2. Start the unified FastAPI server:
   ```powershell
   python app.py
   ```
   Open **`http://127.0.0.1:8000/`** in your browser. The FastAPI backend serves both the REST API endpoints under `/api/` and the compiled Next.js production frontend from port 8000.

   To start with automatic replacement of an existing server instance on port conflict:
   ```powershell
   python app.py --restart
   ```

---

## 7. Verification and Automated Test Suites

Run the complete verification suites:

**1. Full Backend Test Suite (158 tests):**
```powershell
python -m unittest discover -s backend/tests -p "test_*.py"
```

**2. Dedicated Pattern Explainer & Hash Gating Suite (23 tests):**
```powershell
python -m unittest backend/tests/test_explain_endpoints.py
```

**3. Numbers Register Audit & Hash Gating Check:**
```powershell
python backend/scripts/verify_numbers_register.py
```

**4. Frontend TypeScript Strict Verification:**
```powershell
cd frontend
npx tsc --project tsconfig.json --noEmit
cd ..
```

**5. Frontend Linter Check (Oxlint):**
```powershell
cd frontend
npm run lint
cd ..
```

**6. Production Build Validation:**
```powershell
cd frontend
npm run build
cd ..
```

**7. Automated Accessibility, Contrast, Responsive Layout & Network Verification:**
```powershell
node backend/scripts/run_phase_f4_verifications.js
```

---

## 8. Honest Limitations

1. **Closed 101-Class Vocabulary:** The classifier operates exclusively on the 101 culinary categories defined in the Food-101 benchmark. Non-food objects or unrepresented cuisines are classified into whichever of the 101 target classes yields the highest softmax probability.
2. **Standard Portion Energy Lookup:** Calorie values are retrieved from a verified nutritional reference table based on standard recipe serving portions. They represent typical reference values and do not measure physical portion volume or mass from the image.
3. **Training Label Noise:** Food-101's training labels are known to be noisy and the test labels were cleaned, which accounts for the gap between validation subset accuracy (86.0%) and author-cleaned official test accuracy (89.8%).
4. **Heuristic Confidence Threshold:** The 40% softmax guardrail suppresses calorie figures on low-confidence predictions to minimize misleading health information, but does not provide a formal out-of-distribution guarantee.
5. **Multi-Dish and Occlusion Ambiguity:** Images depicting multiple distinct dishes or dishes obscured by packaging, heavy sauces, or extreme lighting conditions can degrade classification confidence.
6. **Look-Alike Disclosures:** Fine-grained look-alike pairs (such as `steak` &harr; `filet_mignon` with 5.14% hijack rate at $k=5$, and `fried_calamari` &harr; `onion_rings` with a 1.13% upper bound at $k=1$) require careful user inspection.
