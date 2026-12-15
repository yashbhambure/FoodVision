'use client';

import React from 'react';
import { ShieldAlert, Ban, RotateCcw, X } from 'lucide-react';
import type { ReferenceFoodItem } from '@/constants/substitution';

interface ExcludedFoodsSelectorProps {
  availableFoods: ReferenceFoodItem[];
  excludedKeys: string[];
  onToggleExclude: (foodKey: string) => void;
  onClear: () => void;
  disabled?: boolean;
}

export const ExcludedFoodsSelector: React.FC<ExcludedFoodsSelectorProps> = ({
  availableFoods,
  excludedKeys,
  onToggleExclude,
  onClear,
  disabled = false,
}) => {
  const excludedSet = new Set(excludedKeys);

  return (
    <div className="space-y-3">
      {/* Header with Title and Clear Action */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 text-rose-400 shrink-0" />
          <h4 className="text-xs font-mono font-semibold tracking-wider text-[var(--color-text)] uppercase">
            Excluded Foods (Hard Safety Gate)
          </h4>
          <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-rose-500/15 border border-rose-500/30 text-rose-300">
            {excludedKeys.length} / {availableFoods.length}
          </span>
        </div>

        {excludedKeys.length > 0 && (
          <button
            type="button"
            onClick={onClear}
            disabled={disabled}
            className="text-[11px] font-mono text-rose-400 hover:text-rose-300 hover:underline cursor-pointer disabled:opacity-50 flex items-center gap-1"
          >
            <RotateCcw className="h-3 w-3" />
            <span>Restore All</span>
          </button>
        )}
      </div>

      <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 text-xs text-rose-200/90 leading-relaxed">
        <strong>Stage 1 Hard Filter:</strong> Any dish marked as excluded will be strictly disqualified during Stage 1 eligibility filtering. Excluded dishes will never appear as recommendations, regardless of culinary compatibility or wellness scores.
      </div>

      {/* Foods Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
        {availableFoods.map((food) => {
          const isExcluded = excludedSet.has(food.key);
          return (
            <button
              key={food.key}
              type="button"
              onClick={() => onToggleExclude(food.key)}
              disabled={disabled}
              aria-pressed={isExcluded}
              className={`p-2.5 rounded-xl border text-left transition-all text-xs font-mono flex items-center justify-between gap-2 cursor-pointer min-h-[44px] ${
                isExcluded
                  ? 'border-rose-500/60 bg-rose-500/15 text-rose-200 shadow-[0_0_10px_rgba(244,63,94,0.15)] line-through'
                  : 'border-[var(--color-line)] bg-[var(--color-surface-1)] text-[var(--color-text)] hover:border-rose-500/40 hover:text-rose-200'
              } disabled:opacity-50`}
            >
              <div className="truncate">
                <span className="block font-medium">{food.name}</span>
                <span className="text-[10px] text-[var(--color-text-3)] block truncate">
                  {food.category}
                </span>
              </div>
              <span
                className={`w-4 h-4 rounded-md flex items-center justify-center shrink-0 border transition-colors ${
                  isExcluded
                    ? 'bg-rose-500 border-rose-400 text-white'
                    : 'border-[var(--color-line)] bg-[var(--color-surface-2)] text-[var(--color-text-3)]'
                }`}
              >
                {isExcluded ? (
                  <Ban className="h-3 w-3 stroke-[2.5]" />
                ) : (
                  <span className="text-[9px] font-bold">+</span>
                )}
              </span>
            </button>
          );
        })}
      </div>

      {/* Selected Items Chips / Empty State */}
      {excludedKeys.length === 0 ? (
        <div className="p-3 rounded-lg bg-[var(--color-surface-2)] border border-dashed border-[var(--color-line)] text-center text-xs font-mono text-[var(--color-text-3)]">
          No dishes excluded. All 12 catalog dishes remain eligible candidates subject to active dietary restrictions.
        </div>
      ) : (
        <div className="flex items-center gap-1.5 flex-wrap pt-1">
          <span className="text-[11px] font-mono text-rose-300/80 mr-1">
            Currently Disqualified:
          </span>
          {excludedKeys.map((key) => {
            const item = availableFoods.find((f) => f.key === key);
            const label = item ? item.name : key;
            return (
              <span
                key={key}
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-mono bg-rose-500/20 text-rose-200 border border-rose-500/40"
              >
                <Ban className="h-2.5 w-2.5 text-rose-400 shrink-0" />
                <span>{label}</span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleExclude(key);
                  }}
                  disabled={disabled}
                  aria-label={`Restore excluded dish ${label}`}
                  className="hover:text-white cursor-pointer ml-0.5 min-h-[28px] min-w-[28px] p-1 inline-flex items-center justify-center rounded-full hover:bg-white/10"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
};

