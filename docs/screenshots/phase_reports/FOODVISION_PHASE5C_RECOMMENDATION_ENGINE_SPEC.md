# FOODVISION AI — PHASE 5C RECOMMENDATION ENGINE SPECIFICATION
## Deterministic Multi-Objective Optimization, Stage 1 Filters & Persistence Engine

**System Version:** 2.0.0  
**Phase:** 5C — Smart Meal Planning Engine  
**Status:** Approved Technical Specification  
**Architecture Classification:** Deterministic Rule-Based Optimization  

---

## 1. Mathematical Architecture & Objective Formulation

The FoodVision AI Smart Meal Planning recommendation system is completely deterministic, explainable, and reproducible. It does not employ LLMs, cloud APIs, stochastic sampling, or non-deterministic heuristics. Given identical user inputs, catalog data, and variety history, it computes mathematically identical recommendations.

### 1.1 Objective Function Formulation
For each candidate dish $i$ evaluated for a meal slot $s$ on day $d$, the engine computes an overall recommendation fitness score $S_i \in [0.0, 70.0]$:

$$S_i = \max\left(0.0, S_{\text{cal}, i} + S_{\text{cuisine}, i} + S_{\text{prov}, i} - P_{\text{variety}, i}\right)$$

Where:
- $S_{\text{cal}, i}$ is the Caloric Fitness Score $\in [0.0, 50.0]$
- $S_{\text{cuisine}, i}$ is the Preferred Cuisine Affinity Bonus $\in \{0.0, 15.0\}$
- $S_{\text{prov}, i}$ is the Reference Provenance Bonus $\in \{0.0, 5.0\}$
- $P_{\text{variety}, i}$ is the Repetition / Variety Penalty $\in \{0.0, 10.0, 20.0, 40.0\}$
- Maximum theoretical positive score: $50.0 + 15.0 + 5.0 = 70.0\text{ pts}$.

---

### 1.2 Component Formulations

#### 1. Caloric Fitness Score ($S_{\text{cal}, i}$)
Let $C_{\text{target}}$ be the allocated caloric target for slot $s$.  
Let $C_{\text{dish}, i}$ be the reference portion calorie content of dish $i$.  

**Valid Target Condition:**  
$C_{\text{target}}$ must be a finite positive numeric value ($C_{\text{target}} > 0.0$).

When $C_{\text{target}} > 0.0$, the relative caloric error $\delta_i$ is defined as:
$$\delta_i = \frac{|C_{\text{dish}, i} - C_{\text{target}}|}{C_{\text{target}}}$$

The caloric fitness component is:
$$S_{\text{cal}, i} = \max\left(0.0, 50.0 - 50.0 \times \delta_i\right)$$

- When $C_{\text{dish}, i} = C_{\text{target}}$, $\delta_i = 0 \implies S_{\text{cal}, i} = 50.0$ (perfect caloric match).
- When $|C_{\text{dish}, i} - C_{\text{target}}| \ge C_{\text{target}}$, $\delta_i \ge 1.0 \implies S_{\text{cal}, i} = 0.0$.
- The score scales linearly between $0$ and $50$ points proportional to caloric deviation.

**Invalid or Undefined Target Fallback:**  
If $C_{\text{target}}$ is zero ($\le 0.0$), negative, `None`, `NaN`, or `Inf`:
- Division by zero is completely avoided.
- $S_{\text{cal}, i}$ is strictly set to $0.0\text{ pts}$ (no arbitrary or misleading points awarded).
- Selection reasoning notes: `"Caloric fitness omitted: target unavailable or non-positive (0.0/50)"`.
- Total score is driven strictly by cuisine preference ($+15$), provenance ($+5$), and variety penalties, completely preserving meaningful non-caloric ranking.

#### 2. Preferred Cuisine Affinity Bonus ($S_{\text{cuisine}, i}$)
Let $\mathcal{C}_{\text{pref}}$ be the set of cuisines chosen in the user's dietary preferences (case-insensitive).  
Let $c_i$ be the cuisine of dish $i$.
$$S_{\text{cuisine}, i} = \begin{cases} 15.0 & \text{if } c_i \in \mathcal{C}_{\text{pref}} \text{ and } \mathcal{C}_{\text{pref}} \neq \emptyset \\ 0.0 & \text{otherwise} \end{cases}$$

#### 3. Nutrition Provenance Bonus ($S_{\text{prov}, i}$)
Dishes backed by verified reference laboratory/USDA nutritional assays receive a provenance reliability boost:
$$S_{\text{prov}, i} = \begin{cases} 5.0 & \text{if } \text{provenance}_i = \text{"verified\_reference\_match"} \\ 0.0 & \text{otherwise} \end{cases}$$

#### 4. Variety / Repetition Penalty ($P_{\text{variety}, i}$)
To guarantee diverse meals across multiple days and within the same day, the engine tracks historical slot assignments $(\text{food\_id}, \text{day})$.
Let $d$ be the current planning day index ($1 \le d \le 7$).  
Let $d_{\text{last}, i}$ be the most recent day dish $i$ was assigned earlier in the plan.
$$P_{\text{variety}, i} = \begin{cases} 
40.0 & \text{if dish } i \text{ was already assigned on the same day } d \\
20.0 & \text{if } d - d_{\text{last}, i} = 1 \text{ (consecutive day repetition)} \\
10.0 & \text{if } d - d_{\text{last}, i} = 2 \text{ (two-day rotation repetition)} \\
0.0 & \text{if } d_{\text{last}, i} \text{ is undefined or } d - d_{\text{last}, i} \ge 3 \text{ (fresh rotation)}
\end{cases}$$

---

### 1.3 Deterministic 4-Tier Tie-Breaking Algorithm
In order to guarantee strict determinism without random selection, ranking ties between candidate dishes with identical overall scores are resolved using a 4-tier lexicographical comparator:

$$\text{Sort Tuple}_i = \left(-\text{round}(S_i, 2), \; -\text{round}(S_{\text{cal}, i}, 2), \; P_{\text{variety}, i}, \; \text{food\_id}_i\right)$$

1. **Tier 1:** Highest total score $S_i$ first.
2. **Tier 2:** Highest caloric fitness $S_{\text{cal}, i}$ first.
3. **Tier 3:** Lowest variety penalty $P_{\text{variety}, i}$ first.
4. **Tier 4:** Ascending alphabetical catalog identifier $\text{food\_id}_i$ (e.g. `dish_falafel_plate_049` before `dish_masala_dosa_001`).

---

## 2. Daily Caloric Allocation Ratios & Redistribution

The user profile specifies daily calorie target $T_{\text{cal}}$ and meal frequency $N_{\text{meals}} \in \{3, 4\}$.

### 2.1 4-Meal Plan (Standard Distribution)
| Meal Slot | Caloric Ratio | Formula | Allocation (for 2,000 kcal) |
|---|---|---|---|
| Breakfast | 25% ($0.25$) | $T_{\text{cal}} \times 0.25$ | $500.0\text{ kcal}$ |
| Lunch | 35% ($0.35$) | $T_{\text{cal}} \times 0.35$ | $700.0\text{ kcal}$ |
| Snack | 10% ($0.10$) | $T_{\text{cal}} \times 0.10$ | $200.0\text{ kcal}$ |
| Dinner | 30% ($0.30$) | $T_{\text{cal}} \times 0.30$ | $600.0\text{ kcal}$ |
| **Total** | **100% ($1.00$)** | $\sum = T_{\text{cal}}$ | **$2,000.0\text{ kcal}$** |

### 2.2 3-Meal Plan (Proportional Redistribution)
When $N_{\text{meals}} = 3$, the snack slot is omitted. The snack's $10\%$ allocation is redistributed across Breakfast, Lunch, and Dinner proportional to their baseline weights ($25 : 35 : 30$, sum $= 90$):

$$\text{Ratio}_{\text{breakfast}} = 0.25 + 0.10 \times \left(\frac{25}{90}\right) = 0.25 + 0.02778 = 0.27778 \quad (27.78\%)$$
$$\text{Ratio}_{\text{lunch}} = 0.35 + 0.10 \times \left(\frac{35}{90}\right) = 0.35 + 0.03889 = 0.38889 \quad (38.89\%)$$
$$\text{Ratio}_{\text{dinner}} = 0.30 + 0.10 \times \left(\frac{30}{90}\right) = 0.30 + 0.03333 = 0.33333 \quad (33.33\%)$$

$$\sum \text{Ratio} = 0.27778 + 0.38889 + 0.33333 = 1.00000 \quad (100.00\%)$$

For a $1,800\text{ kcal}$ target:
- Breakfast: $1,800 \times 0.27778 = 500.0\text{ kcal}$
- Lunch: $1,800 \times 0.38889 = 700.0\text{ kcal}$
- Dinner: $1,800 \times 0.33333 = 600.0\text{ kcal}$
- Total: $1,800.0\text{ kcal}$ (exact mathematical preservation).

---

## 3. Stage 1: Hard Binary Eligibility Filters

Before any score computation occurs, candidates from the 160-dish catalog must pass three binary gatekeepers:

```
Full Catalog (160 dishes)
      │
      ▼
┌───────────────────────────────────────────────┐
│ Gate 1: Culinary Category & Dessert Gate      │
│  - Slot-specific compatibility                │
│  - Strict dessert policy                      │
└───────────────────────────────────────────────┘
      │
      ▼
┌───────────────────────────────────────────────┐
│ Gate 2: Authentic Dietary Flags Gate          │
│  - is_vegetarian, is_vegan, is_gluten_free    │
│  - is_dairy_free, is_nut_free                 │
└───────────────────────────────────────────────┘
      │
      ▼
┌───────────────────────────────────────────────┐
│ Gate 3: Ingredient Exclusion Gate             │
│  - Tokenized case-insensitive substring match │
│  - Specific excluded food IDs                 │
└───────────────────────────────────────────────┘
      │
      ▼
Eligible Candidate Pool (Passed to Stage 2 Scoring)
```

### 3.1 Strict Dessert Policy
From an audit of all 21 catalog dishes with `category == 'dessert'` or `meal_type == 'dessert'`:
- **Pure Desserts (16 dishes):** (`category == 'dessert'` and `meal_type == 'dessert'`)
  - Examples: `dish_gulab_jamun_009`, `dish_tiramisu_021`, `dish_ny_style_cheesecake_077`, `dish_palestinian_knafeh_130`.
  - **Policy:** Strictly excluded from Breakfast, Lunch, Dinner, and Snack slots.
- **Snack-Compatible Desserts (5 dishes):** (`category == 'dessert'` and `meal_type == 'snack'`)
  - Dishes: `dish_chocolate_chip_cookies_074`, `dish_cinnamon_churros_089`, `dish_date_maamoul_140`, `dish_pistachio_halva_141`, `dish_parisian_macarons_155`.
  - **Policy:** Permitted exclusively in Snack slots; excluded from Breakfast, Lunch, and Dinner.

---

## 4. Slot Locking & Interactive Replacement

### 4.1 Slot Locking
- The user can mark any slot as `is_locked = True`.
- During regeneration:
  - Locked slots retain their existing `food_id`, portion weight, and nutrients.
  - The engine indexes locked slots and registers their dishes in `recent_assignments` and `same_day_dishes`.
  - Variety penalties apply to subsequent slots to avoid duplicating the locked dish.

### 4.2 Single Slot Replacement
- Endpoint: `POST /api/nutrition/plan/replace-item`.
- Input: `slot_id`, `current_food_id`, optional `exclude_food_ids`, and `existing_slots`.
- Execution:
  1. Identifies slot category and target calories.
  2. Constructs exclusion set: $\{\text{current\_food\_id}\} \cup \text{exclude\_food\_ids}$.
  3. Reconstructs variety context from `existing_slots`.
  4. Filters eligible candidates.
  5. Computes multi-objective scores and selects the #1 candidate.
  6. Recalculates combined nutrients for the day.
  7. Returns updated slot and recalculated day summary.

---

## 5. SQLite Persistence Schema

Saved meal plans are stored in the `saved_meal_plans` table:

```sql
CREATE TABLE IF NOT EXISTS saved_meal_plans (
    plan_id TEXT PRIMARY KEY,
    profile_id TEXT NOT NULL,
    plan_name TEXT NOT NULL,
    planning_period TEXT NOT NULL,
    plan_data_json TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (profile_id) REFERENCES user_profiles(profile_id) ON DELETE CASCADE
);
```

- Indexes: Covered by Primary Key (`plan_id`) and foreign key (`profile_id`).
- Profile isolation: Every query filters by `profile_id = :profile_id`.
- Cascade deletion: Deleting a profile automatically removes all associated meal plans.

