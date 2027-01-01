'use client';

import { scheduleRequest } from '@/services/scheduleRequest';
import React, { useState, useEffect, useCallback } from 'react';
import {
  Sparkles,
  PieChart,
  Repeat,
  AlertTriangle,
  TrendingUp,
  TrendingDown,
  Minus,
  HelpCircle,
  RefreshCw,
  Info,
  Layers,
  Flame,
} from 'lucide-react';
import type { AdvancedNutritionInsightsResponse, WeekOverWeekDelta } from '@/types';
import { fetchAdvancedNutritionInsights } from '@/services/api';

interface AdvancedNutritionInsightsCardProps {
  timezone?: string;
  endDate?: string;
  profileId?: string;
}

export const AdvancedNutritionInsightsCard: React.FC<AdvancedNutritionInsightsCardProps> = ({
  timezone = 'Asia/Kolkata',
  endDate,
  profileId,
}) => {
  const [data, setData] = useState<AdvancedNutritionInsightsResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedDays, setSelectedDays] = useState<number>(7);

  const loadInsights = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetchAdvancedNutritionInsights({
        days: selectedDays,
        endDate,
        timezone,
        profileId,
      });
      setData(res);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to load nutrition insights.';
      setError(msg);
    } finally {
      setIsLoading(false);
    }
  }, [selectedDays, endDate, timezone, profileId]);

  useEffect(() => scheduleRequest(() => {
    loadInsights();
  }), [loadInsights]);

  const renderTrendBadge = (label: string, delta: WeekOverWeekDelta | null | undefined, unit: string) => {
    if (!delta || delta.direction === 'insufficient_data') {
      return (
        <div className="flex items-center justify-between p-3 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-line)]">
          <div>
            <div className="text-xs text-[var(--color-text-3)]">{label}</div>
            <div className="text-sm font-semibold text-[var(--color-text)]">
              {delta?.current_period_average !== null && delta?.current_period_average !== undefined
                ? `${delta.current_period_average} ${unit}`
                : '—'}
            </div>
          </div>
          <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-slate-500/10 text-slate-400 border border-slate-500/20">
            <HelpCircle className="w-3 h-3" />
            No baseline
          </span>
        </div>
      );
    }

    const isUp = delta.direction === 'increased';
    const isDown = delta.direction === 'decreased';
    const isStable = delta.direction === 'stable';

    return (
      <div className="flex items-center justify-between p-3 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-line)]">
        <div>
          <div className="text-xs text-[var(--color-text-3)]">{label}</div>
          <div className="text-sm font-semibold text-[var(--color-text)]">
            {delta.current_period_average !== null ? `${delta.current_period_average} ${unit}` : '—'}
          </div>
        </div>
        <div className="text-right">
          <span
            className={`inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-full ${
              isUp
                ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                : isDown
                ? 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/20'
                : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
            }`}
          >
            {isUp && <TrendingUp className="w-3 h-3" />}
            {isDown && <TrendingDown className="w-3 h-3" />}
            {isStable && <Minus className="w-3 h-3" />}
            {delta.percentage_delta !== null
              ? `${delta.percentage_delta > 0 ? '+' : ''}${delta.percentage_delta}%`
              : 'Stable'}
          </span>
          {delta.previous_period_average !== null && (
            <div className="text-[10px] text-[var(--color-text-3)] mt-0.5">
              prev: {delta.previous_period_average} {unit}
            </div>
          )}
        </div>
      </div>
    );
  };

  const getDiversityGradeColor = (grade: string) => {
    switch (grade) {
      case 'diverse':
        return 'text-emerald-400 bg-emerald-500/10 border-emerald-500/30';
      case 'high':
        return 'text-cyan-400 bg-cyan-500/10 border-cyan-500/30';
      case 'moderate':
        return 'text-amber-400 bg-amber-500/10 border-amber-500/30';
      default:
        return 'text-rose-400 bg-rose-500/10 border-rose-500/30';
    }
  };

  return (
    <div className="rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface-1)] p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--color-line)] pb-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-purple-500/10 text-purple-400 border border-purple-500/20">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-[var(--color-text)]">
              Advanced Nutrition Insights &amp; Pattern Analysis
            </h3>
            <p className="text-xs text-[var(--color-text-3)]">
              Food diversity metrics, slot distributions, and week-over-week nutritional shifts
            </p>
          </div>
        </div>

        {/* Controls */}
        <div className="flex items-center gap-2">
          <select
            value={selectedDays}
            onChange={(e) => setSelectedDays(Number(e.target.value))}
            aria-label="Select observation period"
            className="text-xs px-3 py-1.5 rounded-lg bg-[var(--color-surface-2)] border border-[var(--color-line)] text-[var(--color-text)] focus:outline-hidden"
          >
            <option value={7}>Last 7 Days</option>
            <option value={14}>Last 14 Days</option>
            <option value={21}>Last 21 Days</option>
            <option value={30}>Last 30 Days</option>
          </select>
          <button
            type="button"
            onClick={() => loadInsights()}
            disabled={isLoading}
            className="p-1.5 rounded-lg bg-[var(--color-surface-2)] border border-[var(--color-line)] text-[var(--color-text-3)] hover:text-[var(--color-text)] transition-colors cursor-pointer"
            title="Refresh Insights"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-purple-400' : ''}`} />
          </button>
        </div>
      </div>

      {/* Loading & Error States */}
      {isLoading && (
        <div className="py-12 flex flex-col items-center justify-center space-y-2 text-xs text-[var(--color-text-3)]">
          <RefreshCw className="w-6 h-6 animate-spin text-purple-400" />
          <span>Computing food diversity entropy and intake distributions...</span>
        </div>
      )}

      {error && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-xs text-rose-300 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400" />
          <span>{error}</span>
        </div>
      )}

      {/* Empty State */}
      {!isLoading && !error && data && !data.has_data && (
        <div className="py-10 text-center space-y-3">
          <div className="inline-flex p-3 rounded-full bg-slate-500/10 text-slate-400">
            <Info className="w-6 h-6" />
          </div>
          <h4 className="text-sm font-semibold text-[var(--color-text)]">No Confirmed Meal Logs Yet</h4>
          <p className="text-xs text-[var(--color-text-3)] max-w-md mx-auto">
            {data.summary_takeaways[0] ||
              'Start logging your meals to unlock food diversity entropy, week-over-week trends, and monotony alerts.'}
          </p>
        </div>
      )}

      {/* Data Loaded */}
      {!isLoading && !error && data && data.has_data && (
        <div className="space-y-6">
          {/* Key Metrics Row */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="p-4 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-line)]">
              <div className="text-[11px] text-[var(--color-text-3)] flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-cyan-400" />
                Food Diversity
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-xl font-bold text-[var(--color-text)]">
                  {data.diversity_metrics.unique_foods_count}
                </span>
                <span className="text-[10px] text-[var(--color-text-3)]">
                  / {data.diversity_metrics.total_logged_entries} entries
                </span>
              </div>
              <div className="mt-2">
                <span
                  className={`text-[10px] font-semibold px-2 py-0.5 rounded-md border capitalize ${getDiversityGradeColor(
                    data.diversity_metrics.diversity_grade
                  )}`}
                >
                  {data.diversity_metrics.diversity_grade} grade
                </span>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-line)]">
              <div className="text-[11px] text-[var(--color-text-3)] flex items-center gap-1.5">
                <PieChart className="w-3.5 h-3.5 text-purple-400" />
                Shannon Entropy
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-xl font-bold text-[var(--color-text)]">
                  {data.diversity_metrics.shannon_entropy.toFixed(2)}
                </span>
                <span className="text-[10px] text-[var(--color-text-3)]">nats</span>
              </div>
              <div className="mt-2 text-[10px] text-[var(--color-text-3)]">
                Ratio: {(data.diversity_metrics.diversity_ratio * 100).toFixed(0)}% unique
              </div>
            </div>

            <div className="p-4 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-line)]">
              <div className="text-[11px] text-[var(--color-text-3)] flex items-center gap-1.5">
                <Flame className="w-3.5 h-3.5 text-amber-400" />
                Logged Days
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-xl font-bold text-[var(--color-text)]">
                  {data.logged_days_count}
                </span>
                <span className="text-[10px] text-[var(--color-text-3)]">
                  days active
                </span>
              </div>
              <div className="mt-2 text-[10px] text-[var(--color-text-3)]">
                {data.total_meals_logged} confirmed meals
              </div>
            </div>

            <div className="p-4 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-line)]">
              <div className="text-[11px] text-[var(--color-text-3)] flex items-center gap-1.5">
                <Repeat className="w-3.5 h-3.5 text-rose-400" />
                Monotony Check
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-xl font-bold text-[var(--color-text)]">
                  {data.repeated_patterns.filter((p) => p.monotony_flag).length}
                </span>
                <span className="text-[10px] text-[var(--color-text-3)]">
                  monotony flags
                </span>
              </div>
              <div className="mt-2 text-[10px] text-[var(--color-text-3)]">
                {data.diversity_metrics.unique_cuisines_count} distinct cuisines
              </div>
            </div>
          </div>

          {/* Meal Frequency Slot Distribution */}
          <div className="space-y-3">
            <h4 className="text-xs font-semibold text-[var(--color-text)] flex items-center gap-2">
              <PieChart className="w-3.5 h-3.5 text-purple-400" />
              Meal Slot Frequency Distribution
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {data.frequency_patterns.map((slot) => (
                <div
                  key={slot.meal_category}
                  className="p-3 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-line)] space-y-1.5"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="capitalize font-medium text-[var(--color-text)]">
                      {slot.meal_category}
                    </span>
                    <span className="text-[var(--color-text-3)] font-mono">
                      {slot.percentage.toFixed(0)}%
                    </span>
                  </div>
                  <div className="w-full bg-[var(--color-surface-1)] h-1.5 rounded-full overflow-hidden">
                    <div
                      className="bg-purple-500 h-full rounded-full transition-all duration-300"
                      style={{ width: `${slot.percentage}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[10px] text-[var(--color-text-3)] pt-1">
                    <span>{slot.count} meals</span>
                    <span>
                      {slot.average_calories !== null ? `~${slot.average_calories.toFixed(0)} kcal` : '—'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Week-over-Week Comparative Trends */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-semibold text-[var(--color-text)] flex items-center gap-2">
                <TrendingUp className="w-3.5 h-3.5 text-cyan-400" />
                Week-over-Week Nutrient Trend Comparison
              </h4>
              <span className="text-[10px] text-[var(--color-text-3)]">
                {data.week_over_week_trends.completeness_note}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {renderTrendBadge('Daily Calories', data.week_over_week_trends.calories, 'kcal')}
              {renderTrendBadge('Daily Protein', data.week_over_week_trends.protein_g, 'g')}
              {renderTrendBadge('Daily Carbohydrates', data.week_over_week_trends.carbs_g, 'g')}
              {renderTrendBadge('Daily Fat', data.week_over_week_trends.fat_g, 'g')}
              {renderTrendBadge('Daily Fiber', data.week_over_week_trends.fiber_g, 'g')}
              {renderTrendBadge('Daily Sodium', data.week_over_week_trends.sodium_mg, 'mg')}
            </div>
          </div>

          {/* Monotony & Repetition Alerts */}
          {data.repeated_patterns.length > 0 && (
            <div className="space-y-3">
              <h4 className="text-xs font-semibold text-[var(--color-text)] flex items-center gap-2">
                <Repeat className="w-3.5 h-3.5 text-amber-400" />
                Food Repetition &amp; Rotation Intelligence
              </h4>
              <div className="space-y-2">
                {data.repeated_patterns.map((pattern) => (
                  <div
                    key={pattern.food_id}
                    className={`p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                      pattern.monotony_flag
                        ? 'bg-amber-500/10 border-amber-500/20'
                        : 'bg-[var(--color-surface-2)] border-[var(--color-line)]'
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-[var(--color-text)]">
                          {pattern.dish_name}
                        </span>
                        <span className="text-[10px] text-[var(--color-text-3)]">
                          ({pattern.log_count} times, {pattern.percentage_of_meals.toFixed(0)}% of meals)
                        </span>
                        {pattern.monotony_flag && (
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-300 border border-amber-500/30">
                            High Monotony
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[var(--color-text-2)] mt-1">
                        {pattern.suggestion}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Actionable Takeaways */}
          {data.summary_takeaways.length > 0 && (
            <div className="p-4 rounded-xl bg-purple-500/5 border border-purple-500/20 space-y-2">
              <div className="text-xs font-semibold text-purple-300 flex items-center gap-2">
                <Sparkles className="w-3.5 h-3.5 text-purple-400" />
                Actionable AI Takeaways
              </div>
              <ul className="space-y-1">
                {data.summary_takeaways.map((item, idx) => (
                  <li key={idx} className="text-xs text-[var(--color-text-2)] flex items-start gap-2">
                    <span className="text-purple-400 mt-1">•</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Disclaimers */}
          <div className="border-t border-[var(--color-line)] pt-3 space-y-1">
            {data.disclaimers.map((disc, idx) => (
              <p key={idx} className="text-[10px] text-[var(--color-text-3)] leading-relaxed">
                {disc}
              </p>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

