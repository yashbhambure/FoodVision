/**
 * frontend/src/components/predictions/PredictionResults.tsx
 * Results view for the Food Analyzer.
 * Features 24px dish heading, horizontal confidence meter with 40% guardrail tick indicator,
 * quiet Top 2-5 ranking rows, conditional calorie lookup, real inference latency,
 * and a searchable disclosure of all 101 supported dishes.
 */

import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  Clock,
  Flame,
  Search,
  Sparkles,
  Utensils,
} from 'lucide-react';
import type { ModelInfoResponse, PredictionResponse } from '../../types';

interface PredictionResultsProps {
  prediction: PredictionResponse | null;
  isLoading: boolean;
  modelInfo?: ModelInfoResponse | null;
}

export const PredictionResults: React.FC<PredictionResultsProps> = ({
  prediction,
  isLoading,
  modelInfo,
}) => {
  const [showCatalog, setShowCatalog] = useState(false);
  const [catalogQuery, setCatalogQuery] = useState('');

  const allClasses = modelInfo?.classes || [];
  const filteredClasses = allClasses.filter((c) =>
    c.toLowerCase().includes(catalogQuery.toLowerCase().trim())
  );

  /* -------------------------------------------------------------------------
     STATE 1: Loading State
     ------------------------------------------------------------------------- */
  if (isLoading) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="surface-card p-6 rounded-xl text-center space-y-4 flex flex-col items-center justify-center h-full min-h-[380px] border border-subtle"
      >
        <div className="w-12 h-12 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-600 dark:text-indigo-400">
          <Sparkles className="w-6 h-6 animate-spin" />
        </div>

        <div className="space-y-1 max-w-sm">
          <h3 className="text-base font-semibold text-primary">
            Analyzing photo...
          </h3>
          <p className="text-xs text-secondary leading-relaxed">
            Running ConvNeXt-Tiny inference, extracting 768-d feature activations, and checking confidence against the 40% guardrail.
          </p>
        </div>
      </div>
    );
  }

  /* -------------------------------------------------------------------------
     STATE 2: Active Prediction Results
     ------------------------------------------------------------------------- */
  if (prediction) {
    const isLowConfidence = prediction.is_low_confidence;
    const confidenceClamped = Math.max(0, Math.min(1, prediction.confidence));
    const confidencePct = Math.round(confidenceClamped * 100);

    return (
      <div
        role="region"
        aria-label="Food Recognition Analysis Results"
        className="space-y-4 h-full flex flex-col justify-between"
      >
        {/* Top-1 Match Card */}
        <div className="surface-card p-6 rounded-xl space-y-5 border border-subtle shadow-sm">
          {/* Header Strip: Match Status & Latency */}
          <div className="flex items-center justify-between gap-3 border-b border-subtle pb-4">
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono uppercase tracking-wider text-muted">
                Prediction
              </span>
              {isLowConfidence ? (
                <span
                  className="text-xs font-medium px-2 py-0.5 rounded bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/30 flex items-center gap-1"
                  role="status"
                >
                  <AlertTriangle className="w-3 h-3" />
                  <span>Uncertain (&lt; 40%)</span>
                </span>
              ) : (
                <span
                  className="text-xs font-medium px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 flex items-center gap-1"
                  role="status"
                >
                  <CheckCircle2 className="w-3 h-3" />
                  <span>Confident match</span>
                </span>
              )}
            </div>

            {prediction.inference_time_ms && (
              <div
                className="px-2.5 py-1 rounded-[8px] bg-black/5 dark:bg-white/5 border border-subtle text-xs font-mono flex items-center gap-1.5 text-secondary"
                title="Forward pass latency"
              >
                <Clock className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
                <span className="tabular-nums font-semibold text-primary">
                  {prediction.inference_time_ms} ms
                </span>
              </div>
            )}
          </div>

          {/* Dish Headline (24px size, 600 weight) */}
          <div>
            <h2 className="text-2xl font-semibold text-primary tracking-tight capitalize m-0">
              {prediction.predicted_class}
            </h2>
            <p className="text-xs text-muted font-mono mt-0.5">
              Softmax probability: {prediction.confidence_percentage}
            </p>
          </div>

          {/* Horizontal Confidence Meter with 40% Threshold Tick */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-mono text-secondary">
              <span>Confidence</span>
              <span className="tabular-nums font-semibold text-primary">
                {prediction.confidence_percentage}
              </span>
            </div>

            <div className="relative w-full h-3 rounded-full bg-black/10 dark:bg-white/5 overflow-hidden">
              {/* Fill Bar */}
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  isLowConfidence ? 'bg-amber-500' : 'bg-indigo-600'
                }`}
                style={{ width: `${Math.max(2, confidencePct)}%` }}
              />
            </div>

            {/* 40% Threshold Marker Tick */}
            <div className="relative w-full flex items-center justify-between text-xs font-mono text-muted pt-0.5">
              <span>0%</span>
              <span className="absolute left-[40%] -translate-x-1/2 flex items-center gap-0.5 text-amber-600 dark:text-amber-400 font-semibold">
                ▲ 40% guardrail
              </span>
              <span>100%</span>
            </div>
          </div>

          {/* Uncertainty Warning Panel (Only when low confidence) */}
          {isLowConfidence && (
            <div
              role="alert"
              className="p-3.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:text-amber-200 text-xs space-y-1"
            >
              <div className="font-semibold flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                <span>Low confidence prediction</span>
              </div>
              <p className="leading-relaxed m-0 text-secondary">
                The model confidence is below the 40% threshold. Nutritional estimates are suppressed to prevent inaccurate information.
              </p>
            </div>
          )}

          {/* Calorie Card (Shown only when returned by backend) */}
          {prediction.calorie_info && !isLowConfidence && (
            <div className="p-4 rounded-xl bg-indigo-500/5 dark:bg-indigo-500/10 border border-indigo-500/20 flex items-start gap-3.5">
              <div className="w-9 h-9 rounded-lg bg-indigo-600 text-white flex items-center justify-center shrink-0">
                <Flame className="w-5 h-5" />
              </div>
              <div className="space-y-0.5 min-w-0">
                <div className="text-xs font-mono uppercase text-muted">
                  Estimated Calories
                </div>
                <div className="text-xl font-bold text-primary tabular-nums">
                  ~{prediction.calorie_info.calories} kcal
                </div>
                <div className="text-xs text-secondary">
                  Per typical serving: {prediction.calorie_info.serving}. Energy estimates are rough guidelines based on standard recipes.
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Top-5 Ranked Classes */}
        <div className="surface-card p-6 rounded-xl space-y-3.5 border border-subtle shadow-sm">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-muted">
              Top-5 Predictions
            </h3>
            <span className="text-xs font-mono text-muted">
              {prediction.inference_mode}
            </span>
          </div>

          <div className="space-y-2.5">
            {prediction.top_predictions.map((item) => {
              const barWidth = Math.max(2, item.confidence * 100);
              const isTop = item.rank === 1;

              return (
                <div key={item.rank} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-4 text-muted font-mono font-semibold text-xs">
                        #{item.rank}
                      </span>
                      <span
                        className={`truncate capitalize ${
                          isTop ? 'font-semibold text-primary' : 'text-secondary'
                        }`}
                      >
                        {item.class_name}
                      </span>
                    </div>
                    <span className="text-muted font-mono tabular-nums shrink-0 ml-2">
                      {item.percentage}
                    </span>
                  </div>

                  <div className="w-full h-1.5 rounded-full bg-black/5 dark:bg-white/5 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        isTop ? 'bg-indigo-600' : 'bg-secondary/40'
                      }`}
                      style={{ width: `${barWidth}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Supported Dishes Disclosure List */}
        {allClasses.length > 0 && (
          <div className="surface-card rounded-xl border border-subtle overflow-hidden">
            <button
              onClick={() => setShowCatalog((prev) => !prev)}
              className="w-full px-4 py-3 flex items-center justify-between text-xs font-medium text-secondary hover:text-primary transition-colors cursor-pointer"
              type="button"
            >
              <div className="flex items-center gap-2">
                <Utensils className="w-3.5 h-3.5 text-indigo-500" />
                <span>Supported dishes ({allClasses.length} categories)</span>
              </div>
              <ChevronDown
                className={`w-4 h-4 transition-transform ${showCatalog ? 'rotate-180' : ''}`}
              />
            </button>

            {showCatalog && (
              <div className="p-4 border-t border-subtle space-y-3 bg-black/[0.015] dark:bg-white/[0.015]">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={catalogQuery}
                    onChange={(e) => setCatalogQuery(e.target.value)}
                    placeholder="Search supported dishes..."
                    className="w-full pl-9 pr-3 py-1.5 rounded-[8px] border border-subtle bg-[var(--bg-surface)] text-xs text-primary placeholder:text-muted focus:outline-none focus:border-indigo-600"
                  />
                </div>

                <div className="max-h-48 overflow-y-auto divide-y divide-subtle/50 text-xs">
                  {filteredClasses.length > 0 ? (
                    filteredClasses.map((name) => (
                      <div key={name} className="py-1.5 px-1 text-secondary capitalize">
                        {name}
                      </div>
                    ))
                  ) : (
                    <div className="py-3 text-center text-muted">
                      No matching dishes found.
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  /* -------------------------------------------------------------------------
     STATE 3: Empty State (Clean, exact copy, no fake mini cards)
     ------------------------------------------------------------------------- */
  return (
    <div className="surface-card p-8 sm:p-10 rounded-xl text-center space-y-4 flex flex-col items-center justify-center h-full min-h-[380px] border border-subtle">
      <div className="w-12 h-12 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-600 dark:text-indigo-400">
        <Sparkles className="w-6 h-6" />
      </div>

      <div className="space-y-1 max-w-sm">
        <h3 className="text-base font-semibold text-primary">
          No photo analyzed yet
        </h3>
        <p className="text-xs text-secondary leading-relaxed">
          Results appear here after you analyze a photo.
        </p>
      </div>
    </div>
  );
};

export default PredictionResults;
