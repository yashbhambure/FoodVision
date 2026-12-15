'use client';

import React from 'react';
import { AlertCircle, RotateCcw, Utensils } from 'lucide-react';
import type { DiscoveryCatalogItem, DiscoveryCatalogResponse } from '@/types/discovery';
import { DiscoveryFoodCard } from './DiscoveryFoodCard';
import { DiscoveryGridSkeleton } from './DiscoverySkeleton';
import { DiscoveryPagination } from './DiscoveryPagination';

interface DiscoveryGalleryProps {
  catalogData?: DiscoveryCatalogResponse | null;
  isLoading: boolean;
  error?: string | null;
  onRetry?: () => void;
  onPageChange: (page: number) => void;
  onSelectDish: (dish: DiscoveryCatalogItem) => void;
  onResetFilters?: () => void;
}

export const DiscoveryGallery: React.FC<DiscoveryGalleryProps> = ({
  catalogData,
  isLoading,
  error,
  onRetry,
  onPageChange,
  onSelectDish,
  onResetFilters,
}) => {
  if (isLoading) {
    return <DiscoveryGridSkeleton count={8} />;
  }

  if (error) {
    return (
      <div
        role="alert"
        className="flex flex-col items-center justify-center rounded-2xl border border-rose-500/30 bg-rose-500/10 p-8 text-center space-y-4"
      >
        <AlertCircle className="w-10 h-10 text-rose-400" />
        <div className="space-y-1">
          <h3 className="text-base font-semibold text-[var(--color-text)]">
            Failed to load gallery dishes
          </h3>
          <p className="text-xs text-[var(--color-text-2)] max-w-md">{error}</p>
        </div>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-rose-500 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-600 transition-all cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Try Again</span>
          </button>
        )}
      </div>
    );
  }

  if (!catalogData || catalogData.items.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-[var(--card-border)] bg-[var(--color-surface-1)] p-12 text-center space-y-4">
        <div className="rounded-full bg-[var(--color-surface-2)] p-4 text-[var(--color-text-3)]">
          <Utensils className="w-8 h-8 opacity-60" />
        </div>
        <div className="space-y-1">
          <h3 className="text-base font-semibold text-[var(--color-text)]">
            No dishes found matching criteria
          </h3>
          <p className="text-xs text-[var(--color-text-2)] max-w-md">
            Try adjusting your search query, or clear cuisine and category filters to browse all 160 reference dishes.
          </p>
        </div>
        {onResetFilters && (
          <button
            type="button"
            onClick={onResetFilters}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-[var(--card-border)] bg-[var(--color-surface-2)] px-4 py-2 text-xs font-medium text-[var(--color-text)] hover:border-[var(--accent-cyan)] transition-all cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5 text-[var(--accent-cyan)]" />
            <span>Reset All Filters</span>
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Responsive Grid: 4 cols on xl, 3 on lg, 2 on sm, 1 on mobile */}
      <div
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-6"
        role="region"
        aria-label="Reference Food Gallery"
      >
        {catalogData.items.map((item) => (
          <DiscoveryFoodCard key={item.dish_id} item={item} onSelect={onSelectDish} />
        ))}
      </div>

      {/* Pagination Controls */}
      <DiscoveryPagination
        currentPage={catalogData.page}
        totalPages={catalogData.total_pages}
        totalItems={catalogData.total}
        pageSize={catalogData.page_size}
        onPageChange={onPageChange}
      />
    </div>
  );
};

