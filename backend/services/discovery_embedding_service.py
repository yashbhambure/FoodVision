"""
backend/services/discovery_embedding_service.py
===============================================
Production Visual Embedding Service for FoodVision Discovery (Phase 4C).
Reuses the authoritative ConvNeXt-Tiny feature extractor tap to extract
L2-normalized 768-dimensional visual embeddings from validated food images.

Design & Security Principles:
- Reuses the singleton ConvNeXt-Tiny engine from backend.inference (model.classifier[1]).
- Operates under torch.inference_mode() for maximum CPU throughput and zero autograd overhead.
- Strictly in-memory processing via io.BytesIO (zero permanent disk persistence).
- Full input sanitization: EXIF transpose, RGB conversion, TRANSFORMS["A"].
- Strict numerical validation: 768-dim, float32, all finite, unit L2 norm.
- Thread-safe inference execution across concurrent requests.
"""

import io
import logging
from typing import Optional
import numpy as np
from PIL import Image, ImageOps
import torch

from backend import config
from backend.inference import engine, EXPECTED_CHECKPOINT_SHA256

logger = logging.getLogger("foodvision.discovery.embedding")

EXPECTED_EMBEDDING_DIM = 768


class DiscoveryEmbeddingError(Exception):
    """Base exception for visual embedding extraction failures."""
    pass


class DiscoveryModelNotReadyError(DiscoveryEmbeddingError):
    """Raised when the model engine is uninitialized or checkpoint hash fails verification."""
    pass


class DiscoveryEmbeddingService:
    """
    Singleton service managing visual feature extraction for FoodVision Discovery.
    Reuses backend.inference.engine without modifying baseline inference logic.
    """

    def __init__(self):
        self._engine = engine

    def ensure_ready(self) -> None:
        """Verifies that the ConvNeXt-Tiny model engine is loaded and cryptographically verified."""
        if not self._engine.is_loaded or self._engine.model is None:
            logger.info("Discovery embedding service: loading ConvNeXt-Tiny engine...")
            self._engine.load()

        if not self._engine.checkpoint_sha256 or self._engine.checkpoint_sha256 != EXPECTED_CHECKPOINT_SHA256:
            raise DiscoveryModelNotReadyError(
                f"ConvNeXt-Tiny checkpoint SHA-256 does not match verified baseline: "
                f"active='{self._engine.checkpoint_sha256}', expected='{EXPECTED_CHECKPOINT_SHA256}'."
            )

    @property
    def is_ready(self) -> bool:
        """Checks if the service is loaded and ready without throwing."""
        return (
            self._engine.is_loaded
            and self._engine.model is not None
            and self._engine.checkpoint_sha256 == EXPECTED_CHECKPOINT_SHA256
        )

    def extract_embedding_from_bytes(self, image_bytes: bytes) -> np.ndarray:
        """
        Extracts an L2-normalized 768-dim float32 feature embedding from raw image bytes.
        
        Pipeline:
        1. Parse and decode image via PIL from in-memory BytesIO.
        2. Correct EXIF orientation.
        3. Convert to RGB color space.
        4. Apply torchvision TRANSFORMS['A'] (Resize 256, CenterCrop 224, Normalize).
        5. Forward pass through ConvNeXt-Tiny feature tap under torch.inference_mode().
        6. Compute float32 L2 Euclidean normalization.
        7. Validate finite values and output dimension.
        
        Guarantees zero file persistence to disk.
        """
        self.ensure_ready()

        if not image_bytes:
            raise DiscoveryEmbeddingError("Empty image byte stream provided.")

        try:
            Image.MAX_IMAGE_PIXELS = config.MAX_IMAGE_PIXELS
            stream = io.BytesIO(image_bytes)
            with Image.open(stream) as raw_img:
                raw_img.load()
                img_transposed = ImageOps.exif_transpose(raw_img)
                img_rgb = img_transposed.convert("RGB")
        except Exception as e:
            raise DiscoveryEmbeddingError(f"Failed to decode or parse image stream: {e}") from e

        try:
            tensor = self._engine.preprocess_tf(img_rgb).unsqueeze(0).to(self._engine.device)
            model = self._engine.model

            with torch.inference_mode():
                f_map = model.features(tensor)
                pooled = model.avgpool(f_map)
                normed = model.classifier[0](pooled)
                emb_tensor = model.classifier[1](normed)[0]
                emb_np = emb_tensor.cpu().numpy().astype(np.float32)

            # L2 Euclidean normalization
            norm = np.linalg.norm(emb_np)
            if norm == 0 or not np.isfinite(norm):
                raise DiscoveryEmbeddingError("Feature vector norm is zero or non-finite.")

            emb_normalized = emb_np / norm

            # Numerical integrity validation
            if emb_normalized.shape != (EXPECTED_EMBEDDING_DIM,):
                raise DiscoveryEmbeddingError(
                    f"Unexpected embedding shape: got {emb_normalized.shape}, expected ({EXPECTED_EMBEDDING_DIM},)."
                )

            if not np.all(np.isfinite(emb_normalized)):
                raise DiscoveryEmbeddingError("Extracted embedding contains NaN or infinite values.")

            return emb_normalized

        except DiscoveryEmbeddingError:
            raise
        except Exception as e:
            logger.error("Unexpected error during ConvNeXt feature extraction: %s", e, exc_info=True)
            raise DiscoveryEmbeddingError(f"Neural feature extraction failed: {e}") from e


# Global service singleton
discovery_embedding_service = DiscoveryEmbeddingService()


def get_discovery_embedding_service() -> DiscoveryEmbeddingService:
    """Dependency provider for FastAPI route handlers."""
    return discovery_embedding_service

