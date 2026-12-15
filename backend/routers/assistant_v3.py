"""
backend/routers/assistant_v3.py
===============================
FastAPI router for FoodVision AI Phase 6E:
Multimodal Food Intelligence Assistant.

Endpoints:
- POST /api/v3/assistant/chat   - Multi-turn conversational Q&A with optional image & context
- POST /api/v3/assistant/reset  - Clear conversation history
- GET  /api/v3/assistant/status - Provider readiness and privacy boundary inspection
"""

import json
import logging
from typing import Optional
from fastapi import APIRouter, File, Form, HTTPException, Request, UploadFile, status

from backend.image_validator import validate_and_read_upload
from backend.schemas.assistant_v3 import (
    AssistantChatRequest,
    AssistantChatResponse,
    AssistantContextInput,
    AssistantResetRequest,
    AssistantResetResponse,
    AssistantStatusResponse,
)
from backend.services.assistant import assistant_service

logger = logging.getLogger("foodvision.api.assistant_v3")

router = APIRouter(
    prefix="/api/v3/assistant",
    tags=["Phase 6E - Multimodal Food Intelligence Assistant"],
)


@router.get("/status", response_model=AssistantStatusResponse)
async def get_assistant_status():
    """
    Returns the active assistant provider status, capabilities, and privacy disclosures.
    """
    return assistant_service.get_status()


@router.post("/chat", response_model=AssistantChatResponse)
async def chat_with_assistant(
    request: Request,
    message: Optional[str] = Form(None),
    conversation_id: Optional[str] = Form(None),
    context_json: Optional[str] = Form(None),
    include_user_context: bool = Form(False),
    file: Optional[UploadFile] = File(None),
):
    """
    Conversational endpoint for multimodal food intelligence.
    Supports either:
    1. application/json: AssistantChatRequest body (text-only or pre-extracted context)
    2. multipart/form-data: with optional image file upload and contextual form parameters
    """
    content_type = request.headers.get("content-type", "")

    # Handle application/json payloads
    if "application/json" in content_type:
        try:
            body_dict = await request.json()
            chat_req = AssistantChatRequest(**body_dict)
            return await assistant_service.process_chat(
                message=chat_req.message,
                conversation_id=chat_req.conversation_id,
                context=chat_req.context,
                image_bytes=None,
                include_user_context=chat_req.include_user_context,
            )
        except Exception as e:
            logger.error("JSON chat request error: %s", e)
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=f"Invalid JSON request body: {str(e)}",
            )

    # Handle multipart/form-data payloads
    if not message or not message.strip():
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Field 'message' is required and cannot be empty.",
        )

    # Parse optional context_json
    context_obj: Optional[AssistantContextInput] = None
    if context_json and context_json.strip():
        try:
            raw_ctx = json.loads(context_json)
            context_obj = AssistantContextInput(**raw_ctx)
        except Exception as e:
            logger.warning("Could not parse context_json: %s", e)

    # Validate image upload if supplied
    image_bytes: Optional[bytes] = None
    if file and file.filename:
        try:
            image_bytes, _ = await validate_and_read_upload(file)
        except HTTPException:
            raise
        except Exception as e:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=f"Unprocessable image file: {str(e)}",
            )

    try:
        return await assistant_service.process_chat(
            message=message,
            conversation_id=conversation_id,
            context=context_obj,
            image_bytes=image_bytes,
            include_user_context=include_user_context,
        )
    except RuntimeError as re:
        logger.error("Assistant service runtime error: %s", re)
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(re),
        )
    except Exception as e:
        logger.exception("Unexpected assistant failure: %s", e)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Assistant processing failed: {str(e)}",
        )


@router.post("/reset", response_model=AssistantResetResponse)
async def reset_conversation_endpoint(
    request: Request,
    conversation_id: Optional[str] = Form(None),
):
    """
    Clears the multi-turn conversational context for a given conversation_id.
    """
    content_type = request.headers.get("content-type", "")

    if "application/json" in content_type:
        try:
            body = await request.json()
            reset_req = AssistantResetRequest(**body)
            return assistant_service.reset_conversation(reset_req.conversation_id)
        except Exception as e:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=f"Invalid reset payload: {str(e)}",
            )

    if not conversation_id:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Field 'conversation_id' is required to reset conversation history.",
        )

    return assistant_service.reset_conversation(conversation_id)

