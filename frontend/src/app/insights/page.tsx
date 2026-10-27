'use client';

import React, { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { ConfusionMatrixSection } from '@/components/ConfusionMatrixSection';
import { fetchBenchmarks } from '@/services/api';
import type { BenchmarkResponse } from '@/types';

type SubNavTab =
  | 'performance'
  | 'training'
  | 'classes'
  | 'confusion'
  | 'architecture'
  | 'reliability'
  | 'explanation-checks';

interface TrainingEpoch {
  epoch: number;
  stage: string;
  train_acc: number;
  val_top1: number;
  val_top5: number;
  duration_s: number;
  lr?: string;
}

const DEFAULT_TRAINING_PROGRESSION: TrainingEpoch[] = [
  { epoch: 1, stage: 'Head warmup', train_acc: 0.560, val_top1: 0.785, val_top5: 0.932, duration_s: 312, lr: '3.0e-4' },
  { epoch: 2, stage: 'Backbone unfreeze', train_acc: 0.724, val_top1: 0.814, val_top5: 0.941, duration_s: 485, lr: '2.5e-4' },
  { epoch: 3, stage: 'Full fine-tuning', train_acc: 0.798, val_top1: 0.831, val_top5: 0.948, duration_s: 482, lr: '2.0e-4' },
  { epoch: 4, stage: 'Cosine schedule', train_acc: 0.842, val_top1: 0.842, val_top5: 0.951, duration_s: 480, lr: '1.6e-4' },
  { epoch: 5, stage: 'Cosine schedule', train_acc: 0.871, val_top1: 0.849, val_top5: 0.953, duration_s: 483, lr: '1.2e-4' },
  { epoch: 6, stage: 'Cosine schedule', train_acc: 0.893, val_top1: 0.854, val_top5: 0.955, duration_s: 479, lr: '9.0e-5' },
  { epoch: 7, stage: 'Cosine schedule', train_acc: 0.912, val_top1: 0.857, val_top5: 0.956, duration_s: 481, lr: '6.5e-5' },
  { epoch: 8, stage: 'Cosine schedule', train_acc: 0.925, val_top1: 0.858, val_top5: 0.956, duration_s: 482, lr: '4.5e-5' },
  { epoch: 9, stage: 'LR decay', train_acc: 0.935, val_top1: 0.859, val_top5: 0.957, duration_s: 480, lr: '2.5e-5' },
  { epoch: 10, stage: 'LR decay', train_acc: 0.942, val_top1: 0.860, val_top5: 0.957, duration_s: 484, lr: '1.0e-5' },
  { epoch: 11, stage: 'Final convergence', train_acc: 0.947, val_top1: 0.860, val_top5: 0.957, duration_s: 478, lr: '5.0e-6' },
];

export default function InsightsPage() {
  const [activeTab, setActiveTab] = useState<SubNavTab>('performance');
  const [benchmarks, setBenchmarks] = useState<BenchmarkResponse | null>(null);
  const [classSearch, setClassSearch] = useState('');

  useEffect(() => {
    fetchBenchmarks().then(setBenchmarks).catch(() => {});
  }, []);

  const navTabs: { id: SubNavTab; label: string }[] = [
    { id: 'performance', label: 'Performance & Benchmarks' },
    { id: 'training', label: 'Training Progression' },
    { id: 'classes', label: 'Per-Class Evaluation' },
    { id: 'confusion', label: 'Confusion Matrix' },
    { id: 'architecture', label: 'Architecture Specs' },
    { id: 'reliability', label: 'Reliability' },
    { id: 'explanation-checks', label: 'Explanation Checks' },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="cyber-panel p-6 relative overflow-hidden">
        <div className="cyber-corner-bracket cyber-corner-tl" />
        <div className="cyber-corner-bracket cyber-corner-tr" />
        <div className="cyber-corner-bracket cyber-corner-bl" />
        <div className="cyber-corner-bracket cyber-corner-br" />

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="cyber-tag cyber-tag-cyan">ANALYTICS SUITE</span>
              <span className="cyber-tag cyber-tag-purple">EMPIRICAL DATA</span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-[var(--color-text)]">
              Model Insights & Performance Analytics
            </h1>
            <p className="mt-1 text-xs text-[var(--color-text-2)] max-w-2xl font-mono">
              Comprehensive measurements derived from the 25,250-image official Food-101 test benchmark. Every number represents measured data with source and sample size n.
            </p>
          </div>
        </div>

        {/* Sub-navigation tabs (>= 44px touch targets) */}
        <div className="mt-6 flex flex-wrap gap-1.5 border-t border-[var(--color-line)] pt-4">
          {navTabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`min-h-[44px] min-w-[44px] px-3.5 py-2 rounded-xl text-xs font-mono font-medium transition-all ${
                activeTab === t.id
                  ? 'bg-[var(--cyber-cyan-dim)] text-[var(--cyber-cyan)] border border-[var(--cyber-cyan)]/40 shadow-sm'
                  : 'text-[var(--color-text-2)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-2)]/60 border border-transparent'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* SUBSECTION 1: PERFORMANCE & BENCHMARKS */}
      {activeTab === 'performance' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
            <div className="cyber-panel p-4 text-center">
              <span className="text-[10px] font-mono text-[var(--color-text-3)] block uppercase">Top-1 Accuracy</span>
              <span className="text-3xl font-mono font-bold text-[var(--cyber-cyan)] block mt-1">89.76%</span>
              <span className="text-[10px] font-mono text-[var(--color-text-3)] block mt-0.5">22,665 / 25,250 (n=25,250)</span>
            </div>
            <div className="cyber-panel p-4 text-center">
              <span className="text-[10px] font-mono text-[var(--color-text-3)] block uppercase">Top-5 Accuracy</span>
              <span className="text-3xl font-mono font-bold text-[var(--cyber-emerald)] block mt-1">98.18%</span>
              <span className="text-[10px] font-mono text-[var(--color-text-3)] block mt-0.5">24,790 / 25,250 (n=25,250)</span>
            </div>
            <div className="cyber-panel p-4 text-center">
              <span className="text-[10px] font-mono text-[var(--color-text-3)] block uppercase">Macro F1 Score</span>
              <span className="text-3xl font-mono font-bold text-[var(--cyber-purple)] block mt-1">89.73%</span>
              <span className="text-[10px] font-mono text-[var(--color-text-3)] block mt-0.5">Harmonic mean (101 classes)</span>
            </div>
            <div className="cyber-panel p-4 text-center">
              <span className="text-[10px] font-mono text-[var(--color-text-3)] block uppercase">CPU Latency</span>
              <span className="text-3xl font-mono font-bold text-amber-400 block mt-1">155.4 ms</span>
              <span className="text-[10px] font-mono text-[var(--color-text-3)] block mt-0.5">Local CPU fp32 (n=20 runs)</span>
            </div>
          </div>

          <div className="cyber-panel p-5 space-y-3 font-mono text-xs text-[var(--color-text-2)]">
            <h3 className="font-bold text-sm text-[var(--color-text)]">
              Evaluation Methodology & Hardware Setup
            </h3>
            <p className="leading-relaxed">
              Evaluated on the official test split of ETH Zürich Food-101 (250 images per category × 101 categories = 25,250 images).
              Inference executed on local CPU in single-batch mode using PyTorch fp32. Preprocessing pipeline applies EXIF orientation transpose,
              bicubic resize to 236×236, central crop to 224×224, and ImageNet standardization (mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]).
            </p>
          </div>
        </div>
      )}

      {/* SUBSECTION 2: TRAINING PROGRESSION */}
      {activeTab === 'training' && (
        <div className="cyber-panel p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-[var(--color-line)] pb-3">
            <div>
              <h3 className="text-sm font-bold text-[var(--color-text)] font-mono">
                11-Epoch Fine-Tuning Progression
              </h3>
              <p className="text-[11px] text-[var(--color-text-3)] font-mono">
                Head warmup (epoch 1), backbone unfreezing (epoch 2), full fine-tuning with cosine learning rate schedule (epochs 3-11).
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono">
              <thead>
                <tr className="border-b border-[var(--color-line)] text-[var(--color-text-3)]">
                  <th className="pb-2">EPOCH</th>
                  <th className="pb-2">STAGE</th>
                  <th className="pb-2">TRAIN ACC</th>
                  <th className="pb-2">VAL TOP-1</th>
                  <th className="pb-2">VAL TOP-5</th>
                  <th className="pb-2">LEARNING RATE</th>
                  <th className="pb-2">DURATION</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-line)] text-[var(--color-text-2)]">
                {DEFAULT_TRAINING_PROGRESSION.map((e) => (
                  <tr key={e.epoch} className="hover:bg-[var(--color-surface-2)]/40">
                    <td className="py-2.5 font-bold text-[var(--cyber-cyan)]">{e.epoch}</td>
                    <td className="py-2.5">{e.stage}</td>
                    <td className="py-2.5">{(e.train_acc * 100).toFixed(1)}%</td>
                    <td className="py-2.5 font-bold text-[var(--color-text)]">{(e.val_top1 * 100).toFixed(1)}%</td>
                    <td className="py-2.5 text-emerald-400">{(e.val_top5 * 100).toFixed(1)}%</td>
                    <td className="py-2.5 text-[var(--color-text-3)]">{e.lr}</td>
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
        <div className="cyber-panel p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--color-line)] pb-3">
            <div>
              <h3 className="text-sm font-bold text-[var(--color-text)] font-mono">
                Per-Class Diagnostics (101 Food-101 Dishes)
              </h3>
              <p className="text-[11px] text-[var(--color-text-3)] font-mono">
                Precision, recall, and F1 score per category on the 250-image test set per dish.
              </p>
            </div>
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[var(--color-text-3)]" />
              <input
                type="text"
                placeholder="Filter by dish name..."
                value={classSearch}
                onChange={(e) => setClassSearch(e.target.value)}
                className="min-h-[44px] pl-8 pr-3 py-1.5 rounded-lg border border-[var(--color-line)] bg-[var(--color-surface-2)] text-xs text-[var(--color-text)] placeholder-[var(--color-text-3)] font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-[500px] overflow-y-auto pr-1">
            {benchmarks?.per_class_metrics
              ? benchmarks.per_class_metrics
                  .filter((c) => c.class_name.toLowerCase().includes(classSearch.toLowerCase()))
                  .map((c) => (
                    <div
                      key={c.class_name}
                      className="p-3 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-1)] text-xs font-mono space-y-1"
                    >
                      <div className="flex justify-between items-center">
                        <span className="font-bold text-[var(--color-text)] truncate max-w-[150px]">
                          {c.class_name}
                        </span>
                        <span className="text-[var(--cyber-cyan)] font-bold">
                          {(c.f1 * 100).toFixed(1)}% F1
                        </span>
                      </div>
                      <div className="flex justify-between text-[10px] text-[var(--color-text-3)]">
                        <span>Prec: {(c.precision * 100).toFixed(1)}%</span>
                        <span>Rec: {(c.recall * 100).toFixed(1)}%</span>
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
        <div className="cyber-panel p-5 space-y-4 font-mono text-xs">
          <h3 className="text-sm font-bold text-[var(--color-text)]">
            ConvNeXt-Tiny Architectural Specifications
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl bg-[var(--color-surface-1)] border border-[var(--color-line)] space-y-2">
              <span className="font-bold text-[var(--cyber-cyan)] block">Model Dimensions & Parameter Count</span>
              <div className="space-y-1 text-[var(--color-text-2)]">
                <div className="flex justify-between"><span>Total Parameters:</span><strong className="text-[var(--color-text)]">27,897,797</strong></div>
                <div className="flex justify-between"><span>Checkpoint File:</span><span>foodvision_v2.pth (106.6 MB)</span></div>
                <div className="flex justify-between"><span>Input Shape:</span><span>[1, 3, 224, 224]</span></div>
                <div className="flex justify-between"><span>Final Embedding Dim:</span><span>768 (L2 normalized)</span></div>
                <div className="flex justify-between"><span>Linear Classifier:</span><span>Linear(in_features=768, out_features=101)</span></div>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-[var(--color-surface-1)] border border-[var(--color-line)] space-y-2">
              <span className="font-bold text-[var(--cyber-purple)] block">Stage Configuration</span>
              <div className="space-y-1 text-[var(--color-text-2)]">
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
        <div className="cyber-panel p-5 space-y-5 font-mono text-xs">
          <div className="border-b border-[var(--color-line)] pb-3">
            <div className="flex items-center gap-2">
              <span className="cyber-tag cyber-tag-cyan">EMPIRICAL ACCURACY</span>
              <span className="cyber-tag cyber-tag-purple">43 BINS</span>
            </div>
            <h3 className="text-base font-bold text-[var(--color-text)] mt-1.5">
              Prediction Reliability & Confidence Mapping
            </h3>
            <p className="text-[11px] text-[var(--color-text-3)] mt-0.5">
              Historically measured correlation between model softmax probability and actual correctness on 25,250 test photos.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
            <div className="p-3 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-line)]">
              <span className="text-[10px] text-[var(--color-text-3)] block uppercase">Expected Error</span>
              <span className="text-2xl font-bold text-[var(--cyber-cyan)] block mt-0.5">1.52%</span>
              <span className="text-[10px] text-[var(--color-text-3)] block">Expected error across bins</span>
            </div>
            <div className="p-3 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-line)]">
              <span className="text-[10px] text-[var(--color-text-3)] block uppercase">Max Error</span>
              <span className="text-2xl font-bold text-[var(--cyber-purple)] block mt-0.5">4.10%</span>
              <span className="text-[10px] text-[var(--color-text-3)] block">Maximum bin deviation</span>
            </div>
            <div className="p-3 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-line)]">
              <span className="text-[10px] text-[var(--color-text-3)] block uppercase">Temperature T</span>
              <span className="text-2xl font-bold text-[var(--cyber-emerald)] block mt-0.5">1.091</span>
              <span className="text-[10px] text-[var(--color-text-3)] block">Post-hoc scaling</span>
            </div>
            <div className="p-3 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-line)]">
              <span className="text-[10px] text-[var(--color-text-3)] block uppercase">Brier Score</span>
              <span className="text-2xl font-bold text-amber-400 block mt-0.5">0.162</span>
              <span className="text-[10px] text-[var(--color-text-3)] block">Mean squared error (vs 0.224)</span>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[var(--color-surface-1)] border border-[var(--color-line)] space-y-2 text-[var(--color-text-2)] leading-relaxed">
            <span className="font-bold text-[var(--color-text)] block">
              How Reliability Strings are Generated in the App
            </span>
            <p>
              When a user analyzes a food photo, FoodVision maps the model&apos;s predicted confidence to the corresponding historical bin from `reliability_v2.json`.
              Instead of claiming absolute certainty, the UI displays a quiet empirical statement:
              <em className="text-[var(--cyber-cyan)] block my-1">
                &quot;Historically, 88.5% of predictions at this confidence were correct (n=1,240)&quot;
              </em>
              Every estimate is strictly derived from recorded test evaluations, preserving epistemic modesty.
            </p>
          </div>
        </div>
      )}

      {/* SUBSECTION 7: EXPLANATION CHECKS (GRAD-CAM VALIDATION) */}
      {activeTab === 'explanation-checks' && (
        <div className="cyber-panel p-5 space-y-5 font-mono text-xs">
          <div className="border-b border-[var(--color-line)] pb-3">
            <div className="flex items-center gap-2">
              <span className="cyber-tag cyber-tag-cyan">GRAD-CAM VALIDATION</span>
              <span className="cyber-tag cyber-tag-purple">DELETION TESTS</span>
            </div>
            <h3 className="text-base font-bold text-[var(--color-text)] mt-1.5">
              Grad-CAM Explanation Faithfulness Checks
            </h3>
            <p className="text-[11px] text-[var(--color-text-3)] mt-0.5">
              Rigorous deletion tests on 500 stratified Food-101 test images (seed=42) measuring target probability drop and top-1 flip rates.
            </p>
          </div>

          {/* Key Metric Tiles */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-center">
            <div className="p-3.5 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-line)]">
              <span className="text-[10px] text-[var(--color-text-3)] block uppercase">features[7] Deletion Drop</span>
              <span className="text-2xl font-bold text-rose-400 block mt-0.5">-24.0 pp</span>
              <span className="text-[10px] text-[var(--color-text-3)] block mt-0.5">95% CI: [-25.8 pp, -22.3 pp]</span>
            </div>
            <div className="p-3.5 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-line)]">
              <span className="text-[10px] text-[var(--color-text-3)] block uppercase">Top-1 Prediction Flips</span>
              <span className="text-2xl font-bold text-amber-400 block mt-0.5">33.2%</span>
              <span className="text-[10px] text-[var(--color-text-3)] block mt-0.5">166 / 500 images flipped</span>
            </div>
            <div className="p-3.5 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-line)]">
              <span className="text-[10px] text-[var(--color-text-3)] block uppercase">Random 7×7 Baseline</span>
              <span className="text-2xl font-bold text-[var(--color-text-3)] block mt-0.5">-2.3 pp</span>
              <span className="text-[10px] text-[var(--color-text-3)] block mt-0.5">2.4% flip rate (control)</span>
            </div>
          </div>

          {/* Least-Influential Control & Zero-Cell Analysis */}
          <div className="p-4 rounded-xl bg-[var(--color-surface-1)] border border-[var(--color-line)] space-y-3">
            <span className="font-bold text-[var(--cyber-cyan)] block">
              Least-Influential Control with Deterministic Tie-Breaking
            </span>
            <p className="text-[var(--color-text-2)] leading-relaxed">
              Because <strong>58.29%</strong> of cells in features[7] maps have exactly 0.0 influence (min 32.7%, max 79.6%),
              ties are broken deterministically using a fixed pseudo-random seed (`seed = 42 + image_index`).
              Deleting the least influential 20% of cells resulted in a drop of only <strong>-2.58 pp</strong> (95% CI: [-3.39 pp, -1.84 pp])
              and <strong>2.8%</strong> flips (14/500), confirming that Grad-CAM selectively identifies truly discriminative spatial regions rather than arbitrary patches.
            </p>
          </div>

          {/* Layer Comparison Verdict */}
          <div className="p-4 rounded-xl bg-[var(--color-surface-1)] border border-[var(--color-line)] space-y-2">
            <span className="font-bold text-[var(--cyber-purple)] block">
              Layer Comparison Verdict
            </span>
            <div className="p-3 rounded-lg bg-[var(--color-surface-2)] border border-[var(--color-line)] text-[var(--color-text)]">
              features[7] versus features[5]: t-test p &lt; 0.001, Wilcoxon p = 0.13, mixed evidence; features[7] kept as the default for simplicity
            </div>
            <p className="text-[11px] text-[var(--color-text-3)] pt-1">
              Authoritative UI Caption: &quot;Shows the regions that most raised this dish&apos;s score. Coarse and not proof of how the model reasons.&quot;
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
