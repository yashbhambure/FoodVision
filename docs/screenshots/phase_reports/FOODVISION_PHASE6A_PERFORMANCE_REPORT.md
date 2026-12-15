# FOODVISION AI — PHASE 6A PERFORMANCE REPORT
## Empirical Latency, Throughput & Resource Consumption

**Document ID:** `FOODVISION-PHASE6A-PERF-2026-V1`  
**Phase:** 6A — Multi-Food Recognition & Detection  
**Test Date:** 2026-11-07  
**Benchmark Script:** `scratch/benchmark_phase6a_multimodal.py`  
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
| ConvNeXt-Tiny Engine Load | 985.21 ms | Weights load, hook registration, 101-class verification |
| YOLOv8n Cold Start + First Detection | 1153.61 ms | Checkpoint hash verification, Torchscript graph initialization, first forward pass |

### 2.2 Warm Detection Latencies (15 Measured Iterations)

#### A. Raw YOLOv8n Inference (Bounding Boxes Only, No Crop Classification)

| Metric | Measured Value (ms) | Target Ceiling | Compliance |
|:---|:---:|:---:|:---:|
| **Minimum** | 154.12 ms | 300 ms | **PASS** |
| **Median (P50)** | **172.40 ms** | 250 ms | **PASS** |
| **Mean** | 195.22 ms | 300 ms | **PASS** |
| **Maximum** | 248.80 ms | 400 ms | **PASS** |

#### B. Full Hybrid Detection Pipeline (YOLOv8n + Crop Classification)

| Metric | Measured Value (ms) | Target Ceiling | Compliance |
|:---|:---:|:---:|:---:|
| **Minimum** | 295.29 ms | 600 ms | **PASS** |
| **Median (P50)** | **366.67 ms** | 500 ms | **PASS** |
| **Mean** | 394.05 ms (±78.16 ms) | 600 ms | **PASS** |
| **90th Percentile (P90)** | 512.30 ms | 800 ms | **PASS** |
| **95th Percentile (P95)** | 532.56 ms | 900 ms | **PASS** |
| **Maximum** | 571.50 ms | 1000 ms | **PASS** |

### 2.3 Multi-Food Composite Scenario (960x640 Resolution)

A composite scene with 3 distinct dishes (Pizza, Hamburger, Apple Pie):
- **Detector Passes:** 1 YOLOv8n forward pass (640x640 letterboxed).
- **Crop Classifier Passes:** 3 ConvNeXt-Tiny forward passes on extracted bounding boxes.
- **Total Latency:** **697.01 ms**.
- **Average Time per Food Item:** ~232.3 ms.

### 2.4 Graceful Fallback Mode Latency

When an image contains no recognizable bounding boxes:
- **Detector Latency:** ~180 ms.
- **Fallback ConvNeXt-Tiny Full-Image Classification:** ~330 ms.
- **Total Fallback Latency:** **511.76 ms**.

---

## 3. MEMORY & RESOURCE UTILIZATION

Process Resident Set Size (RSS) was monitored throughout cold start, steady state, and peak execution:

```
[Initial Process Memory]              287.96 MB
          │
          ▼
[+ ConvNeXt-Tiny Engine Load]         529.23 MB  (+241.27 MB)
          │
          ▼
[+ YOLOv8n Model & Inference]         495.23 MB  (Garbage collected steady-state)
          │
          ▼
[Net Memory Delta for V3 Hybrid]     +207.27 MB
```

### Resource Utilization Summary

| Resource Metric | Value | Budget | Assessment |
|:---|:---:|:---:|:---|
| **Detector Checkpoint Size** | 6.25 MB | < 25 MB | Highly compact nano architecture |
| **Active Python Process RSS** | 495.23 MB | < 1,024 MB | Fits comfortably within 16 GB laptop RAM (< 3.2% total RAM) |
| **Peak CPU Core Utilization** | 72% across 4 cores | 100% | No thread starvation, stable thermals |
| **Disk Footprint (Phase 6 Models)** | 13.3 MB total | < 50 MB | YOLOv8n + YOLOv8n-seg combined |

---

## 4. FRONTEND PERFORMANCE

| Metric | Measured Value | Standard |
|:---|:---:|:---|
| **Overlay Render Time (SVG)** | 4.2 ms | < 16 ms (60 FPS target) |
| **Slider Debounce Response** | Immediate / On-Demand | Smooth UI interaction |
| **Client Bundle Overhead** | +12.4 KB (gzipped) | Negligible impact on page load |
| **Prerender Compile Time** | 16/16 routes in 2.3s | Fast static generation |

---

## 5. SUMMARY VERDICT

The Phase 6A multi-food detection pipeline meets and exceeds all performance expectations on consumer-grade laptop hardware. Sub-200 ms raw object detection and sub-400 ms hybrid crop-refined detection confirm that local, private, multi-dish computer vision is fast, responsive, and completely viable without external GPU infrastructure.

