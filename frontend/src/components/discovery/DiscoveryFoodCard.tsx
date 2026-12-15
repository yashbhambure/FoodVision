'use client';

import React, { useState } from 'react';
import { Eye, Utensils } from 'lucide-react';
import type { DiscoveryCatalogItem } from '@/types/discovery';
import { resolveDiscoveryAssetUrl } from '@/services/discoveryApi';

interface DiscoveryFoodCardProps {
  item: DiscoveryCatalogItem;
  onSelect: (item: DiscoveryCatalogItem) => void;
}

export const DiscoveryFoodCard: React.FC<DiscoveryFoodCardProps> = ({ item, onSelect }) => {
  const [imageError, setImageError] = useState(false);
  const resolvedImageUrl = resolveDiscoveryAssetUrl(item.image_url);
  const resolvedThumbnailUrl = resolveDiscoveryAssetUrl(item.thumbnail_url);

  return (
    <div className="group flex flex-col rounded-2xl border border-[var(--card-border)] bg-[var(--color-surface-1)] hover:border-[var(--accent-cyan)]/40 hover:shadow-md transition-all overflow-hidden duration-200">
      {/* Image Container */}
      <div className="relative aspect-square w-full overflow-hidden bg-[var(--color-surface-2)]">
        {!imageError ? (
          <img
            src={resolvedImageUrl || resolvedThumbnailUrl}
            alt={item.name}
            loading="lazy"
            onError={() => setImageError(true)}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center p-4 text-center text-[var(--color-text-3)] bg-[var(--color-surface-2)]">
            <Utensils className="w-8 h-8 mb-2 opacity-50" />
            <span className="text-xs font-mono">Image unavailable</span>
          </div>
        )}

        {/* Cuisine & Category Overlay Badges */}
        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
          <span className="rounded-md bg-black/60 backdrop-blur-md px-2 py-0.5 text-[11px] font-mono font-medium text-white shadow-xs">
            {item.cuisine}
          </span>
          <span className="rounded-md bg-[var(--accent-purple)]/80 backdrop-blur-md px-2 py-0.5 text-[11px] font-mono font-medium text-white shadow-xs">
            {item.category}
          </span>
        </div>

        {/* USDA Verified indicator if verified */}
        {item.nutrition_provenance === 'verified_usda_match' && (
          <div className="absolute top-3 right-3">
            <span
              className="rounded-md bg-emerald-500/80 backdrop-blur-md px-1.5 py-0.5 text-[10px] font-mono font-bold text-white shadow-xs"
              title="Verified against USDA database"
            >
              USDA
            </span>
          </div>
        )}
      </div>

      {/* Card Content */}
      <div className="flex flex-1 flex-col justify-between p-4 space-y-3">
        <div>
          <h3 className="font-semibold text-base text-[var(--color-text)] group-hover:text-[var(--accent-cyan)] transition-colors line-clamp-1">
            {item.name}
          </h3>

          {item.description ? (
            <p className="mt-1 text-xs text-[var(--color-text-2)] line-clamp-2 leading-relaxed">
              {item.description}
            </p>
          ) : item.ingredients && item.ingredients.length > 0 ? (
            <p className="mt-1 text-xs text-[var(--color-text-3)] line-clamp-1 font-mono">
              {item.ingredients.slice(0, 4).join(', ')}
              {item.ingredients.length > 4 ? '…' : ''}
            </p>
          ) : null}
        </div>

        {/* Nutrition Snippet & Details Action */}
        <div className="pt-2 flex items-center justify-between border-t border-[var(--card-border)]/60 text-xs font-mono">
          <div className="text-[var(--color-text-2)]">
            {item.nutrition_summary?.calories_kcal ? (
              <span>
                <strong className="text-[var(--color-text)]">{Math.round(item.nutrition_summary.calories_kcal)}</strong> kcal
              </span>
            ) : (
              <span className="text-[var(--color-text-3)]">Portion ref</span>
            )}
          </div>

          <button
            type="button"
            onClick={() => onSelect(item)}
            className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium text-[var(--accent-cyan)] hover:bg-[var(--accent-cyan-dim)] transition-all cursor-pointer"
            aria-label={`View details for ${item.name}`}
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Details</span>
          </button>
        </div>
      </div>
    </div>
  );
};

