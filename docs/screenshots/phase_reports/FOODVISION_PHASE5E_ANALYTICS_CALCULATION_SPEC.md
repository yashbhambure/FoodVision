# FOODVISION AI — PHASE 5E STAGE 4
# DAILY & WEEKLY NUTRITION ANALYTICS CALCULATION SPECIFICATION

**Document Version:** 1.0.0  
**Phase:** Phase 5E — Personalization, Meal History & Progress Analytics  
**Stage:** Stage 4 — Daily & Weekly Nutrition Analytics  
**Status:** Accepted & Verified  
**Author:** FoodVision AI Engineering & Intelligence Team  
**Date:** November 4, 2026  

---

## 1. Scope & Primary Architectural Invariants

The FoodVision AI Nutrition Analytics Engine provides mathematical transformations, calendar interval aggregations, and trend analyses of historical nutritional intake.

### 1.1 The Source of Truth Invariant
- **Rule:** Consumed nutrition data is derived **exclusively** from persisted meal logs (`meal_logs` table in SQLite) created by explicit user logging.
- **Strict Prohibition:** Planned meals, generated meal plans, and saved meal plans from Phase 5C/5D **must never** be counted as consumed nutrition.

### 1.2 The Missing Data & Null Preservation Invariant
- **Rule:** A strict distinction is maintained between:
  1. **Measured True Zero (`0.0`):** Nutrient was assayed and confirmed to be 0 (e.g., pure oil has 0.0g protein).
  2. **Unassayed / Missing Nutrient (`null`):** Nutrient assay is missing from the reference data or dish profile.
  3. **No-Data Day (`no_data`):** Zero meal logs were recorded for the calendar day. All nutrient values for that day are explicitly set to `null` (never coerced to `0.0`).

### 1.3 The Non-Judgmental Coverage Invariant
- **Rule:** Day status (`logged`, `partial`, `no_data`) describes **logging coverage only**.
- It is based solely on whether logged meals meet or exceed the user's configured `meal_frequency` (3 or 4 meals/day).
- It **must never** make behavioral judgments or infer that the user skipped meals or fasted.

---

## 2. Calendar Interval & Timezone Calculations

### 2.1 Local Calendar Day Half-Open UTC Boundaries
Calendar days are calculated from local midnight to midnight in the user's active IANA timezone and mapped to a half-open UTC interval $[start\_utc, end\_utc)$:

$$\text{Local Day} = [\text{YYYY-MM-DD 00:00:00 } \text{tz}, \text{YYYY-MM-DD+1 00:00:00 } \text{tz})$$

$$\text{start\_utc} = \text{to\_utc\_iso}(\text{datetime}(\text{year}, \text{month}, \text{day}, 0, 0, 0, \text{tz}))$$
$$\text{end\_utc} = \text{to\_utc\_iso}(\text{datetime}(\text{year}, \text{month}, \text{day}+1, 0, 0, 0, \text{tz}))$$

### 2.2 Repository SQL Boundary Query
The compound index `idx_meal_logs_profile_date` on `(profile_id, consumed_at)` guarantees sub-millisecond execution for the interval query:

```sql
SELECT log_id, profile_id, food_id, dish_name, meal_category, consumed_weight_g,
       reference_portion_g, calories_kcal, protein_g, carbohydrates_g, fat_g,
       fiber_g, sodium_mg, nutrition_provenance, consumed_at, created_at
FROM meal_logs
WHERE profile_id = :profile_id
  AND consumed_at >= :start_utc
  AND consumed_at < :end_utc
ORDER BY consumed_at ASC, log_id ASC;
```

---

## 3. Daily Aggregations & Status Classification

### 3.1 Day Status Determination
Given $M = \text{count}(\text{logs in interval})$ and user's profile target $F = \text{meal\_frequency} \in \{3, 4\}$:

$$\text{day\_status} = \begin{cases} 
\text{"no\_data"} & \text{if } M = 0 \\
\text{"logged"} & \text{if } M \ge F \\
\text{"partial"} & \text{if } 0 < M < F 
\end{cases}$$

### 3.2 Nutrient Totals Aggregation
For day with $M > 0$ logs:
$$\text{calories\_kcal} = \sum_{j=1}^{M} \text{log}_j.\text{calories\_kcal}$$
$$\text{protein\_g} = \sum_{j=1}^{M} \text{log}_j.\text{protein\_g}$$
$$\text{carbohydrates\_g} = \sum_{j=1}^{M} \text{log}_j.\text{carbohydrates\_g}$$
$$\text{fat\_g} = \sum_{j=1}^{M} \text{log}_j.\text{fat\_g}$$

For optional micronutrients ($\text{fiber\_g}, \text{sodium\_mg}$):
$$\text{fiber\_g} = \begin{cases} 
\text{null} & \text{if } \exists j \text{ s.t. } \text{log}_j.\text{fiber\_g is null} \\
\sum_{j=1}^{M} \text{log}_j.\text{fiber\_g} & \text{otherwise}
\end{cases}$$

When $\text{day\_status} = \text{"no\_data"}$, all nutrient totals are strictly `null`.

### 3.3 Target Progress & Over-Target Surplus
For any nutrient with target $T > 0$ and consumed total $C$:

$$\text{progress\_pct} = \begin{cases}
\left(\frac{C}{T}\right) \times 100 & \text{if } T > 0 \text{ and } C \text{ is not null} \\
\text{null} & \text{if } T \le 0 \text{ or } C \text{ is null}
\end{cases}$$

$$\text{remaining\_value} = T - C$$

$$\text{is\_exceeded} = (C > T)$$

$$\text{surplus\_value} = \max(0.0, C - T)$$

Progress percentage is **unclamped** (e.g., $125.0\%$ when exceeding target by 25%), and the surplus value is explicitly preserved.

---

## 4. Meal Category Caloric Distribution

Meals are partitioned across four discrete categories:
$$K \in \{\text{"breakfast"}, \text{"lunch"}, \text{"snack"}, \text{"dinner"}\}$$

For category $k \in K$:
- $\text{logged\_meal\_count}_k = \sum_{j=1}^{M} \mathbb{I}(\text{log}_j.\text{meal\_category} = k)$
- $\text{calories\_kcal}_k = \sum_{j=1}^{M} \mathbb{I}(\text{log}_j.\text{meal\_category} = k) \times \text{log}_j.\text{calories\_kcal}$
- $\text{calorie\_percentage}_k = \begin{cases}
\left(\frac{\text{calories\_kcal}_k}{\text{total\_day\_calories}}\right) \times 100 & \text{if total\_day\_calories} > 0 \\
0.0 & \text{if total\_day\_calories} = 0 \\
\text{null} & \text{if calories are incomplete}
\end{cases}$

---

## 5. Multi-Day & Weekly Logged-Day Averages

### 5.1 Logged-Day Average Formula
For a time horizon of $D$ consecutive calendar days (typically $D = 7$):

$$\text{weekly\_average}(N) = \frac{\sum_{i \in \text{Eligible}(N)} \text{day}_i.N}{\left| \text{Eligible}(N) \right|}$$

where $\text{Eligible}(N)$ is the set of days satisfying:
1. $\text{day}_i.\text{day\_status} \neq \text{"no\_data"}$ (unlogged days are strictly excluded).
2. $\text{day}_i.\text{data\_completeness}.\text{is\_}N\text{\_complete} = \text{true}$ (days with incomplete or missing assays for nutrient $N$ are strictly excluded).

### 5.2 Metric Accounting Breakdown
Each average metric reports:
- $\text{average\_value}$: The calculated arithmetic mean rounded to 1 decimal place (or integer for kcal/mg), or `null`.
- $\text{included\_days\_count} = \left| \text{Eligible}(N) \right|$
- $\text{excluded\_no\_data\_days\_count} = \text{count}(\text{day}_i.\text{day\_status} = \text{"no\_data"})$
- $\text{excluded\_incomplete\_days\_count} = \text{count}(\text{day}_i.\text{day\_status} \neq \text{"no\_data"} \land \text{not complete for } N)$
- $\text{is\_eligible} = (\left| \text{Eligible}(N) \right| > 0)$
- $\text{explanation}$: Clear natural language rationale explaining the calculation basis.

### 5.3 Fallback Rule
If $\left| \text{Eligible}(N) \right| = 0$:
- $\text{average\_value} = \text{null}$
- $\text{is\_eligible} = \text{false}$
- $\text{explanation} = \text{"Insufficient data: no complete logged days recorded in the period."}$

---

## 6. Mathematical Verification Matrix

| Test Case | Day 1 | Day 2 | Day 3 | Day 4 | Day 5 | Day 6 | Day 7 | Correct Average | Incorrect / Forbidden Division by 7 |
|:---|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|
| **3 Logged Days** | 2000 kcal | No Data | 2200 kcal | No Data | No Data | No Data | 2400 kcal | **2200.0 kcal** (sum / 3) | 942.8 kcal (sum / 7) |
| **All Unlogged** | No Data | No Data | No Data | No Data | No Data | No Data | No Data | **null** (ineligible) | 0.0 kcal |
| **Incomplete Fiber** | 25g | No Data | 30g | No Data | Incomplete | No Data | 35g | **30.0g** (sum / 3) | 22.5g (sum / 4) |
| **Over-Target Intake** | 2500 kcal | — | — | — | — | — | — | **Progress: 125%**, Surplus: +500 kcal | Progress clamped to 100% |

---
*End of Calculation Specification.*

