"""
backend/schemas/assistant_v3.py
===============================
Pydantic v2 data models for FoodVision AI Phase 6E:
Multimodal Food Intelligence Assistant.

Guarantees:
- Provider-independent conversational schemas
- Explicit separation of visually detected vs. recipe-inferred context
- Distinction of estimated portions from user-confirmed weights
- Tracking of grounded references, uncertainty notes, and privacy disclosures
- Strict avoidance of fabricated nutrition or confidence figures
"""

from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, Field


AssistantMessageRole = Literal["user", "assistant", "system"]


class ChatMessage(BaseModel):
    """Single message entry within a conversational turn."""
    role: AssistantMessageRole = Field(..., description="Message author role")
    content: str = Field(..., min_length=1, max_length=5000, description="Message body text")
    timestamp: Optional[float] = Field(None, description="Unix timestamp of message creation")


class GroundedReferenceItem(BaseModel):
    """Specific empirical data point referenced and grounded in the assistant's reply."""
    entity_type: str = Field(..., description="Category: 'dish', 'portion', 'nutrient', 'ingredient', 'allergen'")
    entity_name: str = Field(..., description="Display label for the referenced entity")
    value: Optional[str] = Field(None, description="Value or formatted magnitude (e.g. '680 kcal', '280g', '84.1%')")
    provenance: Optional[str] = Field(None, description="Authoritative origin (e.g. 'Food-101 ConvNeXt', 'USDA FDC')")


class AssistantProviderMetadata(BaseModel):
    """Metadata regarding the active AI provider that serviced the request."""
    provider_name: str = Field(..., description="Identifier of the serving provider")
    provider_type: Literal["local", "external"] = Field(..., description="Execution locality ('local' or 'external')")
    model: Optional[str] = Field(None, description="Model family or checkpoint identifier")
    is_external: bool = Field(..., description="Whether user data was transmitted outside the local machine")
    privacy_disclosure: str = Field(..., description="Mandatory privacy notice detailing data handling")
    latency_ms: float = Field(..., ge=0.0, description="Processing latency of the provider in milliseconds")
    grounded_data_points: int = Field(0, ge=0, description="Count of structured context points actively referenced")


class AssistantContextInput(BaseModel):
    """Structured analysis context passed from the active analyzer session."""
    dish_name: Optional[str] = Field(None, description="Predicted dish display name")
    raw_class: Optional[str] = Field(None, description="Canonical snake_case dish identifier")
    dish_confidence: Optional[float] = Field(None, ge=0.0, le=1.0, description="Classification confidence")
    is_low_confidence: Optional[bool] = Field(None, description="Flag indicating classifier uncertainty (< 0.40)")
    top_predictions: Optional[List[Dict[str, Any]]] = Field(None, description="Top-5 candidate predictions")

    # Phase 6C Portion Context
    portion_mass_g: Optional[float] = Field(None, ge=0.0, description="Estimated or confirmed portion mass in grams")
    portion_is_user_confirmed: Optional[bool] = Field(False, description="True if weight confirmed by user; False if optical estimate")
    portion_reference_object: Optional[str] = Field(None, description="Dining reference object used for scale calibration")
    portion_uncertainty_range: Optional[List[float]] = Field(None, description="[min_g, max_g] credible bounds")

    # Phase 5 Nutrition Context
    calories_kcal: Optional[float] = Field(None, ge=0.0, description="Estimated total energy in kilocalories")
    protein_g: Optional[float] = Field(None, ge=0.0, description="Protein in grams")
    carbs_g: Optional[float] = Field(None, ge=0.0, description="Total carbohydrates in grams")
    fat_g: Optional[float] = Field(None, ge=0.0, description="Total dietary fat in grams")
    fiber_g: Optional[float] = Field(None, ge=0.0, description="Dietary fiber in grams (nullable if unassayed)")
    sodium_mg: Optional[float] = Field(None, ge=0.0, description="Sodium in milligrams (nullable if unassayed)")
    incomplete_nutrients: Optional[List[str]] = Field(None, description="Nutrients lacking laboratory assays")

    # Phase 6D Ingredient & Dietary Context
    visually_detected_ingredients: Optional[List[str]] = Field(None, description="Ingredients isolated via optical segmentation")
    recipe_inferred_ingredients: Optional[List[str]] = Field(None, description="Ingredients inferred from canonical culinary recipes")
    potential_allergens: Optional[List[str]] = Field(None, description="Common allergens detected or inferred")
    dietary_profile: Optional[Dict[str, Optional[bool]]] = Field(None, description="Three-state dietary compliance flags")

    # Phase 6A Multi-Food Context
    multi_food_items: Optional[List[Dict[str, Any]]] = Field(None, description="Multiple food items detected in the image")

    # Authorized User Context (Strict user opt-in)
    user_daily_target_calories: Optional[float] = Field(None, ge=0.0, description="User's authorized daily calorie budget")


class AssistantChatRequest(BaseModel):
    """Payload for conversational assistant interactions."""
    message: str = Field(..., min_length=1, max_length=2000, description="User query or follow-up question")
    conversation_id: Optional[str] = Field(None, description="Session conversation identifier for multi-turn dialogues")
    context: Optional[AssistantContextInput] = Field(None, description="Structured analysis context from current analyzer state")
    include_user_context: bool = Field(False, description="User opt-in to include daily targets and logged meal comparisons")


class AssistantChatResponse(BaseModel):
    """Structured response returned by the assistant."""
    success: bool = Field(True, description="Interaction status indicator")
    conversation_id: str = Field(..., description="Active session conversation identifier")
    reply: str = Field(..., description="Markdown-formatted conversational answer")
    grounded_references: List[GroundedReferenceItem] = Field(default_factory=list, description="Specific grounded evidence cited")
    uncertainty_notes: List[str] = Field(default_factory=list, description="Explanations of optical or nutritional uncertainty")
    disclaimers: List[str] = Field(default_factory=list, description="Medical, allergen, and chemical limitations")
    provider_metadata: AssistantProviderMetadata = Field(..., description="Audit details of serving provider")


class AssistantResetRequest(BaseModel):
    """Request to clear active multi-turn conversation memory."""
    conversation_id: str = Field(..., description="Conversation identifier to purge")


class AssistantResetResponse(BaseModel):
    """Confirmation of conversation reset."""
    success: bool = Field(True, description="Status of reset operation")
    conversation_id: str = Field(..., description="Conversation identifier cleared")
    message: str = Field("Conversation history successfully cleared.", description="Human-readable confirmation")


class AssistantStatusResponse(BaseModel):
    """Inspection of assistant provider readiness and privacy boundaries."""
    provider_name: str = Field(..., description="Active provider name")
    provider_type: Literal["local", "external"] = Field(..., description="'local' or 'external'")
    is_external: bool = Field(..., description="Whether data leaves local environment")
    model: Optional[str] = Field(None, description="Active model name")
    privacy_disclosure: str = Field(..., description="Privacy policy statement")
    capabilities: List[str] = Field(default_factory=list, description="List of supported assistant capabilities")
    external_configured: bool = Field(False, description="Whether valid external API credentials exist in environment")
