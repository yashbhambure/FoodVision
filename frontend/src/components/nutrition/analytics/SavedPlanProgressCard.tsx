'use client';

import { scheduleRequest } from '@/services/scheduleRequest';
import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  Clock,
  AlertCircle,
  HelpCircle,
  Sparkles,
  ArrowRight,
  RefreshCw,
  Bookmark,
} from 'lucide-react';
import type { PlanProgressSummary, PlansProgressResponse } from '@/types/nutrition';
import { fetchSavedPlansProgress } from '@/services/nutritionApi';

interface SavedPlanProgressCardProps {
  onSelectPlan: (planId: string) => void;
}

export const SavedPlanProgressCard: React.FC<SavedPlanProgressCardProps> = ({ onSelectPlan }) => {
  const [data, setData] = useState<PlansProgressResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const loadPlansProgress = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetchSavedPlansProgress();
      setData(res);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load saved plans progress.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => scheduleRequest(() => {
    loadPlansProgress();
  }), []);

  const renderStatusBadge = (status: string) => {
    switch (status) {
      case 'completed':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
            <CheckCircle2 className="w-3 h-3" /> Completed
          </span>
        );
      case 'in_progress':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-cyan-500/10 text-cyan-400 border border-cyan-500/30">
            <Clock className="w-3 h-3" /> In Progress
          </span>
        );
      case 'not_started':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/30">
            <AlertCircle className="w-3 h-3" /> Not Started
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-zinc-500/10 text-zinc-400 border border-zinc-500/30">
            <HelpCircle className="w-3 h-3" /> No Slots
          </span>
        );
    }
  };

  if (isLoading) {
    return (
      <div className="p-8 text-center rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface-1)] animate-pulse">
        <Sparkles className="w-6 h-6 mx-auto text-cyan-400 animate-spin mb-2" />
        <p className="text-xs text-[var(--color-text-2)]">Loading saved plans progress...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-4 rounded-xl border border-rose-500/30 bg-rose-500/10 text-xs text-rose-300 flex items-center justify-between">
        <span>{error}</span>
        <button
          type="button"
          onClick={loadPlansProgress}
          className="text-xs font-semibold underline hover:text-white cursor-pointer"
        >
          Retry
        </button>
      </div>
    );
  }

  const plans = data?.plans || [];

  if (plans.length === 0) {
    return (
      <div className="p-8 text-center rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface-1)] space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-[var(--color-surface-2)] border border-[var(--color-line)] flex items-center justify-center mx-auto text-[var(--color-text-3)]">
          <Bookmark className="w-6 h-6" />
        </div>
        <div className="space-y-1">
          <h3 className="text-sm font-bold text-[var(--color-text)]">No Saved Meal Plans</h3>
          <p className="text-xs text-[var(--color-text-3)] max-w-md mx-auto">
            You do not have any saved meal plans yet. Create and save a meal plan to monitor planned
            versus actual consumed nutrition.
          </p>
        </div>
        <Link
          href="/meal-planner"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-[var(--color-accent)] text-[var(--color-on-accent)] hover:brightness-110 transition-all shadow-sm"
        >
          <Sparkles className="w-4 h-4" /> Go to Meal Planner
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="space-y-0.5">
          <h3 className="text-sm font-bold text-[var(--color-text)] flex items-center gap-2">
            <Bookmark className="w-4 h-4 text-cyan-400" /> Saved Meal Plans Progress
          </h3>
          <p className="text-xs text-[var(--color-text-3)]">
            Track explicitly logged meals against your saved meal plans
          </p>
        </div>
        <button
          type="button"
          onClick={loadPlansProgress}
          className="p-1.5 rounded-lg border border-[var(--color-line)] text-[var(--color-text-3)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-2)] transition-colors cursor-pointer"
          title="Refresh plans"
        >
          <RefreshCw className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {plans.map((p: PlanProgressSummary) => {
          const pct = p.completion_percentage ?? 0;
          return (
            <div
              key={p.plan_id}
              className="rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface-1)] p-4 sm:p-5 flex flex-col justify-between space-y-4 hover:border-[var(--color-line-strong)] transition-all group"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-1">
                    <h4 className="text-base font-bold text-[var(--color-text)] group-hover:text-cyan-400 transition-colors">
                      {p.plan_name}
                    </h4>
                    <div className="flex items-center gap-2 text-[11px] text-[var(--color-text-3)]">
                      <span className="uppercase font-semibold tracking-wider px-1.5 py-0.5 rounded-sm bg-[var(--color-surface-2)] text-[var(--color-text-2)]">
                        {p.planning_period}
                      </span>
                      <span>•</span>
                      <span>{p.total_days} day(s)</span>
                      <span>•</span>
                      <span>{p.total_slots} total slots</span>
                    </div>
                  </div>
                  <div>{renderStatusBadge(p.completion_status)}</div>
                </div>

                {/* Progress bar */}
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-[var(--color-text-3)]">Consumption Progress</span>
                    <span className="font-mono font-semibold text-[var(--color-text)]">
                      {p.completion_percentage !== null && p.completion_percentage !== undefined
                        ? `${pct.toFixed(0)}%`
                        : 'N/A'}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-[var(--color-surface-2)] overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        p.completion_status === 'completed'
                          ? 'bg-emerald-400'
                          : p.completion_status === 'in_progress'
                          ? 'bg-cyan-400'
                          : 'bg-zinc-500'
                      }`}
                      style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-[11px] text-[var(--color-text-3)]">
                    <span>
                      {p.linked_slots_count} of {p.eligible_slots_count} slots logged
                    </span>
                    {p.unlinked_slots_count > 0 && <span>{p.unlinked_slots_count} pending</span>}
                  </div>
                </div>

                {/* Nutrition summary glance */}
                <div className="p-2.5 rounded-xl bg-[var(--color-surface-2)] text-xs flex justify-between items-center">
                  <div className="space-y-0.5">
                    <span className="text-[10px] text-[var(--color-text-3)] block uppercase tracking-wider">
                      Planned Calories
                    </span>
                    <span className="font-mono font-semibold text-[var(--color-text)]">
                      {p.planned_nutrition_summary.calories_kcal.toFixed(0)} kcal
                    </span>
                  </div>
                  <div className="space-y-0.5 text-right">
                    <span className="text-[10px] text-[var(--color-text-3)] block uppercase tracking-wider">
                      Logged Calories
                    </span>
                    <span className="font-mono font-semibold text-[var(--color-text)]">
                      {p.logged_nutrition_summary?.calories_kcal !== undefined &&
                      p.logged_nutrition_summary?.calories_kcal !== null
                        ? `${p.logged_nutrition_summary.calories_kcal.toFixed(0)} kcal`
                        : '--'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Action Button */}
              <button
                type="button"
                onClick={() => onSelectPlan(p.plan_id)}
                className="w-full inline-flex items-center justify-center gap-2 py-2 px-3 rounded-xl text-xs font-semibold bg-[var(--color-surface-2)] hover:bg-[var(--color-surface-3)] text-[var(--color-text)] border border-[var(--color-line)] transition-colors cursor-pointer group-hover:border-cyan-500/40"
              >
                <span>Compare Planned vs. Logged</span>
                <ArrowRight className="w-3.5 h-3.5 text-cyan-400 group-hover:translate-x-0.5 transition-transform" />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};

