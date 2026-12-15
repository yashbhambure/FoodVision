"""
backend/scripts/benchmark_ingredient_cpu.py
==========================================
Rigorous CPU performance benchmarking tool for MobileNetV3-Large + LR-ASPP.
Measures parameter count, warm-up iterations, median, mean, and P95 latency,
and peak RAM consumption across multiple resolutions.

Usage:
    python backend/scripts/benchmark_ingredient_cpu.py
"""

import gc
import json
import os
import platform
import time
import tracemalloc
from typing import Dict, List

import numpy as np
import torch

import sys
from pathlib import Path
ROOT_DIR = Path(__file__).resolve().parent.parent.parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from backend.models.ingredient_segmenter import FoodIngredientSegmenter


def benchmark_resolution(
    model: torch.nn.Module,
    res: int,
    num_warmup: int = 5,
    num_iterations: int = 30,
) -> Dict[str, float]:
    """Runs warm-up and timed benchmark on CPU for given resolution."""
    x = torch.randn(1, 3, res, res)

    # Force garbage collection and start memory trace
    gc.collect()
    tracemalloc.start()

    # Warm-up procedure
    with torch.no_grad():
        for _ in range(num_warmup):
            _ = model(x)

    latencies_ms: List[float] = []
    with torch.no_grad():
        for _ in range(num_iterations):
            t0 = time.perf_counter()
            _ = model(x)
            t1 = time.perf_counter()
            latencies_ms.append((t1 - t0) * 1000.0)

    current_mem, peak_mem = tracemalloc.get_traced_memory()
    tracemalloc.stop()

    return {
        "resolution": f"{res}x{res}",
        "warmup_iterations": num_warmup,
        "benchmark_iterations": num_iterations,
        "median_ms": round(float(np.median(latencies_ms)), 2),
        "mean_ms": round(float(np.mean(latencies_ms)), 2),
        "p95_ms": round(float(np.percentile(latencies_ms, 95)), 2),
        "min_ms": round(float(np.min(latencies_ms)), 2),
        "max_ms": round(float(np.max(latencies_ms)), 2),
        "std_ms": round(float(np.std(latencies_ms)), 2),
        "peak_ram_mb": round(peak_mem / (1024 * 1024), 2),
    }


def main():
    print("Initializing MobileNetV3-Large + LR-ASPP on CPU...")
    model = FoodIngredientSegmenter(num_classes=104).eval()
    total_params = sum(p.numel() for p in model.parameters())

    results = {
        "hardware": {
            "platform": platform.platform(),
            "processor": platform.processor(),
            "logical_cpus": os.cpu_count(),
            "pytorch_version": torch.__version__,
        },
        "model_spec": {
            "architecture": "MobileNetV3-Large + LR-ASPP",
            "num_classes": 104,
            "total_parameters": total_params,
            "param_millions": round(total_params / 1e6, 2),
        },
        "resolutions": {},
    }

    print(f"Architecture: MobileNetV3-Large + LR-ASPP ({total_params/1e6:.2f}M params)")
    print(f"CPU: {results['hardware']['processor']} ({results['hardware']['logical_cpus']} logical cores)")

    for res in [256, 320]:
        print(f"\nBenchmarking resolution {res}x{res} (5 warmup, 30 iterations)...")
        res_data = benchmark_resolution(model, res, num_warmup=5, num_iterations=30)
        results["resolutions"][f"{res}x{res}"] = res_data
        print(f"  -> Median: {res_data['median_ms']} ms | Mean: {res_data['mean_ms']} ms | P95: {res_data['p95_ms']} ms")
        print(f"  -> Traced Peak RAM: {res_data['peak_ram_mb']} MB")

    out_file = Path("backend/results/ingredient_benchmark_cpu.json")
    out_file.parent.mkdir(parents=True, exist_ok=True)
    with open(out_file, "w", encoding="utf-8") as f:
        json.dump(results, f, indent=2)

    print(f"\nBenchmark metrics written to {out_file}")


if __name__ == "__main__":
    main()
