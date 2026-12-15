# FOODVISION AI — PHASE 6F RECOMMENDATION ENGINE REPORT
## Deterministic Food Recommendations & Contextual Substitutions

**Document ID:** FV-P6F-RER-001  
**Phase:** Phase 6F  
**Platform Version:** FoodVision AI Version 3.0  
**Date:** 2026-11-07  
**Status:** Validated & Accepted  
**Author:** Senior Nutrition Data Scientist & Full-Stack Systems Architect  

---

### 1. Executive Summary & Design Philosophy

Machine learning recommendation algorithms (e.g., collaborative filtering or black-box neural ranking) frequently suffer from three fundamental vulnerabilities when applied to human dietetics:
1. **Hallucinated or Unrealistic Advice:** Recommending non-existent portions or unvalidated nutritional values.
2. **Safety & Allergen Violations:** Recommending meat or allergens to restricted diets due to latent vector proximity.
3. **Black-Box Opacity:** Inability to explain *why* a particular food is suggested.

To eliminate these failure modes, Phase 6F establishes a **deterministic, catalog-grounded, explainable recommendation engine**. It scores candidate foods using transparent heuristic rules derived from the user's explicit profile targets, active dietary preferences, and 14-day historical consumption gaps.

---

### 2. Candidate Filtering & Dietary Safety Enforcers

Before scoring, candidate dishes from the 160-item verified FoodVision catalog undergo strict deterministic boolean filtering.

#### 2.1 Dietary Constraint Filters
Any candidate dish that fails active user constraints is immediately pruned:
- **`is_vegetarian`:** `candidate.dietary_flags.is_vegetarian == True`
- **`is_vegan`:** `candidate.dietary_flags.is_vegan == True`
- **`is_gluten_free`:** `candidate.dietary_flags.is_gluten_free == True`
- **`is_dairy_free`:** `candidate.dietary_flags.is_dairy_free == True`
- **`is_nut_free`:** `candidate.dietary_flags.is_nut_free == True`

#### 2.2 Excluded Ingredients Filter
If the user specifies excluded ingredients (e.g., `["peanuts", "shrimp", "bell pepper"]`), all items whose ingredients list contains any excluded substring are disqualified.

---

### 3. Deterministic Scoring Heuristic

For all eligible candidate dishes \(d\), the recommendation engine calculates a deterministic score \(S(d)\) using multi-objective nutritional prioritization:

#### 3.1 Micronutrient & Fiber Gap Closure
If the user's logged average daily fiber \(\overline{\text{Fib}} < T_{\text{fiber}}\) (where \(T_{\text{fiber}}\) is the user target, typically 28g), high-fiber dishes are prioritized:
$$\text{If } d_{\text{fiber}} \ge 5.0\text{g} \implies S(d) \leftarrow S(d) + 15.0 + d_{\text{fiber}}$$
*Rationale Generated:* *"High-fiber option (7.2g) to help bridge your current daily fiber average (14.7g) towards your 28g target."*

#### 3.2 Protein Goal Support
If the user's logged average daily protein \(\overline{\text{Prot}} < T_{\text{protein}}\) (where \(T_{\text{protein}}\) is the user target, typically 100g):
$$\text{If } d_{\text{protein}} \ge 18.0\text{g} \implies S(d) \leftarrow S(d) + 12.0 + d_{\text{protein}}$$
*Rationale Generated:* *"High-protein choice (24.0g) to support your daily protein goal (100g) while complying with your dietary preferences."*

#### 3.3 Culinary Diversity & Unexplored Cuisines
If the candidate's cuisine has not been logged in the past 14 days and the dish itself has not been logged recently:
$$S(d) \leftarrow S(d) + 10.0$$
*Rationale Generated:* *"Cuisine Diversity: You have not logged Italian food in the past 14 days. This adds culinary variety to your diet."*

#### 3.4 Monotony Mitigation
If the dish has not been logged in the recent 14-day history:
$$S(d) \leftarrow S(d) + 5.0$$
*Rationale Generated:* *"Nutrient-dense alternative to diversify your meals without exceeding typical calorie density."*

#### 3.5 Ranking & Output
Dishes are sorted strictly descending by \(S(d)\). Ties are broken deterministically by alphabetical food ID.

---

### 4. Contextual Smart Substitutions

Phase 6F provides dynamic, dish-level smart substitutions through `GET /api/v3/nutrition/substitutions?food_id=...`.

#### 4.1 Compatibility Heuristic
To be an eligible substitute for base dish \(B\):
1. Candidate \(C\) must belong to the same dining category (e.g., both entrees or both breakfasts) OR share the same cuisine.
2. Candidate \(C \ne B\).
3. Candidate \(C\) must satisfy the user's active dietary constraints.

#### 4.2 Macronutrient Delta Calculation
For energy and protein:
$$\Delta_{\text{cal}} = C_{\text{calories}} - B_{\text{calories}}$$
$$\Delta_{\text{prot}} = C_{\text{protein}} - B_{\text{protein}}$$

#### 4.3 Automated Plain-Language Trade-Off Narrative
The engine dynamically renders transparent trade-off explanations:
- *"Grilled Salmon Fillet offers 120 kcal fewer and 8.5g more protein compared to Butter Chicken."*
- *"Quinoa Veggie Bowl offers 180 kcal fewer and 4.2g more protein compared to Biryani."*

---

### 5. Medical Boundaries & Scientific Disclaimer Invariants

FoodVision AI is an educational, self-guided lifestyle tool, **NOT a clinical or medical device**.
Every recommendation and substitution payload embeds mandatory disclaimer disclosures:
- *"Nutritional Trend Notice: Insights and trends reflect confirmed logged meals, not clinical dietary assessments."*
- *"Non-Medical Advice: Recommendations are educational suggestions and not medical or therapeutic prescriptions."*
- *"Portion and Preparation Variance: Calculations are based on standard reference recipes; actual home-cooked preparation will vary."*

---

### 6. Validation & Test Evidence

The recommendation engine was validated across test suites:
- `test_6_vegetarian_recommendations`: Verified 100% of returned items carried `is_vegetarian=True`.
- `test_7_vegan_recommendations`: Verified 100% of returned items carried `is_vegan=True`.
- `test_8_gluten_free_recommendations`: Verified 100% of returned items carried `is_gluten_free=True`.
- `test_10_contextual_substitutions`: Verified delta calories, delta protein, and generated trade-off narratives.

