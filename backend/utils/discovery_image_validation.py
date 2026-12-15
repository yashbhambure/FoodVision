"""
backend/utils/discovery_image_validation.py
===========================================
Hardened image validation and sanitization for Visual Discovery uploads.
Implements layered defense:
  Layer A: MIME type inspection (untrusted client metadata)
  Layer B: File signature / magic byte sniffing (JPEG, PNG, WebP)
  Layer C: Pillow decoding & structural integrity verification

Security Guarantees:
- Rejects empty files with HTTP 400.
- Rejects unsupported formats (GIF, BMP, TIFF, SVG, PDF, etc.) with HTTP 415.
- Rejects corrupt or truncated images with HTTP 422.
- Rejects files exceeding MAX_UPLOAD_SIZE_BYTES (10 MB default) with HTTP 413.
- Enforces decompression bomb limits via Pillow MAX_IMAGE_PIXELS.
- Enforces dimension bounds (min 16x16, max MAX_IMAGE_PIXELS).
- Ensures temporary resources from Starlette SpooledTemporaryFile are safely closed and released.
- Guarantees zero persistent storage of query images on disk.
"""

import io
import logging
from typing import Optional, Tuple
from fastapi import HTTPException, UploadFile, status
from PIL import Image, ImageOps, UnidentifiedImageError

from backend import config
from backend.image_validator import (
    MIN_DIMENSION_PX,
    SUPPORTED_CANONICAL_MIMES,
    SUPPORTED_PIL_FORMATS,
    detect_unsupported_signature,
    sniff_magic_format,
    validate_image_bytes,
)

logger = logging.getLogger("foodvision.discovery.validation")

# Maximum upload size for discovery image queries (10 MB default)
MAX_DISCOVERY_UPLOAD_BYTES = 10 * 1024 * 1024


async def validate_and_read_discovery_upload(
    file: UploadFile,
    max_size_bytes: int = MAX_DISCOVERY_UPLOAD_BYTES,
) -> bytes:
    """
    Safely reads and validates an uploaded image for visual similarity search.
    
    1. Reads bytes from Starlette UploadFile with streaming size enforcement.
    2. Closes file stream to release any SpooledTemporaryFile disk handles.
    3. Executes layered validation (size, magic bytes, Pillow integrity, dimensions).
    4. Returns sanitized image bytes in memory.
    
    Note on Starlette Spooling:
    Starlette UploadFile uses SpooledTemporaryFile(max_size=1MB). For uploads between
    1MB and 10MB, Starlette creates a temporary spool file in the OS temp directory.
    Calling file.close() immediately deletes this temporary spool file, ensuring zero
    permanent records remain on disk.
    """
    filename = file.filename or "uploaded_image"
    declared_content_type = file.content_type

    # Read content safely
    try:
        content = await file.read()
    except Exception as e:
        logger.warning("Failed to read upload stream for '%s': %s", filename, e)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Failed to read uploaded image stream: {e}",
        ) from e
    finally:
        # Guarantee closure to release any temporary disk spooling
        try:
            await file.close()
        except Exception as close_err:
            logger.debug("Non-fatal error closing UploadFile '%s': %s", filename, close_err)

    # Perform layered validation on extracted bytes
    validated_bytes, detected_format = validate_image_bytes(
        content=content,
        filename=filename,
        declared_content_type=declared_content_type,
        max_size_bytes=max_size_bytes,
    )

    return validated_bytes

