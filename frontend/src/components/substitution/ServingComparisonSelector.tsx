'use client';

import React from 'react';
import { Scale } from 'lucide-react';

interface ServingComparisonSelectorProps {
  servingSize: 'small' | 'medium' | 'large' | 'custom' | null;
  customWeightG: number;
  onSelectMode: (
    serving: 'small' | 'medium' | 'large' | 'custom' | null,
    customG: number
  ) => void;
  isLoading: boolean;
}

export const ServingComparisonSelector: React.FC<ServingComparisonSelectorProps> = ({
  servingSize,
  customWeightG,
  onSelectMode,
  isLoading,
}) => {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-line)]">
      <div className="flex items-center gap-2">
        <Scale className="h-4 w-4 text-purple-400 shrink-0" />
        <span className="text-xs font-mono font-semibold text-[var(--color-text)]">
          COMPARISON BASIS:
        </span>
      </div>

      <div className="flex items-center gap-1.5 flex-wrap">
        <button
          type="button"
          onClick={() => onSelectMode(null, customWeightG)}
          disabled={isLoading}
          aria-pressed={servingSize === null}
          className={`px-3 py-2 rounded-lg text-xs font-mono border transition-colors cursor-pointer min-h-[44px] flex items-center justify-center ${
            servingSize === null
              ? 'bg-purple-500/25 border-purple-500/50 text-purple-200 shadow-[0_0_8px_rgba(168,85,247,0.2)]'
              : 'bg-[var(--color-surface-1)] border-[var(--color-line)] text-[var(--color-text-2)] hover:border-[var(--color-line-strong)]'
          }`}
        >
          Per 100g (Standard)
        </button>

        <button
          type="button"
          onClick={() => onSelectMode('small', customWeightG)}
          disabled={isLoading}
          aria-pressed={servingSize === 'small'}
          className={`px-3 py-2 rounded-lg text-xs font-mono border transition-colors cursor-pointer min-h-[44px] flex items-center justify-center ${
            servingSize === 'small'
              ? 'bg-purple-500/25 border-purple-500/50 text-purple-200 shadow-[0_0_8px_rgba(168,85,247,0.2)]'
              : 'bg-[var(--color-surface-1)] border-[var(--color-line)] text-[var(--color-text-2)] hover:border-[var(--color-line-strong)]'
          }`}
        >
          Small Serving
        </button>

        <button
          type="button"
          onClick={() => onSelectMode('medium', customWeightG)}
          disabled={isLoading}
          aria-pressed={servingSize === 'medium'}
          className={`px-3 py-2 rounded-lg text-xs font-mono border transition-colors cursor-pointer min-h-[44px] flex items-center justify-center ${
            servingSize === 'medium'
              ? 'bg-purple-500/25 border-purple-500/50 text-purple-200 shadow-[0_0_8px_rgba(168,85,247,0.2)]'
              : 'bg-[var(--color-surface-1)] border-[var(--color-line)] text-[var(--color-text-2)] hover:border-[var(--color-line-strong)]'
          }`}
        >
          Medium Serving
        </button>

        <button
          type="button"
          onClick={() => onSelectMode('large', customWeightG)}
          disabled={isLoading}
          aria-pressed={servingSize === 'large'}
          className={`px-3 py-2 rounded-lg text-xs font-mono border transition-colors cursor-pointer min-h-[44px] flex items-center justify-center ${
            servingSize === 'large'
              ? 'bg-purple-500/25 border-purple-500/50 text-purple-200 shadow-[0_0_8px_rgba(168,85,247,0.2)]'
              : 'bg-[var(--color-surface-1)] border-[var(--color-line)] text-[var(--color-text-2)] hover:border-[var(--color-line-strong)]'
          }`}
        >
          Large Serving
        </button>

        <button
          type="button"
          onClick={() => onSelectMode('custom', customWeightG)}
          disabled={isLoading}
          aria-pressed={servingSize === 'custom'}
          className={`px-3 py-2 rounded-lg text-xs font-mono border transition-colors cursor-pointer min-h-[44px] flex items-center justify-center ${
            servingSize === 'custom'
              ? 'bg-purple-500/25 border-purple-500/50 text-purple-200 shadow-[0_0_8px_rgba(168,85,247,0.2)]'
              : 'bg-[var(--color-surface-1)] border-[var(--color-line)] text-[var(--color-text-2)] hover:border-[var(--color-line-strong)]'
          }`}
        >
          Custom
        </button>

        {servingSize === 'custom' && (
          <div className="inline-flex items-center gap-1 ml-1">
            <input
              type="number"
              min="0.1"
              max="2000"
              step="0.1"
              value={customWeightG}
              onChange={(e) => {
                const num = Number(e.target.value);
                const val = isNaN(num) ? 100 : Math.max(0.1, Math.min(2000, num));
                onSelectMode('custom', val);
              }}
              disabled={isLoading}
              aria-label="Custom portion in grams (0.1g to 2000g)"
              className="w-20 px-2 py-1.5 rounded-lg bg-[var(--color-surface-1)] border border-[var(--color-ctrl-border,#667794)] text-xs font-mono text-[var(--color-text)] text-center min-h-[44px]"
            />
            <span className="text-[11px] font-mono text-[var(--color-text-3)]">g</span>
          </div>
        )}
      </div>
    </div>
  );
};

