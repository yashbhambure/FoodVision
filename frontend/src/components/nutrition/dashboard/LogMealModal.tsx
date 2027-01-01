'use client';

import { scheduleRequest } from '@/services/scheduleRequest';
import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Loader2, Scale, Utensils, X } from 'lucide-react';
import type { MealCategory, PortionCalculationResultItem } from '@/types/nutrition';
import { calculatePortionNutrients, logMeal, validatePortionInput } from '@/services/nutritionApi';
import { fetchDiscoveryCatalog } from '@/services/discoveryApi';

interface LogMealModalProps {
  isOpen: boolean;
  onClose: () => void;
  onMealLogged: () => void;
  defaultCategory?: MealCategory;
}

interface DishOption {
  food_id: string;
  name: string;
  cuisine: string;
  category: string;
  reference_portion_g?: number;
}

const DEFAULT_POPULAR_DISHES: DishOption[] = [
  { food_id: 'dish_masala_dosa_001', name: 'Masala Dosa', cuisine: 'indian', category: 'breakfast', reference_portion_g: 220 },
  { food_id: 'dish_pizza_margherita_001', name: 'Pizza Margherita', cuisine: 'italian', category: 'main_course', reference_portion_g: 107 },
  { food_id: 'dish_sushi_salmon_nigiri_001', name: 'Salmon Nigiri', cuisine: 'japanese', category: 'main_course', reference_portion_g: 70 },
  { food_id: 'dish_greek_salad_001', name: 'Greek Salad', cuisine: 'mediterranean', category: 'salad', reference_portion_g: 250 },
  { food_id: 'dish_chicken_curry_001', name: 'Chicken Curry', cuisine: 'indian', category: 'main_course', reference_portion_g: 300 },
  { food_id: 'dish_tacos_al_pastor_001', name: 'Tacos al Pastor', cuisine: 'mexican', category: 'main_course', reference_portion_g: 180 },
  { food_id: 'dish_caesar_salad_001', name: 'Caesar Salad', cuisine: 'american', category: 'salad', reference_portion_g: 200 },
  { food_id: 'dish_pad_thai_001', name: 'Pad Thai', cuisine: 'thai', category: 'main_course', reference_portion_g: 350 },
];

export const LogMealModal: React.FC<LogMealModalProps> = ({
  isOpen,
  onClose,
  onMealLogged,
  defaultCategory = 'lunch',
}) => {
  const [dishes, setDishes] = useState<DishOption[]>(DEFAULT_POPULAR_DISHES);
  const [selectedFoodId, setSelectedFoodId] = useState<string>(DEFAULT_POPULAR_DISHES[0].food_id);
  const [mealCategory, setMealCategory] = useState<MealCategory>(defaultCategory);
  const [portionGrams, setPortionGrams] = useState<string>('200');
  const [notes, setNotes] = useState<string>('');

  const [loadingDishes, setLoadingDishes] = useState(false);
  const [calculating, setCalculating] = useState(false);
  const [previewNutrients, setPreviewNutrients] = useState<PortionCalculationResultItem | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Load complete catalog options from backend
  useEffect(() => scheduleRequest(() => {
    if (!isOpen) return;
    let isMounted = true;
    setLoadingDishes(true);

    fetchDiscoveryCatalog({ pageSize: 50 })
      .then((res) => {
        if (!isMounted) return;
        if (res.items && res.items.length > 0) {
          const mapped: DishOption[] = res.items.map((it) => ({
            food_id: it.food_id,
            name: it.name,
            cuisine: it.cuisine,
            category: it.category,
            reference_portion_g: it.serving_assumptions?.portion_weight_g || 150,
          }));
          setDishes(mapped);
          setSelectedFoodId((current) =>
            mapped.some((d) => d.food_id === current) ? current : mapped[0].food_id
          );
        }
      })
      .catch(() => {
        // Fallback to default dishes
      })
      .finally(() => {
        if (isMounted) setLoadingDishes(false);
      });

    return () => {
      isMounted = false;
    };
  }), [isOpen]);

  // Dynamically calculate nutrients when food or portion changes
  useEffect(() => scheduleRequest(() => {
    if (!isOpen || !selectedFoodId) return;

    const validation = validatePortionInput(portionGrams);
    if (!validation.valid || !validation.value) {
      setPreviewNutrients(null);
      setCalculating(false);
      return;
    }

    let isMounted = true;
    setCalculating(true);
    setErrorMessage(null);

    const timer = setTimeout(() => {
      calculatePortionNutrients([{ food_id: selectedFoodId, consumed_weight_g: validation.value! }])
        .then((res) => {
          if (!isMounted) return;
          if (res.items && res.items.length > 0) {
            setPreviewNutrients(res.items[0]);
          }
        })
        .catch((err) => {
          if (!isMounted) return;
          setErrorMessage(err instanceof Error ? err.message : 'Calculation error');
        })
        .finally(() => {
          if (isMounted) setCalculating(false);
        });
    }, 250);

    return () => {
      isMounted = false;
      clearTimeout(timer);
    };
  }), [isOpen, selectedFoodId, portionGrams]);

  // Close on Escape key
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const selectedDish = dishes.find((dish) => dish.food_id === selectedFoodId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validatePortionInput(portionGrams);
    if (!validation.valid || !validation.value) {
      setErrorMessage(validation.error || 'Invalid portion weight.');
      return;
    }

    try {
      setSubmitting(true);
      setErrorMessage(null);
      await logMeal({
        food_id: selectedFoodId,
        meal_category: mealCategory,
        consumed_weight_g: validation.value,
        notes: notes.trim() ? notes.trim() : undefined,
      });
      onMealLogged();
      onClose();
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to record meal log.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="log-meal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200"
    >
      <div className="relative w-full max-w-lg rounded-2xl border border-[var(--color-line-strong)] bg-[var(--color-surface-1)] p-6 shadow-2xl space-y-5">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--color-line)] pb-4">
          <div className="flex items-center gap-2.5">
            <div className="rounded-xl p-2 bg-[var(--color-accent)]/10 text-[var(--color-accent)] border border-[var(--color-accent)]/20">
              <Utensils className="w-5 h-5" />
            </div>
            <div>
              <h3 id="log-meal-title" className="text-base font-bold text-[var(--color-text)]">
                Record Consumed Meal
              </h3>
              <p className="text-xs text-[var(--color-text-3)] font-mono">
                Dynamic portion scaling powered by verified reference assays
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
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-400 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Dish Selection */}
          <div className="space-y-1.5">
            <label htmlFor="dish-select" className="text-xs font-semibold text-[var(--color-text-2)]">
              Food Item {loadingDishes && <span className="text-[10px] text-cyan-400">(Loading catalog...)</span>}
            </label>
            <select
              id="dish-select"
              aria-describedby={selectedDish ? 'dish-details' : undefined}
              value={selectedFoodId}
              onChange={(e) => setSelectedFoodId(e.target.value)}
              className="w-full text-ellipsis rounded-xl border border-[var(--color-ctrl-border,#667794)] bg-[var(--color-surface-2)] px-3.5 py-2.5 text-sm text-[var(--color-text)] focus:border-[var(--color-accent)] focus:outline-hidden"
            >
              {dishes.map((dish) => (
                <option key={dish.food_id} value={dish.food_id}>
                  {dish.name}
                </option>
              ))}
            </select>
            {selectedDish && (
              <p id="dish-details" className="text-xs capitalize [overflow-wrap:anywhere] text-[var(--color-text-3)]">
                {selectedDish.cuisine.replace(/_/g, ' ')} · {selectedDish.category.replace(/_/g, ' ')}
              </p>
            )}
          </div>

          {/* Meal Category */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[var(--color-text-2)]">Meal Slot</label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {(['breakfast', 'lunch', 'snack', 'dinner'] as MealCategory[]).map((cat) => (
                <button
                  type="button"
                  key={cat}
                  onClick={() => setMealCategory(cat)}
                  className={`py-2 rounded-xl text-xs font-semibold capitalize border transition-all ${
                    mealCategory === cat
                      ? 'border-[var(--color-accent)] bg-[var(--color-accent)]/15 text-[var(--color-text)] shadow-xs'
                      : 'border-[var(--color-line)] bg-[var(--color-surface-2)] text-[var(--color-text-3)] hover:text-[var(--color-text)]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {/* Portion Weight Input */}
          <div className="space-y-1.5">
            <div className="flex flex-wrap justify-between items-center gap-x-2">
              <label htmlFor="portion-input" className="text-xs font-semibold text-[var(--color-text-2)] flex items-center gap-1">
                <Scale className="w-3.5 h-3.5 text-cyan-400" />
                <span>Portion Weight (Grams)</span>
              </label>
              <span className="text-[11px] font-mono text-[var(--color-text-3)]">1.0g – 2000.0g</span>
            </div>
            <div className="relative">
              <input
                id="portion-input"
                type="number"
                min="1"
                max="2000"
                step="1"
                value={portionGrams}
                onChange={(e) => setPortionGrams(e.target.value)}
                placeholder="200"
                className="w-full rounded-xl border border-[var(--color-ctrl-border,#667794)] bg-[var(--color-surface-2)] px-3.5 py-2.5 text-sm font-mono text-[var(--color-text)] focus:border-[var(--color-accent)] focus:outline-hidden"
              />
              <span className="absolute right-3.5 top-2.5 text-xs font-mono text-[var(--color-text-3)]">grams</span>
            </div>
          </div>

          {/* Live Calculated Nutrients Preview */}
          <div className="rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] p-3.5 space-y-2">
            <div className="flex justify-between items-center text-xs">
              <span className="font-semibold text-[var(--color-text-3)] uppercase tracking-wider text-[10px]">
                Calculated Nutritional Value
              </span>
              {calculating && <Loader2 className="w-3.5 h-3.5 animate-spin text-cyan-400" />}
            </div>

            {previewNutrients ? (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center pt-1">
                <div className="rounded-lg bg-[var(--color-surface-1)] p-2">
                  <span className="text-[10px] text-[var(--color-text-3)] block font-mono">Calories</span>
                  <span className="text-sm font-bold font-mono text-amber-400">
                    {Math.round(previewNutrients.nutrients.calories_kcal)} kcal
                  </span>
                </div>
                <div className="rounded-lg bg-[var(--color-surface-1)] p-2">
                  <span className="text-[10px] text-[var(--color-text-3)] block font-mono">Protein</span>
                  <span className="text-sm font-bold font-mono text-emerald-400">
                    {previewNutrients.nutrients.protein_g.toFixed(1)}g
                  </span>
                </div>
                <div className="rounded-lg bg-[var(--color-surface-1)] p-2">
                  <span className="text-[10px] text-[var(--color-text-3)] block font-mono">Carbs</span>
                  <span className="text-sm font-bold font-mono text-cyan-400">
                    {previewNutrients.nutrients.carbohydrates_g.toFixed(1)}g
                  </span>
                </div>
                <div className="rounded-lg bg-[var(--color-surface-1)] p-2">
                  <span className="text-[10px] text-[var(--color-text-3)] block font-mono">Fat</span>
                  <span className="text-sm font-bold font-mono text-purple-400">
                    {previewNutrients.nutrients.fat_g.toFixed(1)}g
                  </span>
                </div>
              </div>
            ) : (
              <span className="text-xs text-[var(--color-text-3)] italic">Enter a valid portion weight to view calculated values.</span>
            )}
          </div>

          {/* Optional Notes */}
          <div className="space-y-1.5">
            <label htmlFor="meal-notes" className="text-xs font-semibold text-[var(--color-text-2)]">
              Personal Notes (Optional)
            </label>
            <input
              id="meal-notes"
              type="text"
              maxLength={250}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Added side salad, extra olive oil"
              className="w-full rounded-xl border border-[var(--color-ctrl-border,#667794)] bg-[var(--color-surface-2)] px-3.5 py-2 text-xs text-[var(--color-text)] focus:border-[var(--color-accent)] focus:outline-hidden"
            />
          </div>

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
              type="submit"
              disabled={submitting || !previewNutrients}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-[var(--color-accent)] hover:brightness-110 text-[var(--color-on-accent)] shadow-sm transition-all disabled:opacity-50 cursor-pointer"
            >
              {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
              <span>{submitting ? 'Recording...' : 'Record Meal'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

