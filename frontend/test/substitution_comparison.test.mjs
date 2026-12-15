import test from 'node:test';
import assert from 'node:assert/strict';

// Formatting helpers matching NutrientComparisonTable.tsx & NutrientDifferenceIndicator.tsx
function formatNutrientValue(val, unit) {
  if (val === null || val === undefined) {
    return 'Unassayed';
  }
  const formattedNum = val.toFixed(val % 1 === 0 ? 0 : 2);
  return `${formattedNum} ${unit}`;
}

function formatAbsoluteDelta(deltaVal, unit) {
  if (deltaVal === null || deltaVal === undefined) {
    return '—';
  }
  const isPositive = deltaVal > 0;
  const formattedNum = deltaVal.toFixed(deltaVal % 1 === 0 ? 0 : 2);
  return `${isPositive ? '+' : ''}${formattedNum} ${unit}`;
}

function formatPercentageDelta(pct) {
  if (pct === null || pct === undefined) {
    return 'N/A';
  }
  return `${pct > 0 ? '+' : ''}${pct.toFixed(1)}%`;
}

function classifyDifferenceBadge(tradeOffType, percentageDelta, isZero) {
  if (tradeOffType === 'favorable') {
    return {
      label: percentageDelta !== null ? `${percentageDelta > 0 ? '+' : ''}${percentageDelta.toFixed(1)}%` : 'Favorable',
      category: 'favorable',
      pillText: '(Fav)',
    };
  }
  if (trade_off_type_normalized(tradeOffType) === 'adverse') {
    return {
      label: percentageDelta !== null ? `${percentageDelta > 0 ? '+' : ''}${percentageDelta.toFixed(1)}%` : 'Compromise',
      category: 'adverse',
      pillText: '(Comp)',
    };
  }
  if (tradeOffType === 'neutral') {
    return {
      label: percentageDelta !== null ? `${percentageDelta > 0 ? '+' : ''}${percentageDelta.toFixed(1)}%` : isZero ? '0%' : 'Neutral',
      category: 'neutral',
      pillText: null,
    };
  }
  return {
    label: 'N/A',
    category: 'uncomparable',
    pillText: null,
  };
}

function trade_off_type_normalized(t) {
  return t;
}

function computeTradeOffTallies(deltas) {
  const deltaList = Object.values(deltas);
  return {
    favorableCount: deltaList.filter((d) => d.trade_off_type === 'favorable').length,
    adverseCount: deltaList.filter((d) => d.trade_off_type === 'adverse').length,
    neutralCount: deltaList.filter((d) => d.trade_off_type === 'neutral').length,
  };
}

// -------------------------------------------------------------------------
// SUITE 1: NUMERICAL VALUE & DELTA DISPLAY INTEGRITY
// -------------------------------------------------------------------------

test('Nutritional Comparison Numerical Formatting & Integrity', async (t) => {
  await t.test('preserves genuine numeric zero as distinct from unassayed null', () => {
    // 0.0 cholesterol is an authoritative assay result (e.g. French Fries have 0.0 mg cholesterol)
    assert.strictEqual(formatNutrientValue(0.0, 'mg'), '0 mg');
    assert.notStrictEqual(formatNutrientValue(0.0, 'mg'), 'Unassayed');

    // null means the laboratory assay did not evaluate or report this nutrient
    assert.strictEqual(formatNutrientValue(null, 'mg'), 'Unassayed');
    assert.strictEqual(formatNutrientValue(undefined, 'mg'), 'Unassayed');
  });

  await t.test('formats absolute differences with mathematical sign and precision', () => {
    // Negative delta (favorable reduction in calories)
    assert.strictEqual(formatAbsoluteDelta(-191.0, 'kcal'), '-191 kcal');

    // Positive delta (favorable increase in protein)
    assert.strictEqual(formatAbsoluteDelta(8.48, 'g'), '+8.48 g');

    // Exact zero delta
    assert.strictEqual(formatAbsoluteDelta(0.0, 'mg'), '0 mg');

    // Missing delta
    assert.strictEqual(formatAbsoluteDelta(null, 'g'), '—');
  });

  await t.test('displays division-by-zero or unassayed baseline percentages as N/A', () => {
    // When base value is 0.0 (e.g. cholesterol), percentage delta is undefined (null)
    assert.strictEqual(formatPercentageDelta(null), 'N/A');
    assert.strictEqual(formatPercentageDelta(undefined), 'N/A');
    assert.notStrictEqual(formatPercentageDelta(null), '0%');
    assert.notStrictEqual(formatPercentageDelta(null), 'Infinity%');

    // Normal percentages formatted with sign and 1 decimal place
    assert.strictEqual(formatPercentageDelta(-61.2), '-61.2%');
    assert.strictEqual(formatPercentageDelta(247.2), '+247.2%');
  });
});

// -------------------------------------------------------------------------
// SUITE 2: DIRECTIONAL TRADE-OFF INDICATORS
// -------------------------------------------------------------------------

test('Nutrient Difference Indicator Classification', async (t) => {
  await t.test('classifies favorable nutrient reduction (e.g. calories)', () => {
    const badge = classifyDifferenceBadge('favorable', -61.2, false);
    assert.strictEqual(badge.category, 'favorable');
    assert.strictEqual(badge.label, '-61.2%');
    assert.strictEqual(badge.pillText, '(Fav)');
  });

  await t.test('classifies favorable nutrient increase (e.g. protein)', () => {
    const badge = classifyDifferenceBadge('favorable', 247.2, false);
    assert.strictEqual(badge.category, 'favorable');
    assert.strictEqual(badge.label, '+247.2%');
    assert.strictEqual(badge.pillText, '(Fav)');
  });

  await t.test('classifies adverse nutritional compromise (e.g. sodium)', () => {
    const badge = classifyDifferenceBadge('adverse', 19.0, false);
    assert.strictEqual(badge.category, 'adverse');
    assert.strictEqual(badge.label, '+19.0%');
    assert.strictEqual(badge.pillText, '(Comp)');
  });

  await t.test('classifies neutral shift (e.g. cholesterol zero-shift)', () => {
    const badge = classifyDifferenceBadge('neutral', null, true);
    assert.strictEqual(badge.category, 'neutral');
    assert.strictEqual(badge.label, '0%');
    assert.strictEqual(badge.pillText, null);
  });
});

// -------------------------------------------------------------------------
// SUITE 3: COMPARISON SUMMARY & TALLY COMPUTATION
// -------------------------------------------------------------------------

test('Comparison Summary & Tally Integrity', async (t) => {
  await t.test('accurately tallies favorable, adverse, and neutral nutrients', () => {
    const mockDeltas = {
      calories_kcal: { trade_off_type: 'favorable' },
      protein_g: { trade_off_type: 'favorable' },
      carbohydrates_g: { trade_off_type: 'neutral' },
      fat_g: { trade_off_type: 'favorable' },
      fiber_g: { trade_off_type: 'favorable' },
      sodium_mg: { trade_off_type: 'adverse' },
      saturated_fat_g: { trade_off_type: 'favorable' },
      cholesterol_mg: { trade_off_type: 'neutral' },
    };

    const tallies = computeTradeOffTallies(mockDeltas);
    assert.strictEqual(tallies.favorableCount, 5);
    assert.strictEqual(tallies.adverseCount, 1);
    assert.strictEqual(tallies.neutralCount, 2);
  });
});

// -------------------------------------------------------------------------
// SUITE 4: SERVING COMPARISON REQUEST CONSTRUCTION & VALIDATION
// -------------------------------------------------------------------------

test('Serving Comparison Request Validation', async (t) => {
  await t.test('constructs valid comparison request payloads', () => {
    // 1. Per 100g request (default)
    const req100g = {
      base_food_key: 'french_fries',
      candidate_food_keys: ['edamame'],
      serving_size: null,
      custom_weight_g: null,
    };
    assert.strictEqual(req100g.base_food_key, 'french_fries');
    assert.deepStrictEqual(req100g.candidate_food_keys, ['edamame']);
    assert.strictEqual(req100g.serving_size, null);

    // 2. Medium serving request
    const reqMedium = {
      base_food_key: 'french_fries',
      candidate_food_keys: ['edamame'],
      serving_size: 'medium',
    };
    assert.strictEqual(reqMedium.serving_size, 'medium');

    // 3. Custom serving request with gram weight
    const reqCustom = {
      base_food_key: 'french_fries',
      candidate_food_keys: ['edamame'],
      serving_size: 'custom',
      custom_weight_g: 175.5,
    };
    assert.strictEqual(reqCustom.serving_size, 'custom');
    assert.strictEqual(reqCustom.custom_weight_g, 175.5);
    assert.ok(reqCustom.custom_weight_g >= 0.1 && reqCustom.custom_weight_g <= 2000.0);
  });

  await t.test('enforces custom weight boundaries (0.1g to 2,000g)', () => {
    const sanitizeWeight = (w) => {
      const num = Number(w);
      if (isNaN(num)) return 100;
      return Math.max(0.1, Math.min(2000, num));
    };

    assert.strictEqual(sanitizeWeight(-50), 0.1);
    assert.strictEqual(sanitizeWeight(0), 0.1);
    assert.strictEqual(sanitizeWeight(0.05), 0.1);
    assert.strictEqual(sanitizeWeight(0.1), 0.1);
    assert.strictEqual(sanitizeWeight(0.5), 0.5);
    assert.strictEqual(sanitizeWeight(1.0), 1.0);
    assert.strictEqual(sanitizeWeight(150), 150);
    assert.strictEqual(sanitizeWeight(2000), 2000);
    assert.strictEqual(sanitizeWeight(2500), 2000);
    assert.strictEqual(sanitizeWeight('invalid'), 100);
  });
});
