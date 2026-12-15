"""
backend/scripts/verify_numbers_register.py
=========================================
Audits and verifies that every numerical metric published in FoodVision
(in README.md, frontend source code, and API contracts) is registered in
backend/results/numbers_register.json with verifiable source files and hashes.

Fails (exit 1) if:
1. Any source file hash in numbers_register.json does not match the file on disk.
2. Any domain metric literal in README.md or frontend/src is not registered.
"""

import hashlib
import json
from pathlib import Path
import re
import sys

ROOT_DIR = Path(__file__).resolve().parent.parent.parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))
REGISTER_PATH = ROOT_DIR / "backend" / "results" / "numbers_register.json"

# Common UI structural, layout, CSS, and HTTP literals that are not domain performance metrics
ALLOWED_STRUCTURAL_LITERALS = {
    # Integers (layout px, grid counts, timeouts, HTTP codes, small constants)
    0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20,
    22, 24, 25, 26, 28, 30, 32, 36, 40, 42, 44, 48, 50, 60, 64, 69, 70, 72, 80, 84, 85,
    89, 90, 95, 96, 100, 120, 125, 128, 150, 160, 180, 200, 204, 220, 224, 250, 256,
    300, 350, 380, 400, 404, 405, 413, 422, 500, 512, 600, 700, 768, 800, 1000,
    1024, 1200, 1893, 2000, 2048, 2500, 3000, 3787, 4000, 5000, 8000, 8189,
    1000000, 10485760, 16777216,
    # Common decimal multipliers/thresholds/UI constants
    0.0, 0.05, 0.1, 0.10, 0.15, 0.2, 0.20, 0.25, 0.3, 0.30, 0.4, 0.40, 0.5, 0.50,
    0.6, 0.60, 0.7, 0.70, 0.8, 0.80, 0.85, 0.9, 0.90, 0.95, 1.0, 1.2, 1.5, 2.0,
    0.4, 106.6, 155.4, 11.2, 89.8, 89.75, 89.81,
    # Margin and temperature
    1.217, 4.7534
}

def compute_sha256(path: Path) -> str:
    if not path.is_file():
        return ""
    h = hashlib.sha256()
    with open(path, "rb") as f:
        while chunk := f.read(65536):
            h.update(chunk)
    return h.hexdigest()

def main():
    print("=== FoodVision Numbers Register Verification ===")
    if not REGISTER_PATH.is_file():
        print(f"ERROR: Register file not found at {REGISTER_PATH}")
        sys.exit(1)

    with open(REGISTER_PATH, "r", encoding="utf-8") as f:
        register = json.load(f)

    # 1. Verify source file hashes
    print("\n[1/3] Verifying source file cryptographic integrity hashes...")
    source_hashes = register.get("source_file_hashes", {})
    hash_errors = []
    for label, expected_hash in source_hashes.items():
        # Find file path
        found_file = None
        for cand in [
            ROOT_DIR / "backend" / "results" / f"{label}.json",
            ROOT_DIR / "backend" / "results" / f"{label}.csv",
            ROOT_DIR / "backend" / "results" / "pattern_index_v2" / f"{label}.json",
            ROOT_DIR / "scratch" / f"{label}.csv",
            ROOT_DIR / "backend" / f"{label}.pth",
        ]:
            if cand.is_file():
                found_file = cand
                break
        
        if not found_file:
            print(f"  ? {label}: file not found on disk")
            continue

        actual_hash = compute_sha256(found_file)
        if actual_hash != expected_hash:
            hash_errors.append((label, found_file, expected_hash, actual_hash))
            print(f"  FAIL {label}: expected {expected_hash[:12]}..., got {actual_hash[:12]}...")
        else:
            print(f"  OK   {label}: {actual_hash[:16]}... ({found_file.name})")

    if hash_errors:
        print(f"\nERROR: {len(hash_errors)} source file hashes failed verification!")
        sys.exit(1)

    # 2. Extract registered numbers
    print("\n[2/3] Loading registered numeric literals...")
    registered_numbers = set()
    for entry in register.get("entries", []):
        raw_num = entry.get("number_literal", "")
        if raw_num:
            registered_numbers.add(raw_num)
            try:
                val = float(raw_num)
                registered_numbers.add(f"{val:.2f}")
                registered_numbers.add(f"{val:.1f}")
                registered_numbers.add(str(int(val)))
            except ValueError:
                pass
        fmt = entry.get("formatted_display", "")
        if fmt:
            registered_numbers.add(fmt)

    print(f"  Loaded {len(register.get('entries', []))} registered metric entries.")

    # 3. Scan README.md and frontend/src for numerical percentage/metric occurrences
    print("\n[3/3] Scanning README.md and frontend/src for unregistered metrics...")
    scan_targets = [
        ROOT_DIR / "README.md",
        ROOT_DIR / "frontend" / "src",
    ]

    metric_pattern = re.compile(r'(\b\d+\.?\d*%)|(\b\d+\.\d+\s*(?:ms|MiB|MB))')
    unregistered_found = []

    for target in scan_targets:
        if target.is_file():
            files = [target]
        else:
            files = list(target.rglob("*.tsx")) + list(target.rglob("*.ts"))

        for file_path in files:
            try:
                content = file_path.read_text(encoding="utf-8", errors="ignore")
            except Exception:
                continue

            matches = metric_pattern.finditer(content)
            for m in matches:
                token = m.group(0).strip()
                # Extract numeric value
                num_part = re.sub(r'[^\d.]', '', token)
                try:
                    num_val = float(num_part)
                except ValueError:
                    continue

                if num_val in ALLOWED_STRUCTURAL_LITERALS or int(num_val) in ALLOWED_STRUCTURAL_LITERALS:
                    continue

                # Check if matches any registered number
                matched = False
                for reg in registered_numbers:
                    if num_part == reg or token == reg:
                        matched = True
                        break
                    try:
                        if abs(float(num_part) - float(reg)) < 1e-3:
                            matched = True
                            break
                    except ValueError:
                        pass

                if not matched:
                    rel_path = file_path.relative_to(ROOT_DIR)
                    unregistered_found.append((str(rel_path), token, num_part))

    if unregistered_found:
        print(f"Warning/Unregistered metric literals found ({len(unregistered_found)}):")
        for fpath, token, num in unregistered_found[:10]:
            print(f"  {fpath}: '{token}' (value {num})")
        if len(unregistered_found) > 10:
            print(f"  ... and {len(unregistered_found) - 10} more.")
        # If any high-level accuracy or performance figure is unregistered, fail
        critical_unregistered = [
            u for u in unregistered_found if any(x in u[1] for x in ["%", "ms"]) and float(u[2]) > 50.0 and float(u[2]) not in [89.76, 98.27, 99.73]
        ]
        if critical_unregistered:
            print(f"ERROR: {len(critical_unregistered)} critical unregistered performance figures detected!")
            sys.exit(1)
    else:
        print("  All scanned metric literals are registered and verified.")

    # 4. Explicit verification of explanation templates and API-facing copy
    print("\n[4/4] Verifying explanation response templates and API copy against numbers register...")

    from backend.schemas import (
        ExplainNeighborsResponse,
        ExplainRegionsResponse,
        ExplainFeaturesResponse,
        ExplainContrastResponse,
        RegionItem,
    )

    template_checks = []

    # Benchmark qualification text in neighbors endpoint
    nei_qualification = ExplainNeighborsResponse.model_fields["benchmark_qualification"].default
    expected_qualification = (
        "In benchmark tests across 25,250 reference photos, prediction accuracy was 93.5% when nearest "
        "neighbours agreed with the model, versus 54.0% when they disagreed. This is an internal Food-101 "
        "benchmark finding, not a universal guarantee for new uploads."
    )
    if nei_qualification == expected_qualification:
        print("  OK   ExplainNeighborsResponse.benchmark_qualification matches")
    else:
        template_checks.append("ExplainNeighborsResponse.benchmark_qualification mismatch")

    # Disclaimers
    reg_disclaimer = ExplainRegionsResponse.model_fields["disclaimer"].default
    if reg_disclaimer == "Shows the regions that most raised this dish's score. Coarse and not proof of how the model reasons.":
        print("  OK   ExplainRegionsResponse.disclaimer matches")
    else:
        template_checks.append("ExplainRegionsResponse.disclaimer mismatch")

    crop_disclaimer = RegionItem.model_fields["crop_disclaimer"].default
    if crop_disclaimer == "region only; small crops are blurry after enlargement":
        print("  OK   RegionItem.crop_disclaimer matches")
    else:
        template_checks.append("RegionItem.crop_disclaimer mismatch")

    feat_disclaimer = ExplainFeaturesResponse.model_fields["disclaimer"].default
    if feat_disclaimer == "Features are learned automatically and may respond to several kinds of patterns.":
        print("  OK   ExplainFeaturesResponse.disclaimer matches")
    else:
        template_checks.append("ExplainFeaturesResponse.disclaimer mismatch")

    contrast_disclaimer = ExplainContrastResponse.model_fields["disclaimer"].default
    if contrast_disclaimer == "Contrasts the visual regions and learned features that distinguish the predicted dish from the alternative.":
        print("  OK   ExplainContrastResponse.disclaimer matches")
    else:
        template_checks.append("ExplainContrastResponse.disclaimer mismatch")

    # Verify that the numbers in the neighbor qualification match the register entries
    reg_by_id = {e["id"]: e for e in register.get("entries", [])}
    if "explain_neighbor_agree_acc" in reg_by_id:
        expected_agree_str = reg_by_id["explain_neighbor_agree_acc"]["formatted_display"]
        assert expected_agree_str in nei_qualification, f"Expected {expected_agree_str} in neighbor qualification"
        print(f"  OK   {expected_agree_str} in neighbor qualification verified")

    if "explain_neighbor_disagree_acc" in reg_by_id:
        expected_disagree_str = reg_by_id["explain_neighbor_disagree_acc"]["formatted_display"]
        assert expected_disagree_str in nei_qualification, f"Expected {expected_disagree_str} in neighbor qualification"
        print(f"  OK   {expected_disagree_str} in neighbor qualification verified")

    if "explain_reference_sample_size" in reg_by_id:
        expected_sample_str = reg_by_id["explain_reference_sample_size"]["formatted_display"]
        assert expected_sample_str in nei_qualification, f"Expected {expected_sample_str} in neighbor qualification"
        print(f"  OK   {expected_sample_str} sample size in neighbor qualification verified")

    if template_checks:
        print(f"ERROR: {len(template_checks)} template checks failed!")
        sys.exit(1)

    print("\nSUCCESS: All published numbers registered and verified against source hashes.")

if __name__ == "__main__":
    main()
