"""
backend/wilcoxon.py
===================
Wilcoxon signed-rank test implemented using pure NumPy and Python math (no SciPy dependency).
Method: Two-sided paired Wilcoxon signed-rank test using the normal approximation
with continuity correction and tie correction for tied absolute difference ranks.
"""

import math
from typing import Sequence, Tuple
import numpy as np


def wilcoxon_signed_rank_test(
    x: Sequence[float],
    y: Sequence[float],
) -> Tuple[float, float, float]:
    """
    Computes two-sided paired Wilcoxon signed-rank test.

    Returns:
        (W_pos, z_statistic, p_value):
        - W_pos: Sum of ranks for positive differences (x_i - y_i > 0)
        - z_statistic: Standardized z-score with continuity correction and tie adjustment
        - p_value: Two-sided asymptotic p-value from standard normal distribution
    """
    x_arr = np.asarray(x, dtype=np.float64)
    y_arr = np.asarray(y, dtype=np.float64)

    if len(x_arr) != len(y_arr):
        raise ValueError("x and y must have the same length")

    diffs = x_arr - y_arr
    # Exclude zero differences (Pratt's or standard Wilcoxon convention)
    non_zero_mask = diffs != 0
    diffs = diffs[non_zero_mask]
    n = len(diffs)

    if n == 0:
        return 0.0, 0.0, 1.0

    abs_diffs = np.abs(diffs)
    order = np.argsort(abs_diffs)

    # Assign average ranks for ties
    ranks = np.empty(n, dtype=np.float64)
    i = 0
    tie_sum = 0.0
    while i < n:
        j = i
        while j < n and abs_diffs[order[j]] == abs_diffs[order[i]]:
            j += 1
        avg_rank = (i + 1 + j) / 2.0
        t_j = j - i
        if t_j > 1:
            tie_sum += float(t_j**3 - t_j)
        for k in range(i, j):
            ranks[order[k]] = avg_rank
        i = j

    pos_ranks = ranks[diffs > 0]
    w_pos = float(np.sum(pos_ranks))

    mean_w = n * (n + 1) / 4.0
    var_w = (n * (n + 1) * (2 * n + 1) - 0.5 * tie_sum) / 24.0
    std_w = math.sqrt(var_w) if var_w > 0 else 1.0

    # Continuity correction towards the mean
    diff_from_mean = w_pos - mean_w
    if diff_from_mean > 0:
        z = (diff_from_mean - 0.5) / std_w
    elif diff_from_mean < 0:
        z = (diff_from_mean + 0.5) / std_w
    else:
        z = 0.0

    # Two-sided p-value: 2 * (1 - Phi(|z|)) = erfc(|z| / sqrt(2))
    p_val = math.erfc(abs(z) / math.sqrt(2.0))

    return w_pos, float(z), float(p_val)
