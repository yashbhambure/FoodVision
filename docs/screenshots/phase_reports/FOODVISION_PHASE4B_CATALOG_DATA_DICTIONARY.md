# FOODVISION AI — PHASE 4B
## Reference Gallery & Food Catalog Data Dictionary

**Document Version:** 1.0.0  
**Phase:** 4B — Reference Gallery, Dataset Curation & Embedding Foundation  
**Specification Level:** Production Data Engineering & Schema Definition  
**Target Catalog Size:** 160 Foundational Dishes  
**Storage Path:** `backend/data/discovery_catalog.json`  
**License Provenance Path:** `backend/data/discovery_asset_provenance.json`  
**Index Mapping Path:** `backend/data/discovery_index.json`  

---

## 1. ARCHITECTURAL OVERVIEW & PURPOSE

The FoodVision AI Reference Catalog is a curated, verified repository of foundational culinary dishes across 10 major global cuisines. It powers visual food discovery, multi-dish exploration, and dietary-aware reference matching.

The catalog is deliberately decoupled from live inference predictions and user data stores to uphold strict privacy, security, and reproducible scientific standards:
- **Zero Photographic Allergen Guarantee:** Photographic attributes are informational culinary tags, not clinical or biochemical diagnostic claims.
- **Explicit Provenance Stratification:** Authoritative reference nutrition is rigorously separated from estimated recipes and unavailable data.
- **Deterministic Array Alignments:** Every catalog record maps bijectively ($1:1$) to a precomputed 768-dimensional ConvNeXt-Tiny feature vector.

---

## 2. CATALOG CONTAINER SCHEMA (`discovery_catalog.json`)

The top-level container structure wraps the dish collection with metadata for integrity tracking:

| Field | Type | Required | Description | Example |
|---|---|---|---|---|
| `schema_version` | `string` | **Yes** | Semantic version of the data contract schema. | `"1.0"` |
| `catalog_version` | `string` | **Yes** | Release iteration of the food catalog dataset. | `"1.0.0"` |
| `generated_at` | `string` | **Yes** | ISO-8601 UTC timestamp of artifact creation. | `"2026-11-03T10:45:00Z"` |
| `total_foods` | `integer` | **Yes** | Exact count of valid dish entries in `foods`. | `160` |
| `foods` | `array[FoodRecord]` | **Yes** | Ordered array of foundational culinary entities. | `[...]` |

---

## 3. INDIVIDUAL FOOD RECORD SCHEMA (`FoodRecord`)

Each food entity within the `foods` array contains the following standardized attributes:

### 3.1 Primary Identification & Descriptive Metadata

| Field | Type | Required | Nullable | Validation Rules | Description |
|---|---|---|---|---|---|
| `food_id` | `string` | **Yes** | No | Pattern: `^dish_[a-z0-9_]+_[0-9]{3}$` | Unique, lowercase, deterministic dish identifier. |
| `name` | `string` | **Yes** | No | Non-empty string; length $\le 120$. | Canonical international English dish name. |
| `aliases` | `array[string]` | **Yes** | No | Array of strings; may be empty. | Common colloquial, regional, or native language alternate names. |
| `description` | `string` | **Yes** | No | Non-empty string; length $\le 500$. | Sensory, culinary, and preparation description of the dish. |

### 3.2 Culinary Taxonomy

| Field | Type | Required | Nullable | Valid Values / Constraints | Description |
|---|---|---|---|---|---|
| `cuisine` | `string` | **Yes** | No | `indian`, `italian`, `japanese`, `mediterranean`, `american`, `mexican`, `chinese`, `thai`, `middle_eastern`, `french` | Primary canonical culinary tradition. |
| `category` | `string` | **Yes** | No | `main_course`, `appetizer`, `street_food`, `salad`, `soup`, `breakfast`, `dessert`, `snack`, `beverage`, `baked_goods` | Primary meal course or dish typology. |
| `meal_type` | `string` | **Yes** | No | `breakfast`, `lunch`, `dinner`, `snack`, `dessert` | Standard consumption occasion. |
| `culinary_tags` | `array[string]` | **Yes** | No | Lowercase snake_case tokens. | Descriptive culinary attributes (e.g., `fermented`, `spicy`, `high_protein`, `comfort_food`). |

### 3.3 Recipe Ingredients & Dietary Profiling

| Field | Type | Required | Nullable | Valid Values / Constraints | Description |
|---|---|---|---|---|---|
| `ingredients` | `array[string]` | **Yes** | No | Non-empty list of culinary components. | Key ingredients typically present in standard preparations. |
| `dietary_flags` | `object` | **Yes** | No | See Table 3.3.1 below. | Conservative dietary classification based on standard ingredients. |

#### Table 3.3.1: `dietary_flags` Attributes
| Flag | Type | Nullable | Default | Conservative Classification Rationale |
|---|---|---|---|---|
| `is_vegetarian` | `boolean` | No | False | True if dish contains no meat, poultry, fish, or seafood. |
| `is_vegan` | `boolean` | No | False | True if dish contains no meat, eggs, dairy, honey, or animal derivatives. |
| `is_gluten_free` | `boolean` | No | False | True only if standard recipe contains zero wheat, barley, rye, or malt ingredients. |
| `is_dairy_free` | `boolean` | No | False | True only if standard recipe contains zero butter, cream, milk, cheese, or ghee. |
| `is_nut_free` | `boolean` | No | False | True only if standard recipe contains zero peanuts or tree nuts (almonds, cashews, walnuts, etc.). |

> [!WARNING]
> Dietary flags in the discovery catalog are intended exclusively for filtering and exploratory discovery. They must NEVER be displayed as clinical allergen-safety guarantees or cross-contamination certifications.

---

### 3.4 Serving Assumptions & Physical Metrics

| Field | Type | Required | Nullable | Valid Values / Constraints | Description |
|---|---|---|---|---|---|
| `serving_assumptions` | `object` | **Yes** | No | Sub-fields: `standard_portion_desc`, `portion_weight_g`. | Reference portion basis for nutrition calculations. |
| `serving_assumptions.standard_portion_desc` | `string` | **Yes** | No | Non-empty human-readable description. | Plain English portion description (e.g., `"1 medium slice (~107g)"`). |
| `serving_assumptions.portion_weight_g` | `number` | **Yes** | No | Float $> 0.0$. | Net edible weight of the standard serving in grams. |

---

### 3.5 Nutritional Profile & Provenance Stratification

| Field | Type | Required | Nullable | Valid Values / Constraints | Description |
|---|---|---|---|---|---|
| `nutrition_provenance` | `string` | **Yes** | No | `verified_reference_match`, `estimated_reference_match`, `unavailable` | Data reliability classification. |
| `nutrition_summary` | `object` | **Yes** | Yes | Null allowed only if provenance is `unavailable`. | Macronutrient and micronutrient summary for 1 standard serving. |
| `nutrition_summary.calories_kcal` | `number` | **Yes** | No | Value $\ge 0.0$. | Total energy in kilocalories per standard portion. |
| `nutrition_summary.protein_g` | `number` | **Yes** | No | Value $\ge 0.0$. | Protein content in grams. |
| `nutrition_summary.carbohydrates_g` | `number` | **Yes** | No | Value $\ge 0.0$. | Total carbohydrates in grams. |
| `nutrition_summary.fat_g` | `number` | **Yes** | No | Value $\ge 0.0$. | Total lipid fats in grams. |
| `nutrition_summary.fiber_g` | `number` | **Yes** | No | Value $\ge 0.0$. | Dietary fiber in grams. |
| `nutrition_summary.sodium_mg` | `number` | **Yes** | No | Value $\ge 0.0$. | Sodium in milligrams. |

#### Distinction Between Numerical Zero and Null / Unknown
- `0.0`: The nutrient is physically absent or below analytical detection thresholds (e.g., `carbohydrates_g: 0.0` for grilled strip steak).
- `null`: The nutrient was not measured, is unverified, or cannot be reliably estimated.

---

### 3.6 Media Asset References

All media paths are relative to the project repository root and strictly prohibit parent path traversal (`..`):

| Field | Type | Required | Nullable | Example Format | Description |
|---|---|---|---|---|---|
| `media.master_image` | `string` | **Yes** | No | `backend/data/discovery_assets/images/{food_id}.webp` | Standardized $512 \times 512$ square RGB WebP display image. |
| `media.thumbnail_image` | `string` | **Yes** | No | `backend/data/discovery_assets/thumbnails/{food_id}.webp` | Standardized $128 \times 128$ square RGB WebP thumbnail image. |
| `media.original_image` | `string` | **Yes** | No | `backend/data/discovery_assets/originals/{food_id}.{ext}` | Archival source photograph preserving original resolution. |
| `image_provenance_id` | `string` | **Yes** | No | `asset_{food_id}` | Foreign key referencing the license record in provenance manifest. |

---

### 3.7 Precomputed Embedding Index Reference

| Field | Type | Required | Nullable | Constraints | Description |
|---|---|---|---|---|---|
| `embedding_metadata.model_id` | `string` | **Yes** | No | `"convnext_tiny"` | Approved feature extractor identifier. |
| `embedding_metadata.checkpoint_file` | `string` | **Yes** | No | `"backend/foodvision_v2.pth"` | Checkpoint source from which features were extracted. |
| `embedding_metadata.embedding_dim` | `integer` | **Yes** | No | Exactly `768`. | Vector length. |
| `embedding_metadata.embedding_row` | `integer` | **Yes** | No | $0 \le \text{row} < \text{total\_foods}$. | 0-indexed row position in `discovery_embeddings.npy`. |

---

## 4. ASSET PROVENANCE SCHEMA (`discovery_asset_provenance.json`)

Tracks copyright, licensing terms, modification rights, and cryptographic digests for every photograph:

| Field | Type | Required | Description |
|---|---|---|---|
| `asset_id` | `string` | **Yes** | Unique asset key (`asset_dish_...`). |
| `food_id` | `string` | **Yes** | Associated catalog dish foreign key. |
| `source_name` | `string` | **Yes** | Repository library name (e.g., `"Wikimedia Commons"`). |
| `source_url` | `string` | **Yes** | Canonical web page URL describing the original asset and licensing. |
| `original_image_url` | `string` | **Yes** | Direct URL to raw photograph download. |
| `photographer` | `string` | **Yes** | Documented photographer, artist, or copyright claimant. |
| `license_name` | `string` | **Yes** | Formal license name (e.g., `"CC BY-SA 4.0"`, `"CC0 1.0"`, `"Public Domain"`). |
| `license_url` | `string` | **Yes** | Official Creative Commons or public-domain deed URL. |
| `license_version` | `string` | **Yes** | Version number (e.g., `"4.0"`, `"3.0"`, `"1.0"`, `"N/A"`). |
| `attribution_required` | `boolean` | **Yes** | True if license mandates photographer attribution on display. |
| `attribution_text` | `string` | **Yes** | Pre-formatted display attribution string. |
| `commercial_use_allowed` | `boolean` | **Yes** | Must be `true` for production eligibility. |
| `redistribution_allowed` | `boolean` | **Yes** | Must be `true` for bundling and gallery serving. |
| `modification_allowed` | `boolean` | **Yes** | Must be `true` for cropping and WebP thumbnail conversion. |
| `license_verified` | `boolean` | **Yes** | True if programmatically or manually audited. |
| `verification_date` | `string` | **Yes** | Date on which terms were audited (`"YYYY-MM-DD"`). |
| `sha256` | `string` | **Yes** | 64-character hex digest of original asset bytes. |
| `display_sha256` | `string` | **Yes** | 64-character hex digest of 512x512 WebP master. |
| `thumbnail_sha256` | `string` | **Yes** | 64-character hex digest of 128x128 WebP thumbnail. |
| `original_width` | `integer` | **Yes** | Native pixel width before transformation. |
| `original_height` | `integer` | **Yes** | Native pixel height before transformation. |
| `file_format` | `string` | **Yes** | Format extension (`"JPEG"`, `"PNG"`, `"WEBP"`). |
| `review_status` | `string` | **Yes** | `"verified"`, `"pending_legal_review"`, `"rejected"`. |
| `review_notes` | `string` | **Yes** | Auditor rationale and eligibility justification. |

---

## 5. EMBEDDING INDEX SCHEMA (`discovery_index.json`)

Provides deterministic bi-directional lookups between catalog IDs and NumPy array indices:

| Field | Type | Description |
|---|---|---|
| `schema_version` | `string` | Index contract version (`"1.0"`). |
| `catalog_version` | `string` | Catalog release tag (`"1.0.0"`). |
| `model_id` | `string` | Fixed: `"convnext_tiny"`. |
| `checkpoint_sha256` | `string` | Fixed: `"08d362a43830090f8729ecb341bf6a6414bcdd01ca8ee69fb69d0b730f7f4753"`. |
| `preprocessing_transform` | `string` | Fixed: `"TRANSFORMS['A'] (Resize 256, CenterCrop 224, ImageNet normalization)"`. |
| `embedding_dimension` | `integer` | Fixed: `768`. |
| `matrix_shape` | `array[integer]` | Exactly `[160, 768]`. |
| `dtype` | `string` | Fixed: `"float16"`. |
| `total_embeddings` | `integer` | Exact row count: `160`. |
| `mappings` | `array[object]` | Linear array of `{food_id, row_index, asset_id, food_name, cuisine, category}`. |
| `food_id_to_row` | `object` | Fast lookup: `{ "dish_id": row_int }`. |
| `row_to_food_id` | `object` | Reverse lookup: `{ "row_int": "dish_id" }`. |

