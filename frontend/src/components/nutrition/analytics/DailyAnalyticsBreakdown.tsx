'use client';

import React from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Calendar,
  Utensils,
  Flame,
  ShieldCheck,
  AlertCircle,
  Clock,
  Sparkles,
} from 'lucide-react';
import type { DailyAnalyticsResponse } from '@/types/nutrition';
import { NutrientProgressRing } from '../common/NutrientProgressRing';
import { MacroProgressCard } from '../dashboard/MacroProgressCard';

interface DailyAnalyticsBreakdownProps {
  data: DailyAnalyticsResponse;
  selectedDate: string;
  onDateChange: (newDate: string) => void;
  className?: string;
}

export const DailyAnalyticsBreakdown: React.FC<DailyAnalyticsBreakdownProps> = ({
  data,
  selectedDate,
  onDateChange,
  className = '',
}) => {
  const {
    day_status,
    logged_meal_count,
    nutrients,
    targets,
    remaining,
    progress,
    meal_distribution,
    provenance_summary,
    data_completeness,
  } = data;

  const isNoData = day_status === 'no_data';
  const calorieProgress = progress?.calories_kcal ?? null;

  // Date shifting
  const handleShiftDate = (days: number) => {
    try {
      const parts = selectedDate.split('-');
      if (parts.length === 3) {
        const d = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
        d.setDate(d.getDate() + days);
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        onDateChange(`${y}-${m}-${day}`);
      }
    } catch { }
  };

  const handleSetToday = () => {
    const today = new Date();
    const y = today.getFullYear();
    const m = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');
    onDateChange(`${y}-${m}-${day}`);
  };

  return (
    <div className={`space-y-6 ${className}`}>
      {/* Date Navigator Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface-1)] p-4 shadow-sm">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => handleShiftDate(-1)}
            aria-label="Previous day"
            className="p-2 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] text-[var(--color-text-2)] hover:text-[var(--color-text)] transition-colors focus:outline-hidden"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)]">
            <Calendar className="w-4 h-4 text-cyan-400" />
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => e.target.value && onDateChange(e.target.value)}
              className="bg-transparent text-sm font-semibold font-mono text-[var(--color-text)] focus:outline-hidden"
            />
          </div>
          <button
            type="button"
            onClick={() => handleShiftDate(1)}
            aria-label="Next day"
            className="p-2 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] text-[var(--color-text-2)] hover:text-[var(--color-text)] transition-colors focus:outline-hidden"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleSetToday}
            className="px-3 py-2 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] text-xs font-semibold text-[var(--color-text-2)] hover:text-[var(--color-text)] transition-colors focus:outline-hidden"
          >
            Today
          </button>
        </div>

        {/* Day Status Badge */}
        <div className="flex items-center gap-2">
          <span className="text-xs text-[var(--color-text-3)] font-mono">Day Coverage:</span>
          <span
            className={`px-3 py-1 rounded-full text-xs font-mono font-bold uppercase tracking-wider border ${day_status === 'logged'
                ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                : day_status === 'partial'
                  ? 'bg-cyan-500/10 text-cyan-400 border-cyan-500/30'
                  : 'bg-slate-700/20 text-slate-400 border-slate-700/40'
              }`}
          >
            {day_status === 'logged' && '● Complete Logged Day'}
            {day_status === 'partial' && '◐ Partial Logged Day'}
            {day_status === 'no_data' && '○ No Meals Logged'}
          </span>
        </div>
      </div>

      {/* Non-judgmental logging coverage disclaimer */}
      <div className="rounded-xl border border-cyan-500/20 bg-cyan-500/5 p-3 text-xs text-[var(--color-text-3)] flex items-start gap-2.5">
        <Clock className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          <strong className="text-[var(--color-text-2)]">Logging Coverage Notice:</strong> Day status
          describes the number of meals logged in FoodVision AI for this local calendar day.
          It does not infer or evaluate skipped meals or personal eating habits.
        </p>
      </div>

      {/* Energy & Calorie Progress Overview */}
      <div className="rounded-2xl border border-[var(--color-line-strong)] bg-gradient-to-br from-[var(--color-surface-1)] to-[var(--color-surface-2)] p-5 sm:p-6 shadow-xl">
        <div className="flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="space-y-4 flex-1 w-full">
            <div className="flex items-center gap-2.5">
              <div className="rounded-xl p-2 bg-gradient-to-br from-amber-500/20 to-orange-500/20 text-amber-400 border border-amber-500/30">
                <Flame className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-[var(--color-text)] tracking-tight">
                  Daily Energy Intake
                </h3>
                <p className="text-xs text-[var(--color-text-3)] font-mono">
                  {logged_meal_count} {logged_meal_count === 1 ? 'meal' : 'meals'} recorded for {selectedDate}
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
                    {typeof nutrients.calories_kcal === 'number' ? Math.round(nutrients.calories_kcal) : '—'}
                  </span>
                  <span className="text-xs text-[var(--color-text-3)] font-mono">kcal</span>
                </div>
              </div>

              {/* Target */}
              <div className="rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] p-3 sm:p-4">
                <span className="text-xs font-semibold text-[var(--color-text-3)] uppercase tracking-wider block">
                  Target
                </span>
                <div className="mt-1 flex items-baseline gap-1">
                  <span className="text-xl sm:text-2xl font-bold font-mono text-[var(--color-text)]">
                    {targets.calories_kcal > 0 ? Math.round(targets.calories_kcal) : '—'}
                  </span>
                  <span className="text-xs text-[var(--color-text-3)] font-mono">kcal</span>
                </div>
              </div>

              {/* Remaining / Surplus */}
              <div
                className={`rounded-xl border p-3 sm:p-4 ${calorieProgress?.is_exceeded
                    ? 'border-amber-500/30 bg-amber-500/10 text-amber-400'
                    : 'border-[var(--color-line)] bg-[var(--color-surface-2)] text-emerald-400'
                  }`}
              >
                <span className="text-xs font-semibold uppercase tracking-wider block opacity-90">
                  {calorieProgress?.is_exceeded ? 'Surplus' : 'Remaining'}
                </span>
                <div className="mt-1 flex items-baseline gap-1">
                  <span className="text-xl sm:text-2xl font-bold font-mono">
                    {isNoData
                      ? '—'
                      : calorieProgress?.is_exceeded
                        ? `+${Math.round(calorieProgress.surplus_value)}`
                        : Math.round(remaining.calories_kcal ?? 0)}
                  </span>
                  <span className="text-xs font-mono opacity-80">kcal</span>
                </div>
              </div>
            </div>
          </div>

          {/* Progress Ring */}
          <div className="shrink-0 flex items-center justify-center">
            <NutrientProgressRing
              percentage={calorieProgress?.progress_pct ?? null}
              size={130}
              strokeWidth={11}
              color="var(--color-accent, #9285FF)"
              label="Energy Progress"
              sublabel={
                calorieProgress?.is_exceeded
                  ? `+${Math.round(calorieProgress.surplus_value)} surplus`
                  : undefined
              }
              isExceeded={calorieProgress?.is_exceeded}
            />
          </div>
        </div>
      </div>

      {/* Macronutrient Progress Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <MacroProgressCard
          title="Protein"
          progress={progress?.protein_g}
          colorTheme="cyan"
        />
        <MacroProgressCard
          title="Carbohydrates"
          progress={progress?.carbohydrates_g}
          colorTheme="amber"
        />
        <MacroProgressCard
          title="Fat"
          progress={progress?.fat_g}
          colorTheme="purple"
        />
      </div>

      {/* Micronutrient Progress Cards (Fiber & Sodium) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <MacroProgressCard
          title="Dietary Fiber"
          progress={progress?.fiber_g}
          colorTheme="emerald"
        />
        <MacroProgressCard
          title="Sodium"
          progress={progress?.sodium_mg}
          colorTheme="purple"
        />
      </div>

      {/* Meal Category Breakdown for the Day */}
      <div className="rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface-1)] p-5 shadow-sm space-y-3">
        <div className="flex items-center gap-2">
          <Utensils className="w-4 h-4 text-cyan-400" />
          <h3 className="text-base font-bold text-[var(--color-text)]">
            Meal Category Intake Breakdown
          </h3>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {(['breakfast', 'lunch', 'snack', 'dinner'] as const).map((cat) => {
            const item = meal_distribution[cat];
            const name = cat.charAt(0).toUpperCase() + cat.slice(1);
            return (
              <div
                key={cat}
                className="rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] p-3.5 space-y-1"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[var(--color-text)]">{name}</span>
                  <span className="font-mono text-[var(--color-text-3)]">
                    {item.logged_meal_count} {item.logged_meal_count === 1 ? 'meal' : 'meals'}
                  </span>
                </div>
                <div className="flex items-baseline justify-between pt-1">
                  <span className="text-base font-bold font-mono text-[var(--color-text)]">
                    {typeof item.calories_kcal === 'number' ? `${Math.round(item.calories_kcal)} kcal` : '—'}
                  </span>
                  <span className="text-xs font-mono text-cyan-400 font-semibold">
                    {typeof item.calorie_percentage === 'number' ? `${Math.round(item.calorie_percentage)}%` : '0%'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Data Quality & Reference Provenance */}
      <div className="rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface-1)] p-4 shadow-sm text-xs flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-[var(--color-text-2)] font-mono">
          <ShieldCheck className="w-4 h-4 text-emerald-400" />
          <span>Reference Provenance:</span>
          <span className="text-emerald-400 font-bold">
            {provenance_summary.verified_reference_count} verified
          </span>
          <span className="text-cyan-400 font-bold">
            {provenance_summary.estimated_reference_count} estimated
          </span>
        </div>
        <div className="text-[var(--color-text-3)] font-mono">
          Completeness: <span className="text-[var(--color-text-2)]">{data_completeness.status_description}</span>
        </div>
      </div>
    </div>
  );
};
