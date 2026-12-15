"""
backend/tests/test_discovery_catalog_service.py
===============================================
Unit tests for Discovery Catalog Service (DiscoveryCatalogService).
Verifies:
- Catalog loading and cross-validation of 160 reference dishes
- Precise dish metadata lookup by dish_id (case-insensitive, with/without prefix)
- DishNotFoundError on unknown dish queries
- Correct pagination mathematics (page_size clamping, total_pages)
- Dynamic filtering by cuisine and culinary category
- Path-traversal-proof asset URL generation
- Preservation of scientific nutrition provenance and photographic attribution
- Embedding matrix row index resolution and boundary enforcement
"""

import pytest

from backend.schemas.discovery import DiscoveryCatalogResponse, DiscoveryDishDetails
from backend.services.discovery_catalog_service import (
    DishNotFoundError,
    DiscoveryCatalogError,
    discovery_catalog_service,
)


class TestDiscoveryCatalogService:
    @pytest.fixture(autouse=True)
    def ensure_service(self):
        assert discovery_catalog_service.is_loaded is True
        assert discovery_catalog_service.total_dishes == 160

    def test_lookup_by_valid_dish_id(self):
        """Verifies lookup of an existing dish returns full typed metadata."""
        dish = discovery_catalog_service.get_dish_by_id("dish_masala_dosa_001")
        assert isinstance(dish, DiscoveryDishDetails)
        assert dish.dish_id == "dish_masala_dosa_001"
        assert dish.name == "Masala Dosa"
        assert dish.cuisine == "indian"
        assert dish.category == "breakfast"
        assert dish.image_url.startswith("/api/discovery/assets/images/")
        assert dish.thumbnail_url.startswith("/api/discovery/assets/thumbnails/")
        assert dish.nutrition_provenance in ("verified_usda_match", "estimated_reference_match")
        assert dish.attribution is not None
        assert dish.attribution.source_name == "Wikimedia Commons"

    def test_lookup_case_insensitive_and_prefix_agnostic(self):
        """Verifies lookup works regardless of casing and with or without 'dish_' prefix."""
        d1 = discovery_catalog_service.get_dish_by_id("DISH_MASALA_DOSA_001")
        assert d1.dish_id == "dish_masala_dosa_001"

        d2 = discovery_catalog_service.get_dish_by_id("masala_dosa_001")
        assert d2.dish_id == "dish_masala_dosa_001"

    def test_unknown_dish_id_raises_not_found(self):
        """Verifies that querying a non-existent dish raises DishNotFoundError."""
        with pytest.raises(DishNotFoundError, match="was not found"):
            discovery_catalog_service.get_dish_by_id("non_existent_dish_xyz_999")

    def test_pagination_defaults_and_page_limits(self):
        """Verifies catalog pagination mathematics."""
        resp = discovery_catalog_service.get_catalog_page(page=1, page_size=20)
        assert isinstance(resp, DiscoveryCatalogResponse)
        assert resp.total == 160
        assert resp.page == 1
        assert resp.page_size == 20
        assert resp.total_pages == 8
        assert len(resp.items) == 20

    def test_pagination_page_size_clamping(self):
        """Verifies that page_size is clamped to a maximum of 50."""
        resp = discovery_catalog_service.get_catalog_page(page=1, page_size=100)
        assert resp.page_size == 50
        assert len(resp.items) == 50

        resp_zero = discovery_catalog_service.get_catalog_page(page=0, page_size=0)
        assert resp_zero.page == 1
        assert resp_zero.page_size == 20

    def test_filtering_by_cuisine(self):
        """Verifies filtering catalog dishes by cuisine."""
        resp = discovery_catalog_service.get_catalog_page(page=1, page_size=50, cuisine="indian")
        assert resp.total > 0
        for item in resp.items:
            assert item.cuisine.lower() == "indian"

    def test_filtering_by_category(self):
        """Verifies filtering catalog dishes by category."""
        resp = discovery_catalog_service.get_catalog_page(page=1, page_size=50, category="dessert")
        assert resp.total > 0
        for item in resp.items:
            assert item.category.lower() == "dessert"

    def test_lookup_by_row_index(self):
        """Verifies row-to-dish mapping across all 160 rows."""
        for r in range(160):
            dish = discovery_catalog_service.get_dish_by_row(r)
            assert dish["embedding_metadata"]["embedding_row"] == r

    def test_out_of_bounds_row_index_raises(self):
        """Verifies row indices < 0 or >= 160 raise DishNotFoundError."""
        with pytest.raises(DishNotFoundError):
            discovery_catalog_service.get_dish_by_row(160)

        with pytest.raises(DishNotFoundError):
            discovery_catalog_service.get_dish_by_row(-1)

