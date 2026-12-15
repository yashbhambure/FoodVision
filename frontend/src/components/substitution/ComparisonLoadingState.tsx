'use client';

import React from 'react';
import { ArrowLeftRight } from 'lucide-react';

interface ComparisonLoadingStateProps {
  baseName: string;
  candidateName: string;
}

export const ComparisonLoadingState: React.FC<ComparisonLoadingStateProps> = ({
  baseName,
  candidateName,
}) => {
  return (
    <div
      role="status"
      aria-live="polite"
      className="p-10 text-center rounded-2xl bg-[var(--color-surface-1)] border border-[var(--color-line)] space-y-4"
    >
      <div className="relative flex h-14 w-14 items-center justify-center mx-auto">
        <div className="absolute inset-0 rounded-full border-2 border-[var(--accent-cyan)]/20 border-t-[var(--accent-cyan)] animate-spin" />
        <ArrowLeftRight className="h-6 w-6 text-[var(--accent-cyan)]" />
      </div>
      <div className="space-y-1">
        <h4 className="text-sm font-semibold text-[var(--color-text)] font-mono">
          CALCULATING NUTRITIONAL DELTAS &amp; COMPROMISES
        </h4>
        <p className="text-xs text-[var(--color-text-3)] font-mono max-w-md mx-auto">
          Comparing USDA reference assays for {baseName} against {candidateName}...
        </p>
      </div>
    </div>
  );
};

