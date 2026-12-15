"""
backend/services/assistant/__init__.py
======================================
Package initializer for FoodVision AI Phase 6E Assistant services.
"""

from backend.services.assistant.provider_base import FoodAssistantProvider
from backend.services.assistant.context_builder import AssistantContextBuilder
from backend.services.assistant.mock_provider import MockGroundedFoodAssistantProvider
from backend.services.assistant.gemini_provider import GeminiAssistantProvider
from backend.services.assistant.provider_factory import AssistantProviderFactory
from backend.services.assistant.response_validator import AssistantResponseValidator
from backend.services.assistant.assistant_service import AssistantService, assistant_service

__all__ = [
    "FoodAssistantProvider",
    "AssistantContextBuilder",
    "MockGroundedFoodAssistantProvider",
    "GeminiAssistantProvider",
    "AssistantProviderFactory",
    "AssistantResponseValidator",
    "AssistantService",
    "assistant_service",
]

