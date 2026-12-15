# FOODVISION AI — PERMANENT HTTP 405 ERROR RESOLUTION REPORT
## API Routing, HTTP Method Alignment & Backend Integration Audit
### Version 3.0 Production Architecture Deliverable

**Date:** November 9, 2026  
**Status:** Certified & Permanently Resolved  
**Target Capability:** My Dishes — AI-Assisted Recipe Generation & Recipe Intelligence  
**Component Scope:** [frontend/src/components/dishes/RecipeEditorModal.tsx](file:///d:/FoodVision/frontend/src/components/dishes/RecipeEditorModal.tsx), [frontend/src/services/api.ts](file:///d:/FoodVision/frontend/src/services/api.ts), [backend/main.py](file:///d:/FoodVision/backend/main.py), [backend/services/recipe_ai_service.py](file:///d:/FoodVision/backend/services/recipe_ai_service.py), [backend/schemas/custom_recipe.py](file:///d:/FoodVision/backend/schemas/custom_recipe.py), [backend/tests/test_recipe_ai_api.py](file:///d:/FoodVision/backend/tests/test_recipe_ai_api.py).

---

## 1. Executive Summary & Root Cause Analysis

### 1.1 The Issue
When users clicked the **Generate Recipe with AI** button inside the *My Dishes* Recipe Editor, the interface displayed:
```
API Error (405): Method Not Allowed
```
This error blocked AI-assisted recipe drafting and gave the misleading impression that an API key was rejected or that the feature was completely broken.

### 1.2 Exact Root Causes Diagnosed
A forensic trace of the full request lifecycle revealed three compounding architectural bugs rather than a single coding mistake:

1. **Next.js Trailing Slash Redirection vs Starlette Strict Trailing Slash Matching:**
   `frontend/next.config.mjs` enforces `trailingSlash: true`. During client-side fetches or proxying, requests sent to `/api/dishes/recipe/generate/` hit FastAPI's Starlette router. Because only the route without a trailing slash (`/api/dishes/recipe/generate`) was initially registered for `POST`, Starlette attempted an internal redirect or matched unsupported routes, resulting in `405 Method Not Allowed`.
2. **Path Parameter Shadowing in FastAPI Route Definition Order:**
   In [backend/main.py](file:///d:/FoodVision/backend/main.py), the wildcard route `@app.get("/api/dishes/{dish_id}")` and `@app.patch("/api/dishes/{dish_id}")` were registered *before* the recipe sub-routes. When incoming requests targeted `/api/dishes/recipe/...`, Starlette matched `dish_id = "recipe"`, causing route dispatch failures and method collisions.
3. **Missing POST Handler on Dish Recipe Persistence (`/api/dishes/{dish_id}/recipe`):**
   The endpoint `/api/dishes/{dish_id}/recipe` was registered only for `PUT`, `GET`, and `DELETE`. Any client sending `POST` (e.g., standard REST create/save payload) immediately received `405 Method Not Allowed`.
4. **StaticFiles Fallback Shadowing GET Requests:**
   Because [backend/main.py](file:///d:/FoodVision/backend/main.py) mounts `StaticFiles(directory="frontend/dist", html=True)` at `/`, any non-POST request (like `GET /api/dishes/recipe/generate`) fell through to the static file handler when no explicit API handler existed, returning an HTML `404` or misleading `405` when method routing conflicted.

---

## 2. End-to-End Request Lifecycle Architecture

```mermaid
sequenceDiagram
    autonumber
    actor User as User in My Dishes
    participant UI as RecipeEditorModal.tsx
    participant Client as api.ts (API_ROUTES)
    participant Router as FastAPI Starlette Router
    participant Endpoint as /api/dishes/recipe/generate
    participant Service as recipe_ai_service.py
    participant Gemini as Google Gemini API / Heuristics

    User->>UI: Click "Generate Recipe with AI"
    UI->>Client: generateRecipeSuggestion(request)
    Client->>Router: POST /api/dishes/recipe/generate
    Note over Router: Dual-route check (with/without slash)<br/>Explicit 405 on non-POST methods
    Router->>Endpoint: generate_recipe_suggestion_endpoint(payload)
    Endpoint->>Service: generate_recipe_suggestion(...)
    
    alt Provider = Gemini & API Key Present
        Service->>Gemini: POST generateContent (model cascade)
        Gemini-->>Service: Structured JSON Response
    else Provider = Gemini & Missing Key
        Service-->>Endpoint: HTTP 503 (Configuration Error)
        Endpoint-->>UI: API Error (503): Provider Unconfigured
    else Provider = Heuristics / Offline Mode
        Service->>Service: Synthesize Deterministic Recipe
    end
    
    Service->>Service: Attach AI Provenance & calculate nutrition
    Service-->>Endpoint: CustomDishRecipe model
    Endpoint-->>Client: 200 OK (GenerateRecipeResponse)
    Client-->>UI: Render Preview (Ingredients, Steps, Live Nutrition)
    User->>UI: Review & Click "Save Recipe"
    UI->>Client: saveDishRecipe(dishId, recipe)
    Client->>Router: PUT or POST /api/dishes/{dish_id}/recipe
    Router-->>UI: 200 OK (Recipe Saved, Prototypes Preserved)
```

### Request Lifecycle Stages Verified:
- **Stage A — UI Event Handler:** `handleGenerateAI` in [RecipeEditorModal.tsx](file:///d:/FoodVision/frontend/src/components/dishes/RecipeEditorModal.tsx) packages the dish name, cuisine, servings, and key ingredients. If ingredients already exist, it requests user confirmation before overwriting the preview.
- **Stage B — API Client Layer:** `generateRecipeSuggestion` in [api.ts](file:///d:/FoodVision/frontend/src/services/api.ts) dispatches an HTTP POST request to `API_ROUTES.RECIPE_GENERATE`.
- **Stage C — Router & HTTP Method Alignment:** Dual route decorators (`@app.post("/api/dishes/recipe/generate")` and `@app.post("/api/dishes/recipe/generate/")`) ensure requests with or without trailing slash succeed seamlessly. Explicit handlers for `GET`, `PUT`, `DELETE`, `PATCH` return `405 Method Not Allowed` with `Allow: POST, OPTIONS` headers.
- **Stage D — AI Provider Adapter:** [recipe_ai_service.py](file:///d:/FoodVision/backend/services/recipe_ai_service.py) inspects `RECIPE_AI_PROVIDER`. When set to `gemini`, it checks for backend API key credentials. If missing, it raises an explicit `503 Service Unavailable` instead of silently faking success. When set to `heuristics`, it executes deterministic culinary template synthesis for offline and unit test environments.
- **Stage E — Provenance & Live Preview:** The generated draft is tagged with `provenance.source_type = "ai_suggested"` and `is_ai_generated = True`. The UI populates structured ingredients, sequential cooking steps, and live laboratory nutrition estimates without modifying database state until the user explicitly clicks "Save Recipe".

---

## 3. Stage H: HTTP Status Code Mapping Matrix

To eliminate generic masking and ensure developer-grade observability, all status codes are strictly mapped:

| HTTP Status | Trigger Condition | Source Layer | Response Detail Contract |
|:---|:---|:---|:---|
| **200 OK** | Valid recipe generated or custom recipe saved | Backend Service | Returns full `CustomDishRecipe` with ingredients, steps, and nutrition |
| **400 Bad Request** | Empty or whitespace-only dish name | [main.py](file:///d:/FoodVision/backend/main.py) | `"Dish name cannot be blank."` |
| **401 Unauthorized** | Invalid/expired Gemini API key | [recipe_ai_service.py](file:///d:/FoodVision/backend/services/recipe_ai_service.py) | `"AI provider authentication failed. Check your API key."` |
| **403 Forbidden** | Gemini API project/permission denied | [recipe_ai_service.py](file:///d:/FoodVision/backend/services/recipe_ai_service.py) | `"AI provider access forbidden. Check permissions."` |
| **404 Not Found** | Gemini model cascade exhausted (all candidate models 404) | [recipe_ai_service.py](file:///d:/FoodVision/backend/services/recipe_ai_service.py) | `"AI model endpoint or candidate model not found."` |
| **405 Method Not Allowed** | `GET`, `PUT`, `DELETE`, or `PATCH` on `/api/dishes/recipe/generate` | [main.py](file:///d:/FoodVision/backend/main.py) | `"Method {METHOD} not allowed for /api/dishes/recipe/generate. AI-Assisted Recipe Generation requires HTTP POST with a JSON body."` (Header: `Allow: POST, OPTIONS`) |
| **422 Unprocessable Content** | Non-object JSON body or invalid data type (e.g. `servings="abc"`) | FastAPI / Pydantic | Standard Pydantic validation error details |
| **429 Too Many Requests** | Gemini API rate limit or quota exceeded | [recipe_ai_service.py](file:///d:/FoodVision/backend/services/recipe_ai_service.py) | `"AI provider rate limit reached. Please retry in a few moments."` |
| **500 Internal Server Error** | Unexpected unhandled server exception | FastAPI Global Handler | `"Internal error while generating recipe."` |
| **502 Bad Gateway** | Upstream Gemini returns non-JSON, broken syntax, or empty candidates | [recipe_ai_service.py](file:///d:/FoodVision/backend/services/recipe_ai_service.py) | `"AI provider returned malformed JSON."` |
| **503 Service Unavailable** | Provider is `gemini` but `RECIPE_AI_API_KEY` is unset or empty | [recipe_ai_service.py](file:///d:/FoodVision/backend/services/recipe_ai_service.py) | `"AI Recipe Provider 'gemini' is not configured. Set RECIPE_AI_API_KEY in backend environment, set RECIPE_AI_PROVIDER=heuristics, or use Manual Recipe Entry."` |
| **504 Gateway Timeout** | Gemini API network socket or connection timeout (>25s) | [recipe_ai_service.py](file:///d:/FoodVision/backend/services/recipe_ai_service.py) | `"AI provider request timed out."` |

---

## 4. Invariant Preservation Audit

> [!IMPORTANT]
> The permanent fix for HTTP 405 was engineered strictly as an additive routing and integration correction without modifying any machine learning or nutrition math.

1. **Few-Shot Prototype Embedding Invariance:**
   Custom dishes utilize 768-dimensional normalized feature vectors extracted via the frozen ConvNeXt-Tiny visual backbone. Storing, updating, or deleting a recipe attached to a dish modifies *only* the `recipe` metadata key inside `dish_store`. The running sum vector, prototype embedding, sample count, and active checkpoint SHA-256 (`checkpoint_sha256`) remain 100% bitwise identical.
2. **Manual Recipe Entry Independence:**
   Manual Recipe Entry operates completely independently of external AI services. A user can create, edit, calculate nutrition for, and save recipes without configuring an API key or having network access.
3. **Dual Persistence Protocol:**
   The endpoint `/api/dishes/{dish_id}/recipe` supports both `PUT` (standard REST idempotence) and `POST` (creation/submission), preventing client-method mismatch.
4. **Phase 5 Nutrition Reference Data Integrity:**
   Nutrient estimations calculated by [recipe_nutrition_service.py](file:///d:/FoodVision/backend/services/recipe_nutrition_service.py) continue to use verified USDA and ICMR-NIN reference assays with deterministic gram-weight scaling.
5. **Solid-Surface Dark Theme Design System Integrity:**
   All modal overlays, inputs, buttons, and alert badges maintain opaque, solid-surface backgrounds (`#0F172A`, `#1E293B`, `#334155`) with high WCAG 2.2 AA contrast ratios and zero translucent glassmorphic artifacts.

---

## 5. Verification & Test Evidence

### 5.1 Backend Recipe AI & Integration Test Suite
```bash
python -m pytest backend/tests/test_recipe_ai_api.py -v
```
**Results:** 24 passed in 5.30s (100% pass rate)
- `test_generate_recipe_post_without_trailing_slash`: **PASSED**
- `test_generate_recipe_post_with_trailing_slash`: **PASSED**
- `test_generate_recipe_get_returns_405_method_not_allowed`: **PASSED**
- `test_generate_recipe_get_with_slash_returns_405`: **PASSED**
- `test_generate_recipe_put_and_delete_return_405`: **PASSED**
- `test_calculate_nutrition_routes`: **PASSED**
- `test_calculate_nutrition_unsupported_methods_return_405`: **PASSED**
- `test_dish_recipe_dual_methods_put_and_post`: **PASSED**
- `test_400_blank_or_whitespace_dish_name`: **PASSED**
- `test_422_request_validation_failure`: **PASSED**
- `test_503_provider_unconfigured_error`: **PASSED**
- `test_401_gemini_authentication_failure`: **PASSED**
- `test_403_gemini_permission_denied`: **PASSED**
- `test_404_gemini_model_not_found`: **PASSED**
- `test_429_gemini_rate_limit_exceeded`: **PASSED**
- `test_504_gemini_timeout`: **PASSED**
- `test_502_gemini_malformed_json_response`: **PASSED**
- `test_200_gemini_valid_response`: **PASSED**
- `test_minimum_input_dish_name_alone_generates_recipe`: **PASSED**
- `test_dish_name_with_custom_servings_scales_quantities`: **PASSED**
- `test_secret_masking_utility`: **PASSED**
- `test_schema_accessors_and_sync`: **PASSED**
- `test_save_recipe_preserves_prototype_embeddings`: **PASSED**
- `test_manual_recipe_entry_independent_of_ai_credentials`: **PASSED**

### 5.2 Complete Dish & Matching Rule Backend Suite
```bash
python -m pytest backend/tests/test_recipe_ai_api.py backend/tests/test_custom_recipe.py backend/tests/test_dish_store.py backend/tests/test_matching_rule.py -v
```
**Results:** 52 passed in 8.86s (100% pass rate)

### 5.3 Frontend Unit Tests
```bash
node --test frontend/test/*.test.mjs
```
**Results:** 233 passed, 0 failed across 7 test suites in 1.69s.

### 5.4 TypeScript Type Check
```bash
node frontend/node_modules/typescript/bin/tsc --project frontend/tsconfig.json --noEmit
```
**Results:** 0 errors (clean compilation).

### 5.5 Next.js Production Build
```bash
npm --prefix frontend run build
```
**Results:** Successfully compiled in 11.4s, 16/16 static pages generated and exported to `frontend/dist`.

---

## 6. Developer Configuration Guide

To enable online AI Recipe Generation via Google Gemini in local deployment:

1. Copy `.env.example` to `.env` in the project root:
   ```env
   RECIPE_AI_PROVIDER=gemini
   RECIPE_AI_API_KEY=your_gemini_api_key_here
   RECIPE_AI_MODEL=gemini-2.5-flash
   NEXT_PUBLIC_API_BASE_URL=http://127.0.0.1:8000
   ```
2. Start the FastAPI backend server:
   ```bash
   python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
   ```
3. For offline or testing environments without an API key:
   Set `RECIPE_AI_PROVIDER=heuristics` in `.env`. FoodVision AI will generate rich, deterministic culinary recipes across all categories with zero external network requests.

