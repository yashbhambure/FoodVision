'use client';

import React, { useEffect, useState } from 'react';
import { BookmarkCheck, CheckCircle2, Loader2, X } from 'lucide-react';
import type { MealPlanResponse, SavedPlanMetadata } from '@/types/nutrition';
import { saveMealPlan } from '@/services/nutritionApi';

interface SavePlanModalProps {
  isOpen: boolean;
  onClose: () => void;
  plan: MealPlanResponse | null;
  onPlanSaved: (savedMeta: SavedPlanMetadata) => void;
}

export const SavePlanModal: React.FC<SavePlanModalProps> = (props) =>
  props.isOpen ? <SavePlanModalContent key={props.plan?.plan_id} {...props} /> : null;

const SavePlanModalContent: React.FC<SavePlanModalProps> = ({
  isOpen,
  onClose,
  plan,
  onPlanSaved,
}) => {
  const [planName, setPlanName] = useState(plan?.plan_name || 'My Personalized Meal Plan');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);


  // Escape key handler
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !plan) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = planName.trim();
    if (!cleanName) {
      setErrorMsg('Please enter a valid plan name.');
      return;
    }
    if (cleanName.length > 100) {
      setErrorMsg('Plan name cannot exceed 100 characters.');
      return;
    }

    try {
      setSaving(true);
      setErrorMsg(null);
      const meta = await saveMealPlan(plan, cleanName);
      onPlanSaved(meta);
      onClose();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save meal plan.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="save-plan-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200"
    >
      <div className="relative w-full max-w-md rounded-2xl border border-[var(--color-line-strong)] bg-[var(--color-surface-1)] p-6 shadow-2xl space-y-5">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--color-line)] pb-4">
          <div className="flex items-center gap-2.5">
            <div className="rounded-xl p-2 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              <BookmarkCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 id="save-plan-title" className="text-base font-bold text-[var(--color-text)]">
                Save Meal Plan
              </h3>
              <p className="text-xs text-[var(--color-text-3)] font-mono">
                Store plan for offline retrieval and schedule reference
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[var(--color-text-3)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-2)] transition-colors focus:outline-hidden"
            aria-label="Close dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {errorMsg && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="plan-name-input" className="text-xs font-semibold text-[var(--color-text-2)]">
              Plan Name
            </label>
            <input
              id="plan-name-input"
              type="text"
              required
              maxLength={100}
              value={planName}
              onChange={(e) => setPlanName(e.target.value)}
              placeholder="e.g. 7-Day High Protein Mediterranean Plan"
              className="w-full rounded-xl border border-[var(--color-ctrl-border,#667794)] bg-[var(--color-surface-2)] px-3.5 py-2.5 text-sm text-[var(--color-text)] focus:border-[var(--color-accent)] focus:outline-hidden"
            />
            <div className="flex justify-between text-[11px] font-mono text-[var(--color-text-3)]">
              <span>Horizon: {plan.planning_period} ({plan.total_slots} slots)</span>
              <span>{planName.length} / 100</span>
            </div>
          </div>

          <div className="rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] p-3 text-xs font-mono text-[var(--color-text-3)] space-y-1">
            <div className="flex justify-between">
              <span>Daily Calorie Average:</span>
              <span className="text-[var(--color-text)] font-semibold">
                {Math.round(plan.daily_averages.calories_kcal)} kcal
              </span>
            </div>
            <div className="flex justify-between">
              <span>Unique Dishes:</span>
              <span className="text-emerald-400 font-semibold">{plan.diversity_stats.unique_dishes_count}</span>
            </div>
            <div className="flex justify-between">
              <span>Unique Cuisines:</span>
              <span className="text-cyan-400 font-semibold">{plan.diversity_stats.unique_cuisines_count}</span>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-[var(--color-line)]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-medium text-[var(--color-text-2)] hover:bg-[var(--color-surface-2)] transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || !planName.trim()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-md shadow-emerald-500/20 transition-all disabled:opacity-50 cursor-pointer"
            >
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
              <span>{saving ? 'Saving...' : 'Save Plan'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

