'use client';

import React from 'react';
import type { NutrientDelta, TradeOffType } from '@/types/substitution';
import { NutrientDifferenceIndicator } from './NutrientDifferenceIndicator';

interface NutrientComparisonTableProps {
  baseName: string;
  candidateName: string;
  deltas: Record<string, NutrientDelta>;
}

const NUTRIENT_DISPLAY_NAMES: Record<string, string> = {
  calories_kcal: 'Energy / Calories',
  protein_g: 'Protein',
  carbohydrates_g: 'Total Carbohydrates',
  fat_g: 'Total Dietary Fat',
  saturated_fat_g: 'Saturated Fat',
  fiber_g: 'Dietary Fiber',
  sodium_mg: 'Sodium',
  cholesterol_mg: 'Cholesterol',
  potassium_mg: 'Potassium',
  calcium_mg: 'Calcium',
  iron_mg: 'Iron',
  magnesium_mg: 'Magnesium',
  vitamin_a_rae_ug: 'Vitamin A (RAE)',
  vitamin_c_mg: 'Vitamin C',
};

const ORDERED_NUTRIENT_KEYS = [
  'calories_kcal',
  'protein_g',
  'carbohydrates_g',
  'fat_g',
  'saturated_fat_g',
  'fiber_g',
  'sodium_mg',
  'cholesterol_mg',
];

export const NutrientComparisonTable: React.FC<NutrientComparisonTableProps> = ({
  baseName,
  candidateName,
  deltas,
}) => {
  // Format numeric values preserving genuine 0.0 vs null
  const formatValue = (val: number | null | undefined, unit: string): React.ReactNode => {
    if (val === null || val === undefined) {
      return <span className="text-[var(--color-text-3)] font-mono text-xs">Unassayed</span>;
    }
    return (
      <span className="font-mono text-xs font-semibold text-[var(--color-text)]">
        {val.toFixed(val % 1 === 0 ? 0 : 2)} <span className="text-[var(--color-text-3)] font-normal">{unit}</span>
      </span>
    );
  };

  // Format absolute delta with mathematical sign and semantic trade-off coloring
  const formatDelta = (
    deltaVal: number | null | undefined,
    unit: string,
    tradeOffType?: TradeOffType
  ): React.ReactNode => {
    if (deltaVal === null || deltaVal === undefined) {
      return <span className="text-[var(--color-text-3)] font-mono text-xs">—</span>;
    }
    const isZero = deltaVal === 0;
    const isPositive = deltaVal > 0;

    let colorClass = 'text-[var(--color-text)]';
    if (isZero || tradeOffType === 'neutral') {
      colorClass = 'text-[var(--color-text-2)]';
    } else if (tradeOffType === 'favorable') {
      colorClass = 'text-emerald-400';
    } else if (tradeOffType === 'adverse') {
      colorClass = 'text-rose-400';
    }

    return (
      <span className={`font-mono text-xs font-semibold ${colorClass}`}>
        {isPositive ? '+' : ''}
        {deltaVal.toFixed(deltaVal % 1 === 0 ? 0 : 2)}{' '}
        <span className="text-[var(--color-text-3)] font-normal">{unit}</span>
      </span>
    );
  };

  // Format percentage delta or N/A
  const formatPercentage = (pct: number | null | undefined): React.ReactNode => {
    if (pct === null || pct === undefined) {
      return (
        <span
          className="text-[var(--color-text-3)] font-mono text-xs"
          title="Percentage undefined (baseline is zero or unassayed)"
        >
          N/A
        </span>
      );
    }
    return (
      <span className="font-mono text-xs font-semibold text-[var(--color-text)]">
        {pct > 0 ? '+' : ''}
        {pct.toFixed(1)}%
      </span>
    );
  };

  // List of active delta entries to render
  const entries = ORDERED_NUTRIENT_KEYS.filter((k) => deltas[k]).map((k) => ({
    key: k,
    delta: deltas[k],
    displayName: NUTRIENT_DISPLAY_NAMES[k] || k,
  }));

  // Include any extra deltas present that weren't in the default ordered keys
  Object.keys(deltas).forEach((k) => {
    if (!ORDERED_NUTRIENT_KEYS.includes(k)) {
      entries.push({
        key: k,
        delta: deltas[k],
        displayName: NUTRIENT_DISPLAY_NAMES[k] || k,
      });
    }
  });

  return (
    <div
      tabIndex={0}
      role="region"
      aria-label="Nutritional comparison table (use arrow keys to scroll table content horizontally)"
      className="overflow-x-auto rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-1)] focus:ring-2 focus:ring-[var(--accent-purple)] focus:outline-hidden"
    >
      <table className="w-full text-left border-collapse" aria-label="Nutritional Comparison Data Table">
        <thead>
          <tr className="border-b border-[var(--color-line)] bg-[var(--color-surface-2)] text-[11px] font-mono text-[var(--color-text-3)] uppercase tracking-wider">
            <th scope="col" className="px-4 py-3 font-semibold">Nutrient</th>
            <th scope="col" className="px-4 py-3 font-semibold text-right">{baseName} (Base)</th>
            <th scope="col" className="px-4 py-3 font-semibold text-right">{candidateName} (Alt)</th>
            <th scope="col" className="px-4 py-3 font-semibold text-right">Absolute Delta</th>
            <th scope="col" className="px-4 py-3 font-semibold text-right">Relative Shift</th>
            <th scope="col" className="px-4 py-3 font-semibold text-center">Assessment</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--color-line)]">
          {entries.map(({ key, delta, displayName }) => (
            <tr
              key={key}
              className="hover:bg-[var(--color-surface-2)] transition-colors"
            >
              {/* Nutrient Name */}
              <td className="px-4 py-3 text-xs font-medium text-[var(--color-text)] whitespace-nowrap">
                {displayName}
              </td>

              {/* Base Food Value */}
              <td className="px-4 py-3 text-right whitespace-nowrap">
                {formatValue(delta.base_value, delta.unit)}
              </td>

              {/* Candidate Food Value */}
              <td className="px-4 py-3 text-right whitespace-nowrap">
                {formatValue(delta.candidate_value, delta.unit)}
              </td>

              {/* Absolute Delta */}
              <td className="px-4 py-3 text-right whitespace-nowrap">
                {formatDelta(delta.absolute_delta, delta.unit, delta.trade_off_type)}
              </td>

              {/* Relative Percentage Delta */}
              <td className="px-4 py-3 text-right whitespace-nowrap">
                {formatPercentage(delta.percentage_delta)}
              </td>

              {/* Directional Assessment Indicator */}
              <td className="px-4 py-3 text-center whitespace-nowrap">
                <NutrientDifferenceIndicator delta={delta} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

