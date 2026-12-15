"""
backend/reliability.py
======================
Authoritative reliability string formatting and checkpoint verification.
Ensures single-source-of-truth rounding for in-app calibration sentences
and gates precomputed analytical parameters behind verified model weights.
"""

from decimal import Decimal, ROUND_HALF_UP
import hashlib
import json
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

EXPECTED_CHECKPOINT_SHA256 = "08d362a43830090f8729ecb341bf6a6414bcdd01ca8ee69fb69d0b730f7f4753"
MAX_LOGIT_OOD_THRESHOLD = 4.7534


def wilson_score_interval(successes: int, total: int, confidence: float = 0.95) -> Tuple[float, float]:
    """Computes exact Wilson score confidence interval for a binomial proportion."""
    if total == 0:
        return 0.0, 0.0
    z = 1.959963984540054  # 95% confidence standard normal quantile
    p = successes / total
    denom = 1.0 + (z**2) / total
    centre = (p + (z**2) / (2.0 * total)) / denom
    spread = (z * ((p * (1.0 - p) + (z**2) / (4.0 * total)) / total) ** 0.5) / denom
    return max(0.0, centre - spread), min(1.0, centre + spread)


def round_pct(val: float) -> str:
    """
    Rounds a float proportion (e.g. 0.4185) to 1 decimal percentage string (e.g. '41.9%')
    using standard half-up rounding on the percentage value, eliminating float representation artifacts.
    """
    pct = Decimal(str(val)) * Decimal("100")
    rounded = pct.quantize(Decimal("0.1"), rounding=ROUND_HALF_UP)
    return f"{rounded}%"


def generate_reliability_string(
    empirical_accuracy: float,
    sample_size: int,
    ci_low: float,
    ci_high: float,
) -> str:
    """
    Generates the single authoritative in-app sentence describing empirical accuracy
    and 95% Wilson confidence intervals for a given confidence tier.
    """
    acc_str = round_pct(empirical_accuracy)
    low_str = round_pct(ci_low)
    high_str = round_pct(ci_high)
    return (
        f"In test set, predictions at ~this confidence were correct {acc_str} of the time "
        f"(n={sample_size:,}, 95% CI {low_str} to {high_str})"
    )


def compute_file_sha256(filepath: Path) -> str:
    """Computes SHA-256 digest of a local file."""
    h = hashlib.sha256()
    with open(filepath, "rb") as f:
        while chunk := f.read(1024 * 1024):
            h.update(chunk)
    return h.hexdigest().lower()


class CalibrationRegistry:
    """
    Registry that gates precomputed analytical thresholds behind verified checkpoint hashes.
    """

    def __init__(self, checkpoint_path: Optional[Path] = None):
        self.checkpoint_path = checkpoint_path
        self.active_sha256: Optional[str] = None
        self.is_verified: bool = False
        self.rejection_reason: Optional[str] = None
        self.reliability_table: List[Dict[str, Any]] = []

        if checkpoint_path and checkpoint_path.is_file():
            self.verify_and_load(checkpoint_path)

    def verify_and_load(self, checkpoint_path: Path) -> bool:
        self.checkpoint_path = checkpoint_path
        self.active_sha256 = compute_file_sha256(checkpoint_path)

        if self.active_sha256 != EXPECTED_CHECKPOINT_SHA256:
            self.is_verified = False
            self.rejection_reason = (
                f"Checkpoint SHA-256 mismatch ({self.active_sha256[:16]}... vs expected {EXPECTED_CHECKPOINT_SHA256[:16]}...). "
                "Precomputed reliability lookup, max-logit OOD threshold, and few-shot parameters are disabled."
            )
            return False

        self.is_verified = True
        self.rejection_reason = None
        self._load_table()
        return True

    def _load_table(self):
        rel_path = Path("backend/results/reliability_v2.json")
        if rel_path.is_file():
            with open(rel_path, "r", encoding="utf-8") as f:
                data = json.load(f)
            self.reliability_table = data.get("in_app_confidence_lookup_table", [])

    def get_max_logit_threshold(self) -> Optional[float]:
        if not self.is_verified:
            return None
        return MAX_LOGIT_OOD_THRESHOLD

    def get_reliability_for_confidence(self, conf: float) -> Optional[Dict[str, Any]]:
        if not self.is_verified or not self.reliability_table:
            return None
        for b in self.reliability_table:
            low, high = b["confidence_range"]
            if low <= conf < high or (high == 1.0 and conf <= 1.0):
                return b
        return self.reliability_table[-1] if self.reliability_table else None
