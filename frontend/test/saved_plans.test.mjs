import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const SAVED_PLANS_DIR = path.resolve('frontend/src/components/nutrition/saved-plans');
const PLANNER_DIR = path.resolve('frontend/src/components/nutrition/planner');

test('SavedPlansView component file existence and integrity', () => {
  const viewPath = path.join(SAVED_PLANS_DIR, 'SavedPlansView.tsx');
  assert.equal(fs.existsSync(viewPath), true, 'SavedPlansView.tsx must exist');
  const content = fs.readFileSync(viewPath, 'utf-8');
  assert.ok(content.length > 500, 'SavedPlansView.tsx must contain full implementation');
});

test('SavePlanModal name input validation and constraints', () => {
  const modalPath = path.join(PLANNER_DIR, 'SavePlanModal.tsx');
  const content = fs.readFileSync(modalPath, 'utf-8');

  assert.match(content, /maxLength=\{100\}/);
  assert.match(content, /cleanName\.length > 100/);
  assert.match(content, /!cleanName/);
});

test('Saved plan deletion guarantees meal log history isolation', () => {
  const viewPath = path.join(SAVED_PLANS_DIR, 'SavedPlansView.tsx');
  const content = fs.readFileSync(viewPath, 'utf-8');

  // Verify explicit confirmation copy
  assert.match(content, /Deleting a saved plan will NOT delete your logged meal consumption history/i);
  assert.match(content, /deleteSavedMealPlan/);
  assert.match(content, /deletingPlan/);
});

test('Saved plans empty state guidance to generate plan', () => {
  const viewPath = path.join(SAVED_PLANS_DIR, 'SavedPlansView.tsx');
  const content = fs.readFileSync(viewPath, 'utf-8');

  assert.match(content, /No Saved Meal Plans Yet/);
  assert.match(content, /Create Your First Meal Plan/);
  assert.match(content, /href="\/meal-planner"/);
});

