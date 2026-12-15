'use client';

import React, { useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight, Plus, Trash2, Utensils } from 'lucide-react';
import type { LoggedMealRecord } from '@/types/nutrition';
import { NutritionProvenanceBadge } from '../common/NutritionProvenanceBadge';

interface LoggedMealsListProps {
  selectedDate: string;
  onDateChange: (newDate: string) => void;
  logs: LoggedMealRecord[];
  onDeleteLog: (logId: string) => Promise<void>;
  onOpenLogModal: () => void;
  className?: string;
}

export const LoggedMealsList: React.FC<LoggedMealsListProps> = ({
  selectedDate,
  onDateChange,
  logs,
  onDeleteLog,
  onOpenLogModal,
  className = '',
}) => {
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Date navigation helpers
  const handleStepDate = (days: number) => {
    const parts = selectedDate.split('-');
    const current = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
    current.setDate(current.getDate() + days);
    const y = current.getFullYear();
    const m = String(current.getMonth() + 1).padStart(2, '0');
    const d = String(current.getDate()).padStart(2, '0');
    onDateChange(`${y}-${m}-${d}`);
  };

  const handleSetToday = () => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    onDateChange(`${y}-${m}-${d}`);
  };

  const handleDelete = async (logId: string) => {
    if (deletingId) return;
    try {
      setDeletingId(logId);
      await onDeleteLog(logId);
    } finally {
      setDeletingId(null);
    }
  };

  const formatDisplayDate = (dateStr: string) => {
    try {
      const parts = dateStr.split('-');
      const d = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
      return d.toLocaleDateString(undefined, {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    } catch {
      return dateStr;
    }
  };

  return (
    <div
      className={`rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface-1)] p-5 shadow-md space-y-4 ${className}`}
    >
      {/* Date Navigation Bar & Primary Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--color-line)] pb-4">
        <div className="flex items-center gap-2">
          <div className="flex items-center rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] p-1">
            <button
              type="button"
              onClick={() => handleStepDate(-1)}
              className="p-1.5 rounded-lg text-[var(--color-text-2)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-3)] transition-colors focus:outline-hidden"
              aria-label="Previous day"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <div className="px-3 flex items-center gap-2 text-xs font-semibold font-mono text-[var(--color-text)]">
              <Calendar className="w-3.5 h-3.5 text-[var(--color-accent)]" />
              <span>{formatDisplayDate(selectedDate)}</span>
            </div>
            <button
              type="button"
              onClick={() => handleStepDate(1)}
              className="p-1.5 rounded-lg text-[var(--color-text-2)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-3)] transition-colors focus:outline-hidden"
              aria-label="Next day"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={handleSetToday}
            className="px-2.5 py-1.5 rounded-lg border border-[var(--color-line)] text-xs font-medium text-[var(--color-text-3)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-2)] transition-colors"
          >
            Today
          </button>
        </div>

        <button
          type="button"
          onClick={onOpenLogModal}
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-[var(--color-accent)] hover:brightness-110 text-white shadow-md shadow-[var(--color-accent)]/20 transition-all focus:outline-hidden cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Log a Meal</span>
        </button>
      </div>

      {/* Logs Table / List */}
      {logs.length === 0 ? (
        <div className="py-12 text-center space-y-3">
          <div className="mx-auto w-12 h-12 rounded-full bg-[var(--color-surface-2)] flex items-center justify-center text-[var(--color-text-3)]">
            <Utensils className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h4 className="text-sm font-semibold text-[var(--color-text)]">
              No Meals Recorded for this Day
            </h4>
            <p className="text-xs text-[var(--color-text-3)] max-w-sm mx-auto">
              Meals logged with portion weights will display nutritional calculations and target progress here.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenLogModal}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] text-xs font-medium text-[var(--color-text)] hover:bg-[var(--color-surface-3)] transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            Log Meal Now
          </button>
        </div>
      ) : (
        <div className="space-y-2.5">
          {logs.map((log) => {
            const categoryColors: Record<string, string> = {
              breakfast: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
              lunch: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
              snack: 'text-cyan-400 bg-cyan-500/10 border-cyan-500/20',
              dinner: 'text-indigo-400 bg-indigo-500/10 border-indigo-500/20',
            };

            return (
              <div
                key={log.log_id}
                className="rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:border-[var(--color-line-strong)] transition-colors"
              >
                <div className="space-y-1.5 flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-md border px-2 py-0.5 text-[10px] font-mono uppercase font-bold tracking-wider ${categoryColors[log.meal_category] || 'text-slate-400 bg-slate-500/10 border-slate-500/20'
                        }`}
                    >
                      {log.meal_category}
                    </span>
                    <span className="font-semibold text-sm text-[var(--color-text)] truncate">
                      {log.dish_name}
                    </span>
                    <NutritionProvenanceBadge provenance={log.nutrition_provenance} compact />
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono text-[var(--color-text-3)]">
                    <span className="text-[var(--color-text-2)] font-medium">
                      Portion: {Math.round(log.consumed_weight_g)}g
                    </span>
                    <span>·</span>
                    <span className="text-[var(--color-text)] font-semibold">
                      {Math.round(log.nutrients.calories_kcal)} kcal
                    </span>
                    <span>P: {log.nutrients.protein_g.toFixed(1)}g</span>
                    <span>C: {log.nutrients.carbohydrates_g.toFixed(1)}g</span>
                    <span>F: {log.nutrients.fat_g.toFixed(1)}g</span>
                    {log.nutrients.fiber_g !== null && log.nutrients.fiber_g !== undefined && (
                      <span>Fiber: {log.nutrients.fiber_g.toFixed(1)}g</span>
                    )}
                  </div>

                  {log.notes && (
                    <p className="text-xs text-[var(--color-text-3)] italic">Note: {log.notes}</p>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                  <button
                    type="button"
                    disabled={deletingId === log.log_id}
                    onClick={() => handleDelete(log.log_id)}
                    className="p-2 rounded-lg text-[var(--color-text-3)] hover:text-rose-400 hover:bg-rose-500/10 transition-colors focus:outline-hidden disabled:opacity-50"
                    title="Delete meal log"
                    aria-label={`Delete ${log.dish_name} meal log`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

