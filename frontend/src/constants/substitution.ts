/**
 * frontend/src/constants/substitution.ts
 * Reference food metadata, dietary restrictions, and wellness goal configurations.
 */

import type { DietaryRestriction, WellnessGoal } from '@/types/substitution';

export interface ReferenceFoodItem {
  key: string;
  name: string;
  category: string;
}

export const REFERENCE_FOODS: ReferenceFoodItem[] = [
  { key: 'french_fries', name: 'French Fries', category: 'Sides & Fried Foods' },
  { key: 'pizza', name: 'Cheese Pizza', category: 'Baked Dishes & Entrees' },
  { key: 'hamburger', name: 'Hamburger', category: 'Sandwiches & Burgers' },
  { key: 'edamame', name: 'Edamame', category: 'Legumes & Appetizers' },
  { key: 'falafel', name: 'Falafel', category: 'Mediterranean & Middle Eastern' },
  { key: 'chicken_curry', name: 'Chicken Curry', category: 'Curries & Stews' },
  { key: 'steak', name: 'Beef Steak (Strip Loin)', category: 'Meat & Poultry' },
  { key: 'sushi', name: 'Sushi (California Roll)', category: 'Seafood & Rice Dishes' },
  { key: 'caesar_salad', name: 'Caesar Salad', category: 'Salads & Greens' },
  { key: 'samosa', name: 'Samosa (Potato & Pea)', category: 'Indian Snacks & Street Food' },
  { key: 'apple_pie', name: 'Apple Pie', category: 'Desserts & Baked Goods' },
  { key: 'ice_cream', name: 'Vanilla Ice Cream', category: 'Frozen Desserts' },
];

export const SUPPORTED_CATEGORIES: string[] = [
  'Baked Dishes & Entrees',
  'Curries & Stews',
  'Desserts & Baked Goods',
  'Frozen Desserts',
  'Indian Snacks & Street Food',
  'Legumes & Appetizers',
  'Meat & Poultry',
  'Mediterranean & Middle Eastern',
  'Salads & Greens',
  'Sandwiches & Burgers',
  'Seafood & Rice Dishes',
  'Sides & Fried Foods',
];

export const SUPPORTED_CUISINES: string[] = [
  'American',
  'Asian',
  'Fast Food',
  'Indian',
  'Italian',
  'Japanese',
  'Mediterranean',
  'Middle Eastern',
  'South Asian',
  'Western',
];

export interface DietaryRestrictionConfig {
  id: DietaryRestriction;
  label: string;
  description: string;
}

export const DIETARY_RESTRICTIONS_CONFIG: DietaryRestrictionConfig[] = [
  { id: 'vegan', label: 'Vegan', description: 'Plant-derived only; excludes all animal products' },
  { id: 'vegetarian', label: 'Vegetarian', description: 'Lacto-ovo vegetarian; excludes meat, poultry, fish' },
  { id: 'dairy_free', label: 'Dairy-Free', description: 'Excludes cow/mammalian dairy products' },
  { id: 'gluten_free', label: 'Gluten-Free', description: 'Excludes wheat, barley, rye, and triticale' },
];

export interface WellnessGoalConfig {
  id: WellnessGoal;
  label: string;
  description: string;
  metricLabel: string;
}

export const WELLNESS_GOALS_CONFIG: WellnessGoalConfig[] = [
  {
    id: 'calorie_reduction',
    label: 'Calorie Reduction',
    description: 'Prioritizes lower caloric density',
    metricLabel: 'kcal/100g',
  },
  {
    id: 'high_protein',
    label: 'High Protein',
    description: 'Prioritizes protein per 100 kcal',
    metricLabel: 'g protein/100 kcal',
  },
  {
    id: 'low_sodium',
    label: 'Low Sodium',
    description: 'Prioritizes lower sodium content',
    metricLabel: 'mg sodium/100g',
  },
  {
    id: 'low_saturated_fat',
    label: 'Low Saturated Fat',
    description: 'Prioritizes lower saturated fat density',
    metricLabel: 'g sat. fat/100g',
  },
  {
    id: 'high_fiber',
    label: 'High Fiber',
    description: 'Prioritizes higher dietary fiber density',
    metricLabel: 'g fiber/100g',
  },
];

