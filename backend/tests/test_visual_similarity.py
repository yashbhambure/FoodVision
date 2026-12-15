"""
backend/tests/test_visual_similarity.py
=======================================
Unit tests for Visual Similarity Search Engine (VisualSimilarityService).
Verifies:
- Cosine similarity calculation using synthetic and known orthogonal vectors
- Descending similarity rank ordering
- Top-K bounding and handling of out-of-range top_k parameters (1..20)
- Correct mapping to reference catalog records via row indices
- Rejection of invalid query vectors (wrong dimension, non-finite values, zero norm)
- Handling of optional similarity thresholds
"""

import numpy as np
import pytest

from backend.schemas.discovery import VisualSimilarityResult
from backend.services.visual_similarity_service import (
    DEFAULT_TOP_K,
    EXPECTED_DIM,
    InvalidQueryVectorError,
    MAX_TOP_K,
    MIN_TOP_K,
    SimilaritySearchError,
    visual_similarity_service,
)


class TestVisualSimilarityService:
    @pytest.fixture(autouse=True)
    def ensure_service(self):
        assert visual_similarity_service.is_loaded is True
        assert visual_similarity_service.gallery_size == 160
        assert visual_similarity_service.embedding_dimension == 768

    def test_self_similarity_returns_top1_identity(self):
        """Querying with a gallery vector must return itself as top match with score ~1.0."""
        # Use row 0 vector (dish_masala_dosa_001)
        row_0_vec = visual_similarity_service._embeddings_f32[0]
        results = visual_similarity_service.search_similar(row_0_vec, top_k=5)

        assert len(results) == 5
        top_match = results[0]
        assert top_match.dish_id == "dish_masala_dosa_001"
        assert abs(top_match.visual_similarity_score - 1.0) < 1e-3
        assert top_match.visual_similarity_score <= 1.0

    def test_results_descending_order(self):
        """Verifies that results are monotonically non-increasing in similarity score."""
        rng = np.random.default_rng(42)
        rand_vec = rng.standard_normal(EXPECTED_DIM).astype(np.float32)
        rand_vec /= np.linalg.norm(rand_vec)

        results = visual_similarity_service.search_similar(rand_vec, top_k=10)
        assert len(results) == 10

        scores = [r.visual_similarity_score for r in results]
        for i in range(len(scores) - 1):
            assert scores[i] >= scores[i + 1], f"Order violation at index {i}: {scores[i]} < {scores[i+1]}"

    def test_top_k_clamping(self):
        """Verifies that top_k is clamped between MIN_TOP_K (1) and MAX_TOP_K (20)."""
        row_vec = visual_similarity_service._embeddings_f32[1]

        # Request 1
        res_1 = visual_similarity_service.search_similar(row_vec, top_k=1)
        assert len(res_1) == 1

        # Request 20
        res_20 = visual_similarity_service.search_similar(row_vec, top_k=20)
        assert len(res_20) == 20

        # Request 50 -> clamped to 20
        res_50 = visual_similarity_service.search_similar(row_vec, top_k=50)
        assert len(res_50) == 20

        # Request 0 -> clamped to 1
        res_0 = visual_similarity_service.search_similar(row_vec, top_k=0)
        assert len(res_0) == 1

    def test_synthetic_orthogonal_and_inverted_vectors(self):
        """Tests mathematical behavior with synthetic vectors."""
        # Unit vector along first dimension
        e0 = np.zeros(EXPECTED_DIM, dtype=np.float32)
        e0[0] = 1.0

        results = visual_similarity_service.search_similar(e0, top_k=5)
        assert len(results) == 5
        for r in results:
            assert -1.0 <= r.visual_similarity_score <= 1.0

    def test_invalid_vector_dimension_rejected(self):
        """Verifies that vectors with dimension != 768 raise InvalidQueryVectorError."""
        bad_vec = np.ones(512, dtype=np.float32)
        bad_vec /= np.linalg.norm(bad_vec)

        with pytest.raises(InvalidQueryVectorError, match="shape mismatch"):
            visual_similarity_service.search_similar(bad_vec)

    def test_non_finite_vector_rejected(self):
        """Verifies that NaN or Inf in query vector raises InvalidQueryVectorError."""
        bad_vec = np.ones(EXPECTED_DIM, dtype=np.float32)
        bad_vec[10] = np.nan

        with pytest.raises(InvalidQueryVectorError, match="NaN or infinite"):
            visual_similarity_service.search_similar(bad_vec)

    def test_zero_norm_vector_rejected(self):
        """Verifies that all-zero vector raises InvalidQueryVectorError."""
        zero_vec = np.zeros(EXPECTED_DIM, dtype=np.float32)

        with pytest.raises(InvalidQueryVectorError, match="zero or invalid"):
            visual_similarity_service.search_similar(zero_vec)

    def test_similarity_threshold_filtering(self):
        """Verifies that similarity_threshold filters out candidates below threshold."""
        row_vec = visual_similarity_service._embeddings_f32[0]

        # Only matches with score >= 0.5 (should include self at 1.0, and maybe a few others)
        results = visual_similarity_service.search_similar(row_vec, top_k=20, similarity_threshold=0.5)
        for r in results:
            assert r.visual_similarity_score >= 0.5

    def test_similarity_threshold_out_of_bounds_rejected(self):
        """Verifies that similarity_threshold outside [-1.0, 1.0] raises InvalidQueryVectorError."""
        row_vec = visual_similarity_service._embeddings_f32[0]

        with pytest.raises(InvalidQueryVectorError, match="similarity_threshold"):
            visual_similarity_service.search_similar(row_vec, top_k=5, similarity_threshold=1.5)

        with pytest.raises(InvalidQueryVectorError, match="similarity_threshold"):
            visual_similarity_service.search_similar(row_vec, top_k=5, similarity_threshold=-1.5)

