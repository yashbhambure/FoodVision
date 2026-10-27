"""
test_backend_api.py
===================
Automated tests for FastAPI endpoints in backend/main.py.
Validates health, model-info, benchmarks, prediction contract,
low-confidence calorie suppression, TTA parameter, and error handling.
"""

import io
import os
import unittest
from pathlib import Path
from PIL import Image
from starlette.testclient import TestClient

from backend.main import app
from backend.inference import engine

_ROOT = Path(__file__).resolve().parent.parent.parent  # project root
_PIZZA_PATH = _ROOT / "data" / "food-101" / "food-101" / "images" / "pizza" / "1001116.jpg"


class TestBackendAPI(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        # Initialize engine and TestClient
        engine.load()
        cls.client = TestClient(app)
        cls.pizza_path = str(_PIZZA_PATH)

    def test_01_health_endpoint(self):
        resp = self.client.get("/api/health")
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertEqual(data["status"], "ok")
        self.assertTrue(data["model_loaded"])
        self.assertEqual(data["num_classes"], 101)
        self.assertTrue(data["tta_supported"])
        self.assertIn("device", data)

    def test_02_model_info_endpoint(self):
        resp = self.client.get("/api/model-info")
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertEqual(data["dataset"], "Food-101")
        self.assertEqual(data["num_classes"], 101)
        self.assertEqual(len(data["classes"]), 101)
        self.assertEqual(data["low_confidence_threshold"], 0.40)
        self.assertEqual(data["input_size"], [224, 224])

    def test_03_benchmarks_endpoint(self):
        resp = self.client.get("/api/benchmarks")
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        metrics_file = os.path.join(os.path.dirname(__file__), "results", "metrics_v2.json")
        if os.path.isfile(metrics_file):
            import json
            with open(metrics_file, "r", encoding="utf-8") as f:
                expected_baseline = json.load(f).get("headline_metrics", {}).get("v1_top1_baseline", {}).get("value")
            self.assertEqual(data["baseline_top1_accuracy"], expected_baseline)
        self.assertEqual(data["official_split_images"], 25250)
        self.assertGreater(len(data["per_class_metrics"]), 0)
        self.assertIn("top_performing_dishes", data)
        self.assertIn("challenging_dishes", data)

    def test_04_predict_valid_image(self):
        if os.path.exists(self.pizza_path):
            with open(self.pizza_path, "rb") as f:
                img_bytes = f.read()
            resp = self.client.post(
                "/api/predict",
                files={"file": ("pizza.jpg", img_bytes, "image/jpeg")},
                data={"use_tta": "false"},
            )
            self.assertEqual(resp.status_code, 200)
            data = resp.json()
            self.assertTrue(data["success"])
            self.assertIn("Pizza", [p["class_name"] for p in data["top_predictions"]])
            self.assertEqual(len(data["top_predictions"]), 5)
            self.assertGreater(data["inference_time_ms"], 0)
            self.assertEqual(data["inference_mode"], "Single-Pass")

            if not data["is_low_confidence"]:
                self.assertIsNotNone(data["calorie_info"])
                self.assertGreater(data["calorie_info"]["calories"], 0)

    def test_05_predict_low_confidence_guardrail(self):
        # Create non-food image that yields low confidence across food classes
        buf = io.BytesIO()
        dark_img = Image.new("RGB", (224, 224), color=(20, 20, 25))
        dark_img.save(buf, format="JPEG")
        buf.seek(0)

        resp = self.client.post(
            "/api/predict",
            files={"file": ("dark.jpg", buf.getvalue(), "image/jpeg")},
            data={"use_tta": "false"},
        )
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertTrue(data["success"])
        if data["is_low_confidence"]:
            # Guardrail must suppress calories completely
            self.assertIsNone(data["calorie_info"])
            self.assertIsNotNone(data["warning"])
            self.assertIn("uncertain", data["warning"].lower())

    def test_06_predict_with_tta(self):
        buf = io.BytesIO()
        test_img = Image.new("RGB", (224, 224), color=(180, 100, 50))
        test_img.save(buf, format="JPEG")
        buf.seek(0)

        resp = self.client.post(
            "/api/predict",
            files={"file": ("dish.jpg", buf.getvalue(), "image/jpeg")},
            data={"use_tta": "true"},
        )
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertEqual(data["inference_mode"], "Test-Time Augmentation (TTA)")
        self.assertEqual(len(data["top_predictions"]), 5)

    def test_07_predict_unsupported_media_type(self):
        resp = self.client.post(
            "/api/predict",
            files={"file": ("doc.pdf", b"%PDF-1.4 dummy", "application/pdf")},
        )
        self.assertEqual(resp.status_code, 415)

    def test_08_predict_empty_file(self):
        resp = self.client.post(
            "/api/predict",
            files={"file": ("empty.jpg", b"", "image/jpeg")},
        )
        self.assertEqual(resp.status_code, 400)

    def test_09_predict_corrupt_image_stream(self):
        resp = self.client.post(
            "/api/predict",
            files={"file": ("corrupt.jpg", b"NOT_A_VALID_JPEG_HEADER_12345", "image/jpeg")},
        )
        self.assertEqual(resp.status_code, 422)

    def test_10_cors_no_wildcard_credentials(self):
        resp = self.client.options(
            "/api/health",
            headers={
                "Origin": "http://localhost:5173",
                "Access-Control-Request-Method": "GET",
            },
        )
        self.assertEqual(resp.status_code, 200)
        allow_origin = resp.headers.get("access-control-allow-origin")
        self.assertNotEqual(allow_origin, "*")
        self.assertEqual(allow_origin, "http://localhost:5173")

    def test_11_predict_file_too_large(self):
        # 16 MB payload
        large_payload = b"x" * (16 * 1024 * 1024)
        resp = self.client.post(
            "/api/predict",
            files={"file": ("huge.jpg", large_payload, "image/jpeg")},
        )
        self.assertEqual(resp.status_code, 413)

    def test_12_health_check_schema_validation(self):
        """Validates that health-check response matches the exact schema expected by React frontend."""
        resp = self.client.get("/api/health")
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        expected_keys = {"status", "model_loaded", "architecture", "num_classes", "tta_supported", "device"}
        self.assertTrue(expected_keys.issubset(data.keys()))
        self.assertIsInstance(data["status"], str)
        self.assertIsInstance(data["model_loaded"], bool)
        self.assertIsInstance(data["architecture"], str)
        self.assertIsInstance(data["num_classes"], int)
        self.assertIsInstance(data["tta_supported"], bool)
        self.assertIsInstance(data["device"], str)

    def test_13_backend_unavailability_simulation(self):
        """Simulates client health check failure when backend is unavailable or not running."""
        import socket
        import urllib.request
        import urllib.error

        # Pick an unused port to simulate an offline backend
        sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        sock.bind(("127.0.0.1", 0))
        unused_port = sock.getsockname()[1]
        sock.close()

        url = f"http://127.0.0.1:{unused_port}/api/health"
        with self.assertRaises(urllib.error.URLError):
            urllib.request.urlopen(url, timeout=0.5)

    def test_14_incorrect_api_configuration(self):
        """Verifies that requests to invalid routes or malformed endpoints return clean 404s."""
        resp = self.client.get("/api/nonexistent_endpoint_xyz")
        self.assertEqual(resp.status_code, 404)

        resp_invalid_method = self.client.put("/api/health")
        self.assertEqual(resp_invalid_method.status_code, 405)

    def test_15_duplicate_startup_prevention(self):
        """Verifies that check_port_conflict accurately flags occupied ports and prevents duplicate startup."""
        import socket
        from backend.server_utils import check_port_conflict, assert_single_server_startup

        # Bind an ephemeral port to simulate an occupied port
        hold_socket = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        hold_socket.bind(("127.0.0.1", 0))
        occupied_port = hold_socket.getsockname()[1]

        try:
            conflict = check_port_conflict("127.0.0.1", occupied_port)
            self.assertIsNotNone(conflict)
            self.assertTrue(conflict["occupied"])
            self.assertEqual(conflict["port"], occupied_port)

            with self.assertRaises(OSError) as ctx:
                assert_single_server_startup("127.0.0.1", occupied_port)
            self.assertEqual(ctx.exception.errno, 10048)
        finally:
            hold_socket.close()

        # After releasing socket, port should be free
        free_conflict = check_port_conflict("127.0.0.1", occupied_port)
        self.assertIsNone(free_conflict)

    def test_16_metrics_endpoint(self):
        """Verifies GET /api/metrics endpoint returns structured metrics schema."""
        resp = self.client.get("/api/metrics")
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertIn("available", data)
        self.assertIsInstance(data["available"], bool)
        if data["available"]:
            self.assertIn("metrics", data)
            self.assertIsInstance(data["metrics"], dict)

    def test_17_model_info_additive_fields(self):
        """Verifies that GET /api/model-info includes real stages and parameter metadata."""
        resp = self.client.get("/api/model-info")
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertIn("parameter_count", data)
        self.assertGreater(data["parameter_count"], 0)
        self.assertIn("checkpoint_file", data)
        self.assertIn("stages", data)
        self.assertIsInstance(data["stages"], list)
        self.assertGreater(len(data["stages"]), 0)
        first_stage = data["stages"][0]
        self.assertIn("output_shape", first_stage)
        self.assertIsInstance(first_stage["output_shape"], list)

    def test_18_confusion_matrix_endpoint(self):
        """Verifies GET /api/confusion-matrix serves image/png from 25,250-image test run."""
        resp = self.client.get("/api/confusion-matrix")
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.headers.get("content-type"), "image/png")
        self.assertGreater(len(resp.content), 1000)


if __name__ == "__main__":
    unittest.main()



