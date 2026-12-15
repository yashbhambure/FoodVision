"""
backend/services/assistant/provider_base.py
===========================================
Abstract provider interface for FoodVision AI Phase 6E Assistant.

Enforces provider independence:
Allows switching between local rule/template-grounded mock models,
local small language models, and external vision-language APIs
without altering upstream routers or the frontend client.
"""

from abc import ABC, abstractmethod
from typing import Any, Dict, List, Optional, Tuple

from backend.schemas.assistant_v3 import (
    AssistantContextInput,
    ChatMessage,
    GroundedReferenceItem,
)


class FoodAssistantProvider(ABC):
    """
    Abstract base class for all FoodVision AI assistant model providers.
    """

    @property
    @abstractmethod
    def name(self) -> str:
        """Unique identifier of the provider implementation."""
        pass

    @property
    @abstractmethod
    def provider_type(self) -> str:
        """Locality classification: 'local' or 'external'."""
        pass

    @property
    @abstractmethod
    def is_external(self) -> bool:
        """True if data is transmitted beyond the local machine; False otherwise."""
        pass

    @property
    @abstractmethod
    def model_name(self) -> Optional[str]:
        """Name of the model checkpoint or API model identifier."""
        pass

    @property
    @abstractmethod
    def privacy_disclosure(self) -> str:
        """Mandatory human-readable privacy statement regarding data handling."""
        pass

    @abstractmethod
    async def generate_response(
        self,
        message: str,
        context: AssistantContextInput,
        history: List[ChatMessage],
        image_bytes: Optional[bytes] = None,
        include_user_context: bool = False,
    ) -> Tuple[str, List[GroundedReferenceItem], List[str], List[str], Dict[str, Any]]:
        """
        Generates an assistant response grounded in the provided context.

        Returns:
            Tuple of:
              - reply_markdown (str): The text/markdown answer.
              - grounded_references (List[GroundedReferenceItem]): Cited empirical data points.
              - uncertainty_notes (List[str]): Explanations of estimation limits or low confidence.
              - disclaimers (List[str]): Medical, allergen, or chemical caveats.
              - provider_metadata (Dict[str, Any]): Audit metrics (latency, model info, etc.).
        """
        pass

