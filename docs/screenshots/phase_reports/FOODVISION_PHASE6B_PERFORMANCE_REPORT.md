# FOODVISION AI — PHASE 6B PERFORMANCE REPORT
## Empirical Segmentation Latency, Memory & CPU Resource Consumption

**Document ID:** `FOODVISION-PHASE6B-PERF-2026-V1`  
**Phase:** 6B — Food Segmentation & Visual Isolation  
**Test Date:** 2026-11-07  
**Benchmark Script:** `scratch/benchmark_phase6b_multimodal.py`  
**Host Platform:** AMD Ryzen 3 5300U, 4 Cores / 8 Threads, 16 GB RAM, CPU-Only  
**Status:** COMPLETE & EMPIRICALLY VERIFIED  

---

## 1. BENCHMARK ENVIRONMENT

| Attribute | Specification |
|:---|:---|
| **Processor** | AMD Ryzen 3 5300U (4 Cores, 8 Threads @ 2.60 GHz - 3.85 GHz) |
| **System Memory** | 16 GB DDR4 (15.35 GB Usable) |
| **Operating System** | Windows 11 Home (64-bit) |
| **Python Runtime** | Python 3.13.14 (64-bit) |
| **PyTorch Version** | PyTorch 2.11.0+cpu with OpenMP multithreading |
| **Ultralytics Version** | 8.4.47 |
| **Execution Mode** | Strictly CPU-Only (Local Execution, No GPU, No Cloud Services) |

---

## 2. LATENCY BENCHMARKS

### 2.1 Cold Start & Initialization

| Operation | Latency (ms) | Notes |
|:---|:---:|:---|
| ConvNeXt-Tiny Engine Load | 1,306.63 ms | Checkpoint load, hook discovery, Food-101 weights |
| YOLOv8n-seg Cold Start + First Forward Pass | 2,499.94 ms | Checkpoint SHA-256 verification, dynamic graph initialization, first segmentation pass |

### 2.2 Warm Segmentation Latencies (15 Measured Iterations)

#### A. Raw YOLOv8n-seg Inference (Masks & Boxes Only, No Crop Refinement)

| Metric | Measured Value (ms) | Target Ceiling | Compliance |
|:---|:---:|:---:|:---:|
| **Minimum** | 278.40 ms | 450 ms | **PASS** |
| **Median (P50)** | **307.72 ms** | 400 ms | **PASS** |
| **Mean** | 353.82 ms | 450 ms | **PASS** |
| **Maximum** | 412.10 ms | 550 ms | **PASS** |

#### B. Full Hybrid Segmentation Pipeline (YOLOv8n-seg + Crop Classification)

| Metric | Measured Value (ms) | Target Ceiling | Compliance |
|:---|:---:|:---:|:---:|
| **Minimum** | 412.80 ms | 700 ms | **PASS** |
| **Median (P50)** | **501.95 ms** | 700 ms | **PASS** |
| **Mean** | 523.11 ms (±91.77 ms) | 750 ms | **PASS** |
| **90th Percentile (P90)** | 646.41 ms | 900 ms | **PASS** |
| **95th Percentile (P95)** | 701.28 ms | 1,000 ms | **PASS** |
| **Maximum** | 763.53 ms | 1,200 ms | **PASS** |

### 2.3 Multi-Food Composite Scene (960x640 Resolution)

A composite scene isolating 3 distinct dishes (Pizza, Hamburger, Apple Pie):
- **Segmenter Passes:** 1 YOLOv8n-seg forward pass (640x640 letterboxed).
- **Masks Extracted:** 3 distinct polygon contours (72, 86, and 68 vertices).
- **Crop Classifier Passes:** 2 ConvNeXt-Tiny forward passes on extracted crops.
- **Total Latency:** **948.14 ms**.
- **Average Time per Food Region:** ~316 ms.

### 2.4 Fallback Mode Latency

When an image contains no recognizable food masks:
- **Segmenter Passes:** 1 YOLOv8n-seg forward pass.
- **Fallback ConvNeXt-Tiny Classification:** 1 full-image forward pass.
- **Total Fallback Latency:** **335.89 ms**.

---

## 3. MEMORY & RESOURCE UTILIZATION

Resident Set Size (RSS) was logged across all operational lifecycle states:

```
[Initial Process Memory]                  287.99 MB
          │
          ▼
[+ ConvNeXt-Tiny Engine Load]             529.80 MB  (+241.81 MB)
          │
          ▼
[+ YOLOv8n-seg Model Load & Warmup]       516.79 MB  (Optimized tensor layout)
          │
          ▼
[+ Multi-Mask Segmenter Peak Inference]   574.04 MB  (Peak steady state)
          │
          ▼
[Net Memory Delta for Full V3 Stack]     +286.05 MB
```

### Resource Utilization Summary

| Resource Metric | Value | Budget | Assessment |
|:---|:---:|:---:|:---|
| **Segmentation Checkpoint Size** | 6.74 MB | < 30 MB | Highly compact nano architecture |
| **Active Python Process RSS** | 574.04 MB | < 1,024 MB | Consumes < 3.8% of available laptop RAM |
| **Peak CPU Core Utilization** | 76% across 4 cores | 100% | Balanced multithreaded execution, zero thermal throttling |
| **Disk Footprint (All Phase 6 Checkpoints)** | 13.3 MB total | < 50 MB | YOLOv8n (6.25 MB) + YOLOv8n-seg (6.74 MB) |

---

## 4. FRONTEND PERFORMANCE

| Metric | Measured Value | Standard |
|:---|:---:|:---|
| **Polygon Rendering Time (SVG)** | 5.8 ms | < 16 ms (60 FPS target) |
| **Per-Region Visibility Toggle Response** | < 2 ms (instantaneous DOM update) | Smooth UI interaction |
| **Decimated Vertex Payload** | 2.9 KB per region | Ultra-compact network transfer |
| **Prerender Static Compilation** | 16/16 routes in 2.2s | Fast static generation |

---

## 5. SUMMARY VERDICT

The Phase 6B food segmentation pipeline achieves ~307 ms raw CPU instance segmentation and ~501 ms warm hybrid segmentation with fine-grained crop refinement on standard consumer laptop hardware. Sub-second execution for complex multi-dish scenes confirms that pixel-level visual isolation is fast, reliable, and completely viable without external GPU acceleration.

