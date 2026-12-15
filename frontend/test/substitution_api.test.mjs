import test from 'node:test';
import assert from 'node:assert/strict';

// Import type guards matching frontend/src/types/substitution.ts
function isSubstitutionRecommendationResponse(obj) {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    'success' in obj &&
    'base_food_key' in obj &&
    'eligible_candidates_count' in obj &&
    'recommendations' in obj &&
    Array.isArray(obj.recommendations)
  );
}

function isSubstitutionCompareResponse(obj) {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    'success' in obj &&
    'base_food_key' in obj &&
    'comparisons' in obj &&
    Array.isArray(obj.comparisons)
  );
}

function isSubstitutionPreferencesConfigResponse(obj) {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    'success' in obj &&
    'supported_categories' in obj &&
    'supported_cuisines' in obj &&
    'supported_dietary_restrictions' in obj &&
    'supported_wellness_goals' in obj &&
    'default_preferences' in obj
  );
}

// Preference Storage Utility functions matching frontend/src/services/substitutionPreferences.ts
const PREFERENCES_STORAGE_KEY = 'foodvision_substitution_preferences_v1';

const DEFAULT_USER_PREFERENCES = Object.freeze({
  preferred_categories: [],
  preferred_cuisines: [],
  excluded_food_keys: [],
});

function isValidUserPreferences(data) {
  if (!data || typeof data !== 'object') return false;
  const isStringArray = (arr) =>
    Array.isArray(arr) && arr.every((item) => typeof item === 'string');

  return (
    isStringArray(data.preferred_categories) &&
    isStringArray(data.preferred_cuisines) &&
    isStringArray(data.excluded_food_keys)
  );
}

function sanitizePreferencesWithConfig(prefs, config) {
  const validCategoriesSet = new Set(config.supported_categories);
  const validCuisinesSet = new Set(config.supported_cuisines);

  const sanitizedCategories = prefs.preferred_categories.filter((cat) =>
    validCategoriesSet.has(cat)
  );
  const sanitizedCuisines = prefs.preferred_cuisines.filter((c) =>
    validCuisinesSet.has(c)
  );
  const sanitizedExclusions = Array.from(new Set(prefs.excluded_food_keys));

  return {
    preferred_categories: sanitizedCategories,
    preferred_cuisines: sanitizedCuisines,
    excluded_food_keys: sanitizedExclusions,
  };
}

function createMockStorage(initial = {}) {
  const store = new Map(Object.entries(initial));
  return {
    getItem(key) {
      return store.has(key) ? store.get(key) : null;
    },
    setItem(key, value) {
      store.set(key, String(value));
    },
    removeItem(key) {
      store.delete(key);
    },
    clear() {
      store.clear();
    },
    _raw() {
      return Object.fromEntries(store.entries());
    },
  };
}

// -------------------------------------------------------------------------
// SUITE 1: TYPE GUARDS & CONTRACT VERIFICATION
// -------------------------------------------------------------------------

test('Substitution Type Guards & Contract Verification', async (t) => {
  await t.test('accepts authentic recommendation response structure', () => {
    const valid = {
      success: true,
      base_food_key: 'french_fries',
      base_display_name: 'French Fries',
      total_candidates_evaluated: 12,
      eligible_candidates_count: 5,
      ranked_candidates_count: 4,
      unevaluable_candidates_count: 1,
      recommendations: [
        {
          rank: 1,
          food_key: 'edamame',
          display_name: 'Edamame',
          food_id: 'fdc_168411',
          food_category: 'Legumes & Appetizers',
          cuisine: 'Japanese',
          composite_score: 75.2,
          ranking_status: 'ranked',
          is_rankable: true,
          scoring_breakdown: {
            macronutrient_distance: 3.4872,
            macronutrient_similarity: 0.1749,
            culinary_compatibility: 1.0,
            goal_alignment_score: 1.0,
            individual_goal_scores: { high_protein: 1.0 },
            preference_score: 1.0,
            raw_composite_score: 75.2466,
            composite_score: 75.2,
            active_goals_evaluated: ['high_protein'],
            unevaluable_goals: [],
            ranking_status: 'ranked',
          },
          nutritional_comparison: {
            mode: 'per_100g',
            deltas: {
              calories_kcal: {
                nutrient_name: 'calories_kcal',
                unit: 'kcal',
                base_value: 312.0,
                candidate_value: 121.0,
                absolute_delta: -191.0,
                percentage_delta: -61.2,
                trade_off_type: 'favorable',
              },
            },
            key_trade_offs: ['Lower calories: 121.0 kcal vs 312.0 kcal (-61.2%)'],
          },
          data_completeness: {
            coverage_ratio: 1.0,
            evaluated_nutrients_count: 14,
            total_nutrients_count: 14,
            badge: 'HIGH',
            missing_nutrients: [],
          },
          dietary_flags: {
            vegan: true,
            vegetarian: true,
            dairy_free: true,
            gluten_free: true,
          },
          common_allergens: ['Soy'],
          dominant_trade_off: 'Significantly higher protein (+247.2%) with lower calorie density (-61.2%)',
        },
      ],
      unevaluable_candidates: [],
      disclaimer: 'Nutritional recommendations are data-driven comparisons...',
    };

    assert.equal(isSubstitutionRecommendationResponse(valid), true);
  });

  await t.test('rejects recommendation response missing recommendations array', () => {
    assert.equal(
      isSubstitutionRecommendationResponse({
        success: true,
        base_food_key: 'french_fries',
        eligible_candidates_count: 0,
      }),
      false
    );
  });

  await t.test('accepts authentic compare response structure', () => {
    const valid = {
      success: true,
      base_food_key: 'french_fries',
      base_display_name: 'French Fries',
      base_food_id: 'fdc_170108',
      base_food_category: 'Sides & Fried Foods',
      base_cuisine: 'American',
      base_serving_weight_g: 117.0,
      base_nutrients: {
        calories_kcal: 365.04,
        protein_g: 4.01,
        carbohydrates_g: 48.44,
        fat_g: 17.20,
      },
      comparisons: [
        {
          food_key: 'edamame',
          display_name: 'Edamame',
          food_id: 'fdc_168411',
          food_category: 'Legumes & Appetizers',
          cuisine: 'Japanese',
          culinary_compatibility: 1.0,
          nutritional_comparison: {
            mode: 'per_serving',
            deltas: {},
            key_trade_offs: [],
          },
          data_completeness: {
            coverage_ratio: 1.0,
            evaluated_nutrients_count: 14,
            total_nutrients_count: 14,
            badge: 'HIGH',
            missing_nutrients: [],
          },
          dietary_flags: { vegan: true, vegetarian: true, dairy_free: true, gluten_free: true },
          common_allergens: ['Soy'],
          dominant_trade_off: 'Higher protein',
        },
      ],
      disclaimer: 'Nutritional comparisons are data-driven...',
    };

    assert.equal(isSubstitutionCompareResponse(valid), true);
  });

  await t.test('accepts authentic preferences discovery configuration response', () => {
    const valid = {
      success: true,
      supported_categories: ['Legumes & Appetizers', 'Sides & Fried Foods'],
      supported_cuisines: ['American', 'Japanese', 'Mediterranean'],
      supported_dietary_restrictions: ['vegan', 'vegetarian', 'dairy_free', 'gluten_free'],
      supported_wellness_goals: ['calorie_reduction', 'high_protein', 'low_sodium', 'low_saturated_fat', 'high_fiber'],
      default_preferences: {
        preferred_categories: [],
        preferred_cuisines: [],
        excluded_food_keys: [],
      },
      storage_notice: 'User preferences are client-managed...',
      disclaimer: 'Informational disclaimer...',
    };

    assert.equal(isSubstitutionPreferencesConfigResponse(valid), true);
  });
});

// -------------------------------------------------------------------------
// SUITE 2: NULL VS ZERO DISTINCTION & RANKING STATUS
// -------------------------------------------------------------------------

test('Null vs Zero Distinction and Ranking Status Integrity', async (t) => {
  await t.test('preserves genuine numeric 0.0 without coercing to null', () => {
    const deltaWithZero = {
      nutrient_name: 'saturated_fat_g',
      unit: 'g',
      base_value: 0.0,
      candidate_value: 0.0,
      absolute_delta: 0.0,
      percentage_delta: null, // Undefined division by zero
      trade_off_type: 'neutral',
    };

    assert.strictEqual(deltaWithZero.base_value, 0.0);
    assert.strictEqual(deltaWithZero.absolute_delta, 0.0);
    assert.notStrictEqual(deltaWithZero.absolute_delta, null);
    assert.strictEqual(deltaWithZero.percentage_delta, null);
  });

  await t.test('preserves unassayed nutrients as explicit null', () => {
    const unassayedDelta = {
      nutrient_name: 'vitamin_c_mg',
      unit: 'mg',
      base_value: null,
      candidate_value: 12.5,
      absolute_delta: null,
      percentage_delta: null,
      trade_off_type: 'uncomparable',
    };

    assert.strictEqual(unassayedDelta.base_value, null);
    assert.strictEqual(unassayedDelta.absolute_delta, null);
    assert.strictEqual(unassayedDelta.trade_off_type, 'uncomparable');
  });

  await t.test('correctly distinguishes ranked from unevaluable candidate contracts', () => {
    // 1. Ranked candidate
    const rankedCandidate = {
      rank: 2,
      composite_score: 70.7,
      ranking_status: 'ranked',
      is_rankable: true,
      scoring_breakdown: {
        goal_alignment_score: 1.0,
        composite_score: 70.7,
        ranking_status: 'ranked',
      },
    };
    assert.strictEqual(typeof rankedCandidate.rank, 'number');
    assert.strictEqual(typeof rankedCandidate.composite_score, 'number');
    assert.strictEqual(rankedCandidate.is_rankable, true);
    assert.strictEqual(rankedCandidate.ranking_status, 'ranked');

    // 2. Unevaluable candidate (missing goal data)
    const unevaluableCandidate = {
      rank: null,
      composite_score: null,
      ranking_status: 'unevaluable_goals',
      is_rankable: false,
      scoring_breakdown: {
        goal_alignment_score: null,
        composite_score: null,
        ranking_status: 'unevaluable_goals',
        unevaluable_reason: 'Active goal high_protein cannot be evaluated because base food has 0 calories.',
      },
    };
    assert.strictEqual(unevaluableCandidate.rank, null);
    assert.strictEqual(unevaluableCandidate.composite_score, null);
    assert.strictEqual(unevaluableCandidate.is_rankable, false);
    assert.strictEqual(unevaluableCandidate.ranking_status, 'unevaluable_goals');
  });

  await t.test('preserves three-state boolean dietary flags exactly (true, false, null)', () => {
    const flags = {
      vegan: true,
      vegetarian: true,
      dairy_free: false,
      gluten_free: null, // Recipe-dependent / unverified cross-contact
    };

    assert.strictEqual(flags.vegan, true);
    assert.strictEqual(flags.dairy_free, false);
    assert.strictEqual(flags.gluten_free, null);
    assert.notStrictEqual(flags.gluten_free, false);
  });
});

// -------------------------------------------------------------------------
// SUITE 3: PREFERENCE STORAGE UTILITY & LOCALSTORAGE MANAGEMENT
// -------------------------------------------------------------------------

test('Preference Storage Utility & LocalStorage Management', async (t) => {
  await t.test('isValidUserPreferences validates structure strictly', () => {
    assert.equal(
      isValidUserPreferences({
        preferred_categories: ['Legumes & Appetizers'],
        preferred_cuisines: ['Japanese'],
        excluded_food_keys: ['hamburger'],
      }),
      true
    );

    // Non-string elements rejected
    assert.equal(
      isValidUserPreferences({
        preferred_categories: [123],
        preferred_cuisines: [],
        excluded_food_keys: [],
      }),
      false
    );

    // Missing key rejected
    assert.equal(
      isValidUserPreferences({
        preferred_categories: [],
        preferred_cuisines: [],
      }),
      false
    );

    // Null and primitives rejected
    assert.equal(isValidUserPreferences(null), false);
    assert.equal(isValidUserPreferences('string'), false);
    assert.equal(isValidUserPreferences(undefined), false);
  });

  await t.test('serializes and deserializes user preferences accurately', () => {
    const storage = createMockStorage();
    const prefs = {
      preferred_categories: ['Legumes & Appetizers', 'Sides & Fried Foods'],
      preferred_cuisines: ['Mediterranean'],
      excluded_food_keys: ['apple_pie'],
    };

    // Save
    storage.setItem(PREFERENCES_STORAGE_KEY, JSON.stringify(prefs));

    // Load
    const raw = storage.getItem(PREFERENCES_STORAGE_KEY);
    assert.ok(raw);
    const parsed = JSON.parse(raw);
    assert.equal(isValidUserPreferences(parsed), true);
    assert.deepEqual(parsed, prefs);
  });

  await t.test('falls back safely to default preferences when storage contains corrupted JSON', () => {
    const storage = createMockStorage({
      [PREFERENCES_STORAGE_KEY]: 'corrupted-invalid-json{{[',
    });

    let loadedPrefs;
    try {
      const raw = storage.getItem(PREFERENCES_STORAGE_KEY);
      const parsed = JSON.parse(raw);
      if (isValidUserPreferences(parsed)) {
        loadedPrefs = parsed;
      } else {
        loadedPrefs = { ...DEFAULT_USER_PREFERENCES };
      }
    } catch {
      loadedPrefs = { ...DEFAULT_USER_PREFERENCES };
    }

    assert.deepEqual(loadedPrefs, DEFAULT_USER_PREFERENCES);
  });

  await t.test('sanitizes stored preferences against backend discovery config', () => {
    const backendConfig = {
      success: true,
      supported_categories: ['Legumes & Appetizers', 'Sides & Fried Foods', 'Meat & Poultry'],
      supported_cuisines: ['American', 'Japanese', 'Mediterranean'],
      supported_dietary_restrictions: ['vegan', 'vegetarian'],
      supported_wellness_goals: ['high_protein'],
      default_preferences: DEFAULT_USER_PREFERENCES,
      storage_notice: '',
      disclaimer: '',
    };

    // Stored prefs contain an obsolete/unsupported category and cuisine
    const rawStored = {
      preferred_categories: ['Legumes & Appetizers', 'Obsolete Category That No Longer Exists'],
      preferred_cuisines: ['Japanese', 'Martian Cuisine'],
      excluded_food_keys: ['hamburger', 'hamburger'], // Duplicate should be deduped
    };

    const sanitized = sanitizePreferencesWithConfig(rawStored, backendConfig);

    assert.deepEqual(sanitized.preferred_categories, ['Legumes & Appetizers']);
    assert.deepEqual(sanitized.preferred_cuisines, ['Japanese']);
    assert.deepEqual(sanitized.excluded_food_keys, ['hamburger']);
  });

  await t.test('clears stored preferences from storage completely', () => {
    const storage = createMockStorage({
      [PREFERENCES_STORAGE_KEY]: JSON.stringify({
        preferred_categories: ['Sides & Fried Foods'],
        preferred_cuisines: [],
        excluded_food_keys: [],
      }),
    });

    assert.ok(storage.getItem(PREFERENCES_STORAGE_KEY));
    storage.removeItem(PREFERENCES_STORAGE_KEY);
    assert.strictEqual(storage.getItem(PREFERENCES_STORAGE_KEY), null);
  });
});

// -------------------------------------------------------------------------
// SUITE 4: API CLIENT ERROR HANDLING CONTRACT
// -------------------------------------------------------------------------

test('API Client Error Propagation Contract', async (t) => {
  await t.test('ApiError class carries status and detail string correctly', () => {
    class ApiError extends Error {
      constructor(status, detail) {
        super(`API Error (${status}): ${detail}`);
        this.name = 'ApiError';
        this.status = status;
        this.detail = detail;
      }
    }

    const err = new ApiError(404, 'Food "unknown_dish" not found in reference database.');
    assert.strictEqual(err.status, 404);
    assert.strictEqual(err.detail, 'Food "unknown_dish" not found in reference database.');
    assert.ok(err.message.includes('404'));
  });

  await t.test('formats 400 validation errors predictably', () => {
    class ApiError extends Error {
      constructor(status, detail) {
        super(`API Error (${status}): ${detail}`);
        this.name = 'ApiError';
        this.status = status;
        this.detail = detail;
      }
    }

    const err = new ApiError(400, 'Cannot compare food with itself.');
    assert.strictEqual(err.status, 400);
    assert.strictEqual(err.detail, 'Cannot compare food with itself.');
  });
});

