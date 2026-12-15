'use client';

import React from 'react';
import { Settings, Sparkles, Utensils } from 'lucide-react';
import type { DiscoveryCatalogItem, DiscoveryPreferences } from '@/types/discovery';
import { DiscoveryFoodCard } from './DiscoveryFoodCard';

interface PersonalizedRecommendationsProps {
  items: DiscoveryCatalogItem[];
  preferences: DiscoveryPreferences;
  onOpenPreferences: () => void;
  onSelectDish: (dish: DiscoveryCatalogItem) => void;
  className?: string;
}

export const PersonalizedRecommendations: React.FC<PersonalizedRecommendationsProps> = ({
  items,
  preferences,
  onOpenPreferences,
  onSelectDish,
  className = '',
}) => {
  const hasPreferences =
    preferences.preferred_cuisines.length > 0 ||
    preferences.preferred_categories.length > 0 ||
    preferences.dietary_preferences.length > 0 ||
    preferences.excluded_ingredients.length > 0;

  // Score dishes against preferences
  const recommendedDishes = React.useMemo(() => {
    if (!items || items.length === 0) return [];

    const scored = items.map((dish) => {
      let score = 0;
      const reasons: string[] = [];

      // Cuisine match
      if (preferences.preferred_cuisines.includes(dish.cuisine.toLowerCase())) {
        score += 30;
        reasons.push(`${dish.cuisine} cuisine`);
      }

      // Category match
      if (preferences.preferred_categories.includes(dish.category.toLowerCase())) {
        score += 20;
        reasons.push(`${dish.category} category`);
      }

      // Dietary matches
      if (preferences.dietary_preferences.includes('vegetarian') && dish.dietary_flags?.is_vegetarian) {
        score += 25;
        reasons.push('Vegetarian');
      }
      if (preferences.dietary_preferences.includes('vegan') && dish.dietary_flags?.is_vegan) {
        score += 25;
        reasons.push('Vegan');
      }
      if (preferences.dietary_preferences.includes('gluten_free') && dish.dietary_flags?.is_gluten_free) {
        score += 20;
        reasons.push('Gluten-Free');
      }

      // Excluded ingredient hard filter
      if (preferences.excluded_ingredients.length > 0) {
        const dishIngs = dish.ingredients.map((i) => i.toLowerCase());
        const hasExcluded = preferences.excluded_ingredients.some((ex) =>
          dishIngs.some((i) => i.includes(ex.toLowerCase()))
        );
        if (hasExcluded) {
          score = -999;
        }
      }

      return { dish, score, reasonText: reasons.join(' • ') };
    });

    return scored
      .filter((s) => s.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 4);
  }, [items, preferences]);

  if (!hasPreferences || recommendedDishes.length === 0) {
    return (
      <div className={`rounded-3xl border border-[var(--card-border)] bg-gradient-to-r from-[var(--accent-cyan)]/5 via-[var(--color-surface-1)] to-[var(--accent-purple)]/5 p-6 sm:p-8 flex flex-col sm:flex-row items-center justify-between gap-4 ${className}`}>
        <div className="flex items-center gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[var(--accent-cyan-dim)] text-[var(--accent-cyan)] border border-[var(--accent-cyan)]/30">
            <Sparkles className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-base font-bold text-[var(--color-text)]">
              Personalize Your Food Discovery
            </h3>
            <p className="text-xs text-[var(--color-text-2)] max-w-lg">
              Set your favorite cuisines, categories, and dietary lifestyles to receive customized catalog suggestions.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenPreferences}
          className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-[var(--accent-cyan)]/40 bg-[var(--accent-cyan-dim)] px-4 py-2.5 text-xs font-mono font-bold text-[var(--accent-cyan)] hover:bg-[var(--accent-cyan)]/30 transition-all cursor-pointer shrink-0"
        >
          <Settings className="w-4 h-4" />
          <span>Set Preferences</span>
        </button>
      </div>
    );
  }

  return (
    <div className={`space-y-4 ${className}`}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm font-bold text-[var(--color-text)]">
          <Sparkles className="w-4 h-4 text-[var(--accent-cyan)]" />
          <span>Recommended For You (Based on Your Preferences)</span>
        </div>

        <button
          type="button"
          onClick={onOpenPreferences}
          className="min-h-[44px] inline-flex items-center gap-1.5 text-xs font-mono text-[var(--accent-cyan)] hover:underline cursor-pointer"
        >
          <Settings className="w-3.5 h-3.5" />
          <span>Adjust Preferences</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        {recommendedDishes.map(({ dish, reasonText }) => (
          <div key={dish.dish_id} className="relative flex flex-col">
            <DiscoveryFoodCard item={dish} onSelect={onSelectDish} />
            {reasonText && (
              <div className="mt-1.5 rounded-lg bg-[var(--accent-cyan-dim)] border border-[var(--accent-cyan)]/30 px-2 py-1 text-[10px] font-mono text-[var(--accent-cyan)] truncate text-center">
                Matches: {reasonText}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

