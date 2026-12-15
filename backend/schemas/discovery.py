"""
backend/schemas/discovery.py
============================
Pydantic schemas for Visual Similarity Search and Food Discovery API (Phase 4C).
Provides strict type contracts for:
- Discovery reference catalog pagination and filtering
- Visual similarity search queries and ranked candidate results
- Comprehensive dish metadata retrieval
- Discovery service health and diagnostics
- Standardized error envelopes
"""

from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class NutritionSummary(BaseModel):
    """Nutritional profile per standard portion reference."""
    calories_kcal: Optional[float] = Field(None, description="Energy content in kilocalories (kcal)")
    protein_g: Optional[float] = Field(None, description="Protein content in grams (g)")
    carbohydrates_g: Optional[float] = Field(None, description="Carbohydrate content in grams (g)")
    fat_g: Optional[float] = Field(None, description="Total lipid/fat content in grams (g)")
    fiber_g: Optional[float] = Field(None, description="Dietary fiber content in grams (g)")
    sodium_mg: Optional[float] = Field(None, description="Sodium content in milligrams (mg)")


class ServingAssumptions(BaseModel):
    """Portion size and serving description."""
    standard_portion_desc: Optional[str] = Field(None, description="Human-readable standard portion description")
    portion_weight_g: Optional[float] = Field(None, description="Reference portion net weight in grams")


class DietaryFlags(BaseModel):
    """Binary dietary suitability flags."""
    is_vegetarian: Optional[bool] = Field(None, description="Suitable for vegetarian diets")
    is_vegan: Optional[bool] = Field(None, description="Suitable for vegan diets")
    is_gluten_free: Optional[bool] = Field(None, description="Free from gluten-containing cereals")
    is_dairy_free: Optional[bool] = Field(None, description="Free from milk and dairy derivatives")
    is_nut_free: Optional[bool] = Field(None, description="Free from tree nuts and peanuts")


class AssetAttribution(BaseModel):
    """Legal copyright, authorship, and licensing provenance."""
    photographer: Optional[str] = Field(None, description="Credited photographer or creator")
    license_name: str = Field(..., description="Canonical license identifier (e.g., CC BY 2.0, CC BY-SA 4.0, Public domain)")
    license_version: Optional[str] = Field(None, description="License legal version string")
    license_url: Optional[str] = Field(None, description="Official legal text URL for the license")
    source_name: str = Field(..., description="Source repository name (e.g. Wikimedia Commons)")
    source_url: str = Field(..., description="Upstream MediaWiki page or origin URL")
    attribution_text: str = Field(..., description="Mandatory attribution string")
    attribution_required: bool = Field(True, description="Whether attribution display is legally required")


class DiscoveryCatalogItem(BaseModel):
    """Compact representation of a reference catalog dish."""
    dish_id: str = Field(..., description="Unique alphanumeric dish identifier (e.g. dish_masala_dosa_001)")
    food_id: str = Field(..., description="Canonical food identifier matching dish_id")
    name: str = Field(..., description="Canonical common name of the dish")
    aliases: List[str] = Field(default_factory=list, description="Common regional or alternate names")
    description: Optional[str] = Field(None, description="Culinary description")
    cuisine: str = Field(..., description="Cuisine tradition (e.g. indian, italian, mexican)")
    category: str = Field(..., description="Culinary classification (e.g. breakfast, curry, dessert)")
    meal_type: Optional[str] = Field(None, description="Typical meal context (e.g. breakfast, lunch, dinner, snack)")
    ingredients: List[str] = Field(default_factory=list, description="Primary culinary ingredients")
    dietary_flags: Optional[DietaryFlags] = Field(None, description="Dietary suitability profile")
    culinary_tags: List[str] = Field(default_factory=list, description="Descriptive culinary tags")
    serving_assumptions: Optional[ServingAssumptions] = Field(None, description="Standard serving reference")
    nutrition_summary: Optional[NutritionSummary] = Field(None, description="Nutritional energy and macronutrient breakdown")
    nutrition_provenance: str = Field(
        ...,
        description="Scientific provenance of nutrition data ('verified_usda_match' or 'estimated_reference_match')"
    )
    image_url: str = Field(..., description="Application-relative URL to 512x512 WebP display image")
    thumbnail_url: str = Field(..., description="Application-relative URL to 128x128 WebP thumbnail")
    attribution: Optional[AssetAttribution] = Field(None, description="Asset copyright and licensing provenance")


class DiscoveryCatalogResponse(BaseModel):
    """Paginated reference gallery catalog response."""
    items: List[DiscoveryCatalogItem] = Field(..., description="Page of catalog items")
    total: int = Field(..., description="Total count of matching catalog items")
    page: int = Field(..., description="Current page number (1-indexed)")
    page_size: int = Field(..., description="Page size limit applied")
    total_pages: int = Field(..., description="Total available pages")


class VisualSimilarityQuery(BaseModel):
    """Metadata describing the visual feature extractor and comparison pipeline."""
    model: str = Field("ConvNeXt-Tiny", description="Vision feature backbone architecture")
    embedding_dimension: int = Field(768, description="Feature representation dimensionality")
    search_method: str = Field("cosine_similarity", description="Vector comparison metric")


class VisualSimilarityResult(BaseModel):
    """Individual ranked visual similarity candidate from the reference gallery."""
    dish_id: str = Field(..., description="Unique dish identifier in reference gallery")
    food_id: str = Field(..., description="Canonical food identifier matching dish_id")
    name: str = Field(..., description="Canonical dish name")
    cuisine: str = Field(..., description="Cuisine tradition")
    category: str = Field(..., description="Culinary category")
    visual_similarity_score: float = Field(
        ...,
        description="Cosine-based Visual Similarity Score in [-1.0, 1.0], rounded to 4 decimals. "
                    "Computed as the normalized inner product (cosine similarity) between query and gallery "
                    "ConvNeXt-Tiny visual feature embeddings; does NOT imply recipe, ingredient, or nutritional equivalence."
    )
    image_url: str = Field(..., description="Application-relative URL to 512x512 display image")
    thumbnail_url: str = Field(..., description="Application-relative URL to 128x128 thumbnail")
    nutrition_summary: Optional[NutritionSummary] = Field(None, description="Reference nutritional summary")
    nutrition_provenance: str = Field(..., description="Nutrition provenance classification")
    attribution: Optional[AssetAttribution] = Field(None, description="Photographic licensing attribution")


class VisualSimilarityResponse(BaseModel):
    """Response envelope for visual similarity search."""
    query: VisualSimilarityQuery = Field(..., description="Query pipeline configuration metadata")
    results: List[VisualSimilarityResult] = Field(..., description="Top-K ranked visually similar reference dishes")
    total_results: int = Field(..., description="Number of candidate dishes returned")
    processing_time_ms: float = Field(..., description="Total endpoint execution latency in milliseconds")


class DiscoveryDishDetails(BaseModel):
    """Comprehensive reference dish metadata record."""
    dish_id: str = Field(..., description="Unique dish identifier")
    food_id: str = Field(..., description="Canonical food identifier")
    name: str = Field(..., description="Canonical name")
    aliases: List[str] = Field(default_factory=list, description="Alternative names")
    description: Optional[str] = Field(None, description="Culinary description")
    cuisine: str = Field(..., description="Cuisine classification")
    category: str = Field(..., description="Dish category")
    meal_type: Optional[str] = Field(None, description="Meal context")
    ingredients: List[str] = Field(default_factory=list, description="Ingredient list")
    dietary_flags: Optional[DietaryFlags] = Field(None, description="Dietary flags")
    culinary_tags: List[str] = Field(default_factory=list, description="Culinary tags")
    serving_assumptions: Optional[ServingAssumptions] = Field(None, description="Portion assumptions")
    nutrition_summary: Optional[NutritionSummary] = Field(None, description="Nutritional summary")
    nutrition_provenance: str = Field(..., description="Nutrition provenance ('verified_usda_match' or 'estimated_reference_match')")
    image_url: str = Field(..., description="Application-relative URL to display image")
    thumbnail_url: str = Field(..., description="Application-relative URL to thumbnail")
    attribution: Optional[AssetAttribution] = Field(None, description="Photographic licensing attribution")
    embedding_row: Optional[int] = Field(None, description="Precomputed embedding matrix row index (0..159)")


class DiscoveryHealthResponse(BaseModel):
    """Health, readiness, and diagnostics status for visual discovery service."""
    status: str = Field(..., description="'ok', 'degraded', or 'unavailable'")
    service: str = Field("visual_discovery", description="Service identifier")
    model_loaded: bool = Field(..., description="Whether ConvNeXt-Tiny model weights are loaded and active")
    gallery_loaded: bool = Field(..., description="Whether reference gallery embedding matrix is loaded")
    catalog_loaded: bool = Field(..., description="Whether reference discovery catalog is loaded")
    gallery_size: int = Field(..., description="Number of reference dish embeddings available")
    embedding_dimension: int = Field(..., description="Embedding vector dimensionality")
    checkpoint_sha256_verified: bool = Field(..., description="Whether active model checkpoint matches approved SHA-256")
    search_engine_status: str = Field(..., description="Operational status of the similarity search engine")


class DiscoveryErrorResponse(BaseModel):
    """Standardized error envelope for discovery API operations."""
    detail: str = Field(..., description="Human-readable explanation of the error")
    error_type: str = Field(..., description="Machine-readable error category identifier")


class DiscoverySearchResultItem(DiscoveryCatalogItem):
    """Catalog item enriched with deterministic search relevance score and match reasons."""
    relevance_score: Optional[float] = Field(None, description="Deterministic keyword relevance score (e.g. 100 for exact name)")
    match_reasons: List[str] = Field(default_factory=list, description="List of attributes where match occurred (e.g. ['name', 'ingredient: cumin'])")


class DiscoverySearchResponse(BaseModel):
    """Full-catalog search and advanced filtering response envelope."""
    items: List[DiscoverySearchResultItem] = Field(..., description="Ranked and filtered catalog items")
    total: int = Field(..., description="Total matching items across reference catalog")
    page: int = Field(..., description="Current page number (1-indexed)")
    page_size: int = Field(..., description="Items per page")
    total_pages: int = Field(..., description="Total available pages")
    query: Optional[str] = Field(None, description="Search query string executed")
    applied_filters: Dict[str, Any] = Field(default_factory=dict, description="Active filter constraints applied")
    sort_applied: str = Field("relevance", description="Applied sorting criterion ('relevance', 'name_asc', 'name_desc', 'calories_asc', 'calories_desc', 'protein_desc')")


class SearchSuggestionItem(BaseModel):
    """Search autocomplete suggestion from reference catalog data."""
    text: str = Field(..., description="Suggested search text")
    suggestion_type: str = Field(..., description="Category of suggestion ('dish', 'ingredient', 'cuisine', 'category')")
    matched_field: str = Field(..., description="Catalog field where match was found")


class DiscoverySuggestionsResponse(BaseModel):
    """Search autocomplete suggestions response."""
    query: str = Field(..., description="Query prefix tested")
    suggestions: List[SearchSuggestionItem] = Field(..., description="List of suggestions (max 10)")


