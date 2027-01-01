"""
backend/services/assistant/assistant_service.py
===============================================
Orchestration service for FoodVision AI Phase 6E:
Multimodal Food Intelligence Assistant.

Coordinates context extraction, session management, provider execution,
and response validation.
"""

from collections import OrderedDict
import logging
import time
from typing import Dict, List, Optional
import uuid

from backend.schemas.assistant_v3 import (
    AssistantChatResponse,
    AssistantContextInput,
    AssistantProviderMetadata,
    AssistantResetResponse,
    AssistantStatusResponse,
    ChatMessage,
)
from backend.services.assistant.context_builder import AssistantContextBuilder
from backend.services.assistant.provider_factory import AssistantProviderFactory
from backend.services.assistant.response_validator import AssistantResponseValidator

logger = logging.getLogger("foodvision.assistant.service")

MAX_HISTORY_TURNS = 10
MAX_ACTIVE_SESSIONS = 100


class AssistantService:
    """
    Singleton service managing conversational food intelligence workflows.
    """

    def __init__(self):
        # In-memory LRU session cache: conversation_id -> List[ChatMessage]
        self._sessions: OrderedDict[str, List[ChatMessage]] = OrderedDict()

    def _get_or_create_history(self, conversation_id: str) -> List[ChatMessage]:
        if conversation_id in self._sessions:
            self._sessions.move_to_end(conversation_id)
            return self._sessions[conversation_id]
        if len(self._sessions) >= MAX_ACTIVE_SESSIONS:
            self._sessions.popitem(last=False)
        self._sessions[conversation_id] = []
        return self._sessions[conversation_id]

    def reset_conversation(self, conversation_id: str) -> AssistantResetResponse:
        """Clears stored history for a conversation identifier."""
        if conversation_id in self._sessions:
            del self._sessions[conversation_id]
        return AssistantResetResponse(
            success=True,
            conversation_id=conversation_id,
            message="Conversation history successfully cleared.",
        )

    def get_status(self) -> AssistantStatusResponse:
        """Inspects active assistant provider readiness and privacy boundaries."""
        provider, ext_configured = AssistantProviderFactory.get_status_info()
        capabilities = [
            "image_food_understanding",
            "nutrition_explanation",
            "portion_interpretation",
            "ingredient_analysis",
            "allergen_identification",
            "uncertainty_disclosure",
            "context_aware_qna",
        ]
        return AssistantStatusResponse(
            provider_name=provider.name,
            provider_type="external" if provider.is_external else "local",
            is_external=provider.is_external,
            model=provider.model_name,
            privacy_disclosure=provider.privacy_disclosure,
            capabilities=capabilities,
            external_configured=ext_configured,
        )

    async def process_chat(
        self,
        message: str,
        conversation_id: Optional[str] = None,
        context: Optional[AssistantContextInput] = None,
        image_bytes: Optional[bytes] = None,
        include_user_context: bool = False,
    ) -> AssistantChatResponse:
        """
        Executes a conversational turn grounded in computer vision and nutrition context.
        """
        conv_id = conversation_id.strip() if conversation_id and conversation_id.strip() else f"conv_{uuid.uuid4().hex[:12]}"
        history = self._get_or_create_history(conv_id)

        # 1. Build and enrich context
        enriched_context = AssistantContextBuilder.build_context(
            input_context=context,
            message=message,
            image_bytes=image_bytes,
            include_user_context=include_user_context,
        )

        # 2. Select active provider
        provider = AssistantProviderFactory.get_provider()

        # 3. Generate response with resilient fallback
        try:
            reply_raw, refs, uncertainties, disclaimers, meta_dict = await provider.generate_response(
                message=message,
                context=enriched_context,
                history=history,
                image_bytes=image_bytes,
                include_user_context=include_user_context,
            )
        except Exception as exc:
            if provider.is_external:
                logger.warning(
                    "External Gemini assistant provider encountered an error (%s); "
                    "falling back safely to local grounded food assistant.",
                    exc,
                )
                from backend.services.assistant.mock_provider import MockGroundedFoodAssistantProvider
                fallback_provider = MockGroundedFoodAssistantProvider()
                reply_raw, refs, uncertainties, disclaimers, meta_dict = await fallback_provider.generate_response(
                    message=message,
                    context=enriched_context,
                    history=history,
                    image_bytes=image_bytes,
                    include_user_context=include_user_context,
                )
                uncertainties.append(
                    "External AI provider was temporarily unreachable; response synthesized via local grounded engine."
                )
                meta_dict["fallback_activated"] = True
            else:
                raise

        # 4. Validate and sanitize response
        safe_reply, safe_refs, safe_uncertainties, safe_disclaimers = AssistantResponseValidator.validate_and_sanitize(
            reply=reply_raw,
            references=refs,
            uncertainty_notes=uncertainties,
            disclaimers=disclaimers,
            context=enriched_context,
        )

        # 5. Update session history (bounded to MAX_HISTORY_TURNS)
        now = time.time()
        history.append(ChatMessage(role="user", content=message, timestamp=now))
        history.append(ChatMessage(role="assistant", content=safe_reply, timestamp=now))
        if len(history) > MAX_HISTORY_TURNS * 2:
            del history[: len(history) - MAX_HISTORY_TURNS * 2]

        # 6. Construct response model
        metadata = AssistantProviderMetadata(
            provider_name=meta_dict.get("provider_name", provider.name),
            provider_type="external" if meta_dict.get("is_external", provider.is_external) else "local",
            model=meta_dict.get("model", provider.model_name),
            is_external=meta_dict.get("is_external", provider.is_external),
            privacy_disclosure=meta_dict.get("privacy_disclosure", provider.privacy_disclosure),
            latency_ms=meta_dict.get("latency_ms", 0.0),
            grounded_data_points=meta_dict.get("grounded_data_points", len(safe_refs)),
        )

        return AssistantChatResponse(
            success=True,
            conversation_id=conv_id,
            reply=safe_reply,
            grounded_references=safe_refs,
            uncertainty_notes=safe_uncertainties,
            disclaimers=safe_disclaimers,
            provider_metadata=metadata,
        )


# Global singleton instance
assistant_service = AssistantService()

