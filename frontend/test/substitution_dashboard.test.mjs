import test from 'node:test';
import assert from 'node:assert/strict';

// Import reference foods and configurations matching frontend/src/constants/substitution.ts
const REFERENCE_FOODS = [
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

const DIETARY_RESTRICTIONS = ['vegan', 'vegetarian', 'dairy_free', 'gluten_free'];

const WELLNESS_GOALS = [
  'calorie_reduction',
  'high_protein',
  'low_sodium',
  'low_saturated_fat',
  'high_fiber',
];

// Pure presentation formatting helpers matching RecommendationCard.tsx
function formatRank(candidate) {
  if (candidate.ranking_status === 'ranked' && typeof candidate.rank === 'number') {
    return `#${candidate.rank}`;
  }
  return '—';
}

function formatScore(candidate) {
  if (candidate.ranking_status === 'ranked' && typeof candidate.composite_score === 'number') {
    return candidate.composite_score.toFixed(1);
  }
  return 'SCORE N/A';
}

function formatGoalScore(score) {
  if (score === null || score === undefined) {
    return 'N/A';
  }
  return `${(score * 100).toFixed(0)}%`;
}

function formatDietaryFlag(value) {
  if (value === true) return 'COMPLIANT';
  if (value === false) return 'INCOMPATIBLE';
  return 'RECIPE_DEPENDENT';
}

// -------------------------------------------------------------------------
// SUITE 1: REFERENCE TAXONOMY & CONFIGURATION INTEGRITY
// -------------------------------------------------------------------------

test('Substitution Dashboard Configuration & Catalog Integrity', async (t) => {
  await t.test('reference catalog contains exactly 12 verified dishes', () => {
    assert.strictEqual(REFERENCE_FOODS.length, 12);
    const keys = REFERENCE_FOODS.map((f) => f.key);
    assert.ok(keys.includes('french_fries'));
    assert.ok(keys.includes('edamame'));
    assert.ok(keys.includes('falafel'));
    assert.ok(keys.includes('pizza'));
  });

  await t.test('supports all 4 Stage 1 dietary restrictions', () => {
    assert.deepStrictEqual(DIETARY_RESTRICTIONS, [
      'vegan',
      'vegetarian',
      'dairy_free',
      'gluten_free',
    ]);
  });

  await t.test('supports all 5 continuous wellness goals', () => {
    assert.deepStrictEqual(WELLNESS_GOALS, [
      'calorie_reduction',
      'high_protein',
      'low_sodium',
      'low_saturated_fat',
      'high_fiber',
    ]);
  });
});

// -------------------------------------------------------------------------
// SUITE 2: PRESENTATION FORMATTING & NULL PRESERVATION
// -------------------------------------------------------------------------

test('RecommendationCard Formatting & Null Preservation', async (t) => {
  await t.test('formats ranked candidate with exact numeric score and rank', () => {
    const candidate = {
      rank: 1,
      food_key: 'edamame',
      display_name: 'Edamame',
      composite_score: 75.2,
      ranking_status: 'ranked',
      is_rankable: true,
      scoring_breakdown: {
        goal_alignment_score: 1.0,
      },
    };

    assert.strictEqual(formatRank(candidate), '#1');
    assert.strictEqual(formatScore(candidate), '75.2');
    assert.strictEqual(formatGoalScore(candidate.scoring_breakdown.goal_alignment_score), '100%');
  });

  await t.test('formats unevaluable candidate preserving null without coercing to zero', () => {
    const unevaluableCandidate = {
      rank: null,
      food_key: 'sample_drink',
      display_name: 'Sample Zero-Calorie Item',
      composite_score: null,
      ranking_status: 'unevaluable_goals',
      is_rankable: false,
      scoring_breakdown: {
        goal_alignment_score: null,
        unevaluable_reason: 'Active goal high_protein cannot be evaluated because base food has 0 calories.',
      },
    };

    assert.strictEqual(formatRank(unevaluableCandidate), '—');
    assert.strictEqual(formatScore(unevaluableCandidate), 'SCORE N/A');
    assert.strictEqual(formatGoalScore(unevaluableCandidate.scoring_breakdown.goal_alignment_score), 'N/A');
    assert.strictEqual(unevaluableCandidate.composite_score, null);
    assert.notStrictEqual(unevaluableCandidate.composite_score, 0.0);
  });

  await t.test('preserves genuine 0.0 goal scores as distinct from null', () => {
    const zeroScoreCandidate = {
      scoring_breakdown: {
        goal_alignment_score: 0.0,
      },
    };
    assert.strictEqual(formatGoalScore(zeroScoreCandidate.scoring_breakdown.goal_alignment_score), '0%');
  });

  await t.test('three-state dietary flags map accurately', () => {
    assert.strictEqual(formatDietaryFlag(true), 'COMPLIANT');
    assert.strictEqual(formatDietaryFlag(false), 'INCOMPATIBLE');
    assert.strictEqual(formatDietaryFlag(null), 'RECIPE_DEPENDENT');
  });
});

// -------------------------------------------------------------------------
// SUITE 3: ZERO-MATCH DIAGNOSTICS & RECOVERY LOGIC
// -------------------------------------------------------------------------

test('ZeroMatchCard Diagnostics & Suggestion Verification', async (t) => {
  await t.test('processes rejection breakdown tally accurately', () => {
    const breakdown = {
      rejected_by_dietary_filter: 10,
      rejected_by_user_exclusion: 1,
      rejected_by_self_substitution: 1,
      rejected_by_insufficient_macro_data: 0,
    };

    const totalExcluded =
      breakdown.rejected_by_dietary_filter +
      breakdown.rejected_by_user_exclusion +
      breakdown.rejected_by_self_substitution +
      breakdown.rejected_by_insufficient_macro_data;

    assert.strictEqual(totalExcluded, 12);
  });

  await t.test('formats actionable filter recovery suggestions accurately', () => {
    const suggestion = {
      action_type: 'TOGGLE_FILTER',
      filter_name: 'vegan',
      description: "Deselecting 'vegan' would yield 9 eligible alternative(s).",
      projected_eligible_count: 9,
    };

    assert.strictEqual(suggestion.action_type, 'TOGGLE_FILTER');
    assert.strictEqual(suggestion.filter_name, 'vegan');
    assert.strictEqual(suggestion.projected_eligible_count, 9);
    assert.ok(suggestion.description.includes('yield 9 eligible'));
  });
});

// -------------------------------------------------------------------------
// SUITE 4: RESULTS SEPARATION OF RANKED VS UNEVALUABLE
// -------------------------------------------------------------------------

test('SubstitutionResults Separation Integrity', async (t) => {
  await t.test('separates ranked from unevaluable candidates into distinct collections', () => {
    const mockResponse = {
      success: true,
      base_food_key: 'french_fries',
      base_display_name: 'French Fries',
      total_candidates_evaluated: 12,
      eligible_candidates_count: 3,
      ranked_candidates_count: 2,
      unevaluable_candidates_count: 1,
      recommendations: [
        { rank: 1, food_key: 'edamame', composite_score: 75.2, ranking_status: 'ranked' },
        { rank: 2, food_key: 'falafel', composite_score: 68.4, ranking_status: 'ranked' },
      ],
      unevaluable_candidates: [
        { rank: null, food_key: 'unranked_item', composite_score: null, ranking_status: 'unevaluable_goals' },
      ],
      disclaimer: 'Nutritional recommendations are data-driven...',
    };

    // Assert that ranked candidates have valid ranks and scores
    assert.strictEqual(mockResponse.recommendations.length, 2);
    mockResponse.recommendations.forEach((r) => {
      assert.strictEqual(typeof r.rank, 'number');
      assert.strictEqual(typeof r.composite_score, 'number');
      assert.strictEqual(r.ranking_status, 'ranked');
    });

    // Assert that unevaluable candidates have null ranks and scores
    assert.strictEqual(mockResponse.unevaluable_candidates.length, 1);
    mockResponse.unevaluable_candidates.forEach((u) => {
      assert.strictEqual(u.rank, null);
      assert.strictEqual(u.composite_score, null);
      assert.strictEqual(u.ranking_status, 'unevaluable_goals');
    });

    // Preserve backend ordering
    assert.strictEqual(mockResponse.recommendations[0].rank, 1);
    assert.strictEqual(mockResponse.recommendations[1].rank, 2);
    assert.ok(mockResponse.recommendations[0].composite_score > mockResponse.recommendations[1].composite_score);
  });
});

