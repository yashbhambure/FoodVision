'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Heart,
  Loader2,
  Tag,
  Utensils,
  X,
} from 'lucide-react';
import type { DiscoveryCatalogItem, DiscoveryDishDetails } from '@/types/discovery';
import { fetchDiscoveryDishDetails, resolveDiscoveryAssetUrl } from '@/services/discoveryApi';
import {
  addRecentlyViewedDish,
  isFavoriteDish,
  toggleFavoriteDish,
} from '@/services/discoveryPreferences';
import { NutritionSummary } from './NutritionSummary';
import { AttributionDetails } from './AttributionDetails';

interface DishDetailModalProps {
  dishOrId: DiscoveryCatalogItem | DiscoveryDishDetails | string;
  onClose: () => void;
}

export const DishDetailModal: React.FC<DishDetailModalProps> = (props) => (
  <DiscoveryDetails key={typeof props.dishOrId === 'string' ? props.dishOrId : props.dishOrId?.dish_id} {...props} />
);

const DiscoveryDetails: React.FC<DishDetailModalProps> = ({ dishOrId, onClose }) => {
  const [details, setDetails] = useState<DiscoveryDishDetails | DiscoveryCatalogItem | null>(() => {
    if (typeof dishOrId === 'object' && dishOrId !== null) {
      return dishOrId;
    }
    return null;
  });
  const [isLoading, setIsLoading] = useState<boolean>(typeof dishOrId === 'string');
  const [error, setError] = useState<string | null>(null);
  const [imageError, setImageError] = useState(false);
  const [isFav, setIsFav] = useState(() => isFavoriteDish(typeof dishOrId === 'string' ? dishOrId : dishOrId?.dish_id ?? ''));

  const dialogRef = useRef<HTMLDivElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);

  // Track recently viewed & favorite status
  useEffect(() => {
    if (details?.dish_id) {
      addRecentlyViewedDish(details.dish_id);
    }
  }, [details]);

  // Load details if string dish_id was passed
  useEffect(() => {
    if (typeof dishOrId === 'string') {
      fetchDiscoveryDishDetails(dishOrId)
        .then((data) => {
          setDetails(data);
          setIsLoading(false);
        })
        .catch((err) => {
          setError(err instanceof Error ? err.message : 'Failed to load dish details');
          setIsLoading(false);
        });
    }
  }, [dishOrId]);

  // Focus trap & Escape key listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    // Initial focus on close button
    const timer = setTimeout(() => {
      closeButtonRef.current?.focus();
    }, 50);

    // Prevent background scrolling while modal is open
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prevOverflow;
      clearTimeout(timer);
    };
  }, [onClose]);

  const resolvedImageUrl = details ? resolveDiscoveryAssetUrl(details.image_url) : '';
  const resolvedThumbnailUrl = details ? resolveDiscoveryAssetUrl(details.thumbnail_url) : '';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 md:p-6 bg-black/75 backdrop-blur-sm overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="dish-detail-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        className="relative my-8 w-full max-w-3xl overflow-hidden rounded-3xl border border-[var(--card-border)] bg-[var(--color-surface-1)] shadow-2xl transition-all"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Actions: Favorite Toggle & Close Button */}
        <div className="absolute top-4 right-4 z-20 flex items-center gap-2">
          {details && (
            <button
              type="button"
              onClick={() => {
                const res = toggleFavoriteDish(details.dish_id);
                setIsFav(res.isFavorite);
              }}
              aria-label={isFav ? `Remove ${details.name} from favorites` : `Save ${details.name} to favorites`}
              className={`min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-full backdrop-blur-md transition-all cursor-pointer shadow-md ${
                isFav
                  ? 'bg-rose-500 text-white'
                  : 'bg-black/60 text-white hover:bg-black/90'
              }`}
            >
              <Heart className={`w-5 h-5 ${isFav ? 'fill-current' : ''}`} />
            </button>
          )}

          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close dish details modal"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-full bg-black/60 backdrop-blur-md text-white hover:bg-black/90 transition-all cursor-pointer shadow-md"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {isLoading ? (
          <div className="flex h-96 flex-col items-center justify-center gap-3 p-8 text-center text-[var(--accent-cyan)] font-mono">
            <Loader2 className="w-8 h-8 animate-spin" />
            <span className="text-sm">Loading reference dish details...</span>
          </div>
        ) : error || !details ? (
          <div className="flex flex-col items-center justify-center p-8 text-center space-y-4">
            <AlertCircle className="w-10 h-10 text-rose-400" />
            <h3 className="text-base font-semibold text-[var(--color-text)]">Could not load dish profile</h3>
            <p className="text-xs text-[var(--color-text-2)]">{error || 'Dish not found'}</p>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[var(--color-surface-2)] text-xs text-[var(--color-text)] font-medium"
            >
              Close
            </button>
          </div>
        ) : (
          <div className="max-h-[85vh] overflow-y-auto">
            {/* Hero Image Section */}
            <div className="relative aspect-video w-full overflow-hidden bg-[var(--color-surface-2)]">
              {!imageError ? (
                <img
                  src={resolvedImageUrl || resolvedThumbnailUrl}
                  alt={details.name}
                  onError={() => setImageError(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center text-[var(--color-text-3)]">
                  <Utensils className="w-12 h-12 opacity-50 mb-2" />
                  <span className="text-xs font-mono">Image preview unavailable</span>
                </div>
              )}

              {/* Overlaid Badges */}
              <div className="absolute bottom-4 left-4 flex flex-wrap gap-2">
                <span className="rounded-lg bg-black/70 backdrop-blur-md px-3 py-1 text-xs font-mono font-medium text-white shadow-xs">
                  {details.cuisine}
                </span>
                <span className="rounded-lg bg-[var(--accent-purple)]/90 backdrop-blur-md px-3 py-1 text-xs font-mono font-medium text-white shadow-xs">
                  {details.category}
                </span>
                {details.meal_type && (
                  <span className="rounded-lg bg-black/60 backdrop-blur-md px-3 py-1 text-xs font-mono font-medium text-white/90 shadow-xs">
                    {details.meal_type}
                  </span>
                )}
              </div>
            </div>

            {/* Modal Body */}
            <div className="p-6 sm:p-8 space-y-6">
              {/* Title & Aliases */}
              <div className="space-y-1.5 border-b border-[var(--card-border)] pb-4">
                <div className="flex items-center justify-between gap-4">
                  <h2
                    id="dish-detail-modal-title"
                    className="text-2xl sm:text-3xl font-extrabold text-[var(--color-text)] tracking-tight"
                  >
                    {details.name}
                  </h2>
                </div>

                {details.aliases && details.aliases.length > 0 && (
                  <div className="text-xs text-[var(--color-text-3)] font-mono">
                    <span>Also known as: </span>
                    <span className="text-[var(--color-text-2)]">{details.aliases.join(', ')}</span>
                  </div>
                )}

                {details.description && (
                  <p className="mt-3 text-sm text-[var(--color-text-2)] leading-relaxed">
                    {details.description}
                  </p>
                )}
              </div>

              {/* Dietary Suitability Badges */}
              {details.dietary_flags && (
                <div className="space-y-2">
                  <span className="text-xs font-mono text-[var(--color-text-3)] uppercase tracking-wider block">
                    Dietary Suitability
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {details.dietary_flags.is_vegetarian && (
                      <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-3 py-1 text-xs font-mono font-medium">
                        <Check className="w-3.5 h-3.5" /> Vegetarian
                      </span>
                    )}
                    {details.dietary_flags.is_vegan && (
                      <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-3 py-1 text-xs font-mono font-medium">
                        <Check className="w-3.5 h-3.5" /> Vegan
                      </span>
                    )}
                    {details.dietary_flags.is_gluten_free && (
                      <span className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500/10 text-amber-400 border border-amber-500/20 px-3 py-1 text-xs font-mono font-medium">
                        <Check className="w-3.5 h-3.5" /> Gluten-Free
                      </span>
                    )}
                    {details.dietary_flags.is_dairy_free && (
                      <span className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 px-3 py-1 text-xs font-mono font-medium">
                        <Check className="w-3.5 h-3.5" /> Dairy-Free
                      </span>
                    )}
                    {details.dietary_flags.is_nut_free && (
                      <span className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 px-3 py-1 text-xs font-mono font-medium">
                        <Check className="w-3.5 h-3.5" /> Nut-Free
                      </span>
                    )}
                  </div>
                </div>
              )}

              {/* Primary Ingredients */}
              {details.ingredients && details.ingredients.length > 0 && (
                <div className="space-y-2">
                  <span className="text-xs font-mono text-[var(--color-text-3)] uppercase tracking-wider block">
                    Key Ingredients
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {details.ingredients.map((ing) => (
                      <span
                        key={ing}
                        className="rounded-lg bg-[var(--color-surface-2)] px-2.5 py-1 text-xs font-mono text-[var(--color-text-2)] border border-[var(--card-border)]"
                      >
                        {ing}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Culinary Tags */}
              {details.culinary_tags && details.culinary_tags.length > 0 && (
                <div className="space-y-2">
                  <span className="text-xs font-mono text-[var(--color-text-3)] uppercase tracking-wider block">
                    Culinary Tags
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {details.culinary_tags.map((tag) => (
                      <span
                        key={tag}
                        className="inline-flex items-center gap-1 rounded-lg bg-[var(--accent-purple)]/10 text-[var(--accent-purple)] border border-[var(--accent-purple)]/20 px-2.5 py-0.5 text-xs font-mono"
                      >
                        <Tag className="w-3 h-3" />
                        <span>{tag}</span>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Nutrition Section */}
              <NutritionSummary
                nutrition={details.nutrition_summary}
                serving={details.serving_assumptions}
                provenance={details.nutrition_provenance}
              />

              {/* Photographic Licensing & Provenance Section */}
              <AttributionDetails attribution={details.attribution} />

              {/* Modal Bottom Actions */}
              <div className="pt-4 flex items-center justify-end border-t border-[var(--card-border)]">
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[44px] rounded-xl bg-[var(--color-surface-2)] px-5 py-2.5 text-xs font-medium text-[var(--color-text)] hover:bg-[var(--accent-cyan)] hover:text-[var(--color-on-accent)] transition-all cursor-pointer font-mono"
                >
                  Close Profile
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

