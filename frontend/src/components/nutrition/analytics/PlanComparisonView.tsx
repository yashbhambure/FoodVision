'use client';

import React, { useState, useEffect } from 'react';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  AlertCircle,
  HelpCircle,
  Sparkles,
  Info,
  Scale,
  Flame,
  Activity,
  Layers,
} from 'lucide-react';
import type { PlanDetailProgressResponse, SlotNutrientComparison } from '@/types/nutrition';
import { fetchPlanProgressDetail } from '@/services/nutritionApi';

interface PlanComparisonViewProps {
  planId: string;
  onBack: () => void;
}

export const PlanComparisonView: React.FC<PlanComparisonViewProps> = ({ planId, onBack }) => {
  const [data, setData] = useState<PlanDetailProgressResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    const loadDetail = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const res = await fetchPlanProgressDetail(planId);
        if (isMounted) {
          setData(res);
        }
      } catch (err: unknown) {
        if (isMounted) {
          setError(err instanceof Error ? err.message : 'Failed to load plan comparison.');
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };

    loadDetail();
    return () => {
      isMounted = false;
    };
  }, [planId]);

  const renderStatusBadge = (status: string) => {
    switch (status) {
      case 'completed':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Plan Completed
          </span>
        );
      case 'in_progress':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-cyan-500/10 text-cyan-400 border border-cyan-500/30">
            <Clock className="w-3.5 h-3.5" />
            In Progress
          </span>
        );
      case 'not_started':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/30">
            <AlertCircle className="w-3.5 h-3.5" />
            Not Started
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-zinc-500/10 text-zinc-400 border border-zinc-500/30">
            <HelpCircle className="w-3.5 h-3.5" />
            No Eligible Slots
          </span>
        );
    }
  };

  const formatDifference = (diff?: number | null, unit: string = 'g') => {
    if (diff === null || diff === undefined) {
      return <span className="text-[var(--color-text-3)] font-mono">--</span>;
    }
    const sign = diff > 0 ? '+' : '';
    const colorClass =
      diff === 0
        ? 'text-[var(--color-text-2)]'
        : diff > 0
          ? 'text-cyan-400'
          : 'text-indigo-400';
    return (
      <span className={`font-mono font-medium ${colorClass}`}>
        {sign}
        {diff.toFixed(1)} {unit}
      </span>
    );
  };

  if (isLoading) {
    return (
      <div className="p-8 text-center rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface-1)] animate-pulse">
        <Sparkles className="w-8 h-8 mx-auto text-cyan-400 animate-spin mb-3" />
        <p className="text-sm text-[var(--color-text-2)]">Loading plan progress &amp; comparison...</p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="p-6 rounded-2xl border border-rose-500/30 bg-rose-500/10 text-rose-300 space-y-4">
        <div className="flex items-center gap-2">
          <AlertCircle className="w-5 h-5 text-rose-400" />
          <h3 className="font-semibold text-sm">Failed to Load Plan Details</h3>
        </div>
        <p className="text-xs text-rose-300/80">{error || 'Unknown error occurred.'}</p>
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-[var(--color-surface-2)] text-[var(--color-text)] border border-[var(--color-line)] hover:bg-[var(--color-surface-3)] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Plans
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Navigation & Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--color-line)] pb-4">
        <div className="space-y-1">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs text-[var(--color-text-3)] hover:text-cyan-400 transition-colors mb-1 cursor-pointer focus:outline-hidden"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Saved Plans
          </button>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-xl font-bold text-[var(--color-text)]">{data.plan_name}</h2>
            {renderStatusBadge(data.completion_status)}
            {data.completion_percentage !== null && data.completion_percentage !== undefined && (
              <span className="text-xs font-mono px-2 py-0.5 rounded-md bg-[var(--color-surface-2)] border border-[var(--color-line)] text-[var(--color-text-2)]">
                {data.completion_percentage.toFixed(0)}% Logged
              </span>
            )}
          </div>
          <p className="text-xs text-[var(--color-text-3)]">
            Period: <span className="text-[var(--color-text-2)] uppercase">{data.planning_period}</span> | Slots:{' '}
            <span className="text-[var(--color-text-2)]">
              {data.linked_slots_count} of {data.eligible_slots_count} confirmed
            </span>
          </p>
        </div>

        {/* Informational Invariant Pill */}
        <div className="rounded-xl border border-cyan-500/20 bg-cyan-500/5 px-3 py-2 text-xs text-cyan-300/90 max-w-sm flex items-start gap-2">
          <Info className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
          <p className="text-[11px] leading-relaxed">
            <strong>Factual Comparison:</strong> Only meals logged in your food journal are counted. Unlinked planned
            meals are not assumed consumed.
          </p>
        </div>
      </div>

      {/* Plan-Level Overall Comparison Card */}
      <div className="rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface-1)] p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-[var(--color-text)] flex items-center gap-2">
            <Layers className="w-4 h-4 text-cyan-400" />
            Plan Total Nutrition Comparison
          </h3>
          <span className="text-xs text-[var(--color-text-3)]">
            {data.is_comparison_available
              ? 'Aggregated from explicitly linked logs'
              : 'No logged meals linked yet'}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="border-b border-[var(--color-line)] text-[var(--color-text-3)]">
                <th className="py-2 px-3 font-semibold">Nutrient</th>
                <th className="py-2 px-3 font-semibold text-right">Planned Total</th>
                <th className="py-2 px-3 font-semibold text-right">Logged Consumed</th>
                <th className="py-2 px-3 font-semibold text-right">Signed Difference (Logged - Planned)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--color-line)] font-mono">
              <tr>
                <td className="py-2.5 px-3 font-sans font-medium text-[var(--color-text)] flex items-center gap-1.5">
                  <Flame className="w-3.5 h-3.5 text-amber-400" /> Calories
                </td>
                <td className="py-2.5 px-3 text-right text-[var(--color-text-2)]">
                  {data.planned_totals.calories_kcal.toFixed(1)} kcal
                </td>
                <td className="py-2.5 px-3 text-right text-[var(--color-text-2)]">
                  {data.logged_totals?.calories_kcal !== undefined && data.logged_totals?.calories_kcal !== null
                    ? `${data.logged_totals.calories_kcal.toFixed(1)} kcal`
                    : '--'}
                </td>
                <td className="py-2.5 px-3 text-right">
                  {formatDifference(data.nutrient_differences?.calories_kcal, 'kcal')}
                </td>
              </tr>
              <tr>
                <td className="py-2.5 px-3 font-sans font-medium text-[var(--color-text)] flex items-center gap-1.5">
                  <Activity className="w-3.5 h-3.5 text-rose-400" /> Protein
                </td>
                <td className="py-2.5 px-3 text-right text-[var(--color-text-2)]">
                  {data.planned_totals.protein_g.toFixed(1)} g
                </td>
                <td className="py-2.5 px-3 text-right text-[var(--color-text-2)]">
                  {data.logged_totals?.protein_g !== undefined && data.logged_totals?.protein_g !== null
                    ? `${data.logged_totals.protein_g.toFixed(1)} g`
                    : '--'}
                </td>
                <td className="py-2.5 px-3 text-right">
                  {formatDifference(data.nutrient_differences?.protein_g, 'g')}
                </td>
              </tr>
              <tr>
                <td className="py-2.5 px-3 font-sans font-medium text-[var(--color-text)] flex items-center gap-1.5">
                  <Activity className="w-3.5 h-3.5 text-amber-400" /> Carbohydrates
                </td>
                <td className="py-2.5 px-3 text-right text-[var(--color-text-2)]">
                  {data.planned_totals.carbohydrates_g.toFixed(1)} g
                </td>
                <td className="py-2.5 px-3 text-right text-[var(--color-text-2)]">
                  {data.logged_totals?.carbohydrates_g !== undefined && data.logged_totals?.carbohydrates_g !== null
                    ? `${data.logged_totals.carbohydrates_g.toFixed(1)} g`
                    : '--'}
                </td>
                <td className="py-2.5 px-3 text-right">
                  {formatDifference(data.nutrient_differences?.carbohydrates_g, 'g')}
                </td>
              </tr>
              <tr>
                <td className="py-2.5 px-3 font-sans font-medium text-[var(--color-text)] flex items-center gap-1.5">
                  <Activity className="w-3.5 h-3.5 text-cyan-400" /> Fat
                </td>
                <td className="py-2.5 px-3 text-right text-[var(--color-text-2)]">
                  {data.planned_totals.fat_g.toFixed(1)} g
                </td>
                <td className="py-2.5 px-3 text-right text-[var(--color-text-2)]">
                  {data.logged_totals?.fat_g !== undefined && data.logged_totals?.fat_g !== null
                    ? `${data.logged_totals.fat_g.toFixed(1)} g`
                    : '--'}
                </td>
                <td className="py-2.5 px-3 text-right">
                  {formatDifference(data.nutrient_differences?.fat_g, 'g')}
                </td>
              </tr>
              <tr>
                <td className="py-2.5 px-3 font-sans font-medium text-[var(--color-text)]">Fiber</td>
                <td className="py-2.5 px-3 text-right text-[var(--color-text-2)]">
                  {data.planned_totals.fiber_g !== null && data.planned_totals.fiber_g !== undefined
                    ? `${data.planned_totals.fiber_g.toFixed(1)} g`
                    : '--'}
                </td>
                <td className="py-2.5 px-3 text-right text-[var(--color-text-2)]">
                  {data.logged_totals?.fiber_g !== null && data.logged_totals?.fiber_g !== undefined
                    ? `${data.logged_totals.fiber_g.toFixed(1)} g`
                    : '--'}
                </td>
                <td className="py-2.5 px-3 text-right">
                  {formatDifference(data.nutrient_differences?.fiber_g, 'g')}
                </td>
              </tr>
              <tr>
                <td className="py-2.5 px-3 font-sans font-medium text-[var(--color-text)]">Sodium</td>
                <td className="py-2.5 px-3 text-right text-[var(--color-text-2)]">
                  {data.planned_totals.sodium_mg !== null && data.planned_totals.sodium_mg !== undefined
                    ? `${data.planned_totals.sodium_mg.toFixed(1)} mg`
                    : '--'}
                </td>
                <td className="py-2.5 px-3 text-right text-[var(--color-text-2)]">
                  {data.logged_totals?.sodium_mg !== null && data.logged_totals?.sodium_mg !== undefined
                    ? `${data.logged_totals.sodium_mg.toFixed(1)} mg`
                    : '--'}
                </td>
                <td className="py-2.5 px-3 text-right">
                  {formatDifference(data.nutrient_differences?.sodium_mg, 'mg')}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Daily Slot Breakdown */}
      <div className="space-y-6">
        <h3 className="text-sm font-bold text-[var(--color-text)] uppercase tracking-wider">
          Daily Slot Comparisons
        </h3>

        {data.daily_breakdown.map((day) => (
          <div
            key={day.day_number}
            className="rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface-1)] p-4 sm:p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-line)] pb-3">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-[var(--color-surface-2)] text-[var(--color-text)] border border-[var(--color-line)]">
                  Day {day.day_number}
                </span>
                <span className="text-xs text-[var(--color-text-3)]">
                  Planned: {day.planned_totals.calories_kcal.toFixed(0)} kcal
                  {day.logged_totals ? ` | Logged: ${day.logged_totals.calories_kcal.toFixed(0)} kcal` : ''}
                </span>
              </div>
              <span
                className={`text-xs px-2.5 py-0.5 rounded-full font-semibold ${day.is_day_complete
                  ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                  : 'bg-zinc-500/10 text-zinc-400 border border-zinc-500/30'
                  }`}
              >
                {day.is_day_complete ? 'All Slots Confirmed' : 'Partial / Incomplete'}
              </span>
            </div>

            <div className="space-y-3">
              {day.slots.map((slot: SlotNutrientComparison) => (
                <div
                  key={slot.slot_id}
                  className={`p-3.5 rounded-xl border text-xs transition-colors ${slot.is_linked
                    ? 'border-emerald-500/30 bg-emerald-500/5'
                    : slot.is_eligible
                      ? 'border-[var(--color-line)] bg-[var(--color-surface-2)]'
                      : 'border-dashed border-[var(--color-line)] bg-transparent opacity-60'
                    }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2">
                      <span className="uppercase text-[10px] font-bold tracking-wider px-2 py-0.5 rounded-md bg-[var(--color-surface-2)] text-[var(--color-text-2)] border border-[var(--color-line)]">
                        {slot.meal_category}
                      </span>
                      <strong className="text-sm font-semibold text-[var(--color-text)]">
                        {slot.dish_name || 'Empty Slot'}
                      </strong>
                      {slot.portion_weight_g && (
                        <span className="text-[var(--color-text-3)] font-mono">
                          ({slot.portion_weight_g}g planned)
                        </span>
                      )}
                    </div>

                    <div>
                      {slot.is_linked ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                          <CheckCircle2 className="w-3 h-3" /> Logged as Consumed
                        </span>
                      ) : slot.is_eligible ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/30">
                          <Clock className="w-3 h-3" /> Planned (Not Logged)
                        </span>
                      ) : (
                        <span className="text-[10px] text-[var(--color-text-3)]">No Dish Assigned</span>
                      )}
                    </div>
                  </div>

                  {slot.is_linked && slot.planned_nutrients && slot.logged_nutrients ? (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-2 pt-2 border-t border-[var(--color-line)]">
                      <div className="p-2 rounded-lg bg-[var(--color-surface-1)]">
                        <span className="text-[10px] text-[var(--color-text-3)] block">Calories</span>
                        <span className="font-mono text-xs font-semibold text-[var(--color-text)]">
                          {slot.logged_nutrients.calories_kcal.toFixed(0)} kcal
                        </span>
                        <div className="text-[10px]">
                          {formatDifference(slot.nutrient_differences?.calories_kcal, 'kcal')}
                        </div>
                      </div>
                      <div className="p-2 rounded-lg bg-[var(--color-surface-1)]">
                        <span className="text-[10px] text-[var(--color-text-3)] block">Protein</span>
                        <span className="font-mono text-xs font-semibold text-[var(--color-text)]">
                          {slot.logged_nutrients.protein_g.toFixed(1)} g
                        </span>
                        <div className="text-[10px]">
                          {formatDifference(slot.nutrient_differences?.protein_g, 'g')}
                        </div>
                      </div>
                      <div className="p-2 rounded-lg bg-[var(--color-surface-1)]">
                        <span className="text-[10px] text-[var(--color-text-3)] block">Carbs</span>
                        <span className="font-mono text-xs font-semibold text-[var(--color-text)]">
                          {slot.logged_nutrients.carbohydrates_g.toFixed(1)} g
                        </span>
                        <div className="text-[10px]">
                          {formatDifference(slot.nutrient_differences?.carbohydrates_g, 'g')}
                        </div>
                      </div>
                      <div className="p-2 rounded-lg bg-[var(--color-surface-1)]">
                        <span className="text-[10px] text-[var(--color-text-3)] block">Fat</span>
                        <span className="font-mono text-xs font-semibold text-[var(--color-text)]">
                          {slot.logged_nutrients.fat_g.toFixed(1)} g
                        </span>
                        <div className="text-[10px]">
                          {formatDifference(slot.nutrient_differences?.fat_g, 'g')}
                        </div>
                      </div>
                    </div>
                  ) : slot.is_eligible ? (
                    <div className="mt-2 pt-2 border-t border-[var(--color-line)] text-[11px] text-[var(--color-text-3)] flex items-center justify-between">
                      <span>Planned Nutrition: {slot.planned_nutrients?.calories_kcal.toFixed(0) || '--'} kcal</span>
                      <span className="italic">Not confirmed in meal history</span>
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Observations */}
      {data.observations && data.observations.length > 0 && (
        <div className="rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface-1)] p-4 space-y-2">
          <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--color-text-3)]">
            Progress Observations
          </h4>
          <ul className="space-y-1.5 text-xs text-[var(--color-text-2)]">
            {data.observations.map((obs, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <span className="text-cyan-400">•</span>
                <span>{obs}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};

