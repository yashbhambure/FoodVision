'use client';

import React from 'react';
import type { NutrientValues } from '@/types';

interface MacroBarProps {
  nutrients: NutrientValues;
  portionWeightG: number;
}

export const MacroBar: React.FC<MacroBarProps> = ({ nutrients, portionWeightG }) => {
  const pKcal = Math.max(0, nutrients.protein_g * 4);
  const cKcal = Math.max(0, nutrients.carbohydrates_g * 4);
  const fKcal = Math.max(0, nutrients.fat_g * 9);
  const totalMacroKcal = pKcal + cKcal + fKcal;

  const pPct = totalMacroKcal > 0 ? (pKcal / totalMacroKcal) * 100 : 0;
  const cPct = totalMacroKcal > 0 ? (cKcal / totalMacroKcal) * 100 : 0;
  const fPct = totalMacroKcal > 0 ? (fKcal / totalMacroKcal) * 100 : 0;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs font-mono text-[var(--color-text-2)]">
        <span>Estimated Macronutrient Energy Distribution ({portionWeightG.toFixed(0)}g Portion)</span>
        <span className="text-[var(--color-text-3)] text-[11px]">
          Standard Atwater 4:4:9 kcal/g General Factors
        </span>
      </div>

      {/* Segmented Multi-Color Progress Bar */}
      <div className="h-3 w-full rounded-full bg-[var(--color-surface-2)] overflow-hidden flex shadow-inner border border-[var(--color-line)]">
        {pPct > 0 && (
          <div
            style={{ width: `${pPct}%` }}
            className="h-full bg-cyan-400 transition-all duration-500 relative group"
            title={`Protein: ${nutrients.protein_g}g (${pPct.toFixed(1)}% of macro calories)`}
          />
        )}
        {cPct > 0 && (
          <div
            style={{ width: `${cPct}%` }}
            className="h-full bg-amber-400 transition-all duration-500 relative group"
            title={`Carbs: ${nutrients.carbohydrates_g}g (${cPct.toFixed(1)}% of macro calories)`}
          />
        )}
        {fPct > 0 && (
          <div
            style={{ width: `${fPct}%` }}
            className="h-full bg-rose-400 transition-all duration-500 relative group"
            title={`Fat: ${nutrients.fat_g}g (${fPct.toFixed(1)}% of macro calories)`}
          />
        )}
      </div>

      {/* Legend & Gram Summary */}
      <div className="flex items-center justify-between gap-2 flex-wrap text-xs font-mono">
        <div className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-cyan-400 shrink-0" />
          <span className="text-[var(--color-text-2)]">Protein:</span>
          <strong className="text-[var(--color-text)] font-semibold">{nutrients.protein_g.toFixed(1)}g</strong>
          <span className="text-[var(--color-text-3)] text-[11px]">({pPct.toFixed(0)}%)</span>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-amber-400 shrink-0" />
          <span className="text-[var(--color-text-2)]">Carbs:</span>
          <strong className="text-[var(--color-text)] font-semibold">{nutrients.carbohydrates_g.toFixed(1)}g</strong>
          <span className="text-[var(--color-text-3)] text-[11px]">({cPct.toFixed(0)}%)</span>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-rose-400 shrink-0" />
          <span className="text-[var(--color-text-2)]">Fat:</span>
          <strong className="text-[var(--color-text)] font-semibold">{nutrients.fat_g.toFixed(1)}g</strong>
          <span className="text-[var(--color-text-3)] text-[11px]">({fPct.toFixed(0)}%)</span>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-emerald-400 shrink-0" />
          <span className="text-[var(--color-text-2)]">Fiber:</span>
          <strong className="text-[var(--color-text)] font-semibold">
            {nutrients.fiber_g !== null ? `${nutrients.fiber_g.toFixed(1)}g` : 'Unavailable'}
          </strong>
        </div>
      </div>

      <p className="text-[10px] text-[var(--color-text-3)] font-mono leading-relaxed">
        * Methodology: Energy distribution percentages are calculated using standard Atwater general factors (protein: 4 kcal/g, carbs: 4 kcal/g, fat: 9 kcal/g). This is an energy yield estimate and may differ slightly from reference bomb-calorimetry calorie totals due to dietary fiber, organic acids, and laboratory specific-factor variations.
      </p>
    </div>
  );
};

