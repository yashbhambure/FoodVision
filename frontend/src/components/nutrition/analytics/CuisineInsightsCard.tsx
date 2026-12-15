'use client';

import React, { useState, useEffect } from 'react';
import {
  Compass,
  Sparkles,
  PieChart,
  UserCheck,
  Calendar,
  Layers,
  HelpCircle,
  Info,
} from 'lucide-react';
import type { CuisineDistributionItem, CuisineInsightsResponse } from '@/types/nutrition';
import { fetchCuisineInsights } from '@/services/nutritionApi';

interface CuisineInsightsCardProps {
  timezone: string;
}

const CUISINE_COLORS: Record<string, string> = {
  indian: 'bg-orange-500',
  mexican: 'bg-emerald-500',
  italian: 'bg-rose-500',
  chinese: 'bg-amber-500',
  japanese: 'bg-red-500',
  thai: 'bg-cyan-500',
  american: 'bg-indigo-500',
  mediterranean: 'bg-teal-500',
  unclassified: 'bg-zinc-500',
};

export const CuisineInsightsCard: React.FC<CuisineInsightsCardProps> = ({ timezone }) => {
  const [period, setPeriod] = useState<'7d' | '30d' | '90d' | 'all'>('30d');
  const [data, setData] = useState<CuisineInsightsResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    const loadCuisineInsights = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const res = await fetchCuisineInsights({ period, timezone });
        if (isMounted) {
          setData(res);
        }
      } catch (err: unknown) {
        if (isMounted) {
          setError(err instanceof Error ? err.message : 'Failed to load cuisine insights.');
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };

    loadCuisineInsights();
    return () => {
      isMounted = false;
    };
  }, [period, timezone]);

  return (
    <div className="rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface-1)] p-5 space-y-5">
      {/* Header & Period Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-0.5">
          <h3 className="text-sm font-bold text-[var(--color-text)] flex items-center gap-2">
            <Compass className="w-4 h-4 text-cyan-400" />
            Cuisine &amp; Diversity Insights
          </h3>
          <p className="text-xs text-[var(--color-text-3)]">
            Distribution of actually logged meals compared with profile preferences &amp; planned cuisines
          </p>
        </div>

        {/* Period Selector Tabs */}
        <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-line)] text-xs">
          {(['7d', '30d', '90d', 'all'] as const).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPeriod(p)}
              className={`px-2.5 py-1 rounded-lg font-medium transition-colors cursor-pointer ${
                period === p
                  ? 'bg-[var(--color-surface-1)] text-cyan-400 font-semibold shadow-xs'
                  : 'text-[var(--color-text-3)] hover:text-[var(--color-text)]'
              }`}
            >
              {p === '7d' ? '7 Days' : p === '30d' ? '30 Days' : p === '90d' ? '90 Days' : 'All Time'}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="py-8 text-center text-xs text-[var(--color-text-3)] animate-pulse">
          <Sparkles className="w-5 h-5 mx-auto text-cyan-400 animate-spin mb-2" />
          Aggregating cuisine patterns...
        </div>
      ) : error ? (
        <div className="p-3.5 rounded-xl border border-rose-500/30 bg-rose-500/10 text-xs text-rose-300">
          {error}
        </div>
      ) : !data || data.total_logged_meals === 0 ? (
        <div className="py-8 text-center text-xs text-[var(--color-text-3)] space-y-1">
          <p className="font-semibold text-[var(--color-text-2)]">No logged meals for this period</p>
          <p>Record your meals to see how your cuisine distribution compares to your preferences.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Visual Stacked Distribution Bar */}
          <div className="space-y-2">
            <div className="flex justify-between items-center text-xs text-[var(--color-text-3)]">
              <span>Logged Cuisine Proportions ({data.total_logged_meals} total meals)</span>
              <span>
                {data.total_identified_meals} identified | {data.unclassified_count} unclassified
              </span>
            </div>
            <div className="h-4 rounded-full bg-[var(--color-surface-2)] overflow-hidden flex">
              {data.distribution.map((item: CuisineDistributionItem) => {
                const color =
                  CUISINE_COLORS[item.cuisine.toLowerCase()] ||
                  (item.is_unclassified ? 'bg-zinc-600' : 'bg-cyan-500');
                return (
                  <div
                    key={item.cuisine}
                    className={`${color} h-full transition-all duration-300 hover:brightness-125`}
                    style={{ width: `${item.percentage}%` }}
                    title={`${item.display_name}: ${item.logged_count} (${item.percentage}%)`}
                  />
                );
              })}
            </div>
          </div>

          {/* Cuisines Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
            {data.distribution.map((item: CuisineDistributionItem) => {
              const dotColor =
                CUISINE_COLORS[item.cuisine.toLowerCase()] ||
                (item.is_unclassified ? 'bg-zinc-500' : 'bg-cyan-400');
              return (
                <div
                  key={item.cuisine}
                  className={`p-3 rounded-xl border text-xs space-y-1.5 transition-colors ${
                    item.is_unclassified
                      ? 'border-dashed border-[var(--color-line)] bg-[var(--color-surface-2)]'
                      : 'border-[var(--color-line)] bg-[var(--color-surface-2)]'
                  }`}
                >
                  <div className="flex items-center gap-1.5">
                    <span className={`w-2 h-2 rounded-full ${dotColor}`} />
                    <span className="font-semibold text-[var(--color-text)] truncate">
                      {item.display_name}
                    </span>
                  </div>
                  <div className="flex justify-between items-center font-mono text-[11px]">
                    <span className="text-[var(--color-text-3)]">{item.logged_count} logged</span>
                    <span className="font-bold text-[var(--color-text-2)]">{item.percentage}%</span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Distinct Comparison Section: Preferences & Planned Cuisines */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
            {/* Panel A: Explicit Profile Preferences */}
            <div className="p-4 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] space-y-2 shadow-xs">
              <div className="flex items-center gap-2 text-xs font-bold text-[var(--color-text)]">
                <UserCheck className="w-4 h-4 text-emerald-400" />
                <span>Profile Dietary Preferences</span>
              </div>
              <p className="text-[11px] text-[var(--color-text-3)] leading-relaxed">
                Explicitly configured cuisines in your personalized nutrition profile.
              </p>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {data.explicit_profile_cuisines.length > 0 ? (
                  data.explicit_profile_cuisines.map((c) => (
                    <span
                      key={c}
                      className="text-xs px-2.5 py-0.5 rounded-full font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 capitalize"
                    >
                      {c}
                    </span>
                  ))
                ) : (
                  <span className="text-xs text-[var(--color-text-3)] italic">
                    No preferred cuisines set in profile
                  </span>
                )}
              </div>
            </div>

            {/* Panel B: Planned Meal Plan Cuisines */}
            <div className="p-4 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] space-y-2 shadow-xs">
              <div className="flex items-center gap-2 text-xs font-bold text-[var(--color-text)]">
                <Layers className="w-4 h-4 text-cyan-400" />
                <span>Planned Meal Plan Cuisines</span>
              </div>
              <p className="text-[11px] text-[var(--color-text-3)] leading-relaxed">
                Cuisines present across your saved meal plans.
              </p>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {data.planned_plan_cuisines.length > 0 ? (
                  data.planned_plan_cuisines.map((c) => (
                    <span
                      key={c}
                      className="text-xs px-2.5 py-0.5 rounded-full font-medium bg-cyan-500/10 text-cyan-400 border border-cyan-500/30 capitalize"
                    >
                      {c}
                    </span>
                  ))
                ) : (
                  <span className="text-xs text-[var(--color-text-3)] italic">
                    No cuisines in saved meal plans
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Invariant Footer Note */}
          <div className="rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] p-3 text-[11px] text-[var(--color-text-3)] flex items-start gap-2 shadow-xs">
            <Info className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              <strong>Source Distinction:</strong> The logged cuisine distribution above represents foods
              actually recorded in your meal history. Planned cuisines represent meal plans generated in the
              planner and are kept distinct from consumption records.
            </p>
          </div>

          {/* Observations */}
          {data.observations && data.observations.length > 0 && (
            <div className="pt-2 border-t border-[var(--color-line)] space-y-1">
              <span className="text-[10px] uppercase font-bold text-[var(--color-text-3)] tracking-wider">
                Factual Diversity Observations
              </span>
              <ul className="text-xs text-[var(--color-text-2)] space-y-1">
                {data.observations.map((obs, i) => (
                  <li key={i} className="flex items-start gap-1.5">
                    <span className="text-cyan-400 font-bold">•</span>
                    <span>{obs}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

