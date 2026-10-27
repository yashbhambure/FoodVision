'use client';

import React from 'react';
import {
  Flame,
  ShieldAlert,
  Clock,
  Cpu,
  BarChart2,
  Sparkles,
} from 'lucide-react';
import type { PredictionResponse } from '@/types';

interface NeuralDiagnosticsProps {
  prediction: PredictionResponse | null;
  isAnalyzing: boolean;
  error: string | null;
}

export const NeuralDiagnostics: React.FC<NeuralDiagnosticsProps> = ({
  prediction,
  isAnalyzing,
  error,
}) => {
  if (isAnalyzing) {
    return (
      <div className="hud-panel p-6 flex flex-col items-center justify-center min-h-[380px] text-center">
        <div className="relative flex h-20 w-20 items-center justify-center">
          <div className="absolute inset-0 rounded-full border-2 border-[var(--hud-cyan)]/20 border-t-[var(--hud-cyan)] animate-spin" />
          <div className="absolute inset-2 rounded-full border-2 border-[var(--hud-purple)]/20 border-b-[var(--hud-purple)] animate-spin [animation-duration:1.5s]" />
          <Sparkles className="h-6 w-6 text-[var(--hud-cyan)] animate-pulse" />
        </div>
        <h4 className="mt-4 text-base font-semibold text-[var(--color-text)] tracking-wider font-mono">
          NEURAL FORWARD PASS IN PROGRESS
        </h4>
        <p className="mt-1 text-xs text-[var(--color-text-3)] font-mono max-w-xs">
          Computing 27.89M parameters across 4 ConvNeXt stages with ImageNet standardization...
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="hud-panel p-6 flex flex-col items-center justify-center min-h-[380px] text-center border-rose-500/40 bg-rose-500/5">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-500/20 text-rose-400 mb-3">
          <ShieldAlert className="h-7 w-7" />
        </div>
        <h4 className="text-base font-semibold text-rose-400 font-mono">INFERENCE DIAGNOSTIC ALERT</h4>
        <p className="mt-2 text-xs text-[var(--color-text-2)] max-w-sm">{error}</p>
      </div>
    );
  }

  if (!prediction) {
    return (
      <div className="flex flex-col gap-5 h-full justify-between">
        {/* Main Standby Diagnostic Panel */}
        <div className="hud-panel p-8 flex-1 flex flex-col items-center justify-center min-h-[380px] text-center relative overflow-hidden">
          <div className="hud-corner-bracket hud-corner-tl" />
          <div className="hud-corner-bracket hud-corner-tr" />
          <div className="hud-corner-bracket hud-corner-bl" />
          <div className="hud-corner-bracket hud-corner-br" />

          {/* Ambient Pulsing Radar Ring Icon */}
          <div className="relative mx-auto flex h-20 w-20 items-center justify-center rounded-2xl bg-[var(--color-surface-2)] text-[var(--color-text-3)] mb-4 border border-[var(--color-line)] shadow-[0_0_25px_rgba(0,240,255,0.12)]">
            <span className="absolute inset-0 rounded-2xl border border-[var(--hud-cyan)]/30 animate-ping opacity-25" />
            <BarChart2 className="h-9 w-9 text-[var(--hud-cyan)] animate-pulse" />
          </div>

          <div className="flex items-center gap-2 mb-2">
            <span className="hud-tag hud-tag-cyan">DIAGNOSTICS STANDBY</span>
            <span className="hud-tag hud-tag-purple">ENGINE ARMED</span>
          </div>

          <h3 className="text-xl font-bold text-[var(--color-text)] tracking-tight">
            Awaiting Specimen Acquisition
          </h3>
          <p className="mt-2 text-xs text-[var(--color-text-2)] max-w-md mx-auto leading-relaxed">
            Select any verified dish preset on the left or upload a food photo to stream real-time Softmax probabilities, confidence telemetry, and nutritional energy estimates.
          </p>

          {/* 4-Metric Instrument Status Strip */}
          <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-2.5 w-full max-w-lg text-xs">
            <div className="rounded-xl bg-[var(--color-surface-1)] p-3 border border-[var(--color-line)] text-center">
              <span className="text-[10px] text-[var(--color-text-3)] font-medium block">BACKBONE</span>
              <span className="font-bold text-[var(--color-text)] mt-0.5 block">ConvNeXt</span>
            </div>
            <div className="rounded-xl bg-[var(--color-surface-1)] p-3 border border-[var(--color-line)] text-center">
              <span className="text-[10px] text-[var(--color-text-3)] font-medium block">COVERAGE</span>
              <span className="font-bold text-[var(--hud-cyan)] mt-0.5 block">101 Dishes</span>
            </div>
            <div className="rounded-xl bg-[var(--color-surface-1)] p-3 border border-[var(--color-line)] text-center">
              <span className="text-[10px] text-[var(--color-text-3)] font-medium block">GUARDRAIL</span>
              <span className="font-bold text-amber-400 mt-0.5 block">40% Floor</span>
            </div>
            <div className="rounded-xl bg-[var(--color-surface-1)] p-3 border border-[var(--color-line)] text-center">
              <span className="text-[10px] text-[var(--color-text-3)] font-medium block">TOP-1 ACC</span>
              <span className="font-bold text-[var(--hud-emerald)] mt-0.5 block">89.77%</span>
            </div>
          </div>
        </div>

        {/* Runtime Specifications & Architecture Alignment Strip */}
        <div className="hud-panel p-4">
          <div className="mb-3 flex items-center justify-between border-b border-[var(--color-line)] pb-2">
            <span className="text-xs font-mono tracking-wider text-[var(--hud-cyan)] flex items-center gap-1.5">
              <Cpu className="h-3.5 w-3.5" />
              INFERENCE RUNTIME & ARCHITECTURE SPECIFICATIONS
            </span>
            <span className="text-[11px] font-mono text-[var(--color-text-3)]">
              PYTORCH FP32 // LOCAL CPU
            </span>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-center text-xs font-mono">
            <div className="flex flex-col items-center rounded-lg bg-[var(--color-surface-2)]/60 p-2 border border-[var(--color-line)]">
              <span className="text-[10px] text-[var(--color-text-3)]">[01] TENSOR</span>
              <span className="text-[var(--hud-cyan)] font-semibold mt-1">224×224×3</span>
              <span className="text-[9px] text-[var(--color-text-3)] mt-0.5">ImageNet Norm</span>
            </div>
            <div className="flex flex-col items-center rounded-lg bg-[var(--color-surface-2)]/60 p-2 border border-[var(--color-line)]">
              <span className="text-[10px] text-[var(--color-text-3)]">[02] LATENCY</span>
              <span className="text-[var(--hud-emerald)] font-semibold mt-1">~134 ms</span>
              <span className="text-[9px] text-[var(--color-text-3)] mt-0.5">20-Run Mean</span>
            </div>
            <div className="flex flex-col items-center rounded-lg bg-[var(--color-surface-2)]/60 p-2 border border-[var(--color-line)]">
              <span className="text-[10px] text-[var(--color-text-3)]">[03] ACCURACY</span>
              <span className="text-[var(--hud-purple)] font-semibold mt-1">98.18% Top-5</span>
              <span className="text-[9px] text-[var(--color-text-3)] mt-0.5">Test Split</span>
            </div>
            <div className="flex flex-col items-center rounded-lg bg-[var(--color-surface-2)]/60 p-2 border border-[var(--color-line)]">
              <span className="text-[10px] text-[var(--color-text-3)]">[04] CALORIES</span>
              <span className="text-amber-400 font-semibold mt-1">Automated</span>
              <span className="text-[9px] text-[var(--color-text-3)] mt-0.5">101 Dishes</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Format percentage & determine color
  const confPercent = Math.round(prediction.confidence * 1000) / 10;
  const isSuppressed = prediction.is_low_confidence || prediction.confidence < 0.40;

  let tierColor = 'var(--hud-emerald)';
  let tierLabel = 'HIGH CONFIDENCE';
  if (isSuppressed) {
    tierColor = 'var(--hud-ruby)';
    tierLabel = 'GUARDRAIL SUPPRESSED (<40%)';
  } else if (confPercent < 70) {
    tierColor = 'var(--hud-amber)';
    tierLabel = 'MODERATE CONFIDENCE';
  }

  const circumference = 2 * Math.PI * 40; // r=40
  const strokeDashoffset = circumference - (prediction.confidence * circumference);

  return (
    <div className="flex flex-col gap-4">
      {/* Hero Prediction & Calorie Card */}
      <div className="hud-panel p-5 relative overflow-hidden">
        {/* Corner HUD accent */}
        <div className="hud-corner-bracket hud-corner-tl" />
        <div className="hud-corner-bracket hud-corner-tr" />

        <div className="flex flex-col sm:flex-row items-center sm:items-start justify-between gap-4">
          {/* Dish Identification */}
          <div className="text-center sm:text-left">
            <span className="hud-tag hud-tag-purple mb-1.5">
              TOP-1 NEURAL CLASSIFICATION
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--color-text)] capitalize">
              {prediction.predicted_class}
            </h2>
            <div className="mt-1 flex items-center justify-center sm:justify-start gap-2 text-xs font-mono text-[var(--color-text-3)]">
              <span>RAW: {prediction.raw_class}</span>
              <span>•</span>
              <span>MODE: {prediction.inference_mode.toUpperCase()}</span>
            </div>
          </div>

          {/* Glowing Circular Confidence Gauge */}
          <div className="flex flex-col items-center">
            <div
              className="relative flex items-center justify-center"
              style={{ width: 96, height: 96, minWidth: 96, minHeight: 96, position: 'relative' }}
            >
              <svg
                className="-rotate-90 transform"
                viewBox="0 0 100 100"
                style={{ width: '100%', height: '100%', transform: 'rotate(-90deg)' }}
              >
                <circle
                  cx="50"
                  cy="50"
                  r="40"
                  fill="transparent"
                  stroke="var(--color-line-strong)"
                  strokeWidth="7"
                />
                <circle
                  cx="50"
                  cy="50"
                  r="40"
                  fill="transparent"
                  stroke={tierColor}
                  strokeWidth="7"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                  strokeLinecap="round"
                  style={{ transition: 'stroke-dashoffset 1s ease-out' }}
                />
              </svg>
              <div
                className="absolute flex flex-col items-center justify-center text-center"
                style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}
              >
                <span className="text-xl font-bold text-[var(--color-text)]">
                  {confPercent}%
                </span>
                <span className="text-[9px] font-semibold text-[var(--color-text-3)] uppercase tracking-wider">
                  CONF
                </span>
              </div>
            </div>
            <span
              className="mt-1 text-[10px] font-bold tracking-wider"
              style={{ color: tierColor }}
            >
              {tierLabel}
            </span>
          </div>
        </div>

        {/* Nutritional Calorie Intelligence Box */}
        <div className="mt-4 rounded-xl border border-[var(--hud-card-border)] bg-[var(--color-surface-1)]/70 p-3.5">
          {isSuppressed ? (
            /* Guardrail Triggered State */
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-rose-500/20 text-rose-400">
                <ShieldAlert className="h-5 w-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-rose-400 font-mono">
                    CALORIE ESTIMATE SUPPRESSED (40% GUARDRAIL)
                  </span>
                </div>
                <p className="mt-1 text-xs text-[var(--color-text-3)] leading-relaxed">
                  The model confidence ({confPercent}%) is below the automated 40% threshold. Calorie values are suppressed to prevent inaccurate dietary guidance on uncertain or ambiguous imagery.
                </p>
              </div>
            </div>
          ) : prediction.calorie_info ? (
            /* Valid Calorie State */
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-500/20 text-amber-400 shadow-[0_0_15px_rgba(245,158,11,0.25)]">
                  <Flame className="h-6 w-6" />
                </div>
                <div>
                  <span className="text-[11px] font-mono text-[var(--color-text-3)] uppercase tracking-wide">
                    STANDARD PORTION ESTIMATE
                  </span>
                  <div className="text-xs font-medium text-[var(--color-text-2)]">
                    Serving: {prediction.calorie_info.serving}
                  </div>
                </div>
              </div>

              <div className="flex items-baseline gap-1.5 rounded-lg bg-[var(--color-surface-2)] px-4 py-2 border border-[var(--color-line)]">
                <span className="text-2xl font-bold text-amber-400">
                  {prediction.calorie_info.calories}
                </span>
                <span className="text-xs text-[var(--color-text-3)] font-medium">kcal</span>
              </div>
            </div>
          ) : (
            <div className="text-xs text-[var(--color-text-3)] text-center">
              Calorie data unavailable for this category in reference database.
            </div>
          )}
        </div>
      </div>

      {/* Top-5 Ranked Probabilities Breakdown */}
      <div className="hud-panel p-4">
        <div className="mb-3 flex items-center justify-between border-b border-[var(--color-line)] pb-2">
          <span className="text-xs font-mono tracking-wider text-[var(--hud-cyan)] flex items-center gap-1.5">
            <BarChart2 className="h-3.5 w-3.5" />
            TOP-5 SOFTMAX PROBABILITY DISTRIBUTION
          </span>
          <span className="text-[11px] font-mono text-[var(--color-text-3)]">
            Σ = RANKED SOFTMAX
          </span>
        </div>

        <div className="flex flex-col gap-2.5">
          {prediction.top_predictions.map((item, idx) => {
            const pct = Math.round(item.confidence * 1000) / 10;
            const isTop1 = idx === 0;

            return (
              <div key={item.raw_class} className="flex flex-col gap-1">
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <span
                      className={`flex h-5 w-5 items-center justify-center rounded text-[11px] font-bold ${
                        isTop1
                          ? 'bg-[var(--hud-cyan)] text-[#080B12]'
                          : 'bg-[var(--color-surface-2)] text-[var(--color-text-3)]'
                      }`}
                    >
                      #{item.rank}
                    </span>
                    <span
                      className={`capitalize ${
                        isTop1
                          ? 'font-semibold text-[var(--color-text)]'
                          : 'text-[var(--color-text-2)]'
                      }`}
                    >
                      {item.class_name}
                    </span>
                  </div>
                  <span className="text-xs font-bold text-[var(--color-text)]">
                    {pct}%
                  </span>
                </div>

                {/* Progress bar */}
                <div
                  className="h-2 w-full overflow-hidden rounded-full bg-[var(--color-surface-2)]"
                  style={{ height: 8, width: '100%', borderRadius: 9999, overflow: 'hidden', background: 'var(--color-surface-2)' }}
                >
                  <div
                    className={`h-full rounded-full transition-all duration-700 ease-out ${
                      isTop1
                        ? 'bg-gradient-to-r from-indigo-500 via-purple-500 to-cyan-400 shadow-[0_0_10px_rgba(0,240,255,0.4)]'
                        : 'bg-[var(--hud-card-hover-border)]'
                    }`}
                    style={{
                      height: '100%',
                      width: `${Math.max(pct, 2)}%`,
                      borderRadius: 9999,
                      background: isTop1 ? 'linear-gradient(90deg, #7C3AED, #2563EB, #00F0FF)' : 'var(--hud-card-hover-border)',
                      boxShadow: isTop1 ? '0 0 10px rgba(0, 240, 255, 0.4)' : 'none',
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Latency & Hardware Diagnostics */}
      <div className="hud-panel p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2 text-[var(--color-text-2)]">
          <Clock className="h-3.5 w-3.5 text-[var(--hud-cyan)]" />
          <span className="font-medium">INFERENCE LATENCY:</span>
          <span className="font-bold text-[var(--hud-cyan)]">
            {prediction.inference_time_ms} ms
          </span>
        </div>

        {prediction.stage_timings_ms && (
          <div className="flex items-center gap-3 text-[11px] text-[var(--color-text-3)] font-medium">
            <span>PRE: {prediction.stage_timings_ms.preprocess}ms</span>
            <span>FWD: {prediction.stage_timings_ms.forward}ms</span>
            <span>POST: {prediction.stage_timings_ms.postprocess}ms</span>
          </div>
        )}

        <div className="flex items-center gap-1.5">
          <span className="hud-tag hud-tag-cyan">27.89M PARAMS</span>
          <span className="hud-tag hud-tag-purple">FOOD-101</span>
        </div>
      </div>
    </div>
  );
};
