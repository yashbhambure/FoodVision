'use client';

import React from 'react';
import { Activity, CheckCircle, HelpCircle } from 'lucide-react';
import type { NutritionSummary as NutritionSummaryType, ServingAssumptions } from '@/types/discovery';

interface NutritionSummaryProps {
  nutrition?: NutritionSummaryType | null;
  serving?: ServingAssumptions | null;
  provenance?: string;
  className?: string;
}

export const NutritionSummary: React.FC<NutritionSummaryProps> = ({
  nutrition,
  serving,
  provenance = 'estimated_reference_match',
  className = '',
}) => {
  if (!nutrition) {
    return (
      <div className={`rounded-xl border border-[var(--card-border)] bg-[var(--color-surface-2)] p-4 text-xs text-[var(--color-text-3)] italic ${className}`}>
        Nutritional profile unavailable for this dish reference.
      </div>
    );
  }

  const isUsda = provenance === 'verified_usda_match';

  return (
    <div
      className={`rounded-xl border border-[var(--card-border)] bg-[var(--color-surface-2)] p-4 space-y-3 ${className}`}
      aria-label="Nutritional Breakdown"
    >
      <div className="flex items-center justify-between gap-2 border-b border-[var(--card-border)] pb-2">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--color-text-2)] font-mono">
          <Activity className="w-4 h-4 text-[var(--accent-cyan)]" />
          <span>Nutritional Profile</span>
        </div>

        {/* Provenance Badge */}
        {isUsda ? (
          <span
            className="inline-flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
            title="Nutritional values cross-referenced and verified against USDA FoodData Central"
          >
            <CheckCircle className="w-3 h-3" />
            <span>USDA Verified</span>
          </span>
        ) : (
          <span
            className="inline-flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20"
            title="Nutritional values derived from reference catalog estimates"
          >
            <HelpCircle className="w-3 h-3" />
            <span>Estimated Reference</span>
          </span>
        )}
      </div>

      {serving && (serving.standard_portion_desc || serving.portion_weight_g) && (
        <div className="text-xs text-[var(--color-text-3)] font-mono">
          <span>Serving Basis: </span>
          <span className="font-semibold text-[var(--color-text)]">
            {serving.standard_portion_desc || 'Standard portion'}
          </span>
          {serving.portion_weight_g && <span> ({serving.portion_weight_g}g)</span>}
        </div>
      )}

      {/* Macronutrient Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-1">
        <div className="rounded-lg bg-[var(--color-surface-1)] p-2.5 border border-[var(--card-border)]">
          <span className="text-[10px] font-mono uppercase text-[var(--color-text-3)] block">Calories</span>
          <div className="text-base font-bold text-[var(--color-text)] font-mono">
            {nutrition.calories_kcal !== null && nutrition.calories_kcal !== undefined
              ? `${Math.round(nutrition.calories_kcal)} kcal`
              : '—'}
          </div>
        </div>

        <div className="rounded-lg bg-[var(--color-surface-1)] p-2.5 border border-[var(--card-border)]">
          <span className="text-[10px] font-mono uppercase text-[var(--color-text-3)] block">Protein</span>
          <div className="text-base font-bold text-emerald-400 font-mono">
            {nutrition.protein_g !== null && nutrition.protein_g !== undefined
              ? `${nutrition.protein_g.toFixed(1)}g`
              : '—'}
          </div>
        </div>

        <div className="rounded-lg bg-[var(--color-surface-1)] p-2.5 border border-[var(--card-border)]">
          <span className="text-[10px] font-mono uppercase text-[var(--color-text-3)] block">Carbs</span>
          <div className="text-base font-bold text-amber-400 font-mono">
            {nutrition.carbohydrates_g !== null && nutrition.carbohydrates_g !== undefined
              ? `${nutrition.carbohydrates_g.toFixed(1)}g`
              : '—'}
          </div>
        </div>

        <div className="rounded-lg bg-[var(--color-surface-1)] p-2.5 border border-[var(--card-border)]">
          <span className="text-[10px] font-mono uppercase text-[var(--color-text-3)] block">Fat</span>
          <div className="text-base font-bold text-rose-400 font-mono">
            {nutrition.fat_g !== null && nutrition.fat_g !== undefined
              ? `${nutrition.fat_g.toFixed(1)}g`
              : '—'}
          </div>
        </div>

        <div className="rounded-lg bg-[var(--color-surface-1)] p-2.5 border border-[var(--card-border)]">
          <span className="text-[10px] font-mono uppercase text-[var(--color-text-3)] block">Fiber</span>
          <div className="text-base font-bold text-teal-400 font-mono">
            {nutrition.fiber_g !== null && nutrition.fiber_g !== undefined
              ? `${nutrition.fiber_g.toFixed(1)}g`
              : '—'}
          </div>
        </div>

        <div className="rounded-lg bg-[var(--color-surface-1)] p-2.5 border border-[var(--card-border)]">
          <span className="text-[10px] font-mono uppercase text-[var(--color-text-3)] block">Sodium</span>
          <div className="text-base font-bold text-indigo-400 font-mono">
            {nutrition.sodium_mg !== null && nutrition.sodium_mg !== undefined
              ? `${Math.round(nutrition.sodium_mg)}mg`
              : '—'}
          </div>
        </div>
      </div>
    </div>
  );
};

