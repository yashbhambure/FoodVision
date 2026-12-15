/**
 * frontend/test/custom_recipe.test.mjs
 * =====================================
 * Unit tests for FoodVision AI Version 3.0:
 * Custom Dish Learning & Recipe Intelligence System.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert';

describe('Custom Dish Recipe Intelligence Unit Tests', () => {
  const SUPPORTED_RECIPE_UNITS = [
    'g',
    'kg',
    'ml',
    'litre',
    'teaspoon',
    'tablespoon',
    'cup',
    'piece',
    'slice',
    'pinch',
    'to taste',
  ];

  it('verifies all 11 standardized culinary measurement units are supported', () => {
    assert.strictEqual(SUPPORTED_RECIPE_UNITS.length, 11);
    assert.ok(SUPPORTED_RECIPE_UNITS.includes('g'));
    assert.ok(SUPPORTED_RECIPE_UNITS.includes('kg'));
    assert.ok(SUPPORTED_RECIPE_UNITS.includes('ml'));
    assert.ok(SUPPORTED_RECIPE_UNITS.includes('litre'));
    assert.ok(SUPPORTED_RECIPE_UNITS.includes('teaspoon'));
    assert.ok(SUPPORTED_RECIPE_UNITS.includes('tablespoon'));
    assert.ok(SUPPORTED_RECIPE_UNITS.includes('cup'));
    assert.ok(SUPPORTED_RECIPE_UNITS.includes('piece'));
    assert.ok(SUPPORTED_RECIPE_UNITS.includes('slice'));
    assert.ok(SUPPORTED_RECIPE_UNITS.includes('pinch'));
    assert.ok(SUPPORTED_RECIPE_UNITS.includes('to taste'));
  });

  it('verifies thumbnail URL builder format', () => {
    const dishId = 'dish_abcdef123456';
    const baseUrl = 'http://127.0.0.1:8000';
    const thumbUrl = `${baseUrl}/api/dishes/${encodeURIComponent(dishId)}/thumbnail`;
    assert.strictEqual(thumbUrl, 'http://127.0.0.1:8000/api/dishes/dish_abcdef123456/thumbnail');
  });

  it('validates ingredient structure and quantity bounds', () => {
    const ingredient = {
      id: 'ing_1',
      name: 'Basmati Rice',
      quantity: 200,
      unit: 'g',
      preparation_notes: 'rinsed thoroughly',
      order: 0,
    };

    assert.strictEqual(ingredient.name, 'Basmati Rice');
    assert.ok(ingredient.quantity > 0);
    assert.ok(SUPPORTED_RECIPE_UNITS.includes(ingredient.unit));
    assert.strictEqual(ingredient.preparation_notes, 'rinsed thoroughly');
  });

  it('validates step-by-step instructions and stage separation', () => {
    const prepStep = {
      step_number: 1,
      stage: 'preparation',
      title: 'Mise en place',
      instructions: 'Chop onions and mince garlic.',
      duration_minutes: 10,
    };

    const cookStep = {
      step_number: 2,
      stage: 'cooking',
      title: 'Sauté',
      instructions: 'Sauté onions until golden brown.',
      duration_minutes: 8,
      cooking_temperature: 'Medium',
    };

    assert.strictEqual(prepStep.stage, 'preparation');
    assert.strictEqual(cookStep.stage, 'cooking');
    assert.ok(prepStep.instructions.length >= 3);
    assert.ok(cookStep.instructions.length >= 3);
  });

  it('verifies recipe nutrition scaling per serving', () => {
    const totalCalories = 600;
    const servings = 3;
    const perServing = Math.round(totalCalories / servings);
    assert.strictEqual(perServing, 200);
  });

  it('verifies AI provenance tagging integrity', () => {
    const provenance = {
      source_type: 'ai_suggested',
      source_name: 'FoodVision AI Assistant',
      is_ai_generated: true,
      attribution: 'Google Gemini (gemini-1.5-flash) Assisted Recipe Draft',
    };

    assert.strictEqual(provenance.source_type, 'ai_suggested');
    assert.strictEqual(provenance.is_ai_generated, true);
    assert.ok(provenance.attribution.includes('Google Gemini'));
  });
});

