"""
backend/tests/test_assistant_api.py
===================================
End-to-end integration tests for Phase 6E Multimodal Food Intelligence Assistant API.
Tests provider status, Gemini/local resolution, conversation memory, and grounding disclaimers.
"""

import unittest
from unittest.mock import patch
from fastapi.testclient import TestClient

from backend.main import app
from backend.services.assistant.provider_factory import AssistantProviderFactory
from backend.services.assistant.gemini_provider import GeminiAssistantProvider


class TestAssistantAPI(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.client = TestClient(app)

    def test_01_assistant_status_endpoint(self):
        """Verifies GET /api/v3/assistant/status returns active provider metadata and capabilities."""
        resp = self.client.get("/api/v3/assistant/status")
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertIn("provider_name", data)
        self.assertIn("capabilities", data)
        self.assertIn("privacy_disclosure", data)
        self.assertIn("external_configured", data)
        self.assertTrue(len(data["capabilities"]) > 0)

    @patch.dict("os.environ", RECIPE_AI_API_KEY="test-only-key")
    def test_02_assistant_gemini_credentials_detection(self):
        """Verifies Gemini provider detects configured API key from RECIPE_AI_API_KEY / GEMINI_API_KEY."""
        gemini = GeminiAssistantProvider()
        self.assertTrue(gemini.is_configured())
        self.assertEqual(gemini.name, "Google Gemini")
        self.assertTrue(gemini.is_external)
        self.assertIn("gemini", gemini.model_name.lower())

    @patch.dict("os.environ", RECIPE_AI_API_KEY="test-only-key", FOODVISION_ASSISTANT_PROVIDER="auto")
    def test_03_assistant_provider_factory_resolution(self):
        """Verifies AssistantProviderFactory resolves Gemini provider when configured."""
        provider = AssistantProviderFactory.get_provider()
        self.assertTrue(provider.is_configured())
        self.assertEqual(provider.name, "Google Gemini")

    def test_04_assistant_chat_endpoint_json(self):
        """Verifies POST /api/v3/assistant/chat processes conversational turns with context."""
        payload = {
            "message": "What is the estimated calorie content of this dish and why is it approximate?",
            "conversation_id": "test_conv_001",
            "context": {
                "dish_name": "Baklava",
                "raw_class": "baklava",
                "dish_confidence": 0.94,
                "calories_kcal": 330.0,
            },
        }
        resp = self.client.post("/api/v3/assistant/chat", json=payload)
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertTrue(data["success"])
        self.assertEqual(data["conversation_id"], "test_conv_001")
        self.assertIsNotNone(data["reply"])
        self.assertGreater(len(data["reply"]), 10)
        self.assertIn("provider_metadata", data)
        self.assertIn("disclaimers", data)

    def test_05_assistant_reset_endpoint(self):
        """Verifies POST /api/v3/assistant/reset clears conversation history successfully."""
        resp = self.client.post("/api/v3/assistant/reset", json={
            "conversation_id": "test_conv_001",
        })
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertTrue(data["success"])
        self.assertEqual(data["conversation_id"], "test_conv_001")


if __name__ == "__main__":
    unittest.main()
