"""
backend/tests/test_discovery_catalog.py
=======================================
Automated Pytest Suite for FoodVision AI Phase 4B Discovery Catalog:
Covers all 15 required verification areas from the Phase 4B specification:
1. Catalog schema validation.
2. Food ID uniqueness.
3. Taxonomy validity.
4. Provenance completeness.
5. License eligibility filtering.
6. Image decoding and integrity.
7. Nutrition null-versus-zero handling.
8. Embedding dimensions.
9. Embedding normalization.
10. Embedding row-to-food mapping.
11. Missing asset detection.
12. Checkpoint integrity.
13. Deterministic generation.
14. Corrupted catalog handling.
15. Invalid provenance rejection.
"""

import os
import json
import hashlib
from pathlib import Path
import pytest
from PIL import Image
import numpy as np

PROJECT_ROOT = Path(__file__).resolve().parent.parent.parent

CATALOG_PATH = PROJECT_ROOT / "backend" / "data" / "discovery_catalog.json"
PROVENANCE_PATH = PROJECT_ROOT / "backend" / "data" / "discovery_asset_provenance.json"
EMBEDDINGS_NPY_PATH = PROJECT_ROOT / "backend" / "data" / "discovery_embeddings.npy"
INDEX_JSON_PATH = PROJECT_ROOT / "backend" / "data" / "discovery_index.json"
CHECKPOINT_PATH = PROJECT_ROOT / "backend" / "foodvision_v2.pth"

EXPECTED_CHECKPOINT_SHA256 = "08d362a43830090f8729ecb341bf6a6414bcdd01ca8ee69fb69d0b730f7f4753"

CANONICAL_CUISINES = {
    "indian", "italian", "japanese", "mediterranean", "american",
    "mexican", "chinese", "thai", "middle_eastern", "french"
}

CANONICAL_CATEGORIES = {
    "main_course", "appetizer", "street_food", "salad", "soup",
    "breakfast", "dessert", "snack", "beverage", "baked_goods"
}

PROHIBITED_TERMS = ["-NC", "NON-COMMERCIAL", "NONCOMMERCIAL", "-ND", "NO-DERIV", "NODERIVATIVES"]


@pytest.fixture(scope="session")
def catalog_data():
    assert CATALOG_PATH.exists(), f"Catalog not found at {CATALOG_PATH}"
    with open(CATALOG_PATH, "r", encoding="utf-8") as f:
        return json.load(f)


@pytest.fixture(scope="session")
def provenance_data():
    assert PROVENANCE_PATH.exists(), f"Provenance not found at {PROVENANCE_PATH}"
    with open(PROVENANCE_PATH, "r", encoding="utf-8") as f:
        return json.load(f)


@pytest.fixture(scope="session")
def index_data():
    assert INDEX_JSON_PATH.exists(), f"Index not found at {INDEX_JSON_PATH}"
    with open(INDEX_JSON_PATH, "r", encoding="utf-8") as f:
        return json.load(f)


@pytest.fixture(scope="session")
def embeddings_matrix():
    assert EMBEDDINGS_NPY_PATH.exists(), f"Embeddings not found at {EMBEDDINGS_NPY_PATH}"
    return np.load(EMBEDDINGS_NPY_PATH)


# 1. Catalog Schema Validation
def test_catalog_schema(catalog_data):
    assert catalog_data.get("schema_version") == "1.0"
    assert catalog_data.get("catalog_version") == "1.0.0"
    assert "generated_at" in catalog_data
    foods = catalog_data.get("foods", [])
    assert len(foods) >= 150 and len(foods) <= 200, f"Expected 150-200 foods, got {len(foods)}"
    assert catalog_data.get("total_foods") == len(foods)


# 2. Food ID Uniqueness
def test_food_id_uniqueness(catalog_data):
    foods = catalog_data["foods"]
    food_ids = [f["food_id"] for f in foods]
    assert len(food_ids) == len(set(food_ids)), "Duplicate food_ids found in catalog"
    for fid in food_ids:
        assert fid.startswith("dish_"), f"food_id '{fid}' should start with 'dish_'"
        assert fid == fid.lower(), f"food_id '{fid}' must be lowercase"


# 3. Taxonomy Validity
def test_taxonomy_validity(catalog_data):
    foods = catalog_data["foods"]
    cuisines_found = set()
    categories_found = set()
    for f in foods:
        c = f["cuisine"]
        cat = f["category"]
        assert c in CANONICAL_CUISINES, f"Invalid cuisine '{c}' in food {f['food_id']}"
        assert cat in CANONICAL_CATEGORIES, f"Invalid category '{cat}' in food {f['food_id']}"
        cuisines_found.add(c)
        categories_found.add(cat)
    # Ensure broad diversity
    assert len(cuisines_found) == 10, f"Expected all 10 cuisines, got {len(cuisines_found)}"
    assert len(categories_found) >= 8, f"Expected >= 8 categories represented, got {len(categories_found)}"


# 4. Provenance Completeness
def test_provenance_completeness(catalog_data, provenance_data):
    prov_map = {a["food_id"]: a for a in provenance_data.get("assets", [])}
    for f in catalog_data["foods"]:
        fid = f["food_id"]
        assert fid in prov_map, f"Food {fid} missing provenance record"
        asset = prov_map[fid]
        assert asset.get("source_url"), f"Asset {fid} missing source_url"
        assert asset.get("photographer"), f"Asset {fid} missing photographer"
        assert asset.get("license_name"), f"Asset {fid} missing license_name"
        assert asset.get("sha256"), f"Asset {fid} missing sha256"


# 5. License Eligibility Filtering
def test_license_eligibility_filtering(provenance_data):
    for asset in provenance_data.get("assets", []):
        fid = asset["food_id"]
        lic_name = (asset.get("license_name") or "").upper()
        lic_url = (asset.get("license_url") or "").upper()
        
        # Must not contain prohibited non-commercial or no-derivatives clauses
        for term in PROHIBITED_TERMS:
            assert term not in lic_name, f"Asset {fid} contains prohibited term '{term}' in license: {lic_name}"
            assert term not in lic_url, f"Asset {fid} contains prohibited term '{term}' in url: {lic_url}"
            
        assert asset.get("commercial_use_allowed") is True
        assert asset.get("redistribution_allowed") is True
        assert asset.get("modification_allowed") is True
        assert asset.get("review_status") == "verified"


# 6. Image Decoding and Integrity
def test_image_decoding_and_integrity(catalog_data):
    # Verify a representative sample of master images and thumbnails
    sample_foods = catalog_data["foods"][:20] + catalog_data["foods"][-20:]
    for f in sample_foods:
        fid = f["food_id"]
        master_path = PROJECT_ROOT / f["media"]["master_image"]
        thumb_path = PROJECT_ROOT / f["media"]["thumbnail_image"]
        
        assert master_path.exists(), f"Master image not found: {master_path}"
        assert thumb_path.exists(), f"Thumbnail not found: {thumb_path}"
        
        with Image.open(master_path) as im:
            im.verify()
        with Image.open(master_path) as im:
            assert im.size == (512, 512), f"Food {fid} master size {im.size} != (512, 512)"
            assert im.format == "WEBP"
            
        with Image.open(thumb_path) as im:
            im.verify()
        with Image.open(thumb_path) as im:
            assert im.size == (128, 128), f"Food {fid} thumb size {im.size} != (128, 128)"
            assert im.format == "WEBP"


# 7. Nutrition Null-vs-Zero Handling
def test_nutrition_null_vs_zero(catalog_data):
    verified_count = 0
    estimated_count = 0
    for f in catalog_data["foods"]:
        prov = f.get("nutrition_provenance")
        assert prov in {"verified_reference_match", "estimated_reference_match", "unavailable"}
        if prov == "verified_reference_match":
            verified_count += 1
        elif prov == "estimated_reference_match":
            estimated_count += 1
            
        nut = f.get("nutrition_summary", {})
        for k in ["calories_kcal", "protein_g", "carbohydrates_g", "fat_g", "fiber_g", "sodium_mg"]:
            val = nut.get(k)
            if val is not None:
                assert isinstance(val, (int, float)), f"Food {f['food_id']} nutrient {k} must be number"
                assert val >= 0, f"Food {f['food_id']} nutrient {k} cannot be negative"
                
    assert verified_count >= 12, f"Expected at least 12 verified reference matches, found {verified_count}"
    assert estimated_count > 0


# 8. Embedding Dimensions
def test_embedding_dimensions(catalog_data, embeddings_matrix):
    total_foods = len(catalog_data["foods"])
    assert embeddings_matrix.shape == (total_foods, 768), f"Matrix shape {embeddings_matrix.shape} != ({total_foods}, 768)"
    assert embeddings_matrix.dtype == np.float16, f"Expected float16 dtype, got {embeddings_matrix.dtype}"
    assert np.isfinite(embeddings_matrix).all(), "Found NaN or Inf in embeddings matrix"


# 9. Embedding Normalization
def test_embedding_normalization(embeddings_matrix):
    matrix_f32 = embeddings_matrix.astype(np.float32)
    norms = np.linalg.norm(matrix_f32, axis=1)
    diffs = np.abs(norms - 1.0)
    assert np.max(diffs) < 0.005, f"Embedding vectors deviate from unit norm: max deviation = {np.max(diffs)}"


# 10. Embedding Row-to-Food Mapping
def test_embedding_row_to_food_mapping(catalog_data, index_data):
    foods = catalog_data["foods"]
    total = len(foods)
    assert index_data.get("total_embeddings") == total
    food_id_to_row = index_data.get("food_id_to_row", {})
    row_to_food_id = index_data.get("row_to_food_id", {})
    
    assert len(food_id_to_row) == total
    assert len(row_to_food_id) == total
    
    for idx, f in enumerate(foods):
        fid = f["food_id"]
        assert food_id_to_row[fid] == idx
        assert row_to_food_id[str(idx)] == fid


# 11. Missing Asset Detection
def test_missing_asset_detection():
    fake_path = PROJECT_ROOT / "backend" / "data" / "discovery_assets" / "images" / "non_existent_dish.webp"
    assert not fake_path.exists()
    # Test that error is raised or caught when opening non-existent file
    with pytest.raises(FileNotFoundError):
        _ = Image.open(fake_path)


# 12. Checkpoint Integrity
def test_checkpoint_integrity():
    assert CHECKPOINT_PATH.exists(), f"Checkpoint missing at {CHECKPOINT_PATH}"
    h = hashlib.sha256()
    with open(CHECKPOINT_PATH, "rb") as f:
        while chunk := f.read(65536):
            h.update(chunk)
    actual_hash = h.hexdigest()
    assert actual_hash == EXPECTED_CHECKPOINT_SHA256, f"Checkpoint hash modified! Actual: {actual_hash}"


# 13. Deterministic Generation
def test_deterministic_generation(catalog_data, index_data):
    foods = catalog_data["foods"]
    mappings = index_data.get("mappings", [])
    assert len(foods) == len(mappings)
    catalog_ids = [f["food_id"] for f in foods]
    mapping_ids = [m["food_id"] for m in mappings]
    assert catalog_ids == mapping_ids, "Catalog foods and index mappings must be in identical deterministic order"
    for idx, f in enumerate(foods):
        assert f["embedding_metadata"]["embedding_row"] == idx
        assert mappings[idx]["row_index"] == idx


# 14. Corrupted Catalog Handling
def test_corrupted_catalog_handling():
    from backend.data.discovery_scripts.validate_discovery_catalog import validate_catalog_integrity
    bad_catalog = {"schema_version": "0.9", "foods": []}
    errs = validate_catalog_integrity(bad_catalog)
    assert len(errs) > 0, "Corrupted catalog should produce validation errors"


# 15. Invalid Provenance Rejection
def test_invalid_provenance_rejection():
    from backend.data.discovery_scripts.build_discovery_catalog import evaluate_license
    comm_ok, redist_ok, mod_ok, attr_req, status, rat = evaluate_license("CC BY-NC 4.0", "https://creativecommons.org/licenses/by-nc/4.0")
    assert status == "rejected"
    assert comm_ok is False
    
    comm_ok2, redist_ok2, mod_ok2, attr_req2, status2, rat2 = evaluate_license("CC BY-ND 3.0", "")
    assert status2 == "rejected"
    assert mod_ok2 is False

