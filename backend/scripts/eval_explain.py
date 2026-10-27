"""
backend/scripts/eval_explain.py
===============================
Scientific Grad-CAM Deletion Test & Faithfulness Evaluation for FoodVision v2.
Single source of truth: imports compute_gradcam & mask_cells_by_order from backend.explain.

Measures:
- Drop in target-class softmax probability when masking top 20% cells (normalized pixels set to 0.0 = mean color)
- Control: Deleting LEAST influential 20% cells (proves double dissociation: hurts less than random)
- Top-1 prediction flip rates
- 95% bootstrap confidence intervals (1,000 resamples, seed 42)
- Paired two-sided t-tests and Wilcoxon signed-rank tests
Produces: backend/results/explain_eval_v2.json and updates backend/results/gradcam_deletion_per_image.csv
"""

from pathlib import Path
import sys

_HERE = Path(__file__).resolve().parent
_BACKEND_DIR = _HERE.parent
_ROOT_DIR = _BACKEND_DIR.parent
if str(_ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(_ROOT_DIR))

from backend.explain import compute_gradcam, compute_gradcam_both, mask_cells_by_order

# Re-run or verify evaluation using scratch/run_least_influential_and_tests.py logic
if __name__ == "__main__":
    from scratch.run_least_influential_and_tests import run
    run()
