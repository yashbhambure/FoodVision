# FOODVISION AI — SECURITY & PRIVACY STATEMENT
## Security Architecture, Data Sovereignty, and Privacy Management

**Project:** FoodVision AI  
**Release:** Version 2.0 (Phase 5F Final Release)  
**Document Classification:** Security & Privacy Architectural Reference  
**Date:** November 7, 2026  
**Status:** VERIFIED (Local Single-User Architecture)  

---

## 1. SECURITY ARCHITECTURE PRINCIPLES

FoodVision AI is engineered from the ground up on the principle of **absolute local data sovereignty**.

### Core Tenets:
1. **Local-First Boundary:** All image processing, deep learning inferences, relational database queries, and analytics calculations execute strictly within the host machine's memory and local disk.
2. **Zero Cloud Telemetry:** No user images, classification outcomes, dietary targets, consumption logs, or analytics metrics are transmitted to any remote cloud endpoint, telemetry service, or analytics tracker.
3. **Implicit Single-User Isolation:** All internal database operations are bound to a single, server-managed identity (`profile_id = 'default_user'`). The API rejects or ignores caller-supplied profile IDs, eliminating multi-tenant horizontal privilege escalation attacks.

---

## 2. INPUT VALIDATION & INJECTION DEFENSES

FoodVision AI implements layered validation across all user-controlled inputs to defend against injection attacks, buffer overflows, and malformed data payloads.

### 2.1 SQL Injection Protection
- **100% Parameterized Queries:** All database interactions in `NutritionRepository` execute using SQLite parameter substitution (`?` positional bindings or `:named` bindings).
- **Zero String Concatenation:** No user-supplied food names, query strings, notes, or IDs are concatenated into SQL statement strings.
- **Automated Verification:** Verified in Stage 5F-D across automated injection payloads (` Masala' UNION SELECT ...`, `' OR '1'='1`). All queries execute as literal string arguments with zero SQL syntax expansion.

### 2.2 Path Traversal Prevention
- **Discovery Asset Route (`/api/discovery/assets/{asset_type}/{filename}`):**
  1. Restricts `asset_type` strictly to the literal strings `'thumbnails'` or `'images'`.
  2. Restricts `filename` to alphanumeric characters, underscores, and `.webp`.
  3. Validates the resolved target path using `os.path.commonpath` or strict path equality to ensure files cannot escape the designated catalog asset directory.
  4. Path traversal payloads (`..%5C..%5Cwindows%5Csystem32`, `..test.webp`, `../../backend/data/foodvision_user.db`) are intercepted and rejected with `400 Bad Request` or `404 Not Found`.

### 2.3 Request Body Validation via Pydantic
- All JSON payloads are parsed and validated by strict Pydantic models.
- Numeric constraints enforce clinical sanity ranges:
  - Energy: 500.0 – 5,000.0 kcal (`Ge(500.0)`, `Le(5000.0)`)
  - Protein: 10.0 – 400.0 g (`Ge(10.0)`, `Le(400.0)`)
  - Carbs: 10.0 – 600.0 g (`Ge(10.0)`, `Le(600.0)`)
  - Fat: 10.0 – 300.0 g (`Ge(10.0)`, `Le(300.0)`)
  - Fiber: 0.0 – 100.0 g (`Ge(0.0)`, `Le(100.0)`)
  - Sodium: 0.0 – 5,000.0 mg (`Ge(0.0)`, `Le(5000.0)`)
  - Consumed Weight: strictly `> 0.0 g`
- Non-numeric inputs (e.g. `{"calories_kcal": "not_a_number"}`) and negative portion sizes are rejected immediately with `422 Unprocessable Entity`.

---

## 3. UPLOAD PIPELINE SECURITY & IMAGE VALIDATION

Uploaded images present significant security risks (decompression bombs, malformed file headers, MIME spoofing). FoodVision AI enforces strict pre-inference raster validation (`backend/image_validator.py`):

1. **Payload Size Cap:** Uploads exceeding **15 MB** are rejected immediately by ASGI middleware with `413 Request Entity Too Large` before memory allocation.
2. **Pillow Structural Decode:** Uploaded byte buffers are opened and verified via `PIL.Image.open()` and `image.verify()`. Truncated byte streams, corrupt JPEG markers, or zero-byte files raise `422 Unprocessable Entity`.
3. **MIME Spoofing Protection:** Uploads masquerading as images (e.g. HTML files, shell scripts, or executable binaries renamed with `.jpg` extensions) fail raster parsing and return `422 Unprocessable Entity`.
4. **Decompression Bomb Protection:** Pillow's `Image.MAX_IMAGE_PIXELS` setting prevents allocation of excessive memory buffers from crafted pixel-bomb payloads.
5. **EXIF Metadata Stripping:** Prior to tensor conversion, all EXIF metadata (camera serials, GPS coordinates, device timestamps) is discarded during PIL RGB conversion, protecting user privacy.

---

## 4. DATA SOVEREIGNTY, EXPORT & PORTABILITY

In accordance with modern data sovereignty and privacy standards (GDPR / CCPA principles):

### 4.1 Storage Accounting & Inventory
- `GET /api/nutrition/privacy/inventory` provides a transparent audit of all stored user records, including:
  - Profile existence and default user ID.
  - Total count of consumed meal logs.
  - Total count of saved meal plans.
  - Oldest and newest record timestamps.
  - Exact SQLite database file size in bytes.

### 4.2 Complete User Data Export
- **JSON Portability (`GET /api/nutrition/privacy/export?format=json`):** Exports a single, structured JSON document containing the complete user nutrition profile, targets, dietary preferences, complete meal log history, and saved meal plans.
- **CSV Portability (`GET /api/nutrition/privacy/export?format=csv&section=meal_logs`):** Exports a tabular CSV file of all consumed meal records with individual macro columns, portion masses, and timestamps.

---

## 5. DATA ERASURE & LIFECYCLE MANAGEMENT

FoodVision AI provides three tiers of granular data deletion to ensure users maintain complete control over their personal records:

### 5.1 Tier 1: Selective Deletion
- Single meal logs can be removed via `DELETE /api/nutrition/logs/{id}`.
- Saved meal plans can be deleted via `DELETE /api/nutrition/plans/{id}`.
- Plan deletion cascades `ON DELETE SET NULL` to `meal_logs.plan_id`, ensuring historical consumption logs are not unintentionally destroyed.

### 5.2 Tier 2: Profile Target Reset
- `POST /api/nutrition/privacy/profile-reset` resets nutritional targets (calories, protein, carbs, fat, fiber, sodium) and dietary flags to baseline defaults.
- All historical meal logs and saved meal plans are preserved.
- **Mandatory Safety Rule:** `disclaimer_acknowledged` is reset to `false`.

### 5.3 Tier 3: Atomic Full Data Purge
- `DELETE /api/nutrition/privacy/user-data` executes inside a single atomic SQLite transaction:
  1. Purges all rows from `meal_logs`.
  2. Purges all rows from `saved_meal_plans`.
  3. Resets `user_nutrition_profile` targets and dietary flags to default baseline values.
  4. Resets `disclaimer_acknowledged` to `0` (`false`).
- **Required Confirmation Token:** To prevent accidental catastrophic data loss, the caller must supply the exact confirmation phrase in the request body:
  ```json
  {
    "confirmation_phrase": "DELETE MY FOODVISION DATA"
  }
  ```
  Any variation or omission aborts the request with `422 Unprocessable Entity` with zero database changes.

---

## 6. BOUNDARIES & HONEST SECURITY DISCLOSURES

In accordance with strict technical integrity standards, FoodVision AI discloses the following boundaries:

1. **No Multi-User Authentication:** The software is designed for single-user local deployment. It does **not** include password hashing, JWT sessions, OAuth, or role-based access control (RBAC). It must not be deployed to public internet interfaces without an external authenticating reverse proxy (e.g. Caddy, Nginx with HTTP Basic Auth / OAuth2-proxy).
2. **Local Storage Encryption:** The canonical database `backend/data/foodvision_user.db` is an unencrypted standard SQLite file. Protection against unauthorized local access relies on host operating system file permissions and disk encryption (e.g. Windows BitLocker, Linux LUKS).
3. **Browser `localStorage` Boundaries:** The frontend stores non-sensitive UI display settings (active theme, temporary catalog filter states) in browser `localStorage`. These settings are managed by the browser engine and are not backed up or purged by the backend SQLite export/deletion endpoints.
4. **No Cryptographic Multi-Pass Disk Shredding:** Data deletion executes via SQLite `DELETE` operations. While rows are purged from SQLite B-Trees, residual data may remain in free SQLite database pages until a `VACUUM` command is issued, and on solid-state drives subject to wear-leveling algorithms.
5. **No External Security Certification:** The application has not been subjected to external commercial penetration testing, SOC 2 Type II audit, or HIPAA compliance certification. Security guarantees derive strictly from internal code audits, automated regression suites, and local-first architectural containment.

