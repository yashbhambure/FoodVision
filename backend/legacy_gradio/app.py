import csv
import os
import sys
import time

try:
    import gradio as gr
    HAS_GRADIO = True
except ImportError:
    gr = None
    HAS_GRADIO = False

from PIL import Image, ImageOps
import torch
import torch.nn as nn
from torchvision import models, transforms

from backend.legacy_gradio import ui_components as uic  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))

# ---------------- Settings ----------------
# backend/ is the parent of gradio/
BACKEND_DIR = os.path.dirname(HERE)

MODEL_FILE = os.getenv("FOODVISION_MODEL_FILE", "foodvision_v2.pth" if os.path.exists(os.path.join(BACKEND_DIR, "foodvision_v2.pth")) else "foodvision.pth")
LOW_CONF_THRESHOLD = 0.40  # Flag predictions below 40% confidence as uncertain
PREPROCESS = "A"           # Transform option: "A" (default), "B", or "C"
USE_TTA = False            # Optional Test-Time Augmentation (Horizontal Flip averaging). Default: False
# ------------------------------------------

MODEL_PATH = os.path.join(BACKEND_DIR, MODEL_FILE)
CALORIES_PATH = os.path.join(BACKEND_DIR, "calories.csv")
ASSETS_PATH = os.path.join(BACKEND_DIR, "assets")

# ---- Device Configuration ----
device = torch.device("cuda" if torch.cuda.is_available() else "cpu")


# ---- Model Loading & Validation ----
def load_foodvision_model(model_path, device_to_use):
    """Loads and validates the FoodVision checkpoint and builds the corresponding model architecture."""
    if not os.path.isfile(model_path):
        raise FileNotFoundError(
            f"Model checkpoint not found at '{model_path}'. "
            f"Please ensure '{os.path.basename(model_path)}' exists in the application directory."
        )

    try:
        ckpt = torch.load(model_path, map_location=device_to_use)
    except Exception as e:
        raise RuntimeError(f"Failed to load checkpoint file at '{model_path}': {e}") from e

    if not isinstance(ckpt, dict) or "model" not in ckpt or "classes" not in ckpt:
        raise ValueError(
            f"Invalid checkpoint format in '{model_path}'. "
            "Expected a dictionary containing 'model' and 'classes' keys."
        )

    class_list = ckpt["classes"]
    if not class_list or not isinstance(class_list, list):
        raise ValueError(f"Checkpoint in '{model_path}' contains an invalid or empty 'classes' list.")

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
        net.classifier[2] = nn.Linear(net.classifier[2].in_features, len(class_list))
    elif arch == "efficientnet_b0":
        net = models.efficientnet_b0(weights=None)
        net.classifier[1] = nn.Linear(net.classifier[1].in_features, len(class_list))
    else:
        raise ValueError(
            f"Unsupported architecture '{arch}' in checkpoint '{model_path}'. "
            "Supported architectures are: 'convnext_tiny', 'convnext_small', 'efficientnet_b0'."
        )

    net.load_state_dict(ckpt["model"])
    net.to(device_to_use)
    net.eval()
    return net, class_list


model, classes = load_foodvision_model(MODEL_PATH, device)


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
tf = TRANSFORMS.get(PREPROCESS, TRANSFORMS["A"])


# ---- Calorie Database Loader ----
def load_calories_table(path):
    """Loads calorie and serving data from CSV, handling missing or malformed data gracefully."""
    table = {}
    if not os.path.isfile(path):
        print(f"Warning: Calorie database file not found at '{path}'. Calorie estimates will be unavailable.")
        return table

    try:
        with open(path, newline="", encoding="utf-8") as f:
            reader = csv.DictReader(f)
            if not reader.fieldnames or not {"label", "serving", "calories"}.issubset(reader.fieldnames):
                print(f"Warning: Calorie file '{path}' is missing required columns ('label', 'serving', 'calories').")
                return table

            for row in reader:
                label = row.get("label", "").strip() if row.get("label") else ""
                serving = row.get("serving", "").strip() if row.get("serving") else ""
                cal_str = row.get("calories", "").strip() if row.get("calories") else ""

                if not label or not cal_str:
                    continue

                try:
                    table[label] = (serving, int(cal_str))
                except ValueError:
                    continue
    except Exception as e:
        print(f"Warning: Error loading calorie database from '{path}': {e}")

    return table


calories = load_calories_table(CALORIES_PATH)


def pretty(name):
    """Converts a snake_case label into Title Case display format."""
    return name.replace("_", " ").title()


# ---- Core Shared Inference Pipeline ----
def _run_inference_core(img):
    """
    Shared core inference function used by both predict() and predict_rich().
    Performs input validation, EXIF orientation correction, tensor transformation,
    and model evaluation without duplicate forward-pass code.

    Returns:
        tuple: (status, payload)
        status: 'empty' | 'invalid' | 'error' | 'success'
    """
    if img is None:
        return "empty", "Upload a food photo to get started."

    if not hasattr(img, "convert"):
        return "invalid", "Invalid image input. Please upload a valid image file (JPEG, PNG, WEBP)."

    try:
        # 1. Correct EXIF orientation for phone photos and safely convert to RGB
        img_transposed = ImageOps.exif_transpose(img)
        img_rgb = img_transposed.convert("RGB")
        x = tf(img_rgb).unsqueeze(0).to(device)

        # 2. Run inference deterministically without gradient tracking
        with torch.inference_mode():
            if USE_TTA:
                x_flipped = torch.flip(x, dims=[-1])
                x_both = torch.cat([x, x_flipped], dim=0)
                logits_both = model(x_both)
                probs_both = torch.softmax(logits_both, dim=1)
                probs = 0.5 * (probs_both[0] + probs_both[1])
            else:
                logits = model(x)
                probs = torch.softmax(logits, dim=1)[0]

        # 3. Safely extract top predictions (up to 5, handling checkpoints with < 5 classes)
        k = min(5, len(classes))
        top_p, top_i = probs.topk(k)
        scores = {pretty(classes[i]): float(p) for p, i in zip(top_p, top_i)}

        best_raw = classes[top_i[0]]
        conf = float(top_p[0])
        is_low_conf = (conf < LOW_CONF_THRESHOLD)
        cal_info = calories.get(best_raw)

        return "success", {
            "scores": scores,
            "best_raw": best_raw,
            "best_pretty": pretty(best_raw),
            "conf": conf,
            "is_low_conf": is_low_conf,
            "cal_info": cal_info,
        }

    except Exception as e:
        return "error", f"Unable to process this image. Please upload a clear photo in a standard image format. (Error: {e})"


def predict(img):
    """
    Classifies an input food image and provides an estimated calorie count.
    Preserves exact production return contract for automated test suite compatibility.

    Returns:
        tuple: (scores_dict, markdown_summary_text)
    """
    status, payload = _run_inference_core(img)

    if status == "empty":
        return {}, "Upload a food photo to get started."
    if status == "invalid":
        return {}, payload
    if status == "error":
        return {}, payload

    scores = payload["scores"]
    best_raw = payload["best_raw"]
    conf = payload["conf"]

    if payload["is_low_conf"]:
        lines = [
            f"### Low Confidence: {pretty(best_raw)} ({conf:.0%})",
            "**Warning:** The model is uncertain about this image (< 40% confidence). "
            "The dish may not be among the 101 supported classes, or the photo may be blurry, off-center, or ambiguous. "
            "Please consider uploading a clearer food photo, or check the alternative guesses below.",
        ]
    else:
        lines = [f"### {pretty(best_raw)} ({conf:.0%} confident)"]
        cal_info = payload["cal_info"]
        if cal_info:
            serving, kcal = cal_info
            lines.append(f"**About {kcal} kcal** per typical serving ({serving}).")
            lines.append("_Approximate estimate per listed serving, not a nutritional measurement of the uploaded portion._")
        else:
            lines.append("_Calorie information is not available for this dish in the database._")

    return scores, "\n\n".join(lines)


# ---- Rich UI Prediction Wrapper with Single-Execution Cache ----
_last_prediction_cache = {"img_id": None, "html": None}


def predict_rich(img):
    """
    High-fidelity UI prediction wrapper.
    Measures true inference execution time in milliseconds, builds accessible HTML cards,
    and caches the last result by image identity so dual events (upload + Analyze button)
    never cause redundant forward passes.
    """
    global _last_prediction_cache

    if img is None:
        _last_prediction_cache = {"img_id": None, "html": None}
        return uic.build_empty_state_html(len(classes))

    # Fast caching check to prevent duplicate inference on the same uploaded image
    img_id = getattr(img, "_foodvision_cache_id", None)
    if img_id is None:
        img_id = (id(img), getattr(img, "size", None), getattr(img, "mode", None))
        try:
            img._foodvision_cache_id = img_id
        except Exception:
            pass

    if _last_prediction_cache["img_id"] == img_id and _last_prediction_cache["html"] is not None:
        return _last_prediction_cache["html"]

    # Measure exact execution latency
    t0 = time.perf_counter()
    status, payload = _run_inference_core(img)
    t1 = time.perf_counter()
    latency_ms = (t1 - t0) * 1000.0

    if status == "empty":
        res_html = uic.build_empty_state_html(len(classes))
    elif status == "invalid":
        res_html = uic.build_error_html("Invalid Image", payload, tip="Please upload a valid image file (JPEG, PNG, WEBP).")
    elif status == "error":
        res_html = uic.build_error_html("Unable to Process Image", payload, tip="Please upload a clear photo in a standard image format.")
    else:
        res_html = uic.build_results_html(
            scores=payload["scores"],
            best_dish=payload["best_pretty"],
            conf=payload["conf"],
            threshold=LOW_CONF_THRESHOLD,
            cal_info=payload["cal_info"],
            latency_ms=latency_ms,
        )

    _last_prediction_cache = {"img_id": img_id, "html": res_html}
    return res_html


def on_clear():
    """Resets input image, clears cached prediction, and restores the empty state HTML."""
    global _last_prediction_cache
    _last_prediction_cache = {"img_id": None, "html": None}
    return None, uic.build_empty_state_html(len(classes))


def get_checkpoint_arch(model_path):
    """Safely extracts architecture name from checkpoint dictionary."""
    try:
        ckpt = torch.load(model_path, map_location="cpu")
        return ckpt.get("arch", "convnext_tiny")
    except Exception:
        return "convnext_tiny"


arch_name = get_checkpoint_arch(MODEL_PATH)


def build_gradio_demo():
    """Constructs the Gradio demo interface with correct Blocks context scoping."""
    if not HAS_GRADIO or gr is None:
        return None
    with gr.Blocks(title="FoodVision AI — Deep Learning Food Recognition") as demo_obj:
        gr.HTML(uic.build_background_canvas_html())
        gr.HTML(f"<style>{uic.FULL_CSS}</style>")
        with gr.Column(elem_classes=["fv-container"]):
            gr.HTML(uic.build_header_html(arch_name, len(classes), device.type, PREPROCESS))
            with gr.Row():
                with gr.Column(scale=5, elem_classes=["glass-panel"]):
                    img_input = gr.Image(
                        type="pil",
                        sources=["upload", "webcam", "clipboard"],
                        label="Food Photo Input",
                        elem_classes=["image-container"]
                    )
                    with gr.Row():
                        analyze_btn = gr.Button("Analyze Dish", elem_classes=["btn-analyze"])
                        clear_btn = gr.Button("Clear", variant="secondary")

                with gr.Column(scale=6, elem_classes=["glass-panel", "results-container"]):
                    results_output = gr.HTML(
                        value=uic.build_empty_state_html(len(classes)),
                        label="Prediction Analysis",
                        elem_classes=["results-card"]
                    )

            gr.HTML(uic.build_pipeline_html(PREPROCESS, arch_name))

            with gr.Accordion("About this Model & Benchmarks", open=False, elem_classes=["glass-panel", "accordion-wrapper"]):
                gr.HTML(uic.build_about_html(is_v2=(MODEL_FILE == "foodvision_v2.pth")))

            with gr.Accordion("Supported Dishes (101 Classes)", open=False, elem_classes=["glass-panel", "accordion-wrapper"]):
                gr.HTML(uic.build_supported_dishes_html(classes))

            gr.HTML(uic.build_footer_html())

            img_input.change(fn=predict_rich, inputs=img_input, outputs=results_output)
            analyze_btn.click(fn=predict_rich, inputs=img_input, outputs=results_output)
            clear_btn.click(fn=on_clear, inputs=None, outputs=[img_input, results_output])
    return demo_obj


demo = build_gradio_demo()


from backend.server_utils import (
    assert_single_server_startup,
    check_port_conflict,
    get_pid_listening_on_port,
    is_foodvision_health_responding,
    kill_process_by_pid,
)


if __name__ == "__main__":
    import argparse
    import sys
    import time
    import uvicorn

    parser = argparse.ArgumentParser(description="FoodVision AI Backend Server")
    parser.add_argument("--host", default="127.0.0.1", help="Host IP to bind (default: 127.0.0.1)")
    parser.add_argument("--port", type=int, default=8000, help="Port to bind (default: 8000)")
    parser.add_argument("--restart", action="store_true", help="Terminate existing process on port and restart")
    parser.add_argument("--reload", action="store_true", help="Enable hot reload")
    args = parser.parse_args()

    HOST = args.host
    PORT = args.port

    if args.restart:
        conflict = check_port_conflict(HOST, PORT)
        if conflict and conflict.get("pid"):
            print(f"Terminating existing process (PID {conflict['pid']}) on port {PORT}...")
            kill_process_by_pid(conflict["pid"])
            time.sleep(1.0)

    try:
        assert_single_server_startup(HOST, PORT, auto_reclaim=True)
    except OSError:
        sys.exit(1)

    print("=" * 70)
    print("FoodVision AI — Neural Gastronomy Intelligence")
    print("FastAPI Backend & Custom React + TypeScript Application")
    print(f"Serving on: http://{HOST}:{PORT}")
    print("=" * 70)
    uvicorn.run("backend.main:app", host=HOST, port=PORT, reload=args.reload)