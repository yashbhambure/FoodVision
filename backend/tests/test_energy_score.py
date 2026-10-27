"""
backend/tests/test_energy_score.py
==================================
Unit test suite verifying familiarity score mathematical properties and sign conventions:
- Max Softmax Probability (MSP)
- Maximum Logit
- Energy Score: S_Energy(x) = LogSumExp(logits) = T * log(sum(exp(logits / T)))
All three scores obey the unified sign convention: HIGHER MEANS MORE FAMILIAR (IN-DISTRIBUTION).
"""

import math
import unittest
import numpy as np
import torch


def compute_scores(logits: np.ndarray, temperature: float = 1.0) -> dict[str, float]:
    """Computes MSP, Max Logit, and Energy Score for a 1D logit array."""
    logits_t = torch.from_numpy(logits).float()
    
    # 1. MSP
    probs = torch.softmax(logits_t, dim=-1)
    msp = float(torch.max(probs).item())
    
    # 2. Max Logit
    max_logit = float(torch.max(logits_t).item())
    
    # 3. Energy Score (higher = more familiar / in-distribution)
    # S_Energy = T * LogSumExp(logits / T) = -FreeEnergy
    energy_score = float(temperature * torch.logsumexp(logits_t / temperature, dim=-1).item())
    
    return {
        "msp": msp,
        "max_logit": max_logit,
        "energy_score": energy_score,
    }


class TestFamiliarityScores(unittest.TestCase):
    def test_familiar_vs_flat_logits(self):
        # 101 classes (Food-101)
        num_classes = 101
        
        # Unfamiliar / flat vector: uniform zero logits
        flat_logits = np.zeros(num_classes, dtype=np.float32)
        
        # Familiar vector: one sharp confident class peak
        familiar_logits = np.zeros(num_classes, dtype=np.float32)
        familiar_logits[42] = 8.5  # Strong activation on class 42
        
        flat_scores = compute_scores(flat_logits)
        familiar_scores = compute_scores(familiar_logits)
        
        # Unified Assertion: familiar vector scores strictly HIGHER than flat vector
        self.assertGreater(
            familiar_scores["msp"],
            flat_scores["msp"],
            f"MSP failure: familiar {familiar_scores['msp']} <= flat {flat_scores['msp']}"
        )
        self.assertGreater(
            familiar_scores["max_logit"],
            flat_scores["max_logit"],
            f"Max Logit failure: familiar {familiar_scores['max_logit']} <= flat {flat_scores['max_logit']}"
        )
        self.assertGreater(
            familiar_scores["energy_score"],
            flat_scores["energy_score"],
            f"Energy score failure: familiar {familiar_scores['energy_score']} <= flat {flat_scores['energy_score']}"
        )
        
        # Exact theoretical checks
        self.assertAlmostEqual(flat_scores["msp"], 1.0 / num_classes, places=4)
        self.assertAlmostEqual(flat_scores["max_logit"], 0.0, places=4)
        self.assertAlmostEqual(flat_scores["energy_score"], math.log(num_classes), places=4)
        
        # Familiar checks
        self.assertGreater(familiar_scores["msp"], 0.95)
        self.assertAlmostEqual(familiar_scores["max_logit"], 8.5, places=4)
        self.assertGreater(familiar_scores["energy_score"], 8.5)


if __name__ == "__main__":
    unittest.main()
