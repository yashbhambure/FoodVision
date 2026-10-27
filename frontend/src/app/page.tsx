'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BarChart2,
  ChevronRight,
  Cpu,
  Layers,
  ShieldCheck,
  Sparkles,
  Utensils,
} from 'lucide-react';
import { HeroGrid } from '@/components/grid/GridVisual';
import { fetchModelInfo, fetchMetrics } from '@/services/api';
import type { ModelInfoResponse, MetricsResponse } from '@/types';
import { getLocalHistory, type LocalHistoryRecord } from '@/services/localFeedback';

export default function OverviewPage() {
  const [_modelInfo, setModelInfo] = useState<ModelInfoResponse | null>(null);
  const [_metrics, setMetrics] = useState<MetricsResponse | null>(null);
  const [latestItem] = useState<LocalHistoryRecord | null>(() => {
    if (typeof window !== 'undefined') {
      const history = getLocalHistory();
      return history.length > 0 ? history[0] : null;
    }
    return null;
  });

  useEffect(() => {
    fetchModelInfo(4000).then(setModelInfo).catch(() => {});
    fetchMetrics(4000).then(setMetrics).catch(() => {});
  }, []);

  const top1Acc = '89.76%';
  const top5Acc = '98.18%';
  const macroF1 = '89.73%';
  const threshold = '40%';
  const paramCount = '27.9M (27,897,797)';
  const ckptSize = '106.6 MB';
  const device = 'Local CPU (PyTorch fp32)';

  const sampleDishes = [
    { name: 'Pizza', category: 'Italian', icon: '🍕', kcal: 266 },
    { name: 'Apple Pie', category: 'Dessert', icon: '🥧', kcal: 237 },
    { name: 'Sushi', category: 'Japanese', icon: '🍣', kcal: 180 },
    { name: 'Hamburger', category: 'American', icon: '🍔', kcal: 295 },
  ];

  return (
    <div className="space-y-6">
      {/* ===================================================================
          TOP ROW: 8 COLS (HERO COMMAND BANNER) + 4 COLS (HARDWARE READINESS)
          =================================================================== */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: 8 Columns Hero Banner */}
        <div className="lg:col-span-8 cyber-panel relative overflow-hidden p-6 sm:p-8 flex flex-col justify-between min-h-[340px]">
          <HeroGrid />

          <div className="relative z-10 flex flex-col justify-between h-full gap-5">
            <div>
              <div className="inline-flex items-center gap-2 text-xs font-mono font-semibold tracking-wider uppercase text-[var(--cyber-cyan)] mb-3">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Computer Vision · Food-101 Benchmark</span>
              </div>

              <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[var(--color-text)] mb-3 leading-tight">
                See the intelligence behind every plate.
              </h1>

              <p className="text-xs sm:text-sm text-[var(--color-text-2)] font-mono max-w-2xl leading-relaxed mb-4">
                Analyze a food photo with a deep learning vision model trained on the Food-101 benchmark.
                Explore dish predictions, confidence scores, and approximate calories per typical serving.
              </p>

              <div className="inline-flex items-center gap-2 font-mono px-3.5 py-1.5 rounded-lg bg-[var(--cyber-cyan-dim)] border border-[var(--cyber-cyan)]/30 text-[var(--cyber-cyan)] text-xs mb-2">
                <Cpu className="w-3.5 h-3.5" />
                <span>ConvNeXt-Tiny · 101 Dish Categories · 27.9M Params</span>
              </div>
            </div>

            {/* Bottom Actions & Guardrail (All Targets >= 44px) */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[var(--color-line)]">
              <div className="flex flex-wrap items-center gap-3">
                <Link
                  href="/analyzer"
                  className="min-h-[44px] min-w-[44px] px-4 py-2.5 rounded-xl bg-gradient-to-r from-[var(--cyber-cyan)] to-[var(--cyber-purple)] text-black text-xs font-mono font-bold hover:opacity-95 transition-all flex items-center gap-2 shadow-sm"
                >
                  <Utensils className="w-4 h-4" />
                  <span>Analyze Food Photo</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>

                <Link
                  href="/insights"
                  className="min-h-[44px] min-w-[44px] px-4 py-2.5 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] text-xs font-mono font-semibold text-[var(--color-text)] hover:border-[var(--cyber-cyan)] transition-all flex items-center gap-2"
                >
                  <BarChart2 className="w-4 h-4 text-[var(--cyber-cyan)]" />
                  <span>Explore Model Insights</span>
                </Link>
              </div>

              <div className="flex items-center gap-2 text-xs font-mono text-[var(--color-text-3)]">
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Calorie estimates withheld when confidence &lt; {threshold}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Right: 4 Columns Hardware & Checkpoint Readiness Card */}
        <div className="lg:col-span-4 cyber-panel p-6 flex flex-col justify-between min-h-[340px]">
          <div>
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-[var(--color-line)]">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#34D399]" />
                <span className="text-sm font-semibold text-[var(--color-text)]">
                  Hardware & Checkpoint
                </span>
              </div>
              <span className="text-xs font-mono text-[var(--cyber-cyan)]">
                foodvision_v2.pth
              </span>
            </div>

            <div className="space-y-2 text-xs font-mono">
              <div className="flex items-center justify-between py-1 border-b border-[var(--color-line)]">
                <span className="text-[var(--color-text-3)]">Architecture</span>
                <span className="font-semibold text-[var(--color-text)]">ConvNeXt-Tiny</span>
              </div>
              <div className="flex items-center justify-between py-1 border-b border-[var(--color-line)]">
                <span className="text-[var(--color-text-3)]">Checkpoint Size</span>
                <span className="text-[var(--color-text)]">{ckptSize} (PyTorch)</span>
              </div>
              <div className="flex items-center justify-between py-1 border-b border-[var(--color-line)]">
                <span className="text-[var(--color-text-3)]">Parameter Count</span>
                <span className="text-[var(--color-text)]">{paramCount}</span>
              </div>
              <div className="flex items-center justify-between py-1 border-b border-[var(--color-line)]">
                <span className="text-[var(--color-text-3)]">Precision Target</span>
                <span className="text-[var(--cyber-cyan)]">{device}</span>
              </div>
              <div className="flex items-center justify-between py-1 border-b border-[var(--color-line)]">
                <span className="text-[var(--color-text-3)]">Input Dimensions</span>
                <span className="text-[var(--color-text)]">224 × 224 RGB</span>
              </div>
              <div className="flex items-center justify-between py-1 border-b border-[var(--color-line)]">
                <span className="text-[var(--color-text-3)]">Target Classes</span>
                <span className="text-[var(--cyber-purple)] font-semibold">101 Dishes</span>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between pt-3 mt-3 border-t border-[var(--color-line)] text-xs font-mono">
            <div className="flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              <span className="text-[var(--color-text-2)]">Confidence Guardrail</span>
            </div>
            <span className="px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 font-bold">
              40% Threshold
            </span>
          </div>
        </div>
      </div>

      {/* ===================================================================
          BOTTOM ROW: 4 COLS (BENCHMARKS) + 4 COLS (PIPELINE) + 4 COLS (SAMPLES)
          =================================================================== */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-5">
        {/* Col 1: Verified Benchmarks Snapshot */}
        <div className="lg:col-span-4 cyber-panel p-5 flex flex-col justify-between min-h-[260px]">
          <div>
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-[var(--color-line)]">
              <div className="flex items-center gap-2">
                <BarChart2 className="w-4 h-4 text-[var(--cyber-cyan)]" />
                <span className="text-sm font-semibold text-[var(--color-text)]">
                  Verified Benchmarks
                </span>
              </div>
              <span className="text-xs font-mono text-[var(--color-text-3)]">
                n=25,250 test
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 py-2 text-center">
              <div className="p-3 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-line)]">
                <span className="text-[10px] font-mono text-[var(--color-text-3)] block uppercase">
                  Top-1 Accuracy
                </span>
                <span className="text-2xl font-mono font-bold text-[var(--cyber-cyan)] block mt-0.5">
                  {top1Acc}
                </span>
                <span className="text-[10px] font-mono text-[var(--color-text-3)] block mt-0.5">
                  22,665 / 25,250
                </span>
              </div>

              <div className="p-3 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-line)]">
                <span className="text-[10px] font-mono text-[var(--color-text-3)] block uppercase">
                  Top-5 Accuracy
                </span>
                <span className="text-2xl font-mono font-bold text-[var(--cyber-emerald)] block mt-0.5">
                  {top5Acc}
                </span>
                <span className="text-[10px] font-mono text-[var(--color-text-3)] block mt-0.5">
                  24,790 / 25,250
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-[var(--color-line)] text-xs font-mono text-[var(--color-text-3)]">
            <span>Macro F1: <strong className="text-[var(--color-text)]">{macroF1}</strong></span>
            <Link href="/insights" className="text-[var(--cyber-cyan)] hover:underline flex items-center gap-1 min-h-[44px]">
              <span>Full Analytics</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {/* Col 2: 5-Stage Pipeline Mini-Map */}
        <div className="lg:col-span-4 cyber-panel p-5 flex flex-col justify-between min-h-[260px]">
          <div>
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-[var(--color-line)]">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-[var(--cyber-purple)]" />
                <span className="text-sm font-semibold text-[var(--color-text)]">
                  Inference Pipeline
                </span>
              </div>
              <span className="text-xs font-mono text-[var(--color-text-3)]">
                5 Stages
              </span>
            </div>

            <div className="space-y-1.5 font-mono text-xs">
              <div className="p-2 rounded-lg bg-[var(--color-surface-2)] border border-[var(--color-line)] flex items-center justify-between">
                <span className="text-[var(--cyber-cyan)] font-bold">1. Preprocess</span>
                <span className="text-[var(--color-text-3)]">224×224 Normalization</span>
              </div>
              <div className="p-2 rounded-lg bg-[var(--color-surface-2)] border border-[var(--color-line)] flex items-center justify-between">
                <span className="text-[var(--cyber-cyan)] font-bold">2. Feature Stages</span>
                <span className="text-[var(--color-text-3)]">ConvNeXt Stem → [3, 3, 9, 3]</span>
              </div>
              <div className="p-2 rounded-lg bg-[var(--color-surface-2)] border border-[var(--color-line)] flex items-center justify-between">
                <span className="text-[var(--cyber-purple)] font-bold">3. Logits</span>
                <span className="text-[var(--color-text-3)]">Linear(768, 101)</span>
              </div>
              <div className="p-2 rounded-lg bg-[var(--color-surface-2)] border border-[var(--color-line)] flex items-center justify-between">
                <span className="text-[var(--cyber-emerald)] font-bold">4. Reliability</span>
                <span className="text-[var(--color-text-3)]">43-Bin Empirical Lookup</span>
              </div>
              <div className="p-2 rounded-lg bg-[var(--color-surface-2)] border border-[var(--color-line)] flex items-center justify-between">
                <span className="text-amber-400 font-bold">5. Guardrail</span>
                <span className="text-[var(--color-text-3)]">Calorie Gate &lt; 40%</span>
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-[var(--color-line)] text-right">
            <Link href="/analyzer" className="text-xs font-mono text-[var(--cyber-cyan)] hover:underline min-h-[44px] inline-flex items-center gap-1">
              <span>Test Pipeline</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {/* Col 3: Sample Dish Launcher */}
        <div className="lg:col-span-4 cyber-panel p-5 flex flex-col justify-between min-h-[260px]">
          <div>
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-[var(--color-line)]">
              <div className="flex items-center gap-2">
                <Utensils className="w-4 h-4 text-amber-400" />
                <span className="text-sm font-semibold text-[var(--color-text)]">
                  Quick Specimen Launcher
                </span>
              </div>
              <span className="text-xs font-mono text-[var(--color-text-3)]">
                Sample Presets
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs font-mono">
              {sampleDishes.map((d) => (
                <Link
                  key={d.name}
                  href={`/analyzer?sample=${encodeURIComponent(d.name.toLowerCase().replace(/ /g, '_'))}`}
                  className="min-h-[44px] p-2.5 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] hover:border-[var(--cyber-cyan)] transition-all flex items-center gap-2.5"
                >
                  <span className="text-lg">{d.icon}</span>
                  <div>
                    <span className="font-bold text-[var(--color-text)] block">{d.name}</span>
                    <span className="text-[10px] text-[var(--color-text-3)] block">{d.kcal} kcal</span>
                  </div>
                </Link>
              ))}
            </div>
          </div>

          <div className="pt-3 border-t border-[var(--color-line)] flex items-center justify-between text-xs font-mono text-[var(--color-text-3)]">
            <span>{latestItem ? `Last: ${latestItem.predicted_class}` : 'No recent uploads'}</span>
            <Link href="/history" className="text-[var(--cyber-cyan)] hover:underline min-h-[44px] inline-flex items-center gap-1">
              <span>View History</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
