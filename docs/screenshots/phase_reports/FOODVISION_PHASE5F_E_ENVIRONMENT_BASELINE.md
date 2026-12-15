# FOODVISION AI — PHASE 5F-E
# Performance Baseline & Environment Audit Report

**Phase:** 5F — Integration, Security & Final Closure  
**Stage:** 5F-E — Performance, Reliability & Regression Testing  
**Status:** ESTABLISHED & VERIFIED  
**Date:** November 6, 2026  
**Execution Environment:** Local Single-User Workstation  

---

## 1. System & Hardware Baseline

| Attribute | Specification / Measured Value |
| :--- | :--- |
| **Operating System** | Microsoft Windows 11 Home Single Language (10.0.26300-SP0) |
| **OS Architecture** | 64-bit operating system, x64-based processor (AMD64) |
| **CPU Model** | AMD Ryzen 3 5300U with Radeon Graphics |
| **Physical CPU Cores** | 4 Physical Cores |
| **Logical CPU Threads** | 8 Logical Processors |
| **Base Clock / Architecture**| Zen 2 (Lucienne), 7nm process |
| **Total System Memory (RAM)**| 15.35 GB physical RAM |
| **Available RAM at Baseline**| ~5.51 GB – 5.67 GB |
| **Storage Architecture** | NVMe Solid-State Drive (Local NTFS Filesystem) |

---

## 2. Runtime & Framework Versions

| Runtime / Component | Version | Notes |
| :--- | :--- | :--- |
| **Python** | 3.13.14 (64-bit MSC v.1944) | Native Windows Store / AppData distribution |
| **PyTorch** | 2.11.0+cpu | CPU-only build (`torch.cuda.is_available() == False`) |
| **FastAPI** | 0.115.0 | Async web framework |
| **Starlette** | 0.38.6 | ASGI toolkit powering FastAPI |
| **Pydantic** | 2.11.9 | Type validation and schema generation |
| **Pillow (PIL)** | 12.2.0 | Image structural decode and raster verification |
| **SQLite Engine** | 3.50.4 | Embedded relational engine |
| **Node.js** | v24.12.0 | JavaScript runtime |
| **npm** | 11.6.2 | Package manager |
| **Next.js** | 16.4.2 | App Router framework |
| **React** | 19.2.8 | User interface library |
| **TypeScript** | ~6.0.2 | Static typing |
| **Tailwind CSS** | ^4.3.3 | CSS styling engine |

---

## 3. Accelerator & Execution Device Determination

- **CUDA Availability:** `torch.cuda.is_available() == False`
- **Execution Device:** **CPU Strictly** (`device="cpu"`)
- **Important Note:** In accordance with non-negotiable project invariants, no CUDA or external GPU execution is assumed. All model latency, feature extraction, few-shot classification, and database benchmarks reflect authentic native CPU performance on the 4-core / 8-thread AMD Ryzen 3 5300U hardware.

---

## 4. Database Storage & Journal Configuration

- **Canonical Production Database:** `backend/data/foodvision_user.db`
- **Current Canonical DB Size:** 45,056 bytes (untouched, preserved)
- **SQLite Pragmas Enforced on Connect:**
  - `PRAGMA foreign_keys = ON;`
  - `PRAGMA journal_mode = WAL;` (Write-Ahead Logging)
  - `PRAGMA synchronous = NORMAL;`
  - Row factory: `sqlite3.Row`
- **Benchmark Policy:** All database load and reliability benchmarks will execute strictly against isolated temporary in-memory or temporary disk SQLite databases. The canonical user database will never be subjected to stress testing.

---

## 5. Model Invariants & Checkpoint Verification

| Model Checkpoint | File Path | Size (MB) | Verified SHA-256 Checksum | Match Status |
| :--- | :--- | :--- | :--- | :--- |
| **Production Food Classifier** | `backend/foodvision_v2.pth` | 106.49 MB | `08D362A43830090F8729ECB341BF6A6414BCDD01CA8EE69FB69D0B730F7F4753` | **EXACT MATCH** |
| **Intermediate Best Checkpoint** | `backend/checkpoints/foodvision_best.pth` | 47.80 MB | `F9800F56BB63EDC22A694B38CC05C75C4F595B1ECDAE21D08902E860C6EEDDB4` | Verified |
| **Ingredient Segmenter** | `backend/checkpoints/ingredient_segmenter_v1.pth` | 12.55 MB | `CB440E6E01FA3CAE82AEDA6A514F1030BE2FE884C41571A3B9DD28E85D669DBA` | Initialized Baseline |

- **Preprocessing Invariants:**
  - EXIF transpose handling
  - Resize 256
  - CenterCrop 224
  - ImageNet normalization (`mean=[0.485, 0.456, 0.406]`, `std=[0.229, 0.224, 0.225]`)
  - Feature extraction tap: `model.classifier[1]` (768-dimensional L2-normalized embedding)
  - Few-shot parameters: Adaptive threshold $\tau = 0.75$, margin $\delta = 0.10$.

