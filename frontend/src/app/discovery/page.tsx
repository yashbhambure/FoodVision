'use client';

import { scheduleRequest } from '@/services/scheduleRequest';
import React, { useEffect, useState, useCallback } from 'react';
import type {
  DiscoveryCatalogItem,
  DiscoveryHealthResponse,
  DiscoverySearchParams,
  DiscoverySearchResponse,
  DiscoveryPreferences,
} from '@/types/discovery';
import {
  fetchDiscoveryCatalog,
  fetchDiscoveryHealth,
  searchDiscoveryCatalog,
} from '@/services/discoveryApi';
import {
  getDiscoveryPreferences,
} from '@/services/discoveryPreferences';
import { DiscoveryHero } from '@/components/discovery/DiscoveryHero';
import { DiscoveryNavigation } from '@/components/discovery/DiscoveryNavigation';
import { DiscoveryGallery } from '@/components/discovery/DiscoveryGallery';
import { VisualSearchPanel } from '@/components/discovery/VisualSearchPanel';
import { DishDetailModal } from '@/components/discovery/DishDetailModal';
import { FoodExplorer } from '@/components/discovery/FoodExplorer';
import { PersonalizationPanel } from '@/components/discovery/PersonalizationPanel';
import { PersonalizedRecommendations } from '@/components/discovery/PersonalizedRecommendations';
import { FavoriteDishes } from '@/components/discovery/FavoriteDishes';
import { RecentlyViewedDishes } from '@/components/discovery/RecentlyViewedDishes';

export default function DiscoveryPage() {
  const [activeTab, setActiveTab] = useState<'gallery' | 'search' | 'explorer'>('gallery');
  const [health, setHealth] = useState<DiscoveryHealthResponse | null>(null);

  // Gallery browsing state
  const [galleryPage, setGalleryPage] = useState<number>(1);
  const [galleryData, setGalleryData] = useState<DiscoverySearchResponse | null>(null);
  const [isGalleryLoading, setIsGalleryLoading] = useState<boolean>(true);
  const [galleryError, setGalleryError] = useState<string | null>(null);

  // Reference dishes collection for recommendations & favorites
  const [referenceDishes, setReferenceDishes] = useState<DiscoveryCatalogItem[]>([]);

  // Search & Advanced Filters State
  const [searchParams, setSearchParams] = useState<DiscoverySearchParams>({
    q: '',
    cuisine: '',
    category: '',
    sort: 'relevance',
    page: 1,
    pageSize: 20,
  });

  const [isAdvancedFiltersOpen, setIsAdvancedFiltersOpen] = useState<boolean>(false);
  const [isPersonalizationOpen, setIsPersonalizationOpen] = useState<boolean>(false);
  const [preferences, setPreferences] = useState<DiscoveryPreferences>(getDiscoveryPreferences());

  // Search results state (Full-catalog)
  const [searchData, setSearchData] = useState<DiscoverySearchResponse | null>(null);
  const [isSearchLoading, setIsSearchLoading] = useState<boolean>(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  // Visual search result count for badge
  const [visualSearchResultCount, setVisualSearchResultCount] = useState<number>(0);

  // Active dish for detail modal
  const [activeDish, setActiveDish] = useState<DiscoveryCatalogItem | string | null>(null);

  // Health check on initial mount
  useEffect(() => {
    fetchDiscoveryHealth()
      .then((res) => setHealth(res))
      .catch(() => {});
  }, []);

  // Fetch initial reference dishes for personalization / favorites (first 50 items)
  useEffect(() => {
    fetchDiscoveryCatalog({ page: 1, pageSize: 50 })
      .then((res) => setReferenceDishes(res.items))
      .catch(() => {});
  }, []);

  // Load Gallery catalog
  const loadGalleryCatalog = useCallback(async (page: number) => {
    setIsGalleryLoading(true);
    setGalleryError(null);
    try {
      const data = await searchDiscoveryCatalog({ page, pageSize: 20, sort: 'name_asc' });
      setGalleryData(data);
    } catch (err: unknown) {
      setGalleryError(err instanceof Error ? err.message : 'Failed to fetch gallery.');
    } finally {
      setIsGalleryLoading(false);
    }
  }, []);

  useEffect(() => scheduleRequest(() => {
    loadGalleryCatalog(galleryPage);
  }), [galleryPage, loadGalleryCatalog]);

  // Execute full-catalog search and filtering
  const executeSearch = useCallback(async (params: DiscoverySearchParams) => {
    setIsSearchLoading(true);
    setSearchError(null);
    try {
      const data = await searchDiscoveryCatalog(params);
      setSearchData(data);
    } catch (err: unknown) {
      setSearchError(err instanceof Error ? err.message : 'Search failed.');
    } finally {
      setIsSearchLoading(false);
    }
  }, []);

  useEffect(() => scheduleRequest(() => {
    if (activeTab === 'explorer') {
      executeSearch(searchParams);
    }
  }), [activeTab, searchParams, executeSearch]);

  const handleUpdateSearchParams = (updates: Partial<DiscoverySearchParams>) => {
    setSearchParams((prev) => ({
      ...prev,
      ...updates,
      page: updates.page !== undefined ? updates.page : 1, // reset to page 1 on filter change
    }));
  };

  const handleRemoveFilterParam = (key: keyof DiscoverySearchParams, value?: string) => {
    if (key === 'include_ingredients' && value) {
      const current = Array.isArray(searchParams.include_ingredients)
        ? searchParams.include_ingredients
        : searchParams.include_ingredients
        ? searchParams.include_ingredients.split(',')
        : [];
      handleUpdateSearchParams({
        include_ingredients: current.filter((i) => i.trim() !== value.trim()),
      });
    } else if (key === 'exclude_ingredients' && value) {
      const current = Array.isArray(searchParams.exclude_ingredients)
        ? searchParams.exclude_ingredients
        : searchParams.exclude_ingredients
        ? searchParams.exclude_ingredients.split(',')
        : [];
      handleUpdateSearchParams({
        exclude_ingredients: current.filter((i) => i.trim() !== value.trim()),
      });
    } else {
      handleUpdateSearchParams({ [key]: undefined });
    }
  };

  const handleResetAllFilters = () => {
    setSearchParams({
      q: '',
      cuisine: '',
      category: '',
      sort: 'relevance',
      page: 1,
      pageSize: 20,
    });
  };

  return (
    <>
      <div className="discovery-page space-y-6">
        {/* Hero Section */}
        <DiscoveryHero
          activeTab={activeTab}
          onTabChange={setActiveTab}
          gallerySize={health?.gallery_size || 160}
        />

        {/* Navigation Tabs */}
        <DiscoveryNavigation
          activeTab={activeTab}
          onTabChange={setActiveTab}
          resultCount={visualSearchResultCount}
        />

        {/* View Content Panels */}
        <section
          id={`discovery-panel-${activeTab}`}
          role="tabpanel"
          aria-labelledby={`discovery-tab-${activeTab}`}
          className="focus:outline-hidden space-y-8"
        >
          {/* TAB 1: EXPLORE GALLERY */}
          {activeTab === 'gallery' && (
            <div className="space-y-8">
              {/* Personalized Recommendations banner based on local preferences */}
              <PersonalizedRecommendations
                items={referenceDishes}
                preferences={preferences}
                onOpenPreferences={() => setIsPersonalizationOpen(true)}
                onSelectDish={(item) => setActiveDish(item)}
              />

              {/* Saved Favorites row (if any exist) */}
              <FavoriteDishes
                catalogItems={referenceDishes}
                onSelectDish={(item) => setActiveDish(item)}
              />

              {/* Recently viewed row (if any exist) */}
              <RecentlyViewedDishes
                catalogItems={referenceDishes}
                onSelectDish={(item) => setActiveDish(item)}
              />

              {/* Complete 160 reference catalog grid */}
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-[var(--card-border)] pb-3">
                  <div>
                    <h2 className="text-lg font-bold text-[var(--color-text)]">
                      Curated Reference Gallery
                    </h2>
                    <p className="text-xs text-[var(--color-text-3)] font-mono">
                      160 foundational global dishes with precomputed ConvNeXt-Tiny embeddings
                    </p>
                  </div>
                </div>

                <DiscoveryGallery
                  catalogData={galleryData}
                  isLoading={isGalleryLoading}
                  error={galleryError}
                  onRetry={() => loadGalleryCatalog(galleryPage)}
                  onPageChange={setGalleryPage}
                  onSelectDish={(item) => setActiveDish(item)}
                />
              </div>
            </div>
          )}

          {/* TAB 2: VISUAL SEARCH */}
          {activeTab === 'search' && (
            <VisualSearchPanel
              onSelectDish={(dishId) => setActiveDish(dishId)}
              onSearchCompleted={setVisualSearchResultCount}
            />
          )}

          {/* TAB 3: FOOD EXPLORER (INTELLIGENT SEARCH & ADVANCED FILTERS) */}
          {activeTab === 'explorer' && (
            <FoodExplorer
              searchParams={searchParams}
              onUpdateSearchParams={handleUpdateSearchParams}
              onRemoveFilterParam={handleRemoveFilterParam}
              onResetAllFilters={handleResetAllFilters}
              searchData={searchData}
              isSearchLoading={isSearchLoading}
              searchError={searchError}
              isAdvancedFiltersOpen={isAdvancedFiltersOpen}
              onToggleAdvancedFilters={() => setIsAdvancedFiltersOpen(!isAdvancedFiltersOpen)}
              onRetrySearch={() => executeSearch(searchParams)}
              onSelectDish={(item) => setActiveDish(item)}
            />
          )}
        </section>
      </div>

      {/* Dish Detail Modal Dialog */}
      {activeDish && (
        <DishDetailModal
          dishOrId={activeDish}
          onClose={() => setActiveDish(null)}
        />
      )}

      {/* Personalization Preferences Modal */}
      <PersonalizationPanel
        isOpen={isPersonalizationOpen}
        onClose={() => setIsPersonalizationOpen(false)}
        onPreferencesUpdated={(newPrefs) => setPreferences(newPrefs)}
      />
    </>
  );
}
