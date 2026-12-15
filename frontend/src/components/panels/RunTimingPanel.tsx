'use client';

import React from 'react';
import { Activity } from 'lucide-react';

interface RunTimingPanelProps {
  timing?: {
    preprocess?: number;
    forward?: number;
    postprocess?: number;
    total?: number;
  } | null;
}

/**
 * RunTimingPanel
 * Displays measured stage timings for the active inference run
 * alongside verified Food-101 benchmarks.
 */
export const RunTimingPanel: React.FC<RunTimingPanelProps> = ({ timing }) => {
  return (
    <div className="app-panel p-4 sm:p-5 relative overflow-hidden transition-all border border-[var(--card-border)] hover:border-[var(--card-hover-border)]">
      <div className="corner-bracket corner-tl" />
      <div className="corner-bracket corner-tr" />
      <div className="corner-bracket corner-bl" />
      <div className="corner-bracket corner-br" />

      <div className="flex flex-col lg:flex-row items-center justify-between gap-5">
        {/* Left: Engine Status & Active Timing */}
        <div className="flex items-center gap-3.5 w-full lg:w-auto">
          <div className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--color-surface-2)] text-[var(--accent-cyan)] border border-[var(--color-line)] shadow-[0_0_15px_rgba(0,240,255,0.15)]">
            <span className="absolute inset-0 rounded-xl border border-[var(--accent-cyan)]/30 animate-ping opacity-20" />
            <Activity className="h-5 w-5 text-[var(--accent-cyan)] animate-pulse" />
          </div>

          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold tracking-wider text-[var(--color-text)]">
                Inspect this run
              </span>
              <span className="badge-tag badge-cyan">ETH ZÜRICH FOOD-101</span>
              <span className="badge-tag badge-purple">N=25,250 TEST SET</span>
              <span className="badge-tag badge-emerald">27.89M WEIGHTS</span>
            </div>
            <p className="text-xs text-[var(--color-text-2)] mt-0.5 leading-relaxed">
              ConvNeXt-Tiny vision backbone evaluated across 101 culinary categories with safety guardrails.
              {timing && timing.total ? (
                <span className="font-mono text-[var(--accent-cyan)] block mt-0.5">
                  Latest run: {timing.total.toFixed(1)} ms (preprocess: {timing.preprocess?.toFixed(1) || '0'} ms, forward: {timing.forward?.toFixed(1) || '0'} ms)
                </span>
              ) : null}
            </p>
          </div>
        </div>

        {/* Right: 6 Empirical Instrument Tiles */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5 w-full lg:w-auto text-xs font-mono">
          <div className="rounded-xl bg-[var(--color-surface-1)] p-2.5 sm:p-3 border border-[var(--color-line)] text-center flex flex-col items-center justify-center min-h-[72px] transition-all hover:border-[var(--accent-cyan)]">
            <span className="text-xs text-[var(--color-text-3)] font-medium block">TOP-1 ACC</span>
            <span className="font-semibold text-[var(--accent-cyan)] block text-sm mt-0.5">89.76%</span>
            <span className="text-[10px] text-[var(--color-text-3)] block mt-0.5">Test Split</span>
          </div>

          <div className="rounded-xl bg-[var(--color-surface-1)] p-2.5 sm:p-3 border border-[var(--color-line)] text-center flex flex-col items-center justify-center min-h-[72px] transition-all hover:border-[var(--accent-emerald)]">
            <span className="text-xs text-[var(--color-text-3)] font-medium block">TOP-5 ACC</span>
            <span className="font-semibold text-[var(--accent-emerald)] block text-sm mt-0.5">98.18%</span>
            <span className="text-[10px] text-[var(--color-text-3)] block mt-0.5">Multi-Class</span>
          </div>

          <div className="rounded-xl bg-[var(--color-surface-1)] p-2.5 sm:p-3 border border-[var(--color-line)] text-center flex flex-col items-center justify-center min-h-[72px] transition-all hover:border-[var(--accent-purple)]">
            <span className="text-xs text-[var(--color-text-3)] font-medium block">MACRO F1</span>
            <span className="font-semibold text-[var(--accent-purple)] block text-sm mt-0.5">89.73%</span>
            <span className="text-[10px] text-[var(--color-text-3)] block mt-0.5">Harmonic Mean</span>
          </div>

          <div className="rounded-xl bg-[var(--color-surface-1)] p-2.5 sm:p-3 border border-[var(--color-line)] text-center flex flex-col items-center justify-center min-h-[72px] transition-all hover:border-amber-400">
            <span className="text-xs text-[var(--color-text-3)] font-medium block">CPU LATENCY</span>
            <span className="font-semibold text-amber-400 block text-sm mt-0.5">
              {timing?.forward ? `${timing.forward.toFixed(0)} ms` : '~155 ms'}
            </span>
            <span className="text-[10px] text-[var(--color-text-3)] block mt-0.5">fp32 PyTorch</span>
          </div>

          <div className="rounded-xl bg-[var(--color-surface-1)] p-2.5 sm:p-3 border border-[var(--color-line)] text-center flex flex-col items-center justify-center min-h-[72px] transition-all hover:border-rose-400">
            <span className="text-xs text-[var(--color-text-3)] font-medium block">GUARDRAIL</span>
            <span className="font-semibold text-rose-400 block text-sm mt-0.5">40% Floor</span>
            <span className="text-[10px] text-[var(--color-text-3)] block mt-0.5">Confidence Floor</span>
          </div>

          <div className="rounded-xl bg-[var(--color-surface-1)] p-2.5 sm:p-3 border border-[var(--color-line)] text-center flex flex-col items-center justify-center min-h-[72px] transition-all hover:border-indigo-400">
            <span className="text-xs text-[var(--color-text-3)] font-medium block">TAXONOMY</span>
            <span className="font-semibold text-indigo-400 block text-sm mt-0.5">101 Dishes</span>
            <span className="text-[10px] text-[var(--color-text-3)] block mt-0.5">USDA Reference</span>
          </div>
        </div>
      </div>
    </div>
  );
};
