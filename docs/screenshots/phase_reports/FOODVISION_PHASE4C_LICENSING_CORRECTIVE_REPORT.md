# FOODVISION AI — PHASE 4C LICENSING & PROVENANCE CORRECTIVE REPORT
## Photographic Asset Provenance, Attribution Obligations & Public Distribution Gating

**Document Version:** 1.0.0  
**Phase:** Phase 4C — Corrective Closure Gate  
**Date:** 2026-11-03  
**Status:** **100% PROVENANCE VERIFIED — PUBLIC SERVING GATED**  
**Reviewers:** Senior ML Engineer, Dataset Governance Auditor, Backend Security Architect  

---

## 1. EXECUTIVE SUMMARY & CONTEXT

In accordance with Phase 4C Corrective Task C, an exhaustive audit and runtime reconciliation of all 160 photographic assets supporting the FoodVision Reference Discovery Gallery was executed against:
- `backend/data/discovery_asset_provenance.json`
- `FOODVISION_PHASE4B_ASSET_LICENSE_AUDIT.csv`
- `FOODVISION_PHASE4B_ATTRIBUTION.md`
- `backend/data/discovery_catalog.json`

This report provides formal technical provenance verification, establishes the runtime asset-eligibility gating mechanism, clarifies Creative Commons versioning, and establishes clear legal boundaries between derivative photographic assets and the FoodVision AI software platform.

*Notice: This document constitutes a technical dataset provenance audit and engineering compliance register, not formal legal counsel.*

---

## 2. AUDIT SUMMARY METRICS

| Asset Category / Classification | Audit Count | Proportion | Public Serving Eligibility |
|---|---|---|---|
| **Total Gallery Photographic Assets** | **160** | **100.0%** | Catalog-indexed |
| **Fully Verified Public Domain / CC0 Dedication** | **22** | **13.75%** | **Eligible for Public Serving** |
| **Verified Attribution (CC BY 2.0 / 2.5 / 3.0 / 4.0)** | **43** | **26.88%** | **Eligible with Attribution Display** |
| **Verified ShareAlike (CC BY-SA 2.0 / 2.5 / 3.0 / 4.0)** | **95** | **59.38%** | **Eligible with Derivative Notice** |
| **Non-Commercial (-NC) Restrictions** | **0** | **0.00%** | None in catalog |
| **No-Derivatives (-ND) Restrictions** | **0** | **0.00%** | None in catalog |
| **Unverified / Incomplete License Metadata** | **0** | **0.00%** | None in catalog |
| **Archival Source Originals Excluded from Public API** | **160** | **100.0%** | **Access Restricted (HTTP 403)** |
| **Approved Public 512x512 WebP Display Masters** | **160** | **100.0%** | **Publicly Accessible via API** |
| **Approved Public 128x128 WebP Thumbnails** | **160** | **100.0%** | **Publicly Accessible via API** |

---

## 3. CREATIVE COMMONS VERSIONING & COMPATIBILITY GOVERNANCE

### 3.1 Strict Prohibition on Relicensing Upstream Assets
A critical finding from this audit addresses Creative Commons version compatibility:
1. **Preservation of Upstream Versions:** Upstream licenses include CC BY-SA 2.0 (1 asset), CC BY-SA 2.5 (1 asset), CC BY-SA 3.0 (21 assets), and CC BY-SA 4.0 (72 assets).
2. **No Retroactive Upgrades:** Upstream photographs retain their original licensing terms exactly as recorded in `discovery_asset_provenance.json`. The FoodVision project does **NOT** claim or assume that historical CC BY-SA 2.0 or 3.0 assets can be unilaterally upgraded or relicensed under CC BY-SA 4.0.
3. **Derivative Asset Scope:** Only the generated $512 \times 512$ and $128 \times 128$ WebP files constitute modified derivative adaptations. Because CC BY-SA 4.0 permits adaptations under compatible versions, derivative images carry appropriate ShareAlike attribution notices without altering the archival original metadata.

### 3.2 Collective Work & Software Code Boundary
- **Separation of Media and Code:** The FoodVision AI codebase (PyTorch inference engines, FastAPI endpoints, TypeScript UI) constitutes an independent *Collective Work* and is completely distinct from the CC BY-SA photographic assets.
- **Copyleft Boundary:** Consuming or referencing an image URL via the API does **not** subject backend Python code, neural network checkpoint weights (`foodvision_v2.pth`), or frontend components to Creative Commons ShareAlike copyleft terms.

---

## 4. RUNTIME ENFORCEMENT & PUBLIC SERVING GATING

To prevent unauthorized, unverified, or unintended asset exposure, runtime enforcement was implemented in `DiscoveryCatalogService` and `discovery.py`:

```
Client Request: GET /api/discovery/assets/{asset_type}/{filename}
                             │
                             ▼
                 [Asset Type Check]
                 ├── asset_type == "originals"  ──► HTTP 403 Forbidden
                 └── asset_type not in (images, thumbnails) ──► HTTP 404 Not Found
                             │
                             ▼
                 [Path Traversal Check]
                 └── contains "..", "/", "\"   ──► HTTP 400 Bad Request
                             │
                             ▼
                 [Eligibility Index Gate]
                 └── filename in _public_filenames (160 verified)
                     ├── FALSE ───────────────► HTTP 404 Not Found
                     └── TRUE
                             │
                             ▼
                 [Physical Existence Check]
                 └── target_file.is_file()
                     ├── FALSE ───────────────► HTTP 404 Not Found
                     └── TRUE ────────────────► Stream FileResponse (image/webp)
```

### Core Security Guarantees:
1. **Archival Originals Blocked:** Direct public access to archival high-resolution originals (`backend/data/discovery_assets/originals/`) returns `HTTP 403 Forbidden`. This eliminates unnecessary network load, prevents hotlinking of uncompressed media, and restricts serving to optimized WebP derivatives.
2. **Catalog-Bound Serving:** Only filenames present in the active, validated catalog are served. Arbitrary file requests are blocked immediately with `HTTP 404 Not Found`.
3. **Zero Path Traversal:** Strict sequence filtering and `target_file.relative_to(asset_dir)` confinement prevent arbitrary filesystem reads.
4. **Information Leakage Prevention:** Error responses do not leak local Windows host paths or internal directory layouts.

---

## 5. ATTRIBUTION PRESENTATION REQUIREMENTS

The frontend and API client must observe the following presentation guidelines when displaying catalog items:

1. **Mandatory Fields:** For all 138 assets with `attribution_required == true`:
   - Photographer or creator name
   - Source repository name (Wikimedia Commons)
   - Exact license name and version (e.g. `CC BY-SA 4.0`, `CC BY 3.0`)
   - Direct clickable markdown or HTML link to the upstream media page (`source_url`)
   - Direct clickable link to the official license legal deed (`license_url`)
2. **Unobtrusive Display:** Attribution should be integrated into dish detail modals, drawer views, or info overlays without cluttering the primary food card grid.
3. **Public Domain Exemption:** The 22 Public Domain / CC0 dedicated images do not legally mandate attribution display, but source provenance is retained for complete institutional transparency.

---

## 6. AUDIT CONCLUSION & GATING STATUS

The photographic reference gallery is fully accounted for with complete, verified provenance records. All 160 assets satisfy redistribution criteria, archival originals are secured behind HTTP 403 gating, and attribution data is structured for frontend presentation in Phase 4D.

**Licensing & Provenance Audit Gate:** **PASSED — FULLY VERIFIED**

