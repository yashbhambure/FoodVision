"""
backend/services/assistant/provider_factory.py
==============================================
Factory providing active AI model provider instances for FoodVision AI.

Resolution logic:
1. Inspects environment variable FOODVISION_ASSISTANT_PROVIDER ('local_grounded', 'gemini', 'mock').
2. Checks for required credentials.
3. If an external provider is requested but unconfigured, falls back gracefully to local_grounded.
"""

import logging
import os
from typing import Tuple

from backend.services.assistant.gemini_provider import GeminiAssistantProvider
from backend.services.assistant.mock_provider import MockGroundedFoodAssistantProvider
from backend.services.assistant.provider_base import FoodAssistantProvider

logger = logging.getLogger("foodvision.assistant.provider_factory")


class AssistantProviderFactory:
    """
    Factory resolving the active assistant provider based on environment configuration.
    """

    @classmethod
    def get_provider(cls) -> FoodAssistantProvider:
        """
        Instantiates and returns the configured provider instance.
        Defaults to Gemini if configured (via RECIPE_AI_API_KEY or GEMINI_API_KEY),
        unless explicitly set to 'local_grounded' or 'mock'.
        """
        requested = os.getenv("FOODVISION_ASSISTANT_PROVIDER", "auto").lower().strip()

        if requested in ("local_grounded", "mock"):
            logger.info("Using explicit local_grounded assistant provider.")
            return MockGroundedFoodAssistantProvider()

        # If gemini/external requested OR auto mode: check if Gemini is configured
        gemini = GeminiAssistantProvider()
        if gemini.is_configured():
            logger.info("AssistantProviderFactory resolved GeminiAssistantProvider (model=%s)", gemini.model_name)
            return gemini

        if requested in ("gemini", "external"):
            logger.warning(
                "FOODVISION_ASSISTANT_PROVIDER is set to '%s' but Gemini API key is not configured. "
                "Falling back safely to local_grounded provider.",
                requested,
            )

        # Default fallback: local grounded engine
        return MockGroundedFoodAssistantProvider()

    @classmethod
    def get_status_info(cls) -> Tuple[FoodAssistantProvider, bool]:
        """
        Returns active provider and a boolean indicating whether external credentials exist.
        """
        provider = cls.get_provider()
        gemini = GeminiAssistantProvider()
        return provider, gemini.is_configured()

