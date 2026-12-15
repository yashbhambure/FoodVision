"""
backend/services/visual_similarity_service.py
=============================================
Visual Similarity Search Engine for FoodVision Discovery (Phase 4C).
Performs fast, vectorized cosine similarity search of query feature embeddings
against the precomputed 160-dish reference gallery matrix.

Mathematical Formulation:
  For an L2-normalized query vector q in R^768 and normalized gallery vectors g_i in R^768:
    S_i = q . g_i = sum_{j=1}^{768} q_j * g_{i,j}
  Since ||q||_2 = 1 and ||g_i||_2 = 1, this inner product is mathematically identical
  to the cosine similarity: cos(theta) = (q . g_i) / (||q||_2 * ||g_i||_2).
  It yields the Cosine-based Visual Similarity Score in [-1.0, 1.0].

Design Constraints:
- Loads the precomputed 160x768 embedding matrix once from backend/data/discovery_embeddings.npy.
- Converts to float32 at initialization for optimal numerical precision and vectorized dot products.
- Validates query vector dimensions (must be 768), finiteness, and normalization.
- Ranks candidate reference dishes in descending order of similarity.
- Strictly bounds top_k between 1 and 20 (defaults to 5).
- Resolves candidate dish metadata through discovery_catalog_service.
- Emits explicit 'visual_similarity_score' terminology (Cosine-based Visual Similarity Score; never confidence, probability, or Euclidean proximity).
"""

import logging
from pathlib import Path
import time
from typing import Any, Dict, List, Optional, Tuple
import numpy as np

from backend.schemas.discovery import (
    AssetAttribution,
    DietaryFlags,
    NutritionSummary,
    ServingAssumptions,
    VisualSimilarityQuery,
    VisualSimilarityResponse,
    VisualSimilarityResult,
)
from backend.services.discovery_catalog_service import (
    discovery_catalog_service,
    DiscoveryCatalogService,
)

logger = logging.getLogger("foodvision.discovery.similarity")

_PROJECT_ROOT = Path(__file__).resolve().parent.parent.parent
EMBEDDINGS_PATH = _PROJECT_ROOT / "backend" / "data" / "discovery_embeddings.npy"

DEFAULT_TOP_K = 5
MIN_TOP_K = 1
MAX_TOP_K = 20
EXPECTED_DIM = 768


class SimilaritySearchError(Exception):
    """Base exception for visual similarity search errors."""
    pass


class InvalidQueryVectorError(SimilaritySearchError):
    """Raised when query vector has incorrect dimension, non-finite values, or zero norm."""
    pass


class VisualSimilarityService:
    """
    Singleton service executing visual similarity search against the reference gallery.
    """

    def __init__(self, catalog_service: Optional[DiscoveryCatalogService] = None):
        self._catalog_service = catalog_service or discovery_catalog_service
        self._embeddings_raw: Optional[np.ndarray] = None
        self._embeddings_f32: Optional[np.ndarray] = None
        self._is_loaded = False
        self._load_gallery()

    def _load_gallery(self) -> None:
        """Loads and prepares the reference gallery embedding matrix."""
        if not EMBEDDINGS_PATH.exists():
            raise SimilaritySearchError(f"Embedding matrix file missing: {EMBEDDINGS_PATH}")

        try:
            raw = np.load(EMBEDDINGS_PATH)
            if raw.ndim != 2 or raw.shape[1] != EXPECTED_DIM:
                raise SimilaritySearchError(
                    f"Unexpected gallery matrix shape: {raw.shape}, expected (N, {EXPECTED_DIM})"
                )
            self._embeddings_raw = raw
            # Convert float16 matrix to float32 once for dot product efficiency & precision
            self._embeddings_f32 = raw.astype(np.float32)
            self._is_loaded = True
            logger.info(
                "Visual Similarity Engine loaded: %d gallery vectors (%d-dim).",
                self._embeddings_f32.shape[0],
                self._embeddings_f32.shape[1],
            )
        except Exception as e:
            raise SimilaritySearchError(f"Failed to load discovery embeddings: {e}") from e

    @property
    def is_loaded(self) -> bool:
        return self._is_loaded

    @property
    def gallery_size(self) -> int:
        return self._embeddings_f32.shape[0] if self._embeddings_f32 is not None else 0

    @property
    def embedding_dimension(self) -> int:
        return EXPECTED_DIM

    def search_similar(
        self,
        query_vector: np.ndarray,
        top_k: int = DEFAULT_TOP_K,
        similarity_threshold: Optional[float] = None,
    ) -> List[VisualSimilarityResult]:
        """
        Executes normalized dot product similarity against all gallery embeddings and ranks results.
        
        Args:
            query_vector: 768-dim float32 L2-normalized vector.
            top_k: Number of candidates to return (1..20).
            similarity_threshold: Optional uncalibrated minimum visual similarity score filter.
            
        Returns:
            List of VisualSimilarityResult items ordered by descending similarity score.
        """
        if not self._is_loaded or self._embeddings_f32 is None:
            raise SimilaritySearchError("Visual Similarity Service is not initialized.")

        # 1. Validate query vector
        if not isinstance(query_vector, np.ndarray):
            query_vector = np.asarray(query_vector, dtype=np.float32)

        if query_vector.shape != (EXPECTED_DIM,):
            raise InvalidQueryVectorError(
                f"Query vector shape mismatch: got {query_vector.shape}, expected ({EXPECTED_DIM},)."
            )

        if not np.all(np.isfinite(query_vector)):
            raise InvalidQueryVectorError("Query vector contains NaN or infinite values.")

        # Ensure unit L2 normalization
        norm = float(np.linalg.norm(query_vector))
        if norm <= 0 or not np.isfinite(norm):
            raise InvalidQueryVectorError("Query vector norm is zero or invalid.")

        # Re-normalize if slight drift
        if abs(norm - 1.0) > 1e-4:
            q_norm = (query_vector / norm).astype(np.float32)
        else:
            q_norm = query_vector.astype(np.float32)

        # 2. Bound top_k and validate similarity_threshold
        if similarity_threshold is not None:
            if not isinstance(similarity_threshold, (int, float)) or not (-1.0 <= similarity_threshold <= 1.0):
                raise InvalidQueryVectorError(
                    f"Parameter 'similarity_threshold' must be a numeric value between -1.0 and 1.0 (received {similarity_threshold})."
                )

        clamped_k = max(MIN_TOP_K, min(MAX_TOP_K, top_k))
        clamped_k = min(clamped_k, self._embeddings_f32.shape[0])

        # 3. Vectorized Cosine Similarity (Dot product)
        # S_i = G_i . q
        scores = np.dot(self._embeddings_f32, q_norm)

        # 4. Descending Rank Ordering
        # np.argsort returns ascending, [::-1] reverses to descending
        ranked_indices = np.argsort(scores)[::-1]

        results: List[VisualSimilarityResult] = []
        for row_idx in ranked_indices:
            score = float(scores[row_idx])
            # Clamp numerical precision to [-1.0, 1.0]
            bounded_score = max(-1.0, min(1.0, score))

            if similarity_threshold is not None and bounded_score < similarity_threshold:
                continue

            # Lookup catalog record
            try:
                dish = self._catalog_service.get_dish_by_row(int(row_idx))
            except Exception as e:
                logger.error("Failed to resolve catalog item for row %d: %s", row_idx, e)
                continue

            fid = dish["food_id"]
            media = dish.get("media", {})
            display_url = self._catalog_service._resolve_asset_url(media.get("master_image"), "images", fid)
            thumb_url = self._catalog_service._resolve_asset_url(media.get("thumbnail_image"), "thumbnails", fid)
            attribution = self._catalog_service._build_attribution(fid)

            nut_dict = dish.get("nutrition_summary")
            nutrition = NutritionSummary(**nut_dict) if nut_dict else None

            results.append(
                VisualSimilarityResult(
                    dish_id=fid,
                    food_id=fid,
                    name=dish.get("name", ""),
                    cuisine=dish.get("cuisine", "international"),
                    category=dish.get("category", "main"),
                    visual_similarity_score=round(bounded_score, 4),
                    image_url=display_url,
                    thumbnail_url=thumb_url,
                    nutrition_summary=nutrition,
                    nutrition_provenance=dish.get("nutrition_provenance", "estimated_reference_match"),
                    attribution=attribution,
                )
            )

            if len(results) >= clamped_k:
                break

        return results


# Global service singleton
visual_similarity_service = VisualSimilarityService()


def get_visual_similarity_service() -> VisualSimilarityService:
    """FastAPI dependency provider."""
    return visual_similarity_service

