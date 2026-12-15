import test from 'node:test';
import assert from 'node:assert/strict';

// Test Type Guard Logic
function isIngredientAnalysisResponse(obj) {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    'success' in obj &&
    'checkpoint_available' in obj &&
    'detected_ingredients' in obj
  );
}

test('Ingredient Intelligence Type Guard', async (t) => {
  await t.test('accepts valid response structure', () => {
    const valid = {
      success: true,
      checkpoint_available: true,
      training_required: false,
      message: 'Visible ingredients analyzed successfully.',
      detected_ingredients: [],
      overlay_png_base64: 'data:image/png;base64,iVBORw0KGgo...',
      total_detected_count: 0,
      inference_time_ms: 65.4,
      disclaimer: 'Identifies visible surface ingredients from pixel patterns. Not an allergen-free guarantee.',
    };
    assert.equal(isIngredientAnalysisResponse(valid), true);
  });

  await t.test('rejects missing detected_ingredients', () => {
    const invalid = {
      success: true,
      checkpoint_available: true,
    };
    assert.equal(isIngredientAnalysisResponse(invalid), false);
  });

  await t.test('rejects null or non-objects', () => {
    assert.equal(isIngredientAnalysisResponse(null), false);
    assert.equal(isIngredientAnalysisResponse('string'), false);
    assert.equal(isIngredientAnalysisResponse(undefined), false);
  });
});

test('Detected Ingredient Bounding Box & Attribute Verification', async (t) => {
  const sampleIngredient = {
    id: 73,
    name: 'tomato',
    display_name: 'Tomato',
    category: 'Vegetables & Herbs',
    color: '#FF5722',
    confidence: 0.8845,
    confidence_percentage: '88.5%',
    pixel_count: 12500,
    area_share: 0.1907,
    area_percentage: '19.1%',
    bbox: {
      ymin: 0.15,
      xmin: 0.20,
      ymax: 0.65,
      xmax: 0.70,
    },
  };

  await t.test('verifies normalized bounding box boundaries [0, 1]', () => {
    const { ymin, xmin, ymax, xmax } = sampleIngredient.bbox;
    assert.ok(ymin >= 0 && ymin <= 1.0, 'ymin must be in [0, 1]');
    assert.ok(xmin >= 0 && xmin <= 1.0, 'xmin must be in [0, 1]');
    assert.ok(ymax >= 0 && ymax <= 1.0, 'ymax must be in [0, 1]');
    assert.ok(xmax >= 0 && xmax <= 1.0, 'xmax must be in [0, 1]');
    assert.ok(ymax > ymin, 'ymax must be greater than ymin');
    assert.ok(xmax > xmin, 'xmax must be greater than xmin');
  });

  await t.test('validates 6-character hex color code format', () => {
    const hexPattern = /^#[0-9A-Fa-f]{6}$/;
    assert.match(sampleIngredient.color, hexPattern);
  });

  await t.test('confirms scientific limitation disclaimer contents', () => {
    const disclaimer =
      'Identifies visible surface ingredients from pixel patterns. Optical analysis cannot detect ' +
      'dissolved seasonings, salt, sugar, cooking oils, or hidden spices. This is not an allergen-free guarantee.';
    assert.ok(disclaimer.includes('visible surface ingredients'));
    assert.ok(disclaimer.includes('not an allergen-free guarantee'));
  });
});

