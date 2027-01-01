'use client';

import { scheduleRequest } from '@/services/scheduleRequest';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Apple,
  AlertTriangle,
  Info,
  RefreshCw,
  Scale,
  BookOpen,
} from 'lucide-react';
import { estimateNutrition } from '@/services/api';
import type {
  NutritionEstimateResponse,
  PredictionResponse,
  ServingSize,
} from '@/types';
import { ServingSelector } from './ServingSelector';
import { MacroBar } from './MacroBar';
import { NutritionBreakdown } from './NutritionBreakdown';
import { MicronutrientPanel } from './MicronutrientPanel';
import { NutritionSourceDetails } from './NutritionSourceDetails';

interface NutritionSectionProps {
  prediction?: PredictionResponse | null;
  isAnalyzing?: boolean;
}

export const NutritionSection: React.FC<NutritionSectionProps> = ({
  prediction,
  isAnalyzing = false,
}) => {
  const [data, setData] = useState<NutritionEstimateResponse | null>(null);
  const [status, setStatus] = useState<
    'idle' | 'loading' | 'success' | 'unsupported' | 'error'
  >('idle');
  const [isUpdating, setIsUpdating] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [selectedServing, setSelectedServing] = useState<ServingSize>('medium');
  const [customWeight, setCustomWeight] = useState<number>(150);

  // Request race-condition / stale response guard
  const requestSequenceRef = useRef<number>(0);
  const activeFoodKeyRef = useRef<string | null>(null);

  const rawFoodKey = prediction?.raw_class || null;

  // Fetch nutrition estimate from backend service
  const fetchEstimate = useCallback(
    async (
      foodKey: string,
      serving: ServingSize,
      customG?: number,
      isPortionUpdate: boolean = false
    ) => {
      const seq = ++requestSequenceRef.current;

      if (isPortionUpdate) {
        setIsUpdating(true);
      } else {
        setStatus('loading');
        setErrorMessage(null);
      }

      try {
        const res = await estimateNutrition({
          food_key: foodKey,
          serving_size: serving,
          custom_weight_g: serving === 'custom' ? (customG || 150) : undefined,
        });

        // Guard against stale response
        if (seq !== requestSequenceRef.current) return;

        setData(res);
        setStatus('success');
        setErrorMessage(null);
      } catch (err: unknown) {
        if (seq !== requestSequenceRef.current) return;

        const errMsg = err instanceof Error ? err.message : String(err);

        // Check if 404 / unsupported food
        if (errMsg.includes('404') || errMsg.includes('not found') || errMsg.includes('Not Found')) {
          setStatus('unsupported');
          setData(null);
        } else {
          setStatus('error');
          setErrorMessage(errMsg || 'Failed to estimate nutritional values.');
        }
      } finally {
        if (seq === requestSequenceRef.current) {
          setIsUpdating(false);
        }
      }
    },
    []
  );

  // When prediction changes, reset and trigger new estimate if dish is identified
  useEffect(() => scheduleRequest(() => {
    if (isAnalyzing) {
      // Classification in progress
      setStatus('loading');
      return;
    }

    if (!rawFoodKey) {
      // No prediction available yet
      setData(null);
      setStatus('idle');
      activeFoodKeyRef.current = null;
      return;
    }

    // New dish identified
    if (activeFoodKeyRef.current !== rawFoodKey) {
      activeFoodKeyRef.current = rawFoodKey;
      setSelectedServing('medium');
      fetchEstimate(rawFoodKey, 'medium', undefined, false);
    }
  }), [rawFoodKey, isAnalyzing, fetchEstimate]);

  // Handle user serving selection change
  const handleServingChange = (newServing: ServingSize, newCustomWeight?: number) => {
    if (!rawFoodKey) return;
    setSelectedServing(newServing);
    if (newCustomWeight) {
      setCustomWeight(newCustomWeight);
    }
    fetchEstimate(rawFoodKey, newServing, newCustomWeight || customWeight, true);
  };

  return (
    <section aria-labelledby="smart-nutrition-title" className="w-full">
      <div className="app-panel p-5 sm:p-6 relative overflow-hidden space-y-6">
        {/* Corner Cyber Brackets */}
        <div className="corner-bracket corner-tl" />
        <div className="corner-bracket corner-tr" />
        <div className="corner-bracket corner-bl" />
        <div className="corner-bracket corner-br" />

        {/* Section Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--color-line)] pb-4">
          <div className="min-w-0 flex items-start gap-2.5">
            <div className="shrink-0 p-2 rounded-xl bg-amber-500/10 text-amber-400 border border-amber-500/30">
              <Apple className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 id="smart-nutrition-title" className="text-lg font-semibold text-[var(--color-text)] tracking-tight">
                  Smart Nutrition Intelligence
                </h3>
                <span className="badge-tag badge-amber max-w-full whitespace-normal font-mono text-[11px]">
                  VERIFIED LABORATORY REFERENCE
                </span>
                {status === 'success' && data && (
                  <span className="badge-tag badge-cyan max-w-full whitespace-normal font-mono text-[11px]">
                    {data.serving_label}
                  </span>
                )}
                {isUpdating && (
                  <span className="badge-tag badge-purple font-mono text-[11px] inline-flex items-center gap-1 animate-pulse">
                    <RefreshCw className="h-3 w-3 animate-spin" />
                    Updating Portion...
                  </span>
                )}
              </div>
              <p className="text-xs text-[var(--color-text-2)] mt-0.5">
                Deterministic nutritional calculations from USDA FoodData Central & ICMR-NIN verified reference assays.
              </p>
            </div>
          </div>

          {/* Reference Attribution Pill */}
          {status === 'success' && data && (
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-mono bg-[var(--color-surface-2)] border border-[var(--color-line)] text-[var(--color-text-2)] self-start sm:self-auto">
              <BookOpen className="h-3.5 w-3.5 text-[var(--accent-cyan)]" />
              <span>{data.provenance.source_name}</span>
            </div>
          )}
        </div>

        {/* Prominent Optical Disclaimer */}
        <div className="p-3.5 sm:p-4 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] flex items-start gap-3">
          <Info className="h-4 w-4 text-[var(--accent-cyan)] shrink-0 mt-0.5" />
          <p className="text-xs text-[var(--color-text-2)] leading-relaxed">
            <strong className="text-[var(--color-text)] font-medium">Reference-Based Estimation:</strong>{' '}
            Nutritional metrics are calculated by scaling laboratory reference assays to the selected portion weight.
            Optical recognition classifies dish category only; a photograph cannot weigh physical food, measure dissolved sodium, or detect hidden cooking oils.
          </p>
        </div>

        {/* State 1: Idle (Awaiting Prediction) */}
        {status === 'idle' && (
          <div className="p-8 text-center rounded-2xl bg-[var(--color-surface-1)] border border-[var(--color-line)] space-y-2">
            <Scale className="h-8 w-8 text-[var(--color-text-3)] mx-auto opacity-50" />
            <h4 className="text-sm font-semibold text-[var(--color-text-2)]">
              Awaiting Food Recognition
            </h4>
            <p className="text-xs text-[var(--color-text-3)] max-w-md mx-auto">
              Identify a dish using the specimen scanner above to unlock verified macronutrient profiles, micronutrient assays, and custom portion sizing.
            </p>
          </div>
        )}

        {/* State 2: Loading State */}
        {status === 'loading' && (
          <div className="p-8 text-center rounded-2xl bg-[var(--color-surface-1)] border border-[var(--color-line)] space-y-3">
            <div className="relative flex h-14 w-14 items-center justify-center mx-auto">
              <div className="absolute inset-0 rounded-full border-2 border-amber-400/20 border-t-amber-400 animate-spin" />
              <Apple className="h-5 w-5 text-amber-400" />
            </div>
            <h4 className="text-sm font-semibold text-[var(--color-text)] font-mono">
              RETRIEVING NUTRITIONAL REFERENCE ASSAYS
            </h4>
            <p className="text-xs text-[var(--color-text-3)] font-mono">
              Matching verified FoodData Central laboratory profiles...
            </p>
          </div>
        )}

        {/* State 3: Unsupported Food Notice (Graceful Degradation) */}
        {status === 'unsupported' && (
          <div className="p-6 rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface-1)] space-y-3">
            <div className="flex items-center gap-2 text-amber-400 font-mono text-xs font-semibold">
              <Info className="h-4 w-4 shrink-0" />
              <span>NUTRITIONAL REFERENCE DATABASE STATUS</span>
            </div>
            <p className="text-xs text-[var(--color-text-2)] leading-relaxed">
              Nutritional assays for <strong className="text-[var(--color-text)]">&ldquo;{prediction?.predicted_class || rawFoodKey}&rdquo;</strong> are currently awaiting laboratory verification.
              To preserve scientific integrity, FoodVision AI never fabricates mock or guessed nutritional numbers.
            </p>
            <div className="p-3 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-line)] text-xs text-[var(--color-text-3)] font-mono">
              <span className="text-[var(--color-text-2)] font-semibold block mb-1">
                Currently Verified Reference Dishes (12):
              </span>
              <span>
                Cheese Pizza, Apple Pie, French Fries, Hamburger, Caesar Salad, Beef Steak, Sushi (California Roll), Chicken Curry, Vanilla Ice Cream, Samosa, Falafel, Edamame.
              </span>
            </div>
          </div>
        )}

        {/* State 4: Error State */}
        {status === 'error' && (
          <div className="p-5 rounded-2xl border border-rose-500/40 bg-rose-500/5 space-y-3">
            <div className="flex items-center gap-2.5 text-rose-400 font-mono text-xs font-semibold">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>NUTRITION SERVICE ERROR</span>
            </div>
            <p className="text-xs text-[var(--color-text-2)]">{errorMessage}</p>
            <button
              type="button"
              onClick={() => rawFoodKey && fetchEstimate(rawFoodKey, selectedServing, customWeight, false)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-mono font-medium min-h-[44px] bg-rose-500/20 text-rose-300 border border-rose-500/30 hover:bg-rose-500/30 cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Retry Nutrition Retrieval</span>
            </button>
          </div>
        )}

        {/* State 5: Active Verified Nutrition Dashboard */}
        {status === 'success' && data && (
          <div className="space-y-6">
            {/* 1. Serving Selector Controls */}
            <div className="p-4 rounded-xl bg-[var(--color-surface-1)] border border-[var(--color-line)]">
              <ServingSelector
                servingAssumptions={
                  data.serving_assumptions || {
                    standard_unit: 'portion',
                    weights_g: {
                      small: Math.round(data.serving_weight_g * 0.7),
                      medium: data.serving_weight_g,
                      large: Math.round(data.serving_weight_g * 1.4),
                    },
                    density_notes: data.limitations.regional_notes,
                  }
                }
                currentServing={selectedServing}
                currentWeight={data.serving_weight_g}
                onSelectServing={handleServingChange}
                isLoading={isUpdating}
              />
            </div>

            {/* 2. Macro Breakdown Cards */}
            <NutritionBreakdown
              nutrientsPerServing={data.nutrients_per_serving}
              nutrientsPer100g={data.nutrients_per_100g}
              portionWeightG={data.serving_weight_g}
              servingLabel={data.serving_label}
            />

            {/* 3. Proportional Macro Energy Bar */}
            <div className="p-4 rounded-xl bg-[var(--color-surface-1)] border border-[var(--color-line)]">
              <MacroBar
                nutrients={data.nutrients_per_serving}
                portionWeightG={data.serving_weight_g}
              />
            </div>

            {/* 4. Verified Micronutrient & Mineral Panel */}
            <MicronutrientPanel
              nutrients={data.nutrients_per_serving}
              portionWeightG={data.serving_weight_g}
            />

            {/* 5. Scientific Citation & Source Details */}
            <NutritionSourceDetails
              displayName={data.display_name}
              referenceDescription={data.reference_description}
              preparationType={data.preparation_type}
              foodId={data.food_id}
              provenance={data.provenance}
              limitations={data.limitations}
              disclaimer={data.disclaimer}
            />
          </div>
        )}
      </div>
    </section>
  );
};
