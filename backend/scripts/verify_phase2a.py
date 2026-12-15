import json
import os
import sys
from pathlib import Path

# Add project root to path
ROOT = Path("d:/FoodVision")
sys.path.insert(0, str(ROOT))

from backend.schemas.nutrition import (
    NutrientValues,
    ProvenanceInfo,
    ServingAssumptions,
    NutritionReferenceRecord,
    NutritionEstimateRequest,
    NutritionEstimateResponse,
    calculate_serving_nutrients,
)

def run_phase_2a_verification():
    print("=== PHASE 2A VALIDATION SUITE ===")
    
    # 1. Load nutrition_reference.json
    ref_path = ROOT / "backend" / "data" / "nutrition_reference.json"
    assert ref_path.is_file(), f"File not found: {ref_path}"
    with open(ref_path, "r", encoding="utf-8") as f:
        data = json.load(f)
    
    foods = data.get("foods", [])
    print(f"Total reference foods loaded: {len(foods)}")
    assert len(foods) >= 10, f"Expected at least 10 verified records, got {len(foods)}"
    
    food_ids = set()
    food_keys = set()
    
    # 2. Validate every record against Pydantic model
    for i, item in enumerate(foods):
        # Validate through Pydantic
        record = NutritionReferenceRecord(**item)
        
        # Check uniqueness
        assert record.food_id not in food_ids, f"Duplicate food_id: {record.food_id}"
        assert record.food_key not in food_keys, f"Duplicate food_key: {record.food_key}"
        food_ids.add(record.food_id)
        food_keys.add(record.food_key)
        
        # Check serving assumptions
        sa = record.serving_assumptions
        assert sa.weights_g["small"] < sa.weights_g["medium"] < sa.weights_g["large"], f"Serving weights not ascending in {record.food_key}"
        
        # Check nutrients per 100g
        n100 = record.nutrients_per_100g
        assert n100.calories_kcal >= 0.0
        assert n100.protein_g >= 0.0
        assert n100.carbohydrates_g >= 0.0
        assert n100.fat_g >= 0.0
        
        # Check provenance
        prov = record.provenance
        assert prov.source_name
        assert prov.source_id
        assert prov.source_url.startswith("http")
        assert prov.verification_status in ("verified_authoritative", "provisional_reference", "unverified_baseline")
        
        # Check calculation function on medium serving
        med_weight = sa.weights_g["medium"]
        serv_nutrients, avail, missing = calculate_serving_nutrients(n100, med_weight)
        
        # Verify math
        expected_cal = round(n100.calories_kcal * med_weight / 100.0, 1)
        assert serv_nutrients.calories_kcal == expected_cal, f"Math mismatch in {record.food_key}: {serv_nutrients.calories_kcal} != {expected_cal}"
        
        print(f"  [{i+1}/{len(foods)}] OK: {record.food_key} ({record.display_name}) - Med {med_weight}g -> {serv_nutrients.calories_kcal} kcal (Avail micros: {len(avail)})")

    # 3. Test null vs genuine zero distinction
    steak_item = next(f for f in foods if f["food_key"] == "steak")
    assert steak_item["nutrients_per_100g"]["carbohydrates_g"] == 0.0, "Steak carbs must be 0.0 (measured zero)"
    assert steak_item["nutrients_per_100g"]["fiber_g"] == 0.0, "Steak fiber must be 0.0 (measured zero)"
    
    # 4. Test request validation
    # Valid standard request
    req1 = NutritionEstimateRequest(food_key="pizza", serving_size="medium")
    assert req1.serving_size == "medium"
    
    # Valid custom request
    req2 = NutritionEstimateRequest(food_key="pizza", serving_size="custom", custom_weight_g=150.0)
    assert req2.custom_weight_g == 150.0
    
    # Invalid custom request: missing weight
    try:
        NutritionEstimateRequest(food_key="pizza", serving_size="custom")
        raise AssertionError("Should fail when custom_weight_g is missing for 'custom'")
    except ValueError as e:
        print("  OK: Caught missing custom_weight_g as expected.")
        
    # Invalid custom request: zero weight
    try:
        NutritionEstimateRequest(food_key="pizza", serving_size="custom", custom_weight_g=0.0)
        raise AssertionError("Should fail when custom_weight_g <= 0")
    except ValueError as e:
        print("  OK: Caught non-positive custom_weight_g as expected.")
        
    # Invalid custom request: negative weight
    try:
        NutritionEstimateRequest(food_key="pizza", serving_size="custom", custom_weight_g=-25.0)
        raise AssertionError("Should fail when custom_weight_g < 0")
    except ValueError as e:
        print("  OK: Caught negative custom_weight_g as expected.")
        
    # Invalid custom request: excessive weight (> 2000g)
    try:
        NutritionEstimateRequest(food_key="pizza", serving_size="custom", custom_weight_g=2500.0)
        raise AssertionError("Should fail when custom_weight_g > 2000")
    except ValueError as e:
        print("  OK: Caught excessive custom_weight_g (> 2000g) as expected.")

    print("\nALL PHASE 2A SCHEMA & REFERENCE VALIDATIONS PASSED!")

if __name__ == "__main__":
    run_phase_2a_verification()

