'use client';

import React, { useMemo, useState } from 'react';
import { Calculator, CheckCircle2, Filter, Sigma } from 'lucide-react';
import type { BenchmarkItem, MetricsResponse } from '@/types';

type MetricCategory =
  | 'all'
  | 'classification'
  | 'ood'
  | 'calibration'
  | 'explainability'
  | 'fewshot_latency';

interface MetricFormulaCardData {
  id: string;
  category: Exclude<MetricCategory, 'all'>;
  name: string;
  measuredValue: string;
  badgeText: keyof typeof BADGE_CLASSES;
  formula: string;
  variables: string[];
  workedCalculation: string;
  interpretation: string;
}

interface MetricCalculationsSectionProps {
  metrics?: MetricsResponse['metrics'];
  defaultCategory?: MetricCategory;
  compact?: boolean;
}

const BADGE_CLASSES = {
  CLASSIFICATION: 'badge-cyan',
  'OOD / AUROC': 'badge-amber',
  CALIBRATION: 'badge-cyan',
  'XAI FAITHFULNESS': 'badge-purple',
  'FEW-SHOT METRIC': 'border border-emerald-500/35 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300',
  'RUNTIME LATENCY': 'badge-amber',
};

export const MetricCalculationsSection: React.FC<MetricCalculationsSectionProps> = ({
  metrics,
  defaultCategory = 'all',
  compact = false,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<MetricCategory>(defaultCategory);
  const [selectedClassName, setSelectedClassName] = useState<string>('apple_pie');

  const headline = metrics?.headline_metrics;
  const fullEval = metrics?.full_test_eval;
  const perClass = useMemo(() => metrics?.per_class_metrics ?? [], [metrics?.per_class_metrics]);
  const relSummary = metrics?.reliability_summary;

  const top1Pct = headline?.v2_top1_test?.value ?? 89.76;
  const top1Correct = headline?.v2_top1_test?.correct_count ?? 22664;
  const totalTest = headline?.v2_top1_test?.total_count ?? 25250;
  const top5Pct = headline?.v2_top5_test?.value ?? 98.18;
  const macroPrecPct = fullEval?.macro_precision != null ? fullEval.macro_precision * 100 : 89.74;
  const macroRecPct = fullEval?.macro_recall != null ? fullEval.macro_recall * 100 : 89.76;
  const macroF1Pct =
    fullEval?.macro_f1 != null
      ? fullEval.macro_f1 * 100
      : perClass.length > 0
      ? (perClass.reduce((acc, c) => acc + c.f1, 0) / perClass.length) * (perClass[0].f1 <= 1 ? 100 : 1)
      : 89.73;

  const rawEce = relSummary?.raw_ece_pct ?? '9.88%';
  const scaledEce = relSummary?.temperature_scaled_ece_pct ?? '0.99%';
  const rawBrier = relSummary?.raw_brier?.toFixed(4) ?? '0.1608';
  const scaledBrier = relSummary?.temperature_scaled_brier?.toFixed(4) ?? '0.1469';
  const latencyMean = metrics?.latency_cpu_ms ?? 136.24;

  // Pick a real class from per_class_metrics for the interactive per-class calculator
  const activeClassRecord: BenchmarkItem = useMemo(() => {
    const found = perClass.find((c) => c.class_name === selectedClassName);
    if (found) return found;
    if (perClass.length > 0) return perClass[0];
    return {
      class_name: 'apple_pie',
      support: 250,
      precision: 0.786,
      recall: 0.72,
      f1: 0.7516,
    };
  }, [perClass, selectedClassName]);

  const classPrec = activeClassRecord.precision > 1 ? activeClassRecord.precision / 100 : activeClassRecord.precision;
  const classRec = activeClassRecord.recall > 1 ? activeClassRecord.recall / 100 : activeClassRecord.recall;
  const classF1 = activeClassRecord.f1 > 1 ? activeClassRecord.f1 / 100 : activeClassRecord.f1;
  const classSupport = activeClassRecord.support || 250;
  const approxTP = Math.round(classRec * classSupport);
  const approxFN = Math.max(0, classSupport - approxTP);
  const approxFP = classPrec > 0 ? Math.max(0, Math.round(approxTP / classPrec - approxTP)) : 0;

  const metricCards: MetricFormulaCardData[] = useMemo(
    () => [
      {
        id: 'top1-accuracy',
        category: 'classification',
        name: 'Top-1 Classification Accuracy',
        measuredValue: `${top1Pct.toFixed(2)}%`,
        badgeText: 'CLASSIFICATION',
        formula: 'Top-1 Accuracy = (1 / N) × Σᵢ₌₁ᴺ 𝟙(ŷᵢ = yᵢ)  =  Correct Predictions / Total Images',
        variables: [
          'N = Total test images evaluated (25,250 across 101 Food-101 classes)',
          'ŷᵢ = argmax_c P(c | xᵢ) (highest-probability predicted class)',
          'yᵢ = Ground-truth Food-101 label for image i',
        ],
        workedCalculation: `${top1Correct.toLocaleString()} / ${totalTest.toLocaleString()} = ${(
          top1Correct / totalTest
        ).toFixed(6)} → ${top1Pct.toFixed(2)}% (EXIF pipeline: 22,663 / 25,250 = 89.75%)`,
        interpretation:
          'Fraction of all test images whose single highest-confidence prediction exactly matches the true culinary class.',
      },
      {
        id: 'top5-accuracy',
        category: 'classification',
        name: 'Top-5 Classification Accuracy',
        measuredValue: `${top5Pct.toFixed(2)}%`,
        badgeText: 'CLASSIFICATION',
        formula: 'Top-5 Accuracy = (1 / N) × Σᵢ₌₁ᴺ 𝟙(yᵢ ∈ Top5(p̂ᵢ))',
        variables: [
          'Top5(p̂ᵢ) = Set of the 5 classes with highest softmax probabilities for image i',
          'yᵢ = Ground-truth label for image i',
        ],
        workedCalculation: `24,790 / 25,250 = ${(24790 / 25250).toFixed(6)} → ${top5Pct.toFixed(2)}%`,
        interpretation:
          'Measures whether the true dish appears anywhere inside the top 5 ranked predictions (useful when visually similar cuts like steak vs. filet mignon compete).',
      },
      {
        id: 'precision',
        category: 'classification',
        name: 'Precision (Per-Class & Macro Precision)',
        measuredValue: `${macroPrecPct.toFixed(2)}%`,
        badgeText: 'CLASSIFICATION',
        formula: 'Precision_c = TP_c / (TP_c + FP_c)   |   Macro Precision = (1 / C) × Σ_c Precision_c',
        variables: [
          'TP_c (True Positives) = Images of class c correctly predicted as c',
          'FP_c (False Positives) = Non-c images mistakenly predicted as c',
          'C = 101 Food-101 categories',
        ],
        workedCalculation: `Example (apple_pie): 180 / (180 + 49) = 0.7860 (78.60%)  |  Macro Mean across 101 classes = ${macroPrecPct.toFixed(
          2
        )}%`,
        interpretation:
          'Out of all images predicted as a given dish, what percentage truly belong to that dish (measures false-alarm resistance).',
      },
      {
        id: 'recall',
        category: 'classification',
        name: 'Recall / Sensitivity (Per-Class & Macro Recall)',
        measuredValue: `${macroRecPct.toFixed(2)}%`,
        badgeText: 'CLASSIFICATION',
        formula: 'Recall_c = TP_c / (TP_c + FN_c)   |   Macro Recall = (1 / C) × Σ_c Recall_c',
        variables: [
          'TP_c (True Positives) = Images of class c correctly predicted as c',
          'FN_c (False Negatives) = Images of class c missed (predicted as another class)',
          'TP_c + FN_c = Support_c = 250 test images per Food-101 class',
        ],
        workedCalculation: `Example (apple_pie): 180 / (180 + 70) = 0.7200 (72.00%)  |  Balanced 101-class Macro Recall = ${macroRecPct.toFixed(
          2
        )}%`,
        interpretation:
          'Out of all actual photos of a dish in the test set, what percentage the model successfully detected.',
      },
      {
        id: 'f1-score',
        category: 'classification',
        name: 'F1 Score & Macro F1 Score',
        measuredValue: `${macroF1Pct.toFixed(2)}%`,
        badgeText: 'CLASSIFICATION',
        formula: 'F1_c = 2 × (Precision_c × Recall_c) / (Precision_c + Recall_c)   |   Macro F1 = (1 / C) × Σ_c F1_c',
        variables: [
          'Harmonic mean penalizing extreme imbalance between Precision_c and Recall_c',
          'Unweighted arithmetic average across all C = 101 classes',
        ],
        workedCalculation: `Example (apple_pie): 2 × (0.7860 × 0.7200) / (0.7860 + 0.7200) = 1.13184 / 1.5060 = 0.7516 (75.16%)  |  Macro F1 = ${macroF1Pct.toFixed(
          2
        )}%`,
        interpretation:
          'Balances false positives and false negatives into a single per-class score; Macro F1 weights every dish equally.',
      },
      {
        id: 'auroc',
        category: 'ood',
        name: 'AUROC (Area Under ROC Curve — OOD Detection)',
        measuredValue: '0.9705 avg',
        badgeText: 'OOD / AUROC',
        formula:
          'TPR(t) = TP(t)/P ,  FPR(t) = FP(t)/N_neg  |  AUROC = Σ_k (FPR_{k+1} − FPR_k) × (TPR_k + TPR_{k+1}) / 2  =  P(S_ID > S_OOD)',
        variables: [
          'S(x) = max_c z_c(x) (Maximum Logit score; higher = more familiar in-distribution food)',
          'TPR(t) = In-distribution Food-101 images correctly retained at threshold t',
          'FPR(t) = Out-of-distribution (non-food) images mistakenly accepted at threshold t',
        ],
        workedCalculation:
          'Flowers-102 (n=600): AUROC = 0.9907 (Energy: 0.9903, MSP: 0.9862) | DTD Textures (n=600): AUROC = 0.9503 | Mean = (0.9907 + 0.9503) / 2 = 0.9705',
        interpretation:
          'Threshold-independent probability that a genuine Food-101 photo receives a higher Max Logit score than a non-food OOD photo (1.00 = perfect separation).',
      },
      {
        id: 'ood-rejection',
        category: 'ood',
        name: 'OOD Rejection Rate (at 5th-Percentile ID Threshold)',
        measuredValue: '99.73% (Full)',
        badgeText: 'OOD / AUROC',
        formula: 'Rejection Rate = |{ x ∈ OOD : max_c z_c(x) < τ }| / |OOD|   where τ = Percentile₅(S_ID_val)',
        variables: [
          'τ = 4.7534 (5th percentile of Food-101 validation Max Logits, keeping 95% of valid food)',
          'Flagged as unfamiliar whenever max_c z_c(x) < 4.7534',
        ],
        workedCalculation:
          'Flowers-102 full (n=8,189): 8,167 / 8,189 = 99.73% | Benchmark slices (n=600): 561 / 600 = 93.5% (Flowers-102), 460 / 600 = 76.7% (DTD)',
        interpretation:
          'Operational safety rate preventing non-food images (flowers, textures, objects) from receiving confident food calorie estimates.',
      },
      {
        id: 'ece',
        category: 'calibration',
        name: 'Expected Calibration Error (ECE — 15 Bins)',
        measuredValue: `${rawEce} → ${scaledEce}`,
        badgeText: 'CALIBRATION',
        formula: 'ECE = Σ_{m=1}^{15} (|B_m| / N) × | acc(B_m) − conf(B_m) |',
        variables: [
          'B_m = Test images whose top softmax confidence falls into bin m (width 1/15 ≈ 0.0667)',
          'acc(B_m) = Empirical accuracy inside bin m; conf(B_m) = Mean predicted probability in bin m',
        ],
        workedCalculation: `Uncalibrated (T=1.0): ${rawEce} (under-confident) → Val Temperature Scaled (T=0.787): ${scaledEce} across 25,250 test images`,
        interpretation:
          'Weighted average gap between predicted softmax confidence and actual observed accuracy.',
      },
      {
        id: 'brier-nll',
        category: 'calibration',
        name: 'Brier Score & Negative Log-Likelihood (NLL)',
        measuredValue: `BS ${rawBrier} | NLL 0.4558`,
        badgeText: 'CALIBRATION',
        formula: 'BS = (1/N) Σᵢ Σ_c (p̂_{i,c} − y_{i,c})²   |   NLL = −(1/N) Σᵢ log(p̂_{i, yᵢ})',
        variables: [
          'p̂_{i,c} = Predicted softmax probability for class c on image i',
          'y_{i,c} ∈ {0, 1} = One-hot ground-truth indicator',
        ],
        workedCalculation: `Raw (T=1.0): Brier = ${rawBrier}, NLL = 0.4558 | Temp-Scaled (T=0.787): Brier = ${scaledBrier}, NLL = 0.3765`,
        interpretation:
          'Proper scoring rules measuring both prediction accuracy and sharpness/calibration of the entire 101-class probability distribution (lower is better).',
      },
      {
        id: 'gradcam-faithfulness',
        category: 'explainability',
        name: 'Grad-CAM Deletion Drop (ΔP) & Top-1 Flip Rate',
        measuredValue: '-19.7 pp | 27.0%',
        badgeText: 'XAI FAITHFULNESS',
        formula: 'ΔP = mean_i [ P_masked(ŷᵢ | xᵢ^{\\20%}) − P_clean(ŷᵢ | xᵢ) ] × 100 pp   |   Flip Rate = (1/N) Σᵢ 𝟙(ŷᵢ^{\\masked} ≠ ŷᵢ)',
        variables: [
          'xᵢ^{\\20%} = Image with top 20% Grad-CAM cells on features[7] (7×7) replaced with ImageNet mean',
          'N = 500 stratified Food-101 test images (seed=42)',
        ],
        workedCalculation:
          'Top 20% masked: ΔP = -19.72 pp (95% CI [-21.6, -17.9]), Flips = 135/500 = 27.0% | Least 20% control: ΔP = +2.6 pp, Flips = 14/500 = 2.8% (p < 0.001)',
        interpretation:
          'Verifies spatial faithfulness: deleting Grad-CAM-highlighted pixels sharply drops confidence and flips predictions nearly 10× more often than deleting background cells.',
      },
      {
        id: 'feature-purity-knn',
        category: 'explainability',
        name: 'Cosine Nearest-Neighbor Consistency & Feature Purity',
        measuredValue: '93.46% vs 54.01%',
        badgeText: 'XAI FAITHFULNESS',
        formula: 'Sim(u, v) = (u · v) / (||u||₂ ||v||₂)   |   Purity_j = max_c N_{c,j} / 50',
        variables: [
          'u, v ∈ ℝ⁷⁶⁸ = Penultimate ConvNeXt-Tiny embeddings across 25,250 test images (LOO)',
          'N_{c,j} = Count of class c among the top-50 highest-activating images for channel j',
        ],
        workedCalculation:
          'k=5 NN agrees (90.61% of images): Model Acc = 21,384/22,880 = 93.46% vs Disagree: 1,280/2,370 = 54.01% | Mean channel purity = 17.45%',
        interpretation:
          'Confirms embedding neighborhood agreement strongly tracks prediction reliability while disclosing that single channels are polysemantic (mean 17.45% purity).',
      },
      {
        id: 'fewshot-rule',
        category: 'fewshot_latency',
        name: 'Few-Shot Prototype AND-Margin Match & Hijack Rate',
        measuredValue: '36.47% | 0.12% hijack',
        badgeText: 'FEW-SHOT METRIC',
        formula: 'p_k = Σᵢ₌₁ᵏ vᵢ / ||Σᵢ₌₁ᵏ vᵢ||₂   |   Match ⇔ (q · p_k ≥ τ(k)) ∧ (q · p_k − max_j(q · c_j) > δ)',
        variables: [
          'p_k = Normalized custom dish centroid from k user reference embeddings',
          'τ = 0.75 (cosine threshold), δ = 0.10 (competitive margin over nearest Food-101 class c_j)',
        ],
        workedCalculation:
          '5-shot evaluation (24,745 queries): Held-out Match Rate = 36.47% (CI [35.87%, 37.07%]), Nearest-Dish Hijack Rate = 0.12% (CI [0.09%, 0.17%])',
        interpretation:
          'Prioritizes ultra-low false hijacking of existing dishes (< 0.15%) when learning custom user recipes without retraining weights.',
      },
      {
        id: 'cpu-latency',
        category: 'fewshot_latency',
        name: 'Mean & Standard Deviation CPU Inference Latency',
        measuredValue: `${latencyMean.toFixed(2)} ms`,
        badgeText: 'RUNTIME LATENCY',
        formula: 'Mean t̄ = (1 / n) Σᵢ₌₁ⁿ tᵢ   |   Sample Std s = √[ (1 / (n − 1)) Σᵢ₌₁ⁿ (tᵢ − t̄)² ]',
        variables: [
          'tᵢ = Wall-clock forward pass latency on local CPU (PyTorch fp32, single image)',
          'n = 20 consecutive runs on pizza/1001116.jpg (after warm cache load)',
        ],
        workedCalculation: `Baseline Mean = ${latencyMean.toFixed(
          2
        )} ms (Median 135.95 ms, Min 111.19 ms, Max 173.68 ms) | With 20 custom dishes: 157.27 ms (+21.03 ms matching overhead)`,
        interpretation:
          'Quantifies real-time single-image CPU responsiveness and demonstrates minimal overhead from prototype vector search.',
      },
    ],
    [
      top1Pct,
      top1Correct,
      totalTest,
      top5Pct,
      macroPrecPct,
      macroRecPct,
      macroF1Pct,
      rawEce,
      scaledEce,
      rawBrier,
      scaledBrier,
      latencyMean,
    ]
  );

  const visibleCards = useMemo(() => {
    const filtered =
      selectedCategory === 'all'
        ? metricCards
        : metricCards.filter((c) => c.category === selectedCategory);
    return compact ? filtered.slice(0, 5) : filtered;
  }, [metricCards, selectedCategory, compact]);

  const filterButtons: { id: MetricCategory; label: string }[] = [
    { id: 'all', label: `All Metrics (${metricCards.length})` },
    { id: 'classification', label: 'Accuracy, P / R / F1' },
    { id: 'ood', label: 'AUROC & OOD' },
    { id: 'calibration', label: 'ECE, Brier & NLL' },
    { id: 'explainability', label: 'Grad-CAM & XAI' },
    { id: 'fewshot_latency', label: 'Few-Shot & Latency' },
  ];

  return (
    <div className="space-y-6">
      {/* Section Header + Category Filters */}
      <div className="space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-[var(--color-line)] pb-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Sigma className="h-4 w-4 text-[var(--color-text-accent)] shrink-0" />
              <h2 className="text-base sm:text-lg font-semibold text-[var(--color-text)]">
                Evaluation metrics and calculations
              </h2>
            </div>
            <p className="text-sm text-[var(--color-text-2)] leading-relaxed max-w-3xl">
              Explore definitions and worked examples using the 25,250-image Food-101 test benchmark.
            </p>
          </div>
        </div>

        {!compact && (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6" role="group" aria-label="Filter metrics">
            <span className="col-span-full inline-flex items-center gap-1.5 text-xs font-mono text-[var(--color-text-3)]">
              <Filter className="h-3.5 w-3.5" />
              <span>Filter:</span>
            </span>
            {filterButtons.map((btn) => (
              <button
                key={btn.id}
                type="button"
                onClick={() => setSelectedCategory(btn.id)}
                aria-pressed={selectedCategory === btn.id}
                className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-mono font-medium transition-all cursor-pointer ${
                  selectedCategory === btn.id
                    ? 'bg-[var(--accent-cyan-dim)] text-[var(--color-text-accent)] border border-[var(--accent-cyan)]/40'
                    : 'bg-[var(--color-surface-1)] text-[var(--color-text-2)] border border-[var(--color-line)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-2)]'
                }`}
              >
                {btn.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Interactive Per-Class Precision / Recall / F1 Verifier */}
      {!compact && (selectedCategory === 'all' || selectedCategory === 'classification') && (
        <div className="app-panel p-5 sm:p-6 space-y-4 font-mono">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-[var(--color-line)] pb-3.5">
            <div className="flex items-start gap-2.5">
              <Calculator className="h-4 w-4 text-[var(--accent-emerald)] shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-semibold text-[var(--color-text)]">
                  Interactive Class-Level Precision, Recall & F1 Verification
                </h3>
                <p className="text-xs text-[var(--color-text-3)] mt-0.5">
                  Select any Food-101 category from the 25,250-image benchmark to inspect its confusion counts and exact harmonic F1 calculation.
                </p>
              </div>
            </div>
            <select
              aria-label="Select Food-101 dish for metric calculation"
              value={activeClassRecord.class_name}
              onChange={(e) => setSelectedClassName(e.target.value)}
              className="min-h-[44px] min-w-0 max-w-full lg:shrink-0 px-3.5 py-2 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] text-xs text-[var(--color-text)] font-mono focus:outline-hidden focus:border-[var(--accent-cyan)] cursor-pointer"
            >
              {(perClass.length > 0
                ? perClass
                : [activeClassRecord]
              ).map((c) => (
                <option key={c.class_name} value={c.class_name}>
                  {c.class_name.replace(/_/g, ' ')} (F1: {(c.f1 > 1 ? c.f1 : c.f1 * 100).toFixed(2)}%)
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 text-xs [overflow-wrap:anywhere]">
            <div className="p-3.5 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-line)] space-y-1">
              <span className="text-[var(--color-text-3)] uppercase block">Confusion Counts (n={classSupport})</span>
              <div className="text-[var(--color-text)] font-semibold">
                TP = {approxTP} · FN = {approxFN} · FP ≈ {approxFP}
              </div>
              <span className="text-[11px] text-[var(--color-text-3)] block">
                Support = TP + FN = {classSupport}
              </span>
            </div>

            <div className="p-3.5 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-line)] space-y-1">
              <span className="text-[var(--color-text-3)] uppercase block">Precision = TP / (TP + FP)</span>
              <div className="text-[var(--accent-cyan)] font-semibold text-base">
                {(classPrec * 100).toFixed(2)}%
              </div>
              <span className="text-[11px] text-[var(--color-text-3)] block">
                {approxTP} / ({approxTP} + {approxFP}) = {classPrec.toFixed(4)}
              </span>
            </div>

            <div className="p-3.5 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-line)] space-y-1">
              <span className="text-[var(--color-text-3)] uppercase block">Recall = TP / (TP + FN)</span>
              <div className="text-[var(--accent-emerald)] font-semibold text-base">
                {(classRec * 100).toFixed(2)}%
              </div>
              <span className="text-[11px] text-[var(--color-text-3)] block">
                {approxTP} / {classSupport} = {classRec.toFixed(4)}
              </span>
            </div>

            <div className="p-3.5 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-line)] space-y-1">
              <span className="text-[var(--color-text-3)] uppercase block">F1 = 2PR / (P + R)</span>
              <div className="text-[var(--accent-purple)] font-semibold text-base">
                {(classF1 * 100).toFixed(2)}%
              </div>
              <span className="text-[11px] text-[var(--color-text-3)] block">
                2×({classPrec.toFixed(3)}×{classRec.toFixed(3)}) / ({classPrec.toFixed(3)}+{classRec.toFixed(3)}) = {classF1.toFixed(4)}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Formula & Calculation Cards Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 [overflow-wrap:anywhere]">
        {visibleCards.map((card) => {
          // F1 combines precision and recall. Give it a full row so the next category starts together.
          const summary = card.id === 'f1-score';
          return (
            <div
              key={card.id}
              className={`app-panel grid min-w-0 grid-cols-1 gap-3 p-4 sm:p-5 font-mono ${
                summary ? 'lg:col-span-full lg:grid-cols-2 lg:gap-x-6' : 'lg:row-span-5 lg:grid-rows-subgrid'
              }`}
            >
              {/* Card Header */}
              <div className="col-span-full grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start">
                <div className="flex min-w-0 flex-col items-start gap-1.5">
                  <span className={`badge-tag ${BADGE_CLASSES[card.badgeText]}`}>{card.badgeText}</span>
                  <h3 className="text-sm font-semibold text-[var(--color-text)] leading-snug">
                    {card.name}
                  </h3>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] px-3 py-1.5 sm:flex-col sm:items-end">
                  <span className="text-[10px] text-[var(--color-text-3)] uppercase">Measured</span>
                  <span className="text-sm font-semibold tabular-nums text-[var(--color-text-accent)]">
                    {card.measuredValue}
                  </span>
                </div>
              </div>

              {/* Mathematical Formula */}
              <div className="p-3 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-line)] text-xs text-[var(--color-text)] break-words">
                <span className="text-[10px] uppercase text-[var(--color-text-3)] block mb-1">
                  Formula
                </span>
                <code className="text-xs font-semibold text-[var(--accent-cyan)]">
                  {card.formula}
                </code>
              </div>

              {/* Variables */}
              <ul className={`space-y-1 pl-4 text-xs text-[var(--color-text-2)] list-disc ${summary ? 'lg:col-start-1' : ''}`}>
                {card.variables.map((v, idx) => (
                  <li key={idx} className="leading-relaxed">
                    {v}
                  </li>
                ))}
              </ul>

              {/* Worked Numerical Calculation */}
              <div className={`p-3 rounded-xl bg-[var(--color-surface-1)] border border-[var(--color-line)] text-xs space-y-1 ${summary ? 'lg:col-start-2 lg:row-start-2 lg:row-span-2' : ''}`}>
                <span className="text-[10px] uppercase text-[var(--accent-emerald)] font-semibold flex items-center gap-1">
                  <CheckCircle2 className="h-3 w-3" />
                  <span>FoodVision AI Worked Calculation</span>
                </span>
                <p className="text-xs text-[var(--color-text)] leading-relaxed break-words">
                  {card.workedCalculation}
                </p>
              </div>

              {/* Interpretation */}
              <p className="col-span-full text-xs text-[var(--color-text-3)] border-t border-[var(--color-line)] pt-2.5 leading-relaxed">
                {card.interpretation}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
};
