'use client';

import React, { useState } from 'react';
import { Flame, Beef, Wheat, Droplets, Leaf } from 'lucide-react';
import type { NutrientValues } from '@/types';

interface NutritionBreakdownProps {
  nutrientsPerServing: NutrientValues;
  nutrientsPer100g: NutrientValues;
  portionWeightG: number;
  servingLabel: string;
}

export const NutritionBreakdown: React.FC<NutritionBreakdownProps> = ({
  nutrientsPerServing,
  nutrientsPer100g,
  portionWeightG,
  servingLabel,
}) => {
  const [viewMode, setViewMode] = useState<'serving' | '100g'>('serving');

  const active = viewMode === 'serving' ? nutrientsPerServing : nutrientsPer100g;
  const basisLabel = viewMode === 'serving' ? `${servingLabel}` : 'Per 100 Grams';

  const items = [
    {
      label: 'Energy / Calories',
      val: `${active.calories_kcal.toFixed(0)} kcal`,
      sub: viewMode === 'serving' ? `${nutrientsPer100g.calories_kcal} kcal/100g` : `Scaled for ${portionWeightG}g`,
      icon: Flame,
      color: 'text-amber-400',
      bg: 'bg-amber-500/10 border-amber-500/20',
      badge: 'badge-amber',
    },
    {
      label: 'Protein',
      val: `${active.protein_g.toFixed(1)} g`,
      sub: viewMode === 'serving' ? `${nutrientsPer100g.protein_g}g/100g` : `Scaled for ${portionWeightG}g`,
      icon: Beef,
      color: 'text-cyan-400',
      bg: 'bg-cyan-500/10 border-cyan-500/20',
      badge: 'badge-cyan',
    },
    {
      label: 'Total Carbohydrates',
      val: `${active.carbohydrates_g.toFixed(1)} g`,
      sub: viewMode === 'serving' ? `${nutrientsPer100g.carbohydrates_g}g/100g` : `Scaled for ${portionWeightG}g`,
      icon: Wheat,
      color: 'text-amber-300',
      bg: 'bg-amber-400/10 border-amber-400/20',
      badge: 'badge-amber',
    },
    {
      label: 'Total Fat',
      val: `${active.fat_g.toFixed(1)} g`,
      sub: viewMode === 'serving' ? `${nutrientsPer100g.fat_g}g/100g` : `Scaled for ${portionWeightG}g`,
      icon: Droplets,
      color: 'text-rose-400',
      bg: 'bg-rose-500/10 border-rose-500/20',
      badge: 'badge-rose',
    },
    {
      label: 'Dietary Fiber',
      val: active.fiber_g !== null ? `${active.fiber_g.toFixed(1)} g` : 'Unavailable',
      sub: active.fiber_g !== null ? (viewMode === 'serving' ? `${nutrientsPer100g.fiber_g}g/100g` : 'Laboratory assay') : 'Not assayed',
      icon: Leaf,
      color: 'text-emerald-400',
      bg: 'bg-emerald-500/10 border-emerald-500/20',
      badge: 'badge-emerald',
    },
  ];

  return (
    <div className="space-y-4">
      {/* Header with Basis Toggle */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <span className="text-xs font-mono text-[var(--color-text-3)] block uppercase">
            Macronutrient Breakdown Basis
          </span>
          <span className="text-sm font-semibold text-[var(--color-text)] font-mono">
            {basisLabel}
          </span>
        </div>

        {/* View Mode Toggle Buttons */}
        <div className="inline-flex p-1 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-line)] text-xs font-mono">
          <button
            type="button"
            onClick={() => setViewMode('serving')}
            className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer min-h-[36px] ${
              viewMode === 'serving'
                ? 'bg-[var(--accent-cyan-dim)] text-[var(--accent-cyan)] font-medium shadow-sm'
                : 'text-[var(--color-text-3)] hover:text-[var(--color-text)]'
            }`}
          >
            Portion ({portionWeightG.toFixed(0)}g)
          </button>
          <button
            type="button"
            onClick={() => setViewMode('100g')}
            className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer min-h-[36px] ${
              viewMode === '100g'
                ? 'bg-[var(--accent-cyan-dim)] text-[var(--accent-cyan)] font-medium shadow-sm'
                : 'text-[var(--color-text-3)] hover:text-[var(--color-text)]'
            }`}
          >
            Per 100g Reference
          </button>
        </div>
      </div>

      {/* Cards Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {items.map((item, idx) => {
          const Icon = item.icon;
          return (
            <div
              key={idx}
              className={`p-3.5 rounded-xl border ${item.bg} flex flex-col justify-between transition-all`}
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-[11px] font-mono text-[var(--color-text-2)] uppercase line-clamp-1">
                  {item.label}
                </span>
                <Icon className={`h-4 w-4 ${item.color} shrink-0`} />
              </div>

              <div>
                <div className="text-lg font-bold font-mono text-[var(--color-text)] tracking-tight">
                  {item.val}
                </div>
                <div className="text-[10px] font-mono text-[var(--color-text-3)] mt-0.5">
                  {item.sub}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

