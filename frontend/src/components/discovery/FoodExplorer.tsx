'use client';

import React from 'react';
import type { DiscoveryCatalogItem, DiscoveryCatalogResponse, DiscoverySearchParams } from '@/types/discovery';
import { DiscoverySearchBar } from './DiscoverySearchBar';
import { DiscoverySortControl } from './DiscoverySortControl';
import { DiscoveryFilters } from './DiscoveryFilters';
import { DiscoveryAdvancedFilters } from './DiscoveryAdvancedFilters';
import { ActiveFilterChips } from './ActiveFilterChips';
import { DiscoveryGallery } from './DiscoveryGallery';

interface FoodExplorerProps {
  searchParams: DiscoverySearchParams;
  onUpdateSearchParams: (updates: Partial<DiscoverySearchParams>) => void;
  onRemoveFilterParam: (key: keyof DiscoverySearchParams) => void;
  onResetAllFilters: () => void;
  searchData?: DiscoveryCatalogResponse | null;
  isSearchLoading: boolean;
  searchError?: string | null;
  isAdvancedFiltersOpen: boolean;
  onToggleAdvancedFilters: () => void;
  onRetrySearch: () => void;
  onSelectDish: (dish: DiscoveryCatalogItem) => void;
}

export const FoodExplorer: React.FC<FoodExplorerProps> = ({
  searchParams,
  onUpdateSearchParams,
  onRemoveFilterParam,
  onResetAllFilters,
  searchData,
  isSearchLoading,
  searchError,
  isAdvancedFiltersOpen,
  onToggleAdvancedFilters,
  onRetrySearch,
  onSelectDish,
}) => {
  return (
    <div className="space-y-6">
      {/* Search Bar & Auto-suggestions + Sort */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <DiscoverySearchBar
          value={searchParams.q || ''}
          onChange={(q) => onUpdateSearchParams({ q })}
          onSearchSubmit={(q) => onUpdateSearchParams({ q })}
          className="flex-1"
        />

        <DiscoverySortControl
          currentSort={searchParams.sort || 'relevance'}
          onSortChange={(sort) => onUpdateSearchParams({ sort })}
        />
      </div>

      {/* Cuisines & Categories quick pills */}
      <DiscoveryFilters
        searchQuery=""
        onSearchChange={() => {}}
        selectedCuisine={searchParams.cuisine || ''}
        onCuisineChange={(cuisine) => onUpdateSearchParams({ cuisine })}
        selectedCategory={searchParams.category || ''}
        onCategoryChange={(category) => onUpdateSearchParams({ category })}
        onReset={onResetAllFilters}
        totalResults={searchData?.total}
      />

      {/* Advanced Multi-Dimensional Filter Drawer */}
      <DiscoveryAdvancedFilters
        params={searchParams}
        onUpdateParams={onUpdateSearchParams}
        onResetAll={onResetAllFilters}
        isOpen={isAdvancedFiltersOpen}
        onToggleOpen={onToggleAdvancedFilters}
      />

      {/* Active Filter Chips */}
      <ActiveFilterChips
        params={searchParams}
        onRemoveParam={onRemoveFilterParam}
        onClearAll={onResetAllFilters}
      />

      {/* Search Results Grid */}
      <DiscoveryGallery
        catalogData={searchData}
        isLoading={isSearchLoading}
        error={searchError}
        onRetry={onRetrySearch}
        onPageChange={(page) => onUpdateSearchParams({ page })}
        onSelectDish={onSelectDish}
        onResetFilters={onResetAllFilters}
      />
    </div>
  );
};
