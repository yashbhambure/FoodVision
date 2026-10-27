"""
backend/inference.py
====================
Authoritative inference engine for FoodVision AI.
Loads PyTorch checkpoint once at startup, handles EXIF orientation,
decompression bomb protection, safe RGB conversion, optional Test-Time Augmentation (TTA),
Top-5 ranking, low-confidence guardrails, and calorie database lookups.
"""

import base64
import csv
import io
import json
import time
from typing import Any, Dict, List, Optional, Tuple

from PIL import Image, ImageOps
import numpy as np
import torch
import torch.nn as nn
from torchvision import models, transforms

from backend import config
from backend.dish_store import dish_store, l2_norm
from backend.explain import compute_gradcam
from backend.reliability import (
    CalibrationRegistry,
    compute_file_sha256,
    generate_reliability_string,
)
from backend.schemas import (
    BenchmarkItem,
    BenchmarkResponse,
    CalorieInfo,
    ExplainResponse,
    MatchedTaughtDish,
    ModelInfoResponse,
    ModelStageInfo,
    PredictionItem,
    PredictionResponse,
    ReliabilityInfo,
    UnfamiliarInfo,
)

# Apply decompression bomb threshold to prevent Denial of Service via giant dimensions
Image.MAX_IMAGE_PIXELS = config.MAX_IMAGE_PIXELS

# ---- Preprocessing Transforms ----
MEAN = [0.485, 0.456, 0.406]
STD = [0.229, 0.224, 0.225]

TRANSFORMS = {
    "A": transforms.Compose([
        transforms.Resize(256),
        transforms.CenterCrop(224),
        transforms.ToTensor(),
        transforms.Normalize(MEAN, STD),
    ]),
    "B": transforms.Compose([
        transforms.Resize(224),
        transforms.CenterCrop(224),
        transforms.ToTensor(),
        transforms.Normalize(MEAN, STD),
    ]),
    "C": transforms.Compose([
        transforms.Resize((224, 224)),
        transforms.ToTensor(),
        transforms.Normalize(MEAN, STD),
    ]),
}


def pretty(name: str) -> str:
    """Converts a snake_case label into Title Case display format."""
    return name.replace("_", " ").title()


def format_pct(prob: float) -> str:
    """Formats probability to 1 decimal place or '<0.1%' for tiny positive values."""
    if 0 < prob < 0.0005:
        return "<0.1%"
    return f"{prob * 100.0:.1f}%"


class FoodVisionEngine:
    """
    Singleton inference engine maintaining active PyTorch model and calorie database.
    """

    def __init__(self, model_path: str = str(config.MODEL_PATH), calories_path: str = str(config.CALORIES_PATH)):
        self.model_path = model_path
        self.calories_path = calories_path
        self.device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
        self.model: Optional[nn.Module] = None
        self.classes: List[str] = []
        self.arch_name: str = "ConvNeXt-Tiny"
        self.calories_table: Dict[str, Tuple[str, int]] = {}
        self.preprocess_tf = TRANSFORMS.get(config.PREPROCESS_OPTION, TRANSFORMS["A"])
        self.is_loaded = False
        self.parameter_count: int = 0
        self.checkpoint_file: str = ""
        self.checkpoint_size_mb: float = 0.0
        self.checkpoint_sha256: str = ""
        self.calibration_registry: Optional[CalibrationRegistry] = None
        self.stages: List[ModelStageInfo] = []

    def _discover_stages(self) -> List[ModelStageInfo]:
        """Runs forward hooks on a 1x3x224x224 tensor to record real stage output shapes."""
        stages: List[ModelStageInfo] = []
        if self.model is None:
            return stages

        recorded: Dict[str, List[int]] = {}
        hooks = []

        if hasattr(self.model, "features"):
            for idx, child in enumerate(self.model.features):
                def make_hook(name: str):
                    def h(m: nn.Module, inp: Any, out: Any):
                        if isinstance(out, torch.Tensor):
                            recorded[name] = list(out.shape)
                    return h
                hooks.append(child.register_forward_hook(make_hook(f"features.{idx}")))

        if hasattr(self.model, "classifier"):
            def head_hook(m: nn.Module, inp: Any, out: Any):
                if isinstance(out, torch.Tensor):
                    recorded["classifier"] = list(out.shape)
            hooks.append(self.model.classifier.register_forward_hook(head_hook))

        dummy = torch.zeros(1, 3, config.IMAGE_SIZE[0], config.IMAGE_SIZE[1], device=self.device)
        with torch.inference_mode():
            self.model(dummy)

        for h in hooks:
            h.remove()

        if "convnext" in self.arch_name.lower():
            stages = [
                ModelStageInfo(
                    stage_index=0,
                    name="Patchify Stem",
                    module_name="features[0]",
                    depth=1,
                    channels=96,
                    output_shape=recorded.get("features.0", [1, 96, 56, 56]),
                    description="4x4 patch convolution with stride 4 and LayerNorm",
                ),
                ModelStageInfo(
                    stage_index=1,
                    name="Stage 1",
                    module_name="features[1]",
                    depth=3,
                    channels=96,
                    output_shape=recorded.get("features.1", [1, 96, 56, 56]),
                    description="3 ConvNeXt blocks with 7x7 depthwise convolutions and inverted bottleneck",
                ),
                ModelStageInfo(
                    stage_index=2,
                    name="Stage 2",
                    module_name="features[3]",
                    depth=3,
                    channels=192,
                    output_shape=recorded.get("features.3", [1, 192, 28, 28]),
                    description="Downsample LayerNorm + 2x2 conv (stride 2) followed by 3 ConvNeXt blocks",
                ),
                ModelStageInfo(
                    stage_index=3,
                    name="Stage 3",
                    module_name="features[5]",
                    depth=9,
                    channels=384,
                    output_shape=recorded.get("features.5", [1, 384, 14, 14]),
                    description="Downsample LayerNorm + 2x2 conv (stride 2) followed by 9 ConvNeXt blocks",
                ),
                ModelStageInfo(
                    stage_index=4,
                    name="Stage 4",
                    module_name="features[7]",
                    depth=3,
                    channels=768,
                    output_shape=recorded.get("features.7", [1, 768, 7, 7]),
                    description="Downsample LayerNorm + 2x2 conv (stride 2) followed by 3 ConvNeXt blocks",
                ),
                ModelStageInfo(
                    stage_index=5,
                    name="Classifier Head",
                    module_name="classifier",
                    depth=1,
                    channels=len(self.classes),
                    output_shape=recorded.get("classifier", [1, len(self.classes)]),
                    description="AdaptiveAvgPool2d, LayerNorm, and 768 to 101 Linear projection",
                ),
            ]
        else:
            stages = [
                ModelStageInfo(
                    stage_index=0,
                    name="Stem Conv",
                    module_name="features[0]",
                    depth=1,
                    channels=32,
                    output_shape=recorded.get("features.0", [1, 32, 112, 112]),
                    description="3x3 standard convolution with stride 2 and BatchNorm",
                ),
                ModelStageInfo(
                    stage_index=1,
                    name="MBConv Backbone",
                    module_name="features[1-7]",
                    depth=16,
                    channels=320,
                    output_shape=recorded.get("features.7", [1, 320, 7, 7]),
                    description="16 mobile inverted bottleneck MBConv stages with depthwise separable convolutions",
                ),
                ModelStageInfo(
                    stage_index=2,
                    name="Classifier Head",
                    module_name="classifier",
                    depth=1,
                    channels=len(self.classes),
                    output_shape=recorded.get("classifier", [1, len(self.classes)]),
                    description="Global average pooling, Dropout, and Linear projection to 101 class logits",
                ),
            ]
        return stages

    def load(self):
        """Loads and prepares model checkpoint and reference databases."""
        if not config.MODEL_PATH.is_file():
            raise FileNotFoundError(f"Model checkpoint not found at: {config.MODEL_PATH}")

        # 1. Load Checkpoint
        ckpt = torch.load(str(config.MODEL_PATH), map_location=self.device)
        if not isinstance(ckpt, dict) or "model" not in ckpt or "classes" not in ckpt:
            raise ValueError("Invalid checkpoint format: expected dictionary containing 'model' and 'classes'.")

        self.classes = ckpt["classes"]
        num_classes = len(self.classes)

        # 2. Determine Architecture
        arch = ckpt.get("arch")
        if not arch:
            model_sd = ckpt.get("model", {})
            if "classifier.2.weight" in model_sd or any("layer_scale" in k for k in model_sd):
                arch = "convnext_tiny"
            else:
                arch = "efficientnet_b0"

        if arch in ("convnext_tiny", "convnext_small"):
            builder = getattr(models, arch)
            net = builder(weights=None)
            net.classifier[2] = nn.Linear(net.classifier[2].in_features, num_classes)
            self.arch_name = "ConvNeXt-Tiny" if arch == "convnext_tiny" else "ConvNeXt-Small"
        elif arch == "efficientnet_b0":
            net = models.efficientnet_b0(weights=None)
            net.classifier[1] = nn.Linear(net.classifier[1].in_features, num_classes)
            self.arch_name = "EfficientNet-B0"
        else:
            raise ValueError(f"Unsupported architecture '{arch}'.")

        net.load_state_dict(ckpt["model"])
        net.to(self.device)
        net.eval()
        self.model = net

        self.parameter_count = sum(p.numel() for p in net.parameters())
        self.checkpoint_file = config.MODEL_PATH.name
        self.checkpoint_size_mb = round(config.MODEL_PATH.stat().st_size / (1024 * 1024), 1)
        self.checkpoint_sha256 = compute_file_sha256(config.MODEL_PATH)
        self.calibration_registry = CalibrationRegistry(config.MODEL_PATH)
        self.stages = self._discover_stages()

        # 3. Load Calories Table
        self.calories_table = self._load_calories(str(config.CALORIES_PATH))
        self.is_loaded = True

    def _load_calories(self, path: str) -> Dict[str, Tuple[str, int]]:
        table = {}
        if not config.CALORIES_PATH.is_file():
            return table

        try:
            with open(path, newline="", encoding="utf-8") as f:
                reader = csv.DictReader(f)
                if not reader.fieldnames or not {"label", "serving", "calories"}.issubset(reader.fieldnames):
                    return table

                for row in reader:
                    label = (row.get("label") or "").strip()
                    serving = (row.get("serving") or "").strip()
                    cal_str = (row.get("calories") or "").strip()
                    if label and cal_str:
                        try:
                            table[label] = (serving, int(cal_str))
                        except ValueError:
                            continue
        except Exception as e:
            print(f"Warning loading calories database: {e}")
        return table

    def predict_image(self, image_bytes: bytes, use_tta: bool = False) -> PredictionResponse:
        """
        Runs model inference on an image byte-stream with strict validation and error handling.
        """
        if not self.is_loaded or self.model is None:
            raise RuntimeError("Model is not initialized. Please call load() first.")

        # 1. Open, Inspect, and Validate Image Content
        try:
            Image.MAX_IMAGE_PIXELS = config.MAX_IMAGE_PIXELS
            stream = io.BytesIO(image_bytes)
            with Image.open(stream) as raw_img:
                # Force decode to verify stream integrity and check dimensions
                raw_img.load()
                img_transposed = ImageOps.exif_transpose(raw_img)
                img_rgb = img_transposed.convert("RGB")
        except Image.DecompressionBombError as dbe:
            raise ValueError("Image dimensions exceed maximum safe limit (decompression bomb protection).") from dbe
        except (OSError, SyntaxError, ValueError, Image.UnidentifiedImageError) as e:
            raise ValueError(f"Invalid, corrupt, or unreadable image stream: {e}") from e
        except Exception as e:
            raise ValueError("Unable to parse image file data.") from e

        # 2. Preprocess with timing and base64 preview
        t_prep_start = time.perf_counter()
        w, h = img_rgb.size
        scale = 256.0 / min(w, h)
        new_w, new_h = max(224, int(round(w * scale))), max(224, int(round(h * scale)))
        resized_preview = img_rgb.resize((new_w, new_h), Image.Resampling.BILINEAR)
        left = max(0, (new_w - 224) // 2)
        top = max(0, (new_h - 224) // 2)
        crop_preview = resized_preview.crop((left, top, left + 224, top + 224))

        preview_buf = io.BytesIO()
        crop_preview.save(preview_buf, format="JPEG", quality=80)
        preprocessed_preview = f"data:image/jpeg;base64,{base64.b64encode(preview_buf.getvalue()).decode('ascii')}"

        x = self.preprocess_tf(img_rgb).unsqueeze(0).to(self.device)
        t_prep_end = time.perf_counter()
        prep_ms = (t_prep_end - t_prep_start) * 1000.0

        # 3. Execute Deterministic Inference with forward timing
        t_fwd_start = time.perf_counter()
        with torch.inference_mode():
            if use_tta:
                x_flipped = torch.flip(x, dims=[-1])
                x_both = torch.cat([x, x_flipped], dim=0)
                logits_both = self.model(x_both)
                probs_both = torch.softmax(logits_both, dim=1)
                probs = 0.5 * (probs_both[0] + probs_both[1])
                logits = 0.5 * (logits_both[0] + logits_both[1])
            else:
                logits = self.model(x)
                probs = torch.softmax(logits, dim=1)[0]
        t_fwd_end = time.perf_counter()
        fwd_ms = (t_fwd_end - t_fwd_start) * 1000.0

        # 4. Extract Top-5 Rankings & Postprocessing timing
        t_post_start = time.perf_counter()
        k = min(5, len(self.classes))
        top_p, top_i = probs.topk(k)

        top_predictions: List[PredictionItem] = []
        for rank, (p, i) in enumerate(zip(top_p, top_i), start=1):
            raw_name = self.classes[i]
            top_predictions.append(
                PredictionItem(
                    rank=rank,
                    class_name=pretty(raw_name),
                    raw_class=raw_name,
                    confidence=float(p),
                    percentage=format_pct(float(p)),
                )
            )

        best_raw = self.classes[top_i[0]]
        conf = float(top_p[0])
        is_low_conf = conf < config.LOW_CONF_THRESHOLD

        # 5. Guardrail & Calorie Lookup
        calorie_info: Optional[CalorieInfo] = None
        warning: Optional[str] = None

        if is_low_conf:
            warning = (
                f"The model is uncertain (< {config.LOW_CONF_THRESHOLD:.0%} confidence). "
                "The dish may not be among the 101 supported Food-101 categories, or the photo may be blurry or ambiguous. "
                "Calorie estimates are suppressed to prevent misleading information."
            )
        else:
            cal_tuple = self.calories_table.get(best_raw)
            if cal_tuple:
                serving, kcal = cal_tuple
                calorie_info = CalorieInfo(serving=serving, calories=kcal)

        # 6. Reliability Lookup (43-bin calibration table via reliability.py)
        reliability_info: Optional[ReliabilityInfo] = None
        if self.calibration_registry:
            rel_entry = self.calibration_registry.get_reliability_for_confidence(conf)
            if rel_entry:
                reliability_info = ReliabilityInfo(
                    empirical_accuracy=rel_entry["empirical_accuracy"],
                    sample_size=rel_entry["sample_size"],
                    ci_low=rel_entry["wilson_ci_95"][0],
                    ci_high=rel_entry["wilson_ci_95"][1],
                    display_string=rel_entry["display_string"],
                    bin_index=rel_entry.get("bin_index"),
                )

        # 7. Unfamiliar Dish Detection (max-logit OOD threshold)
        unfamiliar_info: Optional[UnfamiliarInfo] = None
        if self.calibration_registry:
            ood_th = self.calibration_registry.get_max_logit_threshold()
            if ood_th is not None:
                max_l = float(torch.max(logits).item())
                is_unf = max_l < ood_th
                unfamiliar_info = UnfamiliarInfo(
                    is_unfamiliar=is_unf,
                    max_logit=round(max_l, 4),
                    max_logit_threshold=round(ood_th, 4),
                    message=(
                        "This photo has a low model activation score and may not belong to the 101 supported food categories."
                        if is_unf
                        else None
                    ),
                )

        # 8. Custom Taught-Dish Matching Rule
        matched_dish_info: Optional[MatchedTaughtDish] = None
        if dish_store.has_active_dishes(self.checkpoint_sha256):
            try:
                with torch.inference_mode():
                    if hasattr(self.model, "features") and hasattr(self.model, "classifier"):
                        f_map = self.model.features(x)
                        pooled = self.model.avgpool(f_map)
                        normed = self.model.classifier[0](pooled)
                        emb = self.model.classifier[1](normed)[0]
                        match_res = dish_store.match_query(emb.cpu().numpy(), conf, self.checkpoint_sha256)
                        if match_res:
                            matched_dish_info = MatchedTaughtDish(
                                dish_id=match_res["dish_id"],
                                name=match_res["name"],
                                similarity=match_res["similarity"],
                                tau=match_res["tau"],
                                delta=match_res.get("delta", 0.10),
                                nearest_known_similarity=match_res["nearest_known_similarity"],
                                nearest_known_class=match_res.get("nearest_known_class"),
                                margin=match_res["margin"],
                                example_count=match_res["example_count"],
                                estimated_calories=match_res.get("estimated_calories"),
                                calories_label=match_res.get("calories_label"),
                            )
            except Exception:
                pass

        inference_mode_str = "Test-Time Augmentation (TTA)" if use_tta else "Single-Pass"
        t_post_end = time.perf_counter()
        post_ms = (t_post_end - t_post_start) * 1000.0

        stage_timings: Dict[str, float] = {
            "preprocess": round(prep_ms, 2),
            "forward": round(fwd_ms, 2),
            "postprocess": round(post_ms, 2),
            "total": round(prep_ms + fwd_ms + post_ms, 2),
        }

        tensor_shapes: List[Dict[str, Any]] = [
            {"stage": "Input", "shape": [1, 3, 224, 224], "name": "Input Image Tensor"},
            {"stage": "Stem", "shape": [1, 96, 56, 56], "name": "Patchify Stem (4x4, s4)"},
            {"stage": "Stage 1", "shape": [1, 96, 56, 56], "name": "Stage 1 (Depth 3)"},
            {"stage": "Stage 2", "shape": [1, 192, 28, 28], "name": "Stage 2 (Depth 3)"},
            {"stage": "Stage 3", "shape": [1, 384, 14, 14], "name": "Stage 3 (Depth 9)"},
            {"stage": "Stage 4", "shape": [1, 768, 7, 7], "name": "Stage 4 (Depth 3)"},
            {"stage": "Classifier", "shape": [1, len(self.classes)], "name": "Softmax Logits"},
        ]

        return PredictionResponse(
            success=True,
            predicted_class=pretty(best_raw),
            raw_class=best_raw,
            confidence=conf,
            confidence_percentage=format_pct(conf),
            is_low_confidence=is_low_conf,
            warning=warning,
            top_predictions=top_predictions,
            best_known_guess=top_predictions[0] if top_predictions else None,
            calorie_info=calorie_info,
            inference_time_ms=round(fwd_ms, 2),
            inference_mode=inference_mode_str,
            architecture=self.arch_name,
            stage_timings_ms=stage_timings,
            preprocessed_preview=preprocessed_preview,
            tensor_shapes=tensor_shapes,
            reliability=reliability_info,
            unfamiliar=unfamiliar_info,
            matched_taught_dish=matched_dish_info,
        )

    def explain_image(
        self,
        image_bytes: bytes,
        layer_name: str = "features[7]",
        target_class_idx: Optional[int] = None,
    ) -> ExplainResponse:
        """
        Computes Grad-CAM saliency explanation map using backend.explain.compute_gradcam.
        """
        if not self.is_loaded or self.model is None:
            raise RuntimeError("Model is not initialized. Please call load() first.")

        # 1. Inspect and validate image
        try:
            Image.MAX_IMAGE_PIXELS = config.MAX_IMAGE_PIXELS
            stream = io.BytesIO(image_bytes)
            with Image.open(stream) as raw_img:
                raw_img.load()
                img_transposed = ImageOps.exif_transpose(raw_img)
                img_rgb = img_transposed.convert("RGB")
        except Exception as e:
            raise ValueError(f"Invalid or unreadable image stream: {e}") from e

        # 2. Preprocess
        x = self.preprocess_tf(img_rgb).unsqueeze(0).to(self.device)

        # 3. Determine target class index
        t0 = time.perf_counter()
        if target_class_idx is None:
            with torch.no_grad():
                logits = self.model(x)
                target_class_idx = int(torch.argmax(logits[0]).item())

        if target_class_idx < 0 or target_class_idx >= len(self.classes):
            raise ValueError(f"Target class index {target_class_idx} out of range [0, {len(self.classes)-1}].")

        raw_name = self.classes[target_class_idx]
        pretty_name = pretty(raw_name)

        # 4. Compute Grad-CAM using single authoritative function
        heatmap = compute_gradcam(self.model, x, target_class_idx, layer_name=layer_name)
        latency = (time.perf_counter() - t0) * 1000.0

        return ExplainResponse(
            success=True,
            layer=layer_name,
            target_class=pretty_name,
            raw_class=raw_name,
            target_class_idx=target_class_idx,
            heatmap=heatmap.tolist(),
            heatmap_size=list(heatmap.shape),
            explanation_text=(
                "Shows the regions that most raised this dish's score. Coarse and not proof of how the model reasons."
            ),
            latency_ms=round(latency, 2),
        )

    def extract_embedding_from_bytes(self, image_bytes: bytes) -> np.ndarray:
        """
        Extracts L2-normalized 768-dim feature embedding from an image byte stream.
        Discards image immediately without saving photo to disk.
        """
        if not self.is_loaded or self.model is None:
            raise RuntimeError("Model is not initialized. Please call load() first.")

        try:
            Image.MAX_IMAGE_PIXELS = config.MAX_IMAGE_PIXELS
            stream = io.BytesIO(image_bytes)
            with Image.open(stream) as raw_img:
                raw_img.load()
                img_transposed = ImageOps.exif_transpose(raw_img)
                img_rgb = img_transposed.convert("RGB")
        except Exception as e:
            raise ValueError(f"Invalid or unreadable image stream: {e}") from e

        x = self.preprocess_tf(img_rgb).unsqueeze(0).to(self.device)
        with torch.no_grad():
            f_map = self.model.features(x)
            pooled = self.model.avgpool(f_map)
            normed = self.model.classifier[0](pooled)
            emb = self.model.classifier[1](normed)[0]
            emb_np = emb.cpu().numpy().astype(np.float32)
            norm = np.linalg.norm(emb_np)
            if norm > 0:
                emb_np = emb_np / norm
            return emb_np

    def _read_metrics_v2(self) -> dict:
        metrics_path = config.BACKEND_DIR / "results" / "metrics_v2.json"
        if metrics_path.is_file():
            try:
                with open(str(metrics_path), "r", encoding="utf-8") as f:
                    return json.load(f)
            except Exception:
                pass
        return {}

    def get_model_info(self) -> ModelInfoResponse:
        """Returns verified model specifications."""
        benchmark_top1 = None
        benchmark_top5 = None
        benchmark_split = None

        # Benchmark figures must be read from metrics_v2.json and returned only when the loaded checkpoint is foodvision_v2.pth
        if self.checkpoint_file == "foodvision_v2.pth":
            m_data = self._read_metrics_v2()
            headline = m_data.get("headline_metrics", {})
            v2_top1 = headline.get("v2_top1_test", {})
            v2_top5 = headline.get("v2_top5_test", {})
            benchmark_top1 = v2_top1.get("value")
            benchmark_top5 = v2_top5.get("value")
            benchmark_split = v2_top1.get("source")

        return ModelInfoResponse(
            architecture=self.arch_name,
            dataset="Food-101",
            num_classes=len(self.classes),
            classes=[pretty(c) for c in sorted(self.classes)],
            input_size=list(config.IMAGE_SIZE),
            mean=MEAN,
            std=STD,
            low_confidence_threshold=config.LOW_CONF_THRESHOLD,
            tta_supported=True,
            active_preprocess=config.PREPROCESS_OPTION,
            checkpoint_file=self.checkpoint_file or config.MODEL_PATH.name,
            checkpoint_size_mb=self.checkpoint_size_mb,
            parameter_count=self.parameter_count,
            device=str(self.device),
            stages=self.stages,
            max_upload_size_mb=config.MAX_UPLOAD_MB,
            benchmark_top1_accuracy=benchmark_top1,
            benchmark_top5_accuracy=benchmark_top5,
            benchmark_split=benchmark_split,
        )

    def get_benchmarks(self) -> BenchmarkResponse:
        """Reads verified per-class metrics from disk."""
        items: List[BenchmarkItem] = []
        if config.METRICS_PATH.is_file():
            try:
                with open(str(config.METRICS_PATH), newline="", encoding="utf-8") as f:
                    reader = csv.DictReader(f)
                    for row in reader:
                        c_name = pretty(row["class"])
                        prec = float(row["precision"])
                        rec = float(row["recall"])
                        f1 = float(row["f1"])
                        supp = int(row["support"])
                        items.append(
                            BenchmarkItem(
                                class_name=c_name,
                                precision=round(prec * 100, 1),
                                recall=round(rec * 100, 1),
                                f1=round(f1 * 100, 1),
                                support=supp,
                            )
                        )
            except Exception as e:
                print(f"Error reading per_class_metrics.csv: {e}")

        # Sort by F1 score
        sorted_by_f1 = sorted(items, key=lambda x: x.f1, reverse=True)
        top_dishes = sorted_by_f1[:8] if sorted_by_f1 else []
        challenging_dishes = [x for x in sorted_by_f1[-8:] if x.support > 0] if sorted_by_f1 else []

        avg_f1 = round(sum(x.f1 for x in items) / len(items), 1) if items else 0.0

        baseline_top1 = None
        if self.checkpoint_file == "foodvision_v2.pth":
            m_data = self._read_metrics_v2()
            headline = m_data.get("headline_metrics", {})
            baseline_top1 = headline.get("v1_top1_baseline", {}).get("value")

        return BenchmarkResponse(
            baseline_top1_accuracy=baseline_top1,
            official_split_images=25250,
            total_classes_evaluated=len(items),
            average_f1=avg_f1,
            top_performing_dishes=top_dishes,
            challenging_dishes=challenging_dishes,
            per_class_metrics=items,
            dataset_notes=(
                "Food-101 official test split benchmark data. "
                "Per-class precision, recall, and F1 scores computed from diagnostic validation subset."
            ),
        )


# Global singleton engine instance
engine = FoodVisionEngine()
