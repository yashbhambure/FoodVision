"""
backend/explain.py
==================
Authoritative, single-source-of-truth Grad-CAM saliency extraction and evaluation engine.
Used identically across /api/explain and offline evaluation scripts (eval_explain.py).
"""

from typing import Optional, Tuple
import numpy as np
import torch
import torch.nn as nn
import torch.nn.functional as F


def compute_gradcam(
    model: nn.Module,
    x: torch.Tensor,
    target_class_idx: int,
    layer_name: str = "features[7]",
) -> np.ndarray:
    """
    Computes 2D Grad-CAM saliency heatmap for the specified target layer.
    
    Args:
        model: Loaded PyTorch classification model (e.g. ConvNeXt-Tiny).
        x: Preprocessed input tensor of shape (1, 3, 224, 224).
        target_class_idx: Class index to explain (typically argmax of prediction).
        layer_name: Target layer, either "features[7]" (7x7) or "features[5]" (14x14).
        
    Returns:
        2D numpy array of float32 values in range [0.0, 1.0] representing
        the spatial importance of each feature grid cell.
    """
    model.eval()

    if layer_name == "features[7]":
        target_layer = model.features[7]
    elif layer_name == "features[5]":
        target_layer = model.features[5]
    else:
        raise ValueError(f"Unsupported layer '{layer_name}'. Supported: 'features[7]', 'features[5]'")

    activations = None
    gradients = None

    def f_hook(module, inp, out):
        nonlocal activations
        activations = out

    def b_hook(module, grad_in, grad_out):
        nonlocal gradients
        gradients = grad_out[0]

    h_f = target_layer.register_forward_hook(f_hook)
    h_b = target_layer.register_full_backward_hook(b_hook)

    try:
        with torch.enable_grad():
            x_in = x.clone().detach().requires_grad_(True)
            logits = model(x_in)
            score = logits[0, target_class_idx]
            model.zero_grad()
            score.backward()
    finally:
        h_f.remove()
        h_b.remove()

    if activations is None or gradients is None:
        raise RuntimeError("Grad-CAM hook failed to capture forward activations or backward gradients.")

    # Spatial global average pooling of gradients -> weights: (C,)
    weights = torch.mean(gradients[0], dim=(1, 2))

    # Weighted linear combination of forward activation maps -> (H, W)
    cam = torch.zeros(activations.shape[2:], dtype=torch.float32, device=x.device)
    for c, w in enumerate(weights):
        cam += w * activations[0, c]

    # ReLU: keep only features with a positive influence on target class
    cam = F.relu(cam)
    cam_np = cam.detach().cpu().numpy()

    # Normalize to [0.0, 1.0]
    max_val = float(np.max(cam_np))
    if max_val > 0.0:
        cam_np = cam_np / max_val
    else:
        cam_np = np.zeros_like(cam_np)

    return cam_np.astype(np.float32)


def compute_gradcam_both(
    model: nn.Module,
    x: torch.Tensor,
    target_class_idx: int,
) -> Tuple[np.ndarray, np.ndarray]:
    """
    Computes Grad-CAM for both features[7] and features[5] in a single backward pass.
    """
    model.eval()
    act_7, grad_7 = None, None
    act_5, grad_5 = None, None

    def f_hook_7(m, inp, out):
        nonlocal act_7
        act_7 = out

    def b_hook_7(m, gin, gout):
        nonlocal grad_7
        grad_7 = gout[0]

    def f_hook_5(m, inp, out):
        nonlocal act_5
        act_5 = out

    def b_hook_5(m, gin, gout):
        nonlocal grad_5
        grad_5 = gout[0]

    h_f7 = model.features[7].register_forward_hook(f_hook_7)
    h_b7 = model.features[7].register_full_backward_hook(b_hook_7)
    h_f5 = model.features[5].register_forward_hook(f_hook_5)
    h_b5 = model.features[5].register_full_backward_hook(b_hook_5)

    try:
        with torch.enable_grad():
            x_in = x.clone().detach().requires_grad_(True)
            logits = model(x_in)
            score = logits[0, target_class_idx]
            model.zero_grad()
            score.backward()
    finally:
        h_f7.remove()
        h_b7.remove()
        h_f5.remove()
        h_b5.remove()

    # CAM 7
    w7 = torch.mean(grad_7[0], dim=(1, 2))
    cam7 = torch.zeros(act_7.shape[2:], dtype=torch.float32, device=x.device)
    for c, w in enumerate(w7):
        cam7 += w * act_7[0, c]
    cam7 = F.relu(cam7).detach().cpu().numpy()
    max7 = float(np.max(cam7))
    if max7 > 0:
        cam7 = cam7 / max7

    # CAM 5
    w5 = torch.mean(grad_5[0], dim=(1, 2))
    cam5 = torch.zeros(act_5.shape[2:], dtype=torch.float32, device=x.device)
    for c, w in enumerate(w5):
        cam5 += w * act_5[0, c]
    cam5 = F.relu(cam5).detach().cpu().numpy()
    max5 = float(np.max(cam5))
    if max5 > 0:
        cam5 = cam5 / max5

    return cam7.astype(np.float32), cam5.astype(np.float32)


def mask_cells_by_order(
    x: torch.Tensor,
    cam: np.ndarray,
    top_fraction: float = 0.20,
    least: bool = False,
    seed: Optional[int] = None,
) -> torch.Tensor:
    """
    Symmetric discrete feature-cell masking.
    If least=False: masks the top 20% most influential cells.
    If least=True: masks the bottom 20% least influential cells.
    Ties among equal-activation cells (e.g. zero cells) are broken randomly if seed is provided.
    """
    h, w = cam.shape
    total_cells = h * w
    num_to_mask = max(1, int(round(total_cells * top_fraction)))

    flat = cam.flatten()
    if least:
        if seed is not None:
            rng = np.random.RandomState(seed)
            jitter = rng.uniform(0.0, 1e-9, size=total_cells)
            order = np.argsort(flat + jitter)
        else:
            order = np.argsort(flat)
    else:
        order = np.argsort(flat)[::-1]  # highest first

    mask_flat = np.zeros(total_cells, dtype=bool)
    mask_flat[order[:num_to_mask]] = True
    mask_2d = mask_flat.reshape(h, w)

    mask_tensor = torch.from_numpy(mask_2d).unsqueeze(0).unsqueeze(0).float()
    mask_upsampled = F.interpolate(mask_tensor, size=(224, 224), mode="nearest")[0]

    x_masked = x.clone()
    x_masked[:, mask_upsampled.bool().repeat(3, 1, 1)] = 0.0
    return x_masked
