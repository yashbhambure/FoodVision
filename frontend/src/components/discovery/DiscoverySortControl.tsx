'use client';

import React from 'react';
import { ArrowDownUp } from 'lucide-react';

export interface SortOption {
  value: string;
  label: string;
}

export const SORT_OPTIONS: SortOption[] = [
  { value: 'relevance', label: 'Best Match (Relevance)' },
  { value: 'name_asc', label: 'Dish Name (A – Z)' },
  { value: 'name_desc', label: 'Dish Name (Z – A)' },
  { value: 'calories_asc', label: 'Calories (Lowest First)' },
  { value: 'calories_desc', label: 'Calories (Highest First)' },
  { value: 'protein_desc', label: 'Protein (Highest First)' },
];

interface DiscoverySortControlProps {
  currentSort: string;
  onSortChange: (sort: string) => void;
  className?: string;
}

export const DiscoverySortControl: React.FC<DiscoverySortControlProps> = ({
  currentSort,
  onSortChange,
  className = '',
}) => {
  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <label htmlFor="discovery-sort-select" className="text-xs font-mono text-[var(--color-text-3)] flex items-center gap-1.5 shrink-0">
        <ArrowDownUp className="w-3.5 h-3.5 text-[var(--accent-cyan)]" />
        <span>Sort:</span>
      </label>

      <select
        id="discovery-sort-select"
        value={currentSort}
        onChange={(e) => onSortChange(e.target.value)}
        className="min-h-[44px] rounded-xl border border-[var(--card-border)] bg-[var(--color-surface-1)] px-3 py-2 text-xs font-mono text-[var(--color-text)] focus:border-[var(--accent-cyan)] focus:outline-hidden transition-all cursor-pointer"
      >
        {SORT_OPTIONS.map((opt) => (
          <option key={opt.value} value={opt.value} className="bg-[var(--color-surface-1)] text-[var(--color-text)]">
            {opt.label}
          </option>
        ))}
      </select>
    </div>
  );
};

