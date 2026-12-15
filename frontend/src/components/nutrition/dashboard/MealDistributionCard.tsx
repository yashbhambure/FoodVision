'use client';

import React from 'react';
import { Coffee, Moon, Sun, Utensils } from 'lucide-react';
import type { DailyNutrientValues } from '@/types/nutrition';

interface MealDistributionCardProps {
  distribution: Record<string, DailyNutrientValues>;
  className?: string;
}

export const MealDistributionCard: React.FC<MealDistributionCardProps> = ({
  distribution,
  className = '',
}) => {
  const categories: Array<{
    key: string;
    label: string;
    icon: React.ReactNode;
    color: string;
  }> = [
    {
      key: 'breakfast',
      label: 'Breakfast',
      icon: <Sun className="w-4 h-4 text-amber-400" />,
      color: 'border-amber-500/20 bg-amber-500/5',
    },
    {
      key: 'lunch',
      label: 'Lunch',
      icon: <Utensils className="w-4 h-4 text-emerald-400" />,
      color: 'border-emerald-500/20 bg-emerald-500/5',
    },
    {
      key: 'snack',
      label: 'Snack',
      icon: <Coffee className="w-4 h-4 text-cyan-400" />,
      color: 'border-cyan-500/20 bg-cyan-500/5',
    },
    {
      key: 'dinner',
      label: 'Dinner',
      icon: <Moon className="w-4 h-4 text-indigo-400" />,
      color: 'border-indigo-500/20 bg-indigo-500/5',
    },
  ];

  const totalCalories = Object.values(distribution).reduce(
    (sum, nutrients) => sum + (nutrients?.calories_kcal || 0),
    0
  );

  return (
    <div
      className={`rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface-1)] p-5 shadow-md space-y-4 ${className}`}
    >
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-sm text-[var(--color-text)]">
          Intake Distribution by Meal Slot
        </h3>
        <span className="text-xs font-mono text-[var(--color-text-3)]">
          Total: {Math.round(totalCalories)} kcal
        </span>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {categories.map((cat) => {
          const slot = distribution[cat.key];
          const cals = slot?.calories_kcal ?? 0;
          const pct = totalCalories > 0 ? Math.round((cals / totalCalories) * 100) : 0;

          return (
            <div
              key={cat.key}
              className={`rounded-xl border p-3 flex flex-col justify-between ${
                cals > 0 ? cat.color : 'border-[var(--color-line)] bg-[var(--color-surface-2)] opacity-70'
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  {cat.icon}
                  <span className="text-xs font-semibold text-[var(--color-text)]">{cat.label}</span>
                </div>
                {cals > 0 && (
                  <span className="text-[10px] font-mono font-bold text-[var(--color-text-3)]">
                    {pct}%
                  </span>
                )}
              </div>

              <div className="mt-3">
                <div className="flex items-baseline gap-1">
                  <span className="text-lg font-bold font-mono text-[var(--color-text)]">
                    {cals > 0 ? Math.round(cals) : '0'}
                  </span>
                  <span className="text-xs text-[var(--color-text-3)] font-mono">kcal</span>
                </div>

                {cals > 0 && slot ? (
                  <div className="mt-1 flex items-center gap-2 text-[10px] font-mono text-[var(--color-text-3)]">
                    <span>P: {slot.protein_g.toFixed(0)}g</span>
                    <span>C: {slot.carbohydrates_g.toFixed(0)}g</span>
                    <span>F: {slot.fat_g.toFixed(0)}g</span>
                  </div>
                ) : (
                  <span className="text-[11px] text-[var(--color-text-3)] italic">No meals logged</span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

