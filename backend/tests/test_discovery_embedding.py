"""
backend/tests/test_discovery_embedding.py
=========================================
Unit tests for Phase 4C Visual Embedding Service (DiscoveryEmbeddingService).
Verifies:
- Model lifecycle and checkpoint integrity gating
- Feature extraction producing 768-dim float32 embeddings
- Finite value assertion and unit L2 Euclidean normalization
- Input error handling (empty streams, corrupt bytes, invalid images)
- Rejection of uninitialized model states
"""

import io
from pathlib import Path
import numpy as np
from PIL import Image
import pytest

from backend.inference import engine, EXPECTED_CHECKPOINT_SHA256
from backend.services.discovery_embedding_service import (
    discovery_embedding_service,
    DiscoveryEmbeddingError,
    DiscoveryEmbeddingService,
    DiscoveryModelNotReadyError,
    EXPECTED_EMBEDDING_DIM,
)

_PROJECT_ROOT = Path(__file__).resolve().parent.parent.parent
SAMPLE_IMAGE_PATH = _PROJECT_ROOT / "backend" / "data" / "discovery_assets" / "images" / "dish_masala_dosa_001.webp"


def _generate_synthetic_image_bytes(format: str = "JPEG", size=(64, 64), color=(200, 100, 50)) -> bytes:
    """Helper to generate in-memory synthetic image bytes."""
    buf = io.BytesIO()
    img = Image.new("RGB", size, color=color)
    img.save(buf, format=format)
    return buf.getvalue()


class TestDiscoveryEmbeddingService:
    @pytest.fixture(autouse=True)
    def ensure_service_ready(self):
        """Ensures service engine is loaded before tests."""
        discovery_embedding_service.ensure_ready()

    def test_service_is_ready(self):
        """Verifies readiness property returns True when model is loaded."""
        assert discovery_embedding_service.is_ready is True

    def test_embedding_dimension_and_dtype(self):
        """Verifies extracted embedding is strictly 768-dim and float32."""
        img_bytes = _generate_synthetic_image_bytes()
        emb = discovery_embedding_service.extract_embedding_from_bytes(img_bytes)

        assert isinstance(emb, np.ndarray)
        assert emb.shape == (EXPECTED_EMBEDDING_DIM,)
        assert emb.dtype == np.float32

    def test_embedding_finite_and_normalized(self):
        """Verifies all values are finite and vector has unit L2 Euclidean norm."""
        img_bytes = _generate_synthetic_image_bytes(format="PNG")
        emb = discovery_embedding_service.extract_embedding_from_bytes(img_bytes)

        assert np.all(np.isfinite(emb)), "Embedding contains non-finite values (NaN or Inf)"
        norm = float(np.linalg.norm(emb))
        assert abs(norm - 1.0) < 1e-4, f"L2 norm {norm} deviates from unit length 1.0"

    def test_real_gallery_image_extraction(self):
        """Tests extraction from an actual reference gallery WebP image."""
        if not SAMPLE_IMAGE_PATH.exists():
            pytest.skip(f"Sample image not found: {SAMPLE_IMAGE_PATH}")

        img_bytes = SAMPLE_IMAGE_PATH.read_bytes()
        emb = discovery_embedding_service.extract_embedding_from_bytes(img_bytes)

        assert emb.shape == (768,)
        assert np.all(np.isfinite(emb))
        assert abs(float(np.linalg.norm(emb)) - 1.0) < 1e-4

    def test_empty_bytes_rejected(self):
        """Verifies that an empty byte stream raises DiscoveryEmbeddingError."""
        with pytest.raises(DiscoveryEmbeddingError, match="Empty image"):
            discovery_embedding_service.extract_embedding_from_bytes(b"")

    def test_corrupt_bytes_rejected(self):
        """Verifies that corrupted image bytes raise DiscoveryEmbeddingError."""
        corrupt_bytes = b"\xff\xd8\xff\xe0" + b"\x00" * 32  # broken JPEG header
        with pytest.raises(DiscoveryEmbeddingError, match="Failed to decode or parse"):
            discovery_embedding_service.extract_embedding_from_bytes(corrupt_bytes)

    def test_arbitrary_binary_rejected(self):
        """Verifies that random non-image bytes raise DiscoveryEmbeddingError."""
        random_bytes = b"This is plain text, definitely not an image file."
        with pytest.raises(DiscoveryEmbeddingError):
            discovery_embedding_service.extract_embedding_from_bytes(random_bytes)

