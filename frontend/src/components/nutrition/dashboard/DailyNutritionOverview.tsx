'use client';

import React from 'react';
import { Flame, TrendingDown, TrendingUp } from 'lucide-react';
import type { TargetProgress } from '@/types/nutrition';
import { NutrientProgressRing } from '../common/NutrientProgressRing';

interface DailyNutritionOverviewProps {
  calorieProgress?: TargetProgress | null;
  totalMealsCount: number;
  className?: string;
}

export const DailyNutritionOverview: React.FC<DailyNutritionOverviewProps> = ({
  calorieProgress,
  totalMealsCount,
  className = '',
}) => {
  const targetKcal = calorieProgress?.target_value ?? 0;
  const consumedKcal = calorieProgress?.consumed_value ?? 0;
  const remainingKcal = calorieProgress?.remaining_value ?? 0;
  const progressPct = calorieProgress?.progress_pct ?? null;
  const isExceeded = calorieProgress?.is_exceeded ?? false;
  const surplusKcal = calorieProgress?.surplus_value ?? 0;

  return (
    <div
      className={`rounded-2xl border border-[var(--color-line-strong)] bg-gradient-to-br from-[var(--color-surface-1)] to-[var(--color-surface-2)] p-5 sm:p-6 shadow-xl ${className}`}
    >
      <div className="flex flex-col md:flex-row items-center justify-between gap-6">
        {/* Left: Calorie Metrics */}
        <div className="space-y-4 flex-1 w-full">
          <div className="flex items-center gap-2">
            <div className="rounded-xl p-2 bg-gradient-to-br from-amber-500/20 to-orange-500/20 text-amber-400 border border-amber-500/30">
              <Flame className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-[var(--color-text)] tracking-tight">
                Daily Energy Intake
              </h2>
              <p className="text-xs text-[var(--color-text-3)] font-mono">
                {totalMealsCount} {totalMealsCount === 1 ? 'meal' : 'meals'} recorded today
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 pt-1">
            {/* Consumed */}
            <div className="rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] p-3 sm:p-4">
              <span className="text-xs font-semibold text-[var(--color-text-3)] uppercase tracking-wider block">
                Consumed
              </span>
              <div className="mt-1 flex items-baseline gap-1">
                <span className="text-xl sm:text-2xl font-bold font-mono text-[var(--color-text)]">
                  {Math.round(consumedKcal)}
                </span>
                <span className="text-xs text-[var(--color-text-3)] font-mono">kcal</span>
              </div>
            </div>

            {/* Target */}
            <div className="rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] p-3 sm:p-4">
              <span className="text-xs font-semibold text-[var(--color-text-3)] uppercase tracking-wider block">
                Daily Target
              </span>
              <div className="mt-1 flex items-baseline gap-1">
                <span className="text-xl sm:text-2xl font-bold font-mono text-[var(--color-text)]">
                  {targetKcal > 0 ? Math.round(targetKcal) : '—'}
                </span>
                <span className="text-xs text-[var(--color-text-3)] font-mono">kcal</span>
              </div>
            </div>

            {/* Remaining / Surplus */}
            <div
              className={`rounded-xl border p-3 sm:p-4 ${isExceeded
                  ? 'border-amber-500/30 bg-amber-500/10 text-amber-400'
                  : 'border-[var(--color-line)] bg-[var(--color-surface-2)] text-emerald-400'
                }`}
            >
              <span className="text-xs font-semibold uppercase tracking-wider block opacity-90">
                {isExceeded ? 'Surplus' : 'Remaining'}
              </span>
              <div className="mt-1 flex items-baseline gap-1">
                <span className="text-xl sm:text-2xl font-bold font-mono">
                  {isExceeded ? `+${Math.round(surplusKcal)}` : Math.round(Math.max(0, remainingKcal))}
                </span>
                <span className="text-xs opacity-80 font-mono">kcal</span>
              </div>
            </div>
          </div>

          {/* Status Message */}
          <div className="flex items-center gap-2 text-xs text-[var(--color-text-2)] font-mono">
            {isExceeded ? (
              <span className="inline-flex items-center gap-1 text-amber-400 font-semibold">
                <TrendingUp className="w-3.5 h-3.5" /> Exceeded daily target by {Math.round(surplusKcal)} kcal
              </span>
            ) : targetKcal > 0 ? (
              <span className="inline-flex items-center gap-1 text-emerald-400">
                <TrendingDown className="w-3.5 h-3.5" /> {Math.round(remainingKcal)} kcal remaining to reach target
              </span>
            ) : (
              <span className="text-[var(--color-text-3)]">No daily target configured</span>
            )}
          </div>
        </div>

        {/* Right: Progress Ring */}
        <div className="shrink-0 flex flex-col items-center justify-center p-2">
          <NutrientProgressRing
            percentage={progressPct}
            size={130}
            strokeWidth={11}
            color="var(--accent-cyan, #00F0FF)"
            isExceeded={isExceeded}
            label="Target Progress"
            sublabel={`${Math.round(consumedKcal)} / ${targetKcal > 0 ? Math.round(targetKcal) : '—'} kcal`}
          />
        </div>
      </div>
    </div>
  );
};

