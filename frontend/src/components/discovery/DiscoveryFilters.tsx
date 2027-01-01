'use client';

import React from 'react';
import { Filter, RotateCcw, Search } from 'lucide-react';

import { CATALOG_CUISINES, CATALOG_CATEGORIES } from './catalogOptions';

interface DiscoveryFiltersProps {
  searchQuery: string;
  onSearchChange: (query: string) => void;
  selectedCuisine: string;
  onCuisineChange: (cuisine: string) => void;
  selectedCategory: string;
  onCategoryChange: (category: string) => void;
  onReset: () => void;
  totalResults?: number;
}

export const DiscoveryFilters: React.FC<DiscoveryFiltersProps> = ({
  searchQuery,
  onSearchChange,
  selectedCuisine,
  onCuisineChange,
  selectedCategory,
  onCategoryChange,
  onReset,
  totalResults,
}) => {
  const normSelectedCuisine = selectedCuisine.trim().toLowerCase().replace(' ', '_').replace('-', '_');
  const normSelectedCategory = selectedCategory.trim().toLowerCase().replace(' ', '_').replace('-', '_');

  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    Boolean(normSelectedCuisine) ||
    Boolean(normSelectedCategory);

  return (
    <div
      className="space-y-4 rounded-2xl border border-[var(--card-border)] bg-[var(--color-surface-1)] p-4 sm:p-5 shadow-xs"
      role="search"
      aria-label="Filter food gallery dishes"
    >
      {/* Top Bar: Search Input & Reset */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        {/* Search Bar */}
        <div className="relative flex-1">
          <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5">
            <Search className="w-4 h-4 text-[var(--color-text-3)]" />
          </div>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search dishes by name, cuisine, or ingredients..."
            aria-label="Search dishes"
            className="min-h-[44px] w-full rounded-xl border border-[var(--card-border)] bg-[var(--color-surface-2)] pl-10 pr-4 text-sm text-[var(--color-text)] placeholder-[var(--color-text-3)] focus:border-[var(--accent-cyan)] focus:outline-hidden transition-all"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              className="absolute inset-y-0 right-0 flex items-center pr-3.5 text-xs text-[var(--color-text-3)] hover:text-[var(--color-text)] cursor-pointer"
              aria-label="Clear search input"
            >
              Clear
            </button>
          )}
        </div>

        {/* Total Results Readout & Reset Button */}
        <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
          {totalResults !== undefined && (
            <span className="text-xs font-mono text-[var(--color-text-3)]">
              <strong className="text-[var(--color-text)] font-semibold">{totalResults}</strong> dishes
            </span>
          )}

          {hasActiveFilters && (
            <button
              type="button"
              onClick={onReset}
              className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-xs font-mono text-rose-400 hover:bg-rose-500/20 transition-all cursor-pointer"
              aria-label="Reset all active filters"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Filters</span>
            </button>
          )}
        </div>
      </div>

      {/* Cuisines Pills */}
      <div className="space-y-1.5">
        <div className="flex items-center gap-1.5 text-xs font-mono text-[var(--color-text-3)]">
          <Filter className="w-3 h-3 text-[var(--accent-cyan)]" />
          <span>Cuisine (10 catalog traditions):</span>
        </div>
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1.5 scrollbar-thin">
          {CATALOG_CUISINES.map((option) => {
            const isSelected = !option.value
              ? !normSelectedCuisine
              : normSelectedCuisine === option.value;
            return (
              <button
                key={option.value || 'all-cuisines'}
                type="button"
                onClick={() => onCuisineChange(option.value)}
                className={`min-h-[36px] shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium transition-all cursor-pointer ${isSelected
                  ? 'bg-[var(--accent-cyan)] text-[var(--color-on-accent)] font-semibold shadow-xs'
                  : 'bg-[var(--color-surface-2)] text-[var(--color-text-2)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-3)] border border-[var(--card-border)]'
                  }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Categories Dropdown / Pills */}
      <div className="space-y-1.5">
        <div className="flex items-center gap-1.5 text-xs font-mono text-[var(--color-text-3)]">
          <Filter className="w-3 h-3 text-[var(--accent-purple)]" />
          <span>Category (10 verified classifications):</span>
        </div>
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-thin">
          {CATALOG_CATEGORIES.map((option) => {
            const isSelected = !option.value
              ? !normSelectedCategory
              : normSelectedCategory === option.value;
            return (
              <button
                key={option.value || 'all-categories'}
                type="button"
                onClick={() => onCategoryChange(option.value)}
                className={`min-h-[36px] shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium transition-all cursor-pointer ${isSelected
                  ? 'bg-[var(--accent-purple)] text-white font-semibold shadow-xs'
                  : 'bg-[var(--color-surface-2)] text-[var(--color-text-2)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-3)] border border-[var(--card-border)]'
                  }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
