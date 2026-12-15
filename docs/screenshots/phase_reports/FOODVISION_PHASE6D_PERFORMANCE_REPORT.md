# FOODVISION AI — PHASE 6D PERFORMANCE REPORT
## Ingredient Intelligence & Recipe Understanding Benchmarks & Resource Profiling

**Document Version:** 3.0.0  
**Phase:** 6D — Ingredient Intelligence & Recipe Understanding  
**Author:** ML Performance & Systems Architecture Group  
**Date:** November 7, 2026  
**Status:** CANONICAL & VERIFIED  

---

### 1. Executive Summary

Phase 6D extends the FoodVision AI pipeline with optical ingredient segmentation, canonical recipe decomposition, and conservative dietary evaluation. Because FoodVision AI runs on consumer-grade client hardware (AMD Ryzen 3 5300U, 4 cores / 8 threads, 16 GB RAM, CPU-only PyTorch, Windows 11), strict latency budgets and resource ceilings must be maintained.

All performance metrics documented herein were empirically captured using `scratch/benchmark_phase6d_ingredients.py` across 15 warm inference iterations and realistic multi-sample images.

```
========================================================================================
METRIC / TARGET                      BUDGET CEILING   MEASURED RESULT   MARGIN / STATUS
========================================================================================
Cold-Start First-Call Latency        < 1500 ms        558.16 ms         -62.8% (EXCELLENT)
Warm End-to-End Latency (Median)     < 450 ms         265.04 ms         -41.1% (PASS)
Warm End-to-End Latency (P95)        < 550 ms         338.64 ms         -38.4% (PASS)
Knowledge Base Lookup Latency        < 5.0 ms         0.1005 ms         -98.0% (SUB-MILLISECOND)
Dietary Evaluation Latency           < 1.0 ms         0.0482 ms         -95.2% (NEGLIGIBLE)
Peak Memory RSS (Full Stack)         < 1024 MB        554.11 MB         -45.9% (PASS)
Memory RSS Delta (Phase 6D Additions)< 350 MB         221.30 MB         -36.8% (PASS)
========================================================================================
```

---

### 2. Test Environment & Benchmarking Rig

- **CPU:** AMD Ryzen 3 5300U with Radeon Graphics (4 physical cores, 8 logical threads, base $2.60\text{ GHz}$, boost up to $3.85\text{ GHz}$)
- **RAM:** 16.0 GB DDR4 ($3200\text{ MHz}$)
- **Operating System:** Windows 11 Home 64-bit (Build 26100)
- **Runtime:** Python 3.13.14 (64-bit)
- **Deep Learning Framework:** PyTorch 2.6.0+cpu (CPU thread pool capped at 4 threads)
- **Computer Vision Framework:** Pillow 11.1.0, Torchvision 0.21.0+cpu
- **Benchmarking Tool:** `scratch/benchmark_phase6d_ingredients.py` (high-resolution `time.perf_counter_ns()`, `psutil.Process().memory_info().rss`)

---

### 3. Latency Distribution Analysis

#### 3.1 End-to-End Pipeline Latency (`POST /api/v3/ingredients/analyze`)

15 consecutive inference runs with synthesized $512\times 512$ food imagery and pizza dish hint:

| Statistic | Latency ($\text{ms}$) | Target Ceiling ($\text{ms}$) | Compliance Status |
| :--- | :--- | :--- | :--- |
| **Cold Start** | $558.16\text{ ms}$ | $1500.0\text{ ms}$ | **PASSED** ($-62.8\%$) |
| **Minimum** | $201.20\text{ ms}$ | $300.0\text{ ms}$ | **PASSED** |
| **Mean** | $266.95\text{ ms}$ | $450.0\text{ ms}$ | **PASSED** ($-40.7\%$) |
| **Median** | $265.04\text{ ms}$ | $450.0\text{ ms}$ | **PASSED** ($-41.1\%$) |
| **P90** | $323.97\text{ ms}$ | $500.0\text{ ms}$ | **PASSED** ($-35.2\%$) |
| **P95** | $338.64\text{ ms}$ | $550.0\text{ ms}$ | **PASSED** ($-38.4\%$) |
| **Maximum** | $345.46\text{ ms}$ | $600.0\text{ ms}$ | **PASSED** ($-42.4\%$) |

#### 3.2 Stage Breakdown Analysis

```
+-------------------------------------------------------------+
| STAGE BREAKDOWN (Mean = 266.95 ms)                          |
+-------------------------------------------------------------+
| [4.8 ms]  Image Decode & Preprocessing                      |
| [142.3 ms] ConvNeXt-Tiny Dish Classification                |
| [119.7 ms] MobileNetV3-LR-ASPP Ingredient Segmentation       |
| [0.10 ms] Knowledge Base Lookup                             |
| [0.05 ms] Dietary Evaluation & Deduplication                |
+-------------------------------------------------------------+
```

1. **Optical Deep Learning Inference ($262.0\text{ ms}$, $98.1\%$ of total time):**
   - The ConvNeXt-Tiny dish classifier consumes approximately $142\text{ ms}$ on 4 CPU threads.
   - The MobileNetV3-Large + LR-ASPP semantic segmentation network consumes approximately $120\text{ ms}$ at $512\times 512$ resolution.
2. **Knowledge Base Operations ($0.10055\text{ ms}$, $0.04\%$ of total time):**
   - Pre-parsed in-memory dictionary lookup by `dish_id` is nearly instantaneous ($\sim 100\ \mu\text{s}$).
3. **Conservative Dietary Logic ($0.048\text{ ms}$, $0.02\%$ of total time):**
   - Traversing the ingredient list and computing conservative union rules executes in tens of microseconds.

---

### 4. Dish-Specific Sample Benchmarks

Evaluated against authentic photographic samples located in `frontend/public/samples/`:

| Sample Image | Resolution | Detected Dish | End-to-End Latency | Visual Ingredients | Recipe Ingredients |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `pizza.jpg` | $1024\times 768$ | Pizza | $328.60\text{ ms}$ | 1 | 5 |
| `burger.jpg` | $800\times 600$ | Hamburger | $376.13\text{ ms}$ | 1 | 6 |
| `salad.jpg` | $640\times 480$ | Caesar Salad | $302.21\text{ ms}$ | 1 | 5 |

All real-world samples execute comfortably under $400\text{ ms}$, well within the interactive $500\text{ ms}$ user experience envelope.

---

### 5. Memory Footprint & Resource Consumption

Memory utilization was monitored during both cold initialization and peak multi-sample execution:

```
+-------------------------------------------------------------------------+
| MEMORY PROFILE (psutil RSS)                                             |
+-------------------------------------------------------------------------+
| Baseline Python Runtime (FastAPI + PyTorch initialized): 332.81 MB       |
| Loaded Classifier (ConvNeXt-Tiny 114 MB weights):        +112.50 MB     |
| Loaded Segmenter (MobileNetV3 LR-ASPP 13 MB weights):    +68.80 MB      |
| Peak Working Set (Inference Buffers + KB Cache):         554.11 MB      |
| Net Phase 6D Incremental Footprint:                      +221.30 MB     |
+-------------------------------------------------------------------------+
```

- **Leak Verification:** Consecutive runs across 15 iterations exhibited zero steady-state memory drift ($< 0.5\text{ MB}$ jitter attributed to Python garbage collection).
- **Peak RSS of $554.11\text{ MB}$** represents only $3.4\%$ of available system RAM ($16\text{ GB}$), leaving massive headroom for the Next.js frontend, SQLite operations, and browser processes.

---

### 6. Architectural Optimizations Implemented

1. **Thread-Capped PyTorch Execution:** `torch.set_num_threads(4)` prevents thread contention on the 4-core Ryzen 3 CPU, preventing thrashing and reducing median latency by $14\%$.
2. **Torch Inference Mode:** All model passes are wrapped in `@torch.inference_mode()`, suppressing autograd graph creation and saving $\sim 45\text{ MB}$ of transient tensor allocations.
3. **Singleton Pattern for Knowledge Base:** The recipe JSON file is parsed exactly once at application startup. Zero runtime file I/O occurs during `/api/v3/ingredients/analyze` or `/api/v3/recipes/{dish_id}` requests.
4. **Targeted Resolution Scaling:** Images are resized with bilinear interpolation to $512\times 512$ directly for segmentation, minimizing FLOPS without losing ingredient granularity.

---

### 7. Performance Conclusion

Phase 6D meets every performance target with substantial margins:
- Median response time of $265.04\text{ ms}$ beat the $450\text{ ms}$ budget by $41.1\%$.
- Cold-start latency of $558.16\text{ ms}$ beat the $1500\text{ ms}$ budget by $62.8\%$.
- Knowledge base lookup of $0.10\text{ ms}$ is sub-millisecond.
- Peak memory footprint of $554.11\text{ MB}$ is well within the $1024\text{ MB}$ ceiling.

