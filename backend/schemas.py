"""
backend/schemas.py
Pydantic schemas for FoodVision AI API requests and responses.
"""

from typing import List, Optional
from pydantic import BaseModel, Field


class HealthResponse(BaseModel):
    status: str = Field("ok", description="API operational status")
    model_loaded: bool = Field(..., description="Whether the neural network checkpoint is initialized")
    architecture: str = Field(..., description="Model architecture identifier (e.g. EfficientNet-B0)")
    num_classes: int = Field(..., description="Total classified food categories")
    tta_supported: bool = Field(True, description="Test-Time Augmentation availability")
    device: str = Field(..., description="Inference device: cpu or cuda")


class PredictionItem(BaseModel):
    rank: int = Field(..., description="Rank from 1 to 5")
    class_name: str = Field(..., description="Title-cased human friendly class name")
    raw_class: str = Field(..., description="Snake_cased dataset label")
    confidence: float = Field(..., description="Softmax confidence score (0.0 to 1.0)")
    percentage: str = Field(..., description="Formatted string percentage, e.g. 84.5% or <0.1%")


class CalorieInfo(BaseModel):
    serving: str = Field(..., description="Standard typical serving description")
    calories: int = Field(..., description="Estimated energy in kilocalories (kcal)")
    disclaimer: str = Field(
        "Approximate estimate per standard serving; not a physical portion measurement.",
        description="Nutritional estimation disclaimer"
    )


class PredictionResponse(BaseModel):
    success: bool = True
    predicted_class: str = Field(..., description="Top predicted class name")
    raw_class: str = Field(..., description="Dataset label of top predicted class")
    confidence: float = Field(..., description="Top-1 confidence score (0.0 to 1.0)")
    confidence_percentage: str = Field(..., description="Formatted Top-1 percentage")
    is_low_confidence: bool = Field(..., description="True if top confidence < threshold (0.40)")
    warning: Optional[str] = Field(None, description="Guardrail warning explanation when confidence is low")
    top_predictions: List[PredictionItem] = Field(..., description="Top-5 prediction rankings")
    calorie_info: Optional[CalorieInfo] = Field(None, description="Calorie data (suppressed if low confidence)")
    inference_time_ms: float = Field(..., description="Measured forward-pass time in milliseconds")
    inference_mode: str = Field("Single-Pass", description="'Single-Pass' or 'Test-Time Augmentation (TTA)'")
    architecture: str = Field(..., description="Active backbone architecture")
    stage_timings_ms: Optional[dict[str, float]] = Field(None, description="Detailed stage timings: preprocess, forward, postprocess")
    preprocessed_preview: Optional[str] = Field(None, description="Base64 data URI of 224x224 preprocessed crop")
    tensor_shapes: Optional[list[dict[str, object]]] = Field(None, description="Actual tensor shapes recorded during forward pass")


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
    dataset_notes: str = (
        "Food-101 official test split benchmark data. "
        "Per-class metrics reflect verified diagnostic evaluation."
    )


class ConfusionMetadata(BaseModel):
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

