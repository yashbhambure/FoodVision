'use client';

import React, { useState } from 'react';
import { X, Scale, Utensils, FileText, AlertCircle, Loader2 } from 'lucide-react';
import type { LoggedMealRecord, MealCategory, UpdateMealLogRequest } from '@/types/nutrition';
import { validatePortionInput } from '@/services/nutritionApi';

interface EditMealLogModalProps {
  isOpen: boolean;
  log: LoggedMealRecord | null;
  onClose: () => void;
  onSave: (logId: string, updates: UpdateMealLogRequest) => Promise<void>;
}

export const EditMealLogModal: React.FC<EditMealLogModalProps> = (props) =>
  props.isOpen ? <EditMealLogModalContent key={props.log?.log_id} {...props} /> : null;

const EditMealLogModalContent: React.FC<EditMealLogModalProps> = ({
  isOpen,
  log,
  onClose,
  onSave,
}) => {
  const [weight, setWeight] = useState<string>(String(log?.consumed_weight_g ?? ''));
  const [category, setCategory] = useState<MealCategory>(log?.meal_category ?? 'breakfast');
  const [notes, setNotes] = useState<string>(log?.notes ?? '');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);


  if (!isOpen || !log) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const valResult = validatePortionInput(weight);
    if (!valResult.valid || valResult.value === undefined) {
      setError(valResult.error || 'Invalid portion weight.');
      return;
    }

    if (notes.length > 250) {
      setError('Notes must not exceed 250 characters.');
      return;
    }

    const updates: UpdateMealLogRequest = {
      consumed_weight_g: valResult.value,
      meal_category: category,
      notes: notes.trim() || undefined,
    };

    try {
      setIsSubmitting(true);
      await onSave(log.log_id, updates);
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to update meal log.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const categories: { id: MealCategory; label: string }[] = [
    { id: 'breakfast', label: 'Breakfast' },
    { id: 'lunch', label: 'Lunch' },
    { id: 'snack', label: 'Snack' },
    { id: 'dinner', label: 'Dinner' },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs transition-opacity"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-meal-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface-1)] p-6 shadow-2xl space-y-5 animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between border-b border-[var(--color-line)] pb-4">
          <div className="min-w-0 space-y-0.5">
            <h3 id="edit-meal-title" className="text-base font-bold text-[var(--color-text)]">
              Edit Consumed Meal
            </h3>
            <p className="text-xs text-[var(--color-text-3)] truncate max-w-[280px]">
              {log.dish_name}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="p-1.5 rounded-lg text-[var(--color-text-3)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-2)] transition-colors"
            aria-label="Close edit dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 flex items-start gap-2.5 text-xs text-rose-300">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Portion Weight */}
          <div className="space-y-1.5">
            <label
              htmlFor="edit-weight-input"
              className="flex items-center gap-1.5 text-xs font-semibold text-[var(--color-text)]"
            >
              <Scale className="w-3.5 h-3.5 text-[var(--color-accent)]" />
              <span>Portion Weight (grams)</span>
            </label>
            <div className="relative">
              <input
                id="edit-weight-input"
                type="number"
                step="any"
                min="1"
                max="2000"
                value={weight}
                onChange={(e) => setWeight(e.target.value)}
                required
                className="w-full rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] px-3.5 py-2.5 text-sm font-mono text-[var(--color-text)] focus:border-[var(--color-accent)] focus:outline-hidden"
              />
              <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-mono text-[var(--color-text-3)]">
                g
              </span>
            </div>
            <p className="text-[11px] text-[var(--color-text-3)]">
              Nutrients will automatically recalculate proportionally.
            </p>
          </div>

          {/* Meal Category */}
          <div className="space-y-1.5">
            <label className="flex items-center gap-1.5 text-xs font-semibold text-[var(--color-text)]">
              <Utensils className="w-3.5 h-3.5 text-[var(--color-accent)]" />
              <span>Meal Category</span>
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {categories.map((c) => {
                const active = category === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setCategory(c.id)}
                    className={`py-2 px-1 text-center rounded-xl text-xs font-medium border transition-colors capitalize cursor-pointer ${
                      active
                        ? 'border-[var(--color-accent)] bg-[var(--color-accent)]/15 text-[var(--color-accent)] font-semibold'
                        : 'border-[var(--color-line)] bg-[var(--color-surface-2)] text-[var(--color-text-2)] hover:text-[var(--color-text)]'
                    }`}
                  >
                    {c.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Notes */}
          <div className="space-y-1.5">
            <label
              htmlFor="edit-notes-input"
              className="flex items-center justify-between text-xs font-semibold text-[var(--color-text)]"
            >
              <span className="flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                <span>Personal Notes (optional)</span>
              </span>
              <span className="text-[10px] text-[var(--color-text-3)] font-mono">
                {notes.length}/250
              </span>
            </label>
            <textarea
              id="edit-notes-input"
              maxLength={250}
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Add optional notes about preparation, fullness, or context..."
              className="w-full rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] p-3 text-xs text-[var(--color-text)] focus:border-[var(--color-accent)] focus:outline-hidden resize-none"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 rounded-xl text-xs font-medium border border-[var(--color-line)] text-[var(--color-text-2)] hover:bg-[var(--color-surface-2)] transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center justify-center gap-2 px-5 py-2 rounded-xl text-xs font-semibold bg-[var(--color-accent)] text-[var(--color-on-accent)] hover:brightness-110 shadow-md transition-all cursor-pointer disabled:opacity-50"
            >
              {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Save Changes</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

