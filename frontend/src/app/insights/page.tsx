'use client';

import React, { useEffect, useState } from 'react';
import { Calculator, BarChart2, Search } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { ConfusionMatrixSection } from '@/components/ConfusionMatrixSection';
import { MetricCalculationsSection } from '@/components/insights/MetricCalculationsSection';
import { fetchMetrics } from '@/services/api';
import type { MetricsResponse } from '@/types';
import styles from './insights.module.css';

type SubNavTab =
  | 'performance'
  | 'calculations'
  | 'training'
  | 'classes'
  | 'confusion'
  | 'architecture'
  | 'reliability'
  | 'explanation-checks';

export default function InsightsPage() {
  const [activeTab, setActiveTab] = useState<SubNavTab>('performance');
  const [metricsResp, setMetricsResp] = useState<MetricsResponse | null>(null);
  const [classSearch, setClassSearch] = useState('');

  useEffect(() => {
    fetchMetrics().then(setMetricsResp).catch(() => {});
  }, []);

  const navTabs: { id: SubNavTab; label: string }[] = [
    { id: 'performance', label: 'Performance & Benchmarks' },
    { id: 'calculations', label: 'Metric Calculations' },
    { id: 'training', label: 'Training Progression' },
    { id: 'classes', label: 'Per-Class Evaluation' },
    { id: 'confusion', label: 'Confusion Matrix' },
    { id: 'architecture', label: 'Architecture Specs' },
    { id: 'reliability', label: 'Reliability' },
    { id: 'explanation-checks', label: 'Explanation Checks' },
  ];

  const metrics = metricsResp?.metrics;
  const headline = metrics?.headline_metrics;
  const trainingProg = metrics?.training_progression || [];
  const perClass = metrics?.per_class_metrics || [];
  const relSummary = metrics?.reliability_summary;
  const expSummary = metrics?.explainability_summary;
  const archSpecs = metrics?.architecture_specs;
  const fullEval = metrics?.full_test_eval;

  // Compute macro Precision, Recall, F1 dynamically from full_test_eval / per_class_metrics
  const macroPrecision =
    fullEval?.macro_precision != null
      ? fullEval.macro_precision * 100
      : perClass.length > 0
      ? (perClass.reduce((acc, c) => acc + (typeof c.precision === 'number' ? c.precision : 0), 0) / perClass.length) *
        (perClass[0]?.precision <= 1 ? 100 : 1)
      : 89.74;

  const macroRecall =
    fullEval?.macro_recall != null
      ? fullEval.macro_recall * 100
      : perClass.length > 0
      ? (perClass.reduce((acc, c) => acc + (typeof c.recall === 'number' ? c.recall : 0), 0) / perClass.length) *
        (perClass[0]?.recall <= 1 ? 100 : 1)
      : 89.76;

  // Compute macro F1 dynamically from per_class_metrics
  const macroF1 = perClass.length > 0
    ? (perClass.reduce((acc, c) => acc + (typeof c.f1 === 'number' ? c.f1 : 0), 0) / perClass.length) * (perClass[0]?.f1 <= 1 ? 100 : 1)
    : 89.73;

  return (
    <div className="space-y-5 sm:space-y-6 [overflow-wrap:anywhere]">
      {/* Header */}
      <PageHeader
        title="Model performance"
        description="Explore model results from 25,250 images in the Food-101 test set."
        icon={<BarChart2 className="w-5 h-5" />}
        actions={
          <span className="badge-tag badge-cyan">Benchmark Data</span>
        }
        footer={
          <>
          <label className="grid gap-1.5 text-sm font-medium sm:hidden">
            Report section
            <select className="min-h-11 w-full rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] px-3"
              value={activeTab} onChange={(e) => setActiveTab(e.target.value as SubNavTab)}>
              {navTabs.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
            </select>
          </label>
          <div className="hidden gap-1 sm:grid sm:grid-cols-4 xl:flex" role="group" aria-label="Report section">
            {navTabs.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                aria-pressed={activeTab === t.id}
                className={`min-h-[44px] min-w-[44px] px-2 py-2 rounded-xl text-xs font-medium text-balance xl:flex-auto transition-colors cursor-pointer ${
                  activeTab === t.id
                    ? 'bg-[var(--accent-cyan-dim)] text-[var(--color-text-accent)] border border-[var(--accent-cyan)]/40 shadow-sm'
                    : 'text-[var(--color-text-2)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-2)] border border-transparent'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          </>
        }
      />

      {/* SUBSECTION 1: PERFORMANCE & BENCHMARKS */}
      {activeTab === 'performance' && (
        <div className="space-y-5 sm:space-y-6">
          <div className={`${styles.stats} grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3 sm:gap-4`}>
            <div className="app-panel p-4 sm:p-5 text-center">
              <span className="text-xs font-mono text-[var(--color-text-3)] block uppercase">Top-1 Accuracy</span>
              <span className="text-2xl sm:text-3xl font-mono font-semibold text-[var(--accent-cyan)] block mt-1">
                {headline?.v2_top1_test?.value ? `${headline.v2_top1_test.value}%` : '89.76%'}
              </span>
              <span className="text-xs font-mono text-[var(--color-text-3)] block mt-0.5">
                {headline?.v2_top1_test?.correct_count ? `${headline.v2_top1_test.correct_count.toLocaleString()} / 25,250` : '22,664 / 25,250'}
              </span>
            </div>
            <div className="app-panel p-4 sm:p-5 text-center">
              <span className="text-xs font-mono text-[var(--color-text-3)] block uppercase">Top-5 Accuracy</span>
              <span className="text-2xl sm:text-3xl font-mono font-semibold text-[var(--accent-emerald)] block mt-1">
                {headline?.v2_top5_test?.value ? `${headline.v2_top5_test.value}%` : '98.18%'}
              </span>
              <span className="text-xs font-mono text-[var(--color-text-3)] block mt-0.5">
                24,790 / 25,250
              </span>
            </div>
            <div className="app-panel p-4 sm:p-5 text-center">
              <span className="text-xs font-mono text-[var(--color-text-3)] block uppercase">Macro Precision</span>
              <span className="text-2xl sm:text-3xl font-mono font-semibold text-[var(--accent-cyan)] block mt-1">
                {macroPrecision.toFixed(2)}%
              </span>
              <span className="text-xs font-mono text-[var(--color-text-3)] block mt-0.5">
                Mean TP/(TP+FP) (101 cls)
              </span>
            </div>
            <div className="app-panel p-4 sm:p-5 text-center">
              <span className="text-xs font-mono text-[var(--color-text-3)] block uppercase">Macro Recall</span>
              <span className="text-2xl sm:text-3xl font-mono font-semibold text-[var(--accent-emerald)] block mt-1">
                {macroRecall.toFixed(2)}%
              </span>
              <span className="text-xs font-mono text-[var(--color-text-3)] block mt-0.5">
                Mean TP/(TP+FN) (101 cls)
              </span>
            </div>
            <div className="app-panel p-4 sm:p-5 text-center">
              <span className="text-xs font-mono text-[var(--color-text-3)] block uppercase">Macro F1 Score</span>
              <span className="text-2xl sm:text-3xl font-mono font-semibold text-[var(--accent-purple)] block mt-1">
                {macroF1.toFixed(2)}%
              </span>
              <span className="text-xs font-mono text-[var(--color-text-3)] block mt-0.5">
                Harmonic mean ({perClass.length || 101} cls)
              </span>
            </div>
            <div className="app-panel p-4 sm:p-5 text-center">
              <span className="text-xs font-mono text-[var(--color-text-3)] block uppercase">OOD AUROC (Avg)</span>
              <span className="text-2xl sm:text-3xl font-mono font-semibold text-amber-500 dark:text-amber-400 block mt-1">
                0.9705
              </span>
              <span className="text-xs font-mono text-[var(--color-text-3)] block mt-0.5">
                Max Logit (Flowers + DTD)
              </span>
            </div>
          </div>

          <div className="app-panel p-5 sm:p-6 space-y-3.5 font-mono text-xs text-[var(--color-text-2)]">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h3 className="font-semibold text-sm text-[var(--color-text)]">
                Evaluation Methodology &amp; Hardware Setup
              </h3>
              <button
                type="button"
                onClick={() => setActiveTab('calculations')}
                className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--accent-cyan-dim)] text-[var(--color-text-accent)] border border-[var(--accent-cyan)]/40 font-mono text-xs font-medium hover:opacity-90 transition-opacity cursor-pointer"
              >
                <Calculator className="h-3.5 w-3.5" />
                <span>View All 13 Metric Calculations</span>
              </button>
            </div>
            <p className="leading-relaxed">
              Evaluated on the official test split of ETH Zürich Food-101 (250 images per category × 101 categories = 25,250 images).
              Inference executed on local CPU in single-batch mode using PyTorch fp32 (mean CPU latency: {metrics?.latency_cpu_ms ? `${metrics.latency_cpu_ms} ms` : '136.24 ms'}, n=20). Preprocessing pipeline applies EXIF orientation transpose,
              Resize(256), central crop to 224×224, and ImageNet standardization (mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]).
            </p>
          </div>

          {/* Core Metric Formulas Preview (Accuracy, Precision, Recall, F1, AUROC) */}
          <MetricCalculationsSection metrics={metrics} compact />
        </div>
      )}

      {/* SUBSECTION 1B: FULL METRIC FORMULAS & CALCULATIONS */}
      {activeTab === 'calculations' && (
        <MetricCalculationsSection metrics={metrics} />
      )}

      {/* SUBSECTION 2: TRAINING PROGRESSION */}
      {activeTab === 'training' && (
        <div className="app-panel p-5 sm:p-6 space-y-5">
          <div className="flex items-center justify-between border-b border-[var(--color-line)] pb-3.5">
            <div>
              <h3 className="text-sm font-semibold text-[var(--color-text)] font-mono">
                11-Epoch Fine-Tuning Progression
              </h3>
              <p className="text-xs text-[var(--color-text-3)] font-mono mt-0.5">
                Head warmup (epoch 1), backbone unfreezing (epoch 2), full fine-tuning with cosine learning rate schedule (epochs 3-11).
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[38rem] text-left text-xs font-mono tabular-nums [&_th]:pr-3 [&_td]:pr-3">
              <thead>
                <tr className="border-b border-[var(--color-line)] text-[var(--color-text-3)]">
                  <th className="pb-2.5">EPOCH</th>
                  <th className="pb-2.5">STAGE</th>
                  <th className="pb-2.5">TRAIN ACC</th>
                  <th className="pb-2.5">VAL TOP-1</th>
                  <th className="pb-2.5">VAL TOP-5</th>
                  <th className="pb-2.5">DURATION</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-line)] text-[var(--color-text-2)]">
                {trainingProg.map((e) => (
                  <tr key={e.epoch} className="hover:bg-[var(--color-surface-2)]">
                    <td className="py-2.5 font-semibold text-[var(--color-text-accent)]">{e.epoch}</td>
                    <td className="py-2.5">{e.stage}</td>
                    <td className="py-2.5">{(e.train_acc * 100).toFixed(1)}%</td>
                    <td className="py-2.5 font-semibold text-[var(--color-text)]">{(e.val_top1 * 100).toFixed(1)}%</td>
                    <td className="py-2.5 text-emerald-600 dark:text-emerald-400">{(e.val_top5 * 100).toFixed(1)}%</td>
                    <td className="py-2.5 text-[var(--color-text-3)]">{e.duration_s}s</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SUBSECTION 3: PER-CLASS DIAGNOSTIC EVALUATION */}
      {activeTab === 'classes' && (
        <div className="app-panel p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--color-line)] pb-3.5">
            <div>
              <h3 className="text-sm font-semibold text-[var(--color-text)] font-mono">
                Per-Class Diagnostics (101 Food-101 Dishes)
              </h3>
              <p className="text-xs text-[var(--color-text-3)] font-mono mt-0.5">
                Precision, recall, and F1 score per category on the 250-image test set per dish.
              </p>
            </div>
            <div className="relative sm:w-56 sm:shrink-0">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[var(--color-text-3)]" />
              <input
                type="text"
                placeholder="Filter by dish name..."
                value={classSearch}
                onChange={(e) => setClassSearch(e.target.value)}
                className="w-full min-h-[44px] pl-9 pr-3.5 py-2 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] text-xs text-[var(--color-text)] placeholder-[var(--color-text-3)] font-mono focus:outline-hidden focus:border-[var(--accent-cyan)]"
              />
            </div>
          </div>

          {/* Per-Class Formula Strip */}
          <div className="p-3.5 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-line)] text-xs font-mono text-[var(--color-text-2)] flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="font-semibold text-[var(--color-text)]">Formulas: </span>
              <span>Precision = TP / (TP + FP)</span>
              <span className="mx-2 text-[var(--color-text-3)]">·</span>
              <span>Recall = TP / (TP + FN)</span>
              <span className="mx-2 text-[var(--color-text-3)]">·</span>
              <span>F1 = 2 × (P × R) / (P + R)</span>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('calculations')}
              className="text-[var(--color-text-accent)] underline hover:no-underline cursor-pointer"
            >
              Interactive Calculator →
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 max-h-[500px] overflow-y-auto pr-1">
            {perClass.length > 0
              ? perClass
                  .filter((c) => c.class_name.toLowerCase().includes(classSearch.toLowerCase()))
                  .map((c) => (
                    <div
                      key={c.class_name}
                      className="p-3.5 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-1)] text-xs font-mono space-y-1.5"
                    >
                      <div className="flex justify-between items-center gap-2">
                        <span className="font-semibold text-[var(--color-text)]">
                          {c.class_name.replace(/_/g, ' ')}
                        </span>
                        <span className="shrink-0 text-[var(--color-text-accent)] font-semibold">
                          {(c.f1 > 1 ? c.f1 : c.f1 * 100).toFixed(1)}% F1
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1 justify-between text-xs text-[var(--color-text-3)]">
                        <span>Prec: {(c.precision > 1 ? c.precision : c.precision * 100).toFixed(1)}%</span>
                        <span>Rec: {(c.recall > 1 ? c.recall : c.recall * 100).toFixed(1)}%</span>
                        <span>n={c.support || 250}</span>
                      </div>
                    </div>
                  ))
              : (
                <div className="col-span-full p-8 text-center text-xs text-[var(--color-text-3)] font-mono">
                  Loading per-class metrics...
                </div>
              )}
          </div>
        </div>
      )}

      {/* SUBSECTION 4: CONFUSION MATRIX */}
      {activeTab === 'confusion' && (
        <div>
          <ConfusionMatrixSection />
        </div>
      )}

      {/* SUBSECTION 5: ARCHITECTURE SPECS */}
      {activeTab === 'architecture' && (
        <div className="app-panel p-5 sm:p-6 space-y-5 font-mono text-xs">
          <div className="border-b border-[var(--color-line)] pb-3.5">
            <h3 className="text-sm font-semibold text-[var(--color-text)]">
              ConvNeXt-Tiny Architectural Specifications
            </h3>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="p-4 sm:p-5 rounded-xl bg-[var(--color-surface-1)] border border-[var(--color-line)] space-y-2.5">
              <span className="font-semibold text-[var(--color-text-accent)] block">Model Dimensions & Parameter Count</span>
              <div className={`${styles.specs} space-y-1.5 text-[var(--color-text-2)]`}>
                <div className="flex justify-between">
                  <span>Total Parameters:</span>
                  <strong className="text-[var(--color-text)]">
                    {archSpecs?.total_parameters?.toLocaleString() ?? '27,897,797'}
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span>Checkpoint File:</span>
                  <span>{archSpecs?.checkpoint_file ?? 'foodvision_v2.pth'} ({archSpecs?.checkpoint_size_display ?? '—'})</span>
                </div>
                <div className="flex justify-between">
                  <span>Input Shape:</span>
                  <span>{archSpecs?.input_shape ?? '[1, 3, 224, 224]'}</span>
                </div>
                <div className="flex justify-between">
                  <span>Final Embedding Dim:</span>
                  <span>{archSpecs?.embedding_dim ?? '768'} (L2 normalized)</span>
                </div>
                <div className="flex justify-between">
                  <span>Linear Classifier:</span>
                  <span>{archSpecs?.classifier_layer ?? 'Linear(in_features=768, out_features=101)'}</span>
                </div>
              </div>
            </div>

            <div className="p-4 sm:p-5 rounded-xl bg-[var(--color-surface-1)] border border-[var(--color-line)] space-y-2.5">
              <span className="font-semibold text-[var(--accent-purple)] block">Stage Configuration</span>
              <div className={`${styles.specs} space-y-1.5 text-[var(--color-text-2)]`}>
                <div className="flex justify-between"><span>Stem:</span><span>Patchify 4×4 conv, stride 4, LayerNorm [96 channels]</span></div>
                <div className="flex justify-between"><span>Stage 1:</span><span>3 blocks [96 channels, 56×56]</span></div>
                <div className="flex justify-between"><span>Stage 2:</span><span>3 blocks [192 channels, 28×28]</span></div>
                <div className="flex justify-between"><span>Stage 3:</span><span>9 blocks [384 channels, 14×14]</span></div>
                <div className="flex justify-between"><span>Stage 4:</span><span>3 blocks [768 channels, 7×7]</span></div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SUBSECTION 6: RELIABILITY */}
      {activeTab === 'reliability' && (
        <div className="app-panel p-5 sm:p-6 space-y-6 font-mono text-xs">
          <div className="border-b border-[var(--color-line)] pb-3.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="badge-tag badge-cyan">EMPIRICAL ACCURACY</span>
              <span className="badge-tag badge-purple">
                {relSummary?.bins_count ?? 43} BINS
              </span>
            </div>
            <h3 className="text-base font-semibold text-[var(--color-text)] mt-1.5">
              Prediction Reliability & Confidence Mapping
            </h3>
            <p className="text-xs text-[var(--color-text-3)] mt-0.5">
              Historically measured correlation between model softmax probability and actual correctness on 25,250 test photos.
            </p>
          </div>

          <div className={`${styles.stats} grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 text-center`}>
            <div className="p-3.5 sm:p-4 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-line)]">
              <span className="text-xs text-[var(--color-text-3)] block uppercase">Raw ECE</span>
              <span className="text-2xl font-semibold text-[var(--accent-cyan)] block mt-1">
                {relSummary?.raw_ece_pct ?? '9.88%'}
              </span>
              <span className="text-xs text-[var(--color-text-3)] block mt-0.5">Expected error across 15 bins</span>
            </div>
            <div className="p-3.5 sm:p-4 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-line)]">
              <span className="text-xs text-[var(--color-text-3)] block uppercase">Raw Brier Score</span>
              <span className="text-2xl font-semibold text-[var(--accent-purple)] block mt-1">
                {relSummary?.raw_brier?.toFixed(4) ?? '0.1608'}
              </span>
              <span className="text-xs text-[var(--color-text-3)] block mt-0.5">Mean squared probability error</span>
            </div>
            <div className="p-3.5 sm:p-4 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-line)]">
              <span className="text-xs text-[var(--color-text-3)] block uppercase">Val Temp-Scaled ECE</span>
              <span className="text-2xl font-semibold text-[var(--accent-emerald)] block mt-1">
                {relSummary?.temperature_scaled_ece_pct ?? '0.99%'}
              </span>
              <span className="text-xs text-[var(--color-text-3)] block mt-0.5">Analysis only (T={relSummary?.temperature ?? '0.787'})</span>
            </div>
            <div className="p-3.5 sm:p-4 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-line)]">
              <span className="text-xs text-[var(--color-text-3)] block uppercase">Temp-Scaled Brier</span>
              <span className="text-2xl font-semibold text-amber-500 dark:text-amber-400 block mt-1">
                {relSummary?.temperature_scaled_brier?.toFixed(4) ?? '0.1469'}
              </span>
              <span className="text-xs text-[var(--color-text-3)] block mt-0.5">Post-hoc scaling reference</span>
            </div>
          </div>

          <div className="p-4 sm:p-5 rounded-xl bg-[var(--color-surface-1)] border border-[var(--color-line)] space-y-2.5 text-[var(--color-text-2)] leading-relaxed">
            <span className="font-semibold text-[var(--color-text)] block">
              How Reliability Strings are Generated in the App
            </span>
            <p>
              When a user analyzes a food photo, FoodVision maps the model&apos;s predicted confidence to the corresponding historical bin from `reliability_v2.json`.
              Instead of claiming uncalibrated certainty, the UI renders the exact empirical statement generated by the API:
            </p>
            <div className="p-3.5 rounded-lg bg-[var(--color-surface-2)] border border-[var(--color-line)] text-[var(--color-text)] font-semibold my-2">
              {relSummary?.sample_display_string ?? 'Loading empirical confidence statement...'}
            </div>
            <p className="text-xs text-[var(--color-text-3)]">
              Every estimate is strictly derived from recorded test evaluations, preserving epistemic modesty.
            </p>
            <div className="pt-2 border-t border-[var(--color-line)] text-xs space-y-1">
              <span className="font-semibold text-[var(--color-text)] block">Calibration &amp; Reliability Metric Equations:</span>
              <p><strong>ECE (15 Bins):</strong> <code>Σ_m (|B_m| / N) × |acc(B_m) − conf(B_m)|</code> → 9.88% raw, 0.99% at T=0.787</p>
              <p><strong>Brier Score:</strong> <code>(1/N) Σᵢ Σ_c (p̂_&#123;i,c&#125; − y_&#123;i,c&#125;)²</code> → 0.1608 raw, 0.1469 temp-scaled</p>
              <p><strong>Negative Log-Likelihood (NLL):</strong> <code>−(1/N) Σᵢ log(p̂_&#123;i, yᵢ&#125;)</code> → 0.4558 raw, 0.3765 temp-scaled</p>
            </div>
          </div>
        </div>
      )}

      {/* SUBSECTION 7: EXPLANATION CHECKS (GRAD-CAM VALIDATION) */}
      {activeTab === 'explanation-checks' && (
        <div className="app-panel p-5 sm:p-6 space-y-6 font-mono text-xs">
          <div className="border-b border-[var(--color-line)] pb-3.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="badge-tag badge-cyan">GRAD-CAM VALIDATION</span>
              <span className="badge-tag badge-purple">DELETION TESTS</span>
            </div>
            <h3 className="text-base font-semibold text-[var(--color-text)] mt-1.5">
              Grad-CAM Explanation Faithfulness Checks
            </h3>
            <p className="text-xs text-[var(--color-text-3)] mt-0.5">
              Rigorous deletion tests on 500 stratified Food-101 test images (seed=42). <strong>Sign convention:</strong> change in probability of the predicted dish, in percentage points: masked minus clean (negative = confidence dropped; positive = score rose).
            </p>
          </div>

          {/* Key Metric Tiles */}
          <div className={`${styles.stats} grid grid-cols-1 md:grid-cols-3 gap-4 text-center`}>
            <div className="p-4 sm:p-5 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-line)]">
              <span className="text-xs text-[var(--color-text-3)] block uppercase">
                {expSummary?.chosen_layer ?? 'features[7]'} Deletion Change
              </span>
              <span className="text-2xl font-semibold text-rose-500 dark:text-rose-400 block mt-1">
                -19.7 pp
              </span>
              <span className="text-xs text-[var(--color-text-3)] block mt-0.5">
                95% CI: [-21.6 pp, -17.9 pp]
              </span>
            </div>
            <div className="p-4 sm:p-5 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-line)]">
              <span className="text-xs text-[var(--color-text-3)] block uppercase">Top-1 Prediction Flips</span>
              <span className="text-2xl font-semibold text-amber-500 dark:text-amber-400 block mt-1">
                {expSummary?.features7_flips_pct ?? '27.0%'}
              </span>
              <span className="text-xs text-[var(--color-text-3)] block mt-0.5">
                135 / 500 images flipped
              </span>
            </div>
            <div className="p-4 sm:p-5 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-line)]">
              <span className="text-xs text-[var(--color-text-3)] block uppercase">Random 20% Baseline</span>
              <span className="text-2xl font-semibold text-[var(--color-text-3)] block mt-1">
                -2.3 pp
              </span>
              <span className="text-xs text-[var(--color-text-3)] block mt-0.5">
                95% CI: [-2.9 pp, -1.7 pp]
              </span>
            </div>
          </div>

          {/* Least-Influential Control & Zero-Cell Analysis */}
          <div className="p-4 sm:p-5 rounded-xl bg-[var(--color-surface-1)] border border-[var(--color-line)] space-y-3">
            <span className="font-semibold text-[var(--color-text-accent)] block">
              Least-Influential Control with Deterministic Tie-Breaking
            </span>
            <p className="text-[var(--color-text-2)] leading-relaxed">
              Masking the least influential 20% of cells resulted in a change of <strong>+2.6 pp</strong> (probability rose from clean, 95% CI [+1.8 pp, +3.4 pp]) and only <strong>2.8%</strong> flips (14/500), confirming that Grad-CAM selectively isolates genuinely discriminative regions while masking background/unimportant cells allows the model score to slightly concentrate.
            </p>
          </div>

          {/* Layer Comparison Verdict */}
          <div className="p-4 sm:p-5 rounded-xl bg-[var(--color-surface-1)] border border-[var(--color-line)] space-y-2.5">
            <span className="font-semibold text-[var(--accent-purple)] block">
              Authoritative UI Caption
            </span>
            <div className="p-3.5 rounded-lg bg-[var(--color-surface-2)] border border-[var(--color-line)] text-[var(--color-text)]">
              &quot;{expSummary?.caption ?? "Shows the regions that most raised this dish's score. Coarse and not proof of how the model reasons."}&quot;
            </div>
            <div className="pt-2 border-t border-[var(--color-line)] text-xs text-[var(--color-text-2)] space-y-1">
              <span className="font-semibold text-[var(--color-text)] block">Faithfulness Metric Calculations (n=500):</span>
              <p><strong>Probability Change (ΔP):</strong> <code>mean(P_masked(ŷ) − P_clean(ŷ)) × 100 pp</code> = <strong>-19.72 pp</strong> (top 20% masked)</p>
              <p><strong>Top-1 Flip Rate:</strong> <code>Flipped Images / Total Images = 135 / 500</code> = <strong>27.0%</strong> (vs <code>14 / 500 = 2.8%</code> least-influential)</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
