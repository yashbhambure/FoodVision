'use client';

import React, { useEffect, useState } from 'react';
import { AlertCircle, Loader2, RefreshCw, X } from 'lucide-react';
import type { MealPlanDishItem, MealPlanSlot } from '@/types/nutrition';
import { replaceSlotItem } from '@/services/nutritionApi';
import { RecommendationScoreBadge } from '../common/RecommendationScoreBadge';
import { NutritionProvenanceBadge } from '../common/NutritionProvenanceBadge';

interface MealReplacementModalProps {
  isOpen: boolean;
  onClose: () => void;
  slot: MealPlanSlot | null;
  allPlanSlots: MealPlanSlot[];
  onDishReplaced: (slotId: string, newDish: MealPlanDishItem) => void;
}

export const MealReplacementModal: React.FC<MealReplacementModalProps> = (props) =>
  props.isOpen ? <MealReplacementModalContent {...props} /> : null;

const MealReplacementModalContent: React.FC<MealReplacementModalProps> = ({
  isOpen,
  onClose,
  slot,
  allPlanSlots,
  onDishReplaced,
}) => {
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);


  // Escape key handler
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !slot) return null;

  const currentDish = slot.dish;

  const handleExecuteReplacement = async () => {
    if (!currentDish) return;
    try {
      setSubmitting(true);
      setErrorMessage(null);

      const otherSlots = allPlanSlots.filter((s) => s.slot_id !== slot.slot_id);

      const response = await replaceSlotItem({
        slot_id: slot.slot_id,
        current_food_id: currentDish.food_id,
        exclude_food_ids: [],
        existing_slots: otherSlots,
      });

      onDishReplaced(slot.slot_id, response.new_dish);
      onClose();
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'No eligible candidate replacement found for this slot.';
      setErrorMessage(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="replace-meal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200"
    >
      <div className="relative w-full max-w-md rounded-2xl border border-[var(--color-line-strong)] bg-[var(--color-surface-1)] p-6 shadow-2xl space-y-5">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--color-line)] pb-4">
          <div className="flex items-center gap-2.5">
            <div className="rounded-xl p-2 bg-[var(--color-accent)]/10 text-[var(--color-accent)] border border-[var(--color-accent)]/20">
              <RefreshCw className="w-5 h-5" />
            </div>
            <div>
              <h3 id="replace-meal-title" className="text-base font-bold text-[var(--color-text)]">
                Replace Meal Slot
              </h3>
              <p className="text-xs text-[var(--color-text-3)] font-mono capitalize">
                {slot.meal_category} · Day {slot.day_number}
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

        {errorMessage && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Current Slot Dish Context */}
        {currentDish ? (
          <div className="space-y-3">
            <div className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-3)]">
              Current Assigned Dish
            </div>

            <div className="rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-[var(--color-text)]">{currentDish.name}</span>
                <span className="text-xs font-mono font-bold text-amber-400">
                  {Math.round(currentDish.nutrients.calories_kcal)} kcal
                </span>
              </div>

              <div className="flex items-center gap-2">
                <NutritionProvenanceBadge provenance={currentDish.nutrition_provenance} compact />
                <span className="text-xs font-mono text-[var(--color-text-3)] capitalize">
                  · {currentDish.cuisine}
                </span>
              </div>

              <div className="pt-1">
                <RecommendationScoreBadge score={currentDish.score} />
              </div>
            </div>

            <p className="text-xs text-[var(--color-text-3)] leading-relaxed">
              Replacing will query the deterministic recommendation engine for the next-best scoring candidate dish
              matching your dietary profile, allocated calorie target ({Math.round(slot.target_calories_kcal)} kcal),
              and current variety rules.
            </p>
          </div>
        ) : (
          <p className="text-xs text-[var(--color-text-3)]">
            Slot currently has no assigned dish. Click below to query candidates.
          </p>
        )}

        {/* Actions */}
        <div className="flex items-center justify-end gap-3 pt-3 border-t border-[var(--color-line)]">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-medium text-[var(--color-text-2)] hover:bg-[var(--color-surface-2)] transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={handleExecuteReplacement}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-[var(--color-accent)] hover:brightness-110 text-[var(--color-on-accent)] shadow-sm transition-all disabled:opacity-50 cursor-pointer"
          >
            {submitting ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <RefreshCw className="w-3.5 h-3.5" />
            )}
            <span>{submitting ? 'Finding Next Candidate...' : 'Replace Dish'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

