# FOODVISION AI — PHASE 6F NUTRITION INSIGHTS REPORT
## Consumption Patterns, Diversity Metrics & Week-over-Week Trends

**Document ID:** FV-P6F-NIR-001  
**Phase:** Phase 6F  
**Platform Version:** FoodVision AI Version 3.0  
**Date:** 2026-11-07  
**Status:** Validated & Accepted  
**Author:** Senior Nutrition Data Scientist  

---

### 1. Introduction & Scientific Objective

Personalized nutritional assessment requires moving beyond single-meal macronutrient calculations to analyze macro-behavioral consumption habits over time. Phase 6F introduces a rigorous, transparent analytics engine designed to answer four core behavioral questions:
1. **Temporal Regularity:** When does the user consume their energy, and are certain meal slots systematically neglected or overloaded?
2. **Nutritional Diversity:** Does the user consume a wide variety of botanical and culinary ingredients, or is their intake restricted to a narrow set of dishes?
3. **Macro-Nutrient Trajectory:** Is intake trending upward or downward compared to previous observation cycles, and are unlogged days biasing the averages?
4. **Monotony Risk:** Are specific foods being consumed repeatedly to a degree that impairs micronutrient coverage?

---

### 2. Meal Slot Frequency Analysis

#### 2.1 Standardized Categories
The application categorizes all confirmed meal logs into four dining windows:
- **Breakfast:** Morning energy intake (traditionally 06:00 – 11:00 local time).
- **Lunch:** Midday meal (traditionally 11:00 – 15:00 local time).
- **Dinner:** Evening meal (traditionally 18:00 – 22:00 local time).
- **Snack:** Intermittent refreshments between main meals.

#### 2.2 Mathematical Formulation
For an observation period with total confirmed logged meals \(N_{\text{total}} = \sum_{k} n_k\) where \(k \in \{\text{breakfast}, \text{lunch}, \text{dinner}, \text{snack}\}\):
$$\text{Percentage}_k = \begin{cases} \frac{n_k}{N_{\text{total}}} \times 100 & \text{if } N_{\text{total}} > 0 \\ 0.0 & \text{otherwise} \end{cases}$$
$$\overline{E}_k = \begin{cases} \frac{\sum_{i \in \text{slot } k} E_i}{n_k} & \text{if } n_k > 0 \\ \text{null} & \text{otherwise} \end{cases}$$

#### 2.3 Scientific Principle: Null Average Preservation
When no meals have been logged in a slot (e.g., \(n_{\text{snack}} = 0\)), the average calorie value is strictly returned as `null` (`None`), never coerced to `0.0 kcal`. A measured `0.0 kcal` implies consumption of non-caloric items (such as black coffee or water), whereas `null` denotes an absence of logged data in that category.

---

### 3. Food Diversity & Information Entropy

#### 3.1 Diversity Ratio (\(R_{\text{unique}}\))
Let \(U\) be the number of distinct food IDs logged and \(N\) be the total logged food occurrences:
$$R_{\text{unique}} = \frac{U}{N} \quad (0 \le R_{\text{unique}} \le 1.0)$$
A low ratio indicates severe repetition; a high ratio indicates culinary breadth.

#### 3.2 Shannon Diversity Entropy (\(H\))
To account for both richness (number of distinct foods) and evenness (relative abundance of each food), Phase 6F implements the information-theoretic Shannon-Wiener entropy index:
$$H = -\sum_{i=1}^{U} p_i \ln(p_i)$$
where \(p_i = \frac{n_i}{N}\) represents the empirical proportion of food \(i\).
- If a user eats the exact same dish \(N\) times, \(U=1\), \(p_1=1.0\), and \(H = -1.0 \times \ln(1.0) = 0.0\).
- If a user eats \(U\) completely distinct dishes once each, \(p_i = \frac{1}{U}\) and \(H = \ln(U)\) (maximum diversity).

#### 3.3 Categorical Diversity Grading Matrix
To communicate diversity intuitively to end users without confusing mathematical notation, \(H\) and \(U\) are mapped to qualitative tiers:

| Diversity Grade | Shannon Entropy (\(H\)) | Unique Foods Count (\(U\)) | Clinical Dietary Interpretation |
|---|---|---|---|
| **`low`** | \(H < 1.0\) | \(U \le 2\) | Monotonous intake; high risk of micronutrient gaps. |
| **`moderate`** | \(1.0 \le H < 1.8\) | \(3 \le U \le 5\) | Standard repetitive diet; adequate basic macronutrient coverage. |
| **`high`** | \(1.8 \le H < 2.5\) | \(6 \le U \le 9\) | Varied diet across multiple cuisines and ingredient groups. |
| **`diverse`** | \(H \ge 2.5\) | \(U \ge 10\) | Optimal dietary diversity supporting gut microbiome and micronutrient resilience. |

---

### 4. Week-over-Week (WoW) Trend Comparisons

#### 4.1 Temporal Partitioning & Active Day Normalization
Given an observation window of \(D\) days (default: 7 days, up to 30 days) ending at \(T_{\text{end}}\):
- **Current Window:** \([T_{\text{end}} - D + 1, T_{\text{end}}]\).
- **Previous Window:** \([T_{\text{end}} - 2D + 1, T_{\text{end}} - D]\).

#### 4.2 Handling Incomplete Days (The Zero-Calorie Fallacy)
In naive tracking applications, unlogged days are counted as 0 kcal intake days, which drastically skews multi-day averages downward (e.g., logging 2000 kcal on 3 days out of 7 yields \(\frac{6000}{7} = 857 \text{ kcal/day}\), falsely indicating starvation).

**Phase 6F Invariant:** Daily averages are calculated strictly over *confirmed logged calendar days* (\(D_{\text{logged}}\)):
$$\overline{\text{Nutrient}} = \frac{\sum_{d \in D_{\text{logged}}} \text{DailyNutrient}_d}{|D_{\text{logged}}|}$$
If \(|D_{\text{logged}}| = 0\), the average is `null`.

#### 4.3 Delta Formulation & Missing Nutrient Handling
For each nutrient \(X\):
$$\Delta_{\text{abs}} = \overline{X}_{\text{curr}} - \overline{X}_{\text{prev}}$$
$$\Delta_{\text{pct}} = \begin{cases} \frac{\overline{X}_{\text{curr}} - \overline{X}_{\text{prev}}}{\overline{X}_{\text{prev}}} \times 100 & \text{if } \overline{X}_{\text{prev}} > 0 \\ \text{null} & \text{otherwise} \end{cases}$$

**Direction Rule:**
- `increased`: \(\Delta_{\text{pct}} > +5.0\%\)
- `decreased`: \(\Delta_{\text{pct}} < -5.0\%\)
- `stable`: \(-5.0\% \le \Delta_{\text{pct}} \le +5.0\%\)
- `insufficient_data`: either \(\overline{X}_{\text{curr}}\) or \(\overline{X}_{\text{prev}}\) is `null`.

**Unassayed Nutrients:** Fiber and Sodium are nullable in the FoodVision catalog. If an item does not provide assayed fiber, that item is excluded from fiber denominators without zero-coercion.

---

### 5. Monotony Heuristics & Repetition Alerts

Phase 6F monitors food repetition to protect user dietary quality.
- **Trigger Criterion:** A food item is flagged as monotonous if:
  $$n_i \ge 3 \quad \text{AND} \quad \frac{n_i}{N_{\text{total}}} \ge 0.20$$
- **Actionable Guidance:** Rather than shaming the user, the system generates constructive, educational guidance:
  *"You have logged Masala Dosa 4 times this period. Consider rotating with similar nutrient-dense alternatives (e.g. Idli or Uttapam) to enhance micronutrient diversity."*

---

### 6. Summary of Validation Evidence

The insights engine underwent rigorous verification against 13 automated test cases:
1. `test_1_new_user_no_history`: Confirmed `has_data=False`, 0 meals logged, `low` diversity grade, clean takeaways.
2. `test_2_incomplete_meal_logging`: Confirmed 1 logged meal on 1 day across a 7-day window correctly yielded `logged_days_count=1`, with disclosure *"1 of 7 eligible days logged"*.
3. `test_3_complete_records_and_wow_comparison`: Confirmed accurate WoW delta calculation and `increased`/`decreased` direction assignments.
4. `test_4_missing_nutrient_preserved_as_null`: Confirmed unassayed fiber/sodium remained `null` and were not coerced to `0.0`.
5. `test_5_zero_nutrient_preserved`: Confirmed measured `0.0g` values remained `0.0`.
6. `test_9_repeated_meal_monotony_detection`: Confirmed 3 logs in 7 days triggered `monotony_flag=True` with rotational suggestion.

