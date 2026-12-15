"""
backend/image_validator.py
==========================
Layered image validation for FoodVision upload endpoints:
Layer A — Declared MIME type inspection (untrusted metadata)
Layer B — File signature / magic byte sniffing (JPEG, PNG, WebP)
Layer C — Actual image decoding and structure verification via Pillow

Guarantees:
- Valid JPEG, PNG, and WebP images are safely accepted even if declared
  MIME type is 'application/octet-stream', empty, or if the filename lacks an extension.
- Arbitrary binary files and unsupported image formats (GIF, BMP, TIFF, PDF, etc.)
  are rejected with HTTP 415 Unsupported Media Type.
- Truncated or corrupt images are rejected with HTTP 422 Unprocessable Content.
- Oversized images (> 10MB) are rejected with HTTP 413 Content Too Large.
- Dimension limits (min 16x16, max MAX_IMAGE_PIXELS) are strictly enforced.
"""

import io
import os
import logging
from typing import Optional, Tuple
from fastapi import HTTPException, UploadFile, status
from PIL import Image, UnidentifiedImageError

import backend.config as config

logger = logging.getLogger(__name__)

SUPPORTED_CANONICAL_MIMES = {
    "JPEG": "image/jpeg",
    "PNG": "image/png",
    "WEBP": "image/webp",
}

SUPPORTED_PIL_FORMATS = set(SUPPORTED_CANONICAL_MIMES.keys())

MIN_DIMENSION_PX = 16


def sniff_magic_format(data: bytes) -> Optional[str]:
    """
    Sniffs leading magic bytes to identify image format:
    - JPEG: FF D8 FF
    - PNG:  89 50 4E 47 0D 0A 1A 0A
    - WebP: RIFF (bytes 0-3) + WEBP (bytes 8-11)
    Returns 'JPEG', 'PNG', 'WEBP', or None.
    """
    if len(data) >= 3 and data[0] == 0xFF and data[1] == 0xD8 and data[2] == 0xFF:
        return "JPEG"
    if len(data) >= 8 and data[:8] == b"\x89PNG\r\n\x1a\n":
        return "PNG"
    if len(data) >= 12 and data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "WEBP"
    return None


def detect_unsupported_signature(data: bytes) -> Optional[str]:
    """Detects common unsupported image formats from their magic bytes."""
    if len(data) >= 6 and (data[:6] == b"GIF87a" or data[:6] == b"GIF89a"):
        return "GIF"
    if len(data) >= 2 and data[:2] == b"BM":
        return "BMP"
    if len(data) >= 4 and (data[:4] == b"II*\x00" or data[:4] == b"MM\x00*"):
        return "TIFF"
    if len(data) >= 4 and data[:4] == b"%PDF":
        return "PDF"
    return None


def validate_image_bytes(
    content: bytes,
    filename: Optional[str] = "image",
    declared_content_type: Optional[str] = None,
    max_size_bytes: int = config.MAX_UPLOAD_SIZE_BYTES,
) -> Tuple[bytes, str]:
    """
    Executes layered validation on image bytes:
    1. Size Check: Empty -> 400; Exceeds limit -> 413.
    2. Layer B (Signature Sniffing): Checks magic bytes.
    3. Layer C (Pillow Verification & Decode):
       - Verifies integrity (detects truncated / corrupt images).
       - Confirms format is strictly JPEG, PNG, or WEBP.
       - Enforces dimension boundaries.
    4. Safe acceptance:
       - If declared content_type is 'application/octet-stream' or empty, but
         signature & Pillow confirm a valid image, accepts safely.
       - If non-image or unsupported, rejects with HTTP 415.
       - If corrupt image stream, rejects with HTTP 422.
    """
    safe_filename = filename or "image"

    # 1. Size Validation
    if len(content) == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Uploaded file '{safe_filename}' is empty (0 bytes).",
        )

    if len(content) > max_size_bytes:
        limit_mb = max_size_bytes // (1024 * 1024)
        raise HTTPException(
            status_code=getattr(status, "HTTP_413_CONTENT_TOO_LARGE", status.HTTP_413_REQUEST_ENTITY_TOO_LARGE),
            detail=f"File {safe_filename} exceeds maximum limit of {limit_mb}MB.",
        )

    # 2. Magic byte sniffing
    magic_format = sniff_magic_format(content)
    unsupported_sig = detect_unsupported_signature(content)

    if unsupported_sig:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail=f"Unsupported format '{unsupported_sig}' for {safe_filename}. Upload JPEG, PNG, or WebP.",
        )

    # If declared content type is explicitly a non-image format and no image signature exists
    is_declared_image = declared_content_type and declared_content_type.lower().startswith("image/")
    ext = os.path.splitext(safe_filename)[1].lower()
    has_image_ext = ext in (".jpg", ".jpeg", ".png", ".webp")

    # 3. Layer C: Pillow Verification and Structural Decode
    try:
        Image.MAX_IMAGE_PIXELS = config.MAX_IMAGE_PIXELS

        # First pass: structure verification
        stream1 = io.BytesIO(content)
        with Image.open(stream1) as img1:
            raw_format = (img1.format or "").upper()
            img1.verify()

        # Second pass: decode inspection (verify() consumes stream pointers)
        stream2 = io.BytesIO(content)
        with Image.open(stream2) as img2:
            img2.load()
            decoded_format = (img2.format or raw_format).upper()
            width, height = img2.size

    except Exception as e:
        # Pillow failed to open or verify image
        # If the file claimed to be an image (by MIME, extension, or magic bytes), it's corrupt
        if magic_format or is_declared_image or has_image_ext:
            logger.info("Corrupted or unreadable image upload '%s': %s", safe_filename, e)
            raise HTTPException(
                status_code=getattr(status, "HTTP_422_UNPROCESSABLE_CONTENT", 422),
                detail=f"Invalid or corrupted image file {safe_filename}: {e}",
            ) from e

        # Otherwise it's an unsupported non-image binary / media type
        logger.info("Non-image payload rejected for '%s' (content_type=%s)", safe_filename, declared_content_type)
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail=f"Unsupported format '{declared_content_type or 'application/octet-stream'}' for {safe_filename}. Upload JPEG, PNG, or WebP.",
        ) from e

    # Format verification: strictly JPEG, PNG, WEBP
    if decoded_format not in SUPPORTED_PIL_FORMATS:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail=f"Unsupported format '{decoded_format}' for {safe_filename}. Upload JPEG, PNG, or WebP.",
        )

    # Dimension bounds
    if width < MIN_DIMENSION_PX or height < MIN_DIMENSION_PX:
        raise HTTPException(
            status_code=getattr(status, "HTTP_422_UNPROCESSABLE_CONTENT", 422),
            detail=f"Image dimensions {width}x{height} too small for {safe_filename}. Minimum {MIN_DIMENSION_PX}x{MIN_DIMENSION_PX} required.",
        )

    if width * height > config.MAX_IMAGE_PIXELS:
        raise HTTPException(
            status_code=getattr(status, "HTTP_422_UNPROCESSABLE_CONTENT", 422),
            detail=f"Image dimensions {width}x{height} exceed maximum supported limits.",
        )

    canonical_mime = SUPPORTED_CANONICAL_MIMES[decoded_format]
    return content, canonical_mime


async def validate_and_read_upload(file: UploadFile) -> Tuple[bytes, str]:
    """
    Reads an UploadFile and applies full layered validation.
    Returns (content_bytes, canonical_mime_type).
    """
    if not file.filename:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No filename provided in upload request.",
        )

    try:
        content = await file.read()
    except Exception as e:
        logger.warning("Error reading uploaded file %s: %s", file.filename, e)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Error reading uploaded file: {e}",
        ) from e

    return validate_image_bytes(
        content=content,
        filename=file.filename,
        declared_content_type=file.content_type,
        max_size_bytes=config.MAX_UPLOAD_SIZE_BYTES,
    )

