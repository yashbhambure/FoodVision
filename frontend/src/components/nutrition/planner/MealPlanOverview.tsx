'use client';

import React from 'react';
import {
  BookmarkCheck,
  Calendar,
  Layers,
  PieChart,
  RefreshCw,
  Sparkles,
  UtensilsCrossed,
} from 'lucide-react';
import type { MealPlanResponse } from '@/types/nutrition';

interface MealPlanOverviewProps {
  plan: MealPlanResponse;
  onSaveClick: () => void;
  onRegenerateClick: () => void;
  isRegenerating: boolean;
  className?: string;
}

export const MealPlanOverview: React.FC<MealPlanOverviewProps> = ({
  plan,
  onSaveClick,
  onRegenerateClick,
  isRegenerating,
  className = '',
}) => {
  const periodLabels: Record<string, string> = {
    single_meal: 'Single Meal',
    '1_day': '1-Day Plan',
    '3_day': '3-Day Horizon',
    '7_day': '7-Day Horizon',
  };

  const lockedSlotsCount = plan.days.reduce(
    (count, day) => count + day.slots.filter((s) => s.is_locked).length,
    0
  );

  return (
    <div
      className={`rounded-2xl border border-[var(--color-line-strong)] bg-gradient-to-br from-[var(--color-surface-1)] to-[var(--color-surface-2)] p-5 sm:p-6 shadow-xl space-y-5 ${className}`}
    >
      {/* Top Bar: Title & Plan Level Actions */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[var(--color-line)] pb-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg sm:text-xl font-bold text-[var(--color-text)] tracking-tight">
              {plan.plan_name}
            </h2>
            <span className="rounded-md border border-[var(--color-accent)]/30 bg-[var(--color-accent)]/10 px-2.5 py-0.5 text-xs font-mono font-semibold text-[var(--color-accent)]">
              {periodLabels[plan.planning_period] || plan.planning_period}
            </span>
            <span className="rounded-md border border-[var(--color-line)] bg-[var(--color-surface-2)] px-2.5 py-0.5 text-xs font-mono text-[var(--color-text-3)]">
              {plan.total_slots} slots
            </span>
          </div>
          <p className="text-xs text-[var(--color-text-3)] font-mono">
            Generated with deterministic multi-objective optimization · Scientific reference assays
          </p>
        </div>

        {/* Buttons */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={isRegenerating}
            onClick={onRegenerateClick}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-1)] text-xs font-medium text-[var(--color-text-2)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-2)] transition-colors disabled:opacity-50"
            title={lockedSlotsCount > 0 ? `Regenerates non-locked slots (${lockedSlotsCount} locked)` : 'Regenerates all slots'}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRegenerating ? 'animate-spin text-cyan-400' : ''}`} />
            <span>{isRegenerating ? 'Regenerating...' : 'Regenerate Plan'}</span>
          </button>

          <button
            type="button"
            onClick={onSaveClick}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-md shadow-emerald-500/20 transition-all cursor-pointer"
          >
            <BookmarkCheck className="w-4 h-4" />
            <span>Save Meal Plan</span>
          </button>
        </div>
      </div>

      {/* Overview Metrics Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {/* Daily Calorie Average */}
        <div className="rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] p-3.5">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--color-text-3)] block font-mono">
            Daily Average Energy
          </span>
          <div className="mt-1 flex items-baseline gap-1">
            <span className="text-xl sm:text-2xl font-bold font-mono text-amber-400">
              {Math.round(plan.daily_averages.calories_kcal)}
            </span>
            <span className="text-xs font-mono text-[var(--color-text-3)]">kcal/day</span>
          </div>
        </div>

        {/* Unique Dishes Variety */}
        <div className="rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] p-3.5">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--color-text-3)] block font-mono">
            Catalog Dishes
          </span>
          <div className="mt-1 flex items-baseline gap-1">
            <span className="text-xl sm:text-2xl font-bold font-mono text-emerald-400">
              {plan.diversity_stats.unique_dishes_count}
            </span>
            <span className="text-xs font-mono text-[var(--color-text-3)]">distinct items</span>
          </div>
        </div>

        {/* Unique Cuisines */}
        <div className="rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] p-3.5">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--color-text-3)] block font-mono">
            Cuisine Diversity
          </span>
          <div className="mt-1 flex items-baseline gap-1">
            <span className="text-xl sm:text-2xl font-bold font-mono text-cyan-400">
              {plan.diversity_stats.unique_cuisines_count}
            </span>
            <span className="text-xs font-mono text-[var(--color-text-3)]">cuisines</span>
          </div>
        </div>

        {/* Repetitions */}
        <div className="rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] p-3.5">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--color-text-3)] block font-mono">
            Repetition Penalties
          </span>
          <div className="mt-1 flex items-baseline gap-1">
            <span className="text-xl sm:text-2xl font-bold font-mono text-[var(--color-text)]">
              {plan.diversity_stats.repetition_count}
            </span>
            <span className="text-xs font-mono text-[var(--color-text-3)]">duplicate slots</span>
          </div>
        </div>
      </div>
    </div>
  );
};

