# FOODVISION AI — INSTALLATION & DEPLOYMENT GUIDE
## Operational Deployment, Local Installation, and Environment Manual

**Project:** FoodVision AI  
**Release:** Version 2.0 (Phase 5F Final Release)  
**Document Classification:** Operational Deployment Manual  
**Date:** November 7, 2026  
**Status:** PRODUCTION-READY (Local Single-User Architecture)  

---

## 1. SYSTEM REQUIREMENTS

FoodVision AI is designed for standalone local workstation execution. The system requires no cloud connection, container orchestrator, or external database daemon.

| Component | Minimum Specification | Recommended Specification |
| :--- | :--- | :--- |
| **Operating System** | Windows 10/11 64-bit (or Ubuntu 22.04+ LTS / macOS 13+) | Windows 11 64-bit |
| **Processor (CPU)** | x86_64 Dual-Core @ 2.0 GHz | AMD Ryzen 3 / 5 (Zen 2+) or Intel Core i5/i7 (4+ cores) |
| **Memory (RAM)** | 8 GB Physical RAM | 16 GB Physical RAM (DDR4 / DDR5) |
| **Storage (Disk)** | 5 GB free disk space (NTFS or ext4) | NVMe Solid-State Drive (PCIe 3.0+) |
| **Graphics (GPU)** | Not required (CPU-only execution) | CPU execution strictly verified |
| **Network** | Offline-capable (Local loopback `127.0.0.1`) | No internet connection required at runtime |

---

## 2. PREREQUISITES & RUNTIME INSTALLATION

Before installing FoodVision AI, ensure the following core runtimes are available:

1. **Python 3.12 or 3.13 (64-bit):**
   - Verify: `python --version` (Expected: `Python 3.12.x` or `Python 3.13.x`).
   - *Windows Note:* Ensure the native Python installer is added to PATH. Avoid unconfigured Windows Store execution aliases.
2. **Node.js (v20.x, v22.x, or v24.x LTS):**
   - Verify: `node -v` (e.g. `v24.12.0`).
3. **Node Package Manager (npm):**
   - Verify: `npm -v` (e.g. `11.6.2`).
4. **Git:**
   - Verify: `git --version`.

---

## 3. REPOSITORY SETUP & ENVIRONMENT CONFIGURATION

### 3.1 Clone Repository
```bash
git clone <repository-url> FoodVision
cd FoodVision
```

### 3.2 Python Virtual Environment Setup
Create and activate an isolated virtual environment:

**On Windows (PowerShell):**
```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
```

**On Linux / macOS:**
```bash
python3 -m venv .venv
source .venv/bin/activate
```

### 3.3 Backend Dependencies Installation
Install PyTorch for CPU and required backend packages:

```bash
# 1. Install CPU-only PyTorch build
pip install torch torchvision --index-url https://download.pytorch.org/whl/cpu

# 2. Install FastAPI and application dependencies
pip install fastapi uvicorn pydantic python-multipart pillow numpy psutil pytest pytest-asyncio httpx
```

### 3.4 Frontend Dependencies Installation
Navigate to `frontend/` and install node packages:

```bash
cd frontend
npm install
cd ..
```

---

## 4. MODEL CHECKPOINTS & CATALOG VERIFICATION

FoodVision AI relies on pre-trained and validated neural network weights. Verify that the following files exist in the repository:

| Asset Description | Relative File Path | Size | Expected SHA-256 Checksum |
| :--- | :--- | :---: | :--- |
| **Production Food Classifier** | `backend/foodvision_v2.pth` | ~106.5 MB | `08D362A43830090F8729ECB341BF6A6414BCDD01CA8EE69FB69D0B730F7F4753` |
| **Ingredient Segmenter** | `backend/checkpoints/ingredient_segmenter_v1.pth` | ~12.5 MB | `CB440E6E01FA3CAE82AEDA6A514F1030BE2FE884C41571A3B9DD28E85D669DBA` |
| **Discovery Catalog Metadata** | `backend/data/discovery_catalog_v2.json` | ~380 KB | Curated 160-dish catalog |
| **Discovery WebP Images** | `backend/data/discovery_assets/images/` | ~35 MB | 160 high-resolution WebP files |
| **Discovery WebP Thumbnails** | `backend/data/discovery_assets/thumbnails/` | ~3 MB | 160 thumbnail WebP files |

### Verification Script (PowerShell):
```powershell
Get-FileHash -Algorithm SHA256 backend/foodvision_v2.pth
# Ensure output matches: 08D362A43830090F8729ECB341BF6A6414BCDD01CA8EE69FB69D0B730F7F4753
```

---

## 5. DATABASE INITIALIZATION

The SQLite database at `backend/data/foodvision_user.db` initializes automatically on first server startup. To initialize or verify the schema explicitly from the terminal:

```bash
python -c "from backend.database.connection import DatabaseManager; dm = DatabaseManager('backend/data/foodvision_user.db'); dm.initialize_schema(); print('Database initialized successfully.')"
```

---

## 6. DEVELOPMENT MODE EXECUTION

For iterative development and component debugging, run the backend and frontend development servers in separate terminal sessions:

### Terminal 1: Backend API (FastAPI)
```bash
uvicorn backend.main:app --host 127.0.0.1 --port 8000 --reload
```
- API Base: `http://127.0.0.1:8000/api`
- Interactive Swagger Docs: `http://127.0.0.1:8000/docs`

### Terminal 2: Frontend Server (Next.js)
```bash
cd frontend
npm run dev
```
- Frontend UI: `http://localhost:3000`

---

## 7. PRODUCTION BUILD & UNIFIED SINGLE-PORT LAUNCHER (RECOMMENDED)

In production mode, the application runs from a single unified port (`8000`), serving both the statically compiled Next.js frontend and the FastAPI backend.

### Step 1: Compile and Statically Export Frontend
```bash
cd frontend
npx next build
cd ..
```
- This compiles all 14 application routes and exports static HTML, CSS, and JavaScript bundles to `frontend/dist/`.
- Total build time: ~22 seconds. Total bundle size: ~2.00 MB.

### Step 2: Start Unified Application Server
From the root workspace directory, execute:

```bash
python app.py --port 8000
```

### Step 3: Access Application
Open your web browser and navigate to:
```
http://localhost:8000
```
All 14 routes (Analyzer, Discovery, Nutrition Dashboard, Meal Planner, Privacy Settings, etc.) are served directly from this address.

---

## 8. AUTOMATED VERIFICATION PROCEDURES

To verify the integrity and regression safety of the installation, run the automated test suites:

### 1. Full Backend Regression Suite (615 tests)
```bash
pytest backend/tests -q
# Expected: 615 passed in ~5 minutes
```

### 2. Security & Privacy Suite (28 tests)
```bash
python scratch/test_security_and_privacy_suite.py
# Expected: Ran 28 tests in ~0.7s, OK
```

### 3. Frontend Unit & Integration Tests (219 tests)
```bash
node --test frontend/test/*.test.mjs
# Expected: 219 passed across 24 test suites in ~3s
```

### 4. Static TypeScript Typecheck
```bash
cd frontend
npx tsc --noEmit
cd ..
# Expected: 0 errors
```

---

## 9. TROUBLESHOOTING & FAQ

### Issue: `Program 'python.exe' failed to run: The file cannot be accessed by the system`
- **Cause:** Windows App Execution Alias is intercepting the `python` command without administrative permissions.
- **Resolution:** In Windows Settings, navigate to **Apps > Advanced app settings > App execution aliases** and toggle off **App Installer (python.exe)**. Alternatively, invoke the full path to your virtual environment Python (e.g. `.\.venv\Scripts\python.exe`).

### Issue: `Address already in use` on Port 8000
- **Cause:** A previous FastAPI or uvicorn process is still bound to port 8000.
- **Resolution (PowerShell):**
  ```powershell
  Get-Process -Id (Get-NetTCPConnection -LocalPort 8000).OwningProcess | Stop-Process -Force
  ```

### Issue: `sqlite3.OperationalError: database is locked`
- **Cause:** Database file accessed without WAL mode or during an uncommitted external transaction.
- **Resolution:** Verify runtime pragmas:
  ```sql
  PRAGMA journal_mode = WAL;
  PRAGMA synchronous = NORMAL;
  ```
  Ensure all repository queries execute inside `DatabaseManager.get_connection()` context managers.

---

## 10. BACKUP, MIGRATION & DISASTER RECOVERY

1. **Creating a Complete Backup:**
   To back up all user nutrition data, profile targets, meal history, and custom taught dishes, copy the following files:
   - `backend/data/foodvision_user.db` (Primary SQLite database)
   - `backend/dish_store.py` (Custom taught dishes data store, if applicable)
2. **Restoring from Backup:**
   - Terminate `app.py`.
   - Replace `backend/data/foodvision_user.db` with your backup copy.
   - Delete `backend/data/foodvision_user.db-wal` and `backend/data/foodvision_user.db-shm` (temporary WAL files) if present.
   - Restart `python app.py --port 8000`.
3. **Purging Temporary Caches:**
   ```bash
   # Remove Python bytecode caches
   find . -type d -name "__pycache__" -exec rm -rf {} +
   # Remove Next.js build cache
   rm -rf frontend/.next
   ```

