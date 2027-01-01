'use client';

import { useHydrated } from '@/hooks/useHydrated';
import React from 'react';
import { History } from 'lucide-react';
import type { DiscoveryCatalogItem } from '@/types/discovery';
import { getRecentlyViewedDishes } from '@/services/discoveryPreferences';
import { resolveDiscoveryAssetUrl } from '@/services/discoveryApi';

interface RecentlyViewedDishesProps {
  catalogItems: DiscoveryCatalogItem[];
  onSelectDish: (dish: DiscoveryCatalogItem) => void;
  className?: string;
}

export const RecentlyViewedDishes: React.FC<RecentlyViewedDishesProps> = ({
  catalogItems,
  onSelectDish,
  className = '',
}) => {
  const hydrated = useHydrated();
  const viewedIds = React.useMemo(() => hydrated ? getRecentlyViewedDishes() : [], [hydrated]);

  const viewedDishes = React.useMemo(() => {
    if (!catalogItems || viewedIds.length === 0) return [];
    return viewedIds
      .map((id) => catalogItems.find((d) => d.dish_id === id))
      .filter((d): d is DiscoveryCatalogItem => d !== undefined)
      .slice(0, 8);
  }, [catalogItems, viewedIds]);

  if (viewedDishes.length === 0) return null;

  return (
    <div className={`space-y-3 ${className}`}>
      <div className="flex items-center gap-2 text-xs font-mono font-semibold uppercase tracking-wider text-[var(--color-text-3)]">
        <History className="w-3.5 h-3.5 text-[var(--accent-cyan)]" />
        <span>Recently Viewed Dishes</span>
      </div>

      <div className="flex items-center gap-3 overflow-x-auto pb-2 scrollbar-thin">
        {viewedDishes.map((dish) => {
          const thumbUrl = resolveDiscoveryAssetUrl(dish.thumbnail_url || dish.image_url);
          return (
            <button
              key={dish.dish_id}
              type="button"
              onClick={() => onSelectDish(dish)}
              className="min-h-[44px] shrink-0 flex items-center gap-2.5 rounded-xl border border-[var(--card-border)] bg-[var(--color-surface-1)] p-1.5 pr-3 text-left hover:border-[var(--accent-cyan)]/40 hover:bg-[var(--color-surface-2)] transition-all cursor-pointer group"
            >
              <div className="relative h-9 w-9 shrink-0 overflow-hidden rounded-lg bg-[var(--color-surface-2)]">
                <img
                  src={thumbUrl}
                  alt={dish.name}
                  className="h-full w-full object-cover transition-transform group-hover:scale-110"
                />
              </div>
              <div className="max-w-[120px]">
                <span className="block text-xs font-semibold text-[var(--color-text)] truncate">
                  {dish.name}
                </span>
                <span className="block text-[10px] text-[var(--color-text-3)] font-mono truncate capitalize">
                  {dish.cuisine}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};

