"""
backend/tests/test_discovery_api.py
===================================
End-to-end API integration tests for Phase 4C Food Discovery endpoints.
Verifies:
- GET  /api/discovery/health
- GET  /api/discovery/catalog
- POST /api/discovery/similar
- GET  /api/discovery/dishes/{dish_id}
- GET  /api/discovery/assets/{asset_type}/{filename}
- HTTP status codes (200, 400, 404, 415, 422)
- Strict schema adherence and field validation
- No absolute filesystem path leakage
- Path traversal prevention
"""

import io
from pathlib import Path
from fastapi.testclient import TestClient
from PIL import Image
import pytest

from backend.main import app

_PROJECT_ROOT = Path(__file__).resolve().parent.parent.parent
SAMPLE_IMAGE = _PROJECT_ROOT / "backend" / "data" / "discovery_assets" / "images" / "dish_masala_dosa_001.webp"


def _make_image_bytes(fmt: str = "JPEG", size=(64, 64)) -> bytes:
    buf = io.BytesIO()
    img = Image.new("RGB", size, color=(200, 150, 100))
    img.save(buf, format=fmt)
    return buf.getvalue()


@pytest.fixture(scope="module")
def client():
    """Contextual TestClient that executes application lifespan (loads ConvNeXt model)."""
    with TestClient(app) as c:
        yield c


class TestDiscoveryAPI:
    def test_health_endpoint(self, client: TestClient):
        """Verifies /api/discovery/health returns operational status."""
        r = client.get("/api/discovery/health")
        assert r.status_code == 200
        data = r.json()
        assert data["status"] == "ok"
        assert data["service"] == "visual_discovery"
        assert data["model_loaded"] is True
        assert data["gallery_loaded"] is True
        assert data["catalog_loaded"] is True
        assert data["gallery_size"] == 160
        assert data["embedding_dimension"] == 768
        assert data["checkpoint_sha256_verified"] is True
        assert data["search_engine_status"] == "operational"

    def test_catalog_endpoint_pagination(self, client: TestClient):
        """Verifies /api/discovery/catalog paginates correctly."""
        r = client.get("/api/discovery/catalog?page=1&page_size=10")
        assert r.status_code == 200
        data = r.json()
        assert data["total"] == 160
        assert data["page"] == 1
        assert data["page_size"] == 10
        assert data["total_pages"] == 16
        assert len(data["items"]) == 10

        item = data["items"][0]
        assert "dish_id" in item
        assert "name" in item
        assert "image_url" in item
        assert "thumbnail_url" in item
        assert not item["image_url"].startswith("C:")
        assert not item["image_url"].startswith("D:")
        assert item["image_url"].startswith("/api/discovery/assets/")

    def test_catalog_endpoint_filtering(self, client: TestClient):
        """Verifies filtering catalog by cuisine."""
        r = client.get("/api/discovery/catalog?cuisine=indian")
        assert r.status_code == 200
        data = r.json()
        assert data["total"] > 0
        for item in data["items"]:
            assert item["cuisine"].lower() == "indian"

    def test_dish_details_endpoint_success(self, client: TestClient):
        """Verifies /api/discovery/dishes/{dish_id} returns complete dish metadata."""
        r = client.get("/api/discovery/dishes/dish_masala_dosa_001")
        assert r.status_code == 200
        dish = r.json()
        assert dish["dish_id"] == "dish_masala_dosa_001"
        assert dish["name"] == "Masala Dosa"
        assert dish["cuisine"] == "indian"
        assert "ingredients" in dish
        assert "dietary_flags" in dish
        assert "nutrition_summary" in dish
        assert "attribution" in dish
        assert dish["attribution"]["license_name"] is not None

    def test_dish_details_endpoint_404(self, client: TestClient):
        """Verifies /api/discovery/dishes/{dish_id} returns 404 for unknown dishes."""
        r = client.get("/api/discovery/dishes/completely_unknown_dish_id_123")
        assert r.status_code == 404
        assert "not found" in r.json()["detail"].lower()

    def test_visual_similarity_search_success(self, client: TestClient):
        """Verifies /api/discovery/similar with a real gallery image returns Top-K candidates."""
        if not SAMPLE_IMAGE.exists():
            img_bytes = _make_image_bytes()
        else:
            img_bytes = SAMPLE_IMAGE.read_bytes()

        files = {"image": ("test_food.webp", img_bytes, "image/webp")}
        data = {"top_k": "5"}

        r = client.post("/api/discovery/similar", files=files, data=data)
        assert r.status_code == 200
        resp = r.json()

        assert "query" in resp
        assert resp["query"]["model"] == "ConvNeXt-Tiny"
        assert resp["query"]["embedding_dimension"] == 768
        assert resp["query"]["search_method"] == "cosine_similarity"

        assert resp["total_results"] == 5
        assert len(resp["results"]) == 5
        assert resp["processing_time_ms"] > 0

        # Check ranking order
        results = resp["results"]
        for i in range(len(results) - 1):
            assert results[i]["visual_similarity_score"] >= results[i + 1]["visual_similarity_score"]

        # Masala dosa image should have Masala Dosa as top result with high similarity
        if SAMPLE_IMAGE.exists():
            assert results[0]["dish_id"] == "dish_masala_dosa_001"
            assert results[0]["visual_similarity_score"] > 0.95

    def test_visual_similarity_invalid_top_k(self, client: TestClient):
        """Verifies top_k outside 1..20 is rejected with HTTP 422."""
        img_bytes = _make_image_bytes()
        files = {"image": ("test.jpg", img_bytes, "image/jpeg")}

        # Out of bounds: 25
        r = client.post("/api/discovery/similar", files=files, data={"top_k": "25"})
        assert r.status_code == 422

        # Out of bounds: 0
        files = {"image": ("test.jpg", img_bytes, "image/jpeg")}
        r = client.post("/api/discovery/similar", files=files, data={"top_k": "0"})
        assert r.status_code == 422

    def test_visual_similarity_empty_file_rejected(self, client: TestClient):
        """Verifies empty upload is rejected with HTTP 400."""
        files = {"image": ("empty.jpg", b"", "image/jpeg")}
        r = client.post("/api/discovery/similar", files=files, data={"top_k": "5"})
        assert r.status_code == 400

    def test_visual_similarity_unsupported_format_rejected(self, client: TestClient):
        """Verifies unsupported image format (e.g. GIF) is rejected with HTTP 415."""
        gif_bytes = b"GIF89a" + b"\x00" * 30
        files = {"image": ("anim.gif", gif_bytes, "image/gif")}
        r = client.post("/api/discovery/similar", files=files, data={"top_k": "5"})
        assert r.status_code == 415

    def test_visual_similarity_with_valid_similarity_threshold(self, client: TestClient):
        """Verifies visual similarity filtering with valid similarity_threshold."""
        img_bytes = SAMPLE_IMAGE.read_bytes() if SAMPLE_IMAGE.exists() else _make_image_bytes()
        files = {"image": ("test_food.webp", img_bytes, "image/webp")}
        data = {"top_k": "10", "similarity_threshold": "0.5"}

        r = client.post("/api/discovery/similar", files=files, data=data)
        assert r.status_code == 200
        resp = r.json()
        for res in resp["results"]:
            assert res["visual_similarity_score"] >= 0.5

    def test_visual_similarity_invalid_similarity_threshold(self, client: TestClient):
        """Verifies similarity_threshold outside [-1.0, 1.0] is rejected with HTTP 422."""
        img_bytes = _make_image_bytes()
        files = {"image": ("test.jpg", img_bytes, "image/jpeg")}
        r = client.post("/api/discovery/similar", files=files, data={"similarity_threshold": "1.5"})
        assert r.status_code == 422
        assert "similarity_threshold" in r.json()["detail"].lower()

    def test_asset_serving_rejects_originals_403(self, client: TestClient):
        """Verifies public asset endpoint strictly rejects requests for 'originals' with HTTP 403."""
        r = client.get("/api/discovery/assets/originals/dish_masala_dosa_001.jpg")
        assert r.status_code == 403
        assert "restricted" in r.json()["detail"].lower()

    def test_asset_serving_rejects_unrecognized_filename_404(self, client: TestClient):
        """Verifies requesting an unindexed or unverified filename returns HTTP 404."""
        r = client.get("/api/discovery/assets/images/arbitrary_external_image.webp")
        assert r.status_code == 404

    def test_asset_serving_success(self, client: TestClient):
        """Verifies /api/discovery/assets/thumbnails/{filename} serves image/webp."""
        r = client.get("/api/discovery/assets/thumbnails/dish_masala_dosa_001.webp")
        assert r.status_code == 200
        assert r.headers["content-type"] == "image/webp"
        assert len(r.content) > 0
        assert "max-age=86400" in r.headers.get("cache-control", "")

    def test_asset_serving_path_traversal_prevention(self, client: TestClient):
        """Verifies directory traversal sequences are blocked."""
        r = client.get("/api/discovery/assets/thumbnails/../../backend/main.py")
        assert r.status_code in (400, 404)

        r2 = client.get("/api/discovery/assets/invalid_type/test.webp")
        assert r2.status_code == 404

    def test_asset_serving_missing_file_404(self, client: TestClient):
        """Verifies non-existent asset returns 404."""
        r = client.get("/api/discovery/assets/thumbnails/non_existent_file_9999.webp")
        assert r.status_code == 404

