'use client';

import React, { useState } from 'react';
import {
  AlertCircle,
  Flame,
  Lock,
  RefreshCw,
  Scale,
  Sparkles,
  Unlock,
  Utensils,
} from 'lucide-react';
import type { MealPlanSlot } from '@/types/nutrition';
import { resolveNutritionAssetUrl } from '@/services/nutritionApi';
import { NutritionProvenanceBadge } from '../common/NutritionProvenanceBadge';
import { RecommendationScoreBadge } from '../common/RecommendationScoreBadge';

interface MealSlotCardProps {
  slot: MealPlanSlot;
  onToggleLock: (slotId: string) => void;
  onOpenPortionModal: (slot: MealPlanSlot) => void;
  onOpenReplaceModal: (slot: MealPlanSlot) => void;
  className?: string;
}

export const MealSlotCard: React.FC<MealSlotCardProps> = ({
  slot,
  onToggleLock,
  onOpenPortionModal,
  onOpenReplaceModal,
  className = '',
}) => {
  const [imgError, setImgError] = useState(false);
  const dish = slot.dish;

  const categoryStyles: Record<string, { label: string; badge: string }> = {
    breakfast: {
      label: 'Breakfast',
      badge: 'border-amber-500/30 bg-amber-500/10 text-amber-400',
    },
    lunch: {
      label: 'Lunch',
      badge: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400',
    },
    snack: {
      label: 'Snack',
      badge: 'border-cyan-500/30 bg-cyan-500/10 text-cyan-400',
    },
    dinner: {
      label: 'Dinner',
      badge: 'border-indigo-500/30 bg-indigo-500/10 text-indigo-400',
    },
  };

  const catStyle = categoryStyles[slot.meal_category] || {
    label: slot.meal_category,
    badge: 'border-slate-500/30 bg-slate-500/10 text-slate-400',
  };

  // If candidate pool was exhausted for this slot
  if (!dish) {
    return (
      <div
        className={`rounded-2xl border border-rose-500/30 bg-rose-500/5 p-5 flex flex-col justify-between space-y-3 ${className}`}
      >
        <div className="flex items-center justify-between">
          <span className={`rounded-md border px-2.5 py-0.5 text-xs font-mono font-semibold uppercase ${catStyle.badge}`}>
            {catStyle.label}
          </span>
          <span className="text-xs font-mono text-[var(--color-text-3)]">
            Target: {Math.round(slot.target_calories_kcal)} kcal
          </span>
        </div>

        <div className="py-4 text-center space-y-2">
          <AlertCircle className="w-8 h-8 text-rose-400 mx-auto" />
          <h4 className="text-sm font-semibold text-rose-300">No Eligible Candidate Found</h4>
          <p className="text-xs text-[var(--color-text-3)] max-w-xs mx-auto">
            {slot.diagnostics || 'Active dietary restrictions or ingredient exclusions eliminated all candidate dishes for this slot.'}
          </p>
        </div>

        <div className="flex justify-end pt-2 border-t border-[var(--color-line)]">
          <button
            type="button"
            onClick={() => onOpenReplaceModal(slot)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] text-xs font-medium text-[var(--color-text)] hover:bg-[var(--color-surface-3)] transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Try Alternative Filter
          </button>
        </div>
      </div>
    );
  }

  const resolvedThumbUrl = dish.media_thumbnail_url
    ? resolveNutritionAssetUrl(dish.media_thumbnail_url)
    : '';

  return (
    <div
      className={`group rounded-2xl border transition-all duration-200 flex flex-col justify-between overflow-hidden shadow-md ${slot.is_locked
        ? 'border-emerald-500/50 bg-[var(--color-surface-1)] shadow-emerald-500/5 ring-1 ring-emerald-500/20'
        : 'border-[var(--color-line)] bg-[var(--color-surface-1)] hover:border-[var(--color-line-strong)]'
        } ${className}`}
    >
      <div>
        {/* Card Header & Media Banner */}
        <div className="relative h-32 w-full overflow-hidden bg-[var(--color-surface-2)]">
          {resolvedThumbUrl && !imgError ? (
            <img
              src={resolvedThumbUrl}
              alt={dish.name}
              loading="lazy"
              onError={() => setImgError(true)}
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center p-4 text-[var(--color-text-3)] bg-gradient-to-br from-[var(--color-surface-2)] to-[var(--color-surface-3)]">
              <Utensils className="w-7 h-7 mb-1 opacity-40" />
              <span className="text-[11px] font-mono capitalize">{dish.category.replace('_', ' ')}</span>
            </div>
          )}

          {/* Badges on Top */}
          <div className="absolute top-2.5 left-2.5 flex flex-wrap gap-1.5 z-10">
            <span className={`rounded-md border backdrop-blur-md px-2 py-0.5 text-[10px] font-mono font-bold uppercase tracking-wider ${catStyle.badge}`}>
              {catStyle.label}
            </span>
            <span className="rounded-md border border-white/10 bg-black/60 backdrop-blur-md px-2 py-0.5 text-[10px] font-mono font-medium text-white capitalize">
              {dish.cuisine}
            </span>
          </div>

          {/* Slot Lock Status Badge / Button */}
          <div className="absolute top-2.5 right-2.5 z-10">
            <button
              type="button"
              onClick={() => onToggleLock(slot.slot_id)}
              className={`p-1.5 rounded-lg backdrop-blur-md border transition-all cursor-pointer ${slot.is_locked
                ? 'border-emerald-500/50 bg-emerald-500/30 text-emerald-300 shadow-md'
                : 'border-white/10 bg-black/60 text-slate-300 hover:text-white hover:bg-black/80'
                }`}
              title={slot.is_locked ? 'Slot is locked. Click to unlock.' : 'Click to lock slot from regeneration'}
              aria-label={slot.is_locked ? `Unlock slot ${slot.slot_id}` : `Lock slot ${slot.slot_id}`}
            >
              {slot.is_locked ? <Lock className="w-3.5 h-3.5 text-emerald-400" /> : <Unlock className="w-3.5 h-3.5" />}
            </button>
          </div>

          {/* Bottom Banner overlay: Calorie target vs planned calories */}
          <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-2.5 flex items-end justify-between text-white text-xs font-mono">
            <span className="font-bold flex items-center gap-1 text-amber-300">
              <Flame className="w-3.5 h-3.5" />
              {Math.round(dish.nutrients.calories_kcal)} kcal
            </span>
            <span className="text-[10px] opacity-80">
              Allocated: {Math.round(slot.target_calories_kcal)} kcal
            </span>
          </div>
        </div>

        {/* Card Body */}
        <div className="p-4 space-y-3">
          {/* Dish Title & Provenance */}
          <div className="space-y-1">
            <h4 className="font-bold text-sm text-[var(--color-text)] tracking-tight leading-snug truncate" title={dish.name}>
              {dish.name}
            </h4>
            <div className="flex items-center gap-1.5">
              <NutritionProvenanceBadge provenance={dish.nutrition_provenance} compact />
            </div>
          </div>

          {/* Portion Information */}
          <div className="flex items-center justify-between text-xs font-mono text-[var(--color-text-3)] bg-[var(--color-surface-2)] rounded-xl px-3 py-1.5">
            <span className="flex items-center gap-1 text-[var(--color-text-2)] font-medium">
              <Scale className="w-3.5 h-3.5 text-cyan-400" />
              Serving: {Math.round(dish.portion_weight_g)}g
            </span>
            <span className="text-[10px]">
              (Ref {Math.round(dish.reference_portion_g)}g)
            </span>
          </div>

          {/* Macronutrients Grid */}
          <div className="grid grid-cols-3 gap-1.5 text-center font-mono text-xs">
            <div className="rounded-lg bg-[var(--color-surface-2)] p-1.5 border border-[var(--color-line)]">
              <span className="text-[10px] text-[var(--color-text-3)] block">Protein</span>
              <span className="font-bold text-emerald-400">{dish.nutrients.protein_g.toFixed(1)}g</span>
            </div>
            <div className="rounded-lg bg-[var(--color-surface-2)] p-1.5 border border-[var(--color-line)]">
              <span className="text-[10px] text-[var(--color-text-3)] block">Carbs</span>
              <span className="font-bold text-cyan-400">{dish.nutrients.carbohydrates_g.toFixed(1)}g</span>
            </div>
            <div className="rounded-lg bg-[var(--color-surface-2)] p-1.5 border border-[var(--color-line)]">
              <span className="text-[10px] text-[var(--color-text-3)] block">Fat</span>
              <span className="font-bold text-purple-400">{dish.nutrients.fat_g.toFixed(1)}g</span>
            </div>
          </div>

          {/* Recommendation Score Badge with Dropdown */}
          <div className="pt-1">
            <RecommendationScoreBadge
              score={dish.score}
              caloricScore={dish.caloric_fitness_score}
              cuisineBonus={dish.cuisine_bonus}
              provenanceBonus={dish.provenance_bonus}
              varietyPenalty={dish.variety_penalty}
              reasons={dish.selection_reasons}
              showBreakdown
            />
          </div>
        </div>
      </div>

      {/* Card Action Footer */}
      <div className="p-3 border-t border-[var(--color-line)] bg-[var(--color-surface-2)] flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => onOpenPortionModal(slot)}
          className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[var(--color-line)] bg-[var(--color-surface-1)] text-xs font-medium text-[var(--color-text-2)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-2)] transition-colors"
        >
          <Scale className="w-3.5 h-3.5 text-cyan-400" />
          <span>Portion</span>
        </button>

        <button
          type="button"
          disabled={slot.is_locked}
          onClick={() => onOpenReplaceModal(slot)}
          className={`flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg border transition-colors ${slot.is_locked
            ? 'border-[var(--color-line)] bg-[var(--color-surface-2)] text-[var(--color-text-3)] cursor-not-allowed opacity-60'
            : 'border-[var(--color-line)] bg-[var(--color-surface-1)] text-xs font-medium text-[var(--color-text-2)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-2)]'
            }`}
          title={slot.is_locked ? 'Unlock slot to replace dish' : 'Replace with next-best candidate'}
        >
          <RefreshCw className="w-3.5 h-3.5 text-[var(--color-accent)]" />
          <span>{slot.is_locked ? 'Locked' : 'Replace'}</span>
        </button>
      </div>
    </div>
  );
};

