"""
Pydantic response models and data contracts for FoodVision API.
Strict validation and complete field coverage for frontend integration.
"""

import os
from pathlib import Path
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field

# Enable backend.schemas package namespace for submodules (e.g. backend.schemas.nutrition)
__path__ = [str(Path(__file__).parent / "schemas")]


class HealthResponse(BaseModel):
    status: str
    model_loaded: bool
    architecture: str
    num_classes: int
    tta_supported: bool
    device: str


class PredictionItem(BaseModel):
    rank: int
    class_name: str
    raw_class: str
    confidence: float
    percentage: str


class CalorieInfo(BaseModel):
    serving: str
    calories: int
    source: str = "Food-101 Nutrition Reference Dataset"
    disclaimer: str = (
        "Calorie estimates are approximate reference values based on standard restaurant preparation sizes. "
        "Actual nutritional values vary based on ingredients, portion sizes, and specific cooking methods."
    )


class ReliabilityInfo(BaseModel):
    empirical_accuracy: float
    sample_size: int
    ci_low: float
    ci_high: float
    display_string: str
    bin_index: Optional[int] = None


class UnfamiliarInfo(BaseModel):
    is_unfamiliar: bool
    max_logit: float
    max_logit_threshold: float
    message: Optional[str] = None


class MatchedTaughtDish(BaseModel):
    dish_id: str
    name: str
    similarity: float
    tau: float
    delta: float = 0.10
    nearest_known_similarity: float
    nearest_known_class: Optional[str] = None
    margin: float
    example_count: int
    estimated_calories: Optional[int] = None
    calories_label: Optional[str] = None
    has_recipe: Optional[bool] = False


class PredictionResponse(BaseModel):
    success: bool = True
    predicted_class: str = Field(..., description="Top predicted class name")
    raw_class: str = Field(..., description="Dataset label of top predicted class")
    confidence: float = Field(..., description="Top-1 confidence score (0.0 to 1.0)")
    confidence_percentage: str = Field(..., description="Formatted Top-1 percentage")
    is_low_confidence: bool = Field(..., description="True if top confidence < threshold (0.40)")
    warning: Optional[str] = Field(None, description="Guardrail warning explanation when confidence is low")
    top_predictions: List[PredictionItem] = Field(..., description="Top-5 prediction rankings")
    best_known_guess: Optional[PredictionItem] = Field(None, description="The base model's top known-class prediction, visible alongside matched taught dish")
    calorie_info: Optional[CalorieInfo] = Field(None, description="Calorie data (suppressed if low confidence)")
    inference_time_ms: float = Field(..., description="Measured forward-pass time in milliseconds")
    inference_mode: str = Field("Single-Pass", description="'Single-Pass' or 'Test-Time Augmentation (TTA)'")
    architecture: str = Field(..., description="Active backbone architecture")
    stage_timings_ms: Optional[dict[str, float]] = Field(None, description="Detailed stage timings: preprocess, forward, postprocess")
    preprocessed_preview: Optional[str] = Field(None, description="Base64 data URI of 224x224 preprocessed crop")
    tensor_shapes: Optional[list[dict[str, object]]] = Field(None, description="Actual tensor shapes recorded during forward pass")
    reliability: Optional[ReliabilityInfo] = Field(None, description="Empirical reliability statistics for this confidence tier")
    unfamiliar: Optional[UnfamiliarInfo] = Field(None, description="Out-of-distribution / unfamiliar dish detector")
    matched_taught_dish: Optional[MatchedTaughtDish] = Field(None, description="Matched custom user-taught dish if rule triggered")


class ModelStageInfo(BaseModel):
    stage_index: int
    name: str
    module_name: str
    depth: Optional[int] = None
    channels: int
    output_shape: list[int]
    description: str


class ModelInfoResponse(BaseModel):
    architecture: str
    dataset: str = "Food-101"
    num_classes: int
    classes: list[str]
    input_size: list[int] = [224, 224]
    mean: list[float] = [0.485, 0.456, 0.406]
    std: list[float] = [0.229, 0.224, 0.225]
    low_confidence_threshold: float = 0.40
    tta_supported: bool = True
    active_preprocess: str = "A"
    checkpoint_file: str
    checkpoint_size_mb: float
    checkpoint_size_display: Optional[str] = None
    parameter_count: int
    device: str = "cpu"
    stages: list[ModelStageInfo] = []
    max_upload_size_mb: int = 10
    benchmark_top1_accuracy: Optional[float] = None
    benchmark_top5_accuracy: Optional[float] = None
    benchmark_split: Optional[str] = None


class MetricsResponse(BaseModel):
    available: bool
    source: Optional[str] = None
    sample_size: Optional[int] = None
    message: Optional[str] = None
    metrics: Optional[dict[str, object]] = None


class BenchmarkItem(BaseModel):
    class_name: str
    precision: float
    recall: float
    f1: float
    support: int


class BenchmarkResponse(BaseModel):
    baseline_top1_accuracy: Optional[float] = None
    official_split_images: int = 25250
    total_classes_evaluated: int
    average_f1: float
    top_performing_dishes: list[BenchmarkItem]
    challenging_dishes: list[BenchmarkItem]
    per_class_metrics: list[BenchmarkItem]
    dataset_notes: str


class ConfusionMetadata(BaseModel):
    split: Optional[str] = "test"
    checkpoint_file: str
    checkpoint_sha256: str
    device: str
    dtype: str
    date: str
    n: int
    correct_count: int
    top1_accuracy: float
    top5_accuracy: Optional[float] = None


class ConfusionResponse(BaseModel):
    available: bool
    message: Optional[str] = None
    classes: Optional[list[str]] = None
    counts: Optional[list[list[int]]] = None
    order_by_confusion: Optional[list[int]] = None
    order_by_recall: Optional[list[int]] = None
    metadata: Optional[ConfusionMetadata] = None


class ExplainResponse(BaseModel):
    success: bool = True
    layer: str = Field("features[7]", description="Model layer hook used for saliency map")
    target_class: str = Field(..., description="Human-friendly title of explained class")
    raw_class: str = Field(..., description="Raw snake_case class identifier")
    target_class_idx: int = Field(..., description="Zero-indexed class label index")
    heatmap: list[list[float]] = Field(..., description="2D normalized Grad-CAM activation grid [0.0, 1.0]")
    heatmap_size: list[int] = Field(..., description="Grid dimensions [height, width], e.g. [7, 7]")
    explanation_text: str = Field(
        "Shows the regions that most raised this dish's score. Coarse and not proof of how the model reasons.",
        description="Authoritative, scientifically calibrated explanation notice",
    )
    latency_ms: float = Field(..., description="Execution latency of Grad-CAM extraction in milliseconds")


class RegionItem(BaseModel):
    id: int
    cell_count: int
    area_share: float
    area_percentage: str
    location_word: str
    bbox: list[float]  # [ymin, xmin, ymax, xmax] in [0, 1]
    sum_influence: float
    crop_top3: list[PredictionItem]
    crop_disclaimer: str = "region only; small crops are blurry after enlargement"


class AblatedPredictionInfo(BaseModel):
    hidden_region_id: int
    area_percentage: str
    original_predicted_class: str
    original_confidence: float
    new_confidence: float
    probability_drop_pp: float
    probability_drop_percentage: str
    new_predicted_class: str
    is_prediction_flipped: bool
    new_top3: list[PredictionItem]


class ExplainRegionsResponse(BaseModel):
    success: bool = True
    target_class: str
    raw_class: str
    target_class_idx: int
    grid_size: list[int] = [7, 7]
    heatmap: list[list[float]]
    regions: list[RegionItem]
    ablated_prediction: Optional[AblatedPredictionInfo] = None
    disclaimer: str = (
        "Shows the regions that most raised this dish's score. Coarse and not proof of how the model reasons."
    )
    latency_ms: float


class NeighborItem(BaseModel):
    id: int
    class_name: str
    raw_class: str
    similarity: float
    similarity_percentage: str
    thumbnail_url: str


class VoteItem(BaseModel):
    class_name: str
    raw_class: str
    votes: int
    percentage: str


class ExplainNeighborsResponse(BaseModel):
    success: bool = True
    neighbors: list[NeighborItem]
    vote_distribution: list[VoteItem]
    plurality_class: str
    model_agrees_with_vote: bool
    benchmark_qualification: str = (
        "In benchmark tests across 25,250 reference photos, prediction accuracy was 93.5% when nearest neighbours agreed with the model, versus 54.0% when they disagreed. This is an internal Food-101 benchmark finding, not a universal guarantee for new uploads."
    )
    latency_ms: float


class ExemplarImageItem(BaseModel):
    id: int
    class_name: str
    feature_value: float
    thumbnail_url: str


class ClassDistributionItem(BaseModel):
    class_name: str
    count: int
    share_pct: str


class LearnedFeatureItem(BaseModel):
    feature_idx: int
    contribution: float
    share_of_positive_evidence: float
    share_percentage: str
    purity: float
    purity_percentage: str
    top_class: str
    class_distribution_top50: list[ClassDistributionItem]
    exemplars: list[ExemplarImageItem]


class ExplainFeaturesResponse(BaseModel):
    success: bool = True
    target_class: str
    raw_class: str
    target_class_idx: int
    total_positive_evidence: float
    features: list[LearnedFeatureItem]
    disclaimer: str = "Features are learned automatically and may respond to several kinds of patterns."
    latency_ms: float


class DifferentialFeatureItem(BaseModel):
    feature_idx: int
    differential_contribution: float
    favors_target: bool
    top_class: str
    purity_percentage: str
    exemplars: list[ExemplarImageItem]


class ExplainContrastResponse(BaseModel):
    success: bool = True
    target_class: str
    target_class_idx: int
    alternative_class: str
    alternative_class_idx: int
    target_logit: float
    alternative_logit: float
    logit_difference: float
    contrast_heatmap: list[list[float]]
    contrast_heatmap_size: list[int] = [7, 7]
    features_favoring_target: list[DifferentialFeatureItem]
    features_favoring_alternative: list[DifferentialFeatureItem]
    disclaimer: str = (
        "Contrasts the visual regions and learned features that distinguish the predicted dish from the alternative."
    )
    latency_ms: float


class NearestDishItem(BaseModel):
    class_name: str
    raw_class: str
    similarity: float


class TaughtDishItem(BaseModel):
    id: str
    name: str
    example_count: int
    created_at: Optional[str] = None
    updated_at: Optional[str] = None
    checkpoint_sha256: str
    is_active: bool
    status_message: str
    nearest_known_dishes: list[NearestDishItem] = []
    risk_note: Optional[str] = None
    estimated_calories: Optional[int] = None
    calories_label: Optional[str] = None
    has_recipe: bool = False
    ingredient_count: int = 0
    step_count: int = 0
    cuisine: Optional[str] = None
    servings: Optional[int] = None
    category: Optional[str] = None
    prep_time_minutes: Optional[int] = None
    cook_time_minutes: Optional[int] = None
    dietary_flags: list[str] = []
    has_thumbnail: bool = False
    description: Optional[str] = None


class TaughtDishListResponse(BaseModel):
    total_dishes: int
    max_dishes: int = 20
    max_examples_per_dish: int = 30
    active_checkpoint_sha256: str
    dishes: list[TaughtDishItem]


class TeachDishResponse(BaseModel):
    success: bool
    dish: TaughtDishItem
    message: str


class PatchDishRequest(BaseModel):
    name: Optional[str] = None
    estimated_calories: Optional[int] = None
    cuisine: Optional[str] = None
    description: Optional[str] = None
    servings: Optional[int] = None


class DeleteDishResponse(BaseModel):
    success: bool
    dish_id: str
    message: str


class ExportDishesResponse(BaseModel):
    schema_version: str = "2.1.0"
    checkpoint_sha256: str
    exported_at: str
    dish_count: int
    dishes: list[dict[str, Any]]


class ImportDishesResponse(BaseModel):
    success: bool
    imported_count: int
    checkpoint_sha256: str


class RandomTestSampleResponse(BaseModel):
    index: int
    image_rel_path: str
    true_class: str
    predicted_class: str
    confidence: float
    confidence_pct: str
    is_correct: bool
    status_label: str
    source: str = "cached_test_benchmark"
    split: str = "Food-101 Official Test Split (n=25,250)"
    note: str = "Predictions and confidences reflect verified official 25,250-image test benchmark evaluation; phone photos usually look different."


# ---- Phase 1: Ingredient Intelligence Schemas ----

class BoundingBox(BaseModel):
    ymin: float = Field(..., description="Top boundary [0.0, 1.0]")
    xmin: float = Field(..., description="Left boundary [0.0, 1.0]")
    ymax: float = Field(..., description="Bottom boundary [0.0, 1.0]")
    xmax: float = Field(..., description="Right boundary [0.0, 1.0]")


class DetectedIngredient(BaseModel):
    id: int = Field(..., description="FoodSeg103 ingredient category ID")
    name: str = Field(..., description="Raw ingredient label name")
    display_name: str = Field(..., description="Human-readable title case display name")
    category: str = Field(..., description="High-level food group category")
    color: str = Field(..., description="Distinct hex color code for mask overlay")
    confidence: float = Field(..., description="Mean softmax confidence across detected mask pixels")
    confidence_percentage: str = Field(..., description="Formatted confidence percentage")
    pixel_count: int = Field(..., description="Total pixel count occupied by ingredient")
    area_share: float = Field(..., description="Fraction of image area occupied [0.0, 1.0]")
    area_percentage: str = Field(..., description="Formatted area percentage")
    bbox: BoundingBox = Field(..., description="Normalized bounding box enclosing ingredient")


class IngredientAnalysisResponse(BaseModel):
    success: bool = True
    checkpoint_available: bool = Field(True, description="False if model checkpoint is missing or requires training")
    training_required: bool = Field(False, description="True if external GPU training is required")
    message: str = Field(..., description="Status message or training guidance")
    detected_ingredients: List[DetectedIngredient] = Field(default_factory=list, description="List of visually detected ingredients")
    overlay_png_base64: Optional[str] = Field(None, description="Base64 data URI of transparent RGBA PNG segmentation overlay")
    total_detected_count: int = Field(0, description="Number of detected ingredients")
    inference_time_ms: float = Field(0.0, description="Forward pass latency in ms")
    stage_timings_ms: Optional[Dict[str, float]] = Field(None, description="Detailed stage timings: preprocess, forward, postprocess")
    disclaimer: str = Field(
        "Identifies visible surface ingredients from pixel patterns. Optical analysis cannot detect "
        "dissolved seasonings, salt, sugar, cooking oils, or hidden spices. This is not an allergen-free guarantee.",
        description="Scientific limitation disclaimer",
    )


# ---- Phase 2: Smart Nutrition Intelligence Schemas (Re-exported from backend.schemas.nutrition) ----
from backend.schemas.nutrition import (
    NutrientValues,
    ProvenanceInfo,
    ServingAssumptions,
    NutritionReferenceRecord,
    NutritionEstimateRequest,
    NutritionEstimateResponse,
    calculate_serving_nutrients,
)

# ---- Custom Dish Learning & Recipe Intelligence Schemas ----
from backend.schemas.custom_recipe import (
    RecipeIngredient,
    RecipeStep,
    RecipeProvenance,
    RecipeNutritionEstimate,
    CustomDishRecipe,
    SaveRecipeRequest,
    SaveRecipeResponse,
    GenerateRecipeRequest,
    GenerateRecipeResponse,
    CalculateNutritionRequest,
    CalculateNutritionResponse,
    SUPPORTED_RECIPE_UNITS,
)

