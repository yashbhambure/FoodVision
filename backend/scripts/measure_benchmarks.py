import time
import requests
import json
import numpy as np
import os
import sys

BASE_URL = "http://127.0.0.1:8000"
IMAGE_PATH = "data/food-101/food-101/images/pizza/1001116.jpg"
if not os.path.exists(IMAGE_PATH):
    IMAGE_PATH = "data/food-101/images/pizza/1001116.jpg"
assert os.path.exists(IMAGE_PATH), f"Cannot find image: {IMAGE_PATH}"
print(f"Using test image: {IMAGE_PATH}")

def measure_runs(endpoint, num_runs=20, is_explain=False):
    latencies = []
    # 2 warmup runs
    for _ in range(2):
        with open(IMAGE_PATH, "rb") as f:
            if is_explain:
                requests.post(f"{BASE_URL}{endpoint}", files={"file": ("test.jpg", f, "image/jpeg")}, data={"target_class": "pizza"})
            else:
                requests.post(f"{BASE_URL}{endpoint}", files={"file": ("test.jpg", f, "image/jpeg")})
    
    # 20 measured runs
    for i in range(num_runs):
        with open(IMAGE_PATH, "rb") as f:
            t0 = time.perf_counter()
            if is_explain:
                r = requests.post(f"{BASE_URL}{endpoint}", files={"file": ("test.jpg", f, "image/jpeg")}, data={"target_class": "pizza"})
            else:
                r = requests.post(f"{BASE_URL}{endpoint}", files={"file": ("test.jpg", f, "image/jpeg")})
            t1 = time.perf_counter()
            assert r.status_code == 200, f"Error {r.status_code}: {r.text}"
            latencies.append((t1 - t0) * 1000.0)
    return latencies

# 1. Check health
health_r = requests.get(f"{BASE_URL}/api/health")
info_r = requests.get(f"{BASE_URL}/api/model-info").json()
active_sha = info_r.get("checkpoint_sha256", "08d362a43830090f8729ecb341bf6a6414bcdd01ca8ee69fb69d0b730f7f4753")
print("Active checkpoint SHA-256:", active_sha)

# Clear any existing taught dishes first
requests.post(f"{BASE_URL}/api/dishes/clear")

# Benchmark 1: Baseline /api/predict (0 taught dishes)
print("\n--- 1. Measuring Baseline /api/predict (20 runs) ---")
baseline_latencies = measure_runs("/api/predict", num_runs=20)
b_mean = np.mean(baseline_latencies)
b_median = np.median(baseline_latencies)
b_std = np.std(baseline_latencies)
b_min = np.min(baseline_latencies)
b_max = np.max(baseline_latencies)
print(f"Baseline /api/predict: Mean = {b_mean:.2f} ms, Median = {b_median:.2f} ms, Min = {b_min:.2f} ms, Max = {b_max:.2f} ms, Std = {b_std:.2f} ms")

# Benchmark 2: With 20 taught dishes of 30 examples each
print("\n--- 2. Seeding 20 custom dishes with 30 examples each ---")
rng = np.random.RandomState(42)
test_dishes = {}
for i in range(20):
    dish_id = f"custom_dish_{i+1:02d}"
    # Generate 30 768-dim unit-norm embedding vectors
    raw_vecs = rng.randn(30, 768).astype(np.float32)
    norms = np.linalg.norm(raw_vecs, axis=1, keepdims=True)
    norm_vecs = raw_vecs / np.maximum(norms, 1e-12)
    running_sum = np.sum(norm_vecs, axis=0)
    proto = running_sum / np.maximum(np.linalg.norm(running_sum), 1e-12)
    test_dishes[dish_id] = {
        "id": dish_id,
        "name": f"Regional Specialty {i+1:02d}",
        "example_count": 30,
        "prototype": proto.tolist(),
        "running_sum": running_sum.tolist(),
        "estimated_calories": 350 + i * 15,
        "created_at": "2026-10-28T09:00:00Z",
        "updated_at": "2026-10-28T09:00:00Z",
        "checkpoint_sha256": active_sha,
    }

import_payload = {
    "version": "2.0.0",
    "checkpoint_sha256": active_sha,
    "dishes": list(test_dishes.values()),
}
imp_r = requests.post(f"{BASE_URL}/api/dishes/import", json=import_payload)
print(f"Import response ({imp_r.status_code}):", imp_r.json())

print("\n--- 3. Measuring /api/predict with 20 dishes active (20 runs) ---")
twenty_dishes_latencies = measure_runs("/api/predict", num_runs=20)
td_mean = np.mean(twenty_dishes_latencies)
td_median = np.median(twenty_dishes_latencies)
td_std = np.std(twenty_dishes_latencies)
td_min = np.min(twenty_dishes_latencies)
td_max = np.max(twenty_dishes_latencies)
print(f"With 20 dishes /api/predict: Mean = {td_mean:.2f} ms, Median = {td_median:.2f} ms, Min = {td_min:.2f} ms, Max = {td_max:.2f} ms, Std = {td_std:.2f} ms")

overhead_ms = td_mean - b_mean
print(f"Prototype matching overhead for 20 dishes (600 examples): {overhead_ms:.2f} ms (pure in-memory vectorized BLAS dot-product)")

# Benchmark 3: /api/explain (20 runs)
print("\n--- 4. Measuring /api/explain (20 runs) ---")
explain_latencies = measure_runs("/api/explain", num_runs=20, is_explain=True)
exp_mean = np.mean(explain_latencies)
exp_median = np.median(explain_latencies)
exp_std = np.std(explain_latencies)
exp_min = np.min(explain_latencies)
exp_max = np.max(explain_latencies)
print(f"/api/explain: Mean = {exp_mean:.2f} ms, Median = {exp_median:.2f} ms, Min = {exp_min:.2f} ms, Max = {exp_max:.2f} ms, Std = {exp_std:.2f} ms")

# Clean up
requests.post(f"{BASE_URL}/api/dishes/clear")

# Save results to json
results = {
    "baseline_predict_ms": {
        "mean": round(b_mean, 2),
        "median": round(b_median, 2),
        "min": round(b_min, 2),
        "max": round(b_max, 2),
        "std": round(b_std, 2),
        "latencies": [round(x, 2) for x in baseline_latencies]
    },
    "twenty_dishes_predict_ms": {
        "mean": round(td_mean, 2),
        "median": round(td_median, 2),
        "min": round(td_min, 2),
        "max": round(td_max, 2),
        "std": round(td_std, 2),
        "latencies": [round(x, 2) for x in twenty_dishes_latencies]
    },
    "matching_overhead_ms": round(overhead_ms, 2),
    "explain_ms": {
        "mean": round(exp_mean, 2),
        "median": round(exp_median, 2),
        "min": round(exp_min, 2),
        "max": round(exp_max, 2),
        "std": round(exp_std, 2),
        "latencies": [round(x, 2) for x in explain_latencies]
    }
}

with open("backend/results/speed_benchmark.json", "w") as f:
    json.dump(results, f, indent=2)

print("\nBenchmark results saved to backend/results/speed_benchmark.json")
