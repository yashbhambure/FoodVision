# FOODVISION AI — PHASE 6E API REFERENCE
## Multimodal Food Intelligence Assistant REST Interface Specification

**Document Version:** 3.0.0  
**Phase:** 6E — Multimodal Food Intelligence Assistant  
**Author:** AI Systems Lead Architect & API Standards Group  
**Date:** November 7, 2026  
**Status:** CANONICAL & VERIFIED  

---

### 1. Overview & Router Mounting

The Phase 6E Assistant API endpoints are mounted under:

```
/api/v3/assistant
```

All models are validated using Pydantic v2 schemas in `backend/schemas/assistant_v3.py` and served by `backend/routers/assistant_v3.py`.

```
========================================================================================
METHOD    ENDPOINT                   PAYLOAD FORMAT          PURPOSE
========================================================================================
POST      /api/v3/assistant/chat     JSON or multipart/form  Multi-turn conversational Q&A
POST      /api/v3/assistant/reset    JSON or form-data       Reset session history
GET       /api/v3/assistant/status   None                    Provider readiness & privacy
========================================================================================
```

---

### 2. Endpoint Specifications

#### 2.1 POST `/api/v3/assistant/chat`

Conversational endpoint for multimodal food intelligence. Supports both JSON queries (for text-based follow-ups or client-extracted context) and `multipart/form-data` uploads (with food photograph and contextual form fields).

##### A. Application/JSON Mode:
Headers:
`Content-Type: application/json`

Request Body (`AssistantChatRequest`):
```json
{
  "message": "Which food contributes the most calories and what is the macro breakdown?",
  "conversation_id": "conv_a8f192bc0144",
  "context": {
    "dish_name": "Margherita Pizza",
    "raw_class": "pizza",
    "dish_confidence": 0.942,
    "is_low_confidence": false,
    "portion_mass_g": 260.0,
    "portion_is_user_confirmed": false,
    "calories_kcal": 680.0,
    "protein_g": 24.0,
    "carbs_g": 84.0,
    "fat_g": 28.0,
    "fiber_g": 4.5,
    "sodium_mg": 920.0,
    "visually_detected_ingredients": ["mozzarella_cheese"],
    "recipe_inferred_ingredients": ["wheat_flour", "tomato_sauce", "olive_oil"]
  },
  "include_user_context": false
}
```

##### B. Multipart/Form-Data Mode:
Headers:
`Content-Type: multipart/form-data`

| Parameter | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| `message` | string | Yes | User inquiry or follow-up question |
| `file` | Binary File | No | Food photo (`image/jpeg`, `image/png`, `image/webp`). Max $15\text{ MB}$. |
| `conversation_id` | string | No | Session identifier |
| `context_json` | string | No | Stringified `AssistantContextInput` |
| `include_user_context` | boolean | No | Default `false` (opt-in for user target comparison) |

##### Response (`AssistantChatResponse`):
```json
{
  "success": true,
  "conversation_id": "conv_a8f192bc0144",
  "reply": "### Nutritional Breakdown for Margherita Pizza\n\nFor the estimated **260.0g** serving, this meal delivers approximately **680.0 kcal**:\n\n- **Carbohydrates** contributes the largest share of energy (~49.4% of macronutrient calories).\n- **Protein:** 24.0g (96.0 kcal)\n- **Carbohydrates:** 84.0g (336.0 kcal)\n- **Dietary Fat:** 28.0g (252.0 kcal)\n- **Dietary Fiber:** 4.5g\n- **Sodium:** 920.0mg",
  "grounded_references": [
    {
      "entity_type": "dish",
      "entity_name": "Margherita Pizza",
      "value": "94.2%",
      "provenance": "ConvNeXt-Tiny Food-101 Classifier"
    },
    {
      "entity_type": "portion",
      "entity_name": "Estimated Mass",
      "value": "260.0g",
      "provenance": "Phase 6C 3D Volume Estimator"
    },
    {
      "entity_type": "nutrient",
      "entity_name": "Energy",
      "value": "680.0 kcal",
      "provenance": "Phase 5 Nutrition Calculator"
    }
  ],
  "uncertainty_notes": [
    "Optical Portion Approximation: Mass is estimated from pixel area and 3D geometric heuristics without physical mass measurement."
  ],
  "disclaimers": [
    "Dietary & Nutritional Notice: Nutrition estimates are derived from standard reference databases and optical volume approximations, not a chemical assay.",
    "Medical Disclaimer: FoodVision AI does not provide medical diagnoses, clinical allergy guarantees, or therapeutic dietary advice."
  ],
  "provider_metadata": {
    "provider_name": "local_grounded_engine",
    "provider_type": "local",
    "model": "FoodVision-Grounded-RuleEngine-v3",
    "is_external": false,
    "privacy_disclosure": "100% Local Processing: All conversation, analysis context, and image data remain entirely on this machine. No external services or cloud APIs are contacted.",
    "latency_ms": 3.82,
    "grounded_data_points": 3
  }
}
```

##### Status Codes:
- `200 OK`: Successful response.
- `415 Unsupported Media Type`: Non-image file uploaded in multipart mode.
- `422 Unprocessable Entity`: Corrupt image bytes, missing message, or invalid JSON schema.
- `500 Internal Server Error`: Unexpected service failure.
- `503 Service Unavailable`: External provider timeout or missing configuration when explicitly requested.

---

#### 2.2 POST `/api/v3/assistant/reset`

Clears multi-turn conversation memory for a specified conversation ID.

##### Request (JSON):
```json
{
  "conversation_id": "conv_a8f192bc0144"
}
```

##### Response:
```json
{
  "success": true,
  "conversation_id": "conv_a8f192bc0144",
  "message": "Conversation history successfully cleared."
}
```

---

#### 2.3 GET `/api/v3/assistant/status`

Inspects active provider status, locality, privacy notices, and operational capabilities.

##### Response:
```json
{
  "provider_name": "local_grounded_engine",
  "provider_type": "local",
  "is_external": false,
  "model": "FoodVision-Grounded-RuleEngine-v3",
  "privacy_disclosure": "100% Local Processing: All conversation, analysis context, and image data remain entirely on this machine. No external services or cloud APIs are contacted.",
  "capabilities": [
    "image_food_understanding",
    "nutrition_explanation",
    "portion_interpretation",
    "ingredient_analysis",
    "allergen_identification",
    "uncertainty_disclosure",
    "context_aware_qna"
  ],
  "external_configured": false
}
```

---

### 3. Client Usage Examples

#### 3.1 TypeScript API Client (`frontend/src/services/api.ts`)
```typescript
import { sendAssistantMessageV3, resetAssistantConversationV3 } from '@/services/api';

// 1. Text Query with Active Context
const response = await sendAssistantMessageV3({
  message: "Why is this nutrition estimate approximate?",
  conversationId: "conv_123",
  context: {
    dish_name: "Burger",
    calories_kcal: 550,
    portion_mass_g: 220
  },
  includeUserContext: false
});

// 2. Multimodal Photo Upload Query
const photoResponse = await sendAssistantMessageV3({
  message: "What food is this and what are the main nutrients?",
  file: uploadedImageFile,
  conversationId: "conv_123"
});

// 3. Reset Session History
await resetAssistantConversationV3("conv_123");
```

#### 3.2 cURL CLI Invocation
```bash
# Check provider readiness & privacy
curl -X GET "http://localhost:8000/api/v3/assistant/status" \
  -H "Accept: application/json"

# Send JSON chat query
curl -X POST "http://localhost:8000/api/v3/assistant/chat" \
  -H "Content-Type: application/json" \
  -d '{"message": "What is this food?", "context": {"dish_name": "Pizza", "calories_kcal": 650}}'

# Send photo inquiry
curl -X POST "http://localhost:8000/api/v3/assistant/chat" \
  -F "message=Explain this dish" \
  -F "file=@frontend/public/samples/pizza.jpg"
```

