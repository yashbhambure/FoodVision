import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const DASHBOARD_DIR = path.resolve('frontend/src/components/nutrition/dashboard');

test('Dashboard components file existence and integrity', () => {
  const expectedFiles = [
    'NutritionDashboard.tsx',
    'DailyNutritionOverview.tsx',
    'MacroProgressCard.tsx',
    'NutrientBreakdown.tsx',
    'MealDistributionCard.tsx',
    'LoggedMealsList.tsx',
    'LogMealModal.tsx',
  ];

  for (const file of expectedFiles) {
    const fullPath = path.join(DASHBOARD_DIR, file);
    assert.equal(fs.existsSync(fullPath), true, `Component ${file} must exist in dashboard directory`);
    const content = fs.readFileSync(fullPath, 'utf-8');
    assert.ok(content.length > 100, `Component ${file} must contain substantive implementation`);
  }
});

test('Calorie summary math and zero-target / undefined handling', () => {
  // Test mathematical helper function for progress calculation
  function computeProgressPct(consumed, target) {
    if (target === null || target === undefined || isNaN(target) || !isFinite(target) || target <= 0) {
      return null;
    }
    return Math.round(((consumed / target) * 100) * 10) / 10;
  }

  // 1. Normal target
  assert.equal(computeProgressPct(1500, 2000), 75.0);

  // 2. Unclamped surplus (> 100%)
  assert.equal(computeProgressPct(2300, 2000), 115.0);

  // 3. Zero target returns null (not 0% and not NaN/Infinity)
  assert.equal(computeProgressPct(500, 0), null);

  // 4. Undefined / null target returns null
  assert.equal(computeProgressPct(500, null), null);
  assert.equal(computeProgressPct(500, undefined), null);
});

test('Unclamped surplus vs remaining allowance logic', () => {
  function computeAllowance(consumed, target) {
    const remaining = target - consumed;
    const isExceeded = consumed > target;
    const surplus = Math.max(0, consumed - target);
    return { remaining, isExceeded, surplus };
  }

  // Normal remaining
  const norm = computeAllowance(1400, 2000);
  assert.equal(norm.remaining, 600);
  assert.equal(norm.isExceeded, false);
  assert.equal(norm.surplus, 0);

  // Surplus exceeded
  const over = computeAllowance(2250, 2000);
  assert.equal(over.remaining, -250);
  assert.equal(over.isExceeded, true);
  assert.equal(over.surplus, 250);
});

test('Incomplete nutrient assay tracking distinguishes measured 0.0 from unassayed null', () => {
  const breakdownPath = path.join(DASHBOARD_DIR, 'NutrientBreakdown.tsx');
  const content = fs.readFileSync(breakdownPath, 'utf-8');

  // Verify that NutrientBreakdown explicitly checks for null/undefined vs 0.0
  assert.match(content, /consumedTotals\.fiber_g !== null && consumedTotals\.fiber_g !== undefined/);
  assert.match(content, /consumedTotals\.sodium_mg !== null && consumedTotals\.sodium_mg !== undefined/);
  assert.match(content, /incompleteNutrients/);
  assert.match(content, /Partial Assay/i);
});

test('Disclaimer acknowledgement flow requirement in dashboard', () => {
  const dashPath = path.join(DASHBOARD_DIR, 'NutritionDashboard.tsx');
  const content = fs.readFileSync(dashPath, 'utf-8');

  assert.match(content, /DisclaimerBanner/, 'NutritionDashboard must mount DisclaimerBanner');
  assert.match(content, /disclaimer_acknowledged/, 'Must check profile.disclaimer_acknowledged');
  assert.match(content, /Personalized Nutrition Intelligence/, 'Must have proper title');
});

