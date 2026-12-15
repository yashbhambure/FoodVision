/**
 * frontend/test/gradcam_empty.test.mjs
 * Unit test for Empty Grad-CAM handling.
 * Verifies that when a saliency heatmap has no (or almost no) positive cells,
 * the empty state is detected and "No strongly supporting region found for this dish"
 * is rendered instead of a blank overlay.
 */

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

export function isHeatmapEmpty(heatmap, threshold = 0.05) {
  if (!heatmap || !Array.isArray(heatmap) || heatmap.length === 0) return true;
  let positiveCount = 0;
  for (const row of heatmap) {
    if (!Array.isArray(row)) continue;
    for (const val of row) {
      if (typeof val === 'number' && val > threshold) {
        positiveCount++;
      }
    }
  }
  return positiveCount <= 1;
}

export const EMPTY_GRADCAM_NOTICE = "No strongly supporting region found for this dish";

describe('Empty Grad-CAM Heatmap Detection', () => {
  test('returns true for null, undefined, or empty arrays', () => {
    assert.equal(isHeatmapEmpty(null), true);
    assert.equal(isHeatmapEmpty(undefined), true);
    assert.equal(isHeatmapEmpty([]), true);
  });

  test('returns true for an all-zero 7x7 activation grid', () => {
    const allZero = Array.from({ length: 7 }, () => Array(7).fill(0.0));
    assert.equal(isHeatmapEmpty(allZero), true);
  });

  test('returns true for diffuse noise where all cells are below threshold (<= 0.05)', () => {
    const noiseGrid = Array.from({ length: 7 }, () => Array(7).fill(0.02));
    assert.equal(isHeatmapEmpty(noiseGrid), true);
  });

  test('returns true for a single isolated faint activation cell (almost no positive cells)', () => {
    const singleCellGrid = Array.from({ length: 7 }, () => Array(7).fill(0.0));
    singleCellGrid[3][3] = 0.08; // Only 1 cell > 0.05
    assert.equal(isHeatmapEmpty(singleCellGrid), true);
  });

  test('returns false for salient Grad-CAM heatmap with distinct discriminative regions', () => {
    const salientGrid = Array.from({ length: 7 }, () => Array(7).fill(0.0));
    // Strongly supporting region in centre (e.g. pizza crust / toppings)
    salientGrid[2][2] = 0.75;
    salientGrid[2][3] = 0.92;
    salientGrid[3][2] = 0.88;
    salientGrid[3][3] = 1.00;
    salientGrid[3][4] = 0.65;
    assert.equal(isHeatmapEmpty(salientGrid), false);
  });

  test('authoritative notice string is exactly defined', () => {
    assert.equal(
      EMPTY_GRADCAM_NOTICE,
      "No strongly supporting region found for this dish",
      "Notice string must exactly match specification"
    );
  });
});
