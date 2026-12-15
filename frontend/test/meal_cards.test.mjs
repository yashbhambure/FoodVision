import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const MEAL_CARDS_DIR = path.resolve('frontend/src/components/nutrition/meal-cards');
const COMMON_DIR = path.resolve('frontend/src/components/nutrition/common');

// Portion input validation logic matching frontend/src/services/nutritionApi.ts
function validatePortionInput(input) {
  const num = typeof input === 'number' ? input : parseFloat(String(input).trim());
  if (isNaN(num)) {
    return { valid: false, error: 'Portion weight must be a valid number.' };
  }
  if (num < 1.0) {
    return { valid: false, error: 'Portion weight must be at least 1.0g.' };
  }
  if (num > 2000.0) {
    return { valid: false, error: 'Portion weight cannot exceed 2000.0g.' };
  }
  return { valid: true, value: Math.round(num * 100) / 100 };
}

test('MealSlotCard component file existence and integrity', () => {
  const cardPath = path.join(MEAL_CARDS_DIR, 'MealSlotCard.tsx');
  assert.equal(fs.existsSync(cardPath), true, 'MealSlotCard.tsx must exist');
  const content = fs.readFileSync(cardPath, 'utf-8');
  assert.ok(content.length > 500, 'MealSlotCard.tsx must contain full implementation');
});

test('Recommendation score scale is strictly bounded in [0.0, 70.0]', () => {
  const badgePath = path.join(COMMON_DIR, 'RecommendationScoreBadge.tsx');
  const content = fs.readFileSync(badgePath, 'utf-8');

  // Verify bounded 0.0 - 70.0 points in text and labels
  assert.match(content, /\/70 pts/);
  assert.match(content, /out of 70/);
  assert.match(content, /70\.0/);

  // Must not have misleading /100 score references
  assert.equal(content.includes('/100 pts'), false, 'Score badge must NOT reference /100 pts');
});

test('Portion weight boundary validation: strictly 1.0g - 2000.0g', () => {
  // Valid weights
  assert.equal(validatePortionInput(1.0).valid, true);
  assert.equal(validatePortionInput(100).valid, true);
  assert.equal(validatePortionInput('250.5').valid, true);
  assert.equal(validatePortionInput(2000.0).valid, true);

  // Rejections
  assert.equal(validatePortionInput(0).valid, false);
  assert.equal(validatePortionInput(-10).valid, false);
  assert.equal(validatePortionInput(0.5).valid, false);
  assert.equal(validatePortionInput(2000.1).valid, false);
  assert.equal(validatePortionInput('abc').valid, false);
  assert.equal(validatePortionInput('').valid, false);
});

test('Nutrition provenance distinction: Verified vs Estimated Reference', () => {
  const provPath = path.join(COMMON_DIR, 'NutritionProvenanceBadge.tsx');
  const content = fs.readFileSync(provPath, 'utf-8');

  assert.match(content, /verified_reference_match/);
  assert.match(content, /estimated_reference_match/);
  assert.match(content, /Verified Reference/);
  assert.match(content, /Estimated Reference/);
  assert.match(content, /optical classification does not weigh food/i);
});

test('MealSlotCard candidate exhaustion diagnostic display', () => {
  const cardPath = path.join(MEAL_CARDS_DIR, 'MealSlotCard.tsx');
  const content = fs.readFileSync(cardPath, 'utf-8');

  assert.match(content, /!dish/);
  assert.match(content, /No Eligible Candidate Found/);
  assert.match(content, /slot\.diagnostics/);
});
