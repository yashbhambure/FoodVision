import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const INSIGHTS_PAGE_PATH = path.resolve('frontend/src/app/insights/page.tsx');
const CALC_SECTION_PATH = path.resolve('frontend/src/components/insights/MetricCalculationsSection.tsx');

test('Model Insights Page includes Metric Calculations tab and section', () => {
  const pageContent = fs.readFileSync(INSIGHTS_PAGE_PATH, 'utf-8');
  assert.match(pageContent, /MetricCalculationsSection/, 'InsightsPage must import and render MetricCalculationsSection');
  assert.match(pageContent, /id: 'calculations'/, 'InsightsPage must include calculations tab');
  assert.match(pageContent, /Macro Precision/, 'InsightsPage must display Macro Precision');
  assert.match(pageContent, /Macro Recall/, 'InsightsPage must display Macro Recall');
  assert.match(pageContent, /OOD AUROC/, 'InsightsPage must display OOD AUROC');
});

test('MetricCalculationsSection covers Accuracy, Precision, Recall, F1, AUROC, Calibration, XAI, and Few-Shot calculations', () => {
  const calcContent = fs.readFileSync(CALC_SECTION_PATH, 'utf-8');

  const requiredMetrics = [
    'Top-1 Classification Accuracy',
    'Top-5 Classification Accuracy',
    'Precision (Per-Class & Macro Precision)',
    'Recall / Sensitivity (Per-Class & Macro Recall)',
    'F1 Score & Macro F1 Score',
    'AUROC (Area Under ROC Curve — OOD Detection)',
    'OOD Rejection Rate (at 5th-Percentile ID Threshold)',
    'Expected Calibration Error (ECE — 15 Bins)',
    'Brier Score & Negative Log-Likelihood (NLL)',
    'Grad-CAM Deletion Drop',
    'Cosine Nearest-Neighbor Consistency & Feature Purity',
    'Few-Shot Prototype AND-Margin Match & Hijack Rate',
    'Mean & Standard Deviation CPU Inference Latency',
  ];

  for (const name of requiredMetrics) {
    assert.ok(calcContent.includes(name), `Missing calculation card for: ${name}`);
  }

  // Verify formulas and real FoodVision numbers
  assert.match(calcContent, /TP_c \/ \(TP_c \+ FP_c\)/, 'Must include Precision formula');
  assert.match(calcContent, /TP_c \/ \(TP_c \+ FN_c\)/, 'Must include Recall formula');
  assert.match(calcContent, /2 × \(Precision_c × Recall_c\)/, 'Must include F1 formula');
  assert.match(calcContent, /0\.9705/, 'Must include measured avg AUROC');
  assert.match(calcContent, /0\.9907/, 'Must include Flowers-102 AUROC');
  assert.match(calcContent, /0\.9503/, 'Must include DTD AUROC');
  assert.match(calcContent, /min-h-\[44px\]/, 'Interactive buttons/selects must preserve 44px touch target');
});
