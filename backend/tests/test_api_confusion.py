"""
backend/tests/test_api_confusion.py
===================================
Tests for GET /api/confusion endpoint using standard unittest.
"""

from pathlib import Path
import sys
import unittest

# Ensure project root is in sys.path
_HERE = Path(__file__).resolve().parent
_BACKEND_DIR = _HERE.parent
_ROOT_DIR = _BACKEND_DIR.parent
if str(_ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(_ROOT_DIR))

from starlette.testclient import TestClient
from backend.main import app


class TestApiConfusion(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.client = TestClient(app)

    def test_get_confusion_endpoint(self):
        response = self.client.get("/api/confusion")
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertIn("available", data)
        self.assertIsInstance(data["available"], bool)
        self.assertIn("message", data)

        if data["available"]:
            self.assertIn("classes", data)
            self.assertEqual(len(data["classes"]), 101)
            self.assertIn("counts", data)
            self.assertEqual(len(data["counts"]), 101)
            self.assertIn("order_by_confusion", data)
            self.assertIn("order_by_recall", data)
            self.assertIn("metadata", data)
            self.assertEqual(data["metadata"]["n"], 25250)
        else:
            self.assertIsNone(data["classes"])
            self.assertTrue("not measured yet" in data["message"].lower())


if __name__ == "__main__":
    unittest.main()
