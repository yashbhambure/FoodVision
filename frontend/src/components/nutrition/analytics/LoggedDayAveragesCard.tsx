'use client';

import React from 'react';
import { Calculator, Info, ShieldCheck } from 'lucide-react';
import type { NutritionTargets, WeeklyNutrientAverages } from '@/types/nutrition';

interface LoggedDayAveragesCardProps {
  averages: WeeklyNutrientAverages;
  targets: NutritionTargets;
  className?: string;
}

interface MetricDisplayConfig {
  key: keyof WeeklyNutrientAverages;
  label: string;
  unit: string;
  targetKey: keyof NutritionTargets;
  colorClass: string;
  badgeBg: string;
}

const METRICS_CONFIG: MetricDisplayConfig[] = [
  {
    key: 'calories_kcal',
    label: 'Energy (Calories)',
    unit: 'kcal',
    targetKey: 'calories_kcal',
    colorClass: 'text-amber-400',
    badgeBg: 'bg-amber-500/10 text-amber-400 border-amber-500/30',
  },
  {
    key: 'protein_g',
    label: 'Protein',
    unit: 'g',
    targetKey: 'protein_g',
    colorClass: 'text-cyan-400',
    badgeBg: 'bg-cyan-500/10 text-cyan-400 border-cyan-500/30',
  },
  {
    key: 'carbohydrates_g',
    label: 'Carbohydrates',
    unit: 'g',
    targetKey: 'carbohydrates_g',
    colorClass: 'text-amber-300',
    badgeBg: 'bg-amber-500/10 text-amber-300 border-amber-500/30',
  },
  {
    key: 'fat_g',
    label: 'Fat',
    unit: 'g',
    targetKey: 'fat_g',
    colorClass: 'text-purple-400',
    badgeBg: 'bg-purple-500/10 text-purple-400 border-purple-500/30',
  },
  {
    key: 'fiber_g',
    label: 'Dietary Fiber',
    unit: 'g',
    targetKey: 'fiber_g',
    colorClass: 'text-emerald-400',
    badgeBg: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30',
  },
  {
    key: 'sodium_mg',
    label: 'Sodium',
    unit: 'mg',
    targetKey: 'sodium_mg',
    colorClass: 'text-rose-400',
    badgeBg: 'bg-rose-500/10 text-rose-400 border-rose-500/30',
  },
];

export const LoggedDayAveragesCard: React.FC<LoggedDayAveragesCardProps> = ({
  averages,
  targets,
  className = '',
}) => {
  return (
    <div className={`rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface-1)] p-5 shadow-sm space-y-4 ${className}`}>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[var(--color-line)] pb-4">
        <div className="flex items-center gap-2.5">
          <div className="rounded-xl p-2 bg-indigo-500/10 text-indigo-400 border border-indigo-500/30">
            <Calculator className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-[var(--color-text)] tracking-tight">
              Logged-Day Daily Averages
            </h3>
            <p className="text-xs text-[var(--color-text-3)] font-mono">
              Computed strictly from complete logged days only
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[var(--color-line)] bg-[var(--color-surface-2)] text-[11px] font-mono text-[var(--color-text-3)]">
          <ShieldCheck className="w-3.5 h-3.5 text-cyan-400" />
          <span>No-data days excluded from denominator</span>
        </div>
      </div>

      {/* Grid of 6 Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {METRICS_CONFIG.map((cfg) => {
          const metric = averages[cfg.key];
          const target = targets[cfg.targetKey];
          const hasTarget = typeof target === 'number' && target > 0;
          const isEligible = metric?.is_eligible ?? false;
          const avgVal = metric?.average_value ?? null;

          return (
            <div
              key={cfg.key}
              className="rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] p-4 flex flex-col justify-between space-y-3"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[var(--color-text-2)]">
                    {cfg.label}
                  </span>
                  <span className={`text-[10px] font-mono uppercase px-1.5 py-0.5 rounded border ${cfg.badgeBg}`}>
                    {cfg.unit}
                  </span>
                </div>

                <div className="mt-2 flex items-baseline gap-1.5">
                  {isEligible && avgVal !== null ? (
                    <>
                      <span className={`text-2xl font-bold font-mono ${cfg.colorClass}`}>
                        {cfg.unit === 'mg' || cfg.unit === 'kcal' ? Math.round(avgVal) : avgVal.toFixed(1)}
                      </span>
                      <span className="text-xs text-[var(--color-text-3)] font-mono">{cfg.unit}/day</span>
                    </>
                  ) : (
                    <span className="text-sm italic text-slate-400 font-mono">
                      No eligible data
                    </span>
                  )}
                </div>

                {/* Target context if available */}
                {hasTarget && isEligible && avgVal !== null && (
                  <div className="mt-1 flex items-center justify-between text-[11px] font-mono text-[var(--color-text-3)]">
                    <span>Target: {Math.round(target as number)} {cfg.unit}</span>
                    <span
                      className={
                        avgVal > (target as number)
                          ? 'text-amber-400 font-semibold'
                          : 'text-emerald-400 font-semibold'
                      }
                    >
                      {Math.round((avgVal / (target as number)) * 100)}%
                    </span>
                  </div>
                )}
              </div>

              {/* Data eligibility context */}
              <div className="border-t border-[var(--color-line)] pt-2 text-[11px] font-mono text-[var(--color-text-3)] space-y-1">
                <div className="flex items-center justify-between">
                  <span>Included days:</span>
                  <span className="text-[var(--color-text-2)] font-semibold">
                    {metric?.included_days_count ?? 0}
                  </span>
                </div>
                {(metric?.excluded_no_data_days_count > 0 || metric?.excluded_incomplete_days_count > 0) && (
                  <div className="flex items-center justify-between text-[10px] text-slate-400">
                    <span>Excluded:</span>
                    <span>
                      {metric.excluded_no_data_days_count} unlogged, {metric.excluded_incomplete_days_count} incomplete
                    </span>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Explanatory Methodology Callout */}
      <div className="rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] p-3 text-xs text-[var(--color-text-3)] flex items-start gap-2.5">
        <Info className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          <strong className="text-[var(--color-text-2)] font-medium">Logged-Day Average Methodology:</strong>{' '}
          Averages are computed strictly by dividing the sum of consumed nutrients by the number of days with complete assay data. Unlogged days (<code className="text-cyan-300">no_data</code>) are excluded from the denominator rather than counted as zero, preventing artificial dilution of your average nutritional intake.
        </p>
      </div>
    </div>
  );
};

