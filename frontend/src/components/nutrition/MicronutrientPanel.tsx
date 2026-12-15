'use client';

import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Sparkles, AlertCircle, CheckCircle2 } from 'lucide-react';
import type { NutrientValues } from '@/types';

interface MicronutrientPanelProps {
  nutrients: NutrientValues;
  portionWeightG: number;
}

export const MicronutrientPanel: React.FC<MicronutrientPanelProps> = ({
  nutrients,
  portionWeightG,
}) => {
  const [isExpanded, setIsExpanded] = useState<boolean>(true);

  const microItems = [
    // Minerals
    { key: 'sodium_mg', name: 'Sodium', val: nutrients.sodium_mg, unit: 'mg', category: 'Mineral' },
    { key: 'potassium_mg', name: 'Potassium', val: nutrients.potassium_mg, unit: 'mg', category: 'Mineral' },
    { key: 'calcium_mg', name: 'Calcium', val: nutrients.calcium_mg, unit: 'mg', category: 'Mineral' },
    { key: 'iron_mg', name: 'Iron', val: nutrients.iron_mg, unit: 'mg', category: 'Mineral' },
    { key: 'magnesium_mg', name: 'Magnesium', val: nutrients.magnesium_mg, unit: 'mg', category: 'Mineral' },
    // Vitamins
    { key: 'vitamin_a_rae_ug', name: 'Vitamin A', val: nutrients.vitamin_a_rae_ug, unit: 'µg RAE', category: 'Vitamin' },
    { key: 'vitamin_c_mg', name: 'Vitamin C', val: nutrients.vitamin_c_mg, unit: 'mg', category: 'Vitamin' },
    // Additional Nutrients (Lipids / Secondary Metrics - NOT micronutrients)
    { key: 'cholesterol_mg', name: 'Cholesterol', val: nutrients.cholesterol_mg, unit: 'mg', category: 'Additional' },
    { key: 'saturated_fat_g', name: 'Saturated Fat', val: nutrients.saturated_fat_g, unit: 'g', category: 'Additional' },
  ];

  return (
    <div className="rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-1)] overflow-hidden transition-all">
      {/* Header / Toggle Accordion */}
      <button
        type="button"
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full p-4 flex items-center justify-between gap-3 text-left hover:bg-[var(--color-surface-2)] transition-colors cursor-pointer"
        aria-expanded={isExpanded}
      >
        <div className="flex items-center gap-2.5">
          <div className="p-1.5 rounded-lg bg-[var(--accent-purple)]/10 text-[var(--accent-purple)]">
            <Sparkles className="h-4 w-4" />
          </div>
          <div>
            <h4 className="text-sm font-semibold text-[var(--color-text)]">
              Micronutrients &amp; Additional Nutrients
            </h4>
            <p className="text-xs text-[var(--color-text-3)] font-mono">
              Values scaled to {portionWeightG.toFixed(0)}g portion. Null indicates unassayed nutrient.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="badge-tag badge-purple text-[10px] font-mono hidden sm:inline-block">
            7 Micronutrients &bull; 2 Additional
          </span>
          {isExpanded ? (
            <ChevronUp className="h-4 w-4 text-[var(--color-text-3)]" />
          ) : (
            <ChevronDown className="h-4 w-4 text-[var(--color-text-3)]" />
          )}
        </div>
      </button>

      {/* Grid Content */}
      {isExpanded && (
        <div className="p-4 pt-0 border-t border-[var(--color-line)] mt-1">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-3 gap-2.5 pt-3">
            {microItems.map((item) => {
              const isNull = item.val === null;
              const isZero = item.val === 0.0;

              return (
                <div
                  key={item.key}
                  className={`p-3 rounded-lg border text-left transition-all flex flex-col justify-between ${
                    isNull
                      ? 'border-[var(--color-line)] bg-[var(--color-surface-2)] opacity-70'
                      : isZero
                      ? 'border-[var(--color-line)] bg-[var(--color-surface-2)]'
                      : 'border-[var(--color-line)] bg-[var(--color-surface-2)] shadow-xs'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 mb-1.5">
                    <span className="text-xs font-medium text-[var(--color-text)]">{item.name}</span>
                    <span className="text-[10px] font-mono text-[var(--color-text-3)] uppercase">
                      {item.category}
                    </span>
                  </div>

                  <div className="flex items-baseline justify-between gap-1">
                    {isNull ? (
                      <span className="text-xs font-mono text-[var(--color-text-3)] flex items-center gap-1 italic">
                        <AlertCircle className="h-3 w-3 shrink-0 text-amber-400/70" />
                        Unavailable
                      </span>
                    ) : (
                      <div className="flex items-baseline gap-1">
                        <span className="text-sm font-bold font-mono text-[var(--color-text)]">
                          {item.val!.toFixed(isZero ? 1 : 2)}
                        </span>
                        <span className="text-[11px] font-mono text-[var(--color-text-2)]">{item.unit}</span>
                      </div>
                    )}

                    {isZero && (
                      <span className="text-[9px] font-mono px-1 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 shrink-0 flex items-center gap-0.5">
                        <CheckCircle2 className="h-2.5 w-2.5" />
                        0 (Measured)
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <p className="text-[11px] text-[var(--color-text-3)] font-mono mt-3 leading-relaxed">
            * Scientific Note: Minerals (Sodium, Potassium, Calcium, Iron, Magnesium) and Vitamins (A, C) represent true micronutrients. Cholesterol and Saturated Fat are tracked as additional nutritional indicators. Unassayed nutrients are explicitly marked &ldquo;Unavailable&rdquo; rather than coerced to zero.
          </p>
        </div>
      )}
    </div>
  );
};

