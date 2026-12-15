# FOODVISION AI — SCIENTIFIC LIMITATIONS & DATA PROVENANCE
## Methodological Assumptions, Scientific Boundaries, and Data Verification Report

**Project:** FoodVision AI  
**Release:** Version 2.0 (Phase 5F Final Release)  
**Document Classification:** Scientific Methodology & Advisory Reference  
**Date:** November 7, 2026  
**Status:** AUTHORITATIVE  

---

## 1. MANDATORY SCIENTIFIC & MEDICAL ADVISORY NOTICE

> [!IMPORTANT]
> **FoodVision AI is an educational, self-monitoring lifestyle tool. It is NOT a medical device, diagnostic system, or certified clinical nutrition platform.**
> - All classification outcomes, ingredient segmentations, and nutritional metrics are algorithmic estimates derived from computer vision and reference food composition tables.
> - The software does **not** provide medical advice, diagnosis, treatment, or dietary prescriptions for clinical conditions (e.g. diabetes, renal failure, celiac disease, or acute metabolic disorders).
> - Users requiring therapeutic dietary management must consult a licensed physician, registered dietitian, or certified clinical nutritionist.

---

## 2. FOOD CLASSIFICATION SCIENTIFIC BOUNDARIES

### 2.1 Model Scope & Dataset Constraints
- **Core Classifier:** ConvNeXt-Tiny neural network trained on the Food-101 benchmark dataset.
- **Discrete Closed-Set Vocabulary:** The classifier vocabulary is strictly restricted to **101 discrete food categories**.
- **Out-of-Distribution Handling:** When presented with food items outside the 101 Food-101 categories (or non-food objects), the network projects features onto the closest category in its learned embedding space. Softmax probabilities reflect mathematical relative confidence across the 101 classes, **not** absolute certainty of correctness.

### 2.2 Visual Ambiguity & Multi-Item Dishes
- **Single-Label Restriction:** ConvNeXt-Tiny outputs a single primary predicted class. In multi-item meals (e.g. a thali plate containing rice, dal, roti, and curry), the network typically identifies the visually dominant dish or the texture most closely matching its training distribution.
- **Occlusion and Lighting:** Severe visual occlusion, atypical garnishing, sauce coverage, extreme lighting angles, or non-standard presentation can alter feature representations and lead to misclassification.

---

## 3. SEMANTIC INGREDIENT SEGMENTATION STATUS

### 3.1 Initialized Baseline Segmenter
- **Architecture:** MobileNetV3-Large backbone with LR-ASPP segmentation head (`backend/checkpoints/ingredient_segmenter_v1.pth`).
- **Baseline-Only Status:** The current ingredient segmenter is an **initialized architectural baseline**. In accordance with strict project disclosures, it has **not** undergone fine-tuning on large-scale segmentation benchmarks (such as FoodSeg103) and must **not** be represented as a production-grade ingredient detector.

### 3.2 Physical Limitations of Surface Vision
- **Inability to Detect Hidden Ingredients:** Optical camera recognition can only evaluate visible surface pixels. It cannot detect:
  1. Internal ingredients within enclosed or stuffed foods (e.g. samosa fillings, burrito interiors, ravioli stuffing).
  2. Dissolved seasonings, salts, added sugars, or syrups.
  3. Cooking oils, butter, ghee, or hidden fats absorbed into foods.
  4. Powdered spices, marinades, or binders.
- **Allergen Detection Impossibility:** Camera vision **cannot detect microscopic allergen residues**, cross-contamination in prep kitchens, or hidden allergens (e.g. peanut oil, gluten thickeners, shellfish extracts). FoodVision AI provides **no guarantee of allergen-free output**.

---

## 4. NUTRITION CALCULATION METHODOLOGY & ASSUMPTIONS

### 4.1 Linear Deterministic Portion Scaling
Nutritional values in FoodVision AI are not measured dynamically from image pixels. Instead, they derive deterministically from curated catalog reference values using linear mass scaling:

$$N_{\text{consumed}} = N_{\text{reference}} \times \left(\frac{W_{\text{consumed}}}{W_{\text{reference}}}\right)$$

where:
- $N_{\text{reference}}$: Nutrient content (energy, protein, carbs, fat, fiber, sodium) per reference mass.
- $W_{\text{reference}}$: Reference mass in grams (standard portion weight or 100g basis).
- $W_{\text{consumed}}$: Consumed portion weight in grams (user-entered or catalog default).

### 4.2 Mass Estimation Limitation
- **Zero Direct Mass Measurement:** A standard 2D digital image lacks volumetric depth, density, and mass data.
- **Required User Input:** The user must confirm or input portion weight in grams ($W_{\text{consumed}}$). Catalog default portions (e.g. 220g for Masala Dosa, 150g for Dal Tadka) represent population culinary averages and may deviate significantly from actual restaurant or home servings.

---

## 5. CATALOG DATA PROVENANCE & USDA VERIFICATION

FoodVision AI integrates a curated 160-dish reference catalog (`backend/data/discovery_catalog_v2.json`) covering Indian and international cuisines.

### 5.1 Provenance Classification

| Provenance Category | Dish Count | Percentage | Data Source / Verification Standard |
| :--- | :---: | :---: | :--- |
| **USDA Verified (`verified_usda_match`)** | **12** | 7.5% | Formally matched and verified against the USDA FoodData Central SR Legacy database with explicit NDB numbers. |
| **Estimated Reference (`estimated_reference_match`)** | **148** | 92.5% | Derived from standardized regional recipe specifications, culinary composition tables, and standard portion weights. |
| **Total Catalog Dishes** | **160** | 100.0% | Complete culinary reference catalog. |

### 5.2 The 12 USDA Verified Dishes:
1. `dish_apple_pie_001` (NDB: 19312)
2. `dish_caesar_salad_001` (NDB: 21258)
3. `dish_cheesecake_001` (NDB: 19173)
4. `dish_chicken_wings_001` (NDB: 05100)
5. `dish_french_fries_001` (NDB: 21238)
6. `dish_grilled_cheese_001` (NDB: 21267)
7. `dish_hamburger_001` (NDB: 21441)
8. `dish_hot_dog_001` (NDB: 21118)
9. `dish_macaroni_and_cheese_001` (NDB: 22908)
10. `dish_pancakes_001` (NDB: 18292)
11. `dish_pizza_margherita_001` (NDB: 21299)
12. `dish_spaghetti_bolognese_001` (NDB: 22914)

All remaining 148 dishes (including all regional Indian dishes like Masala Dosa, Biryani, Butter Chicken, Dal Tadka, and Idli) are explicitly tagged as `estimated_reference_match` in API responses and frontend badges.

---

## 6. HEALTH & DIETARY BOUNDARY ENFORCEMENT

### 6.1 Supported Dietary Flags
FoodVision AI supports exactly **five** binary dietary preference flags:
1. `is_vegetarian` (Excludes meat, poultry, fish, seafood)
2. `is_vegan` (Excludes all animal-derived foods including dairy and honey)
3. `is_gluten_free` (Excludes wheat, barley, rye, and triticale)
4. `is_dairy_free` (Excludes milk, butter, cheese, ghee, yogurt, cream)
5. `is_nut_free` (Excludes tree nuts and peanuts)

### 6.2 Prohibited Inferences
- **No Halal Inference:** In accordance with non-negotiable project boundaries, the software does **not** evaluate, verify, or infer halal certification or status. Halal requires certified slaughter methodology and ritual oversight that cannot be established via culinary categorization or visual inspection.
- **No Automatic Target Modification:** User nutrition goals (e.g. `weight_loss`, `muscle_gain`, `endurance`) are user preference labels. They do **not** automatically override calibrated daily targets without explicit user target adjustment.

---

## 7. PROGRESS ANALYTICS & TIMEZONE ASSUMPTIONS

1. **Unlogged Days vs. Zero Intake:** If a user logs no meals on a given day, the system records that day as **unlogged (zero data)**, rather than assuming zero caloric intake. In weekly averages, only eligible logged days are included in the denominator:
   $$\bar{C} = \frac{\sum_{d \in D_{\text{logged}}} C_d}{|D_{\text{logged}}|}$$
2. **Planned Meals vs. Consumed Meals:** Meal plans generated by the Smart Meal Planning Engine represent projected nutritional blueprints. They are **not** counted as consumed intake in nutrition analytics until the user explicitly records them via `POST /api/nutrition/logs`.
3. **Timezone Normalization:** Date-boundary slicing uses standard IANA timezone identifiers (e.g. `Asia/Kolkata`). Day windows run from local 00:00:00 to 23:59:59.999, preventing timezone skew between UTC database timestamps and local calendar dates.

