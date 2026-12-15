"""
backend/tests/test_nutrition_history.py
=======================================
Comprehensive test suite for Phase 5E Stage 3: Meal History & Timezone Validation.
Covers all 24 required test cases:
  1. test_empty_history
  2. test_single_date_filter
  3. test_multi_day_date_filter
  4. test_open_start_filter
  5. test_open_end_filter
  6. test_unbounded_filter
  7. test_category_filter_exact
  8. test_category_filter_all
  9. test_search_exact_match
  10. test_search_case_insensitive
  11. test_search_no_match
  12. test_combined_filters
  13. test_pagination_first_page
  14. test_pagination_middle_page
  15. test_pagination_last_page
  16. test_deterministic_ordering
  17. test_timezone_conversion_kolkata
  18. test_timezone_dst_spring_new_york
  19. test_timezone_dst_autumn_new_york
  20. test_invalid_timezone_raises_422
  21. test_invalid_date_range_raises_422
  22. test_invalid_category_raises_422
  23. test_edit_meal_log_recalculates_portions
  24. test_delete_meal_log_affects_only_target
"""

from datetime import datetime
import pytest
from fastapi.testclient import TestClient

from backend.database.connection import DatabaseManager
from backend.database.repository import NutritionRepository
from backend.main import app
from backend.schemas.nutrition_intelligence import (
    LogMealRequest,
)
from backend.services.nutrition_calculator_service import nutrition_calculator_service
from backend.services.user_nutrition_service import (
    UserNutritionService,
    get_user_nutrition_service,
    parse_local_date_bounds_to_utc,
)


@pytest.fixture
def history_setup():
    """Sets up an isolated in-memory DB and UserNutritionService."""
    mem_db = DatabaseManager(db_path=":memory:")
    mem_db.initialize_schema()
    mem_repo = NutritionRepository(db=mem_db)
    service = UserNutritionService(
        repository=mem_repo,
        calculator=nutrition_calculator_service,
    )
    # Initialize profile
    service.get_or_create_profile("default_user")

    app.dependency_overrides[get_user_nutrition_service] = lambda: service

    with TestClient(app) as client:
        yield {
            "client": client,
            "service": service,
            "repo": mem_repo,
            "db": mem_db,
        }

    app.dependency_overrides.clear()
    mem_db.close()


def _seed_sample_meals(service: UserNutritionService):
    """Seeds 6 diverse meal logs across various dates, categories, and catalog dishes."""
    # Day 1: 2026-11-01
    log1 = service.log_meal(LogMealRequest(
        food_id="dish_masala_dosa_001",
        meal_category="breakfast",
        consumed_weight_g=150.0,
        consumed_at="2026-11-01T08:30:00+00:00",
        notes="Crispy breakfast",
    ))
    log2 = service.log_meal(LogMealRequest(
        food_id="dish_butter_chicken_003",
        meal_category="lunch",
        consumed_weight_g=250.0,
        consumed_at="2026-11-01T13:15:00+00:00",
        notes="Sunday lunch",
    ))
    log3 = service.log_meal(LogMealRequest(
        food_id="dish_samosa_004",
        meal_category="snack",
        consumed_weight_g=100.0,
        consumed_at="2026-11-01T17:00:00+00:00",
        notes="Evening chai snack",
    ))

    # Day 2: 2026-11-02
    log4 = service.log_meal(LogMealRequest(
        food_id="dish_masala_dosa_001",
        meal_category="breakfast",
        consumed_weight_g=120.0,
        consumed_at="2026-11-02T09:00:00+00:00",
        notes="Steamed idli substitute",
    ))
    log5 = service.log_meal(LogMealRequest(
        food_id="dish_paneer_tikka_005",
        meal_category="dinner",
        consumed_weight_g=200.0,
        consumed_at="2026-11-02T20:30:00+00:00",
        notes="Dinner with salad",
    ))

    # Day 3: 2026-11-03
    log6 = service.log_meal(LogMealRequest(
        food_id="dish_biryani_002",
        meal_category="lunch",
        consumed_weight_g=300.0,
        consumed_at="2026-11-03T13:45:00+00:00",
        notes="Fragrant rice dish",
    ))
    return [log1, log2, log3, log4, log5, log6]


# ---------------------------------------------------------------------------
# Test Cases 1-6: Query Boundaries & Empty State
# ---------------------------------------------------------------------------

def test_empty_history(history_setup):
    """Test 1: Returns empty list, total_count: 0, has_more: False on empty database."""
    client = history_setup["client"]
    resp = client.get("/api/nutrition/logs/history")
    assert resp.status_code == 200
    data = resp.json()
    assert data["total_count"] == 0
    assert data["items"] == []
    assert data["has_more"] is False
    assert data["limit"] == 50
    assert data["offset"] == 0


def test_single_date_filter(history_setup):
    """Test 2: Single date filter (start_date == end_date) in UTC."""
    service = history_setup["service"]
    client = history_setup["client"]
    _seed_sample_meals(service)

    # In UTC timezone, 2026-11-01 has 3 meals
    resp = client.get("/api/nutrition/logs/history?start_date=2026-11-01&end_date=2026-11-01&timezone=UTC")
    assert resp.status_code == 200
    data = resp.json()
    assert data["total_count"] == 3
    assert len(data["items"]) == 3
    for item in data["items"]:
        assert item["consumed_at"].startswith("2026-11-01")


def test_multi_day_date_filter(history_setup):
    """Test 3: Multi-day date filter across 2 calendar days."""
    service = history_setup["service"]
    client = history_setup["client"]
    _seed_sample_meals(service)

    resp = client.get("/api/nutrition/logs/history?start_date=2026-11-01&end_date=2026-11-02&timezone=UTC")
    assert resp.status_code == 200
    data = resp.json()
    assert data["total_count"] == 5
    assert len(data["items"]) == 5


def test_open_start_filter(history_setup):
    """Test 4: Open start filter (only end_date provided)."""
    service = history_setup["service"]
    client = history_setup["client"]
    _seed_sample_meals(service)

    resp = client.get("/api/nutrition/logs/history?end_date=2026-11-01&timezone=UTC")
    assert resp.status_code == 200
    data = resp.json()
    assert data["total_count"] == 3


def test_open_end_filter(history_setup):
    """Test 5: Open end filter (only start_date provided)."""
    service = history_setup["service"]
    client = history_setup["client"]
    _seed_sample_meals(service)

    resp = client.get("/api/nutrition/logs/history?start_date=2026-11-02&timezone=UTC")
    assert resp.status_code == 200
    data = resp.json()
    # 2026-11-02 (2 meals) + 2026-11-03 (1 meal) = 3 meals
    assert data["total_count"] == 3


def test_unbounded_filter(history_setup):
    """Test 6: Unbounded filter (no start or end date) returns all profile meals."""
    service = history_setup["service"]
    client = history_setup["client"]
    _seed_sample_meals(service)

    resp = client.get("/api/nutrition/logs/history")
    assert resp.status_code == 200
    data = resp.json()
    assert data["total_count"] == 6
    assert len(data["items"]) == 6


# ---------------------------------------------------------------------------
# Test Cases 7-12: Categories, Search & Combined Filters
# ---------------------------------------------------------------------------

def test_category_filter_exact(history_setup):
    """Test 7: Filtering by exact category returns only matching items."""
    service = history_setup["service"]
    client = history_setup["client"]
    _seed_sample_meals(service)

    resp = client.get("/api/nutrition/logs/history?meal_category=breakfast")
    assert resp.status_code == 200
    data = resp.json()
    assert data["total_count"] == 2
    for item in data["items"]:
        assert item["meal_category"] == "breakfast"


def test_category_filter_all(history_setup):
    """Test 8: 'all' category returns all categories without error."""
    service = history_setup["service"]
    client = history_setup["client"]
    _seed_sample_meals(service)

    resp = client.get("/api/nutrition/logs/history?meal_category=all")
    assert resp.status_code == 200
    data = resp.json()
    assert data["total_count"] == 6


def test_search_exact_match(history_setup):
    """Test 9: Exact match on food dish name."""
    service = history_setup["service"]
    client = history_setup["client"]
    _seed_sample_meals(service)

    resp = client.get("/api/nutrition/logs/history?query=Samosa")
    assert resp.status_code == 200
    data = resp.json()
    assert data["total_count"] == 1
    assert data["items"][0]["food_id"] == "dish_samosa_004"


def test_search_case_insensitive(history_setup):
    """Test 10: Case-insensitive substring search."""
    service = history_setup["service"]
    client = history_setup["client"]
    _seed_sample_meals(service)

    # "BUtTeR" should match "Butter Chicken"
    resp = client.get("/api/nutrition/logs/history?query=BUtTeR")
    assert resp.status_code == 200
    data = resp.json()
    assert data["total_count"] == 1
    assert data["items"][0]["food_id"] == "dish_butter_chicken_003"


def test_search_no_match(history_setup):
    """Test 11: Non-matching search query returns empty items."""
    service = history_setup["service"]
    client = history_setup["client"]
    _seed_sample_meals(service)

    resp = client.get("/api/nutrition/logs/history?query=NonExistentPizzaXYZ")
    assert resp.status_code == 200
    data = resp.json()
    assert data["total_count"] == 0
    assert data["items"] == []


def test_combined_filters(history_setup):
    """Test 12: Combined date range + category + search query."""
    service = history_setup["service"]
    client = history_setup["client"]
    _seed_sample_meals(service)

    # 2026-11-01, breakfast, query "dosa"
    resp = client.get("/api/nutrition/logs/history?start_date=2026-11-01&end_date=2026-11-01&meal_category=breakfast&query=dosa&timezone=UTC")
    assert resp.status_code == 200
    data = resp.json()
    assert data["total_count"] == 1
    assert data["items"][0]["food_id"] == "dish_masala_dosa_001"


# ---------------------------------------------------------------------------
# Test Cases 13-16: Pagination & Ordering
# ---------------------------------------------------------------------------

def test_pagination_first_page(history_setup):
    """Test 13: First page pagination limit=2, offset=0."""
    service = history_setup["service"]
    client = history_setup["client"]
    _seed_sample_meals(service)

    resp = client.get("/api/nutrition/logs/history?limit=2&offset=0")
    assert resp.status_code == 200
    data = resp.json()
    assert data["total_count"] == 6
    assert len(data["items"]) == 2
    assert data["has_more"] is True


def test_pagination_middle_page(history_setup):
    """Test 14: Middle page pagination limit=2, offset=2."""
    service = history_setup["service"]
    client = history_setup["client"]
    _seed_sample_meals(service)

    resp = client.get("/api/nutrition/logs/history?limit=2&offset=2")
    assert resp.status_code == 200
    data = resp.json()
    assert data["total_count"] == 6
    assert len(data["items"]) == 2
    assert data["has_more"] is True


def test_pagination_last_page(history_setup):
    """Test 15: Last page pagination limit=2, offset=4."""
    service = history_setup["service"]
    client = history_setup["client"]
    _seed_sample_meals(service)

    resp = client.get("/api/nutrition/logs/history?limit=2&offset=4")
    assert resp.status_code == 200
    data = resp.json()
    assert data["total_count"] == 6
    assert len(data["items"]) == 2
    assert data["has_more"] is False


def test_deterministic_ordering(history_setup):
    """Test 16: Stable descending order by consumed_at DESC, log_id DESC."""
    service = history_setup["service"]
    client = history_setup["client"]
    _seed_sample_meals(service)

    resp = client.get("/api/nutrition/logs/history?limit=10&offset=0")
    assert resp.status_code == 200
    items = resp.json()["items"]
    assert len(items) == 6

    # Verify strictly descending consumed_at
    timestamps = [item["consumed_at"] for item in items]
    assert timestamps == sorted(timestamps, reverse=True)


# ---------------------------------------------------------------------------
# Test Cases 17-20: Timezones & DST Boundaries
# ---------------------------------------------------------------------------

def test_timezone_conversion_kolkata(history_setup):
    """
    Test 17: Local calendar attribution for Asia/Kolkata (+05:30).
    A meal logged at 2026-11-04 19:00:00 UTC corresponds to 2026-11-05 00:30:00 IST.
    Filtering for 2026-11-05 in Asia/Kolkata must include it, but filtering for 2026-11-04 must NOT.
    """
    service = history_setup["service"]
    client = history_setup["client"]

    # Log meal at 19:00 UTC on Nov 4
    service.log_meal(LogMealRequest(
        food_id="dish_biryani_002",
        meal_category="dinner",
        consumed_weight_g=250.0,
        consumed_at="2026-11-04T19:00:00+00:00",
    ))

    # Query for 2026-11-04 in Asia/Kolkata -> should be 0 meals
    resp_nov4 = client.get("/api/nutrition/logs/history?start_date=2026-11-04&end_date=2026-11-04&timezone=Asia/Kolkata")
    assert resp_nov4.status_code == 200
    assert resp_nov4.json()["total_count"] == 0

    # Query for 2026-11-05 in Asia/Kolkata -> should find the meal
    resp_nov5 = client.get("/api/nutrition/logs/history?start_date=2026-11-05&end_date=2026-11-05&timezone=Asia/Kolkata")
    assert resp_nov5.status_code == 200
    assert resp_nov5.json()["total_count"] == 1


def test_timezone_dst_spring_new_york():
    """
    Test 18: Spring DST transition in America/New_York (2026-03-08).
    At 02:00 local time, clocks advance to 03:00, yielding a 23-hour calendar day.
    """
    start_utc, end_utc = parse_local_date_bounds_to_utc("2026-03-08", "2026-03-08", "America/New_York")
    s_dt = datetime.fromisoformat(start_utc)
    e_dt = datetime.fromisoformat(end_utc)
    duration_hours = (e_dt - s_dt).total_seconds() / 3600.0

    # Spring forward must span exactly 23 hours
    assert duration_hours == 23.0
    assert start_utc == "2026-03-08T05:00:00+00:00"  # EST is UTC-5
    assert end_utc == "2026-03-09T04:00:00+00:00"    # EDT is UTC-4


def test_timezone_dst_autumn_new_york():
    """
    Test 19: Autumn DST transition in America/New_York (2026-11-01).
    At 02:00 local time, clocks fall back to 01:00, yielding a 25-hour calendar day.
    """
    start_utc, end_utc = parse_local_date_bounds_to_utc("2026-11-01", "2026-11-01", "America/New_York")
    s_dt = datetime.fromisoformat(start_utc)
    e_dt = datetime.fromisoformat(end_utc)
    duration_hours = (e_dt - s_dt).total_seconds() / 3600.0

    # Fall back must span exactly 25 hours
    assert duration_hours == 25.0
    assert start_utc == "2026-11-01T04:00:00+00:00"  # EDT is UTC-4
    assert end_utc == "2026-11-02T05:00:00+00:00"    # EST is UTC-5


def test_invalid_timezone_raises_422(history_setup):
    """Test 20: Passing an unknown/invalid timezone identifier returns 422."""
    client = history_setup["client"]
    resp = client.get("/api/nutrition/logs/history?timezone=Mars/Olympus_Mons")
    assert resp.status_code == 422
    assert "Invalid IANA timezone" in resp.json()["detail"]


# ---------------------------------------------------------------------------
# Test Cases 21-24: Validations, Edits & Deletions
# ---------------------------------------------------------------------------

def test_invalid_date_range_raises_422(history_setup):
    """Test 21: start_date > end_date returns 422."""
    client = history_setup["client"]
    resp = client.get("/api/nutrition/logs/history?start_date=2026-11-10&end_date=2026-11-01")
    assert resp.status_code == 422
    assert "cannot be after end_date" in resp.json()["detail"]


def test_invalid_category_raises_422(history_setup):
    """Test 22: Unsupported meal category returns 422."""
    client = history_setup["client"]
    resp = client.get("/api/nutrition/logs/history?meal_category=midnight_feast")
    assert resp.status_code == 422
    assert "Invalid meal category" in resp.json()["detail"]


def test_edit_meal_log_recalculates_portions(history_setup):
    """Test 23: PUT /api/nutrition/logs/{log_id} recalculates portion nutrients accurately."""
    service = history_setup["service"]
    client = history_setup["client"]

    # Initial log: 100g masala_dosa
    log = service.log_meal(LogMealRequest(
        food_id="dish_masala_dosa_001",
        meal_category="breakfast",
        consumed_weight_g=100.0,
    ))
    initial_cals = log.nutrients.calories_kcal

    # Update to 200g (doubling portion)
    resp = client.put(
        f"/api/nutrition/logs/{log.log_id}",
        json={"consumed_weight_g": 200.0, "notes": "Super sized"},
    )
    assert resp.status_code == 200
    updated = resp.json()
    assert updated["consumed_weight_g"] == 200.0
    assert updated["notes"] == "Super sized"
    # Calories should roughly double
    assert pytest.approx(updated["nutrients"]["calories_kcal"], rel=1e-2) == initial_cals * 2.0


def test_delete_meal_log_affects_only_target(history_setup):
    """Test 24: DELETE /api/nutrition/logs/{log_id} deletes only the target log."""
    service = history_setup["service"]
    client = history_setup["client"]
    logs = _seed_sample_meals(service)

    # Delete first meal
    target_id = logs[0].log_id
    del_resp = client.delete(f"/api/nutrition/logs/{target_id}")
    assert del_resp.status_code == 200
    assert del_resp.json()["deleted"] is True
    assert del_resp.json()["log_id"] == target_id

    # Verify count is now 5
    hist_resp = client.get("/api/nutrition/logs/history")
    assert hist_resp.status_code == 200
    data = hist_resp.json()
    assert data["total_count"] == 5
    remaining_ids = [item["log_id"] for item in data["items"]]
    assert target_id not in remaining_ids
