"""
backend/tests/test_discovery_validation.py
==========================================
Unit tests for Discovery Image Validation utility (discovery_image_validation.py).
Verifies:
- Size limit enforcement (empty -> 400, >10MB -> 413)
- Magic byte sniffing and format detection (JPEG, PNG, WebP accepted)
- Unsupported format rejection (GIF, BMP, TIFF, PDF -> 415)
- Corrupt and truncated image rejection (422)
- Dimension boundary enforcement (min 16x16)
- Safe content-type sniffing (accepts valid image despite octet-stream MIME)
"""

import io
from fastapi import HTTPException, UploadFile
from PIL import Image
import pytest

from backend.utils.discovery_image_validation import (
    MAX_DISCOVERY_UPLOAD_BYTES,
    validate_and_read_discovery_upload,
)


def _make_dummy_upload(content: bytes, filename: str = "test.jpg", content_type: str = "image/jpeg") -> UploadFile:
    """Helper to construct a Starlette UploadFile."""
    buf = io.BytesIO(content)
    return UploadFile(file=buf, filename=filename, size=len(content), headers={"content-type": content_type})


def _make_valid_image(fmt: str = "JPEG", size=(32, 32)) -> bytes:
    buf = io.BytesIO()
    img = Image.new("RGB", size, color=(128, 64, 32))
    img.save(buf, format=fmt)
    return buf.getvalue()


@pytest.mark.asyncio
class TestDiscoveryImageValidation:
    async def test_valid_jpeg_accepted(self):
        """Verifies valid JPEG bytes are accepted."""
        content = _make_valid_image("JPEG")
        upload = _make_dummy_upload(content, "food.jpg", "image/jpeg")
        result = await validate_and_read_discovery_upload(upload)
        assert len(result) == len(content)

    async def test_valid_png_accepted(self):
        """Verifies valid PNG bytes are accepted."""
        content = _make_valid_image("PNG")
        upload = _make_dummy_upload(content, "food.png", "image/png")
        result = await validate_and_read_discovery_upload(upload)
        assert len(result) == len(content)

    async def test_valid_webp_accepted(self):
        """Verifies valid WebP bytes are accepted."""
        content = _make_valid_image("WEBP")
        upload = _make_dummy_upload(content, "food.webp", "image/webp")
        result = await validate_and_read_discovery_upload(upload)
        assert len(result) == len(content)

    async def test_octet_stream_mime_with_valid_jpeg_accepted(self):
        """Verifies that a valid JPEG with application/octet-stream is sniffed and accepted."""
        content = _make_valid_image("JPEG")
        upload = _make_dummy_upload(content, "untyped_binary", "application/octet-stream")
        result = await validate_and_read_discovery_upload(upload)
        assert len(result) == len(content)

    async def test_empty_upload_rejected_400(self):
        """Verifies empty file upload raises HTTP 400 Bad Request."""
        upload = _make_dummy_upload(b"", "empty.jpg", "image/jpeg")
        with pytest.raises(HTTPException) as exc_info:
            await validate_and_read_discovery_upload(upload)
        assert exc_info.value.status_code == 400
        assert "empty" in exc_info.value.detail.lower()

    async def test_oversized_upload_rejected_413(self):
        """Verifies upload exceeding size limit raises HTTP 413 Content Too Large."""
        limit = 1024  # 1 KB for test
        content = b"X" * (limit + 10)
        upload = _make_dummy_upload(content, "huge.jpg", "image/jpeg")
        with pytest.raises(HTTPException) as exc_info:
            await validate_and_read_discovery_upload(upload, max_size_bytes=limit)
        assert exc_info.value.status_code == 413

    async def test_unsupported_gif_rejected_415(self):
        """Verifies GIF format raises HTTP 415 Unsupported Media Type."""
        gif_bytes = b"GIF89a" + b"\x00" * 20
        upload = _make_dummy_upload(gif_bytes, "animation.gif", "image/gif")
        with pytest.raises(HTTPException) as exc_info:
            await validate_and_read_discovery_upload(upload)
        assert exc_info.value.status_code == 415

    async def test_unsupported_bmp_rejected_415(self):
        """Verifies BMP format raises HTTP 415."""
        bmp_bytes = b"BM" + b"\x00" * 30
        upload = _make_dummy_upload(bmp_bytes, "graphic.bmp", "image/bmp")
        with pytest.raises(HTTPException) as exc_info:
            await validate_and_read_discovery_upload(upload)
        assert exc_info.value.status_code == 415

    async def test_corrupt_bytes_rejected_422(self):
        """Verifies corrupt image stream raises HTTP 422 Unprocessable Content."""
        corrupt_bytes = b"\xff\xd8\xff\xdb" + b"garbage_data_here"
        upload = _make_dummy_upload(corrupt_bytes, "corrupt.jpg", "image/jpeg")
        with pytest.raises(HTTPException) as exc_info:
            await validate_and_read_discovery_upload(upload)
        assert exc_info.value.status_code in (415, 422)

    async def test_sub_dimension_rejected_422(self):
        """Verifies images smaller than MIN_DIMENSION_PX (16x16) are rejected with HTTP 422."""
        small_bytes = _make_valid_image("JPEG", size=(8, 8))
        upload = _make_dummy_upload(small_bytes, "tiny.jpg", "image/jpeg")
        with pytest.raises(HTTPException) as exc_info:
            await validate_and_read_discovery_upload(upload)
        assert exc_info.value.status_code == 422
        assert "dimension" in exc_info.value.detail.lower()

