# FoodVision — Visual Food Recognition & Reliability

FoodVision is an end-to-end computer vision and nutritional estimation intelligence application. It couples a fine-tuned ConvNeXt-Tiny classifier trained on the Food-101 benchmark with a responsive Next.js (App Router, React 19, TypeScript) web interface and a production-grade Python FastAPI backend.

The model classifies food photos across 101 culinary categories and looks up standard portion nutritional energy estimates from an authoritative database, protected by an automated 40% confidence suppression guardrail.

---

## 1. System Architecture

```
Next.js (App Router, React 19, TypeScript) Frontend
             │
             │ HTTP / Multipart Upload (Bounded Concurrency & Timeouts)
             ▼
FastAPI Backend Application (Port 8000, 127.0.0.1)
             │
      ┌──────┴─────────────────────────┐
      ▼                                ▼
ConvNeXt-Tiny PyTorch Engine     Nutritional Reference Database
(foodvision_v2.pth, 101 classes)  (data/calories.csv, 101 dishes)
```

- **Frontend:** Next.js (App Router), React 19, TypeScript, Vanilla CSS design tokens (INSTRUMENT design system), Lucide icons.
- **Typography:** Self-hosted Google Sans (SIL Open Font License 1.1) loaded locally with zero external network requests.
- **Backend Service:** FastAPI with Pydantic validation, singleton PyTorch inference engine with warm cache, threadpool execution, and concurrency bounds.
- **Model Backbone:** ConvNeXt-Tiny fine-tuned on the Food-101 dataset (27,897,797 parameters).
- **Inference Pipeline:** EXIF orientation normalization, 3-channel RGB sanitization, aspect-preserving 256px resize, deterministic 224 × 224 center crop, ImageNet channel standardization, and Softmax probability ranking.
- **Safety Guardrail:** Heuristic 40% (0.40) confidence threshold that automatically suppresses calorie estimates on uncertain predictions or ambiguous food imagery.

---

## 2. Verified Measured Specifications

All metrics below represent empirically measured values and are labeled with the hardware environment where the evaluation took place. No unmeasured claims are made.

| Metric | Measured Value | Measurement Hardware & Provenance |
| :--- | :--- | :--- |
| **Top-1 Test Accuracy** | 89.77% | Kaggle T4 GPU (mixed-precision fp16, n=25,250 official test split) |
| **Top-5 Test Accuracy** | 98.18% | Kaggle T4 GPU (mixed-precision fp16, n=25,250 official test split) |
| **Top-1 Test Accuracy** | 89.76% | Local CPU, fp32 (full test evaluation, n=25,250 official test split) |
| **Top-5 Test Accuracy** | 98.18% | Local CPU, fp32 (full test evaluation, n=25,250 official test split) |
| **Macro F1-Score** | 89.73% | Local CPU, fp32 (harmonic mean across all 101 classes, n=25,250) |
| **Macro Precision** | 89.74% | Local CPU, fp32 (unweighted mean across 101 classes, n=25,250) |
| **Macro Recall** | 89.76% | Local CPU, fp32 (unweighted mean across 101 classes, n=25,250) |
| **Inference Latency** | 134.0 ms | Local CPU (PyTorch fp32, mean of 20 predictions on idle CPU) |
| **Parameter Count** | 27,897,797 | Computed at runtime via `sum(p.numel() for p in model.parameters())` |
| **Checkpoint File** | `foodvision_v2.pth` | 106.6 MB (111,768,545 bytes on disk) |
| **Input Resolution** | 224 × 224 × 3 RGB | ImageNet standardization: mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225] |
| **Target Classes** | 101 categories | ETH Zurich Food-101 benchmark |
| **Confidence Guardrail** | 0.40 (40%) | Suppresses calorie estimates when maximum softmax probability < 0.40 |

---

## 3. Project Structure

```
FoodVision/
├── app.py                     # Unified entry point; manages server lifecycle and single port binding
├── backend/
│   ├── config.py              # Environment configuration and verified filesystem paths
│   ├── inference.py           # Singleton ModelEngine (PyTorch inference, EXIF, transforms, TTA)
│   ├── main.py                # FastAPI REST API, static files mount, error handlers
│   ├── schemas.py             # Pydantic validation models for all API requests and responses
│   ├── server_utils.py        # Single-server startup socket guard and port conflict protection
│   ├── requirements.txt       # Verified Python backend dependencies
│   ├── results/
│   │   └── metrics_v2.json    # Measured 25,250-image benchmark metrics and confusion data
│   ├── scripts/               # Training, evaluation, and preprocessing benchmark utilities
│   └── tests/                 # Automated unit and API test suites (65 tests)
│       ├── test_backend_api.py    # FastAPI contract, health, predict, and error tests
│       ├── test_dataset.py        # Food-101 dataset directory and split verification
│       ├── test_design_tokens.py  # Design token contrast (WCAG AAA/AA) and scale tests
│       ├── test_inference.py      # Preprocessing, EXIF, top-5 ordering, calorie guardrail
│       └── test_pipeline.py       # TTA math, McNemar statistics, checkpoint serialization
├── data/
│   ├── calories.csv           # Verified 101-dish portion calorie lookup database
│   └── food-101/              # Official Food-101 dataset (images, meta/train.txt, meta/test.txt)
├── frontend/
│   ├── index.html             # Application entry template with Google Sans preloads
│   ├── package.json           # Frontend dependencies and build scripts
│   ├── vite.config.ts         # Vite build configuration and proxy routing
│   ├── public/
│   │   └── fonts/             # Self-hosted Google Sans variable font (SIL OFL 1.1)
│   └── src/
│       ├── App.tsx            # Main application router with route-level code splitting
│       ├── index.css          # INSTRUMENT design tokens, themes, typography, and base CSS
│       ├── components/        # Layout, navigation, StageRail, ConfidenceMeter, and controls
│       ├── context/           # Theme provider (system / light / dark) and reduced motion
│       ├── pages/             # Overview, Analyzer, History, Insights, and Settings pages
│       └── types/             # TypeScript interfaces for API schemas and telemetry
└── checkpoints/
    └── foodvision_best.pth    # Best validation checkpoint from training
```

---

## 4. Configuration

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

## 5. Running the Application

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
   Open **`http://127.0.0.1:8000/`** in your browser. The FastAPI backend serves both the REST API endpoints under `/api/` and the compiled React production frontend from port 8000.

   To start with automatic replacement of an existing server instance on port conflict:
   ```powershell
   python app.py --restart
   ```

### Running in Development Mode

1. Start the backend API server:
   ```powershell
   python -m backend.main
   ```
   Backend listens at `http://127.0.0.1:8000`.

2. In a separate terminal, start the Next.js development server:
   ```powershell
   cd frontend
   npm run dev
   ```
   Next.js dev server runs at `http://localhost:3000` with instant Fast Refresh and proxies API requests to `http://127.0.0.1:8000`.

---

## 6. Verification and Automated Test Suites

Run the complete verification suites:

**1. Full Backend Test Suite (65 tests):**
```powershell
python -m unittest discover -s backend/tests -p "test_*.py"
```

**2. Frontend TypeScript Verification:**
```powershell
cd frontend
npx tsc -b
cd ..
```

**3. Frontend Linter Check (Oxlint):**
```powershell
cd frontend
npm run lint
cd ..
```

**4. Production Build Validation:**
```powershell
cd frontend
npm run build
cd ..
```

**5. Out-of-Distribution & Parser Verification:**
```powershell
python -m unittest backend/tests/test_flowers_mat_parser.py
```
> **Note on Flowers-102 Parser:** Torchvision's built-in `torchvision.datasets.Flowers102` class was not used because it requires `scipy.io.loadmat`, and `scipy` is not installed in the environment (preserving the lightweight zero-dependency deployment). A standalone MATLAB 5.0 binary parser was implemented in pure Python using standard library `zlib` and `struct` to extract `imagelabels.mat`. The parser is verified by `test_flowers_mat_parser.py` (confirming exactly 8,189 image labels, 102 classes, min class frequency 40, and max class frequency 258).

---

## 7. Honest Limitations

1. **Closed 101-Class Vocabulary:** The classifier operates exclusively on the 101 culinary categories defined in the Food-101 benchmark. Non-food objects or unrepresented cuisines are classified into whichever of the 101 target classes yields the highest softmax probability.
2. **Standard Portion Energy Lookup:** Calorie values are retrieved from a verified nutritional reference table based on standard recipe serving portions. They represent typical reference values and do not measure physical portion volume or mass from the image.
3. **Training Label Noise:** Food-101's training labels are known to be noisy and the test labels were cleaned, which accounts for the gap between validation subset accuracy (86.0%) and author-cleaned official test accuracy (89.8%).
4. **Heuristic Confidence Threshold:** The 40% softmax guardrail suppresses calorie figures on low-confidence predictions to minimize misleading health information, but does not provide a formal out-of-distribution guarantee.
5. **Multi-Dish and Occlusion Ambiguity:** Images depicting multiple distinct dishes or dishes obscured by packaging, heavy sauces, or extreme lighting conditions can degrade classification confidence.
