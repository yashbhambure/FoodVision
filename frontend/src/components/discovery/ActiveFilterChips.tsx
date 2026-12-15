'use client';

import React from 'react';
import { RotateCcw, X } from 'lucide-react';
import type { DiscoverySearchParams } from '@/types/discovery';

interface ActiveFilterChipsProps {
  params: DiscoverySearchParams;
  onRemoveParam: (key: keyof DiscoverySearchParams, value?: string) => void;
  onClearAll: () => void;
  className?: string;
}

export const ActiveFilterChips: React.FC<ActiveFilterChipsProps> = ({
  params,
  onRemoveParam,
  onClearAll,
  className = '',
}) => {
  const chips: { key: keyof DiscoverySearchParams; label: string; value?: string }[] = [];

  if (params.q?.trim()) {
    chips.push({ key: 'q', label: `Search: "${params.q.trim()}"` });
  }
  if (params.cuisine?.trim()) {
    chips.push({ key: 'cuisine', label: `Cuisine: ${params.cuisine.trim().replace('_', ' ')}` });
  }
  if (params.category?.trim()) {
    chips.push({ key: 'category', label: `Category: ${params.category.trim().replace('_', ' ')}` });
  }
  if (params.meal_type?.trim()) {
    chips.push({ key: 'meal_type', label: `Meal: ${params.meal_type.trim()}` });
  }
  if (params.is_vegetarian) {
    chips.push({ key: 'is_vegetarian', label: 'Vegetarian' });
  }
  if (params.is_vegan) {
    chips.push({ key: 'is_vegan', label: 'Vegan' });
  }
  if (params.is_gluten_free) {
    chips.push({ key: 'is_gluten_free', label: 'Gluten-Free' });
  }
  if (params.is_dairy_free) {
    chips.push({ key: 'is_dairy_free', label: 'Dairy-Free' });
  }
  if (params.is_nut_free) {
    chips.push({ key: 'is_nut_free', label: 'Nut-Free' });
  }

  // Ingredients
  if (params.include_ingredients) {
    const ings = Array.isArray(params.include_ingredients)
      ? params.include_ingredients
      : params.include_ingredients.split(',');
    ings.forEach((ing) => {
      const clean = ing.trim();
      if (clean) chips.push({ key: 'include_ingredients', label: `+ ${clean}`, value: clean });
    });
  }

  if (params.exclude_ingredients) {
    const ings = Array.isArray(params.exclude_ingredients)
      ? params.exclude_ingredients
      : params.exclude_ingredients.split(',');
    ings.forEach((ing) => {
      const clean = ing.trim();
      if (clean) chips.push({ key: 'exclude_ingredients', label: `− ${clean}`, value: clean });
    });
  }

  // Nutrition bounds
  if (params.min_calories || params.max_calories) {
    const min = params.min_calories || 0;
    const max = params.max_calories ? `${params.max_calories}` : '∞';
    chips.push({ key: 'min_calories', label: `${min}–${max} kcal` });
  }

  if (params.min_protein) {
    chips.push({ key: 'min_protein', label: `≥ ${params.min_protein}g protein` });
  }

  if (chips.length === 0) return null;

  return (
    <div className={`flex flex-wrap items-center gap-2 pt-1 ${className}`}>
      <span className="text-xs font-mono text-[var(--color-text-3)] mr-1">Active filters:</span>

      {chips.map((chip, idx) => (
        <span
          key={`${chip.key}-${chip.label}-${idx}`}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--card-border)] bg-[var(--color-surface-2)] pl-3 pr-1.5 py-1 text-xs font-mono text-[var(--color-text)] shadow-2xs"
        >
          <span className="capitalize">{chip.label}</span>
          <button
            type="button"
            onClick={() => onRemoveParam(chip.key, chip.value)}
            aria-label={`Remove filter: ${chip.label}`}
            className="min-h-[32px] min-w-[32px] inline-flex items-center justify-center rounded-lg text-[var(--color-text-3)] hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </span>
      ))}

      <button
        type="button"
        onClick={onClearAll}
        className="min-h-[36px] inline-flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs font-mono text-rose-400 hover:bg-rose-500/20 transition-all cursor-pointer"
        aria-label="Clear all active discovery filters"
      >
        <RotateCcw className="w-3 h-3" />
        <span>Clear All</span>
      </button>
    </div>
  );
};

