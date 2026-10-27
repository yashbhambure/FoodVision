import os
import sys

from PIL import Image, ImageOps
import torch
import torch.nn as nn
from torchvision import models, transforms

HERE = os.path.dirname(os.path.abspath(__file__))
BACKEND_DIR = os.path.dirname(HERE)  # backend/ directory
ROOT_DIR = os.path.dirname(BACKEND_DIR)  # project root
MODEL_PATH = os.path.join(BACKEND_DIR, "foodvision.pth")
PHOTOS_DIR = os.path.join(ROOT_DIR, "my_photos")

MEAN = [0.485, 0.456, 0.406]
STD = [0.229, 0.224, 0.225]

TRANSFORMS = {
    "A (Resize 256 + Crop 224)": transforms.Compose([
        transforms.Resize(256),
        transforms.CenterCrop(224),
        transforms.ToTensor(),
        transforms.Normalize(MEAN, STD),
    ]),
    "B (Resize 224 + Crop 224)": transforms.Compose([
        transforms.Resize(224),
        transforms.CenterCrop(224),
        transforms.ToTensor(),
        transforms.Normalize(MEAN, STD),
    ]),
    "C (Resize 224x224 Squash)": transforms.Compose([
        transforms.Resize((224, 224)),
        transforms.ToTensor(),
        transforms.Normalize(MEAN, STD),
    ]),
}

VALID_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}


def print_usage_instructions():
    print("=" * 75)
    print("Preprocess Comparison Tool - Setup Instructions")
    print("=" * 75)
    print(f"Directory not found or contains no valid images: {PHOTOS_DIR}\n")
    print("To test transforms on your own photos, organize them as follows:")
    print("  D:\\FoodVision\\my_photos\\")
    print("    |-- pizza\\")
    print("    |    |-- photo1.jpg")
    print("    |    \\-- photo2.jpeg")
    print("    |-- apple_pie\\")
    print("    |    \\-- pie.png")
    print("    \\-- ...")
    print("\nNotes:")
    print("  1. Each folder name MUST match one of the 101 Food-101 class names (in snake_case).")
    print("  2. Supported image extensions: .jpg, .jpeg, .png, .webp")
    print("  3. Accurate benchmarking relies entirely on correct ground-truth labeling.")
    print("=" * 75)


def compute_metrics(correct_top1, correct_top5, total):
    """Calculates top-1 and top-5 percentage accuracies."""
    if total == 0:
        return 0.0, 0.0
    return (correct_top1 / total) * 100.0, (correct_top5 / total) * 100.0


def main():
    if not os.path.isfile(MODEL_PATH):
        print(f"Error: Model checkpoint not found at '{MODEL_PATH}'")
        print("Please ensure 'foodvision.pth' exists in the application directory.")
        sys.exit(1)

    print("Loading model checkpoint...")
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")

    try:
        ckpt = torch.load(MODEL_PATH, map_location=device)
    except Exception as e:
        print(f"Error: Failed to load checkpoint: {e}")
        sys.exit(1)

    if not isinstance(ckpt, dict) or "model" not in ckpt or "classes" not in ckpt:
        print(f"Error: Checkpoint at '{MODEL_PATH}' does not contain expected keys ('model', 'classes').")
        sys.exit(1)

    classes = ckpt["classes"]
    class_to_idx = {c: i for i, c in enumerate(classes)}

    model = models.efficientnet_b0()
    model.classifier[1] = nn.Linear(model.classifier[1].in_features, len(classes))
    model.load_state_dict(ckpt["model"])
    model.to(device).eval()

    if not os.path.exists(PHOTOS_DIR) or not os.path.isdir(PHOTOS_DIR):
        print_usage_instructions()
        return

    subfolders = [d for d in os.listdir(PHOTOS_DIR) if os.path.isdir(os.path.join(PHOTOS_DIR, d))]
    if not subfolders:
        print_usage_instructions()
        return

    unrecognized_folders = []
    empty_folders = []
    valid_items = []  # list of (img_path, class_name, class_idx)
    skipped_files = []  # list of (file_path, reason)
    class_counts = {}

    for folder_name in sorted(subfolders):
        folder_path = os.path.join(PHOTOS_DIR, folder_name)
        if folder_name not in class_to_idx:
            unrecognized_folders.append(folder_name)
            continue

        target_idx = class_to_idx[folder_name]
        all_files = [f for f in os.listdir(folder_path) if os.path.isfile(os.path.join(folder_path, f))]

        if not all_files:
            empty_folders.append(folder_name)
            continue

        valid_in_folder = 0
        for f in all_files:
            file_path = os.path.join(folder_path, f)
            ext = os.path.splitext(f.lower())[1]
            if ext not in VALID_EXTENSIONS:
                skipped_files.append((file_path, f"Unsupported file extension '{ext}'"))
                continue

            # Verify image readability and pre-validate PIL decoding
            try:
                with Image.open(file_path) as test_img:
                    test_img.verify()
                # Re-open after verify() to test actual decoding
                with Image.open(file_path) as test_img:
                    test_img = ImageOps.exif_transpose(test_img)
                    test_img.convert("RGB")
                valid_items.append((file_path, folder_name, target_idx))
                valid_in_folder += 1
            except Exception as img_err:
                skipped_files.append((file_path, f"Corrupted or unreadable image ({img_err})"))

        if valid_in_folder > 0:
            class_counts[folder_name] = valid_in_folder

    # Report warnings for unrecognized folders
    if unrecognized_folders:
        print("\n" + "!" * 75)
        print("WARNING: The following subfolders in my_photos do NOT match any of the")
        print("101 supported Food-101 classes and were skipped:")
        for uf in unrecognized_folders:
            print(f"  - {uf}")
        print("Please rename these folders to valid Food-101 classes (e.g., 'pizza', 'apple_pie').")
        print("!" * 75)

    if empty_folders:
        print("\nNote: The following valid class folders contained no image files:")
        for ef in empty_folders:
            print(f"  - {ef}")

    if skipped_files:
        print("\n--- Skipped Files Report ---")
        for fpath, reason in skipped_files:
            print(f"  Skipped: {os.path.basename(fpath)} -> {reason}")
        print("-" * 35)

    if not valid_items:
        print("\nNo valid, readable images found in recognized subfolders of my_photos.")
        print_usage_instructions()
        return

    total_valid = len(valid_items)
    print(f"\nDiscovered {total_valid} valid image(s) across {len(class_counts)} class(es).")
    print("--- Evaluated Images Per Class ---")
    for c, count in class_counts.items():
        print(f"  {c:<25}: {count} image(s)")
    print("-" * 35)

    # Fair benchmark: every transform runs on the EXACT same verified set of images
    results = {
        name: {"top1_correct": 0, "top5_correct": 0, "evaluated": 0}
        for name in TRANSFORMS
    }

    k = min(5, len(classes))
    for path, _, target_idx in valid_items:
        try:
            with Image.open(path) as raw_img:
                transposed_img = ImageOps.exif_transpose(raw_img)
                rgb_img = transposed_img.convert("RGB")

                for tf_name, tf in TRANSFORMS.items():
                    x = tf(rgb_img).unsqueeze(0).to(device)
                    with torch.inference_mode():
                        logits = model(x)
                        probs = torch.softmax(logits, dim=1)[0]

                    topk_indices = probs.topk(k).indices.tolist()
                    if topk_indices[0] == target_idx:
                        results[tf_name]["top1_correct"] += 1
                    if target_idx in topk_indices:
                        results[tf_name]["top5_correct"] += 1
                    results[tf_name]["evaluated"] += 1
        except Exception as eval_err:
            print(f"Warning: Unexpected error evaluating '{path}': {eval_err}")

    # Display results table
    print("\n" + "=" * 75)
    print("PREPROCESSING BENCHMARK RESULTS")
    print("=" * 75)
    print(f"{'Transform':<30} | {'Evaluated':<10} | {'Top-1 Acc':<12} | {'Top-5 Acc':<12}")
    print("-" * 75)
    for name, r in results.items():
        eval_n = r["evaluated"]
        top1_acc, top5_acc = compute_metrics(r["top1_correct"], r["top5_correct"], eval_n)
        top1_str = f"{top1_acc:.1f}% ({r['top1_correct']}/{eval_n})"
        top5_str = f"{r['top5_acc']:.1f}% ({r['top5_correct']}/{eval_n})"
        print(f"{name:<30} | {eval_n:<10} | {top1_str:<12} | {top5_str:<12}")
    print("=" * 75)

    print("\nSCIENTIFIC METHODOLOGY & SAMPLE SIZE NOTE:")
    print("1. Ground-Truth Dependency: A folder name is NOT proof that images inside it")
    print("   are correctly labeled. This evaluation strictly assumes accurate user labels.")
    print("2. Sample Variance: Small test batches (e.g. < 20-30 images per class) exhibit high")
    print("   statistical variance and noise.")
    print("3. Recommendation: Keep default PREPROCESS = 'A' in app.py unless a large, diverse")
    print("   and accurately labeled test set demonstrates a statistically convincing gain.")
    print("=" * 75)


if __name__ == "__main__":
    main()
