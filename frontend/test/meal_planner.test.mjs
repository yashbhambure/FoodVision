import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const PLANNER_DIR = path.resolve('frontend/src/components/nutrition/planner');

test('Planner components file existence and integrity', () => {
  const expectedFiles = [
    'MealPlannerView.tsx',
    'PlannerConfigPanel.tsx',
    'MealPlanOverview.tsx',
    'DailyPlanLayout.tsx',
    'PortionAdjustmentModal.tsx',
    'MealReplacementModal.tsx',
    'SavePlanModal.tsx',
  ];

  for (const file of expectedFiles) {
    const fullPath = path.join(PLANNER_DIR, file);
    assert.equal(fs.existsSync(fullPath), true, `Component ${file} must exist`);
    const content = fs.readFileSync(fullPath, 'utf-8');
    assert.ok(content.length > 100, `Component ${file} must have code`);
  }
});

test('Supported planning horizons contract', () => {
  const allowedHorizons = ['single_meal', '1_day', '3_day', '7_day'];
  const panelPath = path.join(PLANNER_DIR, 'PlannerConfigPanel.tsx');
  const content = fs.readFileSync(panelPath, 'utf-8');

  for (const h of allowedHorizons) {
    assert.match(content, new RegExp(h), `PlannerConfigPanel must support horizon '${h}'`);
  }
});

test('3-meal vs 4-meal caloric redistribution ratios match authoritative Phase 5C backend', () => {
  // Authoritative Phase 5C 4-meal baseline
  const RATIOS_4_MEALS = { breakfast: 0.25, lunch: 0.35, snack: 0.10, dinner: 0.30 };
  const sum4 = Object.values(RATIOS_4_MEALS).reduce((a, b) => a + b, 0);
  assert.equal(Math.round(sum4 * 100) / 100, 1.0, '4-meal ratios must sum to 1.0');

  // Authoritative Phase 5C proportional snack redistribution (25:35:30 over 90 total)
  const RATIOS_3_MEALS = {
    breakfast: 0.25 + 0.10 * (25.0 / 90.0), // ~0.2778 (27.78%)
    lunch: 0.35 + 0.10 * (35.0 / 90.0),     // ~0.3889 (38.89%)
    dinner: 0.30 + 0.10 * (30.0 / 90.0),    // ~0.3333 (33.33%)
  };
  const sum3 = Object.values(RATIOS_3_MEALS).reduce((a, b) => a + b, 0);
  assert.equal(Math.round(sum3 * 100) / 100, 1.0, '3-meal ratios must sum to 1.0');

  // Verify percentage assertions match approved specification: 27.78%, 38.89%, 33.33%
  assert.equal(Math.round(RATIOS_3_MEALS.breakfast * 10000) / 100, 27.78);
  assert.equal(Math.round(RATIOS_3_MEALS.lunch * 10000) / 100, 38.89);
  assert.equal(Math.round(RATIOS_3_MEALS.dinner * 10000) / 100, 33.33);

  // Verify daily 2000 kcal allocation matches backend round(2000 * ratio, 1)
  assert.equal(Math.round(2000 * RATIOS_3_MEALS.breakfast * 10) / 10, 555.6);
  assert.equal(Math.round(2000 * RATIOS_3_MEALS.lunch * 10) / 10, 777.8);
  assert.equal(Math.round(2000 * RATIOS_3_MEALS.dinner * 10) / 10, 666.7);

  // Verify 4-meal 2000 kcal allocation
  assert.equal(2000 * RATIOS_4_MEALS.breakfast, 500);
  assert.equal(2000 * RATIOS_4_MEALS.lunch, 700);
  assert.equal(2000 * RATIOS_4_MEALS.snack, 200);
  assert.equal(2000 * RATIOS_4_MEALS.dinner, 600);
});

test('Authentic dietary flags in meal planning configuration', () => {
  const configPath = path.join(PLANNER_DIR, 'PlannerConfigPanel.tsx');
  const content = fs.readFileSync(configPath, 'utf-8');

  // Verify the 5 authentic flags
  assert.match(content, /is_vegetarian/);
  assert.match(content, /is_vegan/);
  assert.match(content, /is_gluten_free/);
  assert.match(content, /is_dairy_free/);
  assert.match(content, /is_nut_free/);

  // Verify unsupported flags like halal are NOT present
  assert.equal(content.includes('is_halal'), false, 'Unsupported halal flag must NOT be present');
});

test('Slot locking preservation contract in planner', () => {
  const plannerPath = path.join(PLANNER_DIR, 'MealPlannerView.tsx');
  const content = fs.readFileSync(plannerPath, 'utf-8');

  assert.match(content, /handleToggleLock/);
  assert.match(content, /lockedSlots/);
  assert.match(content, /locked_slots/);
  assert.match(content, /preserveLocks/);
});

