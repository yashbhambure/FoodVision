"""Regression checks for the production UI and its API contracts."""

from fastapi import FastAPI
from fastapi.testclient import TestClient

from backend import main
from backend.dish_store import DishStore
from backend.schemas.assistant_v3 import AssistantContextInput
from backend.services.assistant.context_builder import AssistantContextBuilder
from backend.services.ingredient_intelligence_service import ingredient_intelligence_service


def test_dish_export_route_precedes_dish_id(monkeypatch, tmp_path):
    monkeypatch.setattr(main, "dish_store", DishStore(data_path=tmp_path / "dishes.json"))
    monkeypatch.setattr(main.engine, "checkpoint_sha256", "a" * 64)
    response = TestClient(main.app).get("/api/dishes/export")
    assert response.status_code == 200
    assert response.json()["dishes"] == []


def test_nested_next_segments_are_served(tmp_path):
    segment = tmp_path / "settings" / "privacy" / "__next.settings" / "privacy" / "__PAGE__.txt"
    segment.parent.mkdir(parents=True)
    segment.write_text("fixture")
    app = FastAPI()
    app.mount("/", main.FrontendFiles(directory=str(tmp_path), html=True))
    client = TestClient(app)
    assert client.get("/settings/privacy/__next.settings.privacy.__PAGE__.txt").text == "fixture"
    assert client.get("/settings/privacy/__next.unknown.__PAGE__.txt").status_code == 404


def test_catalog_recipe_reference():
    recipe = ingredient_intelligence_service.get_recipe("dish_margherita_pizza_017")
    assert recipe.dish_id == "pizza"
    assert recipe.canonical_ingredients
    assert "General recipe" in recipe.notes
    assert ingredient_intelligence_service.get_recipe("dish_unknown_999") is None


def test_assistant_resolves_one_named_food():
    context = AssistantContextBuilder.build_context(message="How much protein is in pizza?")
    assert context.raw_class == "pizza" and context.protein_g > 0
    assert context.portion_mass_g > 0
    assert not context.portion_is_user_confirmed
    ambiguous = AssistantContextBuilder.build_context(message="Compare pizza and sushi")
    assert ambiguous.raw_class is None


def test_assistant_respects_weight_and_confidence():
    def context(weight, confidence):
        return AssistantContextBuilder.build_context(AssistantContextInput(
            raw_class="pizza", portion_mass_g=weight, dish_confidence=confidence
        ))
    assert context(100, 0.9).calories_kcal * 2 == context(200, 0.9).calories_kcal
    assert context(100, 0.2).calories_kcal is None
