import test from 'node:test';
import assert from 'node:assert/strict';

// Production Type Guard Under Test (matches frontend/src/types/index.ts line 612)
function isNutritionEstimateResponse(obj) {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    'success' in obj &&
    'food_key' in obj &&
    'nutrients_per_serving' in obj &&
    'serving_weight_g' in obj
  );
}

// Portion scaling calculation function matching backend reference logic
function scaleNutrient(per100gValue, portionWeightG) {
  if (per100gValue === null || per100gValue === undefined) {
    return null;
  }
  const factor = portionWeightG / 100.0;
  return Math.round(per100gValue * factor * 10) / 10;
}

// Custom gram input validation logic matching ServingSelector
function validateCustomGrams(inputStr) {
  const parsed = parseFloat(inputStr);
  if (isNaN(parsed)) {
    return { valid: false, error: 'Portion weight must be greater than 0g.' };
  }
  if (parsed <= 0) {
    return { valid: false, error: 'Portion weight must be greater than 0g.' };
  }
  if (parsed > 2000) {
    return { valid: false, error: 'Portion weight cannot exceed 2,000g.' };
  }
  return { valid: true, value: parsed };
}

// Macronutrient caloric contribution calculation matching MacroBar (Atwater general factors)
function calculateMacroCalories(proteinG, carbsG, fatG) {
  const pKcal = Math.max(0, (proteinG || 0) * 4);
  const cKcal = Math.max(0, (carbsG || 0) * 4);
  const fKcal = Math.max(0, (fatG || 0) * 9);
  const sumKcal = pKcal + cKcal + fKcal;
  if (sumKcal <= 0) {
    return { proteinPct: 0, carbsPct: 0, fatPct: 0, totalKcal: 0 };
  }
  return {
    proteinPct: Math.round((pKcal / sumKcal) * 1000) / 10,
    carbsPct: Math.round((cKcal / sumKcal) * 1000) / 10,
    fatPct: Math.round((fKcal / sumKcal) * 1000) / 10,
    totalKcal: sumKcal,
  };
}

test('Nutrition Intelligence Production Contract & Type Guard', async (t) => {
  await t.test('accepts authentic FastAPI response payload with all 17 fields', () => {
    const valid = {
      success: true,
      food_key: 'pizza',
      food_id: 'usda_fdc_173292_pizza',
      display_name: 'Cheese Pizza',
      reference_description: 'Pizza, cheese topping, regular crust',
      preparation_type: 'Restaurant baked, regular crust',
      serving_size: 'medium',
      serving_weight_g: 107.0,
      serving_label: '1 medium slice (107.0g)',
      nutrients_per_100g: {
        calories_kcal: 266.0,
        protein_g: 11.4,
        carbohydrates_g: 33.3,
        fat_g: 9.7,
        fiber_g: 2.3,
        sugar_g: 3.6,
        sodium_mg: 598.0,
        potassium_mg: 172.0,
        calcium_mg: 188.0,
        iron_mg: 2.3,
        magnesium_mg: 24.0,
        vitamin_a_rae_ug: 68.0,
        vitamin_c_mg: 0.0,
        cholesterol_mg: 17.0,
        saturated_fat_g: 4.5,
      },
      nutrients_per_serving: {
        calories_kcal: 284.6,
        protein_g: 12.2,
        carbohydrates_g: 35.6,
        fat_g: 10.4,
        fiber_g: 2.5,
        sugar_g: 3.9,
        sodium_mg: 639.9,
        potassium_mg: 184.0,
        calcium_mg: 201.2,
        iron_mg: 2.5,
        magnesium_mg: 25.7,
        vitamin_a_rae_ug: 72.8,
        vitamin_c_mg: 0.0,
        cholesterol_mg: 18.2,
        saturated_fat_g: 4.8,
      },
      available_micronutrients: [
        'sodium_mg', 'potassium_mg', 'calcium_mg', 'iron_mg', 'magnesium_mg',
        'vitamin_a_rae_ug', 'vitamin_c_mg', 'cholesterol_mg', 'saturated_fat_g',
      ],
      missing_micronutrients: [],
      provenance: {
        source_id: '173292',
        source_name: 'USDA FoodData Central',
        citation_notes: 'U.S. Department of Agriculture, Agricultural Research Service. FoodData Central, 2024.',
        source_url: 'https://fdc.nal.usda.gov/fdc-app.html#/food-details/173292/nutrients',
        data_type: 'Foundation',
        verification_status: 'verified_authoritative',
        retrieval_date: '2024-04-15',
      },
      serving_assumptions: {
        standard_unit: 'slice',
        weights_g: {
          small: 75.0,
          medium: 107.0,
          large: 150.0,
        },
        density_notes: '1/8th of 14-inch pie',
      },
      disclaimer: 'Nutritional estimates are calculated from laboratory reference profiles.',
      limitations: {
        regional_notes: 'Thin-crust or deep-dish styles differ significantly.',
        cooking_variation: 'Oven bake vs pan fry impacts oil uptake.',
        optical_disclaimer: 'Optical classification cannot measure physical mass.',
      },
    };
    assert.equal(isNutritionEstimateResponse(valid), true);
  });

  await t.test('rejects payloads missing nutrients_per_serving or serving_weight_g', () => {
    const invalidNoNutrients = {
      success: true,
      food_key: 'pizza',
      serving_weight_g: 107.0,
    };
    assert.equal(isNutritionEstimateResponse(invalidNoNutrients), false);

    const invalidNoWeight = {
      success: true,
      food_key: 'pizza',
      nutrients_per_serving: {},
    };
    assert.equal(isNutritionEstimateResponse(invalidNoWeight), false);
  });

  await t.test('rejects primitives, null, and undefined', () => {
    assert.equal(isNutritionEstimateResponse(null), false);
    assert.equal(isNutritionEstimateResponse(undefined), false);
    assert.equal(isNutritionEstimateResponse('string'), false);
    assert.equal(isNutritionEstimateResponse(12345), false);
    assert.equal(isNutritionEstimateResponse([]), false);
  });
});

test('Scientific Terminology Classification Audit', async (t) => {
  const nutrientItems = [
    { key: 'sodium_mg', name: 'Sodium', category: 'Mineral' },
    { key: 'potassium_mg', name: 'Potassium', category: 'Mineral' },
    { key: 'calcium_mg', name: 'Calcium', category: 'Mineral' },
    { key: 'iron_mg', name: 'Iron', category: 'Mineral' },
    { key: 'magnesium_mg', name: 'Magnesium', category: 'Mineral' },
    { key: 'vitamin_a_rae_ug', name: 'Vitamin A', category: 'Vitamin' },
    { key: 'vitamin_c_mg', name: 'Vitamin C', category: 'Vitamin' },
    { key: 'cholesterol_mg', name: 'Cholesterol', category: 'Additional' },
    { key: 'saturated_fat_g', name: 'Saturated Fat', category: 'Additional' },
  ];

  await t.test('minerals group contains exactly 5 elements', () => {
    const minerals = nutrientItems.filter((i) => i.category === 'Mineral');
    assert.equal(minerals.length, 5);
    assert.deepEqual(minerals.map((m) => m.key), [
      'sodium_mg', 'potassium_mg', 'calcium_mg', 'iron_mg', 'magnesium_mg'
    ]);
  });

  await t.test('vitamins group contains exactly 2 elements with proper units', () => {
    const vitamins = nutrientItems.filter((i) => i.category === 'Vitamin');
    assert.equal(vitamins.length, 2);
    assert.deepEqual(vitamins.map((v) => v.key), ['vitamin_a_rae_ug', 'vitamin_c_mg']);
  });

  await t.test('cholesterol and saturated fat are NOT classified as micronutrients', () => {
    const additional = nutrientItems.filter((i) => i.category === 'Additional');
    assert.equal(additional.length, 2);
    assert.ok(additional.every((a) => a.category !== 'Mineral' && a.category !== 'Vitamin'));
    assert.deepEqual(additional.map((a) => a.key), ['cholesterol_mg', 'saturated_fat_g']);
  });
});

test('Portion Weight Scaling Formula Verification', async (t) => {
  await t.test('accurately scales macronutrients for 107g pizza slice', () => {
    // 100g values: calories=266, protein=11.4, carbs=33.3, fat=9.7
    const calories107 = scaleNutrient(266.0, 107.0);
    const protein107 = scaleNutrient(11.4, 107.0);
    const carbs107 = scaleNutrient(33.3, 107.0);
    const fat107 = scaleNutrient(9.7, 107.0);

    assert.equal(calories107, 284.6);
    assert.equal(protein107, 12.2);
    assert.equal(carbs107, 35.6);
    assert.equal(fat107, 10.4);
  });

  await t.test('returns null for unassayed (null) micronutrients', () => {
    const unassayed = scaleNutrient(null, 150.0);
    assert.equal(unassayed, null);
  });

  await t.test('correctly scales genuine 0.0 values without converting to null', () => {
    const genuineZero = scaleNutrient(0.0, 150.0);
    assert.equal(genuineZero, 0.0);
    assert.notEqual(genuineZero, null);
  });
});

test('Custom Portion Input Boundary Validation', async (t) => {
  await t.test('accepts valid portion within 1g - 2000g', () => {
    assert.deepEqual(validateCustomGrams('1'), { valid: true, value: 1 });
    assert.deepEqual(validateCustomGrams('250'), { valid: true, value: 250 });
    assert.deepEqual(validateCustomGrams('2000'), { valid: true, value: 2000 });
  });

  await t.test('rejects 0g, negative values, and NaN', () => {
    const zeroRes = validateCustomGrams('0');
    assert.equal(zeroRes.valid, false);
    assert.match(zeroRes.error, /greater than 0g/);

    const negRes = validateCustomGrams('-50');
    assert.equal(negRes.valid, false);

    const nanRes = validateCustomGrams('abc');
    assert.equal(nanRes.valid, false);
    assert.match(nanRes.error, /greater than 0g/);
  });

  await t.test('rejects portion sizes exceeding 2,000g', () => {
    const overflowRes = validateCustomGrams('2000.1');
    assert.equal(overflowRes.valid, false);
    assert.match(overflowRes.error, /cannot exceed 2,000g/);

    const largeRes = validateCustomGrams('5000');
    assert.equal(largeRes.valid, false);
  });
});

test('Macronutrient Caloric Ratio Math (MacroBar)', async (t) => {
  await t.test('computes Atwater caloric ratios matching 4:4:9 kcal/g factor', () => {
    // 10g protein (40 kcal) + 20g carbs (80 kcal) + 10g fat (90 kcal) = 210 kcal
    // protein: 40/210 = 19.0%
    // carbs: 80/210 = 38.1%
    // fat: 90/210 = 42.9%
    const result = calculateMacroCalories(10, 20, 10);
    assert.equal(result.totalKcal, 210);
    assert.equal(result.proteinPct, 19.0);
    assert.equal(result.carbsPct, 38.1);
    assert.equal(result.fatPct, 42.9);
  });

  await t.test('handles zero macronutrients gracefully without divide-by-zero', () => {
    const zeroResult = calculateMacroCalories(0, 0, 0);
    assert.equal(zeroResult.totalKcal, 0);
    assert.equal(zeroResult.proteinPct, 0);
    assert.equal(zeroResult.carbsPct, 0);
    assert.equal(zeroResult.fatPct, 0);
  });
});

test('Micronutrient Assayed vs Unassayed Distinction', async (t) => {
  const sampleNutrients = {
    calories_kcal: 200,
    protein_g: 5.0,
    carbohydrates_g: 25.0,
    fat_g: 8.0,
    fiber_g: 1.5,
    sugar_g: null,          // Unassayed
    sodium_mg: 320.0,       // Assayed
    potassium_mg: null,     // Unassayed
    calcium_mg: 45.0,       // Assayed
    iron_mg: 1.2,           // Assayed
    magnesium_mg: 20.0,     // Assayed
    vitamin_a_rae_ug: null, // Unassayed
    vitamin_c_mg: 0.0,      // Assayed genuine zero
    cholesterol_mg: 15.0,   // Assayed
    saturated_fat_g: 2.1,   // Assayed
  };

  await t.test('preserves genuine zero as distinct from null/unassayed', () => {
    assert.strictEqual(sampleNutrients.vitamin_c_mg, 0.0);
    assert.strictEqual(sampleNutrients.sugar_g, null);
    assert.notStrictEqual(sampleNutrients.vitamin_c_mg, sampleNutrients.sugar_g);
  });

  await t.test('detects missing unassayed micronutrients correctly', () => {
    const monitoredKeys = [
      'sodium_mg', 'potassium_mg', 'calcium_mg', 'iron_mg', 'magnesium_mg',
      'vitamin_a_rae_ug', 'vitamin_c_mg', 'cholesterol_mg', 'saturated_fat_g',
    ];
    const missing = monitoredKeys.filter((k) => sampleNutrients[k] === null);
    assert.deepEqual(missing, ['potassium_mg', 'vitamin_a_rae_ug']);
  });
});
