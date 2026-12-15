'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowRight,
  BookmarkCheck,
  Calendar,
  CheckCircle2,
  Eye,
  Flame,
  Layers,
  Loader2,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { MealPlanResponse, SavedPlanMetadata } from '@/types/nutrition';
import {
  deleteSavedMealPlan,
  fetchSavedMealPlan,
  fetchSavedMealPlans,
} from '@/services/nutritionApi';
import { MealPlanOverview } from '../planner/MealPlanOverview';
import { DailyPlanLayout } from '../planner/DailyPlanLayout';

export const SavedPlansView: React.FC = () => {
  const [plans, setPlans] = useState<SavedPlanMetadata[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Selected plan for full details preview
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null);
  const [activePlanDetails, setActivePlanDetails] = useState<MealPlanResponse | null>(null);
  const [loadingDetails, setLoadingDetails] = useState(false);

  // Delete confirmation modal
  const [deletingPlan, setDeletingPlan] = useState<SavedPlanMetadata | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const loadPlans = async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      else setRefreshing(true);
      setErrorMessage(null);

      const res = await fetchSavedMealPlans();
      setPlans(res.plans);
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to retrieve saved meal plans.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadPlans();
  }, []);

  const handleOpenPlan = async (planId: string) => {
    try {
      setSelectedPlanId(planId);
      setLoadingDetails(true);
      const plan = await fetchSavedMealPlan(planId);
      setActivePlanDetails(plan);
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to retrieve saved plan details.');
    } finally {
      setLoadingDetails(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingPlan) return;
    try {
      setIsDeleting(true);
      await deleteSavedMealPlan(deletingPlan.plan_id);
      if (selectedPlanId === deletingPlan.plan_id) {
        setSelectedPlanId(null);
        setActivePlanDetails(null);
      }
      setDeletingPlan(null);
      await loadPlans(true);
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to delete saved meal plan.');
    } finally {
      setIsDeleting(false);
    }
  };

  const formatDate = (isoStr: string) => {
    try {
      return new Date(isoStr).toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    } catch {
      return isoStr;
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300 pb-12">
      {/* 1. Header Section */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[var(--color-line)] pb-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <div className="rounded-xl p-2 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 shadow-xs">
              <BookmarkCheck className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[var(--color-text)]">
                  Saved Meal Plans
                </h1>
                <span className="rounded-md border border-[var(--color-line)] bg-[var(--color-surface-2)] px-2 py-0.5 text-xs font-mono text-[var(--color-text-3)]">
                  {plans.length} {plans.length === 1 ? 'plan' : 'plans'}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-[var(--color-text-3)]">
                Access, review, and reference your saved deterministic meal plans
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => loadPlans(true)}
            disabled={refreshing || loading}
            className="p-2.5 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-1)] text-[var(--color-text-2)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-2)] transition-colors focus:outline-hidden disabled:opacity-50"
            title="Refresh saved plans list"
            aria-label="Refresh saved plans list"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin text-cyan-400' : ''}`} />
          </button>

          <Link
            href="/meal-planner"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-gradient-to-r from-[var(--color-accent)] to-indigo-600 hover:brightness-110 text-white shadow-md shadow-[var(--color-accent)]/20 transition-all focus:outline-hidden"
          >
            <Plus className="w-4 h-4" />
            <span>Generate New Plan</span>
          </Link>
        </div>
      </div>

      {/* 2. Error Message */}
      {errorMessage && (
        <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4 text-xs sm:text-sm text-rose-300 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => loadPlans()}
            className="px-3 py-1.5 rounded-lg border border-rose-500/30 bg-rose-500/20 text-xs font-semibold hover:bg-rose-500/30 transition-colors"
          >
            Retry
          </button>
        </div>
      )}

      {/* 3. Loading Skeleton */}
      {loading && plans.length === 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="h-44 rounded-2xl bg-[var(--color-surface-1)] animate-pulse" />
          <div className="h-44 rounded-2xl bg-[var(--color-surface-1)] animate-pulse" />
          <div className="h-44 rounded-2xl bg-[var(--color-surface-1)] animate-pulse" />
        </div>
      )}

      {/* 4. Empty State */}
      {!loading && plans.length === 0 && (
        <div className="rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface-1)] p-12 text-center space-y-4">
          <div className="mx-auto w-16 h-16 rounded-full bg-[var(--color-surface-2)] flex items-center justify-center text-[var(--color-text-3)]">
            <BookmarkCheck className="w-8 h-8 opacity-50" />
          </div>
          <div className="space-y-1">
            <h3 className="font-bold text-base text-[var(--color-text)]">
              No Saved Meal Plans Yet
            </h3>
            <p className="text-xs text-[var(--color-text-3)] max-w-md mx-auto leading-relaxed">
              Generate a personalized meal plan tailored to your nutritional targets and dietary preferences,
              then click &ldquo;Save Meal Plan&rdquo; to store it here for offline reference.
            </p>
          </div>
          <Link
            href="/meal-planner"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold bg-[var(--color-accent)] hover:brightness-110 text-white shadow-md shadow-[var(--color-accent)]/20 transition-all cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span>Create Your First Meal Plan</span>
          </Link>
        </div>
      )}

      {/* 5. Saved Plans Grid */}
      {plans.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {plans.map((p) => {
            const isSelected = selectedPlanId === p.plan_id;

            return (
              <div
                key={p.plan_id}
                className={`rounded-2xl border transition-all p-5 flex flex-col justify-between space-y-4 shadow-sm ${
                  isSelected
                    ? 'border-[var(--color-accent)] bg-[var(--color-surface-1)] ring-1 ring-[var(--color-accent)]/30'
                    : 'border-[var(--color-line)] bg-[var(--color-surface-1)] hover:border-[var(--color-line-strong)]'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-md border border-[var(--color-accent)]/30 bg-[var(--color-accent)]/10 px-2 py-0.5 text-[10px] font-mono font-semibold uppercase tracking-wider text-[var(--color-accent)]">
                      {p.planning_period.replace('_', ' ')}
                    </span>
                    <span className="text-[11px] font-mono text-[var(--color-text-3)]">
                      {formatDate(p.created_at)}
                    </span>
                  </div>

                  <h3 className="font-bold text-base text-[var(--color-text)] tracking-tight line-clamp-1" title={p.plan_name}>
                    {p.plan_name}
                  </h3>

                  <div className="flex items-center justify-between text-xs font-mono text-[var(--color-text-3)] pt-1">
                    <span className="flex items-center gap-1">
                      <Layers className="w-3.5 h-3.5 text-cyan-400" />
                      {p.total_slots} meal slots
                    </span>
                    <span className="flex items-center gap-1 font-semibold text-amber-400">
                      <Flame className="w-3.5 h-3.5" />
                      {Math.round(p.daily_calories_avg)} kcal/day
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-3 border-t border-[var(--color-line)]">
                  <button
                    type="button"
                    onClick={() => handleOpenPlan(p.plan_id)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-[var(--color-surface-2)] border border-[var(--color-line)] text-[var(--color-text)] hover:bg-[var(--color-surface-3)] transition-colors focus:outline-hidden"
                  >
                    <Eye className="w-3.5 h-3.5 text-cyan-400" />
                    <span>View Plan</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setDeletingPlan(p)}
                    className="p-2 rounded-xl border border-rose-500/20 bg-rose-500/5 text-rose-400 hover:bg-rose-500/15 hover:text-rose-300 transition-colors focus:outline-hidden"
                    title={`Delete plan ${p.plan_name}`}
                    aria-label={`Delete ${p.plan_name}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 6. Active Plan Preview Modal / Drawer */}
      {selectedPlanId && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="view-saved-plan-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md animate-in fade-in duration-200"
        >
          <div className="relative w-full max-w-5xl max-h-[90vh] flex flex-col rounded-2xl border border-[var(--color-line-strong)] bg-[var(--color-surface-1)] shadow-2xl overflow-hidden">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-[var(--color-line)] p-5">
              <div className="flex items-center gap-2.5">
                <div className="rounded-xl p-2 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                  <BookmarkCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 id="view-saved-plan-title" className="text-base font-bold text-[var(--color-text)]">
                    {activePlanDetails?.plan_name || 'Saved Plan Details'}
                  </h3>
                  <p className="text-xs text-[var(--color-text-3)] font-mono">
                    {activePlanDetails?.planning_period} · {activePlanDetails?.total_slots} slots
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setSelectedPlanId(null);
                  setActivePlanDetails(null);
                }}
                className="p-1.5 rounded-lg text-[var(--color-text-3)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-2)] transition-colors focus:outline-hidden"
                aria-label="Close dialog"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Content */}
            <div className="overflow-y-auto p-5 space-y-6 flex-1">
              {loadingDetails && (
                <div className="py-20 flex flex-col items-center justify-center gap-3 text-[var(--color-text-3)]">
                  <Loader2 className="w-8 h-8 animate-spin text-[var(--color-accent)]" />
                  <span className="text-xs font-mono">Loading saved meal plan...</span>
                </div>
              )}

              {activePlanDetails && (
                <div className="space-y-6">
                  <MealPlanOverview
                    plan={activePlanDetails}
                    onSaveClick={() => {}}
                    onRegenerateClick={() => {}}
                    isRegenerating={false}
                  />

                  <DailyPlanLayout
                    days={activePlanDetails.days}
                    activeDayIndex={0}
                    onSelectDayIndex={() => {}}
                    onToggleLock={() => {}}
                    onOpenPortionModal={() => {}}
                    onOpenReplaceModal={() => {}}
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 7. Delete Confirmation Modal */}
      {deletingPlan && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-plan-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-150"
        >
          <div className="relative w-full max-w-md rounded-2xl border border-rose-500/30 bg-[var(--color-surface-1)] p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="rounded-xl p-2.5 bg-rose-500/10 text-rose-400 border border-rose-500/20">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 id="delete-plan-title" className="font-bold text-base text-[var(--color-text)]">
                  Delete Saved Plan?
                </h3>
                <p className="text-xs text-[var(--color-text-3)] font-mono">{deletingPlan.plan_name}</p>
              </div>
            </div>

            <p className="text-xs sm:text-sm text-[var(--color-text-2)] leading-relaxed">
              Are you sure you want to permanently delete this saved meal plan? This action cannot be undone.
              <br />
              <strong className="text-[var(--color-text)] mt-1 block">
                Note: Deleting a saved plan will NOT delete your logged meal consumption history.
              </strong>
            </p>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-[var(--color-line)]">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setDeletingPlan(null)}
                className="px-4 py-2 rounded-xl text-xs font-medium text-[var(--color-text-2)] hover:bg-[var(--color-surface-2)] transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={handleConfirmDelete}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-rose-500 hover:bg-rose-600 text-white shadow-md shadow-rose-500/20 transition-all disabled:opacity-50 cursor-pointer"
              >
                {isDeleting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                <span>{isDeleting ? 'Deleting...' : 'Delete Plan'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

