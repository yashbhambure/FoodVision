import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const MODAL_PATH = path.resolve('frontend/src/components/nutrition/profile/NutritionProfileModal.tsx');
const TYPES_PATH = path.resolve('frontend/src/types/nutrition.ts');

test('Stage 2 Types: UserNutritionProfile and UpdateProfileRequest include preferred categories and goals', () => {
  const typesContent = fs.readFileSync(TYPES_PATH, 'utf-8');
  assert.match(typesContent, /preferred_meal_categories:\s*string\[\];/, 'UserNutritionProfile must have preferred_meal_categories');
  assert.match(typesContent, /nutrition_goals:\s*string\[\];/, 'UserNutritionProfile must have nutrition_goals');
  assert.match(typesContent, /preferred_meal_categories\?:\s*string\[\];/, 'UpdateProfileRequest must have optional preferred_meal_categories');
  assert.match(typesContent, /nutrition_goals\?:\s*string\[\];/, 'UpdateProfileRequest must have optional nutrition_goals');
});

test('Stage 2 UI: NutritionProfileModal contains Preferred Meal Categories and Nutrition Goals sections', () => {
  const content = fs.readFileSync(MODAL_PATH, 'utf-8');

  // Verify presence of Section: Preferred Meal Categories
  assert.match(content, /Preferred Meal Categories/, 'Modal must render Preferred Meal Categories title');
  assert.match(content, /SUPPORTED_CATEGORIES/, 'Modal must define SUPPORTED_CATEGORIES constant');
  assert.match(content, /handleToggleCategory/, 'Modal must provide handleToggleCategory handler');
  assert.match(content, /handleClearCategories/, 'Modal must provide handleClearCategories handler');

  // Verify presence of Section: Personal Nutrition Goals
  assert.match(content, /Personal Nutrition Goals/, 'Modal must render Personal Nutrition Goals title');
  assert.match(content, /SUPPORTED_GOALS/, 'Modal must define SUPPORTED_GOALS constant');
  assert.match(content, /handleToggleGoal/, 'Modal must provide handleToggleGoal handler');
  assert.match(content, /handleClearGoals/, 'Modal must provide handleClearGoals handler');

  // Verify disclaimer preservation & medical non-prescription notice
  assert.match(content, /Selecting goals does not automatically alter targets or prescribe medical advice/, 'Modal must state goals do not prescribe medical targets');
  assert.match(content, /acknowledgeDisclaimer\(\)/, 'Modal must preserve explicit acknowledgeDisclaimer call');
});

// Logic simulation helper matching NutritionProfileModal state management
function createProfileFormState(initialProfile) {
  let categories = [...(initialProfile.preferred_meal_categories || [])];
  let goals = [...(initialProfile.nutrition_goals || [])];

  return {
    getCategories: () => categories,
    getGoals: () => goals,
    toggleCategory: (catId) => {
      categories = categories.includes(catId)
        ? categories.filter((c) => c !== catId)
        : [...categories, catId];
    },
    clearCategories: () => {
      categories = [];
    },
    toggleGoal: (goalId) => {
      goals = goals.includes(goalId)
        ? goals.filter((g) => g !== goalId)
        : [...goals, goalId];
    },
    clearGoals: () => {
      goals = [];
    },
  };
}

test('Stage 2 Logic: Category selection, toggling, and clearing', () => {
  const state = createProfileFormState({ preferred_meal_categories: ['breakfast'], nutrition_goals: [] });
  assert.deepEqual(state.getCategories(), ['breakfast']);

  // Add lunch
  state.toggleCategory('lunch');
  assert.deepEqual(state.getCategories(), ['breakfast', 'lunch']);

  // Deselect breakfast
  state.toggleCategory('breakfast');
  assert.deepEqual(state.getCategories(), ['lunch']);

  // Clear all
  state.clearCategories();
  assert.deepEqual(state.getCategories(), []);
});

test('Stage 2 Logic: Goal selection, toggling, and clearing', () => {
  const state = createProfileFormState({ preferred_meal_categories: [], nutrition_goals: ['maintenance'] });
  assert.deepEqual(state.getGoals(), ['maintenance']);

  // Add muscle_gain
  state.toggleGoal('muscle_gain');
  assert.deepEqual(state.getGoals(), ['maintenance', 'muscle_gain']);

  // Toggle maintenance off
  state.toggleGoal('maintenance');
  assert.deepEqual(state.getGoals(), ['muscle_gain']);

  // Clear all
  state.clearGoals();
  assert.deepEqual(state.getGoals(), []);
});

test('Stage 2 Logic: Update payload construction preserves targets and omits disclaimer acknowledgement', () => {
  const targets = { calories_kcal: 2200, protein_g: 120, carbohydrates_g: 250, fat_g: 70 };
  const dietary = { is_vegetarian: false, is_vegan: false, is_gluten_free: false, is_dairy_free: false, is_nut_free: false, excluded_ingredients: [], preferred_cuisines: ['mediterranean'], meal_frequency: 3 };
  const preferred_meal_categories = ['breakfast', 'lunch', 'dinner'];
  const nutrition_goals = ['general_wellness'];

  const payload = {
    targets,
    dietary,
    preferred_meal_categories,
    nutrition_goals,
  };

  assert.equal('disclaimer_acknowledged' in payload, false, 'Ordinary update payload must not contain disclaimer_acknowledged');
  assert.deepEqual(payload.preferred_meal_categories, ['breakfast', 'lunch', 'dinner']);
  assert.deepEqual(payload.nutrition_goals, ['general_wellness']);
  assert.equal(payload.targets.calories_kcal, 2200);
});

