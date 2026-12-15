# FoodVision AI — Phase 5B Nutrition Calculation Specification
## Mathematical Foundations, Precision Standards & Provenance Invariants

**Document Version:** 1.0.0  
**Phase:** Phase 5B — Nutrition Intelligence Foundation  
**Status:** AUTHORITATIVE SPECIFICATION  
**Author:** Nutrition Data Engineer, Machine Learning Lead  
**Date:** 2026-11-04  

---

## 1. Overview & Scientific Baseline

The Nutrition Calculation Engine ([`backend/services/nutrition_calculator_service.py`](file:///d:/FoodVision/backend/services/nutrition_calculator_service.py)) provides deterministic nutrient scaling, multi-dish aggregation, and target progress evaluation across FoodVision AI.

It adheres to strict scientific invariants:
1. **Catalog Portion Basis:** The 160-dish discovery catalog specifies standard reference portions ($60\text{g} - 450\text{g}$). Calculations must scale linearly from this portion weight, never silently assuming a $100\text{g}$ baseline.
2. **Explicit Null vs. Zero:** Unassayed micronutrients are represented as `None` (`null` in JSON), never coerced to `0.0`. Measured zeros (e.g. 0.0g fiber in meats) are preserved as `0.0`.
3. **Unclamped Target Progress:** Caloric and macronutrient progress percentages are unclamped, allowing values $> 100\%$ with an explicit surplus indicator.

---

## 2. Portion Scaling Mathematical Formula

For any dish in the catalog with reference portion weight $W_{\text{ref}}$ (in grams) and reference nutrient value $N_{\text{ref}}$:

$$N_{\text{consumed}} = N_{\text{ref}} \times \left(\frac{W_{\text{consumed}}}{W_{\text{ref}}}\right)$$

Where:
- $W_{\text{consumed}} \in [1.0, 2000.0\text{ g}]$
- $W_{\text{ref}} \in [60.0, 450.0\text{ g}]$ (retrieved from `serving_assumptions.portion_weight_g`)

### Worked Example 1: Portion Scaling
**Dish:** Masala Dosa (`dish_masala_dosa_001`)  
- Reference portion: $W_{\text{ref}} = 220.0\text{ g}$
- Reference nutrients:
  - Calories: $360.0\text{ kcal}$
  - Protein: $7.50\text{ g}$
  - Carbohydrates: $58.00\text{ g}$
  - Fat: $11.20\text{ g}$
  - Fiber: $4.50\text{ g}$
  - Sodium: $580.0\text{ mg}$

**Consumed portion:** $W_{\text{consumed}} = 330.0\text{ g}$ ($1.5\times$ scale)  
$$\text{Scale Factor} = \frac{330.0}{220.0} = 1.50$$

**Calculated nutrients:**
- Calories: $360.0 \times 1.5 = \mathbf{540.0\text{ kcal}}$
- Protein: $7.50 \times 1.5 = \mathbf{11.25\text{ g}}$
- Carbohydrates: $58.00 \times 1.5 = \mathbf{87.00\text{ g}}$
- Fat: $11.20 \times 1.5 = \mathbf{16.80\text{ g}}$
- Fiber: $4.50 \times 1.5 = \mathbf{6.75\text{ g}}$
- Sodium: $580.0 \times 1.5 = \mathbf{870.0\text{ mg}}$

---

## 3. Supported Nutrients & Precision Standards

| Nutrient | Schema Field | Base Unit | Precision Rules | Rounding Strategy |
|---|---|---|---|---|
| **Energy** | `calories_kcal` | $kcal$ | 1 decimal place | `round(val, 1)` |
| **Protein** | `protein_g` | $g$ | 2 decimal places | `round(val, 2)` |
| **Carbohydrates** | `carbohydrates_g` | $g$ | 2 decimal places | `round(val, 2)` |
| **Total Lipids / Fat** | `fat_g` | $g$ | 2 decimal places | `round(val, 2)` |
| **Dietary Fiber** | `fiber_g` | $g$ | 2 decimal places | `round(val, 2)` (nullable) |
| **Sodium** | `sodium_mg` | $mg$ | 1 decimal place | `round(val, 1)` (nullable) |

---

## 4. Null versus Zero Semantics

| Scenario | Raw Nutrient Value | Rendered Value | Aggregate Behavior |
|---|---|---|---|
| **Measured Zero** | `0.0` | `0.0` | Adds `0.0` to total; nutrient is complete |
| **Unassayed Assay** | `None` | `null` | Excluded from subtotal sum; flagged in `incomplete_nutrients` |
| **All Dishes Unassayed** | All `None` | `null` | Total is `null`; flagged in `incomplete_nutrients` |

---

## 5. Aggregation Rules & Daily Summary

For a list of $M$ consumed dishes on date $D$:

$$\text{Total Daily Calories} = \sum_{m=1}^{M} \text{calories\_kcal}_{m}$$
$$\text{Total Daily Protein} = \sum_{m=1}^{M} \text{protein\_g}_{m}$$
$$\text{Total Daily Carbohydrates} = \sum_{m=1}^{M} \text{carbohydrates\_g}_{m}$$
$$\text{Total Daily Fat} = \sum_{m=1}^{M} \text{fat\_g}_{m}$$

For fiber and sodium:
- If all items have valid numerical values, $\text{Total} = \sum \text{values}$, and `incomplete_nutrients` does not contain the nutrient.
- If at least one item has `None` and at least one has a numeric value, $\text{Total} = \sum \text{available values}$, and the nutrient is recorded in `incomplete_nutrients`.
- If all items have `None`, $\text{Total} = \text{None}$, and the nutrient is recorded in `incomplete_nutrients`.

---

## 6. Target Progress & Allowance Formulas

Given user-configured daily target $T$ and daily consumed total $C$:

### 6.1 Remaining Allowance
$$\text{Remaining} = \text{round}(T - C, \text{precision})$$
- When $C < T$: $\text{Remaining} > 0$ (allowance remaining).
- When $C > T$: $\text{Remaining} < 0$ (target exceeded).

### 6.2 Target Progress Percentage
$$\text{Progress \%} = \begin{cases} \text{round}\left(\frac{C}{T} \times 100.0, 1\right) & \text{if } T > 0 \\ 0.0 & \text{if } T = 0 \end{cases}$$

**Invariant:** Progress percentage is NEVER clamped to $100.0\%$.

### 6.3 Exceeded Indicator & Surplus
$$\text{is\_exceeded} = (C > T)$$
$$\text{surplus\_value} = \begin{cases} \text{round}(C - T, \text{precision}) & \text{if } C > T \\ 0.0 & \text{otherwise} \end{cases}$$

### Worked Example 2: Target Overage
- Target Calories: $T = 2000.0\text{ kcal}$
- Consumed Calories: $C = 2400.0\text{ kcal}$
- Calculations:
  - $\text{Remaining} = 2000.0 - 2400.0 = \mathbf{-400.0\text{ kcal}}$
  - $\text{Progress \%} = (2400.0 / 2000.0) \times 100 = \mathbf{120.0\%}$
  - $\text{is\_exceeded} = \mathbf{True}$
  - $\text{surplus\_value} = \mathbf{400.0\text{ kcal}}$

---

## 7. Nutrition Provenance Invariants

Every calculated dish item and logged record preserves its authoritative provenance classification:
1. `verified_reference_match`: 12 dishes from USDA FoodData Central SR Legacy laboratory assays.
2. `estimated_reference_match`: 148 dishes from culinary reference formulation estimations.

Calculations NEVER upgrade an estimated record to verified status.

