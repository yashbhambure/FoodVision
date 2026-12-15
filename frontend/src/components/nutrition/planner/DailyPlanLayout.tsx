'use client';

import React from 'react';
import { Calendar, CheckCircle2, Flame, TrendingDown, TrendingUp } from 'lucide-react';
import type { MealPlanDaySummary, MealPlanSlot } from '@/types/nutrition';
import { MealSlotCard } from '../meal-cards/MealSlotCard';

interface DailyPlanLayoutProps {
  days: MealPlanDaySummary[];
  activeDayIndex: number;
  onSelectDayIndex: (idx: number) => void;
  onToggleLock: (slotId: string) => void;
  onOpenPortionModal: (slot: MealPlanSlot) => void;
  onOpenReplaceModal: (slot: MealPlanSlot) => void;
  className?: string;
}

export const DailyPlanLayout: React.FC<DailyPlanLayoutProps> = ({
  days,
  activeDayIndex,
  onSelectDayIndex,
  onToggleLock,
  onOpenPortionModal,
  onOpenReplaceModal,
  className = '',
}) => {
  if (days.length === 0) return null;

  const activeDay = days[activeDayIndex] || days[0];
  const calProgress = activeDay.target_progress?.['calories_kcal'];

  return (
    <div className={`space-y-5 ${className}`}>
      {/* Day Selector Tabs (if multi-day plan) */}
      {days.length > 1 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
          {days.map((day, idx) => {
            const isSelected = idx === activeDayIndex;
            const cals = Math.round(day.total_nutrients.calories_kcal);
            const lockedCount = day.slots.filter((s) => s.is_locked).length;

            return (
              <button
                type="button"
                key={day.day_number}
                onClick={() => onSelectDayIndex(idx)}
                className={`shrink-0 px-4 py-2.5 rounded-xl border text-left transition-all ${
                  isSelected
                    ? 'border-[var(--color-accent)] bg-[var(--color-accent)]/15 text-[var(--color-text)] shadow-sm ring-1 ring-[var(--color-accent)]/30'
                    : 'border-[var(--color-line)] bg-[var(--color-surface-1)] text-[var(--color-text-3)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-2)]'
                }`}
              >
                <div className="flex items-center gap-1.5 font-semibold text-xs">
                  <Calendar className="w-3.5 h-3.5 text-[var(--color-accent)]" />
                  <span>Day {String(day.day_number).padStart(2, '0')}</span>
                  {lockedCount > 0 && (
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" title={`${lockedCount} locked slots`} />
                  )}
                </div>
                <div className="text-[11px] font-mono mt-0.5 opacity-90">{cals} kcal</div>
              </button>
            );
          })}
        </div>
      )}

      {/* Day Target & Macro Summary Bar */}
      <div className="rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface-1)] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h3 className="font-bold text-sm text-[var(--color-text)]">
              Day {String(activeDay.day_number).padStart(2, '0')} Nutritional Target Alignment
            </h3>
            {calProgress && calProgress.is_exceeded ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[10px] font-mono text-amber-400 font-semibold">
                <TrendingUp className="w-3 h-3" /> Exceeded (+{Math.round(calProgress.surplus_value)} kcal)
              </span>
            ) : calProgress && calProgress.target_value > 0 ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-mono text-emerald-400 font-semibold">
                <CheckCircle2 className="w-3 h-3" /> {calProgress.progress_pct ? `${Math.round(calProgress.progress_pct)}% of target` : 'On track'}
              </span>
            ) : null}
          </div>
          <p className="text-xs text-[var(--color-text-3)] font-mono">
            {activeDay.slots.length} scheduled meal slots · Planned Energy: {Math.round(activeDay.total_nutrients.calories_kcal)} kcal
          </p>
        </div>

        {/* Macros Breakdown */}
        <div className="flex items-center gap-3 text-xs font-mono">
          <div className="rounded-lg bg-[var(--color-surface-2)] px-2.5 py-1.5 border border-[var(--color-line)]">
            <span className="text-[10px] text-[var(--color-text-3)] mr-1">Protein</span>
            <span className="font-bold text-emerald-400">{activeDay.total_nutrients.protein_g.toFixed(1)}g</span>
          </div>
          <div className="rounded-lg bg-[var(--color-surface-2)] px-2.5 py-1.5 border border-[var(--color-line)]">
            <span className="text-[10px] text-[var(--color-text-3)] mr-1">Carbs</span>
            <span className="font-bold text-cyan-400">{activeDay.total_nutrients.carbohydrates_g.toFixed(1)}g</span>
          </div>
          <div className="rounded-lg bg-[var(--color-surface-2)] px-2.5 py-1.5 border border-[var(--color-line)]">
            <span className="text-[10px] text-[var(--color-text-3)] mr-1">Fat</span>
            <span className="font-bold text-purple-400">{activeDay.total_nutrients.fat_g.toFixed(1)}g</span>
          </div>
        </div>
      </div>

      {/* Grid of Meal Slots for Active Day */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {activeDay.slots.map((slot) => (
          <MealSlotCard
            key={slot.slot_id}
            slot={slot}
            onToggleLock={onToggleLock}
            onOpenPortionModal={onOpenPortionModal}
            onOpenReplaceModal={onOpenReplaceModal}
          />
        ))}
      </div>
    </div>
  );
};

