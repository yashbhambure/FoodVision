'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Flame,
  ShieldAlert,
  BarChart2,
  Sparkles,
  Info,
  AlertTriangle,
  Utensils,
  BookOpen,
} from 'lucide-react';
import type { PredictionResponse } from '@/types';
import { PatternExplainer } from '../explainer/PatternExplainer';



interface PredictionPanelProps {

  prediction: PredictionResponse | null;

  isAnalyzing: boolean;

  error: string | null;

  imageFile?: File | null;

  previewUrl?: string | null;

}



export const PredictionPanel: React.FC<PredictionPanelProps> = ({

  prediction,

  isAnalyzing,

  error,

  imageFile,

  previewUrl,

}) => {

  const [activeSegment, setActiveSegment] = useState<'prediction' | 'why'>('prediction');




  if (isAnalyzing) {

    return (

      <div className="app-panel p-6 flex flex-col items-center justify-center min-h-[350px] sm:min-h-[360px] text-center">

        <div className="relative flex h-20 w-20 items-center justify-center">

          <div className="absolute inset-0 rounded-full border-2 border-[var(--accent-cyan)]/20 border-t-[var(--accent-cyan)] animate-spin" />

          <div className="absolute inset-2 rounded-full border-2 border-[var(--accent-purple)]/20 border-b-[var(--accent-purple)] animate-spin [animation-duration:1.5s]" />

          <Sparkles className="h-6 w-6 text-[var(--accent-cyan)] animate-pulse" />

        </div>

        <h4 className="mt-4 text-base font-semibold text-[var(--color-text)] tracking-wider font-mono">

          FORWARD PASS IN PROGRESS

        </h4>

        <p className="mt-1 text-xs text-[var(--color-text-3)] font-mono max-w-xs">

          Computing 27.89M parameters across 4 ConvNeXt stages with ImageNet standardization...

        </p>

      </div>

    );

  }



  if (error) {

    return (

      <div className="app-panel p-6 flex flex-col items-center justify-center min-h-[350px] sm:min-h-[360px] text-center border-rose-500/40 bg-rose-500/5">

        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-500/20 text-rose-400 mb-3">

          <ShieldAlert className="h-7 w-7" />

        </div>

        <h4 className="text-base font-semibold text-rose-400 font-mono">DIAGNOSTIC ALERT</h4>

        <p className="mt-2 text-xs text-[var(--color-text-2)] max-w-sm">{error}</p>

      </div>

    );

  }



  if (!prediction) {

    return (

      <div className="flex flex-col gap-5 h-full justify-between">
        <div className="app-panel p-5 sm:p-6 flex-1 flex flex-col items-center justify-center min-h-[350px] sm:min-h-[360px] text-center relative overflow-hidden">

          <div className="corner-bracket corner-tl" />

          <div className="corner-bracket corner-tr" />

          <div className="corner-bracket corner-bl" />

          <div className="corner-bracket corner-br" />



          <div className="relative mx-auto flex h-20 w-20 items-center justify-center rounded-2xl bg-[var(--color-surface-2)] text-[var(--color-text-3)] mb-4 border border-[var(--color-line)] shadow-[0_0_25px_rgba(0,240,255,0.12)]">

            <span className="absolute inset-0 rounded-2xl border border-[var(--accent-cyan)]/30 animate-ping opacity-25" />

            <BarChart2 className="h-9 w-9 text-[var(--accent-cyan)] animate-pulse" />

          </div>



          <div className="flex items-center gap-2 mb-2">

            <span className="badge-tag badge-cyan">DIAGNOSTICS STANDBY</span>

            <span className="badge-tag badge-purple">ENGINE ARMED</span>

          </div>



          <h3 className="text-xl font-semibold text-[var(--color-text)] tracking-tight">

            Awaiting Specimen Acquisition

          </h3>

          <p className="mt-2 text-xs text-[var(--color-text-2)] max-w-md mx-auto leading-relaxed">

            Select any dish preset on the left or upload a food photo to inspect prediction probabilities, reliability information, and nutritional estimates.

          </p>



          <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-2.5 w-full max-w-lg text-xs">

            <div className="rounded-xl bg-[var(--color-surface-1)] p-3 border border-[var(--color-line)] text-center">

              <span className="text-xs text-[var(--color-text-3)] font-medium block">BACKBONE</span>

              <span className="font-semibold text-[var(--color-text)] mt-0.5 block">ConvNeXt</span>

            </div>

            <div className="rounded-xl bg-[var(--color-surface-1)] p-3 border border-[var(--color-line)] text-center">

              <span className="text-xs text-[var(--color-text-3)] font-medium block">COVERAGE</span>

              <span className="font-semibold text-[var(--accent-cyan)] mt-0.5 block">101 Dishes</span>

            </div>

            <div className="rounded-xl bg-[var(--color-surface-1)] p-3 border border-[var(--color-line)] text-center">

              <span className="text-xs text-[var(--color-text-3)] font-medium block">GUARDRAIL</span>

              <span className="font-semibold text-amber-400 mt-0.5 block">40% Floor</span>

            </div>

            <div className="rounded-xl bg-[var(--color-surface-1)] p-3 border border-[var(--color-line)] text-center">

              <span className="text-xs text-[var(--color-text-3)] font-medium block">TOP-1 ACC</span>

              <span className="font-semibold text-[var(--accent-emerald)] mt-0.5 block">89.77%</span>

            </div>

          </div>

        </div>

      </div>

    );

  }



  const isLowConf = prediction.is_low_confidence || prediction.confidence < 0.4;

  const isUnfamiliar = Boolean(prediction.unfamiliar?.is_unfamiliar);

  const isTaughtMatch = Boolean(prediction.matched_taught_dish);



  return (

    <div className="flex flex-col gap-4">

      {/* Result Card with Segmented Control */}
      <div className="app-panel p-5 sm:p-6 relative overflow-hidden">

        <div className="corner-bracket corner-tl" />

        <div className="corner-bracket corner-tr" />

        <div className="corner-bracket corner-bl" />

        <div className="corner-bracket corner-br" />



        {/* Top Header: Segmented Control [ Prediction | Why this result ] */}

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--color-line)] pb-3.5 mb-4">

          <div className="flex items-center gap-2">

            <span className="badge-tag badge-cyan">SPECIMEN CLASSIFIED</span>

            <span className="text-xs font-mono text-[var(--color-text-3)]">

              {prediction.inference_time_ms.toFixed(1)}ms

            </span>

          </div>



          {/* Segmented Control with >= 44px touch targets */}
          <div
            role="tablist"
            aria-label="Prediction analysis views"
            className="inline-flex rounded-xl p-1 bg-[var(--color-surface-2)] border border-[var(--color-line)] self-start sm:self-auto"
          >
            <button
              id="tab-prediction"
              role="tab"
              aria-selected={activeSegment === 'prediction'}
              aria-controls="panel-prediction"
              type="button"
              onClick={() => setActiveSegment('prediction')}
              className={`min-h-[44px] flex-1 sm:flex-initial min-w-[110px] sm:min-w-[120px] px-3.5 sm:px-4 py-2 rounded-lg text-xs font-mono font-medium transition-all text-center cursor-pointer ${
                activeSegment === 'prediction'
                  ? 'bg-[var(--accent-cyan-dim)] text-[var(--accent-cyan)] border border-[var(--accent-cyan)]/40 shadow-sm'
                  : 'text-[var(--color-text-2)] hover:text-[var(--color-text)]'
              }`}
            >
              Prediction
            </button>

            <button
              id="tab-why"
              role="tab"
              aria-selected={activeSegment === 'why'}
              aria-controls="panel-why"
              type="button"
              onClick={() => setActiveSegment('why')}
              className={`min-h-[44px] flex-1 sm:flex-initial min-w-[120px] sm:min-w-[140px] px-3.5 sm:px-4 py-2 rounded-lg text-xs font-mono font-medium transition-all text-center cursor-pointer ${
                activeSegment === 'why'
                  ? 'bg-[var(--accent-purple-dim)] text-[var(--accent-purple)] border border-[var(--accent-purple)]/40 shadow-sm'
                  : 'text-[var(--color-text-2)] hover:text-[var(--color-text)]'
              }`}
            >
              Why this result
            </button>
          </div>

        </div>



        {/* SEGMENT 1: PREDICTION VIEW */}
        {activeSegment === 'prediction' && (
          <div
            id="panel-prediction"
            role="tabpanel"
            aria-labelledby="tab-prediction"
            className="space-y-5"
          >

            {/* Taught Dish Match Banner: Show BOTH Candidates */}

            {isTaughtMatch && prediction.matched_taught_dish && (

              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4">

                <div className="flex items-start gap-3">

                  <div className="p-2 rounded-lg bg-emerald-500/20 text-emerald-400 shrink-0">

                    <Utensils className="h-5 w-5" />

                  </div>

                  <div className="flex-1">

                    <div className="flex items-center gap-2">

                      <span className="text-xs font-mono font-semibold uppercase tracking-wider text-emerald-400">

                        Custom Dish Match

                      </span>

                      <span className="text-xs font-mono px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300">

                        Cosine Sim: {(prediction.matched_taught_dish.similarity * 100).toFixed(1)}%

                      </span>

                    </div>

                    <h3 className="text-lg font-semibold text-[var(--color-text)] mt-1">

                      {prediction.matched_taught_dish.name}

                    </h3>

                    <p className="text-xs text-[var(--color-text-2)] mt-1">
                      Matched custom dish prototype (margin: +{(prediction.matched_taught_dish.margin * 100).toFixed(1)}% vs runner-up).
                    </p>

                    {/* View Recipe & Ingredients Link */}
                    <div className="mt-3.5 pt-3 border-t border-emerald-500/20 flex flex-wrap items-center justify-between gap-2">
                      <Link
                        href={`/dishes?viewRecipe=${encodeURIComponent(prediction.matched_taught_dish.dish_id)}`}
                        className="min-h-[44px] min-w-[44px] inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-xs font-mono font-semibold hover:bg-emerald-500/30 transition-all shadow-xs"
                      >
                        <BookOpen className="h-4 w-4 text-emerald-400" />
                        <span>View Saved Recipe & Ingredients</span>
                      </Link>

                      {prediction.matched_taught_dish.estimated_calories && (
                        <span className="text-xs font-mono text-emerald-300/80">
                          ~{prediction.matched_taught_dish.estimated_calories} kcal ({prediction.matched_taught_dish.calories_label || 'your estimate'})
                        </span>
                      )}
                    </div>

                    {/* Show model's best known guess */}
                    {prediction.best_known_guess && (
                      <div className="mt-3 pt-3 border-t border-emerald-500/20 flex items-center justify-between text-xs">
                        <span className="text-[var(--color-text-3)] font-mono">
                          Model&apos;s best known guess:
                        </span>
                        <span className="font-semibold text-[var(--color-text)]">
                          {prediction.best_known_guess.class_name} ({prediction.best_known_guess.percentage})
                        </span>
                      </div>
                    )}

                  </div>

                </div>

              </div>

            )}



            {/* Main Headline Prediction */}

            <div>

              <div className="flex items-start justify-between gap-4">

                <div>

                  <span className="text-xs font-mono text-[var(--color-text-3)] uppercase tracking-wider">

                    {isTaughtMatch ? 'Standard Classification' : 'Identified Dish'}

                  </span>

                  <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--color-text)] mt-1">

                    {prediction.predicted_class}

                  </h2>

                </div>



                <div className="text-right">

                  <span className="text-xs font-mono text-[var(--color-text-3)] block uppercase">Confidence</span>

                  <span

                    className={`text-2xl sm:text-3xl font-mono font-semibold tracking-tight ${

                      isLowConf ? 'text-amber-400' : 'text-[var(--accent-cyan)]'

                    }`}

                  >

                    {prediction.confidence_percentage}

                  </span>

                </div>

              </div>



              {/* Quiet Reliability Line from API */}

              {prediction.reliability?.display_string && (

                <div className="mt-2 flex items-center gap-2 text-xs text-[var(--color-text-3)] font-mono">

                  <Info className="h-3.5 w-3.5 text-[var(--accent-cyan)] shrink-0" />

                  <span>{prediction.reliability.display_string}</span>

                </div>

              )}

            </div>



            {/* Calm Unfamiliar Notice */}

            {isUnfamiliar && (

              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 flex items-start gap-3">

                <AlertTriangle className="h-5 w-5 text-amber-400 shrink-0 mt-0.5" />

                <div className="text-xs text-[var(--color-text-2)] leading-relaxed">

                  <span className="font-semibold text-amber-300 font-mono block mb-0.5">

                    Unfamiliar Specimen Notice

                  </span>

                  {prediction.unfamiliar?.message ||

                    'This photo has visual characteristics unlike typical Food-101 dishes. Predictions may be unreliable.'}

                </div>

              </div>

            )}



            {/* Confidence Bar Meter */}

            <div>

              <div className="flex items-center justify-between text-xs font-mono text-[var(--color-text-3)] mb-1.5">

                <span>Confidence Gauge</span>

                <span>{prediction.confidence_percentage}</span>

              </div>

              <div className="h-2.5 w-full rounded-full bg-[var(--color-surface-2)] overflow-hidden p-0.5 border border-[var(--color-line)]">

                <div

                  className={`h-full rounded-full transition-all duration-700 ${

                    isLowConf

                      ? 'bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.5)]'

                      : 'bg-gradient-to-r from-[var(--accent-cyan)] to-[var(--accent-purple)] shadow-[0_0_12px_rgba(0,240,255,0.4)]'

                  }`}

                  style={{ width: `${Math.min(100, Math.max(5, prediction.confidence * 100))}%` }}

                />

              </div>

            </div>



            {/* Top-5 Predictions Strip */}

            {prediction.top_predictions && prediction.top_predictions.length > 0 && (

              <div>

                <h4 className="text-xs font-mono uppercase tracking-wider text-[var(--color-text-3)] mb-2.5">

                  Top-5 Candidate Rankings

                </h4>

                <div className="space-y-2">

                  {prediction.top_predictions.map((item, idx) => (

                    <div

                      key={item.class_name}

                      className="flex items-center justify-between py-2 px-3 rounded-lg bg-[var(--color-surface-1)] border border-[var(--color-line)] text-xs"

                    >

                      <div className="flex items-center gap-2.5">

                        <span className="font-mono text-xs text-[var(--color-text-3)] w-5 shrink-0 text-left">

                          0{idx + 1}

                        </span>

                        <span className="font-medium text-[var(--color-text)] truncate max-w-[130px] sm:max-w-[200px]">

                          {item.class_name}

                        </span>

                      </div>

                      <div className="flex items-center gap-3">

                        <div className="w-16 sm:w-28 h-1.5 rounded-full bg-[var(--color-surface-2)] overflow-hidden shrink-0">

                          <div

                            className="h-full rounded-full bg-[var(--accent-cyan)]"

                            style={{ width: item.percentage }}

                          />

                        </div>

                        <span className="font-mono text-[var(--color-text-2)] w-12 text-right">

                          {item.percentage}

                        </span>

                      </div>

                    </div>

                  ))}

                </div>

              </div>

            )}



            {/* Nutritional & Energy Estimates */}
            {prediction.calorie_info && (
              <div className="p-3.5 sm:p-4 rounded-xl bg-[var(--color-surface-1)] border border-[var(--color-line)] flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-amber-500/10 text-amber-400">
                    <Flame className="h-4 w-4" />
                  </div>
                  <div>
                    <span className="text-xs font-mono text-[var(--color-text-3)] block uppercase">
                      Estimated Energy ({prediction.calorie_info.serving || 'Standard Serving'})
                    </span>
                    <span className="text-base font-semibold text-[var(--color-text)]">
                      {prediction.calorie_info.calories} kcal
                    </span>
                  </div>
                </div>
                <span className="text-xs text-[var(--color-text-3)] font-mono max-w-[180px] text-right">
                  {prediction.calorie_info.disclaimer}
                </span>
              </div>
            )}

          </div>

        )}



        {/* SEGMENT 2: WHY THIS RESULT (PATTERN EXPLAINER) */}
        {activeSegment === 'why' && (
          <div
            id="panel-why"
            role="tabpanel"
            aria-labelledby="tab-why"
            className="space-y-4"
          >
            <PatternExplainer
              imageFile={imageFile || null}
              previewUrl={previewUrl || null}
              prediction={prediction}
              compact={true}
            />
          </div>
        )}

      </div>

    </div>

  );

};

