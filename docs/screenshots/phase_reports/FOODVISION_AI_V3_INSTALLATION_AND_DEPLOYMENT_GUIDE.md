# FOODVISION AI VERSION 3.0 — INSTALLATION & DEPLOYMENT GUIDE
## Local Setup, Environment Configuration & Operational Runbook

**Document ID:** `FV-V3-DEPLOY-001`  
**Release Version:** FoodVision AI Version 3.0  
**Phase:** Phase 6G — Final Release & Verification  
**Date:** November 7, 2026  
**Status:** REPRODUCIBLE DEPLOYMENT GUIDE  
**Target Environment:** Local On-Premises Host (AMD Ryzen 3 5300U / Intel equivalent, 16 GB RAM, CPU-Only)  

---

### 1. SYSTEM REQUIREMENTS

#### 1.1 Minimum Hardware Specifications
- **Processor:** 64-bit x86-64 Dual-Core CPU (2.0 GHz+).
- **RAM:** 8.0 GB System Memory (16.0 GB strongly recommended for concurrent CV inference).
- **Storage:** 2.5 GB free disk space (for checkpoints, model cache, and dependencies).
- **GPU:** None required. System runs strictly on CPU PyTorch.

#### 1.2 Software Prerequisites
- **Operating System:** Windows 10/11 64-bit, Ubuntu 22.04+ LTS, or macOS 13+ (Ventura).
- **Python:** Python 3.11, 3.12, or 3.13 (64-bit).
- **Node.js:** Node.js v18.17.0+ through v24.x LTS (with `npm` v10+).

---

### 2. STEP-BY-STEP BACKEND INSTALLATION

#### Step 2.1: Clone or Open Workspace
```bash
cd d:\FoodVision
```

#### Step 2.2: Setup Python Virtual Environment
```bash
# Create virtual environment
python -m venv .venv

# Activate on Windows PowerShell
.venv\Scripts\Activate.ps1

# Activate on Linux/macOS
source .venv/bin/activate
```

#### Step 2.3: Install Backend Dependencies
```bash
pip install --upgrade pip setuptools wheel
pip install -r requirements.txt
```

#### Step 2.4: Verify Model Checkpoints & SHA-256 Hashes
Ensure the four canonical model checkpoints reside in their correct paths:
```bash
python -c "import hashlib, os
models = {
    'classifier': ('backend/foodvision_v2.pth', '08D362A43830090F8729ECB341BF6A6414BCDD01CA8EE69FB69D0B730F7F4753'),
    'yolov8n': ('backend/models/phase6/yolov8n.pt', 'F59B3D833E2FF32E194B5BB8E08D211DC7C5BDF144B90D2C8412C47CCFC83B36'),
    'yolov8n_seg': ('backend/models/phase6/yolov8n-seg.pt', 'A7CD8F929E1903D78A12A48EFECAB430209F18DC46CB96C3599A5980C63C423C'),
    'ingredient_seg': ('backend/checkpoints/ingredient_segmenter_v1.pth', 'CB440E6E01FA3CAE82AEDA6A514F1030BE2FE884C41571A3B9DD28E85D669DBA')
}
for name, (path, exp_hash) in models.items():
    if os.path.exists(path):
        actual = hashlib.sha256(open(path, 'rb').read()).hexdigest().upper()
        assert actual == exp_hash, f'Hash mismatch on {name}'
        print(f'[OK] {name}: Verified')
    else:
        print(f'[MISSING] {name}: {path}')
"
```

#### Step 2.5: Initialize SQLite Schema
The schema initializes automatically on first server startup, or you can pre-initialize:
```bash
python -c "from backend.database.connection import DatabaseManager; DatabaseManager().initialize_schema(); print('[OK] Database schema initialized.')"
```

#### Step 2.6: Launch FastAPI Backend Server
```bash
python app.py
# Server starts on http://127.0.0.1:8000
# OpenAPI Interactive Documentation: http://127.0.0.1:8000/docs
```

---

### 3. STEP-BY-STEP FRONTEND INSTALLATION

#### Step 3.1: Navigate to Frontend Directory
```bash
cd frontend
```

#### Step 3.2: Install NPM Dependencies
```bash
npm install
```

#### Step 3.3: Verify TypeScript Types & Compile
```bash
npx tsc --noEmit
```

#### Step 3.4: Build Optimized Production Bundle
```bash
npm run build
```

#### Step 3.5: Launch Frontend Server
```bash
npm run start
# Client application available at http://localhost:3000
```

---

### 4. ENVIRONMENT VARIABLES REFERENCE (`.env`)

Create a `.env` file in the project root if custom configuration is desired:

```ini
# Server Binding
FOODVISION_HOST=127.0.0.1
FOODVISION_PORT=8000

# Database Path (Defaults to backend/data/foodvision_user.db)
FOODVISION_NUTRITION_DB_PATH=backend/data/foodvision_user.db

# Frontend API Target
NEXT_PUBLIC_API_BASE=http://127.0.0.1:8000

# Optional Multimodal Assistant Cloud Provider (Leave blank for 100% offline local engine)
GEMINI_API_KEY=
```

---

### 5. TROUBLESHOOTING COMMON OPERATIONAL ISSUES

#### Issue 1: Windows App Execution Alias Failure
- **Symptom:** `Program 'python.exe' failed to run: The file cannot be accessed by the system`.
- **Solution:** Windows App Execution Alias redirects `python.exe` to Windows Store. Run PowerShell commands outside the restricted sandbox using direct virtual environment binaries or elevated command contexts.

#### Issue 2: Next.js Multi-Worker File Locks (EPERM on `.next/trace`)
- **Symptom:** `Error: EPERM: operation not permitted, unlink '.../.next/trace'`.
- **Solution:** Another background Next.js dev server or test process is locking the cache file. Stop any active Next.js instances before running `npm run build`.

#### Issue 3: SQLite Database Locked
- **Symptom:** `sqlite3.OperationalError: database is locked`.
- **Solution:** FoodVision AI enforces `PRAGMA journal_mode = WAL;`. Ensure connection context managers are properly closed after executing queries.

---

### 6. ROLLBACK INSTRUCTIONS

If a production rollback to Phase 5 is required:
1. Stop the application services.
2. In `backend/main.py`, comment out the Phase 6 routers (`recognition_v3_router`, `segmentation_v3_router`, `portion_v3_router`, `ingredients_v3_router`, `assistant_v3_router`, `nutrition_v3_router`).
3. Restore `backend/data/foodvision_user.db` from backup.
4. Restart the backend server. Legacy Phase 1-5 APIs (`/api/v1/predict`, `/api/v1/user/...`) continue functioning independently with zero schema dependencies on Phase 6.

