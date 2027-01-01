'use client';

import { scheduleRequest } from '@/services/scheduleRequest';
import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Loader2, Scale, X } from 'lucide-react';
import type { DailyNutrientValues, MealPlanSlot } from '@/types/nutrition';
import { calculatePortionNutrients, validatePortionInput } from '@/services/nutritionApi';

interface PortionAdjustmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  slot: MealPlanSlot | null;
  onPortionSaved: (slotId: string, newGrams: number, newNutrients: DailyNutrientValues) => void;
}

export const PortionAdjustmentModal: React.FC<PortionAdjustmentModalProps> = (props) =>
  props.isOpen ? <PortionAdjustmentModalContent key={props.slot?.slot_id} {...props} /> : null;

const PortionAdjustmentModalContent: React.FC<PortionAdjustmentModalProps> = ({
  isOpen,
  onClose,
  slot,
  onPortionSaved,
}) => {
  const dish = slot?.dish;
  const initialGrams = dish ? String(Math.round(dish.portion_weight_g)) : '200';

  const [inputGrams, setInputGrams] = useState<string>(initialGrams);
  const [calculating, setCalculating] = useState(false);
  const [calculatedNutrients, setCalculatedNutrients] = useState<DailyNutrientValues | null>(
    dish ? dish.nutrients : null
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);


  // Recalculate nutrients when input changes with debounce
  useEffect(() => scheduleRequest(() => {
    if (!isOpen || !dish) return;

    const validation = validatePortionInput(inputGrams);
    if (!validation.valid || !validation.value) {
      setErrorMsg(validation.error || 'Invalid portion weight.');
      setCalculatedNutrients(null);
      setCalculating(false);
      return;
    }

    setErrorMsg(null);
    let isMounted = true;
    setCalculating(true);

    const timer = setTimeout(() => {
      calculatePortionNutrients([
        {
          food_id: dish.food_id,
          consumed_weight_g: validation.value!,
        },
      ])
        .then((res) => {
          if (!isMounted) return;
          if (res.items && res.items.length > 0) {
            setCalculatedNutrients(res.items[0].nutrients);
          }
        })
        .catch((err) => {
          if (!isMounted) return;
          setErrorMsg(err instanceof Error ? err.message : 'Calculation error');
        })
        .finally(() => {
          if (isMounted) setCalculating(false);
        });
    }, 200);

    return () => {
      isMounted = false;
      clearTimeout(timer);
    };
  }), [isOpen, dish, inputGrams]);

  // Escape key
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !slot || !dish) return null;

  const handleSave = () => {
    const validation = validatePortionInput(inputGrams);
    if (!validation.valid || !validation.value || !calculatedNutrients) {
      return;
    }
    onPortionSaved(slot.slot_id, validation.value, calculatedNutrients);
    onClose();
  };

  const originalCals = dish.nutrients.calories_kcal;
  const newCals = calculatedNutrients?.calories_kcal ?? originalCals;
  const calDelta = Math.round(newCals - originalCals);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="adjust-portion-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200"
    >
      <div className="relative w-full max-w-md rounded-2xl border border-[var(--color-line-strong)] bg-[var(--color-surface-1)] p-6 shadow-2xl space-y-5">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--color-line)] pb-4">
          <div className="flex items-center gap-2.5">
            <div className="rounded-xl p-2 bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
              <Scale className="w-5 h-5" />
            </div>
            <div>
              <h3 id="adjust-portion-title" className="text-base font-bold text-[var(--color-text)]">
                Adjust Serving Weight
              </h3>
              <p className="text-xs text-[var(--color-text-3)] font-mono">{dish.name}</p>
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
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-400 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Portion Input & Slider */}
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs font-mono">
            <span className="text-[var(--color-text-2)] font-medium">Serving Size (Grams)</span>
            <span className="text-[var(--color-text-3)]">
              Ref Standard: {Math.round(dish.reference_portion_g)}g
            </span>
          </div>

          <div className="flex items-center gap-3">
            <input
              type="range"
              min="10"
              max="1000"
              step="5"
              value={inputGrams}
              onChange={(e) => setInputGrams(e.target.value)}
              className="flex-1 accent-[var(--color-accent)]"
              aria-label="Portion size slider"
            />
            <div className="w-24 relative">
              <input
                type="number"
                min="1"
                max="2000"
                step="1"
                value={inputGrams}
                onChange={(e) => setInputGrams(e.target.value)}
                className="w-full rounded-xl border border-[var(--color-ctrl-border,#667794)] bg-[var(--color-surface-2)] px-3 py-1.5 text-sm font-mono text-[var(--color-text)] text-right pr-7"
              />
              <span className="absolute right-2 top-2 text-xs font-mono text-[var(--color-text-3)]">g</span>
            </div>
          </div>
        </div>

        {/* Recalculated Values Preview */}
        <div className="rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] p-4 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold uppercase tracking-wider text-[10px] text-[var(--color-text-3)]">
              Recalculated Nutrients
            </span>
            {calculating && <Loader2 className="w-3.5 h-3.5 animate-spin text-cyan-400" />}
          </div>

          {calculatedNutrients ? (
            <div className="space-y-2">
              <div className="flex items-baseline justify-between">
                <div className="flex items-baseline gap-1">
                  <span className="text-xl font-bold font-mono text-amber-400">
                    {Math.round(calculatedNutrients.calories_kcal)}
                  </span>
                  <span className="text-xs font-mono text-[var(--color-text-3)]">kcal</span>
                </div>
                {calDelta !== 0 && (
                  <span
                    className={`text-xs font-mono font-semibold ${calDelta > 0 ? 'text-amber-400' : 'text-emerald-400'
                      }`}
                  >
                    {calDelta > 0 ? `+${calDelta}` : `${calDelta}`} kcal
                  </span>
                )}
              </div>

              <div className="grid grid-cols-3 gap-2 text-center text-xs font-mono pt-1">
                <div className="rounded-lg bg-[var(--color-surface-1)] p-2">
                  <span className="text-[10px] text-[var(--color-text-3)] block">Protein</span>
                  <span className="font-semibold text-emerald-400">
                    {calculatedNutrients.protein_g.toFixed(1)}g
                  </span>
                </div>
                <div className="rounded-lg bg-[var(--color-surface-1)] p-2">
                  <span className="text-[10px] text-[var(--color-text-3)] block">Carbs</span>
                  <span className="font-semibold text-cyan-400">
                    {calculatedNutrients.carbohydrates_g.toFixed(1)}g
                  </span>
                </div>
                <div className="rounded-lg bg-[var(--color-surface-1)] p-2">
                  <span className="text-[10px] text-[var(--color-text-3)] block">Fat</span>
                  <span className="font-semibold text-purple-400">
                    {calculatedNutrients.fat_g.toFixed(1)}g
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <span className="text-xs text-[var(--color-text-3)] italic">Enter a valid portion to recalculate.</span>
          )}
        </div>

        {/* Action Buttons */}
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
            disabled={!calculatedNutrients || calculating}
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-[var(--color-accent)] hover:brightness-110 text-[var(--color-on-accent)] shadow-sm transition-all disabled:opacity-50 cursor-pointer"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Apply Adjusted Serving</span>
          </button>
        </div>
      </div>
    </div>
  );
};

