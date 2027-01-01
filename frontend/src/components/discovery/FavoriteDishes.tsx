'use client';

import { useHydrated } from '@/hooks/useHydrated';
import React, { useState } from 'react';
import { Heart, Trash2 } from 'lucide-react';
import type { DiscoveryCatalogItem } from '@/types/discovery';
import { getFavoriteDishes, toggleFavoriteDish } from '@/services/discoveryPreferences';
import { DiscoveryFoodCard } from './DiscoveryFoodCard';

interface FavoriteDishesProps {
  catalogItems: DiscoveryCatalogItem[];
  onSelectDish: (dish: DiscoveryCatalogItem) => void;
  className?: string;
}

export const FavoriteDishes: React.FC<FavoriteDishesProps> = ({
  catalogItems,
  onSelectDish,
  className = '',
}) => {
  const hydrated = useHydrated();
  const [favoriteIds, setFavoriteIds] = useState<string[]>(getFavoriteDishes);

  const favoriteDishes = React.useMemo(() => {
    if (!catalogItems || favoriteIds.length === 0) return [];
    return catalogItems.filter((dish) => favoriteIds.includes(dish.dish_id));
  }, [catalogItems, favoriteIds]);

  if (!hydrated || favoriteDishes.length === 0) {
    return null;
  }

  return (
    <div className={`space-y-4 rounded-3xl border border-[var(--card-border)] bg-[var(--color-surface-1)] p-6 sm:p-8 ${className}`}>
      <div className="flex items-center justify-between border-b border-[var(--card-border)]/60 pb-3">
        <div className="flex items-center gap-2">
          <Heart className="w-5 h-5 text-rose-400 fill-rose-400" />
          <h3 className="font-bold text-base sm:text-lg text-[var(--color-text)]">
            Saved Favorite Dishes
          </h3>
          <span className="rounded-full bg-rose-500/20 text-rose-400 border border-rose-500/30 px-2 py-0.5 text-xs font-mono font-bold">
            {favoriteDishes.length}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        {favoriteDishes.map((dish) => (
          <div key={dish.dish_id} className="relative group">
            <DiscoveryFoodCard item={dish} onSelect={onSelectDish} />
            <button
              type="button"
              onClick={() => {
                const res = toggleFavoriteDish(dish.dish_id);
                setFavoriteIds(res.favorites);
              }}
              title="Remove from favorites"
              aria-label={`Remove ${dish.name} from favorites`}
              className="absolute top-2 right-2 min-h-[36px] min-w-[36px] rounded-lg bg-black/70 backdrop-blur-md text-rose-400 p-2 opacity-0 group-hover:opacity-100 transition-opacity hover:bg-black cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};

