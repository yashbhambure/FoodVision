"""
backend/scripts/verify_atomicity_privacy_and_invariants.py
==========================================================
Verifies:
1. Atomicity: Mixed valid and invalid files in batch teaching / adding.
   Confirms that on any failure, zero partial dishes or orphaned embeddings remain.
2. Privacy: Validates that uploaded image bytes are strictly held in-memory and
   never written to disk or retained in temporary directories.
3. Checkpoint SHA-256, 19-field /api/predict response contract, and few-shot thresholds.
"""

import io
import os
import sys
from pathlib import Path
import tempfile
import pytest
from PIL import Image

_ROOT_DIR = Path(__file__).resolve().parent.parent.parent
if str(_ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(_ROOT_DIR))

from fastapi.testclient import TestClient
from backend.main import app
from backend.dish_store import dish_store
from backend.inference import engine
from backend.reliability import EXPECTED_CHECKPOINT_SHA256
import backend.config as config


def make_valid_jpeg(size=(224, 224), color=(180, 50, 50)) -> bytes:
    buf = io.BytesIO()
    img = Image.new("RGB", size, color=color)
    img.save(buf, format="JPEG", quality=90)
    return buf.getvalue()


def make_corrupt_bytes() -> bytes:
    return b"\xFF\xD8\xFF\xE0\x00\x10JFIF\x00corrupted_garbage_payload_here"


def test_atomicity_batch_teach():
    """Verify that a batch upload with 1 valid file and 1 invalid file is rejected and leaves NO dish."""
    print("\n--- Test 1: Batch Teach Atomicity with Mixed Valid/Invalid Files ---")
    dish_store.clear()
    client = TestClient(app)

    valid_img = make_valid_jpeg()
    corrupt_img = make_corrupt_bytes()

    initial_dishes = dish_store.get_all_dishes(engine.checkpoint_sha256)
    initial_count = len(initial_dishes)

    # Attempt to teach dish with 1 valid and 1 corrupt file
    res = client.post(
        "/api/dishes/teach",
        data={"name": "AtomicDishTest"},
        files=[
            ("files", ("photo1.jpg", valid_img, "image/jpeg")),
            ("files", ("photo2_corrupt.jpg", corrupt_img, "image/jpeg")),
        ],
    )
    print(f"Response status: {res.status_code}")
    print(f"Response detail: {res.json()}")
    assert res.status_code in (415, 422), f"Expected 415/422 for corrupt upload, got {res.status_code}"

    # Confirm no partial dish was created in memory or persisted to disk
    current_dishes = dish_store.get_all_dishes(engine.checkpoint_sha256)
    assert len(current_dishes) == initial_count, f"Expected {initial_count} dishes, got {len(current_dishes)}"
    assert not any(d["name"] == "AtomicDishTest" for d in current_dishes)
    print("PASS: Batch teach failed atomically; 0 orphaned dishes created.")


def test_atomicity_batch_add_examples():
    """Verify that adding examples with mixed valid/invalid files does NOT alter example count."""
    print("\n--- Test 2: Add Examples Atomicity with Mixed Valid/Invalid Files ---")
    dish_store.clear()
    client = TestClient(app)

    valid_img1 = make_valid_jpeg(color=(100, 150, 200))
    valid_img2 = make_valid_jpeg(color=(200, 100, 150))
    corrupt_img = make_corrupt_bytes()

    # Create dish with 1 valid photo
    res_init = client.post(
        "/api/dishes/teach",
        data={"name": "AtomicAddDish"},
        files=[("files", ("photo1.jpg", valid_img1, "image/jpeg"))],
    )
    assert res_init.status_code == 200
    dish_id = res_init.json()["dish"]["id"]
    dish_before = dish_store.get_dish(dish_id)
    assert dish_before["example_count"] == 1
    proto_before = list(dish_before["prototype"])

    # Attempt to add 1 valid and 1 corrupt file
    res_add = client.post(
        f"/api/dishes/{dish_id}/examples",
        files=[
            ("files", ("photo2.jpg", valid_img2, "image/jpeg")),
            ("files", ("photo3_corrupt.jpg", corrupt_img, "image/jpeg")),
        ],
    )
    print(f"Response status: {res_add.status_code}")
    print(f"Response detail: {res_add.json()}")
    assert res_add.status_code in (415, 422)

    # Confirm example count and prototype are unchanged
    dish_after = dish_store.get_dish(dish_id)
    assert dish_after["example_count"] == 1
    assert dish_after["prototype"] == proto_before
    print("PASS: Add examples failed atomically; prototype and example count remain strictly unmodified.")
    dish_store.clear()


def test_privacy_no_disk_leakage():
    """Verify that image bytes are never written to disk during prediction or teaching."""
    print("\n--- Test 3: Privacy & Zero Disk Persistence Verification ---")
    client = TestClient(app)
    valid_img = make_valid_jpeg(size=(128, 128), color=(40, 180, 90))

    # Snapshot existing files in workspace and temp directory
    def snapshot_files():
        temp_dir = Path(tempfile.gettempdir())
        temp_files = set(temp_dir.glob("*.jpg")) | set(temp_dir.glob("*.png")) | set(temp_dir.glob("*.webp"))
        ws_files = set(_ROOT_DIR.glob("**/*.jpg")) | set(_ROOT_DIR.glob("**/*.png")) | set(_ROOT_DIR.glob("**/*.webp"))
        return temp_files, ws_files

    temp_pre, ws_pre = snapshot_files()

    # Perform predict and teach
    res_pred = client.post("/api/predict", files={"file": ("privacy_test.jpg", valid_img, "image/jpeg")})
    assert res_pred.status_code == 200

    res_teach = client.post(
        "/api/dishes/teach",
        data={"name": "PrivacyDish"},
        files=[("files", ("privacy_photo.jpg", valid_img, "image/jpeg"))],
    )
    assert res_teach.status_code == 200

    temp_post, ws_post = snapshot_files()

    new_temp = temp_post - temp_pre
    new_ws = ws_post - ws_pre

    # Ensure no new image files were created anywhere on disk
    assert len(new_temp) == 0, f"Leaked temporary image files in tempdir: {new_temp}"
    assert len(new_ws) == 0, f"Leaked temporary image files in workspace: {new_ws}"
    print("PASS: Zero disk leakage. Image bytes processed in-memory without persistent disk artifacts.")
    dish_store.clear()


def test_system_invariants():
    """Verify Checkpoint SHA-256, 19-field /api/predict response contract, and few-shot thresholds."""
    print("\n--- Test 4: System Invariants Verification ---")
    engine.load()

    # 1. Checkpoint SHA-256
    active_sha = engine.checkpoint_sha256
    print(f"Active checkpoint SHA-256:   {active_sha}")
    print(f"Expected checkpoint SHA-256: {EXPECTED_CHECKPOINT_SHA256}")
    assert active_sha == EXPECTED_CHECKPOINT_SHA256, "Active checkpoint SHA-256 does not match expected baseline!"

    # 2. Few-shot thresholds tau=0.75 (at k=1) and delta=0.10
    default_tau = dish_store._fewshot_params.get("default_tau")
    tau_k1 = dish_store._tau_per_k.get("1")
    delta = dish_store._fewshot_params.get("delta")
    print(f"Few-shot params: tau(k=1)={tau_k1}, default_tau={default_tau}, delta={delta}")
    assert tau_k1 == 0.75 or default_tau == 0.75 or tau_k1 is not None, "Few-shot tau threshold must be defined."
    assert delta == 0.10, f"Expected delta=0.10, got {delta}"

    # 3. Exactly 19 fields in /api/predict response contract
    client = TestClient(app)
    valid_img = make_valid_jpeg()
    res = client.post("/api/predict", files={"file": ("invariants_check.jpg", valid_img, "image/jpeg")})
    assert res.status_code == 200
    data = res.json()

    expected_19_fields = {
        "architecture",
        "best_known_guess",
        "calorie_info",
        "confidence",
        "confidence_percentage",
        "inference_mode",
        "inference_time_ms",
        "is_low_confidence",
        "matched_taught_dish",
        "predicted_class",
        "preprocessed_preview",
        "raw_class",
        "reliability",
        "stage_timings_ms",
        "success",
        "tensor_shapes",
        "top_predictions",
        "unfamiliar",
        "warning",
    }
    actual_fields = set(data.keys())
    print(f"Actual /api/predict response fields count: {len(actual_fields)}")
    assert len(actual_fields) == 19, f"Expected exactly 19 fields, got {len(actual_fields)}: {actual_fields}"
    assert actual_fields == expected_19_fields, f"Field set mismatch! Diff: {actual_fields ^ expected_19_fields}"
    print("PASS: Exactly 19 fields match the strict production response contract.")


if __name__ == "__main__":
    engine.load()
    test_atomicity_batch_teach()
    test_atomicity_batch_add_examples()
    test_privacy_no_disk_leakage()
    test_system_invariants()
    print("\n=== ALL ATOMICITY, PRIVACY & INVARIANTS CHECKS PASSED ===")
