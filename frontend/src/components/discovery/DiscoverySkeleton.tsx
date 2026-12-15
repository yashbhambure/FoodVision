'use client';

import React from 'react';

export const DiscoveryCardSkeleton: React.FC = () => {
  return (
    <div
      className="flex flex-col rounded-2xl border border-[var(--card-border)] bg-[var(--color-surface-1)] overflow-hidden shadow-xs animate-pulse"
      aria-hidden="true"
    >
      <div className="relative aspect-square w-full bg-[var(--color-surface-2)]" />
      <div className="p-4 space-y-3">
        <div className="flex items-center gap-2">
          <div className="h-4 w-16 rounded-full bg-[var(--color-surface-2)]" />
          <div className="h-4 w-20 rounded-full bg-[var(--color-surface-2)]" />
        </div>
        <div className="h-5 w-3/4 rounded bg-[var(--color-surface-2)]" />
        <div className="h-3 w-full rounded bg-[var(--color-surface-2)]" />
        <div className="h-3 w-4/5 rounded bg-[var(--color-surface-2)]" />
        <div className="pt-2 flex items-center justify-between border-t border-[var(--card-border)]">
          <div className="h-4 w-24 rounded bg-[var(--color-surface-2)]" />
          <div className="h-8 w-20 rounded-lg bg-[var(--color-surface-2)]" />
        </div>
      </div>
    </div>
  );
};

export const DiscoveryGridSkeleton: React.FC<{ count?: number }> = ({ count = 8 }) => {
  return (
    <div
      className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-6"
      role="status"
      aria-label="Loading dishes"
    >
      {Array.from({ length: count }).map((_, idx) => (
        <DiscoveryCardSkeleton key={idx} />
      ))}
      <span className="sr-only">Loading reference food gallery items...</span>
    </div>
  );
};

export const SimilarityResultSkeleton: React.FC = () => {
  return (
    <div
      className="flex flex-col sm:flex-row items-center gap-4 rounded-2xl border border-[var(--card-border)] bg-[var(--color-surface-1)] p-4 animate-pulse"
      aria-hidden="true"
    >
      <div className="h-28 w-28 shrink-0 rounded-xl bg-[var(--color-surface-2)]" />
      <div className="flex-1 w-full space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="h-5 w-1/3 rounded bg-[var(--color-surface-2)]" />
          <div className="h-6 w-28 rounded-full bg-[var(--color-surface-2)]" />
        </div>
        <div className="h-4 w-1/2 rounded bg-[var(--color-surface-2)]" />
        <div className="h-4 w-2/3 rounded bg-[var(--color-surface-3)]" />
      </div>
    </div>
  );
};

