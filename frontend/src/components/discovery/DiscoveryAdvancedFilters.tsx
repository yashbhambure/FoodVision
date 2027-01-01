'use client';

import React, { useState } from 'react';
import {
  Activity,
  Check,
  ChevronDown,
  ChevronUp,
  Filter,
  Info,
  Plus,
  RotateCcw,
  ShieldAlert,
  X,
} from 'lucide-react';
import type { DiscoverySearchParams } from '@/types/discovery';

const MEAL_TYPES = ['breakfast', 'lunch', 'dinner', 'snack', 'dessert'];

interface DiscoveryAdvancedFiltersProps {
  params: DiscoverySearchParams;
  onUpdateParams: (newParams: Partial<DiscoverySearchParams>) => void;
  onResetAll: () => void;
  isOpen: boolean;
  onToggleOpen: () => void;
  className?: string;
}

export const DiscoveryAdvancedFilters: React.FC<DiscoveryAdvancedFiltersProps> = ({
  params,
  onUpdateParams,
  onResetAll,
  isOpen,
  onToggleOpen,
  className = '',
}) => {
  const [incInput, setIncInput] = useState<string>('');
  const [excInput, setExcInput] = useState<string>('');

  const currentInc: string[] = Array.isArray(params.include_ingredients)
    ? params.include_ingredients
    : params.include_ingredients
    ? params.include_ingredients.split(',').map((s) => s.trim()).filter(Boolean)
    : [];

  const currentExc: string[] = Array.isArray(params.exclude_ingredients)
    ? params.exclude_ingredients
    : params.exclude_ingredients
    ? params.exclude_ingredients.split(',').map((s) => s.trim()).filter(Boolean)
    : [];

  const handleAddIncluded = () => {
    const clean = incInput.trim().toLowerCase();
    if (clean && !currentInc.includes(clean)) {
      onUpdateParams({ include_ingredients: [...currentInc, clean] });
      setIncInput('');
    }
  };

  const handleRemoveIncluded = (ing: string) => {
    onUpdateParams({ include_ingredients: currentInc.filter((i) => i !== ing) });
  };

  const handleAddExcluded = () => {
    const clean = excInput.trim().toLowerCase();
    if (clean && !currentExc.includes(clean)) {
      onUpdateParams({ exclude_ingredients: [...currentExc, clean] });
      setExcInput('');
    }
  };

  const handleRemoveExcluded = (ing: string) => {
    onUpdateParams({ exclude_ingredients: currentExc.filter((i) => i !== ing) });
  };

  const activeCount = [
    params.meal_type,
    params.is_vegetarian,
    params.is_vegan,
    params.is_gluten_free,
    params.is_dairy_free,
    params.is_nut_free,
    currentInc.length > 0,
    currentExc.length > 0,
    params.min_calories || params.max_calories,
    params.min_protein,
  ].filter(Boolean).length;

  return (
    <div className={`rounded-2xl border border-[var(--card-border)] bg-[var(--color-surface-1)] shadow-xs ${className}`}>
      {/* Header Bar */}
      <div className="flex items-center justify-between p-4 sm:p-5">
        <button
          type="button"
          onClick={onToggleOpen}
          aria-expanded={isOpen}
          aria-controls="advanced-filters-panel"
          className="min-h-[44px] flex items-center gap-2.5 text-sm font-semibold text-[var(--color-text)] hover:text-[var(--accent-cyan)] transition-colors cursor-pointer"
        >
          <Filter className="w-4 h-4 text-[var(--accent-cyan)]" />
          <span>Advanced Multi-Dimensional Filters</span>
          {activeCount > 0 && (
            <span className="rounded-full bg-[var(--accent-cyan)]/20 px-2 py-0.5 text-xs font-mono font-bold text-[var(--accent-cyan)]">
              {activeCount} active
            </span>
          )}
          {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>

        {activeCount > 0 && (
          <button
            type="button"
            onClick={onResetAll}
            className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs font-mono text-rose-400 hover:bg-rose-500/20 transition-all cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Advanced</span>
          </button>
        )}
      </div>

      {/* Expandable Filter Body */}
      {isOpen && (
        <div
          id="advanced-filters-panel"
          className="border-t border-[var(--card-border)] p-4 sm:p-6 space-y-6"
        >
          {/* Section 1: Meal Type */}
          <div className="space-y-2">
            <span className="text-xs font-mono font-semibold uppercase tracking-wider text-[var(--color-text-2)] block">
              Meal Context
            </span>
            <div className="flex flex-wrap gap-2">
              {MEAL_TYPES.map((type) => {
                const isSelected = params.meal_type?.toLowerCase() === type;
                return (
                  <button
                    key={type}
                    type="button"
                    onClick={() => onUpdateParams({ meal_type: isSelected ? undefined : type })}
                    className={`min-h-[44px] rounded-xl px-4 py-2 text-xs font-mono capitalize transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-[var(--accent-cyan)] text-[var(--color-on-accent)] font-bold shadow-xs'
                        : 'border border-[var(--card-border)] bg-[var(--color-surface-2)] text-[var(--color-text-2)] hover:text-[var(--color-text)]'
                    }`}
                  >
                    {type}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Section 2: Dietary Attributes */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono font-semibold uppercase tracking-wider text-[var(--color-text-2)]">
                Dietary Suitability (Reference Attributes)
              </span>
            </div>

            {/* Scientific Notice */}
            <div className="flex items-center gap-2 rounded-xl bg-[var(--color-surface-2)] p-2.5 text-[11px] text-[var(--color-text-3)] font-mono">
              <Info className="w-3.5 h-3.5 text-[var(--accent-cyan)] shrink-0" />
              <span>Reference catalog attributes; does NOT constitute medical or allergen-safety certification.</span>
            </div>

            <div className="flex flex-wrap gap-2">
              {[
                { key: 'is_vegetarian' as const, label: 'Vegetarian' },
                { key: 'is_vegan' as const, label: 'Vegan' },
                { key: 'is_gluten_free' as const, label: 'Gluten-Free' },
                { key: 'is_dairy_free' as const, label: 'Dairy-Free' },
                { key: 'is_nut_free' as const, label: 'Nut-Free' },
              ].map(({ key, label }) => {
                const isSelected = Boolean(params[key]);
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => onUpdateParams({ [key]: isSelected ? undefined : true })}
                    className={`min-h-[44px] inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-mono transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-emerald-500 text-black font-bold shadow-xs'
                        : 'border border-[var(--card-border)] bg-[var(--color-surface-2)] text-[var(--color-text-2)] hover:text-[var(--color-text)]'
                    }`}
                  >
                    {isSelected && <Check className="w-3.5 h-3.5" />}
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Section 3: Ingredients Include & Exclude */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Include Ingredients */}
            <div className="space-y-2 rounded-xl border border-[var(--card-border)] bg-[var(--color-surface-2)] p-3.5">
              <div className="flex items-center gap-1.5 text-xs font-mono font-semibold text-emerald-400">
                <Plus className="w-3.5 h-3.5" />
                <span>Must Contain Ingredients</span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={incInput}
                  onChange={(e) => setIncInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddIncluded();
                    }
                  }}
                  placeholder="e.g. garlic, tomato"
                  className="min-h-[44px] flex-1 rounded-lg border border-[var(--card-border)] bg-[var(--color-surface-1)] px-3 text-xs text-[var(--color-text)] focus:outline-hidden focus:border-emerald-400 font-mono"
                />
                <button
                  type="button"
                  onClick={handleAddIncluded}
                  className="min-h-[44px] px-3.5 rounded-lg bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 text-xs font-mono cursor-pointer hover:bg-emerald-500/30"
                >
                  Add
                </button>
              </div>

              {currentInc.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {currentInc.map((ing) => (
                    <span
                      key={ing}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-2 py-0.5 text-xs font-mono"
                    >
                      <span>+{ing}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveIncluded(ing)}
                        className="hover:text-rose-400 cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Exclude Ingredients */}
            <div className="space-y-2 rounded-xl border border-[var(--card-border)] bg-[var(--color-surface-2)] p-3.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs font-mono font-semibold text-rose-400">
                  <ShieldAlert className="w-3.5 h-3.5" />
                  <span>Exclude Ingredients (Discovery Filter)</span>
                </div>
              </div>
              <p className="text-[11px] leading-relaxed text-[var(--color-text-3)] font-mono">
                Ingredient exclusions help filter discovery results based on available catalog information. They do not guarantee allergen safety or account for hidden ingredients, cross-contamination, or incomplete ingredient data. Always verify ingredients with the food provider.
              </p>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={excInput}
                  onChange={(e) => setExcInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddExcluded();
                    }
                  }}
                  placeholder="e.g. peanut, cilantro"
                  className="min-h-[44px] flex-1 rounded-lg border border-[var(--card-border)] bg-[var(--color-surface-1)] px-3 text-xs text-[var(--color-text)] focus:outline-hidden focus:border-rose-400 font-mono"
                />
                <button
                  type="button"
                  onClick={handleAddExcluded}
                  className="min-h-[44px] px-3.5 rounded-lg bg-rose-500/20 text-rose-400 border border-rose-500/30 text-xs font-mono cursor-pointer hover:bg-rose-500/30"
                >
                  Exclude
                </button>
              </div>

              {currentExc.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {currentExc.map((ing) => (
                    <span
                      key={ing}
                      className="inline-flex items-center gap-1 rounded-lg bg-rose-500/10 text-rose-400 border border-rose-500/20 px-2 py-0.5 text-xs font-mono"
                    >
                      <span>−{ing}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveExcluded(ing)}
                        className="hover:text-rose-400 cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Section 4: Nutrition Bounds */}
          <div className="space-y-3 rounded-xl border border-[var(--card-border)] bg-[var(--color-surface-2)] p-4">
            <div className="flex items-center gap-2 text-xs font-mono font-semibold uppercase tracking-wider text-[var(--color-text-2)]">
              <Activity className="w-4 h-4 text-[var(--accent-cyan)]" />
              <span>Nutritional Target Bounds (Per Standard Portion)</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 text-xs font-mono">
              {/* Min Calories */}
              <div className="space-y-1">
                <label htmlFor="min-cal-input" className="text-[var(--color-text-3)] block">
                  Min Calories (kcal)
                </label>
                <input
                  id="min-cal-input"
                  type="number"
                  min="0"
                  max="2000"
                  step="50"
                  value={params.min_calories || ''}
                  onChange={(e) =>
                    onUpdateParams({ min_calories: e.target.value ? Number(e.target.value) : undefined })
                  }
                  placeholder="0"
                  className="min-h-[44px] w-full rounded-lg border border-[var(--card-border)] bg-[var(--color-surface-1)] px-3 text-xs text-[var(--color-text)]"
                />
              </div>

              {/* Max Calories */}
              <div className="space-y-1">
                <label htmlFor="max-cal-input" className="text-[var(--color-text-3)] block">
                  Max Calories (kcal)
                </label>
                <input
                  id="max-cal-input"
                  type="number"
                  min="0"
                  max="2000"
                  step="50"
                  value={params.max_calories || ''}
                  onChange={(e) =>
                    onUpdateParams({ max_calories: e.target.value ? Number(e.target.value) : undefined })
                  }
                  placeholder="1200"
                  className="min-h-[44px] w-full rounded-lg border border-[var(--card-border)] bg-[var(--color-surface-1)] px-3 text-xs text-[var(--color-text)]"
                />
              </div>

              {/* Min Protein */}
              <div className="space-y-1">
                <label htmlFor="min-prot-input" className="text-[var(--color-text-3)] block">
                  Min Protein (g)
                </label>
                <input
                  id="min-prot-input"
                  type="number"
                  min="0"
                  max="150"
                  step="5"
                  value={params.min_protein || ''}
                  onChange={(e) =>
                    onUpdateParams({ min_protein: e.target.value ? Number(e.target.value) : undefined })
                  }
                  placeholder="0"
                  className="min-h-[44px] w-full rounded-lg border border-[var(--card-border)] bg-[var(--color-surface-1)] px-3 text-xs text-[var(--color-text)]"
                />
              </div>

              {/* Max Carbs */}
              <div className="space-y-1">
                <label htmlFor="max-carbs-input" className="text-[var(--color-text-3)] block">
                  Max Carbs (g)
                </label>
                <input
                  id="max-carbs-input"
                  type="number"
                  min="0"
                  max="200"
                  step="10"
                  value={params.max_carbs || ''}
                  onChange={(e) =>
                    onUpdateParams({ max_carbs: e.target.value ? Number(e.target.value) : undefined })
                  }
                  placeholder="any"
                  className="min-h-[44px] w-full rounded-lg border border-[var(--card-border)] bg-[var(--color-surface-1)] px-3 text-xs text-[var(--color-text)]"
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

