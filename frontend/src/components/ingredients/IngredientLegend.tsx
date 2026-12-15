'use client';

import React from 'react';
import type { DetectedIngredient } from '@/types';

interface IngredientLegendProps {
  ingredients: DetectedIngredient[];
  selectedId: number | null;
  onSelectIngredient: (id: number | null) => void;
}

export const IngredientLegend: React.FC<IngredientLegendProps> = ({
  ingredients,
  selectedId,
  onSelectIngredient,
}) => {
  if (!ingredients || ingredients.length === 0) {
    return (
      <div className="p-4 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-line)] text-center text-xs font-mono text-[var(--color-text-3)]">
        No distinct surface ingredients detected above the 0.5% area threshold.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs font-mono text-[var(--color-text-3)]">
        <span>DETECTED INGREDIENT CATALOG ({ingredients.length})</span>
        <span>AREA / CONF</span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {ingredients.map((item) => {
          const isSelected = selectedId === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectIngredient(isSelected ? null : item.id)}
              className={`p-3 rounded-xl border text-left transition-all min-h-[44px] flex items-center justify-between gap-3 ${
                isSelected
                  ? 'bg-[var(--accent-cyan-dim)] border-[var(--accent-cyan)] shadow-sm'
                  : 'bg-[var(--color-surface-1)] border-[var(--color-line)] hover:border-[var(--color-text-3)]'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                {/* Color Swatch */}
                <span
                  className="w-3.5 h-3.5 rounded-md shrink-0 border border-white/20 shadow-xs"
                  style={{ backgroundColor: item.color }}
                  aria-hidden="true"
                />

                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-semibold text-xs text-[var(--color-text)] truncate">
                      {item.display_name}
                    </span>
                  </div>
                  <span className="text-[10px] font-mono text-[var(--color-text-3)] block truncate">
                    {item.category}
                  </span>
                </div>
              </div>

              <div className="text-right shrink-0">
                <span className="text-xs font-mono font-semibold text-[var(--accent-cyan)] block">
                  {item.area_percentage}
                </span>
                <span className="text-[10px] font-mono text-[var(--color-text-3)] block">
                  {item.confidence_percentage} conf
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};

