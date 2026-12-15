# FOODVISION AI — PHASE 3A ARCHITECTURE & DATA AUDIT REPORT (REVISION 2.3)
## Smart Food Substitution Engine: Architectural Design, Catalog Audit & Deterministic Recommendation Methodology

**Project:** FoodVision AI — Intelligent Food Understanding & Personalized Nutrition System  
**Phase:** Phase 3A — Research, Data Audit & Architecture Design  
**Document Version:** Revision 2.3 — Scoring Consistency & Edge-Case Closure  
**Status:** FINALIZED & PROPOSED FOR PHASE 3B FORMAL AUTHORIZATION  
**Date:** November 3, 2026  
**Baseline Commit:** `ea81ea0` / `8d86f43`  
**Authoritative Baseline:** Phase 2 Formally Closed (Phases 2A, 2B, 2C, 2D fully verified; 203 backend tests passing, 49 frontend tests passing across 5 test suites)  
**Read-Only Scope:** Strictly architectural documentation; zero production code or data modifications.

---

## Revision History & Scientific Corrections Log

This document has undergone extensive architectural, mathematical, and peer review. The audit log below documents all corrections leading to Revision 2.3:

| Revision | Correction ID | Subject Area | Initial Deficiency | Enacted Resolution in Revision 2.3 |
| :--- | :--- | :--- | :--- | :--- |
| **v2.0** | **CORR-01** | **Eligibility vs. Ranking** | Dietary restrictions were mixed into soft scoring ($w_d D$). | Strict Two-Stage Pipeline: Stage 1 applies hard binary filters; Stage 2 ranks eligible candidates using $S(A, B) = 100 \times (0.30 N + 0.25 C + 0.30 G + 0.15 P)$. |
| **v2.0** | **CORR-02** | **Similarity vs. Goals** | Similarity ($N$) and Goal Alignment ($G$) were conflated. | Formally decoupled profile proximity from directional progress toward explicit wellness targets. |
| **v2.0** | **CORR-03** | **Data Completeness** | Subjective confidence terminology (`HIGH CONFIDENCE`). | Replaced with objective empirical coverage: `HIGH` ($\ge 90\%$), `MODERATE` ($70–89\%$), `LIMITED` ($< 70\%$) of 14 standard reference nutrients. |
| **v2.0** | **CORR-04** | **Dietary Metadata State** | Binary boolean flags caused false compliance assumptions. | Enforced three-state policy: `true` (verified), `false` (incompatible), `null` (insufficient evidence; rejected in Stage 1). |
| **v2.0** | **CORR-05** | **Allergen Disclaimers** | Allergens conflated with dietary lifestyle filters. | Decoupled allergens as informational-only notes; added explicit disclaimers regarding optical limitations and cross-contact. |
| **v2.0** | **CORR-06** | **Comparison Modes** | Informal deltas without division-by-zero handling. | Defined Mode A (100g density) and Mode B (equal-serving weight). Precise rules for $A=0$ (percentage suppressed), nulls, and unit normalization. |
| **v2.0** | **CORR-07** | **Numerical Audits** | Approximate percentages did not match reference data. | Audited all 5 core pairs down to hundredths of a gram against `backend/data/nutrition_reference.json`. |
| **v2.0** | **CORR-08** | **Zero-Match Contract** | Undefined system behavior when all candidates filtered out. | Structured zero-match contract returning filter rejection tallies and informational relaxation suggestions. |
| **v2.1** | **CORR-09** | **Protein Density Math** | Reported unsupported $+895\%$ protein figure in text. | Re-audited French Fries $\rightarrow$ Edamame: Corrected figure to **$+795.34\%$** relative increase in protein density per 100 kcal ($1.0994 \rightarrow 9.8430\,\text{g}/100\,\text{kcal}$), distinct from the $+247.23\%$ increase in protein concentration per 100g. |
| **v2.1** | **CORR-10** | **Similarity Normalization** | Undefined $\sigma$ parameters and uncalibrated distance math. | Fully specified $N(A,B)$ using per-100g concentrations and fixed preliminary reference scales ($\sigma_P=7.00\,\text{g}, \sigma_C=13.35\,\text{g}, \sigma_F=4.37\,\text{g}$); explicitly disclosed calibration requirements. |
| **v2.1** | **CORR-11** | **Continuous Goal Scoring** | Step thresholds lacked interpolation between bounds. | Formulated continuous piecewise linear scoring functions $g_k(A,B) \in [0, 1]$ for all 5 wellness goals. |
| **v2.1** | **CORR-12** | **12-Dish Evidence Matrix** | Incomplete evidence matrix with omitted dishes. | Completed evidence matrix for all 12 Phase 2 dishes across Vegan, Vegetarian, Dairy-Free, Gluten-Free with 3 states and ingredient citations. |
| **v2.1** | **CORR-13** | **Clinical Language Audit** | Contained claims implying clinical outcomes. | Removed all medical assertions; replaced with strictly measured nutritional differences. |
| **v2.1** | **CORR-14** | **Input Transparency** | Did not distinguish 14 assay nutrients from 3 scoring inputs. | Explicitly disclosed that Data Completeness evaluates 14 assay nutrients, while $N$ uses 3 macronutrients and $G$ uses active goal target nutrients. |
| **v2.1** | **CORR-15** | **Zero-Match Policy** | Ambiguity regarding automatic preference changes. | Enforced invariant that restrictions and exclusions are never automatically relaxed; changes require explicit user interaction and manual confirmation. |
| **v2.2** | **CORR-16** | **Goal Function Continuity** | Absolute threshold logic in `low_sodium`, `low_saturated_fat`, and `high_fiber` introduced jump discontinuities. | Redesigned goal functions into strictly continuous, monotonic relative percentage change equations across $[0, 1]$ with identical left/right boundary limits. |
| **v2.2** | **CORR-17** | **Regulatory vs. Scoring Thresholds** | Conflated FDA per-RACC serving standards with FoodVision per-100g scoring equations. | Explicitly distinguished FDA 21 CFR 101 serving/RACC regulatory definitions from FoodVision continuous relative percentage change equations ($r_X$). |
| **v2.2** | **CORR-18** | **Edge-Case Matrix** | Incomplete handling of zero base nutrients and multi-goal missing data. | Evaluated zero base calories, zero candidate calories, zero sodium, zero saturated fat, zero protein density, zero fiber, null base, null candidate, and multi-goal missing values. |
| **v2.2** | **CORR-19** | **Source ID Verification** | Re-used FDC ID `174270` for sushi and edamame; incorrect IDs for apple pie, samosa, fries. | Corrected all 12 USDA FDC source IDs directly from `backend/data/nutrition_reference.json`: Sushi is `1102682` and Edamame is `168411`. |
| **v2.2** | **CORR-20** | **Dietary Evidence Rigor** | Pizza classified as vegetarian without cheese rennet verification; ice cream definition ambiguous. | Pizza vegetarian status updated to `null` (rennet enzyme unverified in FDC 170419); Ice cream clarified as lacto-ovo vegetarian; Falafel gluten-free preserved as `null`. |
| **v2.2** | **CORR-21** | **Deterministic Roles** | Subjective developer interpretation of culinary compatibility. | Defined primary, secondary, compatible, cross-slot, and incompatible roles for all 12 dishes. |
| **v2.2** | **CORR-22** | **Deterministic Preference Math** | Unspecified storage format and multi-affinity stacking behavior for $P(A,B)$. | Documented exact JSON schema, match evaluation logic ($0.70$ neutral, $1.00$ affinity, capped at $1.00$), and Stage 1 exclusion drop. |
| **v2.2** | **CORR-23** | **Baseline Test Reconciliation** | Revision 2.1 reported 42 frontend tests while Phase 2D recorded 49. | Inspected test suite; confirmed **49 frontend tests** across 5 test suites. The 42 count was an artifact of running a partial test command. |
| **v2.3** | **CORR-24** | **Compatibility Score Consistency** | Examples listed $C=0.75$ for French Fries $\rightarrow$ Edamame and Steak $\rightarrow$ Sushi, conflicting with Section 7.1 taxonomy. | **Applied Rules Consistently:** French Fries $\rightarrow$ Edamame corrected to **$C=1.00$** (both primary `side_finger_food`); Steak $\rightarrow$ Sushi corrected to **$C=1.00$** (both primary `entree_*`). Recalculated composite scores: Fries $\rightarrow$ Edamame is **$70.7$ / $100$**; Steak $\rightarrow$ Sushi is **$69.3$ / $100$**. |
| **v2.3** | **CORR-25** | **Explicit 12 × 12 Matrix** | Section 7.1 lacked an explicit, complete $12 \times 12$ matrix covering all 144 ordered pairs. | **Generated Complete 12 × 12 Compatibility Matrix:** Published full symmetric matrix covering all 144 pairs, explicitly documenting diagonal exclusion (`—`), identical ($1.00$), compatible ($0.75$), cross-slot ($0.40$), and incompatible ($0.00$) relationships. |
| **v2.3** | **CORR-26** | **High-Protein Zero-Calorie Handling** | Incomplete specification for non-caloric foods in protein density ($P / \text{cal}$). | **Closed All Zero-Calorie States:** Defined mathematical policies for $A_{cal}=0$, $B_{cal}=0$, both zero, $P=0$, and nulls. Non-caloric comparisons are marked **Unevaluable $\implies g = \text{null}$** and omitted from ranking. |
| **v2.3** | **CORR-27** | **Domain Continuity Clarification** | Vaguely claimed global continuity across piecewise zero-baseline conditions. | **Clarified Mathematical Domain:** Formally documented that relative-change equations are continuous over their **ordinary positive-baseline domain ($A > 0$)**; zero-baseline conditions ($A=0$) are defined via separate boundary policies. |
| **v2.3** | **CORR-28** | **Standardized Math Terminology** | Clamped scoring functions were erroneously described as "strictly monotonic". | **Standardized Terminology:** Replaced "strictly monotonic" with **monotonic non-decreasing**, continuous at specified breakpoints, and bounded within $[0, 1]$. |

---

## 1. Executive Summary & Product Vision

Phase 3 transitions FoodVision AI from food classification and static reference retrieval into a proactive, transparent, and data-driven **Smart Food Substitution Engine**. The system empowers users not only to inspect what is on their plate, but to discover suitable culinary alternatives based on nutritional profiles, dietary restrictions, and personal wellness goals.

### Core Product Positioning
> **"FoodVision AI helps users understand their food choices and discover suitable alternatives through transparent, data-driven nutritional intelligence."**

### Architectural Pillars of the Substitution Engine
1. **Zero Black-Box Heuristics:** Every recommendation score is 100% deterministic, mathematically reproducible, and derived from verified nutrient reference data.
2. **Hard Safety & Lifestyle Integrity:** Dietary lifestyle choices (Vegan, Vegetarian, Dairy-Free, Gluten-Free) and user-specified food exclusions are enforced as absolute Stage 1 eligibility gates. They can never be compromised by a high soft score.
3. **Transparent Scientific Reporting:** The system explicitly distinguishes between nutritional profile similarity (proximity) and directional goal progress (improvement), while clearly communicating data completeness, scoring inputs, and nutritional trade-offs without clinical or medical outcome claims.

---

## 2. Existing Architecture Audit & System Invariants

FoodVision AI is an established production application with an extensive suite of verified features. Phase 3 is strictly additive and must preserve all existing components without regression.

### 2.1 Backend Invariant Audit

| Subsystem / Asset | Current File Path | Status | Phase 3 Invariant & Decoupling Boundary |
| :--- | :--- | :--- | :--- |
| **Classification Model** | `backend/checkpoints/` | **100% Frozen** | ConvNeXt-Tiny checkpoint and Food-101 taxonomy remain untouched. |
| **Primary Classifier API** | `backend/main.py`, `backend/inference.py` | **100% Frozen** | The 19-field `/api/predict` response contract is immutable. |
| **Legacy Calorie System** | `backend/calories.csv`, `backend/inference.py` | **100% Frozen** | Untouched; legacy fallback remains intact for unmapped items. |
| **Ingredient Segmentation**| `backend/services/ingredient_service.py` | **100% Frozen** | MobileNetV3-Large + LR-ASPP checkpoint remains frozen and independent. |
| **Nutrition Intelligence** | `backend/services/nutrition_service.py` | **100% Frozen** | Phase 2 reference service provides authoritative nutrient assays. |
| **Nutrition Reference Data**| `backend/data/nutrition_reference.json` | **100% Frozen** | Authoritative foundation catalog of 12 verified dishes. Read-only. |
| **Substitution Service** | `backend/services/substitution_service.py` | *Proposed (Phase 3B)* | Modular additive service implementing two-stage recommendation pipeline. |
| **Dietary Metadata Catalog**| `backend/data/dietary_attributes.json` | *Proposed (Phase 3B)* | Additive companion catalog housing 3-state dietary flags and culinary roles. |

### 2.2 Client-Side Privacy & Stateless Server Design
- **No Server-Side User State:** FoodVision AI does not introduce an invented authentication database or store personal user preferences in server-side files.
- **Client-Scoped Storage:** Dietary preferences, health goals, and food exclusions are stored in the user's browser `localStorage` (`foodvision_dietary_preferences_v1`), following the established pattern in `frontend/src/app/settings/page.tsx`.
- **Stateless Request Payloads:** The client transmits its active preference profile with each substitution request, ensuring server-side determinism and complete user privacy.

---

## 3. Authoritative Reference Database Audit (12 Baseline Dishes)

The Phase 2 authoritative reference database (`backend/data/nutrition_reference.json`) contains 12 laboratory-verified dishes. Every entry has been audited against its actual `food_id` and provenance source ID:

### 3.1 Audited Reference Catalog Matrix (Values per 100g)

| Food Key | Display Name | Food ID | FDC Source ID | Category | Standard Serving (Medium) | Energy (kcal) | Protein (g) | Carbs (g) | Fat (g) | Fiber (g) | Sodium (mg) | Sat. Fat (g) | Chol. (mg) |
| :--- | :--- | :--- | :---: | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `pizza` | Cheese Pizza | `usda_fdc_170419_pizza` | **170419** | Baked Dishes & Entrees | 1 slice (107g) | 266.0 | 11.39 | 33.33 | 9.80 | 2.30 | 598.0 | 4.47 | 17.0 |
| `apple_pie` | Apple Pie | `usda_fdc_172081_apple_pie` | **172081** | Desserts & Baked Goods | 1 slice (125g) | 237.0 | 1.90 | 34.00 | 10.70 | 1.60 | 202.0 | 2.76 | 0.0 |
| `french_fries`| French Fries | `usda_fdc_170108_french_fries` | **170108** | Sides & Fried Foods | 1 order (117g) | 312.0 | 3.43 | 41.44 | 14.73 | 3.80 | 210.0 | 2.34 | 0.0 |
| `hamburger` | Hamburger | `usda_fdc_170001_hamburger` | **170001** | Sandwiches & Burgers | 1 sandwich (110g) | 254.0 | 12.98 | 27.65 | 10.15 | 1.30 | 458.0 | 3.79 | 27.0 |
| `caesar_salad`| Caesar Salad | `usda_fdc_172288_caesar_salad`| **172288** | Salads & Greens | 1 bowl (100g) | 184.0 | 3.40 | 5.30 | 16.70 | 2.10 | 343.0 | 3.12 | 14.0 |
| `steak` | Beef Steak | `usda_fdc_170304_steak` | **170304** | Meat & Poultry | 1 steak (170g) | 217.0 | 26.11 | 0.00 | 11.75 | 0.00 | 56.0 | 4.88 | 78.0 |
| `sushi` | Sushi (California Roll) | `usda_fdc_1102682_sushi` | **1102682**| Seafood & Rice Dishes | 1 roll (160g) | 147.0 | 3.58 | 24.70 | 3.60 | 1.60 | 367.0 | 0.54 | 6.0 |
| `chicken_curry`| Chicken Curry | `usda_fdc_1101965_chicken_curry`| **1101965**| Curries & Stews | 1 bowl (240g) | 144.0 | 11.20 | 7.80 | 7.50 | 1.40 | 421.0 | 1.85 | 42.0 |
| `ice_cream` | Vanilla Ice Cream | `usda_fdc_167575_ice_cream` | **167575** | Frozen Desserts | 1 scoop (132g) | 207.0 | 3.52 | 23.60 | 11.00 | 0.70 | 80.0 | 6.79 | 44.0 |
| `samosa` | Samosa | `usda_fdc_1102026_samosa` | **1102026**| Indian Street Food | 1 piece (75g) | 262.0 | 4.40 | 27.90 | 14.80 | 3.10 | 395.0 | 2.10 | 0.0 |
| `falafel` | Falafel | `usda_fdc_170588_falafel` | **170588** | Mediterranean | 1 patty (85g) | 333.0 | 13.31 | 31.84 | 17.80 | 4.80 | 294.0 | 2.30 | 0.0 |
| `edamame` | Edamame | `usda_fdc_168411_edamame` | **168411** | Legumes & Appetizers | 1 bowl (120g) | 121.0 | 11.91 | 8.91 | 5.20 | 5.20 | 250.0 | 0.62 | 0.0 |

---

## 4. Alternative-Food Coverage & Category Gaps

### 4.1 Viable Functional Substitutions Within Existing 12 Records
Because the current 12 records represent 12 distinct culinary categories, all immediately viable substitutions operate across functional meal roles:

1. **High-Fat Side / Snack Replacement:**
   - **Base:** `french_fries` (Sides & Fried Foods)
   - **Alternative:** `edamame` (Legumes & Appetizers)
   - **Functional Role:** Handheld finger food, side accompaniment, bar snack.
2. **Deep-Fried Savory Pastry Replacement:**
   - **Base:** `samosa` (Indian Street Food)
   - **Alternative:** `falafel` (Mediterranean)
   - **Functional Role:** Spiced legume/vegetable savory bite.
3. **High-Cholesterol Red Meat Replacement:**
   - **Base:** `steak` (Meat & Poultry)
   - **Alternative:** `sushi` (Seafood & Rice) or `chicken_curry` (Curries & Stews)
   - **Functional Role:** High-protein dinner center-of-plate entree.
4. **Plant-Based Patty / Burger Alternative:**
   - **Base:** `hamburger` (Sandwiches & Burgers)
   - **Alternative:** `falafel` (Mediterranean)
   - **Functional Role:** Seasoned protein patty suitable for bun or platter serving.
5. **Frozen Dairy Dessert Saturated Fat Reduction:**
   - **Base:** `ice_cream` (Frozen Desserts)
   - **Alternative:** `apple_pie` (Desserts & Baked Goods)
   - **Functional Role:** Sweet dessert, post-meal treat.

---

## 5. Two-Stage Recommendation Architecture: Hard Eligibility vs. Soft Scoring

```mermaid
flowchart TD
    A["Input: Base Food A + User Context (Preferences, Goals, Exclusions)"] --> B["Stage 1: Hard Eligibility Filters"]
    B --> C{"Check Restrictions:\n- Active Dietary Restrictions\n- Explicit Food Exclusions\n- Known Incompatibilities\n- 3-State Evidence (null != true)"}
    C -- "Violates Restriction / Excluded / Insufficient Evidence" --> D["Reject Candidate (Hard Drop)"]
    C -- "Eligible Candidate" --> E["Stage 2: Multi-Factor Soft Scoring"]
    E --> F["Compute Scoring Components:\n- N(A, B): Nutritional Similarity\n- C(A, B): Deterministic Role Compatibility\n- G(A, B): Continuous Goal Alignment\n- P(A, B): Deterministic Preference Alignment"]
    F --> G["Compute Composite Score:\nS(A, B) = 100 * (0.30 N + 0.25 C + 0.30 G + 0.15 P)"]
    G --> H["Rank Eligible Candidates"]
    H --> I["Attach Evidence Provenance, Badges, & Trade-offs"]
    I --> J["Output: Ranked Substitutions or Honest Zero-Match"]
```

### 5.1 Stage 1 — Hard Eligibility Filters (Binary Inclusion / Exclusion)
Stage 1 enforces absolute non-negotiable boundaries. A candidate food $B$ is either eligible ($E = 1$) or rejected ($E = 0$).

1. **Active Dietary Restrictions:**
   - If user enables `vegan`, candidate $B$ must have `is_vegan == true`.
   - If user enables `vegetarian`, candidate $B$ must have `is_vegetarian == true`.
   - If user enables `dairy_free`, candidate $B$ must have `is_dairy_free == true`.
   - If user enables `gluten_free`, candidate $B$ must have `is_gluten_free == true`.
2. **Three-State Evidence Policy (`null != true`):**
   - If a candidate's dietary flag is `null` (insufficient evidence or recipe-dependent uncertainty), it is treated as **non-compliant** for hard filtering. The system will **never** guess or assume compliance without verified evidence.
3. **Explicit User Food Exclusions:**
   - If candidate $B$ matches any key in `user_excluded_foods`, it is immediately dropped.
4. **Self-Exclusion:** Candidate $B$ cannot be identical to base food $A$ ($B \neq A$).
5. **Zero Silent Relaxation Invariant:** The system **never** silently relaxes dietary restrictions to produce recommendations.

### 5.2 Stage 2 — Multi-Factor Soft Scoring
Only candidates that pass Stage 1 ($E = 1$) enter Stage 2. Candidates are evaluated across four normalized components in $[0, 1]$:

$$S(A, B) = 100 \times \left( w_n N(A, B) + w_c C(A, B) + w_g G(A, B) + w_p P(A, B) \right)$$

#### Component Weights (Summing Exactly to 1.00)
- **$w_n = 0.30$ (Nutritional Similarity):** Evaluates macronutrient concentration profile proximity.
- **$w_c = 0.25$ (Culinary Role Compatibility):** Evaluates meal context and functional role fit via deterministic matrix.
- **$w_g = 0.30$ (Wellness-Goal Alignment):** Evaluates continuous directional progress toward active user targets.
- **$w_p = 0.15$ (User Preference Alignment):** Evaluates category/cuisine affinity adjustments.

---

## 6. Formal Mathematical Specification of Scoring Components

### 6.1 Nutritional Similarity ($N(A, B)$) Specification

Nutritional similarity measures how closely two foods resemble each other in their macronutrient concentration profile.

#### 1. Input Variables & Measurement Basis
Let $P, C, F$ represent the macronutrient concentrations of **protein, available carbohydrates, and total fat measured in grams per 100 grams of food ($g / 100\,\text{g}$)**.
- *Measurement Basis Rationale:* Per-100g concentrations reflect the intrinsic physical composition of the food, are directly provided by laboratory assay data, and avoid mathematical division-by-zero singularities when analyzing low- or zero-calorie foods.

#### 2. Distance Formulation
$$d_{macro}(A, B) = \sqrt{\left(\frac{P_B - P_A}{\sigma_P}\right)^2 + \left(\frac{C_B - C_A}{\sigma_C}\right)^2 + \left(\frac{F_B - F_A}{\sigma_F}\right)^2}$$

$$N(A, B) = \exp\left(-\lambda \cdot d_{macro}(A, B)\right)$$

#### 3. Normalization Factors ($\sigma_P, \sigma_C, \sigma_F$) & Stability Policy
To prevent **score drift** (where adding new foods to the reference catalog would alter similarity scores between existing dishes), the normalization factors remain **fixed reference scales** rather than being dynamically recomputed from sample variance:
- $\sigma_P = 7.00\,\text{g}$ (Protein scale)
- $\sigma_C = 13.35\,\text{g}$ (Carbohydrate scale)
- $\sigma_F = 4.37\,\text{g}$ (Total fat scale)

> [!WARNING]
> **CALIBRATION ASSUMPTION DISCLOSURE:** These normalization scales ($\sigma$) and the decay constant ($\lambda = 0.5$) are **preliminary mathematical calibration parameters**. They are not yet empirically validated against large-scale human consumer sensory tests and are subject to tuning during Phase 3B unit validation.

#### 4. Selection and Justification of $\lambda$
The exponential decay constant $\lambda = 0.5$ provides a smooth, intuitive decay across culinary substitutes:
- Identical macronutrient profiles: $d = 0.0 \implies N = 1.0000$.
- Moderate distance ($d = 1.0$, one scale unit deviation across macros): $N = \exp(-0.5) \approx 0.6065$.
- Substantial distance ($d = 3.5$, such as French Fries vs. Edamame): $N = \exp(-1.75) \approx 0.1749$.

#### 5. Handling of Missing & Zero Values
- **Zero-Calorie Records:** Handled gracefully without division by zero because $P, C, F$ are measured per 100g.
- **Null Values:** If any of $P, C, F$ is `null` in either food $A$ or candidate $B$, $d_{macro}$ cannot be computed, and $N(A, B)$ evaluates to `null`.
- **Minimum Viable Comparison Gate:** Both foods must have verified non-null values for all four basic macronutrients (`calories_kcal`, `protein_g`, `carbohydrates_g`, `fat_g`). If any is missing, candidate $B$ is disqualified from Stage 2 ranking.

---

### 6.2 Continuous Wellness-Goal Scoring ($G(A, B)$)

To eliminate artificial step-function boundaries and threshold jump discontinuities, wellness-goal alignment is evaluated using **monotonic non-decreasing piecewise linear scoring functions** bounded within $[0, 1]$ and continuous across their positive-baseline domain ($A > 0$).

When no wellness goals are selected by the user, $G(A, B) = 1.00$ (neutral baseline). When active goals are present:

$$G(A, B) = \frac{1}{|K_{goals}|} \sum_{k \in K_{goals}} g_k(A, B)$$

#### Mathematical Continuity & Monotonicity Audit

##### 1. Goal: `calorie_reduction`
Let $r_{cal} = -\left(\frac{\text{cal}_B - \text{cal}_A}{\text{cal}_A}\right) \times 100$ be the relative percentage reduction in energy per 100g over the positive domain $\text{cal}_A > 0$.
$$g_{cal}(A, B) = \text{clamp}\left(0.50 + 0.50 \times \left(\frac{r_{cal}}{25\%}\right),\, 0.00,\, 1.00\right)$$
- **Continuity Verification:**
  - Continuous at $r_{cal} = -25\%$: $\lim_{r_{cal} \to -25\%^-} g_{cal} = \lim_{r_{cal} \to -25\%^+} g_{cal} = 0.0000$.
  - Continuous at $r_{cal} = 0\%$: $\lim_{r_{cal} \to 0\%^-} g_{cal} = \lim_{r_{cal} \to 0\%^+} g_{cal} = 0.5000$.
  - Continuous at $r_{cal} = +25\%$: $\lim_{r_{cal} \to +25\%^-} g_{cal} = \lim_{r_{cal} \to +25\%^+} g_{cal} = 1.0000$.
- **Monotonicity:** Monotonic non-decreasing across all $r_{cal}$ ($\frac{dg}{dr} = 0.020$ on $[-25\%, +25\%]$).
- *Interpolation Example:* A 12.5% calorie reduction yields $g_{cal} = 0.50 + 0.50 \times (12.5 / 25) = 0.7500$.

##### 2. Goal: `high_protein`
Evaluated based on **protein density per 100 kcal**:
$$D_P = \left(\frac{\text{protein\_g}}{\text{calories\_kcal}}\right) \times 100$$

Let $r_P = \left(\frac{D_P(B) - D_P(A)}{D_P(A)}\right) \times 100$ be the relative percentage change in protein density over positive baseline $D_P(A) > 0$.
$$g_{protein}(A, B) = \begin{cases}
\text{clamp}\left(0.50 + 0.50 \times \left(\frac{r_P}{50\%}\right),\, 0.50,\, 1.00\right) & \text{if } r_P \ge 0\% \\
\text{clamp}\left(0.50 + 0.50 \times \left(\frac{r_P}{30\%}\right),\, 0.00,\, 0.50\right) & \text{if } r_P < 0\%
\end{cases}$$
- **Continuity Verification:**
  - Left limit at $r_P \to 0^-$: $0.5000$. Right limit at $r_P \to 0^+$: $0.5000$. Value at $0$: $0.5000$.
  - At $r_P = +50\%$: $1.0000$. At $r_P = -30\%$: $0.0000$. Continuous at all breakpoints.
- **Monotonicity:** Monotonic non-decreasing across all $r_P$.

##### 3. Goal: `low_sodium` (Redesigned Continuous Formulation)
Formulated as a continuous relative percentage reduction function with respect to the user's base dish over $\text{sod}_A > 0$:

Let $r_{sod} = -\left(\frac{\text{sod}_B - \text{sod}_A}{\text{sod}_A}\right) \times 100$ be the percentage reduction in sodium per 100g.
$$g_{sodium}(A, B) = \begin{cases}
1.0000 & \text{if } r_{sod} \ge +30\% \\
0.50 + 0.50 \times \left(\frac{r_{sod}}{30\%}\right) & \text{if } 0\% \le r_{sod} < +30\% \\
0.50 + 0.50 \times \left(\frac{r_{sod}}{50\%}\right) & \text{if } -50\% < r_{sod} < 0\% \\
0.0000 & \text{if } r_{sod} \le -50\%
\end{cases}$$
- **Continuity Verification:**
  - Left limit at $r_{sod} \to 0^-$: $0.5000$. Right limit at $r_{sod} \to 0^+$: $0.5000$. Value at $0$: $0.5000$.
  - Left limit at $r_{sod} \to +30\%^-$: $1.0000$. Value for $r_{sod} \ge +30\%$: $1.0000$.
  - Right limit at $r_{sod} \to -50\%^+$: $0.0000$. Value for $r_{sod} \le -50\%$: $0.0000$.
  - Continuous at all breakpoints; eliminates previous $0.40$ jump discontinuity.
- **Monotonicity:** Monotonic non-decreasing across all $r_{sod}$.

##### 4. Goal: `low_saturated_fat` (Redesigned Continuous Formulation)
Let $r_{sat} = -\left(\frac{\text{sat}_B - \text{sat}_A}{\text{sat}_A}\right) \times 100$ be the percentage reduction in saturated fat per 100g over $\text{sat}_A > 0$:
$$g_{sat\_fat}(A, B) = \begin{cases}
1.0000 & \text{if } r_{sat} \ge +40\% \\
0.50 + 0.50 \times \left(\frac{r_{sat}}{40\%}\right) & \text{if } -40\% < r_{sat} < +40\% \\
0.0000 & \text{if } r_{sat} \le -40\%
\end{cases}$$
- **Continuity Verification:**
  - At $r_{sat} = 0\%$: $0.5000$.
  - At $r_{sat} = +40\%$: $1.0000$. At $r_{sat} = -40\%$: $0.0000$.
  - Continuous at all breakpoints.
- **Monotonicity:** Monotonic non-decreasing across all $r_{sat}$.

##### 5. Goal: `high_fiber` (Redesigned Continuous Formulation)
Let $r_{fib} = \left(\frac{\text{fib}_B - \text{fib}_A}{\text{fib}_A}\right) \times 100$ be the relative percentage increase in fiber per 100g over $\text{fib}_A > 0$:
$$g_{fiber}(A, B) = \begin{cases}
1.0000 & \text{if } r_{fib} \ge +50\% \\
0.50 + 0.50 \times \left(\frac{r_{fib}}{50\%}\right) & \text{if } -50\% < r_{fib} < +50\% \\
0.0000 & \text{if } r_{fib} \le -50\%
\end{cases}$$
- **Continuity Verification:**
  - At $r_{fib} = 0\%$: $0.5000$.
  - At $r_{fib} = +50\%$: $1.0000$. At $r_{fib} = -50\%$: $0.0000$.
  - Continuous at all breakpoints.
- **Monotonicity:** Monotonic non-decreasing across all $r_{fib}$.

---

### 6.3 Nutritional Threshold Sources and Measurement Basis

| Wellness Goal | Applicable Regulatory Reference (FDA 21 CFR) | Regulatory Basis | FoodVision AI Scoring Basis | Classification |
| :--- | :--- | :--- | :--- | :--- |
| **`low_sodium`** | FDA 21 CFR 101.61(b)(4) & (5): $\le 140\,\text{mg}$ sodium per RACC (or per 100g for meal products). | Regulatory serving-based standard | **Continuous relative reduction:** $\ge 30\%$ reduction earns $1.00$; unchanged earns $0.50$; $\ge 50\%$ increase earns $0.00$. Zero-baseline evaluates absolute concentration against $140\,\text{mg}$ reference. | FoodVision relative continuous equation informed by regulatory benchmark |
| **`low_saturated_fat`**| FDA 21 CFR 101.62(c)(2): $\le 1.0\,\text{g}$ saturated fat per RACC and $\le 15\%$ calories from saturated fat. | Regulatory serving-based standard | **Continuous relative reduction:** $\ge 40\%$ reduction earns $1.00$; unchanged earns $0.50$; $\ge 40\%$ increase earns $0.00$. Zero-baseline evaluates against $2.0\,\text{g}$ scale. | FoodVision relative continuous equation informed by regulatory benchmark |
| **`high_fiber`** | FDA 21 CFR 101.54(b): $\ge 20\%$ Daily Value ($5.6\,\text{g}$ per RACC based on $28\,\text{g}$ DV); "good source" is $10–19\%$ DV ($2.8–5.5\,\text{g}$). | Regulatory serving-based standard | **Continuous relative increase:** $\ge 50\%$ increase earns $1.00$; unchanged earns $0.50$; $\ge 50\%$ decrease earns $0.00$. Zero-baseline evaluates against $2.5\,\text{g}$ scale. | FoodVision relative continuous equation informed by regulatory benchmark |
| **`calorie_reduction`**| Non-regulatory wellness target | Not defined as a single universal FDA standard | **Continuous relative reduction:** $\ge 25\%$ reduction earns $1.00$; unchanged earns $0.50$; $\ge 25\%$ increase earns $0.00$. | User-configurable wellness target |
| **`high_protein`** | FDA 21 CFR 101.54(b) defines "high" as $\ge 20\%$ DV ($10\,\text{g}$ per RACC based on $50\,\text{g}$ DV). | Regulatory serving-based standard | **Continuous relative protein density increase:** $\ge 50\%$ increase in $g/\text{100 kcal}$ earns $1.00$; unchanged earns $0.50$; $\ge 30\%$ decrease earns $0.00$. | FoodVision relative density equation |

---

### 6.4 Complete Edge-Case Matrix: Zero-Baselines, Zero-Calories & Missing Values

> [!NOTE]
> **DOMAIN CONTINUITY DISCLOSURE:** The relative percentage-change functions $g_k(r_X)$ are mathematically continuous over their ordinary positive-baseline domain ($A > 0$). When a base measurement is zero ($A = 0$), relative percentage change is mathematically undefined (division by zero); such edge cases are governed by the explicitly specified boundary policies below.

| Edge Case Scenario | Mathematical Condition | System Evaluation Policy | Operational Status | Handling & Exact Formula |
| :--- | :--- | :--- | :--- | :--- |
| **Zero Base Calories** | $A_{cal} = 0\,\text{kcal}$ | Division by zero in relative reduction equation. | **Computable** | If $B_{cal} = 0 \implies g_{cal} = 0.50$. If $B_{cal} > 0 \implies g_{cal} = 0.00$. |
| **Zero Candidate Calories** | $B_{cal} = 0\,\text{kcal}$ | Numerator in reduction formula equals $-A_{cal}$. | **Computable** | $r_{cal} = +100\% \ge 25\% \implies g_{cal} = 1.0000$. |
| **Zero Base Protein ($A_P = 0, A_{cal} > 0$)** | $D_P(A) = 0\,\text{g}/100\,\text{kcal}$ | Base dish has 0g protein. Division by zero in $r_P$. | **Computable** | If $D_P(B) = 0 \implies g_P = 0.50$. If $D_P(B) > 0 \implies g_P = \text{clamp}(0.50 + 0.50(D_P(B)/5.0), 0.50, 1.00)$. |
| **Non-Caloric Base in Protein Density** | $A_{cal} = 0\,\text{kcal}$ | Protein density $D_P(A)$ is mathematically undefined ($\frac{0}{0}$). | **Unevaluable $\implies g = \text{null}$** | Candidate omitted from `high_protein` ranking. Audit reason: `"Non-caloric base has undefined protein density"`. |
| **Non-Caloric Candidate in Protein Density**| $B_{cal} = 0\,\text{kcal}$ | Protein density $D_P(B)$ is mathematically undefined ($\frac{0}{0}$). | **Unevaluable $\implies g = \text{null}$** | Candidate omitted from `high_protein` ranking. Audit reason: `"Non-caloric candidate has undefined protein density"`. |
| **Both Foods Non-Caloric** | $A_{cal} = 0 \land B_{cal} = 0$ | Both protein densities undefined. | **Unevaluable $\implies g = \text{null}$** | Candidate omitted from `high_protein` ranking. Audit reason: `"Both foods non-caloric"`. |
| **Zero Base Sodium** | $A_{sod} = 0\,\text{mg}$ | Base dish has 0mg sodium. Division by zero in $r_{sod}$. | **Computable** | If $B_{sod} = 0 \implies g_{sod} = 0.50$. If $B_{sod} > 0 \implies g_{sod} = \text{clamp}(0.50 - 0.50(B_{sod}/140), 0.00, 0.50)$. |
| **Zero Base Saturated Fat** | $A_{sat} = 0\,\text{g}$ | Base dish has 0g sat fat. Division by zero in $r_{sat}$. | **Computable** | If $B_{sat} = 0 \implies g_{sat} = 0.50$. If $B_{sat} > 0 \implies g_{sat} = \text{clamp}(0.50 - 0.50(B_{sat}/2.0), 0.00, 0.50)$. |
| **Zero Base Fiber** | $A_{fib} = 0\,\text{g}$ | Base dish has 0g fiber (e.g. Steak). Division by zero in $r_{fib}$. | **Computable** | If $B_{fib} = 0 \implies g_{fib} = 0.50$. If $B_{fib} > 0 \implies g_{fib} = \text{clamp}(0.50 + 0.50(B_{fib}/2.5), 0.50, 1.00)$. |
| **Missing Base Measurement** | $A_X = \text{null}$ | Base dish missing laboratory assay for active goal. | **Unevaluable $\rightarrow$ Omitted** | $g_X(A,B) = \text{null}$. System cannot evaluate directional progress; candidate is omitted with audit log `"Base dish unassayed for target nutrient"`. |
| **Missing Candidate Measurement**| $B_X = \text{null}$ | Candidate missing laboratory assay for active goal. | **Unevaluable $\rightarrow$ Omitted** | $g_X(A,B) = \text{null}$. Candidate excluded from recommendation pool for this query. Never coerce null to zero or assign fabricated score. |
| **Multi-Goal Missing Measurement**| $\exists k \in K_{goals} : g_k = \text{null}$ | Candidate has valid data for some active goals but missing for at least one active goal. | **Rejected from Multi-Goal Ranking** | Candidate is disqualified from ranked recommendations for that query. Ensures every recommended food is verified for all active goals. |

---

## 7. Deterministic Culinary Compatibility ($C$) & User Preference ($P$)

### 7.1 Deterministic Culinary Role Taxonomy

Every dish in the FoodVision AI catalog is assigned an explicit primary and secondary role:

| Food Key | Display Name | Primary Category | Specific Primary Role | Secondary Role | Compatible Adjacent Roles | Cross-Slot Roles | Incompatible Roles |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `pizza` | Cheese Pizza | `entree` | `entree_baked` | `snack_appetizer` | `entree_meat`, `entree_sandwich`, `entree_poultry`, `entree_seafood` | `side_finger_food`, `salad` | `dessert_frozen`, `dessert_baked` |
| `apple_pie` | Apple Pie | `dessert` | `dessert_baked` | `sweet_treat` | `dessert_frozen` | None | All non-dessert roles |
| `french_fries`| French Fries | `side` | `side_finger_food` | `snack_appetizer` | `appetizer_legume`, `pastry_snack`, `patty_legume`, `side_finger_food` | `salad` | `dessert_frozen`, `dessert_baked` |
| `hamburger` | Hamburger | `entree` | `entree_sandwich` | `handheld_patty` | `entree_meat`, `patty_legume`, `entree_baked`, `entree_poultry`, `entree_seafood` | `salad` | `dessert_frozen`, `dessert_baked` |
| `caesar_salad`| Caesar Salad | `salad` | `salad_greens` | `side_accompaniment` | `side_finger_food`, `appetizer_legume` | `entree_meat`, `entree_poultry`, `entree_baked`, `entree_sandwich`, `entree_seafood` | `dessert_frozen`, `dessert_baked` |
| `steak` | Beef Steak | `entree` | `entree_meat` | `center_plate_protein`| `entree_poultry`, `entree_seafood`, `entree_sandwich`, `entree_baked` | `salad` | `dessert_frozen`, `dessert_baked` |
| `sushi` | Sushi (California Roll) | `entree` | `entree_seafood` | `snack_appetizer` | `entree_meat`, `entree_poultry`, `entree_baked`, `entree_sandwich` | `appetizer_legume`, `salad` | `dessert_frozen`, `dessert_baked` |
| `chicken_curry`| Chicken Curry | `entree` | `entree_poultry` | `stew_curry` | `entree_meat`, `entree_seafood`, `entree_baked`, `entree_sandwich` | `salad` | `dessert_frozen`, `dessert_baked` |
| `ice_cream` | Vanilla Ice Cream | `dessert` | `dessert_frozen` | `sweet_treat` | `dessert_baked` | None | All non-dessert roles |
| `samosa` | Samosa | `snack_appetizer` | `pastry_snack` | `side_finger_food` | `patty_legume`, `appetizer_legume`, `side_finger_food`, `snack_appetizer` | `entree_baked`, `salad` | `dessert_frozen`, `dessert_baked` |
| `falafel` | Falafel | `snack_appetizer` | `patty_legume` | `entree_sandwich` | `pastry_snack`, `appetizer_legume`, `side_finger_food`, `entree_sandwich`, `snack_appetizer`| `salad` | `dessert_frozen`, `dessert_baked` |
| `edamame` | Edamame | `side` | `side_finger_food` | `appetizer_legume` | `side_finger_food`, `snack_appetizer`, `patty_legume` | `salad` | `dessert_frozen`, `dessert_baked` |

#### Deterministic Compatibility Rules
1. **Self-Substitution Prohibited:** If $A = B \implies C(A, B) = \text{Excluded (—)}$.
2. **Identical Functional Role ($C = 1.00$):** Both foods share the same Primary Category:
   - `entree_*` $\leftrightarrow$ `entree_*` ($1.00$)
   - `side_*` $\leftrightarrow$ `side_*` ($1.00$)
   - `snack_appetizer` $\leftrightarrow$ `snack_appetizer` ($1.00$)
   - `dessert_*` $\leftrightarrow$ `dessert_*` ($1.00$)
3. **Compatible Adjacent Roles ($C = 0.75$):**
   - `side` $\leftrightarrow$ `snack_appetizer` (e.g. French Fries $\leftrightarrow$ Samosa, Edamame $\leftrightarrow$ Falafel).
   - `entree_sandwich` $\leftrightarrow$ `falafel` (Burger to legume patty component).
   - `salad` $\leftrightarrow$ `side` (Caesar salad to side accompaniment).
4. **Cross-Slot Accompaniment ($C = 0.40$):**
   - `entree` $\leftrightarrow$ `salad` (Entree replaced by hearty salad).
   - `pizza` or `sushi` $\leftrightarrow$ `snack_appetizer` (Casual finger food crossover).
   - `salad` $\leftrightarrow$ `snack_appetizer`.
5. **Incoherent Meal Role ($C = 0.00$):**
   - `dessert` $\leftrightarrow$ all non-desserts ($0.00$).
   - `entree` (meat/poultry/sandwich) $\leftrightarrow$ distant sides ($0.00$).

---

### 7.2 Explicit 12 × 12 Culinary Compatibility Matrix

The complete, deterministic, and symmetric $12 \times 12$ compatibility matrix covering all 144 ordered pairs is documented below:

| Base Dish (Row) \ Candidate (Col) | `pizza` | `apple_pie` | `french_fries` | `hamburger` | `caesar_salad` | `steak` | `sushi` | `chicken_curry` | `ice_cream` | `samosa` | `falafel` | `edamame` |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **`pizza`** | — | 0.00 | 0.00 | 1.00 | 0.40 | 1.00 | 1.00 | 1.00 | 0.00 | 0.40 | 0.40 | 0.00 |
| **`apple_pie`** | 0.00 | — | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 1.00 | 0.00 | 0.00 | 0.00 |
| **`french_fries`** | 0.00 | 0.00 | — | 0.00 | 0.75 | 0.00 | 0.00 | 0.00 | 0.00 | 0.75 | 0.75 | 1.00 |
| **`hamburger`** | 1.00 | 0.00 | 0.00 | — | 0.40 | 1.00 | 1.00 | 1.00 | 0.00 | 0.00 | 0.75 | 0.00 |
| **`caesar_salad`** | 0.40 | 0.00 | 0.75 | 0.40 | — | 0.40 | 0.40 | 0.40 | 0.00 | 0.40 | 0.40 | 0.75 |
| **`steak`** | 1.00 | 0.00 | 0.00 | 1.00 | 0.40 | — | 1.00 | 1.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| **`sushi`** | 1.00 | 0.00 | 0.00 | 1.00 | 0.40 | 1.00 | — | 1.00 | 0.00 | 0.40 | 0.40 | 0.00 |
| **`chicken_curry`** | 1.00 | 0.00 | 0.00 | 1.00 | 0.40 | 1.00 | 1.00 | — | 0.00 | 0.00 | 0.00 | 0.00 |
| **`ice_cream`** | 0.00 | 1.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | — | 0.00 | 0.00 | 0.00 |
| **`samosa`** | 0.40 | 0.00 | 0.75 | 0.00 | 0.40 | 0.00 | 0.40 | 0.00 | 0.00 | — | 1.00 | 0.75 |
| **`falafel`** | 0.40 | 0.00 | 0.75 | 0.75 | 0.40 | 0.00 | 0.40 | 0.00 | 0.00 | 1.00 | — | 0.75 |
| **`edamame`** | 0.00 | 0.00 | 1.00 | 0.00 | 0.75 | 0.00 | 0.00 | 0.00 | 0.00 | 0.75 | 0.75 | — |

*Matrix Properties:* Completely symmetric ($C(A, B) = C(B, A)$ for all pairs); diagonal self-substitution is excluded (`—`).

---

### 7.3 Deterministic User Preference Alignment $P(A, B)$

#### Exact Data Representation
Preferences are transmitted as a stateless payload originating from the user's browser `localStorage`:
```json
{
  "preferred_categories": ["Legumes & Appetizers", "Seafood & Rice Dishes"],
  "preferred_cuisines": ["Mediterranean", "Japanese"],
  "excluded_food_keys": ["mushrooms", "pork"]
}
```

#### Deterministic Scoring Execution
1. **Exclusion Check (Stage 1):** If candidate $B$'s `food_key` is in `excluded_food_keys`, $E = 0$ (candidate is dropped).
2. **Eligible Evaluation (Stage 2):**
   - Evaluate category match: $\text{match}_{cat} = 1$ if $B.\text{category} \in \text{preferred\_categories}$, else $0$.
   - Evaluate cuisine match: $\text{match}_{cui} = 1$ if $B.\text{cuisine} \in \text{preferred\_cuisines}$, else $0$.
   - If $\text{match}_{cat} == 1$ OR $\text{match}_{cui} == 1$:
     Candidate has an explicit affinity $\implies P(A, B) = \mathbf{1.00}$.
   - If neither matches, or if preference arrays are empty / absent:
     Candidate receives the neutral baseline $\implies P(A, B) = \mathbf{0.70}$.
3. **Clamping & Non-Compounding:** If a candidate matches *both* category and cuisine, $P(A, B)$ is capped at $\mathbf{1.00}$ (no compounding).

---

## 8. Complete 12-Dish Dietary Evidence Matrix

Every dietary attribute has been audited against USDA FoodData Central records and canonical recipe formulations:

| Food Key | Display Name | Food ID | FDC ID | Vegan | Vegetarian | Dairy-Free | Gluten-Free | Common Allergens | Evidence Status | Relevant Ingredient Evidence & Audit Rationale |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :--- | :--- | :--- |
| `pizza` | Cheese Pizza | `usda_fdc_170419_pizza` | 170419 | `false` | `null` | `false` | `false` | milk, wheat | `recipe_dependent` | Enriched wheat flour, tomato sauce, mozzarella cheese. Contains dairy and gluten. Cheese enzyme origin (animal rennet vs microbial) is unverified in FDC 170419; vegetarian is strictly recipe-dependent (`null`). |
| `apple_pie` | Apple Pie | `usda_fdc_172081_apple_pie` | 172081 | `null` | `true` | `null` | `false` | wheat | `recipe_dependent` | Apples, enriched wheat flour, sugar, water, salt, spices. Pastry shortening varies by baker (vegetable shortening vs dairy butter vs lard); vegan and dairy-free remain unverified (`null`). Lacto-ovo vegetarian canonical profile. |
| `french_fries`| French Fries | `usda_fdc_170108_french_fries` | 170108 | `null` | `true` | `true` | `null` | wheat (cross-contact) | `recipe_dependent` | Potatoes, vegetable oil, salt. Dairy-free. Par-frying in shared oil or animal tallow in fast food prevents verified vegan status (`null`). Commercial wheat starch dusting and shared fryers prevent verified gluten-free status (`null`). |
| `hamburger` | Hamburger | `usda_fdc_170001_hamburger` | 170001 | `false` | `false` | `null` | `false` | wheat, sesame | `verified_canonical` | Ground beef patty, enriched wheat bun, lettuce, tomato. Animal meat excludes vegan and vegetarian. Buns frequently contain dairy whey/milk solids; dairy-free is recipe-dependent (`null`). |
| `caesar_salad`| Caesar Salad | `usda_fdc_172288_caesar_salad`| 172288 | `false` | `false` | `false` | `false` | milk, eggs, fish, wheat | `verified_canonical` | Romaine lettuce, Caesar dressing (oil, egg yolk, anchovy paste, parmesan cheese, lemon juice, garlic), shaved parmesan cheese, wheat croutons. Anchovies exclude vegetarian; parmesan and croutons introduce dairy, eggs, and wheat. |
| `steak` | Beef Steak | `usda_fdc_170304_steak` | 170304 | `false` | `false` | `true` | `true` | None | `verified_canonical` | 100% Beef strip loin, salt, pepper. Plain broiled cut contains no dairy, wheat, or plant ingredients. Animal meat excludes vegan and vegetarian. |
| `sushi` | Sushi (California Roll) | `usda_fdc_1102682_sushi` | 1102682 | `false` | `false` | `true` | `false` | fish, eggs, wheat, soy | `verified_canonical` | Seasoned sushi rice, nori seaweed, avocado, cucumber, imitation crab (surimi fish, egg white, wheat starch), mayonnaise. Contains fish and eggs; wheat starch in surimi and brewed soy sauce exclude gluten-free. |
| `chicken_curry`| Chicken Curry | `usda_fdc_1101965_chicken_curry`| 1101965 | `false` | `false` | `null` | `true` | milk (possible) | `recipe_dependent` | Chicken, onion, tomato, garlic, ginger, spices, oil. Naturally gluten-free. Use of dairy ghee or cream vs. coconut milk varies by regional tradition; dairy-free remains unverified (`null`). |
| `ice_cream` | Vanilla Ice Cream | `usda_fdc_167575_ice_cream` | 167575 | `false` | `true` | `false` | `true` | milk, eggs (custard) | `verified_canonical` | Cream, milk, sugar, vanilla extract. Pure dairy composition excludes vegan and dairy-free; verified lacto-ovo vegetarian (no gelatin reported in FDC 167575); naturally gluten-free canonical profile. |
| `samosa` | Samosa | `usda_fdc_1102026_samosa` | 1102026 | `null` | `true` | `null` | `false` | wheat | `recipe_dependent` | Enriched wheat flour (maida), potatoes, peas, spices, oil. Traditional aloo samosa is 100% vegetarian. Pastry dough is sometimes prepared with dairy ghee or brushed with milk; vegan and dairy-free remain unverified (`null`). |
| `falafel` | Falafel | `usda_fdc_170588_falafel` | 170588 | `true` | `true` | `true` | `null` | None | `canonical_basis` | Dried chickpeas, onion, garlic, parsley, cilantro, cumin, coriander, salt, vegetable oil. Canonical Middle Eastern recipe is 100% plant-based and dairy-free. Commercial preparations frequently add wheat flour binder or share fryers; gluten-free is recipe-dependent (`null`). |
| `edamame` | Edamame | `usda_fdc_168411_edamame` | 168411 | `true` | `true` | `true` | `true` | soy | `verified_authoritative` | 100% Whole young immature soybeans in pod, water, sea salt. Pure steamed legume with zero animal, dairy, or wheat additives. Verified compliant across all four lifestyle categories. |

---

## 9. Scoring Input Transparency & Data Completeness vs. Scoring Dimensions

| Metric Name | Nutrients Evaluated | Purpose & Interpretation | Mathematical Role |
| :--- | :--- | :--- | :--- |
| **Data Completeness** | **14 Core Nutrients**<br>(Energy, Protein, Carbs, Fat, Fiber, Sodium, Potassium, Calcium, Iron, Magnesium, Vit A, Vit C, Cholesterol, Sat. Fat) | Measures empirical laboratory reporting coverage in authoritative databases. Communicates reference data depth, **not** algorithm prediction accuracy. | Modulates UI Completeness Badges:<br>• `HIGH` ($\ge 90\%$)<br>• `MODERATE` ($70–89\%$)<br>• `LIMITED` ($< 70\%$) |
| **Nutritional Similarity ($N$)** | **3 Macronutrients**<br>(Protein, Carbohydrates, Total Fat per 100g) | Measures physical macronutrient profile proximity in Euclidean space. | Direct input to composite score: $0.30 \times N(A, B)$ |
| **Wellness Goals ($G$)** | **1 to 2 Target Nutrients per Active Goal**<br>(e.g. Energy for calories, Protein/Energy for protein, Sodium, Sat. Fat, Fiber) | Evaluates continuous directional progress toward user-selected health objectives. | Direct input to composite score: $0.30 \times G(A, B)$ |

---

## 10. Allergen Safety Limitations & Disclaimers

> [!CAUTION]
> **ALLERGEN & CLINICAL SAFETY NOTICE:** FoodVision AI does not provide medical, allergy, or clinical nutrition advice. Optical food classification cannot detect hidden recipe ingredients or allergen cross-contact. Individuals with food allergies, sensitivities, or celiac disease must never rely on FoodVision AI to determine food safety. Always verify ingredients directly with the food preparer or manufacturer.

---

## 11. Standardized Nutritional Comparison Methodology

For any nutrient $X$:

$$\Delta(X) = B(X) - A(X)$$

$$\%\Delta(X) = \begin{cases}
\left(\frac{B(X) - A(X)}{A(X)}\right) \times 100 & \text{if } A(X) > 0 \\
\text{undefined (suppressed in UI)} & \text{if } A(X) = 0 \\
\text{uncomparable} & \text{if } A(X) = \text{null or } B(X) = \text{null}
\end{cases}$$

---

## 12. Independent Mathematical Verification of Five Core Test Pairs

All calculations below were independently executed against `backend/data/nutrition_reference.json` using full floating-point precision with the corrected continuous functions and Section 7.2 compatibility matrix values:

### 12.1 Pair 1: French Fries $\rightarrow$ Edamame (Side / Snack Replacement)

- **Base Dish A:** `french_fries` ($312\,\text{kcal}$, $3.43\,\text{g}$ protein, $41.44\,\text{g}$ carbs, $14.73\,\text{g}$ fat per 100g)
- **Alternative Dish B:** `edamame` ($121\,\text{kcal}$, $11.91\,\text{g}$ protein, $8.91\,\text{g}$ carbs, $5.20\,\text{g}$ fat per 100g)
- **Culinary Compatibility ($C$):** $\mathbf{1.00}$ (Both primary `side_finger_food` in Section 7.2) | **Preference ($P$):** $0.70$
- **Active Wellness Goals:** `calorie_reduction`, `high_protein`

| Metric | Base: French Fries | Alternative: Edamame | Absolute Delta $\Delta$ | Percentage Delta $\%\Delta$ |
| :--- | :--- | :--- | :--- | :--- |
| **Energy** | $312.00\,\text{kcal}$ | $121.00\,\text{kcal}$ | $-191.00\,\text{kcal}$ | **$-61.2\%$** |
| **Protein** | $3.43\,\text{g}$ | $11.91\,\text{g}$ | $+8.48\,\text{g}$ | **$+247.2\%$** |
| **Carbohydrates** | $41.44\,\text{g}$ | $8.91\,\text{g}$ | $-32.53\,\text{g}$ | **$-78.5\%$** |
| **Total Fat** | $14.73\,\text{g}$ | $5.20\,\text{g}$ | $-9.53\,\text{g}$ | **$-64.7\%$** |
| **Dietary Fiber** | $3.80\,\text{g}$ | $5.20\,\text{g}$ | $+1.40\,\text{g}$ | **$+36.8\%$** |
| **Sodium** | $210.00\,\text{mg}$ | $250.00\,\text{mg}$ | $+40.00\,\text{mg}$ | **$+19.0\%$** |
| **Saturated Fat** | $2.34\,\text{g}$ | $0.62\,\text{g}$ | $-1.72\,\text{g}$ | **$-73.5\%$** |
| **Cholesterol** | $0.00\,\text{mg}$ | $0.00\,\text{mg}$ | $+0.00\,\text{mg}$ | **N/A ($A=0$)** |

- **Protein Density Verification (per 100 kcal):**
  - French Fries: $(3.43 / 312) \times 100 = 1.0994\,\text{g} / 100\,\text{kcal}$
  - Edamame: $(11.91 / 121) \times 100 = 9.8430\,\text{g} / 100\,\text{kcal}$
  - Relative Percentage Difference: $\left(\frac{9.8430 - 1.0994}{1.0994}\right) \times 100 = \mathbf{+795.34\%}$
- **Macronutrient Distance & Similarity:** $d_{macro} = 3.4872 \implies N = \exp(-0.5 \times 3.4872) = \mathbf{0.1749}$.
- **Continuous Goal Scores:** $g_{cal} = 1.0000$ ($r_{cal} = +61.22\% \ge 25\%$), $g_{protein} = 1.0000$ ($r_P = +795.34\% \ge 50\%$). Aggregate $G = \mathbf{1.0000}$.
- **Composite Recommendation Score ($S$):**
  $$S = 100 \times \left( 0.30(0.1749) + 0.25(1.00) + 0.30(1.0000) + 0.15(0.70) \right)$$
  $$S = 100 \times \left( 0.052466 + 0.2500 + 0.3000 + 0.1050 \right) = 70.7466 \rightarrow \mathbf{70.7} \text{ / } 100$$
- **Nutritional Trade-Offs Disclosed:** Edamame contains $+19.0\%$ higher sodium per 100g ($250\,\text{mg}$ vs $210\,\text{mg}$).

---

### 12.2 Pair 2: Samosa $\rightarrow$ Falafel (Savory Appetizer Replacement)

- **Base Dish A:** `samosa` ($262\,\text{kcal}$, $4.40\,\text{g}$ protein, $27.90\,\text{g}$ carbs, $14.80\,\text{g}$ fat per 100g)
- **Alternative Dish B:** `falafel` ($333\,\text{kcal}$, $13.31\,\text{g}$ protein, $31.84\,\text{g}$ carbs, $17.80\,\text{g}$ fat per 100g)
- **Culinary Compatibility ($C$):** $\mathbf{1.00}$ (Both primary `snack_appetizer` in Section 7.2) | **Preference ($P$):** $0.70$
- **Active Wellness Goals:** `high_protein`, `high_fiber`

| Metric | Base: Samosa | Alternative: Falafel | Absolute Delta $\Delta$ | Percentage Delta $\%\Delta$ |
| :--- | :--- | :--- | :--- | :--- |
| **Energy** | $262.00\,\text{kcal}$ | $333.00\,\text{kcal}$ | $+71.00\,\text{kcal}$ | **$+27.1\%$** |
| **Protein** | $4.40\,\text{g}$ | $13.31\,\text{g}$ | $+8.91\,\text{g}$ | **$+202.5\%$** |
| **Dietary Fiber** | $3.10\,\text{g}$ | $4.80\,\text{g}$ | $+1.70\,\text{g}$ | **$+54.8\%$** |
| **Sodium** | $395.00\,\text{mg}$ | $294.00\,\text{mg}$ | $-101.00\,\text{mg}$ | **$-25.6\%$** |
| **Saturated Fat** | $2.10\,\text{g}$ | $2.30\,\text{g}$ | $+0.20\,\text{g}$ | **$+9.5\%$** |

- **Protein Density (per 100 kcal):** Samosa = $1.6794\,\text{g}$, Falafel = $3.9970\,\text{g}$ ($\mathbf{+138.00\%}$).
- **Distance & Similarity:** $d_{macro} = 1.4760 \implies N = \exp(-0.5 \times 1.4760) = \mathbf{0.4781}$.
- **Continuous Goal Scores:** $g_{protein} = 1.0000$ ($r_P = +138.00\% \ge 50\%$), $g_{fiber} = 1.0000$ ($r_{fib} = +54.84\% \ge 50\%$). Aggregate $G = \mathbf{1.0000}$.
- **Composite Recommendation Score ($S$):**
  $$S = 100 \times \left( 0.30(0.4781) + 0.25(1.00) + 0.30(1.0000) + 0.15(0.70) \right)$$
  $$S = 100 \times \left( 0.143421 + 0.2500 + 0.3000 + 0.1050 \right) = 79.8421 \rightarrow \mathbf{79.8} \text{ / } 100$$
- **Nutritional Trade-Offs Disclosed:** Falafel has $+27.1\%$ higher caloric density and $+20.3\%$ higher total fat. Disqualified from calorie reduction.

---

### 12.3 Pair 3: Beef Steak $\rightarrow$ Sushi (Entree Replacement)

- **Base Dish A:** `steak` ($217\,\text{kcal}$, $26.11\,\text{g}$ protein, $0.00\,\text{g}$ carbs, $11.75\,\text{g}$ fat per 100g)
- **Alternative Dish B:** `sushi` ($147\,\text{kcal}$, $3.58\,\text{g}$ protein, $24.70\,\text{g}$ carbs, $3.60\,\text{g}$ fat per 100g)
- **Culinary Compatibility ($C$):** $\mathbf{1.00}$ (Both primary `entree_*` in Section 7.2) | **Preference ($P$):** $0.70$
- **Active Wellness Goals:** `low_saturated_fat`, `calorie_reduction`

| Metric | Base: Beef Steak | Alternative: Sushi | Absolute Delta $\Delta$ | Percentage Delta $\%\Delta$ |
| :--- | :--- | :--- | :--- | :--- |
| **Energy** | $217.00\,\text{kcal}$ | $147.00\,\text{kcal}$ | $-70.00\,\text{kcal}$ | **$-32.3\%$** |
| **Protein** | $26.11\,\text{g}$ | $3.58\,\text{g}$ | $-22.53\,\text{g}$ | **$-86.3\%$** |
| **Saturated Fat** | $4.88\,\text{g}$ | $0.54\,\text{g}$ | $-4.34\,\text{g}$ | **$-88.9\%$** |
| **Cholesterol** | $78.00\,\text{mg}$ | $6.00\,\text{mg}$ | $-72.00\,\text{mg}$ | **$-92.3\%$** |
| **Sodium** | $56.00\,\text{mg}$ | $367.00\,\text{mg}$ | $+311.00\,\text{mg}$ | **$+555.4\%$** |

- **Protein Density (per 100 kcal):** Steak = $12.0323\,\text{g}$, Sushi = $2.4354\,\text{g}$ ($\mathbf{-79.76\%}$).
- **Distance & Similarity:** $d_{macro} = 4.1546 \implies N = \exp(-0.5 \times 4.1546) = \mathbf{0.1253}$.
- **Continuous Goal Scores:** $g_{sat\_fat} = 1.0000$ ($r_{sat} = +88.93\% \ge 40\%$), $g_{cal} = 1.0000$ ($r_{cal} = +32.26\% \ge 25\%$). Aggregate $G = \mathbf{1.0000}$.
- **Composite Recommendation Score ($S$):**
  $$S = 100 \times \left( 0.30(0.1253) + 0.25(1.00) + 0.30(1.0000) + 0.15(0.70) \right)$$
  $$S = 100 \times \left( 0.037581 + 0.2500 + 0.3000 + 0.1050 \right) = 69.2581 \rightarrow \mathbf{69.3} \text{ / } 100$$
- **Nutritional Trade-Offs Disclosed:** Sushi has $-86.3\%$ less protein and $+555.4\%$ higher sodium content ($367\,\text{mg}$ vs $56\,\text{mg}$).

---

### 12.4 Pair 4: Hamburger $\rightarrow$ Falafel (Patty / Sandwich Alternative)

- **Base Dish A:** `hamburger` ($254\,\text{kcal}$, $12.98\,\text{g}$ protein, $27.65\,\text{g}$ carbs, $10.15\,\text{g}$ fat per 100g)
- **Alternative Dish B:** `falafel` ($333\,\text{kcal}$, $13.31\,\text{g}$ protein, $31.84\,\text{g}$ carbs, $17.80\,\text{g}$ fat per 100g)
- **Culinary Compatibility ($C$):** $\mathbf{0.75}$ (`entree_sandwich` $\leftrightarrow$ `patty_legume` in Section 7.2) | **Preference ($P$):** $0.70$
- **Active Wellness Goals:** `high_fiber`, `low_sodium`

| Metric | Base: Hamburger | Alternative: Falafel | Absolute Delta $\Delta$ | Percentage Delta $\%\Delta$ |
| :--- | :--- | :--- | :--- | :--- |
| **Energy** | $254.00\,\text{kcal}$ | $333.00\,\text{kcal}$ | $+79.00\,\text{kcal}$ | **$+31.1\%$** |
| **Protein** | $12.98\,\text{g}$ | $13.31\,\text{g}$ | $+0.33\,\text{g}$ | **$+2.5\%$** |
| **Dietary Fiber** | $1.30\,\text{g}$ | $4.80\,\text{g}$ | $+3.50\,\text{g}$ | **$+269.2\%$** |
| **Sodium** | $458.00\,\text{mg}$ | $294.00\,\text{mg}$ | $-164.00\,\text{mg}$ | **$-35.8\%$** |
| **Cholesterol** | $27.00\,\text{mg}$ | $0.00\,\text{mg}$ | $-27.00\,\text{mg}$ | **$-100.0\%$** |

- **Protein Density (per 100 kcal):** Hamburger = $5.1102\,\text{g}$, Falafel = $3.9970\,\text{g}$ ($\mathbf{-21.78\%}$).
- **Distance & Similarity:** $d_{macro} = 1.7791 \implies N = \exp(-0.5 \times 1.7791) = \mathbf{0.4108}$.
- **Continuous Goal Scores:** $g_{fiber} = 1.0000$ ($r_{fib} = +269.23\% \ge 50\%$), $g_{sodium} = 1.0000$ ($r_{sod} = +35.81\% \ge 30\%$). Aggregate $G = \mathbf{1.0000}$.
- **Composite Recommendation Score ($S$):**
  $$S = 100 \times \left( 0.30(0.4108) + 0.25(0.75) + 0.30(1.0000) + 0.15(0.70) \right)$$
  $$S = 100 \times \left( 0.123252 + 0.1875 + 0.3000 + 0.1050 \right) = 71.5752 \rightarrow \mathbf{71.6} \text{ / } 100$$
- **Nutritional Trade-Offs Disclosed:** Total fat is $+75.4\%$ higher ($17.80\,\text{g}$ vs $10.15\,\text{g}$) and energy is $+31.1\%$ higher.

---

### 12.5 Pair 5: Vanilla Ice Cream $\rightarrow$ Apple Pie (Dessert Alternative)

- **Base Dish A:** `ice_cream` ($207\,\text{kcal}$, $3.52\,\text{g}$ protein, $23.60\,\text{g}$ carbs, $11.00\,\text{g}$ fat per 100g)
- **Alternative Dish B:** `apple_pie` ($237\,\text{kcal}$, $1.90\,\text{g}$ protein, $34.00\,\text{g}$ carbs, $10.70\,\text{g}$ fat per 100g)
- **Culinary Compatibility ($C$):** $\mathbf{1.00}$ (Both primary `dessert_*` in Section 7.2) | **Preference ($P$):** $0.70$
- **Active Wellness Goals:** `low_saturated_fat`

| Metric | Base: Ice Cream | Alternative: Apple Pie | Absolute Delta $\Delta$ | Percentage Delta $\%\Delta$ |
| :--- | :--- | :--- | :--- | :--- |
| **Energy** | $207.00\,\text{kcal}$ | $237.00\,\text{kcal}$ | $+30.00\,\text{kcal}$ | **$+14.5\%$** |
| **Saturated Fat** | $6.79\,\text{g}$ | $2.76\,\text{g}$ | $-4.03\,\text{g}$ | **$-59.4\%$** |
| **Cholesterol** | $44.00\,\text{mg}$ | $0.00\,\text{mg}$ | $-44.00\,\text{mg}$ | **$-100.0\%$** |
| **Sodium** | $80.00\,\text{mg}$ | $202.00\,\text{mg}$ | $+122.00\,\text{mg}$ | **$+152.5\%$** |

- **Protein Density (per 100 kcal):** Ice Cream = $1.7005\,\text{g}$, Apple Pie = $0.8017\,\text{g}$ ($\mathbf{-52.86\%}$).
- **Distance & Similarity:** $d_{macro} = 0.8156 \implies N = \exp(-0.5 \times 0.8156) = \mathbf{0.6651}$.
- **Continuous Goal Scores:** $g_{sat\_fat} = 1.0000$ ($r_{sat} = +59.35\% \ge 40\%$). Aggregate $G = \mathbf{1.0000}$.
- **Composite Recommendation Score ($S$):**
  $$S = 100 \times \left( 0.30(0.6651) + 0.25(1.00) + 0.30(1.0000) + 0.15(0.70) \right)$$
  $$S = 100 \times \left( 0.199537 + 0.2500 + 0.3000 + 0.1050 \right) = 85.4537 \rightarrow \mathbf{85.5} \text{ / } 100$$
- **Nutritional Trade-Offs Disclosed:** Apple pie has $+44.1\%$ higher carbohydrates and $+152.5\%$ higher sodium from pastry dough.

---

## 13. Summary Matrix of Audited Numerical Claims

| Base Food $A$ | Candidate Food $B$ | Macronutrient Distance $d_{macro}$ | Profile Similarity $N(A,B)$ | Active Goals Evaluated | Individual Goal Scores $g_k$ | Goal Alignment $G(A,B)$ | Role Compatibility $C(A,B)$ | Preference Score $P(A,B)$ | Final Composite Score $S(A,B)$ |
| :--- | :--- | :---: | :---: | :--- | :--- | :---: | :---: | :---: | :---: |
| **`french_fries`** | **`edamame`** | $3.4872$ | $0.1749$ | `calorie_reduction`<br>`high_protein` | $g_{cal} = 1.0000$<br>$g_{protein} = 1.0000$ | $1.0000$ | **$1.00$** | $0.70$ | **$70.7$ / $100$** |
| **`samosa`** | **`falafel`** | $1.4760$ | $0.4781$ | `high_protein`<br>`high_fiber` | $g_{protein} = 1.0000$<br>$g_{fiber} = 1.0000$ | $1.0000$ | **$1.00$** | $0.70$ | **$79.8$ / $100$** |
| **`steak`** | **`sushi`** | $4.1546$ | $0.1253$ | `low_saturated_fat`<br>`calorie_reduction` | $g_{sat\_fat} = 1.0000$<br>$g_{cal} = 1.0000$ | $1.0000$ | **$1.00$** | $0.70$ | **$69.3$ / $100$** |
| **`hamburger`** | **`falafel`** | $1.7791$ | $0.4108$ | `high_fiber`<br>`low_sodium` | $g_{fiber} = 1.0000$<br>$g_{sodium} = 1.0000$ | $1.0000$ | **$0.75$** | $0.70$ | **$71.6$ / $100$** |
| **`ice_cream`** | **`apple_pie`** | $0.8156$ | $0.6651$ | `low_saturated_fat` | $g_{sat\_fat} = 1.0000$ | $1.0000$ | **$1.00$** | $0.70$ | **$85.5$ / $100$** |

---

## 14. User-Controlled Zero-Match Protocol & Suggestions Policy

### 14.1 Strict Non-Relaxation Invariant
When all candidates are rejected in Stage 1, the engine returns an honest structured zero-match result.

```json
{
  "base_food_key": "steak",
  "total_candidates_evaluated": 11,
  "eligible_candidates_count": 0,
  "recommendations": [],
  "zero_match_context": {
    "reason": "NO_ELIGIBLE_CANDIDATES",
    "summary": "No alternatives in the reference database meet your active dietary restrictions and exclusions.",
    "rejection_breakdown": {
      "rejected_by_dietary_filter": 9,
      "rejected_by_user_exclusion": 1,
      "insufficient_data": 1
    },
    "active_filters": {
      "dietary_restrictions": ["vegan"],
      "wellness_goals": ["calorie_reduction"],
      "excluded_food_keys": ["edamame"]
    },
    "informational_suggestions": [
      {
        "action_type": "TOGGLE_FILTER",
        "filter_name": "vegan",
        "description": "Deselecting 'vegan' would make 3 vegetarian alternatives eligible.",
        "projected_eligible_count": 3
      },
      {
        "action_type": "REMOVE_EXCLUSION",
        "food_key": "edamame",
        "description": "Removing 'edamame' from your excluded foods list would provide 1 eligible plant-based match.",
        "projected_eligible_count": 1
      }
    ]
  }
}
```

### 14.2 User-Controlled Suggestion Governance Rules
1. **Zero Automatic Relaxation:** Dietary restrictions and user exclusions are **never** automatically modified, relaxed, or bypassed by the backend.
2. **Informational Only:** Suggestions in `informational_suggestions` are displayed as actionable UI chips (e.g. `[Deselect Vegan (+3)]`).
3. **Explicit User Confirmation:** A filter change requires the user to deliberately click the suggestion chip.
4. **Transparent Consequence Display:** The UI clearly explains what will change before making a new API request.
5. **No Automatic Re-query:** A new recommendation query is initiated only after explicit user confirmation in the UI.

---

## 15. Proposed API Contracts (Architectural Proposals Only)

The following endpoints are proposed for implementation in Phase 3C. In accordance with Phase 3A instructions, **none** of these endpoints have been implemented.

### 15.1 `POST /api/substitutions/recommend`
Generates ranked alternatives for an identified dish based on user preferences.

#### Proposed Request Payload
```json
{
  "food_key": "french_fries",
  "active_dietary_restrictions": ["vegan"],
  "wellness_goals": ["calorie_reduction", "high_protein"],
  "excluded_food_keys": [],
  "max_recommendations": 3,
  "comparison_mode": "nutritional_density"
}
```

#### Proposed Response Payload
```json
{
  "status": "success",
  "base_food": {
    "food_key": "french_fries",
    "display_name": "French Fries",
    "category": "Sides & Fried Foods"
  },
  "total_evaluated": 11,
  "eligible_count": 3,
  "recommendations": [
    {
      "rank": 1,
      "food_key": "edamame",
      "display_name": "Edamame",
      "category": "Legumes & Appetizers",
      "composite_score": 70.7,
      "score_breakdown": {
        "nutritional_similarity": 0.1749,
        "culinary_role_compatibility": 1.00,
        "wellness_goal_alignment": 1.0000,
        "user_preference_alignment": 0.70
      },
      "data_completeness": {
        "level": "HIGH DATA COMPLETENESS",
        "mutually_assayed_nutrients": 14,
        "total_standard_nutrients": 14,
        "coverage_percentage": 100.0
      },
      "scoring_transparency": {
        "nutrients_used_for_similarity": ["protein_g", "carbohydrates_g", "fat_g"],
        "active_goals_evaluated": ["calorie_reduction", "high_protein"],
        "goals_fully_evaluable": true,
        "comparison_basis": "Mode A: per 100g density"
      },
      "key_benefits": [
        "61.2% lower energy density (-191.00 kcal / 100g)",
        "795.3% higher protein density (+8.74g / 100 kcal)",
        "73.5% lower saturated fat (-1.72g / 100g)"
      ],
      "trade_offs": [
        "19.0% higher sodium (+40.00mg / 100g)"
      ],
      "dietary_compatibility": {
        "vegan": true,
        "vegetarian": true,
        "dairy_free": true,
        "gluten_free": true
      }
    }
  ]
}
```

### 15.2 `POST /api/substitutions/compare`
Delivers an exhaustive side-by-side comparative nutrient assay matrix between any two foods.

### 15.3 `GET /api/substitutions/preferences`
Retrieves system-supported dietary restrictions, wellness goals, and category tags to populate client UI chips dynamically.

---

## 16. Frontend Integration Architecture (Phase 3D Roadmap)

### 16.1 Component Hierarchy
The substitution UI will integrate seamlessly into the FoodVision AI design system below the Nutrition panel:

```
frontend/src/
├── app/
│   └── analyzer/
│       └── page.tsx                     [Existing analyzer - integrate SubstitutionSection]
├── components/
│   └── substitutions/                  [Proposed Phase 3D directory]
│       ├── SubstitutionSection.tsx     [Stacked container; manages loading, zero-match, success]
│       ├── PreferenceFilterBar.tsx     [Toggle chips for dietary restrictions & wellness goals]
│       ├── SubstitutionCard.tsx        [Score badge, key benefits, trade-off chip, view comparison]
│       ├── ZeroMatchCard.tsx           [Helpful zero-match UI with user-controlled action chips]
│       └── ComparisonDrawer.tsx        [Slide-over drawer with side-by-side macro/micro breakdown]
```

---

## 17. Comprehensive Verification Strategy & Baseline Test Reconciliation

### 17.1 Reconciliation of Frontend Test Counts
- **Authoritative Frontend Test Count:** **49 tests passing** across 5 test files (`node --test frontend/test/*.test.mjs`):
  1. `frontend/test/nutrition_intelligence.test.mjs`: 24 tests
  2. `frontend/test/ingredient_intelligence.test.mjs`: 6 tests
  3. `frontend/test/image_validation.test.mjs`: 6 tests
  4. `frontend/test/gradcam_empty.test.mjs`: 6 tests
  5. `frontend/test/localFeedback.test.mjs`: 7 tests
- **Discrepancy Explanation:** The Revision 2.1 report listed "42 frontend tests" because the command run during that specific verification step (`node --test frontend/test/nutrition_intelligence.test.mjs ...`) omitted `localFeedback.test.mjs` (7 tests). Running the complete glob suite executes all 49 tests with 100% pass rate.
- **Authoritative Backend Test Count:** **203 tests passing** (`python -m unittest discover -s backend/tests`).

### 17.2 Phase 3 Verification Roadmap
| Phase | Testing Objective | Target Assets & Methodology |
| :--- | :--- | :--- |
| **Phase 3B** | Unit Math & Filtering Rigor | `backend/tests/test_substitution_service.py`<br>- Verify two-stage isolation (hard filter drops never reach Stage 2).<br>- Test continuous goal functions at boundary points.<br>- Verify 3-state evidence handling (`null != true`).<br>- Calibrate $\sigma$ and $\lambda$ parameters against unit test suites. |
| **Phase 3C** | REST Contract Validation | `backend/tests/test_substitution_api.py`<br>- Validate HTTP 200, 400, 404, 422 codes.<br>- Verify zero-match structured response with suggestions.<br>- Benchmark response latency ($< 15\,\text{ms}$). |
| **Phase 3D** | Frontend UI & Accessibility | `frontend/test/substitution_engine.test.mjs`<br>- Verify contract parsing, delta badge rendering, and local storage sync.<br>- Full oxlint and TypeScript zero-warning check. |
| **Phase 3E** | E2E Scientific Validation | Visual regression and live CDP browser verification across 1440px desktop and 390px mobile in Dark and Light modes. |

---

## 18. Recommended Phase 3 Implementation Roadmap

```mermaid
flowchart LR
    P3A["Phase 3A: Architecture Audit & Data Design\n(COMPLETED & REVISED v2.3)"] --> G1{"User Authorization Gate"}
    G1 --> P3B["Phase 3B: Substitution Service & Metadata Catalog"]
    P3B --> P3C["Phase 3C: FastAPI REST Endpoints & Tests"]
    P3C --> P3D["Phase 3D: React UI Integration"]
    P3D --> P3E["Phase 3E: End-to-End Validation & Benchmarks"]
```

1. **Phase 3A (Current Stage):** Research, Data Audit & Architecture Design $\rightarrow$ **COMPLETED & REVISED (v2.3)**.
2. **Phase 3B:** Recommendation Service & Additive Dietary Metadata (`backend/services/substitution_service.py`, `backend/schemas/substitution.py`, `backend/data/dietary_attributes.json`).
3. **Phase 3C:** FastAPI REST Endpoints (`POST /api/substitutions/recommend`, `POST /api/substitutions/compare`, `GET /api/substitutions/preferences`) and comprehensive backend test suite.
4. **Phase 3D:** React Frontend Integration (`SubstitutionSection`, `PreferenceFilterBar`, `SubstitutionCard`, `ComparisonDrawer`).
5. **Phase 3E:** End-to-End Scientific Validation, Regression Verification, and Screenshot Evidence.

---

## 19. Architectural Approval Status, Unvalidated Assumptions & Limitations

### 19.1 Architectural Approval Status
**Status:** **PHASE 3A REVISION 2.3 FINALIZED & PROPOSED FOR PHASE 3B FORMAL AUTHORIZATION**.
All mathematical continuity, evidence integrity, deterministic role taxonomy, explicit $12 \times 12$ matrix generation, and scoring consistency corrections (CORR-24 through CORR-28) have been resolved.

### 19.2 Explicitly Disclosed Unvalidated Assumptions
1. **Normalization Constants ($\sigma_P = 7.00\,\text{g}, \sigma_C = 13.35\,\text{g}, \sigma_F = 4.37\,\text{g}$):** Derived from sample standard deviations across the 12 Phase 2 dishes. These parameters are explicitly documented as **requiring empirical calibration against sensory and consumer acceptance tests upon catalog expansion**, rather than being claimed as validated nutritional invariants.
2. **Exponential Decay Parameter ($\lambda = 0.5$):** Selected mathematically to provide a smooth gradient across common food pairings; requires empirical tuning in Phase 3B.
3. **Continuous Goal Piecewise Slopes:** Target thresholds ($25\%$ calorie reduction, $30\%$ sodium reduction, $40\%$ sat fat reduction) represent FoodVision mathematical equations informed by nutritional benchmarks, and will be validated in user testing.

### 19.3 Dietary Metadata Evidence Assessment
The dietary metadata evidence matrix covering all 12 dishes is **scientifically sufficient for Phase 3A architectural design**:
- 7 canonical dishes have verified formulations.
- 5 dishes with culinary preparation variations (`apple_pie`, `french_fries`, `chicken_curry`, `samosa`, `falafel`) have uncertain attributes appropriately designated as `null`.
- Pizza's vegetarian status is designated as `null` due to unverified cheese rennet enzymes in FDC 170419.
- Unknown attributes are strictly rejected in Stage 1 hard filtering.

### 19.4 Confirmation of Independent Numerical Calculations
All numerical values across the five comparison pairs, protein density calculations, continuous goal scores, and composite scores were independently computed and verified against `backend/data/nutrition_reference.json` using Node.js verification scripts.

### 19.5 Confirmation of Zero Production Code Modifications
- **Zero Production Backend Files Modified:** No changes to `backend/main.py`, `backend/inference.py`, `backend/calories.csv`, `backend/data/nutrition_reference.json`, or existing services.
- **Zero Checkpoints Modified:** Both classification and segmentation checkpoints remain untouched.
- **Zero Frontend Production Files Modified:** No UI components were created or altered.
- **Test Integrity:** All 203 existing backend tests and 49 frontend tests continue to pass cleanly.
- **Phase 3B Has Not Started:** No substitution service files, schemas, endpoints, or companion metadata files have been created.

---

## 20. MANDATORY STOP CONDITION

> [!IMPORTANT]
> **MANDATORY STOP CONDITION:** Phase 3A Revision 2.3 is strictly an architectural audit, data design, and mathematical specification task.
> In strict accordance with the system instructions:
> 1. Execution has halted immediately upon completion of this revised audit.
> 2. No Phase 3B implementation files (`substitution_service.py`, `schemas/substitution.py`, `dietary_attributes.json`) have been created.
> 3. No endpoints, database files, or frontend components have been modified.
> 4. FoodVision AI awaits explicit formal authorization from the user before proceeding to Phase 3B.
