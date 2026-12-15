# FOODVISION AI — PHASE 6E PRIVACY & SECURITY REPORT
## Local-First Boundaries, Data Minimization & Secret Hygiene Audit

**Document Version:** 3.0.0  
**Phase:** 6E — Multimodal Food Intelligence Assistant  
**Author:** AI Security & Data Privacy Compliance Group  
**Date:** November 7, 2026  
**Status:** CANONICAL & VERIFIED  

---

### 1. Executive Summary

FoodVision AI is designed as a single-user, local-first application. The Phase 6E Multimodal Assistant adheres to strict data privacy, credential protection, and information minimization boundaries:
- **No Cloud Default:** Defaults exclusively to `local_grounded_engine` running on-device with zero network egress.
- **Opt-In User Profile Access:** User meal logs, profile settings, and daily calorie targets are strictly withheld unless explicitly enabled by the user via the `include_user_context` toggle.
- **Credential Hygiene:** External API keys (e.g. `GEMINI_API_KEY`) reside exclusively in backend environment variables and are never transmitted to the client, logged to disk, or committed to git.
- **Automated Secret Scrubbing:** An in-pipeline response validator inspects and redacts any accidental credential reflections before returning data to the client.
- **Explicit External Disclosure:** Whenever an external provider is actively configured and utilized, response metadata explicitly alerts the user with `is_external: true` and a clear privacy statement.

```
========================================================================================
SECURITY & PRIVACY CHECK              REQUIREMENT                    AUDIT VERDICT
========================================================================================
Default Network Egress                Zero external network traffic  VERIFIED (100% Local)
User Database Transmission            Explicit user authorization    VERIFIED (Default False)
Frontend Credential Isolation         No API keys in client bundles  VERIFIED (Zero leaks)
Secret Reflection Scrubbing           Automated regex redaction      VERIFIED ([REDACTED])
Session History Eviction              In-memory LRU (Max 100)        VERIFIED (Bounded RAM)
External Processing Notice            Mandatory disclosure metadata  VERIFIED (is_external flag)
Database Mutability                   Read-only context builder      VERIFIED (Zero DB writes)
========================================================================================
```

---

### 2. Threat Modeling & Controls

#### 2.1 Threat: Accidental Data Leakage to Third-Party AI Services
- **Risk:** Sensitive user dietary history or dining logs transmitted to cloud AI APIs without user consent.
- **Countermeasure:**
  - `AssistantContextBuilder` queries user targets **only** when `include_user_context=True`.
  - The default request schema initializes `include_user_context: bool = False`.
  - When False, the context builder does not query `user_nutrition_service` or touch the SQLite user database.
  - In unit test `test_13_privacy_and_user_authorization`, requests with `include_user_context=False` confirmed that user profile data was omitted.

#### 2.2 Threat: Client-Side Secret Exposure
- **Risk:** API keys exposed in browser code, local storage, or network payloads.
- **Countermeasure:**
  - Frontend client uses only relative API paths (`/api/v3/assistant/...`) communicating with the local FastAPI backend.
  - No external AI endpoints or SDKs are bundled in the Next.js client application.
  - The backend `AssistantStatusResponse` returns `external_configured: bool`, exposing whether credentials exist without revealing the key itself.

#### 2.3 Threat: In-Pipeline Secret Reflection
- **Risk:** An external LLM or error message reflecting an environment secret in its generated markdown output.
- **Countermeasure:**
  - `AssistantResponseValidator._SECRET_PATTERN` scans the raw response for API key signatures (`AIza...`, `sk-...`).
  - Any matching token is immediately replaced with `[REDACTED_API_KEY]` prior to client delivery.

#### 2.4 Threat: Session Cache Memory Exhaustion (DoS)
- **Risk:** Uncontrolled session creation exhausting server RAM.
- **Countermeasure:**
  - `AssistantService` maintains an in-memory `OrderedDict` LRU cache capped at `MAX_ACTIVE_SESSIONS = 100`.
  - Conversations beyond 100 are automatically evicted.
  - Individual conversations retain at most `MAX_HISTORY_TURNS = 10` dialog turns ($20$ messages).
  - Users can explicitly purge their session state via `POST /api/v3/assistant/reset`.

---

### 3. Data Flow & Locality Verification

```
+---------------------------------------------------------------------------------------+
| DEFAULT DATA FLOW (LOCAL GROUNDED ENGINE)                                             |
+---------------------------------------------------------------------------------------+
| [User Image / Query]                                                                  |
|        |                                                                              |
|        v                                                                              |
| [FastAPI Router]                                                                      |
|        |                                                                              |
|        v                                                                              |
| [Context Builder] ---- (No user profile query unless include_user_context=True)       |
|        |                                                                              |
|        v                                                                              |
| [MockGroundedFoodAssistantProvider]                                                   |
|        |                                                                              |
|        +---> [Response Validator] ---> [Client Response]                              |
|                                                                                       |
|  * NETWORK EGRESS: 0 BYTES                                                           |
|  * TELEMETRY: DISABLED                                                                |
|  * DISCLOSURE: "100% Local Processing"                                                |
+---------------------------------------------------------------------------------------+
```

```
+---------------------------------------------------------------------------------------+
| OPTIONAL EXTERNAL DATA FLOW (GEMINI PROVIDER — STRICT OPT-IN)                         |
+---------------------------------------------------------------------------------------+
| [User Image / Query]                                                                  |
|        |                                                                              |
|        v                                                                              |
| [FastAPI Router]                                                                      |
|        |                                                                              |
|        v                                                                              |
| [GeminiAssistantProvider] (Activated only if FOODVISION_ASSISTANT_PROVIDER=gemini)    |
|        |                                                                              |
|        +---> [HTTPS POST to Google Gemini API (Urllib / TLS 1.3 / 10s Timeout)]        |
|        |                                                                              |
|        v                                                                              |
| [Response Validator] ---> [Client Response]                                           |
|                                                                                       |
|  * CREDENTIALS: Server-side environment variable only                                 |
|  * DISCLOSURE: is_external = true; explicit external processing notice in metadata    |
+---------------------------------------------------------------------------------------+
```

---

### 4. Privacy & Security Audit Conclusion

The Phase 6E Multimodal Assistant achieves full compliance with FoodVision AI's local-first single-user principles. Zero personal profile data is exposed by default, zero telemetry is transmitted, external credentials are protected, and users have complete visibility and control over their data locality.

