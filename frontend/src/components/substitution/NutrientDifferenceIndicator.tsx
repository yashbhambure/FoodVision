'use client';

import React from 'react';
import {
  ArrowDown,
  ArrowUp,
  HelpCircle,
  Minus,
} from 'lucide-react';
import type { NutrientDelta } from '@/types/substitution';

interface NutrientDifferenceIndicatorProps {
  delta: NutrientDelta;
}

export const NutrientDifferenceIndicator: React.FC<NutrientDifferenceIndicatorProps> = ({
  delta,
}) => {
  const { trade_off_type, absolute_delta, percentage_delta } = delta;

  if (absolute_delta === null) {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-mono bg-[var(--color-surface-2)] text-[var(--color-text-3)] border border-[var(--color-line)]">
        <HelpCircle className="h-3 w-3" />
        <span>Unassayed</span>
      </span>
    );
  }

  // Determine directional arrow
  const isIncrease = absolute_delta > 0;
  const isDecrease = absolute_delta < 0;
  const isZero = absolute_delta === 0;

  // Directional arrow icon
  const ArrowIcon = isIncrease ? ArrowUp : isDecrease ? ArrowDown : Minus;

  // Trade-off classification styles
  if (trade_off_type === 'favorable') {
    return (
      <span
        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-mono bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
        title="Favorable nutritional difference aligned with health targets"
      >
        <ArrowIcon className="h-3 w-3 text-emerald-400 shrink-0" />
        <span>
          {percentage_delta !== null
            ? `${percentage_delta > 0 ? '+' : ''}${percentage_delta.toFixed(1)}%`
            : isZero
            ? '0%'
            : 'Favorable'}
        </span>
        <span className="text-[9px] uppercase tracking-wider text-emerald-400 font-bold ml-0.5">
          (Fav)
        </span>
      </span>
    );
  }

  if (trade_off_type === 'adverse') {
    return (
      <span
        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-mono bg-amber-500/15 text-amber-300 border border-amber-500/30"
        title="Adverse nutritional compromise relative to common targets"
      >
        <ArrowIcon className="h-3 w-3 text-amber-400 shrink-0" />
        <span>
          {percentage_delta !== null
            ? `${percentage_delta > 0 ? '+' : ''}${percentage_delta.toFixed(1)}%`
            : 'Compromise'}
        </span>
        <span className="text-[9px] uppercase tracking-wider text-amber-400 font-bold ml-0.5">
          (Comp)
        </span>
      </span>
    );
  }

  if (trade_off_type === 'neutral') {
    return (
      <span
        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-mono bg-[var(--color-surface-2)] text-[var(--color-text-2)] border border-[var(--color-line)]"
        title="Neutral nutritional shift"
      >
        <ArrowIcon className="h-3 w-3 text-[var(--color-text-3)] shrink-0" />
        <span>
          {percentage_delta !== null
            ? `${percentage_delta > 0 ? '+' : ''}${percentage_delta.toFixed(1)}%`
            : isZero
            ? '0%'
            : 'Neutral'}
        </span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-mono bg-[var(--color-surface-2)] text-[var(--color-text-3)] border border-[var(--color-line)]">
      <Minus className="h-3 w-3" />
      <span>N/A</span>
    </span>
  );
};
