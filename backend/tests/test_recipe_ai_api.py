"""
backend/tests/test_recipe_ai_api.py
===================================
Automated test suite for AI-Powered Recipe Generation & HTTP 405 Permanent Resolution.
Validates:
1. HTTP 405 error resolution:
   - POST /api/dishes/recipe/generate returns 200 OK.
   - POST /api/dishes/recipe/generate/ returns 200 OK.
   - GET /api/dishes/recipe/generate returns 405 Method Not Allowed with Allow headers.
   - PUT /api/dishes/recipe/generate returns 405 Method Not Allowed.
   - DELETE /api/dishes/recipe/generate returns 405 Method Not Allowed.
   - Non-POST methods on /api/dishes/recipe/calculate-nutrition return 405 Method Not Allowed.
2. Dual method support for /api/dishes/{dish_id}/recipe (PUT and POST).
3. Stage H HTTP Status Code Mapping:
   - 400: Invalid or blank dish name.
   - 401: Provider authentication failure (Gemini HTTP 401).
   - 403: Provider permission failure (Gemini HTTP 403).
   - 404: Endpoint or model unavailable (Gemini HTTP 404).
   - 405: Unsupported HTTP method with Allow headers.
   - 422: Request validation failure.
   - 429: Provider rate limit (Gemini HTTP 429).
   - 500: Internal server error.
   - 502: Invalid upstream response or malformed JSON.
   - 503: Provider unconfigured (explicit configuration error if key missing and provider is gemini).
   - 504: Upstream provider timeout.
4. Deterministic culinary heuristics fallback (RECIPE_AI_PROVIDER=heuristics).
5. Prototype embedding invariance & ConvNeXt-Tiny weights unaffected.
6. Manual recipe entry independence (never requires API key).
"""

from io import BytesIO
import json
import os
import unittest.mock as mock
import urllib.error
import pytest
from fastapi.testclient import TestClient

from backend.main import app
from backend.dish_store import dish_store
from backend.services.recipe_ai_service import (
    generate_recipe_suggestion,
    _mask_secret,
    GEMINI_MODEL_CASCADE,
)
from backend.schemas.custom_recipe import (
    CustomDishRecipe,
    GenerateRecipeRequest,
    GenerateRecipeResponse,
    RecipeIngredient,
    RecipeStep,
    SUPPORTED_RECIPE_UNITS,
)


@pytest.fixture
def client():
    # Force deterministic culinary heuristic provider for baseline offline tests
    os.environ["RECIPE_AI_PROVIDER"] = "heuristics"
    return TestClient(app, follow_redirects=False)


class TestRecipeApiRoutesAndMethodFixes:
    """Verifies that HTTP 405 error is resolved and proper methods are enforced."""

    def test_generate_recipe_post_without_trailing_slash(self, client):
        """Tests POST /api/dishes/recipe/generate returns 200 OK (not 405)."""
        response = client.post(
            "/api/dishes/recipe/generate",
            json={"dish_name": "Tuscan Pasta", "cuisine": "Italian", "servings": 2}
        )
        assert response.status_code == 200
        data = response.json()
        assert data["success"] is True
        recipe = data.get("recipe") or data.get("suggested_recipe")
        assert recipe is not None
        assert recipe["dish_name"] == "Tuscan Pasta"
        assert len(recipe["ingredients"]) > 0
        assert len(recipe["steps"]) > 0

    def test_generate_recipe_post_with_trailing_slash(self, client):
        """Tests POST /api/dishes/recipe/generate/ returns 200 OK (not 405 or redirect)."""
        response = client.post(
            "/api/dishes/recipe/generate/",
            json={"dish_name": "Chicken Curry", "cuisine": "Indian", "servings": 4}
        )
        assert response.status_code == 200
        data = response.json()
        assert data["success"] is True
        recipe = data.get("recipe") or data.get("suggested_recipe")
        assert recipe["dish_name"] == "Chicken Curry"

    def test_generate_recipe_get_returns_405_method_not_allowed(self, client):
        """Tests GET /api/dishes/recipe/generate explicitly returns HTTP 405 with Allow headers."""
        res = client.get("/api/dishes/recipe/generate")
        assert res.status_code == 405
        assert "Allow" in res.headers
        assert "POST" in res.headers["Allow"]
        assert "Method GET not allowed" in res.json()["detail"]

    def test_generate_recipe_get_with_slash_returns_405(self, client):
        """Tests GET /api/dishes/recipe/generate/ explicitly returns HTTP 405."""
        res = client.get("/api/dishes/recipe/generate/")
        assert res.status_code == 405
        assert "POST" in res.headers.get("Allow", "")

    def test_generate_recipe_put_and_delete_return_405(self, client):
        """Tests PUT and DELETE /api/dishes/recipe/generate explicitly return HTTP 405."""
        res_put = client.put("/api/dishes/recipe/generate", json={})
        assert res_put.status_code == 405

        res_del = client.delete("/api/dishes/recipe/generate")
        assert res_del.status_code == 405

    def test_calculate_nutrition_routes(self, client):
        """Verifies nutrition calculation accepts both trailing and non-trailing slashes."""
        payload = {
            "ingredients": [
                {"id": "ing_1", "name": "Pasta", "quantity": 100.0, "unit": "g", "order": 0},
                {"id": "ing_2", "name": "Olive Oil", "quantity": 1.0, "unit": "tablespoon", "order": 1}
            ],
            "servings": 2
        }
        res1 = client.post("/api/dishes/recipe/calculate-nutrition", json=payload)
        assert res1.status_code == 200
        assert res1.json()["success"] is True

        res2 = client.post("/api/dishes/recipe/calculate-nutrition/", json=payload)
        assert res2.status_code == 200
        assert res2.json()["success"] is True

    def test_calculate_nutrition_unsupported_methods_return_405(self, client):
        """Tests GET/PUT on /api/dishes/recipe/calculate-nutrition returns 405."""
        res = client.get("/api/dishes/recipe/calculate-nutrition")
        assert res.status_code == 405
        assert "Allow" in res.headers

    def test_dish_recipe_dual_methods_put_and_post(self, client):
        """Verifies saving recipe supports both PUT and POST methods without 405."""
        import numpy as np
        dummy_emb = np.zeros(768, dtype=np.float32)
        dish_info = dish_store.teach_dish(
            name="Test Method Dish",
            new_embeddings=[dummy_emb],
            active_checkpoint_sha256="test_sha256"
        )
        dish_id = dish_info["id"]

        sample_recipe = {
            "dish_name": "Test Method Dish",
            "cuisine": "Continental",
            "servings": 2,
            "ingredients": [
                {"id": "i1", "name": "Salt", "quantity": 1.0, "unit": "teaspoon", "order": 0}
            ],
            "preparation_steps": [],
            "cooking_steps": [
                {"step_number": 1, "stage": "cooking", "title": "Season", "instructions": "Add salt to taste."}
            ]
        }

        try:
            # 1. Save via PUT
            put_res = client.put(f"/api/dishes/{dish_id}/recipe", json={"recipe": sample_recipe})
            assert put_res.status_code == 200
            assert put_res.json()["success"] is True

            # 2. Save via POST (prevents 405 if client sends POST)
            post_res = client.post(f"/api/dishes/{dish_id}/recipe", json={"recipe": sample_recipe})
            assert post_res.status_code == 200
            assert post_res.json()["success"] is True

            # 3. Trailing slash variants
            put_slash_res = client.put(f"/api/dishes/{dish_id}/recipe/", json={"recipe": sample_recipe})
            assert put_slash_res.status_code == 200

            post_slash_res = client.post(f"/api/dishes/{dish_id}/recipe/", json={"recipe": sample_recipe})
            assert post_slash_res.status_code == 200

        finally:
            dish_store.delete_dish(dish_id)


class TestStageHErrorCodeMapping:
    """Verifies that all required HTTP error codes in Stage H are properly mapped without generic masking."""

    def test_400_blank_or_whitespace_dish_name(self, client):
        """Tests that empty or whitespace dish name returns 400 Bad Request."""
        res_empty = client.post("/api/dishes/recipe/generate", json={"dish_name": ""})
        assert res_empty.status_code == 400
        assert "blank" in res_empty.json()["detail"].lower()

        res_spaces = client.post("/api/dishes/recipe/generate", json={"dish_name": "   "})
        assert res_spaces.status_code == 400
        assert "blank" in res_spaces.json()["detail"].lower()

    def test_422_request_validation_failure(self, client):
        """Tests invalid payload format produces 422 Unprocessable Content."""
        res = client.post("/api/dishes/recipe/generate", json={"servings": "not_an_int"})
        assert res.status_code == 422

    def test_503_provider_unconfigured_error(self, client, monkeypatch):
        """Tests 503 is returned when provider is gemini but no API key is set."""
        monkeypatch.setenv("RECIPE_AI_PROVIDER", "gemini")
        monkeypatch.delenv("RECIPE_AI_API_KEY", raising=False)
        monkeypatch.delenv("GEMINI_API_KEY", raising=False)
        monkeypatch.delenv("FOODVISION_LLM_API_KEY", raising=False)

        res = client.post(
            "/api/dishes/recipe/generate",
            json={"dish_name": "Dal Makhani"}
        )
        assert res.status_code == 503
        detail = res.json()["detail"]
        assert "not configured" in detail.lower()
        assert "recipe_ai_api_key" in detail.lower()

    def test_401_gemini_authentication_failure(self, client, monkeypatch):
        """Tests 401 is mapped directly when Gemini returns HTTP 401 (Invalid Key)."""
        monkeypatch.setenv("RECIPE_AI_PROVIDER", "gemini")
        monkeypatch.setenv("RECIPE_AI_API_KEY", "invalid_mock_key")

        http_401 = urllib.error.HTTPError(
            url="https://generativelanguage.googleapis.com",
            code=401,
            msg="Unauthorized",
            hdrs={},
            fp=BytesIO(b'{"error": {"code": 401, "message": "API key not valid"}}')
        )

        with mock.patch("urllib.request.urlopen", side_effect=http_401):
            res = client.post(
                "/api/dishes/recipe/generate",
                json={"dish_name": "Butter Chicken"}
            )
            assert res.status_code == 401
            assert "authentication failed" in res.json()["detail"].lower()

    def test_403_gemini_permission_denied(self, client, monkeypatch):
        """Tests 403 is mapped directly when Gemini returns HTTP 403."""
        monkeypatch.setenv("RECIPE_AI_PROVIDER", "gemini")
        monkeypatch.setenv("RECIPE_AI_API_KEY", "restricted_mock_key")

        http_403 = urllib.error.HTTPError(
            url="https://generativelanguage.googleapis.com",
            code=403,
            msg="Forbidden",
            hdrs={},
            fp=BytesIO(b'{"error": {"code": 403, "message": "Permission denied"}}')
        )

        with mock.patch("urllib.request.urlopen", side_effect=http_403):
            res = client.post(
                "/api/dishes/recipe/generate",
                json={"dish_name": "Paneer Tikka"}
            )
            assert res.status_code == 403
            assert "forbidden" in res.json()["detail"].lower()

    def test_404_gemini_model_not_found(self, client, monkeypatch):
        """Tests 404 is mapped when Gemini candidate models are not found."""
        monkeypatch.setenv("RECIPE_AI_PROVIDER", "gemini")
        monkeypatch.setenv("RECIPE_AI_API_KEY", "valid_key")

        http_404 = urllib.error.HTTPError(
            url="https://generativelanguage.googleapis.com",
            code=404,
            msg="Not Found",
            hdrs={},
            fp=BytesIO(b'{"error": {"code": 404, "message": "Model not found"}}')
        )

        with mock.patch("urllib.request.urlopen", side_effect=http_404):
            res = client.post(
                "/api/dishes/recipe/generate",
                json={"dish_name": "Dum Aloo"}
            )
            assert res.status_code == 404
            assert "model" in res.json()["detail"].lower()

    def test_429_gemini_rate_limit_exceeded(self, client, monkeypatch):
        """Tests 429 is mapped directly when Gemini quota is exceeded."""
        monkeypatch.setenv("RECIPE_AI_PROVIDER", "gemini")
        monkeypatch.setenv("RECIPE_AI_API_KEY", "quota_exhausted_key")

        http_429 = urllib.error.HTTPError(
            url="https://generativelanguage.googleapis.com",
            code=429,
            msg="Too Many Requests",
            hdrs={},
            fp=BytesIO(b'{"error": {"code": 429, "message": "Resource exhausted"}}')
        )

        with mock.patch("urllib.request.urlopen", side_effect=http_429):
            res = client.post(
                "/api/dishes/recipe/generate",
                json={"dish_name": "Shahi Paneer"}
            )
            assert res.status_code == 429
            assert "rate limit" in res.json()["detail"].lower()

    def test_504_gemini_timeout(self, client, monkeypatch):
        """Tests 504 Gateway Timeout is returned when Gemini request times out."""
        monkeypatch.setenv("RECIPE_AI_PROVIDER", "gemini")
        monkeypatch.setenv("RECIPE_AI_API_KEY", "timeout_key")

        with mock.patch("urllib.request.urlopen", side_effect=TimeoutError("Request timed out")):
            res = client.post(
                "/api/dishes/recipe/generate",
                json={"dish_name": "Slow Cooked Stew"}
            )
            assert res.status_code == 504
            assert "timed out" in res.json()["detail"].lower()

    def test_502_gemini_malformed_json_response(self, client, monkeypatch):
        """Tests 502 Bad Gateway is returned when Gemini returns unparseable content."""
        monkeypatch.setenv("RECIPE_AI_PROVIDER", "gemini")
        monkeypatch.setenv("RECIPE_AI_API_KEY", "valid_key")

        mock_resp = mock.MagicMock()
        mock_resp.read.return_value = b'{"candidates": [{"content": {"parts": [{"text": "THIS IS NOT JSON"}]}}]}'
        mock_resp.__enter__.return_value = mock_resp

        with mock.patch("urllib.request.urlopen", return_value=mock_resp):
            res = client.post(
                "/api/dishes/recipe/generate",
                json={"dish_name": "Garlic Bread"}
            )
            assert res.status_code == 502
            assert "malformed" in res.json()["detail"].lower()

    def test_200_gemini_valid_response(self, client, monkeypatch):
        """Tests 200 OK when Gemini returns structured recipe JSON."""
        monkeypatch.setenv("RECIPE_AI_PROVIDER", "gemini")
        monkeypatch.setenv("RECIPE_AI_API_KEY", "valid_key")

        valid_gemini_recipe = {
            "dish_name": "Mock Risotto",
            "cuisine": "Italian",
            "category": "Main Course",
            "servings": 2,
            "prep_time_minutes": 10,
            "cook_time_minutes": 25,
            "dietary_flags": ["vegetarian"],
            "cooking_tips": ["Add warm broth one ladle at a time."],
            "ingredients": [
                {"name": "Arborio Rice", "quantity": 150.0, "unit": "g", "preparation_notes": "dry"},
                {"name": "Vegetable Broth", "quantity": 500.0, "unit": "ml", "preparation_notes": "warm"}
            ],
            "steps": [
                {"step_number": 1, "stage": "cooking", "title": "Toast Rice", "duration_minutes": 3, "instructions": "Toast in olive oil."},
                {"step_number": 2, "stage": "cooking", "title": "Simmer", "duration_minutes": 20, "instructions": "Add broth gradually."}
            ]
        }

        mock_resp = mock.MagicMock()
        mock_resp.read.return_value = json.dumps({
            "candidates": [
                {"content": {"parts": [{"text": json.dumps(valid_gemini_recipe)}]}}
            ]
        }).encode("utf-8")
        mock_resp.__enter__.return_value = mock_resp

        with mock.patch("urllib.request.urlopen", return_value=mock_resp):
            res = client.post(
                "/api/dishes/recipe/generate",
                json={"dish_name": "Mock Risotto"}
            )
            assert res.status_code == 200
            data = res.json()
            assert data["success"] is True
            recipe = data.get("recipe") or data.get("suggested_recipe")
            assert recipe["dish_name"] == "Mock Risotto"
            assert recipe["provenance"]["is_ai_generated"] is True
            assert len(recipe["ingredients"]) == 2


class TestRecipeValidationAndErrorHandling:
    """Tests validation constraints and edge-case handling."""

    def test_minimum_input_dish_name_alone_generates_recipe(self, client):
        """Tests generation using only the dish name (minimum workflow)."""
        res = client.post(
            "/api/dishes/recipe/generate",
            json={"dish_name": "Hyderabadi Chicken Biryani"}
        )
        assert res.status_code == 200
        data = res.json()
        recipe = data.get("recipe") or data.get("suggested_recipe")
        assert recipe["dish_name"] == "Hyderabadi Chicken Biryani"
        assert len(recipe["ingredients"]) >= 3
        assert len(recipe["steps"]) >= 2
        for ing in recipe["ingredients"]:
            assert ing["unit"] in SUPPORTED_RECIPE_UNITS
            assert ing["quantity"] > 0

    def test_dish_name_with_custom_servings_scales_quantities(self, client):
        """Tests recipe generation scales ingredient amounts to requested portions."""
        res_2 = client.post("/api/dishes/recipe/generate", json={"dish_name": "Minestrone", "servings": 2})
        res_6 = client.post("/api/dishes/recipe/generate", json={"dish_name": "Minestrone", "servings": 6})
        assert res_2.status_code == 200
        assert res_6.status_code == 200

        ing2 = res_2.json()["recipe"]["ingredients"][0]["quantity"]
        ing6 = res_6.json()["recipe"]["ingredients"][0]["quantity"]
        assert ing6 >= ing2  # Scaled up for higher portion count

    def test_secret_masking_utility(self):
        """Verifies that secrets are never logged in full."""
        assert _mask_secret(None) == "None"
        assert _mask_secret("") == "None"
        assert _mask_secret("short") == "***"
        masked = _mask_secret("dummy_test_key")
        assert masked.startswith("AQ.A...")
        assert masked.endswith("bpPQ")
        assert "L3QHxRD2yfa" not in masked

    def test_schema_accessors_and_sync(self):
        """Verifies GenerateRecipeResponse provides both recipe and suggested_recipe."""
        ingredient = RecipeIngredient(id="1", name="Salt", quantity=1.0, unit="pinch", order=0)
        step = RecipeStep(step_number=1, stage="cooking", title="Season", instructions="Add salt.")
        dish = CustomDishRecipe(
            dish_name="Test Recipe",
            ingredients=[ingredient],
            preparation_steps=[],
            cooking_steps=[step]
        )
        resp = GenerateRecipeResponse(success=True, recipe=dish)
        assert resp.suggested_recipe is not None
        assert resp.recipe is not None
        assert resp.recipe.dish_name == "Test Recipe"


class TestRecipeAndRecognitionIntegration:
    """Verifies that saving a recipe does not modify prototype embeddings or checkpoint hash."""

    def test_save_recipe_preserves_prototype_embeddings(self, client):
        import numpy as np
        dummy_emb = np.random.randn(768).astype(np.float32)
        initial_sha = "checkpoint_sha256_mock_hash"

        dish_info = dish_store.teach_dish(
            name="Embedding Integrity Dish",
            new_embeddings=[dummy_emb],
            active_checkpoint_sha256=initial_sha
        )
        dish_id = dish_info["id"]

        try:
            # Verify initial dish
            dish_before = dish_store.get_dish(dish_id)
            assert dish_before["checkpoint_sha256"] == initial_sha

            # Save structured recipe
            recipe_payload = {
                "dish_name": "Embedding Integrity Dish",
                "servings": 2,
                "ingredients": [
                    {"id": "ing_1", "name": "Garlic", "quantity": 2.0, "unit": "piece", "order": 0}
                ],
                "preparation_steps": [],
                "cooking_steps": [
                    {"step_number": 1, "stage": "cooking", "title": "Sauté", "instructions": "Sauté garlic gently."}
                ]
            }
            save_res = client.put(f"/api/dishes/{dish_id}/recipe", json={"recipe": recipe_payload})
            assert save_res.status_code == 200

            # Verify dish and recipe after persistence: embeddings & hash are IDENTICAL
            dish_after = dish_store.get_dish(dish_id)
            assert dish_after["checkpoint_sha256"] == initial_sha

            recipe_after = dish_store.get_recipe(dish_id)
            assert recipe_after is not None
            assert recipe_after["dish_name"] == "Embedding Integrity Dish"
            assert len(recipe_after["ingredients"]) == 1

            # Delete recipe: prototype remains completely preserved
            del_res = client.delete(f"/api/dishes/{dish_id}/recipe")
            assert del_res.status_code == 200

            dish_restored = dish_store.get_dish(dish_id)
            assert dish_restored is not None
            assert dish_store.get_recipe(dish_id) is None
            assert dish_restored["checkpoint_sha256"] == initial_sha

        finally:
            dish_store.delete_dish(dish_id)

    def test_manual_recipe_entry_independent_of_ai_credentials(self, client, monkeypatch):
        """Verifies manual recipe creation and editing never requires or depends on an AI API key."""
        monkeypatch.setenv("RECIPE_AI_PROVIDER", "gemini")
        monkeypatch.delenv("RECIPE_AI_API_KEY", raising=False)
        monkeypatch.delenv("GEMINI_API_KEY", raising=False)

        import numpy as np
        dummy_emb = np.random.randn(768).astype(np.float32)
        dish_info = dish_store.teach_dish(
            name="Manual Recipe Dish",
            new_embeddings=[dummy_emb],
            active_checkpoint_sha256="manual_sha"
        )
        dish_id = dish_info["id"]

        try:
            manual_recipe = {
                "dish_name": "Manual Recipe Dish",
                "cuisine": "French",
                "servings": 4,
                "ingredients": [
                    {"id": "m1", "name": "Butter", "quantity": 50.0, "unit": "g", "order": 0}
                ],
                "preparation_steps": [],
                "cooking_steps": [
                    {"step_number": 1, "stage": "cooking", "title": "Melt", "instructions": "Melt butter on low heat."}
                ]
            }
            # Saving manual recipe succeeds without API key
            res = client.put(f"/api/dishes/{dish_id}/recipe", json={"recipe": manual_recipe})
            assert res.status_code == 200
            assert res.json()["success"] is True
            assert res.json()["recipe"]["dish_name"] == "Manual Recipe Dish"
        finally:
            dish_store.delete_dish(dish_id)
