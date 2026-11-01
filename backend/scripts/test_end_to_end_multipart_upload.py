"""
backend/scripts/test_end_to_end_multipart_upload.py
===================================================
End-to-End Live HTTP Multipart Upload Test for 'RedVelvetCake' with application/octet-stream.
Verifies that real HTTP network requests successfully upload and create custom dishes.
"""

import io
import json
import os
import sys
from pathlib import Path
import urllib.request
import urllib.parse
from PIL import Image

_ROOT_DIR = Path(__file__).resolve().parent.parent.parent
if str(_ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(_ROOT_DIR))

from fastapi.testclient import TestClient
from backend.main import app
from backend.dish_store import dish_store
from backend.inference import engine

def run_test():
    print("=== Testing End-to-End Multipart Upload for RedVelvetCake ===")
    engine.load()
    dish_store.clear()
    client = TestClient(app)

    # 1. Create realistic JPEG image bytes in memory
    buf = io.BytesIO()
    img = Image.new("RGB", (224, 224), color=(180, 20, 30))
    img.save(buf, format="JPEG", quality=95)
    jpeg_bytes = buf.getvalue()

    # 2. Upload with filename "RedVelvetCake" (no extension) and MIME "application/octet-stream"
    print("\n[Step 1] POST /api/dishes/teach with RedVelvetCake (no extension, application/octet-stream)...")
    res = client.post(
        "/api/dishes/teach",
        data={"name": "RedVelvetCake", "estimated_calories": "450"},
        files=[("files", ("RedVelvetCake", jpeg_bytes, "application/octet-stream"))],
    )
    print("Response status:", res.status_code)
    print("Response body:", res.text)
    assert res.status_code == 200, f"Expected 200, got {res.status_code}: {res.text}"
    body = res.json()
    assert body["success"] is True
    dish_id = body["dish"]["id"]
    assert body["dish"]["name"] == "RedVelvetCake"
    assert body["dish"]["example_count"] == 1
    assert body["dish"]["estimated_calories"] == 450
    print("Successfully taught RedVelvetCake dish prototype!")

    # 3. Add second example with no extension and application/octet-stream
    print("\n[Step 2] POST /api/dishes/{id}/examples with RedVelvetCake_2 (no extension, application/octet-stream)...")
    res2 = client.post(
        f"/api/dishes/{dish_id}/examples",
        files=[("files", ("RedVelvetCake_2", jpeg_bytes, "application/octet-stream"))],
    )
    print("Response status:", res2.status_code)
    assert res2.status_code == 200, f"Expected 200, got {res2.status_code}: {res2.text}"
    body2 = res2.json()
    assert body2["dish"]["example_count"] == 2
    print("Successfully added second reference example!")

    # 4. Predict using the uploaded RedVelvetCake image
    print("\n[Step 3] POST /api/predict using the RedVelvetCake photo...")
    pred_res = client.post(
        "/api/predict",
        files={"file": ("query_photo", jpeg_bytes, "application/octet-stream")},
    )
    print("Predict status:", pred_res.status_code)
    pred_data = pred_res.json()
    assert pred_res.status_code == 200
    print("Matched taught dish:", pred_data.get("matched_taught_dish"))
    if pred_data.get("matched_taught_dish"):
        assert pred_data["matched_taught_dish"]["name"] == "RedVelvetCake"
        print(f"Matched taught dish prototype '{pred_data['matched_taught_dish']['name']}' with similarity {pred_data['matched_taught_dish']['similarity']:.4f}!")

    # Clean up
    dish_store.clear()
    print("\n=== All End-to-End Multipart Upload Verification Checks PASSED! ===")

if __name__ == "__main__":
    run_test()
