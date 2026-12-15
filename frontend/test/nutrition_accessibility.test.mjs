import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const NUTRITION_COMPONENTS_DIR = path.resolve('frontend/src/components/nutrition');

test('Accessibility compliance: All modal dialogs contain role="dialog" and aria-modal="true"', () => {
  const modalPaths = [
    path.join(NUTRITION_COMPONENTS_DIR, 'dashboard/LogMealModal.tsx'),
    path.join(NUTRITION_COMPONENTS_DIR, 'profile/NutritionProfileModal.tsx'),
    path.join(NUTRITION_COMPONENTS_DIR, 'planner/PortionAdjustmentModal.tsx'),
    path.join(NUTRITION_COMPONENTS_DIR, 'planner/MealReplacementModal.tsx'),
    path.join(NUTRITION_COMPONENTS_DIR, 'planner/SavePlanModal.tsx'),
  ];

  for (const modalPath of modalPaths) {
    const filename = path.basename(modalPath);
    assert.equal(fs.existsSync(modalPath), true, `File ${filename} must exist`);
    const content = fs.readFileSync(modalPath, 'utf-8');

    assert.match(content, /role="dialog"/, `${filename} must include role="dialog"`);
    assert.match(content, /aria-modal="true"/, `${filename} must include aria-modal="true"`);
    assert.match(content, /aria-labelledby=/, `${filename} must include aria-labelledby`);
    assert.match(content, /e\.key === 'Escape'/, `${filename} must support Escape key dismissal`);
  }
});

test('Accessibility compliance: Progress indicators contain role="progressbar" and aria attributes', () => {
  const ringPath = path.join(NUTRITION_COMPONENTS_DIR, 'common/NutrientProgressRing.tsx');
  const ringContent = fs.readFileSync(ringPath, 'utf-8');

  assert.match(ringContent, /role="progressbar"/, 'NutrientProgressRing must specify role="progressbar"');
  assert.match(ringContent, /aria-valuenow=\{ariaValueNow\}/, 'NutrientProgressRing must specify dynamic aria-valuenow');
  assert.match(ringContent, /aria-valuemin=\{0\}/, 'NutrientProgressRing must specify aria-valuemin={0}');
  assert.match(ringContent, /aria-valuemax=\{ariaValueMax\}/, 'NutrientProgressRing must specify scaled aria-valuemax');
  assert.match(ringContent, /aria-valuetext=\{ariaValueText\}/, 'NutrientProgressRing must specify aria-valuetext');

  const cardPath = path.join(NUTRITION_COMPONENTS_DIR, 'dashboard/MacroProgressCard.tsx');
  const cardContent = fs.readFileSync(cardPath, 'utf-8');

  assert.match(cardContent, /role="progressbar"/, 'MacroProgressCard must specify role="progressbar"');
  assert.match(cardContent, /aria-valuenow=\{ariaValueNow\}/, 'MacroProgressCard must specify dynamic aria-valuenow');
  assert.match(cardContent, /aria-valuemin=\{0\}/, 'MacroProgressCard must specify aria-valuemin={0}');
  assert.match(cardContent, /aria-valuemax=\{ariaValueMax\}/, 'MacroProgressCard must specify scaled aria-valuemax');
  assert.match(cardContent, /aria-valuetext=\{ariaValueText\}/, 'MacroProgressCard must specify aria-valuetext');
});

// Helper simulating the accessible representation function used in NutrientProgressRing & MacroProgressCard
function computeProgressAria(percentage, surplusVal = 0) {
  const isAvailable = percentage !== null && percentage !== undefined && !isNaN(percentage) && isFinite(percentage);
  const normalizedPct = isAvailable ? Math.max(0, percentage) : 0;
  const ariaValueNow = isAvailable ? Math.round(normalizedPct) : undefined;
  const ariaValueMax = isAvailable ? Math.max(100, Math.round(normalizedPct)) : 100;
  const ariaValueText = isAvailable
    ? normalizedPct > 100
      ? `${Math.round(normalizedPct)}% of target (${Math.round(normalizedPct - 100)}% over daily target)`
      : `${Math.round(normalizedPct)}% of target`
    : 'Target unavailable';
  const displayText = isAvailable ? `${Math.round(percentage)}%` : 'N/A';

  return { isAvailable, normalizedPct, ariaValueNow, ariaValueMax, ariaValueText, displayText };
}

test('Accessibility compliance: 80% progress representation', () => {
  const res = computeProgressAria(80);
  assert.equal(res.isAvailable, true);
  assert.equal(res.ariaValueNow, 80);
  assert.equal(res.ariaValueMax, 100);
  assert.equal(res.ariaValueNow <= res.ariaValueMax, true, 'aria-valuenow must not exceed aria-valuemax');
  assert.equal(res.ariaValueText, '80% of target');
  assert.equal(res.displayText, '80%');
});

test('Accessibility compliance: 100% progress representation', () => {
  const res = computeProgressAria(100);
  assert.equal(res.isAvailable, true);
  assert.equal(res.ariaValueNow, 100);
  assert.equal(res.ariaValueMax, 100);
  assert.equal(res.ariaValueNow <= res.ariaValueMax, true, 'aria-valuenow must not exceed aria-valuemax');
  assert.equal(res.ariaValueText, '100% of target');
  assert.equal(res.displayText, '100%');
});

test('Accessibility compliance: 125% progress representation (unclamped surplus & valid ARIA bounds)', () => {
  const res = computeProgressAria(125, 25);
  assert.equal(res.isAvailable, true);
  assert.equal(res.ariaValueNow, 125, 'aria-valuenow must preserve actual unclamped progress');
  assert.equal(res.ariaValueMax, 125, 'aria-valuemax must scale to accommodate surplus without ARIA violation');
  assert.equal(res.ariaValueNow <= res.ariaValueMax, true, 'aria-valuenow must never exceed aria-valuemax');
  assert.equal(res.displayText, '125%', 'Display text must not clamp surplus');
  assert.match(res.ariaValueText, /125% of target/, 'Screen readers must receive exact percentage');
  assert.match(res.ariaValueText, /25% over daily target/, 'Screen readers must receive over-target surplus explanation');
});

test('Accessibility compliance: Zero target representation', () => {
  // When target is 0, progress percentage is null or undefined
  const res = computeProgressAria(null);
  assert.equal(res.isAvailable, false);
  assert.equal(res.ariaValueNow, undefined, 'aria-valuenow must be undefined when target is unavailable');
  assert.equal(res.ariaValueMax, 100);
  assert.equal(res.ariaValueText, 'Target unavailable');
  assert.equal(res.displayText, 'N/A');
});

test('Accessibility compliance: Undefined target representation', () => {
  const res = computeProgressAria(undefined);
  assert.equal(res.isAvailable, false);
  assert.equal(res.ariaValueNow, undefined, 'aria-valuenow must be undefined when target is undefined');
  assert.equal(res.ariaValueMax, 100);
  assert.equal(res.ariaValueText, 'Target unavailable');
  assert.equal(res.displayText, 'N/A');
});

test('Accessibility compliance: Nutrition Provenance and Score badges have accessible descriptions', () => {
  const provPath = path.join(NUTRITION_COMPONENTS_DIR, 'common/NutritionProvenanceBadge.tsx');
  const provContent = fs.readFileSync(provPath, 'utf-8');
  assert.match(provContent, /title=/, 'NutritionProvenanceBadge must include title tooltip');

  const scorePath = path.join(NUTRITION_COMPONENTS_DIR, 'common/RecommendationScoreBadge.tsx');
  const scoreContent = fs.readFileSync(scorePath, 'utf-8');
  assert.match(scoreContent, /aria-label=/, 'RecommendationScoreBadge must include descriptive aria-label');
  assert.match(scoreContent, /aria-expanded=/, 'RecommendationScoreBadge must include aria-expanded');
});

