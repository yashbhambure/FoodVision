'use client';

import React from 'react';
import { Activity } from 'lucide-react';

interface NeuralTelemetryDockProps {
  onNavigateTab?: (tab: 'analyzer' | 'architecture' | 'benchmarks') => void;
}

/**
 * NeuralTelemetryDock
 * A panoramic, high-tech telemetry instrumentation dock that anchors the
 * bottom of the screen with verified Food-101 benchmarks, inference engine
 * telemetry, and nutritional intelligence status.
 */
export const NeuralTelemetryDock: React.FC<NeuralTelemetryDockProps> = () => {
  return (
    <div className="hud-panel p-4 mt-5 relative overflow-hidden transition-all border border-[var(--hud-card-border)] hover:border-[var(--hud-card-hover-border)]">
      {/* Precision Corner Brackets */}
      <div className="hud-corner-bracket hud-corner-tl" />
      <div className="hud-corner-bracket hud-corner-tr" />
      <div className="hud-corner-bracket hud-corner-bl" />
      <div className="hud-corner-bracket hud-corner-br" />

      <div className="flex flex-col xl:flex-row items-center justify-between gap-4">
        {/* Left: Engine Status & Dataset Credential */}
        <div className="flex items-center gap-3.5 w-full xl:w-auto">
          <div className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--color-surface-2)] text-[var(--hud-cyan)] border border-[var(--color-line)] shadow-[0_0_15px_rgba(0,240,255,0.15)]">
            <span className="absolute inset-0 rounded-xl border border-[var(--hud-cyan)]/30 animate-ping opacity-20" />
            <Activity className="h-5 w-5 text-[var(--hud-cyan)] animate-pulse" />
          </div>

          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold tracking-wider text-[var(--color-text)]">
                Inspect this run
              </span>
              <span className="hud-tag hud-tag-cyan">ETH ZÜRICH FOOD-101</span>
              <span className="hud-tag hud-tag-purple">N=25,250 TEST SET</span>
              <span className="hud-tag hud-tag-emerald">27.89M WEIGHTS</span>
            </div>
            <p className="text-[11px] text-[var(--color-text-2)] mt-0.5 leading-relaxed">
              ConvNeXt-Tiny vision backbone trained across 101 fine-grained culinary categories with automated calorie estimation & safety guardrails.
            </p>
          </div>
        </div>

        {/* Right: 6 Empirical Telemetry Instrument Tiles */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2 w-full xl:w-auto text-xs font-mono">
          <div className="rounded-xl bg-[var(--color-surface-1)] p-2.5 border border-[var(--color-line)] text-center transition-all hover:border-[var(--hud-cyan)]">
            <span className="text-[10px] text-[var(--color-text-3)] font-medium block">TOP-1 ACC</span>
            <span className="font-bold text-[var(--hud-cyan)] block text-sm mt-0.5">89.77%</span>
            <span className="text-[9px] text-[var(--color-text-3)] block mt-0.5">Test Split</span>
          </div>

          <div className="rounded-xl bg-[var(--color-surface-1)] p-2.5 border border-[var(--color-line)] text-center transition-all hover:border-[var(--hud-emerald)]">
            <span className="text-[10px] text-[var(--color-text-3)] font-medium block">TOP-5 ACC</span>
            <span className="font-bold text-[var(--hud-emerald)] block text-sm mt-0.5">98.18%</span>
            <span className="text-[9px] text-[var(--color-text-3)] block mt-0.5">Multi-Class</span>
          </div>

          <div className="rounded-xl bg-[var(--color-surface-1)] p-2.5 border border-[var(--color-line)] text-center transition-all hover:border-[var(--hud-purple)]">
            <span className="text-[10px] text-[var(--color-text-3)] font-medium block">MACRO F1</span>
            <span className="font-bold text-[var(--hud-purple)] block text-sm mt-0.5">89.73%</span>
            <span className="text-[9px] text-[var(--color-text-3)] block mt-0.5">Harmonic Mean</span>
          </div>

          <div className="rounded-xl bg-[var(--color-surface-1)] p-2.5 border border-[var(--color-line)] text-center transition-all hover:border-amber-400">
            <span className="text-[10px] text-[var(--color-text-3)] font-medium block">CPU LATENCY</span>
            <span className="font-bold text-amber-400 block text-sm mt-0.5">~134 ms</span>
            <span className="text-[9px] text-[var(--color-text-3)] block mt-0.5">fp32 PyTorch</span>
          </div>

          <div className="rounded-xl bg-[var(--color-surface-1)] p-2.5 border border-[var(--color-line)] text-center transition-all hover:border-rose-400">
            <span className="text-[10px] text-[var(--color-text-3)] font-medium block">GUARDRAIL</span>
            <span className="font-bold text-rose-400 block text-sm mt-0.5">40% Floor</span>
            <span className="text-[9px] text-[var(--color-text-3)] block mt-0.5">Calorie Gate</span>
          </div>

          <div className="rounded-xl bg-[var(--color-surface-1)] p-2.5 border border-[var(--color-line)] text-center transition-all hover:border-indigo-400">
            <span className="text-[10px] text-[var(--color-text-3)] font-medium block">TAXONOMY</span>
            <span className="font-bold text-indigo-400 block text-sm mt-0.5">101 Dishes</span>
            <span className="text-[9px] text-[var(--color-text-3)] block mt-0.5">USDA Reference</span>
          </div>
        </div>
      </div>
    </div>
  );
};
