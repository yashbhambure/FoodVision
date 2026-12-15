/**
 * frontend/src/types/nutrition_v3.ts
 * ===================================
 * TypeScript definitions for FoodVision AI Phase 6F:
 * Advanced Personalized Nutrition Intelligence.
 */

export interface MealFrequencyInsight {
  meal_category: "breakfast" | "lunch" | "dinner" | "snack";
  count: number;
  percentage: number;
  average_calories: number | null;
}

export interface FoodDiversityMetrics {
  unique_foods_count: number;
  total_logged_entries: number;
  diversity_ratio: number;
  shannon_entropy: number;
  diversity_grade: "low" | "moderate" | "high" | "diverse";
  unique_cuisines_count: number;
  unique_categories_count: number;
}

export interface WeekOverWeekDelta {
  current_period_average: number | null;
  previous_period_average: number | null;
  absolute_delta: number | null;
  percentage_delta: number | null;
  direction: "increased" | "decreased" | "stable" | "insufficient_data";
}

export interface NutritionalTrendComparison {
  calories: WeekOverWeekDelta;
  protein_g: WeekOverWeekDelta;
  carbs_g: WeekOverWeekDelta;
  fat_g: WeekOverWeekDelta;
  fiber_g: WeekOverWeekDelta | null;
  sodium_mg: WeekOverWeekDelta | null;
  current_logged_days: number;
  previous_logged_days: number;
  completeness_note: string;
}

export interface RepeatedMealPattern {
  food_id: string;
  dish_name: string;
  log_count: number;
  percentage_of_meals: number;
  monotony_flag: boolean;
  suggestion: string;
}

export interface CuisineExposureItem {
  cuisine: string;
  count: number;
  percentage: number;
}

export interface AdvancedNutritionInsightsResponse {
  success: boolean;
  has_data: boolean;
  profile_id: string;
  analysis_period: string;
  start_date: string;
  end_date: string;
  total_meals_logged: number;
  logged_days_count: number;
  frequency_patterns: MealFrequencyInsight[];
  diversity_metrics: FoodDiversityMetrics;
  week_over_week_trends: NutritionalTrendComparison;
  repeated_patterns: RepeatedMealPattern[];
  cuisine_exposure: CuisineExposureItem[];
  summary_takeaways: string[];
  disclaimers: string[];
}

export interface PersonalizedFoodRecommendation {
  recommendation_id: string;
  food_id: string;
  food_name: string;
  cuisine: string;
  category: string;
  serving_weight_g: number;
  calories_kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fiber_g: number | null;
  recommendation_type: "variety" | "nutrient_gap" | "substitution" | "low_repetition";
  reason: string;
  source_data: string;
  applicable_dietary_constraints: string[];
  uncertainty_or_limitation: string;
  disclaimer: string;
}

export interface PersonalizedRecommendationsResponse {
  success: boolean;
  profile_id: string;
  active_dietary_constraints: string[];
  total_recommendations: number;
  recommendations: PersonalizedFoodRecommendation[];
  explanation_summary: string;
  disclaimer: string;
}

export interface ContextualSubstitutionItem {
  original_food_id: string;
  original_dish_name: string;
  substitute_food_id: string;
  substitute_dish_name: string;
  cuisine_compatibility: number;
  dietary_compatibility: boolean;
  calories_delta: number;
  protein_delta_g: number;
  tradeoff_explanation: string;
}

export interface ContextualSubstitutionsResponse {
  success: boolean;
  base_food_id: string;
  base_dish_name: string;
  substitutions: ContextualSubstitutionItem[];
  disclaimer: string;
}
