'use client';

import React from 'react';
import { ArrowRight, Scale, X } from 'lucide-react';

interface ComparisonHeaderProps {
  baseName: string;
  baseCategory?: string;
  candidateName: string;
  candidateCategory?: string;
  baseWeightG?: number | null;
  candidateWeightG?: number | null;
  mode: 'per_100g' | 'per_serving';
  onClose: () => void;
}

export const ComparisonHeader: React.FC<ComparisonHeaderProps> = ({
  baseName,
  baseCategory,
  candidateName,
  candidateCategory,
  baseWeightG,
  candidateWeightG,
  mode,
  onClose,
}) => {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--color-line)] pb-4">
      {/* Comparative Pair Header */}
      <div className="flex items-center gap-3 flex-wrap">
        {/* Base Food Pill */}
        <div className="flex items-center gap-2 p-2 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-line)]">
          <div>
            <span className="text-[10px] font-mono text-[var(--color-text-3)] block uppercase">
              Original Dish
            </span>
            <span className="text-sm font-semibold text-[var(--color-text)]">
              {baseName}
            </span>
            {baseCategory && (
              <span className="text-[10px] text-[var(--color-text-3)] font-mono block">
                {baseCategory}
              </span>
            )}
          </div>
        </div>

        {/* Directional Arrow */}
        <div className="p-1.5 rounded-full bg-[var(--accent-cyan)]/10 text-[var(--accent-cyan)] border border-[var(--accent-cyan)]/30 shrink-0">
          <ArrowRight className="h-4 w-4" />
        </div>

        {/* Alternative Food Pill */}
        <div className="flex items-center gap-2 p-2 rounded-xl bg-[var(--accent-cyan)]/10 border border-[var(--accent-cyan)]/30">
          <div>
            <span className="text-[10px] font-mono text-[var(--accent-cyan)] block uppercase">
              Alternative Food
            </span>
            <span className="text-sm font-semibold text-[var(--color-text)]">
              {candidateName}
            </span>
            {candidateCategory && (
              <span className="text-[10px] text-[var(--color-text-3)] font-mono block">
                {candidateCategory}
              </span>
            )}
          </div>
        </div>

        {/* Portion Basis Pill */}
        <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-mono bg-[var(--color-surface-1)] border border-[var(--color-line)] text-[var(--color-text-2)] max-w-full break-words">
          <Scale className="h-3.5 w-3.5 text-purple-400 shrink-0" />
          <span className="break-words">
            {mode === 'per_100g'
              ? 'Per 100g Standard Reference Basis'
              : `Portions: ${baseName} (${baseWeightG ?? '—'}g) vs ${candidateName} (${candidateWeightG ?? '—'}g)`}
          </span>
        </div>
      </div>

      {/* Close Button (>= 44px target) */}
      <button
        type="button"
        onClick={onClose}
        aria-label="Close nutritional comparison"
        className="min-h-[44px] min-w-[44px] p-2.5 rounded-xl bg-[var(--color-surface-2)] text-[var(--color-text-2)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-3)] border border-[var(--color-line)] transition-colors cursor-pointer self-start sm:self-center flex items-center justify-center shrink-0"
      >
        <X className="h-5 w-5" />
      </button>
    </div>
  );
};
