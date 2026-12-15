'use client';

import React from 'react';
import {
  Check,
  ChevronDown,
  Leaf,
  RefreshCw,
  Scale,
  Search,
  Target,
  Utensils,
} from 'lucide-react';
import type { DietaryRestriction, WellnessGoal } from '@/types/substitution';
import {
  DIETARY_RESTRICTIONS_CONFIG,
  REFERENCE_FOODS,
  WELLNESS_GOALS_CONFIG,
} from '@/constants/substitution';

interface SubstitutionFiltersProps {
  baseFoodKey: string;
  onSelectBaseFood: (foodKey: string) => void;
  selectedRestrictions: DietaryRestriction[];
  onToggleRestriction: (restriction: DietaryRestriction) => void;
  selectedGoals: WellnessGoal[];
  onToggleGoal: (goal: WellnessGoal) => void;
  servingSize: 'small' | 'medium' | 'large' | 'custom' | null;
  onChangeServingSize: (serving: 'small' | 'medium' | 'large' | 'custom' | null) => void;
  customWeightG: number;
  onChangeCustomWeight: (weight: number) => void;
  onSearch: () => void;
  onReset: () => void;
  isLoading: boolean;
}

export const SubstitutionFilters: React.FC<SubstitutionFiltersProps> = ({
  baseFoodKey,
  onSelectBaseFood,
  selectedRestrictions,
  onToggleRestriction,
  selectedGoals,
  onToggleGoal,
  servingSize,
  onChangeServingSize,
  customWeightG,
  onChangeCustomWeight,
  onSearch,
  onReset,
  isLoading,
}) => {
  return (
    <div className="space-y-5">
      {/* 1. Base Food Selection */}
      <div className="space-y-2">
        <label
          htmlFor="base-food-select"
          className="text-xs font-mono font-semibold text-[var(--color-text)] flex items-center gap-1.5"
        >
          <Utensils className="h-3.5 w-3.5 text-[var(--accent-cyan)]" />
          <span>ORIGINAL DISH TO SUBSTITUTE</span>
        </label>
        <div className="relative">
          <select
            id="base-food-select"
            value={baseFoodKey}
            onChange={(e) => onSelectBaseFood(e.target.value)}
            disabled={isLoading}
            className="w-full appearance-none px-4 py-2.5 rounded-xl bg-[var(--color-surface-1)] border border-[var(--color-ctrl-border,#667794)] text-sm font-medium text-[var(--color-text)] focus:outline-hidden focus:ring-2 focus:ring-[var(--accent-cyan)]/40 focus:border-[var(--accent-cyan)] transition-colors cursor-pointer"
          >
            {!REFERENCE_FOODS.some((f) => f.key === baseFoodKey) && baseFoodKey && (
              <option value={baseFoodKey} className="bg-[var(--color-surface-2)] text-[var(--color-text)]">
                {baseFoodKey.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())} — (Recognized / Custom Dish)
              </option>
            )}
            {REFERENCE_FOODS.map((food) => (
              <option key={food.key} value={food.key} className="bg-[var(--color-surface-2)] text-[var(--color-text)]">
                {food.name} — ({food.category})
              </option>
            ))}
          </select>
          <ChevronDown className="absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--color-text-3)] pointer-events-none" />
        </div>
      </div>

      {/* 2. Dietary Restrictions (Hard Stage 1 Filters) */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <label className="text-xs font-mono font-semibold text-[var(--color-text)] flex items-center gap-1.5">
            <Leaf className="h-3.5 w-3.5 text-emerald-400" />
            <span>DIETARY RESTRICTIONS (STAGE 1 HARD ELIGIBILITY)</span>
          </label>
          <span className="text-[10px] font-mono text-[var(--color-text-3)]">
            Active: {selectedRestrictions.length}
          </span>
        </div>
        <p className="text-[11px] text-[var(--color-text-3)]">
          Candidates must authoritatively satisfy all active restrictions; unknown attributes are never assumed compliant.
        </p>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {DIETARY_RESTRICTIONS_CONFIG.map(({ id, label, description }) => {
            const isActive = selectedRestrictions.includes(id);
            return (
              <button
                key={id}
                type="button"
                onClick={() => onToggleRestriction(id)}
                disabled={isLoading}
                title={description}
                aria-pressed={isActive}
                className={`flex items-center justify-between p-2.5 rounded-xl border text-xs font-mono transition-all duration-150 cursor-pointer text-left min-h-[44px] ${
                  isActive
                    ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-300 shadow-[0_0_10px_rgba(16,185,129,0.15)]'
                    : 'bg-[var(--color-surface-1)] border-[var(--color-line)] text-[var(--color-text-2)] hover:border-[var(--color-line-strong)]'
                }`}
              >
                <span>{label}</span>
                {isActive && <Check className="h-3.5 w-3.5 text-emerald-400 shrink-0" />}
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. Wellness Goals (Continuous Piecewise Soft Scoring) */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <label className="text-xs font-mono font-semibold text-[var(--color-text)] flex items-center gap-1.5">
            <Target className="h-3.5 w-3.5 text-[var(--accent-cyan)]" />
            <span>WELLNESS &amp; NUTRITION GOALS (STAGE 2 SCORING)</span>
          </label>
          <span className="text-[10px] font-mono text-[var(--color-text-3)]">
            Active: {selectedGoals.length}
          </span>
        </div>
        <p className="text-[11px] text-[var(--color-text-3)]">
          Continuous, monotonic piecewise scoring functions reward improvements against baseline food metrics.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-2">
          {WELLNESS_GOALS_CONFIG.map(({ id, label, description }) => {
            const isActive = selectedGoals.includes(id);
            return (
              <button
                key={id}
                type="button"
                onClick={() => onToggleGoal(id)}
                disabled={isLoading}
                title={description}
                aria-pressed={isActive}
                className={`flex items-center justify-between p-2.5 rounded-xl border text-xs font-mono transition-all duration-150 cursor-pointer text-left min-h-[44px] ${
                  isActive
                    ? 'bg-[var(--accent-cyan)]/15 border-[var(--accent-cyan)]/50 text-[var(--accent-cyan)] shadow-[0_0_10px_rgba(66,217,232,0.15)]'
                    : 'bg-[var(--color-surface-1)] border-[var(--color-line)] text-[var(--color-text-2)] hover:border-[var(--color-line-strong)]'
                }`}
              >
                <div className="space-y-0.5">
                  <span className="block font-medium">{label}</span>
                  <span className="block text-[10px] text-[var(--color-text-3)]">{description}</span>
                </div>
                {isActive && <Check className="h-3.5 w-3.5 text-[var(--accent-cyan)] shrink-0 ml-1.5" />}
              </button>
            );
          })}
        </div>
      </div>

      {/* 4. Serving Size Selection */}
      <div className="space-y-2">
        <label className="text-xs font-mono font-semibold text-[var(--color-text)] flex items-center gap-1.5">
          <Scale className="h-3.5 w-3.5 text-purple-400" />
          <span>COMPARISON NORMALIZATION BASIS</span>
        </label>
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => onChangeServingSize(null)}
            aria-pressed={servingSize === null}
            className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-mono border transition-colors cursor-pointer flex items-center justify-center ${
              servingSize === null
                ? 'bg-purple-500/20 border-purple-500/50 text-purple-300'
                : 'bg-[var(--color-surface-1)] border-[var(--color-line)] text-[var(--color-text-2)] hover:border-[var(--color-line-strong)]'
            }`}
          >
            Per 100g (Standard Reference)
          </button>
          <button
            type="button"
            onClick={() => onChangeServingSize('small')}
            aria-pressed={servingSize === 'small'}
            className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-mono border transition-colors cursor-pointer flex items-center justify-center ${
              servingSize === 'small'
                ? 'bg-purple-500/20 border-purple-500/50 text-purple-300'
                : 'bg-[var(--color-surface-1)] border-[var(--color-line)] text-[var(--color-text-2)] hover:border-[var(--color-line-strong)]'
            }`}
          >
            Small Serving
          </button>
          <button
            type="button"
            onClick={() => onChangeServingSize('medium')}
            aria-pressed={servingSize === 'medium'}
            className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-mono border transition-colors cursor-pointer flex items-center justify-center ${
              servingSize === 'medium'
                ? 'bg-purple-500/20 border-purple-500/50 text-purple-300'
                : 'bg-[var(--color-surface-1)] border-[var(--color-line)] text-[var(--color-text-2)] hover:border-[var(--color-line-strong)]'
            }`}
          >
            Medium Serving
          </button>
          <button
            type="button"
            onClick={() => onChangeServingSize('large')}
            aria-pressed={servingSize === 'large'}
            className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-mono border transition-colors cursor-pointer flex items-center justify-center ${
              servingSize === 'large'
                ? 'bg-purple-500/20 border-purple-500/50 text-purple-300'
                : 'bg-[var(--color-surface-1)] border-[var(--color-line)] text-[var(--color-text-2)] hover:border-[var(--color-line-strong)]'
            }`}
          >
            Large Serving
          </button>
          <button
            type="button"
            onClick={() => onChangeServingSize('custom')}
            aria-pressed={servingSize === 'custom'}
            className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-mono border transition-colors cursor-pointer flex items-center justify-center ${
              servingSize === 'custom'
                ? 'bg-purple-500/20 border-purple-500/50 text-purple-300'
                : 'bg-[var(--color-surface-1)] border-[var(--color-line)] text-[var(--color-text-2)] hover:border-[var(--color-line-strong)]'
            }`}
          >
            Custom Weight
          </button>

          {servingSize === 'custom' && (
            <div className="inline-flex items-center gap-1.5">
              <input
                type="number"
                min="0.1"
                max="2000"
                step="0.1"
                value={customWeightG}
                aria-label="Custom weight in grams (0.1g to 2000g)"
                onChange={(e) => {
                  const num = Number(e.target.value);
                  const val = isNaN(num) ? 100 : Math.max(0.1, Math.min(2000, num));
                  onChangeCustomWeight(val);
                }}
                className="w-20 px-2 py-1.5 rounded-lg bg-[var(--color-surface-1)] border border-[var(--color-ctrl-border,#667794)] text-xs font-mono text-[var(--color-text)] text-center min-h-[44px]"
              />
              <span className="text-xs font-mono text-[var(--color-text-3)]">grams</span>
            </div>
          )}
        </div>
      </div>

      {/* 5. Action Buttons */}
      <div className="flex items-center justify-between gap-3 pt-3 border-t border-[var(--color-line)] flex-wrap">
        <button
          type="button"
          onClick={onReset}
          disabled={isLoading}
          className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-mono text-[var(--color-text-2)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-2)] transition-colors cursor-pointer"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>Reset Filters</span>
        </button>

        <button
          type="button"
          onClick={onSearch}
          disabled={isLoading}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-mono font-semibold min-h-[44px] bg-[var(--accent-cyan)] text-[#080B12] hover:bg-[var(--accent-cyan)]/90 shadow-[0_0_16px_rgba(66,217,232,0.3)] transition-all cursor-pointer disabled:opacity-50 disabled:pointer-events-none ml-auto"
        >
          {isLoading ? (
            <>
              <RefreshCw className="h-4 w-4 animate-spin" />
              <span>Calculating Substitutions...</span>
            </>
          ) : (
            <>
              <Search className="h-4 w-4" />
              <span>Find Alternative Foods</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
};
