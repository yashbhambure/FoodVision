'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowRight,
  BarChart2,
  CheckCircle,
  ChevronRight,
  Cpu,
  Layers,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Utensils,
} from 'lucide-react';
import { HeroGrid } from '@/components/grid/GridVisual';
import { fetchModelInfo, fetchMetrics, fetchRandomTestSample, type RandomTestSample } from '@/services/api';
import type { ModelInfoResponse, MetricsResponse } from '@/types';

export default function OverviewPage() {
  const [_modelInfo, setModelInfo] = useState<ModelInfoResponse | null>(null);
  const [_metrics, setMetrics] = useState<MetricsResponse | null>(null);
  const [randomSample, setRandomSample] = useState<RandomTestSample | null>(null);
  const [isRandomLoading, setIsRandomLoading] = useState(false);

  const drawRandomPhoto = () => {
    setIsRandomLoading(true);
    fetchRandomTestSample()
      .then(setRandomSample)
      .catch(() => {})
      .finally(() => setIsRandomLoading(false));
  };

  useEffect(() => {
    fetchModelInfo(4000).then(setModelInfo).catch(() => {});
    fetchMetrics(4000).then(setMetrics).catch(() => {});
    drawRandomPhoto();
  }, []);

  const handleShuffleRandom = () => {
    drawRandomPhoto();
  };

  const top1Acc = '89.76%';
  const top5Acc = '98.18%';
  const macroF1 = '89.73%';
  const threshold = '40%';
  const paramCount = '27.9M (27,897,797)';
  const ckptSize = '106.5 MiB (111.7 MB)';
  const device = 'Local CPU (PyTorch fp32)';

  return (
    <div className="space-y-6">
      {/* ===================================================================
          TOP ROW: 8 COLS (HERO OVERVIEW) + 4 COLS (SYSTEM & MODEL STATUS)
          =================================================================== */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-stretch">
        {/* Left: 8 Columns Hero Overview Card */}
        <div className="lg:col-span-8 app-panel relative overflow-hidden p-5 sm:p-6 flex flex-col justify-between min-h-[340px]">
          <HeroGrid />

          <div className="relative z-10 flex flex-col justify-between h-full gap-5">
            <div>
              <div className="inline-flex items-center gap-2 text-xs font-mono font-semibold tracking-wider uppercase text-[var(--color-text-accent)] mb-3">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Computer Vision · Food-101 Benchmark</span>
              </div>

              <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[var(--color-text)] mb-3 leading-tight">
                Visual Food Recognition & Nutrition
              </h1>

              <p className="text-xs sm:text-sm text-[var(--color-text-2)] font-mono max-w-2xl leading-relaxed mb-4">
                Analyze a food photo with a deep learning vision model trained on the Food-101 benchmark.
                Explore dish predictions, confidence scores, and approximate calories per typical serving.
              </p>

              <div className="inline-flex items-center gap-2 font-mono px-3.5 py-1.5 rounded-lg bg-[var(--accent-cyan-dim)] border border-[var(--accent-cyan)]/30 text-[var(--color-text-accent)] text-xs mb-2">
                <Cpu className="w-3.5 h-3.5" />
                <span>ConvNeXt-Tiny · 101 Dish Categories · 27.9M Params</span>
              </div>
            </div>

            {/* Bottom Actions & Guardrail (All Targets >= 44px) */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[var(--color-line)] mt-auto">
              <div className="flex flex-wrap items-center gap-3">
                <Link
                  href="/analyzer"
                  className="min-h-[44px] min-w-[44px] px-4 py-2.5 rounded-xl bg-gradient-to-r from-[var(--accent-cyan)] to-[var(--accent-purple)] text-black text-xs font-mono font-semibold hover:opacity-95 transition-all flex items-center gap-2 shadow-sm"
                >
                  <Utensils className="w-4 h-4" />
                  <span>Analyze Food Photo</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>

                <Link
                  href="/insights"
                  className="min-h-[44px] min-w-[44px] px-4 py-2.5 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] text-xs font-mono font-semibold text-[var(--color-text)] hover:border-[var(--accent-cyan)] transition-all flex items-center gap-2"
                >
                  <BarChart2 className="w-4 h-4 text-[var(--color-text-accent)]" />
                  <span>Explore Model Insights</span>
                </Link>
              </div>

              <div className="flex items-center gap-2 text-xs font-mono text-[var(--color-text-3)]">
                <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
                <span>Calorie estimates withheld when confidence &lt; {threshold}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Right: 4 Columns System & Model Status Card */}
        <div className="lg:col-span-4 app-panel p-5 sm:p-6 flex flex-col justify-between min-h-[340px]">
          <div>
            <div className="flex items-center justify-between pb-3.5 mb-3 border-b border-[var(--color-line)]">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#34D399]" />
                <span className="text-sm font-semibold text-[var(--color-text)]">
                  System Status
                </span>
              </div>
              <span className="text-xs font-mono text-[var(--color-text-accent)]">
                foodvision_v2.pth
              </span>
            </div>

            <div className="divide-y divide-[var(--color-line)] text-xs font-mono">
              <div className="flex items-center justify-between py-2">
                <span className="text-[var(--color-text-3)]">Architecture</span>
                <span className="font-semibold text-[var(--color-text)]">ConvNeXt-Tiny</span>
              </div>
              <div className="flex items-center justify-between py-2">
                <span className="text-[var(--color-text-3)]">Checkpoint Size</span>
                <span className="text-[var(--color-text)]">{ckptSize} (PyTorch)</span>
              </div>
              <div className="flex items-center justify-between py-2">
                <span className="text-[var(--color-text-3)]">Parameter Count</span>
                <span className="text-[var(--color-text)]">{paramCount}</span>
              </div>
              <div className="flex items-center justify-between py-2">
                <span className="text-[var(--color-text-3)]">Precision Target</span>
                <span className="text-[var(--color-text-accent)]">{device}</span>
              </div>
              <div className="flex items-center justify-between py-2">
                <span className="text-[var(--color-text-3)]">Input Dimensions</span>
                <span className="text-[var(--color-text)]">224 × 224 RGB</span>
              </div>
              <div className="flex items-center justify-between py-2">
                <span className="text-[var(--color-text-3)]">Target Classes</span>
                <span className="text-[var(--accent-purple)] font-semibold">101 Dishes</span>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between pt-3.5 mt-3 border-t border-[var(--color-line)] text-xs font-mono">
            <div className="flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
              <span className="text-[var(--color-text-2)]">Confidence Guardrail</span>
            </div>
            <span className="px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 font-semibold">
              40% Threshold
            </span>
          </div>
        </div>
      </div>

      {/* ===================================================================
          BOTTOM ROW: 4 COLS (BENCHMARKS) + 4 COLS (PIPELINE) + 4 COLS (RANDOM TEST PHOTO)
          =================================================================== */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-5 lg:gap-6 items-stretch">
        {/* Col 1: Verified Benchmarks Snapshot */}
        <div className="lg:col-span-4 app-panel p-5 sm:p-6 flex flex-col justify-between min-h-[280px]">
          <div>
            <div className="flex items-center justify-between pb-3.5 mb-4 border-b border-[var(--color-line)]">
              <div className="flex items-center gap-2">
                <BarChart2 className="w-4 h-4 text-[var(--color-text-accent)]" />
                <span className="text-sm font-semibold text-[var(--color-text)]">
                  Verified Benchmarks
                </span>
              </div>
              <span className="text-xs font-mono text-[var(--color-text-3)]">
                n=25,250 test
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 py-1 text-center">
              <div className="p-3.5 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-line)]">
                <span className="text-xs font-mono text-[var(--color-text-3)] block uppercase">
                  Top-1 Accuracy
                </span>
                <span className="text-2xl font-mono font-semibold text-[var(--accent-cyan)] block mt-0.5">
                  {top1Acc}
                </span>
                <span className="text-xs font-mono text-[var(--color-text-3)] block mt-0.5">
                  22,664 / 25,250
                </span>
              </div>

              <div className="p-3.5 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-line)]">
                <span className="text-xs font-mono text-[var(--color-text-3)] block uppercase">
                  Top-5 Accuracy
                </span>
                <span className="text-2xl font-mono font-semibold text-[var(--accent-emerald)] block mt-0.5">
                  {top5Acc}
                </span>
                <span className="text-xs font-mono text-[var(--color-text-3)] block mt-0.5">
                  24,790 / 25,250
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between pt-3.5 mt-auto border-t border-[var(--color-line)] text-xs font-mono text-[var(--color-text-3)]">
            <span>Macro F1: <strong className="text-[var(--color-text)]">{macroF1}</strong></span>
            <Link href="/insights" className="text-[var(--color-text-accent)] hover:underline flex items-center gap-1 min-h-[44px]">
              <span>Full Analytics</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {/* Col 2: 5-Stage Pipeline Mini-Map */}
        <div className="lg:col-span-4 app-panel p-5 sm:p-6 flex flex-col justify-between min-h-[280px]">
          <div>
            <div className="flex items-center justify-between pb-3.5 mb-4 border-b border-[var(--color-line)]">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-[var(--accent-purple)]" />
                <span className="text-sm font-semibold text-[var(--color-text)]">
                  Inference Pipeline
                </span>
              </div>
              <span className="text-xs font-mono text-[var(--color-text-3)]">
                5 Stages
              </span>
            </div>

            <div className="space-y-2 font-mono text-xs">
              <div className="p-2.5 rounded-lg bg-[var(--color-surface-2)] border border-[var(--color-line)] flex items-center justify-between">
                <span className="text-[var(--color-text-accent)] font-semibold">1. Preprocess</span>
                <span className="text-[var(--color-text-3)]">224×224 Normalization</span>
              </div>
              <div className="p-2.5 rounded-lg bg-[var(--color-surface-2)] border border-[var(--color-line)] flex items-center justify-between">
                <span className="text-[var(--color-text-accent)] font-semibold">2. Feature Stages</span>
                <span className="text-[var(--color-text-3)]">ConvNeXt Stem → [3, 3, 9, 3]</span>
              </div>
              <div className="p-2.5 rounded-lg bg-[var(--color-surface-2)] border border-[var(--color-line)] flex items-center justify-between">
                <span className="text-[var(--accent-purple)] font-semibold">3. Logits</span>
                <span className="text-[var(--color-text-3)]">Linear(768, 101)</span>
              </div>
              <div className="p-2.5 rounded-lg bg-[var(--color-surface-2)] border border-[var(--color-line)] flex items-center justify-between">
                <span className="text-[var(--accent-emerald)] font-semibold">4. Reliability</span>
                <span className="text-[var(--color-text-3)]">43-Bin Empirical Lookup</span>
              </div>
              <div className="p-2.5 rounded-lg bg-[var(--color-surface-2)] border border-[var(--color-line)] flex items-center justify-between">
                <span className="text-amber-500 font-semibold">5. Guardrail</span>
                <span className="text-[var(--color-text-3)]">Calorie Gate &lt; 40%</span>
              </div>
            </div>
          </div>

          <div className="pt-3.5 mt-auto border-t border-[var(--color-line)] text-right">
            <Link href="/analyzer" className="text-xs font-mono text-[var(--color-text-accent)] hover:underline min-h-[44px] inline-flex items-center gap-1">
              <span>Test Pipeline</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {/* Col 3: Try a random test photo */}
        <div className="lg:col-span-4 app-panel p-5 sm:p-6 flex flex-col justify-between min-h-[280px]">
          <div>
            <div className="flex items-center justify-between pb-3.5 mb-4 border-b border-[var(--color-line)]">
              <div className="flex items-center gap-2">
                <Utensils className="w-4 h-4 text-amber-500" />
                <span className="text-sm font-semibold text-[var(--color-text)]">
                  Try a random test photo
                </span>
              </div>
              <span className="text-xs font-mono px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                {randomSample ? `Food-101 Test (#${randomSample.index})` : 'Food-101 Test'}
              </span>
            </div>

            {/* Random photo specimen details */}
            <div className="p-3.5 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] space-y-2 text-xs font-mono">
              <div className="flex items-center justify-between">
                <span className="text-[var(--color-text-3)] text-xs">True Label:</span>
                <span className="font-semibold text-[var(--color-text)]">
                  {randomSample ? randomSample.true_class : 'Loading...'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--color-text-3)] text-xs">Model Prediction:</span>
                <span className="font-semibold text-[var(--color-text-accent)]">
                  {randomSample ? `${randomSample.predicted_class} (${randomSample.confidence_pct})` : '...'}
                </span>
              </div>
              <div className="flex items-center justify-between pt-1 border-t border-[var(--color-line)]">
                <span className="text-[var(--color-text-3)] text-xs">Match Status:</span>
                {randomSample ? (
                  randomSample.is_correct ? (
                    <span className="inline-flex items-center gap-1 font-semibold text-emerald-600 dark:text-emerald-400">
                      <CheckCircle className="w-3.5 h-3.5" />
                      <span>Correct (Matched)</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 font-semibold text-rose-500 dark:text-rose-400">
                      <AlertCircle className="w-3.5 h-3.5" />
                      <span>Incorrect (Misclassified)</span>
                    </span>
                  )
                ) : (
                  <span className="text-[var(--color-text-3)]">Fetching...</span>
                )}
              </div>
            </div>

            <p className="mt-2.5 text-xs text-[var(--color-text-3)] leading-relaxed">
              Test photos come from the manually cleaned Food-101 test set; phone photos usually look different.
            </p>
          </div>

          <div className="pt-3.5 mt-auto border-t border-[var(--color-line)] flex items-center justify-between text-xs font-mono">
            <button
              type="button"
              onClick={handleShuffleRandom}
              disabled={isRandomLoading}
              className="text-[var(--color-text-accent)] hover:underline min-h-[44px] inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRandomLoading ? 'animate-spin' : ''}`} />
              <span>Randomize (n=25,250)</span>
            </button>
            <Link
              href={randomSample ? `/analyzer?sample=${encodeURIComponent(randomSample.image_rel_path.split('/')[0])}` : '/analyzer'}
              className="min-h-[44px] px-3.5 py-1.5 rounded-lg bg-[var(--color-surface-1)] border border-[var(--color-line)] hover:border-[var(--accent-cyan)] text-[var(--color-text)] inline-flex items-center gap-1.5 font-medium transition-colors"
            >
              <span>Analyze Specimen</span>
              <ChevronRight className="w-3.5 h-3.5 text-[var(--color-text-accent)]" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
