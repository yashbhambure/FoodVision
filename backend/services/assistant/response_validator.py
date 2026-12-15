"""
backend/services/assistant/response_validator.py
================================================
Response validation and safety guardrails for FoodVision AI Phase 6E Assistant.

Enforces:
- Non-empty answer verification
- Mandatory safety and medical disclaimers
- Scrubbing of accidental API key or credential reflections
- Consistent uncertainty disclosure when low confidence or estimated portions exist
"""

import re
from typing import List, Tuple

from backend.schemas.assistant_v3 import AssistantContextInput, GroundedReferenceItem


class AssistantResponseValidator:
    """
    Validates, sanitizes, and certifies assistant replies prior to API delivery.
    """

    # Secret / Key detection pattern
    _SECRET_PATTERN = re.compile(r"(AIza[0-9A-Za-z-_]{35}|sk-[a-zA-Z0-9]{32,})", re.IGNORECASE)

    @classmethod
    def validate_and_sanitize(
        cls,
        reply: str,
        references: List[GroundedReferenceItem],
        uncertainty_notes: List[str],
        disclaimers: List[str],
        context: AssistantContextInput,
    ) -> Tuple[str, List[GroundedReferenceItem], List[str], List[str]]:
        """
        Validates content integrity, attaches required disclaimers, and sanitizes secrets.
        """
        if not reply or not reply.strip():
            reply = (
                "I was unable to complete the analysis for this query. "
                "Please verify the food image or rephrase your question."
            )

        # 1. Scrub any accidental secret reflections
        sanitized_reply = cls._SECRET_PATTERN.sub("[REDACTED_API_KEY]", reply)

        # 2. Ensure mandatory disclaimer is present
        standard_disclaimer = (
            "Medical & Nutritional Notice: FoodVision AI estimates are for informational "
            "and educational reference only. Consult a registered dietitian or physician for clinical dietary needs."
        )
        if not any("Medical" in d for d in disclaimers):
            disclaimers.append(standard_disclaimer)

        # 3. Ensure uncertainty note if low confidence
        if context.is_low_confidence and not any("Low Classification Confidence" in u for u in uncertainty_notes):
            conf_str = f"{context.dish_confidence * 100:.1f}%" if context.dish_confidence else "< 40%"
            uncertainty_notes.append(
                f"Low Classification Confidence ({conf_str}): Image classification uncertainty is elevated. Visual verification recommended."
            )

        # 4. Ensure portion approximation notice if portion not user-confirmed
        if (
            context.portion_mass_g is not None
            and not context.portion_is_user_confirmed
            and not any("Optical Portion Approximation" in u for u in uncertainty_notes)
        ):
            uncertainty_notes.append(
                "Optical Portion Approximation: Portion mass is an estimate derived from geometric volume modeling without a physical scale."
            )

        return sanitized_reply, references, uncertainty_notes, disclaimers

