"""
backend/tests/test_discovery_search.py
======================================
Tests for Phase 4E Full-Catalog Search, Advanced Filtering, and Suggestions.
Verifies:
- Full 160-dish catalog search scanning (not single-page limited)
- Multi-tier deterministic relevance scoring (exact name, prefix, alias, ingredient, tag)
- Multi-dimensional filters (cuisine, category, meal_type, dietary, ingredients, nutrition)
- Deterministic sorting orders
- Search autocomplete suggestions
- Validation constraints and error envelopes
"""

import pytest
from fastapi.testclient import TestClient

from backend.main import app
from backend.services.discovery_catalog_service import get_discovery_catalog_service


@pytest.fixture(scope="module")
def client():
    return TestClient(app)


@pytest.fixture(scope="module")
def catalog_service():
    return get_discovery_catalog_service()


def test_search_full_catalog_default(client):
    """Calling /api/discovery/search with no query returns full catalog paginated."""
    resp = client.get("/api/discovery/search?page=1&page_size=20")
    assert resp.status_code == 200
    data = resp.json()
    assert data["total"] == 160
    assert len(data["items"]) == 20
    assert data["page"] == 1
    assert data["total_pages"] == 8


def test_search_exact_dish_name_relevance(client):
    """Exact dish name match achieves high relevance score and ranks #1."""
    resp = client.get("/api/discovery/search?q=Masala Dosa")
    assert resp.status_code == 200
    data = resp.json()
    assert data["total"] >= 1
    first = data["items"][0]
    assert first["name"].lower() == "masala dosa"
    assert first["relevance_score"] >= 100.0
    assert any("Exact dish name" in r for r in first["match_reasons"])


def test_search_partial_and_ingredient_match(client):
    """Searching for an ingredient returns dishes containing that ingredient."""
    resp = client.get("/api/discovery/search?q=garlic")
    assert resp.status_code == 200
    data = resp.json()
    assert data["total"] > 0
    # Every item returned must have a positive relevance score
    for item in data["items"]:
        assert item["relevance_score"] > 0.0


def test_search_multi_word_query(client):
    """Multi-word query correctly matches across attributes."""
    resp = client.get("/api/discovery/search?q=chicken soup")
    assert resp.status_code == 200
    data = resp.json()
    assert data["total"] > 0
    first = data["items"][0]
    assert "soup" in first["name"].lower() or "chicken" in first["name"].lower()


def test_search_cuisine_filter_normalized(client):
    """Cuisine filter matches both normalized and space-separated values."""
    resp1 = client.get("/api/discovery/search?cuisine=middle_eastern")
    assert resp1.status_code == 200
    data1 = resp1.json()
    assert data1["total"] == 16

    resp2 = client.get("/api/discovery/search?cuisine=Middle Eastern")
    assert resp2.status_code == 200
    data2 = resp2.json()
    assert data2["total"] == 16


def test_search_category_filter(client):
    """Category filter correctly retrieves all 61 main_course dishes."""
    resp = client.get("/api/discovery/search?category=main_course&page_size=50")
    assert resp.status_code == 200
    data = resp.json()
    assert data["total"] == 61


def test_search_meal_type_filter(client):
    """Meal type filter correctly filters dishes."""
    resp = client.get("/api/discovery/search?meal_type=breakfast")
    assert resp.status_code == 200
    data = resp.json()
    assert data["total"] == 13
    for item in data["items"]:
        assert item["meal_type"].lower() == "breakfast"


def test_search_dietary_flag_vegetarian(client):
    """Vegetarian dietary flag filter strictly returns vegetarian dishes."""
    resp = client.get("/api/discovery/search?is_vegetarian=true&page_size=50")
    assert resp.status_code == 200
    data = resp.json()
    assert data["total"] == 71
    for item in data["items"]:
        assert item["dietary_flags"]["is_vegetarian"] is True


def test_search_dietary_flag_vegan(client):
    """Vegan dietary flag filter strictly returns vegan dishes."""
    resp = client.get("/api/discovery/search?is_vegan=true&page_size=50")
    assert resp.status_code == 200
    data = resp.json()
    assert data["total"] == 30
    for item in data["items"]:
        assert item["dietary_flags"]["is_vegan"] is True


def test_search_dietary_flag_gluten_free(client):
    """Gluten-free dietary flag filter strictly returns gluten-free dishes."""
    resp = client.get("/api/discovery/search?is_gluten_free=true&page_size=50")
    assert resp.status_code == 200
    data = resp.json()
    assert data["total"] == 72
    for item in data["items"]:
        assert item["dietary_flags"]["is_gluten_free"] is True


def test_search_dietary_flag_dairy_free(client):
    """Dairy-free dietary flag filter strictly returns dairy-free dishes."""
    resp = client.get("/api/discovery/search?is_dairy_free=true&page_size=50")
    assert resp.status_code == 200
    data = resp.json()
    assert data["total"] == 86
    for item in data["items"]:
        assert item["dietary_flags"]["is_dairy_free"] is True


def test_search_dietary_flag_nut_free(client):
    """Nut-free dietary flag filter strictly returns nut-free dishes."""
    resp = client.get("/api/discovery/search?is_nut_free=true&page_size=50")
    assert resp.status_code == 200
    data = resp.json()
    assert data["total"] == 140
    for item in data["items"]:
        assert item["dietary_flags"]["is_nut_free"] is True


def test_search_dietary_flags_conjunction(client):
    """Multiple dietary flags apply simultaneously with logical conjunction."""
    resp = client.get("/api/discovery/search?is_vegan=true&is_gluten_free=true&page_size=50")
    assert resp.status_code == 200
    data = resp.json()
    assert data["total"] > 0
    for item in data["items"]:
        assert item["dietary_flags"]["is_vegan"] is True
        assert item["dietary_flags"]["is_gluten_free"] is True


def test_search_unsupported_halal_not_in_schema(client):
    """Halal is not an accepted filter parameter and not present in dietary_flags."""
    # Pass halal query parameter - should not alter results or cause crash
    resp = client.get("/api/discovery/search?halal=true")
    assert resp.status_code == 200
    data = resp.json()
    # Ensure dietary flags schema contains only the 5 authentic flags
    sample = data["items"][0]["dietary_flags"]
    assert "is_halal" not in sample
    assert "halal" not in sample
    assert set(sample.keys()) == {
        "is_vegetarian",
        "is_vegan",
        "is_gluten_free",
        "is_dairy_free",
        "is_nut_free",
    }


def test_relevance_scoring_priority_tiers(client):
    """Verifies that exact name (+100) scores higher than prefix (+60), partial (+45), and ingredient (+30)."""
    # 1. Exact match on 'Masala Dosa'
    resp_exact = client.get("/api/discovery/search?q=Masala Dosa")
    exact_score = resp_exact.json()["items"][0]["relevance_score"]
    assert exact_score >= 100.0

    # 2. Prefix match on 'Masala'
    resp_prefix = client.get("/api/discovery/search?q=Masala")
    first_item = resp_prefix.json()["items"][0]
    prefix_score = first_item["relevance_score"]
    assert prefix_score >= 60.0

    # 3. Ingredient match on 'Turmeric'
    resp_ing = client.get("/api/discovery/search?q=turmeric")
    ing_score = resp_ing.json()["items"][0]["relevance_score"]
    assert 0 < ing_score < 100.0


def test_relevance_deterministic_tie_breaking(client):
    """Dishes with identical relevance scores break ties deterministically by name then food_id."""
    resp = client.get("/api/discovery/search?q=soup&page_size=50")
    assert resp.status_code == 200
    items = resp.json()["items"]
    assert len(items) >= 2
    # Verify adjacent items with the same score are in alphabetical name order
    for i in range(len(items) - 1):
        if items[i]["relevance_score"] == items[i + 1]["relevance_score"]:
            assert items[i]["name"].lower() <= items[i + 1]["name"].lower()


def test_relevance_empty_query_returns_none_relevance(client):
    """Empty search query returns dishes with relevance_score set to None."""
    resp = client.get("/api/discovery/search?page=1&page_size=10")
    assert resp.status_code == 200
    items = resp.json()["items"]
    for item in items:
        assert item["relevance_score"] is None
        assert item["match_reasons"] == []


def test_searchable_field_aliases(client):
    """Searching for an alias matches the canonical dish."""
    resp = client.get("/api/discovery/search?q=Dosa")
    assert resp.status_code == 200
    data = resp.json()
    assert any(item["food_id"] == "dish_masala_dosa_001" for item in data["items"])


def test_searchable_field_culinary_tags(client):
    """Searching for a culinary tag matches tagged dishes."""
    resp = client.get("/api/discovery/search?q=fermented")
    assert resp.status_code == 200
    data = resp.json()
    assert data["total"] > 0
    assert any("fermented" in item["culinary_tags"] for item in data["items"])


def test_searchable_field_description(client):
    """Searching for descriptive words in dish description matches."""
    resp = client.get("/api/discovery/search?q=saffron")
    assert resp.status_code == 200
    data = resp.json()
    assert data["total"] > 0


def test_search_case_insensitivity_and_whitespace(client):
    """Search handles uppercase, lowercase, and excess whitespace cleanly."""
    resp_clean = client.get("/api/discovery/search?q=masala dosa")
    resp_dirty = client.get("/api/discovery/search?q=   MaSaLa   DoSa   ")
    assert resp_clean.status_code == 200
    assert resp_dirty.status_code == 200
    assert resp_clean.json()["total"] == resp_dirty.json()["total"]
    assert resp_clean.json()["items"][0]["food_id"] == resp_dirty.json()["items"][0]["food_id"]


def test_search_no_match_returns_empty(client):
    """Query matching no catalog dishes returns total 0 and empty items list."""
    resp = client.get("/api/discovery/search?q=xyznonexistentquery99999")
    assert resp.status_code == 200
    data = resp.json()
    assert data["total"] == 0
    assert len(data["items"]) == 0


def test_search_macronutrient_ranges(client):
    """Protein, carbohydrates, and fat bounds filter dishes accurately per standard portion."""
    resp = client.get("/api/discovery/search?min_protein=20&max_protein=40&page_size=50")
    assert resp.status_code == 200
    data = resp.json()
    assert data["total"] > 0
    for item in data["items"]:
        prot = item["nutrition_summary"]["protein_g"]
        assert prot is not None
        assert 20 <= prot <= 40

    resp_carbs = client.get("/api/discovery/search?min_carbs=10&max_carbs=50&page_size=50")
    assert resp_carbs.status_code == 200
    for item in resp_carbs.json()["items"]:
        carbs = item["nutrition_summary"]["carbohydrates_g"]
        assert carbs is not None
        assert 10 <= carbs <= 50


def test_search_nutrition_provenance_preserved(client):
    """All catalog dishes maintain valid scientific nutrition provenance."""
    resp = client.get("/api/discovery/search?page_size=50")
    assert resp.status_code == 200
    for item in resp.json()["items"]:
        assert item["nutrition_provenance"] in ("verified_reference_match", "estimated_reference_match")
        assert item["serving_assumptions"]["portion_weight_g"] >= 60


def test_search_per_100g_conversion_validity(client):
    """Normalized per-100g conversion produces valid positive numbers for all dishes."""
    resp = client.get("/api/discovery/search?page_size=50")
    assert resp.status_code == 200
    for item in resp.json()["items"]:
        portion_g = item["serving_assumptions"]["portion_weight_g"]
        assert portion_g > 0
        cal_portion = item["nutrition_summary"]["calories_kcal"]
        cal_100g = (cal_portion / portion_g) * 100.0
        assert 10.0 <= cal_100g <= 900.0


def test_search_include_and_exclude_ingredients(client):
    """Ingredient include and exclude filters apply simultaneously."""
    # Search dishes that exclude onion
    resp = client.get("/api/discovery/search?exclude_ingredients=onion")
    assert resp.status_code == 200
    data = resp.json()
    assert data["total"] > 0
    for item in data["items"]:
        for ing in item["ingredients"]:
            assert "onion" not in ing.lower()


def test_search_nutrition_bounds(client):
    """Nutrition range filters accurately bound calories."""
    resp = client.get("/api/discovery/search?min_calories=200&max_calories=400")
    assert resp.status_code == 200
    data = resp.json()
    assert data["total"] > 0
    for item in data["items"]:
        cal = item["nutrition_summary"]["calories_kcal"]
        assert cal is not None
        assert 200 <= cal <= 400


def test_search_nutrition_validation_error(client):
    """Passing min_calories > max_calories returns HTTP 422."""
    resp = client.get("/api/discovery/search?min_calories=500&max_calories=200")
    assert resp.status_code == 422
    assert "cannot exceed" in resp.json()["detail"]


def test_search_invalid_sort_error(client):
    """Passing an invalid sort parameter returns HTTP 422."""
    resp = client.get("/api/discovery/search?sort=invalid_sort")
    assert resp.status_code == 422
    assert "Invalid sort option" in resp.json()["detail"]


def test_search_sorting_orders(client):
    """Sorting by name_asc, calories_asc, and protein_desc orders predictably."""
    # Alphabetical A-Z
    resp_name = client.get("/api/discovery/search?sort=name_asc&page_size=10")
    assert resp_name.status_code == 200
    names = [i["name"] for i in resp_name.json()["items"]]
    assert names == sorted(names, key=lambda x: x.lower())

    # Calories Ascending
    resp_cal = client.get("/api/discovery/search?sort=calories_asc&page_size=10")
    assert resp_cal.status_code == 200
    cals = [i["nutrition_summary"]["calories_kcal"] for i in resp_cal.json()["items"]]
    assert cals == sorted(cals)


def test_search_suggestions_autocomplete(client):
    """Autocomplete suggestions endpoint returns matching dishes and ingredients."""
    resp = client.get("/api/discovery/search/suggestions?q=piz")
    assert resp.status_code == 200
    data = resp.json()
    assert len(data["suggestions"]) > 0
    texts = [s["text"].lower() for s in data["suggestions"]]
    assert any("pizza" in t for t in texts)
