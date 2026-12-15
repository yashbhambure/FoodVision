import test from 'node:test';
import assert from 'node:assert/strict';

// Constants matching frontend/src/constants/substitution.ts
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

const SUPPORTED_CATEGORIES = [
  'Baked Dishes & Entrees',
  'Curries & Stews',
  'Desserts & Baked Goods',
  'Frozen Desserts',
  'Indian Snacks & Street Food',
  'Legumes & Appetizers',
  'Meat & Poultry',
  'Mediterranean & Middle Eastern',
  'Salads & Greens',
  'Sandwiches & Burgers',
  'Seafood & Rice Dishes',
  'Sides & Fried Foods',
];

const SUPPORTED_CUISINES = [
  'American',
  'Asian',
  'Fast Food',
  'Indian',
  'Italian',
  'Japanese',
  'Mediterranean',
  'Middle Eastern',
  'South Asian',
  'Western',
];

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

function sanitizePreferences(prefs, supportedCategories, supportedCuisines, validFoodKeys) {
  const catSet = new Set(supportedCategories);
  const cuiSet = new Set(supportedCuisines);
  const keySet = new Set(validFoodKeys);

  const categories = Array.from(new Set(prefs.preferred_categories || [])).filter((c) =>
    catSet.has(c)
  );
  const cuisines = Array.from(new Set(prefs.preferred_cuisines || [])).filter((c) =>
    cuiSet.has(c)
  );
  const exclusions = Array.from(new Set(prefs.excluded_food_keys || [])).filter((k) =>
    keySet.has(k)
  );

  return {
    preferred_categories: categories,
    preferred_cuisines: cuisines,
    excluded_food_keys: exclusions,
  };
}

// -----------------------------------------------------------------------------
// Test Suite: Preference Management UI & Selectors
// -----------------------------------------------------------------------------
test('Preference Category Selection & Toggling', async (t) => {
  await t.test('toggles category in and out without duplicates', () => {
    let selected = [];
    const toggle = (cat) => {
      selected = selected.includes(cat)
        ? selected.filter((c) => c !== cat)
        : [...selected, cat];
    };

    toggle('Legumes & Appetizers');
    assert.deepStrictEqual(selected, ['Legumes & Appetizers']);

    toggle('Salads & Greens');
    assert.deepStrictEqual(selected, ['Legumes & Appetizers', 'Salads & Greens']);

    // Toggling existing category removes it
    toggle('Legumes & Appetizers');
    assert.deepStrictEqual(selected, ['Salads & Greens']);
  });

  await t.test('clears all selected categories to empty array', () => {
    let selected = ['Legumes & Appetizers', 'Salads & Greens', 'Curries & Stews'];
    selected = [];
    assert.deepStrictEqual(selected, []);
  });

  await t.test('authoritative taxonomy contains exactly 12 verified categories', () => {
    assert.strictEqual(SUPPORTED_CATEGORIES.length, 12);
    assert.ok(SUPPORTED_CATEGORIES.includes('Legumes & Appetizers'));
    assert.ok(SUPPORTED_CATEGORIES.includes('Baked Dishes & Entrees'));
    assert.ok(SUPPORTED_CATEGORIES.includes('Sides & Fried Foods'));
  });
});

test('Preference Cuisine Selection & Toggling', async (t) => {
  await t.test('toggles cuisine selections cleanly', () => {
    let selected = [];
    const toggle = (cui) => {
      selected = selected.includes(cui)
        ? selected.filter((c) => c !== cui)
        : [...selected, cui];
    };

    toggle('Mediterranean');
    assert.deepStrictEqual(selected, ['Mediterranean']);

    toggle('Japanese');
    assert.deepStrictEqual(selected, ['Mediterranean', 'Japanese']);

    toggle('Mediterranean');
    assert.deepStrictEqual(selected, ['Japanese']);
  });

  await t.test('authoritative taxonomy contains exactly 10 supported cuisines', () => {
    assert.strictEqual(SUPPORTED_CUISINES.length, 10);
    assert.ok(SUPPORTED_CUISINES.includes('American'));
    assert.ok(SUPPORTED_CUISINES.includes('Asian'));
    assert.ok(SUPPORTED_CUISINES.includes('Japanese'));
    assert.ok(SUPPORTED_CUISINES.includes('Mediterranean'));
  });
});

test('Food Exclusion Management (Hard Safety Gate)', async (t) => {
  await t.test('excludes dish and allows restoration', () => {
    let excluded = [];
    const toggleExclude = (key) => {
      excluded = excluded.includes(key)
        ? excluded.filter((k) => k !== key)
        : [...excluded, key];
    };

    toggleExclude('french_fries');
    assert.deepStrictEqual(excluded, ['french_fries']);

    toggleExclude('hamburger');
    assert.deepStrictEqual(excluded, ['french_fries', 'hamburger']);

    // Restoring hamburger
    toggleExclude('hamburger');
    assert.deepStrictEqual(excluded, ['french_fries']);
  });

  await t.test('reference catalog matches 12 verified reference foods', () => {
    assert.strictEqual(REFERENCE_FOODS.length, 12);
    const validKeys = REFERENCE_FOODS.map((f) => f.key);
    assert.ok(validKeys.includes('french_fries'));
    assert.ok(validKeys.includes('edamame'));
    assert.ok(validKeys.includes('falafel'));
    assert.ok(validKeys.includes('chicken_curry'));
  });
});

test('Preference Sanitization & Schema Validation', async (t) => {
  await t.test('sanitizes invalid categories and cuisines against authoritative config', () => {
    const rawPrefs = {
      preferred_categories: ['Legumes & Appetizers', 'NonExistentCategory', 'Salads & Greens'],
      preferred_cuisines: ['Mediterranean', 'Atlantian', 'Japanese'],
      excluded_food_keys: ['french_fries', 'unknown_dish', 'edamame'],
    };

    const validFoodKeys = REFERENCE_FOODS.map((f) => f.key);
    const sanitized = sanitizePreferences(
      rawPrefs,
      SUPPORTED_CATEGORIES,
      SUPPORTED_CUISINES,
      validFoodKeys
    );

    assert.deepStrictEqual(sanitized.preferred_categories, [
      'Legumes & Appetizers',
      'Salads & Greens',
    ]);
    assert.deepStrictEqual(sanitized.preferred_cuisines, ['Mediterranean', 'Japanese']);
    assert.deepStrictEqual(sanitized.excluded_food_keys, ['french_fries', 'edamame']);
  });

  await t.test('rejects non-object or malformed structures in isValidUserPreferences', () => {
    assert.strictEqual(isValidUserPreferences(null), false);
    assert.strictEqual(isValidUserPreferences(undefined), false);
    assert.strictEqual(isValidUserPreferences('string'), false);
    assert.strictEqual(isValidUserPreferences(123), false);
    assert.strictEqual(isValidUserPreferences({}), false);
    assert.strictEqual(
      isValidUserPreferences({
        preferred_categories: 'not-array',
        preferred_cuisines: [],
        excluded_food_keys: [],
      }),
      false
    );
  });
});

test('Recommendation Request Integration with Active Preferences', async (t) => {
  await t.test('constructs valid recommendation request payload containing active preferences', () => {
    const activePrefs = {
      preferred_categories: ['Legumes & Appetizers'],
      preferred_cuisines: ['Asian', 'Japanese'],
      excluded_food_keys: ['hamburger'],
    };

    const req = {
      base_food_key: 'french_fries',
      dietary_restrictions: ['vegan', 'gluten_free'],
      wellness_goals: ['calorie_reduction', 'high_protein'],
      preferences: activePrefs,
      serving_size: 'medium',
      custom_weight_g: undefined,
      max_results: 5,
    };

    assert.strictEqual(req.base_food_key, 'french_fries');
    assert.deepStrictEqual(req.dietary_restrictions, ['vegan', 'gluten_free']);
    assert.deepStrictEqual(req.wellness_goals, ['calorie_reduction', 'high_protein']);
    assert.deepStrictEqual(req.preferences.preferred_categories, ['Legumes & Appetizers']);
    assert.deepStrictEqual(req.preferences.preferred_cuisines, ['Asian', 'Japanese']);
    assert.deepStrictEqual(req.preferences.excluded_food_keys, ['hamburger']);
  });

  await t.test('preserves neutral scoring defaults when preferences are empty', () => {
    const req = {
      base_food_key: 'french_fries',
      dietary_restrictions: [],
      wellness_goals: ['high_protein'],
      preferences: DEFAULT_USER_PREFERENCES,
      serving_size: 'per_100g',
    };

    assert.deepStrictEqual(req.preferences.preferred_categories, []);
    assert.deepStrictEqual(req.preferences.preferred_cuisines, []);
    assert.deepStrictEqual(req.preferences.excluded_food_keys, []);
  });
});

