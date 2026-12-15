'use client';

import React, { useState } from 'react';
import {
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Filter,
  Flame,
  Loader2,
  Sliders,
  Sparkles,
} from 'lucide-react';
import type {
  DietaryPreferences,
  MealCategory,
  NutritionTargets,
  PlanningPeriod,
  UserNutritionProfile,
} from '@/types/nutrition';

interface PlannerConfigPanelProps {
  profile: UserNutritionProfile | null;
  period: PlanningPeriod;
  onPeriodChange: (p: PlanningPeriod) => void;
  singleMealCategory: MealCategory;
  onSingleMealCategoryChange: (c: MealCategory) => void;
  customTargets: Partial<NutritionTargets>;
  onCustomTargetsChange: (t: Partial<NutritionTargets>) => void;
  customDietary: Partial<DietaryPreferences>;
  onCustomDietaryChange: (d: Partial<DietaryPreferences>) => void;
  onGenerate: () => void;
  isGenerating: boolean;
  className?: string;
}

export const PlannerConfigPanel: React.FC<PlannerConfigPanelProps> = ({
  profile,
  period,
  onPeriodChange,
  singleMealCategory,
  onSingleMealCategoryChange,
  customTargets,
  onCustomTargetsChange,
  customDietary,
  onCustomDietaryChange,
  onGenerate,
  isGenerating,
  className = '',
}) => {
  const [showAdvanced, setShowAdvanced] = useState(false);

  const horizonOptions: Array<{ key: PlanningPeriod; label: string; desc: string }> = [
    { key: '1_day', label: '1 Day', desc: 'Daily plan' },
    { key: '3_day', label: '3 Days', desc: 'Weekend / mini plan' },
    { key: '7_day', label: '7 Days', desc: 'Complete week rotation' },
    { key: 'single_meal', label: 'Single Meal', desc: 'Individual dish slot' },
  ];

  const dietaryFlags: Array<{ key: keyof DietaryPreferences; label: string }> = [
    { key: 'is_vegetarian', label: 'Vegetarian' },
    { key: 'is_vegan', label: 'Vegan' },
    { key: 'is_gluten_free', label: 'Gluten-Free' },
    { key: 'is_dairy_free', label: 'Dairy-Free' },
    { key: 'is_nut_free', label: 'Nut-Free' },
  ];

  const handleToggleDietary = (flag: keyof DietaryPreferences) => {
    const current = customDietary[flag] ?? profile?.dietary[flag] ?? false;
    onCustomDietaryChange({
      ...customDietary,
      [flag]: !current,
    });
  };

  const currentCals =
    customTargets.calories_kcal ?? profile?.targets.calories_kcal ?? 2000;

  return (
    <div
      className={`rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface-1)] p-5 sm:p-6 shadow-md space-y-5 ${className}`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--color-line)] pb-4">
        <div>
          <h3 className="font-bold text-base text-[var(--color-text)]">
            Meal Plan Parameters
          </h3>
          <p className="text-xs text-[var(--color-text-3)] font-mono">
            Deterministic multi-objective optimization based on caloric fitness &amp; variety
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAdvanced(!showAdvanced)}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--color-accent)] hover:brightness-110 self-start sm:self-center"
        >
          <Sliders className="w-3.5 h-3.5" />
          <span>{showAdvanced ? 'Hide Custom Constraints' : 'Customize Constraints'}</span>
          {showAdvanced ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
        </button>
      </div>

      {/* 1. Planning Horizon Grid */}
      <div className="space-y-2">
        <label className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-3)] block font-mono">
          Planning Horizon
        </label>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {horizonOptions.map((opt) => {
            const isSelected = period === opt.key;
            return (
              <button
                type="button"
                key={opt.key}
                onClick={() => onPeriodChange(opt.key)}
                className={`p-3 rounded-xl border text-left transition-all ${isSelected
                    ? 'border-[var(--color-accent)] bg-[var(--color-accent)]/15 text-[var(--color-text)] shadow-xs ring-1 ring-[var(--color-accent)]/30'
                    : 'border-[var(--color-line)] bg-[var(--color-surface-2)] text-[var(--color-text-3)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-3)]'
                  }`}
              >
                <div className="font-bold text-xs sm:text-sm text-[var(--color-text)]">{opt.label}</div>
                <div className="text-[11px] opacity-80 mt-0.5">{opt.desc}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. If Single Meal, Choose Meal Category */}
      {period === 'single_meal' && (
        <div className="space-y-2 p-3.5 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)]">
          <label className="text-xs font-semibold text-[var(--color-text-2)] block">
            Target Slot Category
          </label>
          <div className="grid grid-cols-4 gap-2">
            {(['breakfast', 'lunch', 'snack', 'dinner'] as MealCategory[]).map((cat) => (
              <button
                type="button"
                key={cat}
                onClick={() => onSingleMealCategoryChange(cat)}
                className={`py-2 rounded-xl text-xs font-semibold capitalize border transition-all ${singleMealCategory === cat
                    ? 'border-[var(--color-accent)] bg-[var(--color-accent)]/20 text-[var(--color-text)]'
                    : 'border-[var(--color-line)] bg-[var(--color-surface-1)] text-[var(--color-text-3)]'
                  }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* 3. Advanced Overrides (Dietary & Calorie targets) */}
      {showAdvanced && (
        <div className="space-y-4 pt-2 border-t border-[var(--color-line)] animate-in fade-in duration-200">
          {/* Target Calories Override */}
          <div className="space-y-1.5">
            <div className="flex justify-between items-center text-xs">
              <span className="font-semibold text-[var(--color-text-2)] flex items-center gap-1.5">
                <Flame className="w-3.5 h-3.5 text-amber-400" />
                Daily Caloric Target Override
              </span>
              <span className="font-mono text-[var(--color-text-3)]">{currentCals} kcal</span>
            </div>
            <div className="flex items-center gap-3">
              <input
                type="range"
                min="1000"
                max="4000"
                step="50"
                value={currentCals}
                onChange={(e) =>
                  onCustomTargetsChange({
                    ...customTargets,
                    calories_kcal: parseFloat(e.target.value),
                  })
                }
                className="flex-1 accent-[var(--color-accent)]"
              />
              <span className="font-mono text-xs text-[var(--color-text)] w-16 text-right">
                {currentCals} kcal
              </span>
            </div>
          </div>

          {/* Authentic Dietary Flags */}
          <div className="space-y-2">
            <span className="text-xs font-semibold text-[var(--color-text-2)] block">
              Active Dietary Restrictions
            </span>
            <div className="flex flex-wrap gap-2">
              {dietaryFlags.map((flag) => {
                const isActive =
                  customDietary[flag.key] ?? profile?.dietary[flag.key] ?? false;
                return (
                  <button
                    type="button"
                    key={flag.key}
                    onClick={() => handleToggleDietary(flag.key)}
                    className={`px-3 py-1.5 rounded-xl border text-xs font-medium transition-all ${isActive
                        ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300 font-semibold'
                        : 'border-[var(--color-line)] bg-[var(--color-surface-2)] text-[var(--color-text-3)] hover:text-[var(--color-text)]'
                      }`}
                  >
                    {flag.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* 4. Primary Generate Action */}
      <div className="flex items-center justify-end gap-3 pt-2">
        <button
          type="button"
          disabled={isGenerating}
          onClick={onGenerate}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl text-xs sm:text-sm font-bold bg-gradient-to-r from-[var(--color-accent)] via-indigo-600 to-cyan-500 hover:brightness-110 text-white shadow-lg shadow-[var(--color-accent)]/20 transition-all disabled:opacity-50 cursor-pointer"
        >
          {isGenerating ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Sparkles className="w-4 h-4" />
          )}
          <span>{isGenerating ? 'Generating Deterministic Plan...' : 'Generate Meal Plan'}</span>
        </button>
      </div>
    </div>
  );
};

