'use client';

import React, { useState } from 'react';
import { Eye, Utensils } from 'lucide-react';
import type { VisualSimilarityResult } from '@/types/discovery';
import { resolveDiscoveryAssetUrl } from '@/services/discoveryApi';
import { AttributionDetails } from './AttributionDetails';

interface SimilarityResultCardProps {
  result: VisualSimilarityResult;
  rank: number;
  onSelect: (dishId: string) => void;
}

export const SimilarityResultCard: React.FC<SimilarityResultCardProps> = ({
  result,
  rank,
  onSelect,
}) => {
  const [imageError, setImageError] = useState(false);
  const resolvedImageUrl = resolveDiscoveryAssetUrl(result.image_url);
  const resolvedThumbnailUrl = resolveDiscoveryAssetUrl(result.thumbnail_url);

  // Score format
  const scorePercent = (Math.max(0, result.visual_similarity_score) * 100).toFixed(1);
  const rawScore = result.visual_similarity_score.toFixed(4);

  // Dynamic score color based on cosine similarity
  let scoreBadgeStyle = 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30';
  if (result.visual_similarity_score < 0.65) {
    scoreBadgeStyle = 'bg-amber-500/20 text-amber-400 border-amber-500/30';
  } else if (result.visual_similarity_score < 0.80) {
    scoreBadgeStyle = 'bg-[var(--accent-cyan-dim)] text-[var(--accent-cyan)] border-[var(--accent-cyan)]/40';
  }

  return (
    <div className="group flex flex-col sm:flex-row items-stretch rounded-2xl border border-[var(--card-border)] bg-[var(--color-surface-1)] hover:border-[var(--accent-cyan)]/50 transition-all overflow-hidden shadow-xs hover:shadow-md">
      {/* Thumbnail / Image with Rank Tag */}
      <div className="relative h-48 sm:h-auto sm:w-48 shrink-0 bg-[var(--color-surface-2)] overflow-hidden">
        {!imageError ? (
          <img
            src={resolvedImageUrl || resolvedThumbnailUrl}
            alt={result.name}
            loading="lazy"
            onError={() => setImageError(true)}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center p-4 text-[var(--color-text-3)]">
            <Utensils className="w-8 h-8 opacity-40 mb-1" />
            <span className="text-[10px] font-mono">Image unavailable</span>
          </div>
        )}

        {/* Rank Badge */}
        <div className="absolute top-2.5 left-2.5 rounded-lg bg-black/70 backdrop-blur-md px-2.5 py-1 text-xs font-mono font-bold text-white shadow-xs">
          #{rank}
        </div>
      </div>

      {/* Main Details */}
      <div className="flex flex-1 flex-col justify-between p-4 sm:p-5 space-y-3">
        <div className="space-y-2">
          {/* Top header row: tags & Visual Similarity Badge */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="rounded-md bg-[var(--color-surface-2)] px-2 py-0.5 text-[11px] font-mono font-medium text-[var(--color-text-2)] border border-[var(--card-border)]">
                {result.cuisine}
              </span>
              <span className="rounded-md bg-[var(--accent-purple)]/20 px-2 py-0.5 text-[11px] font-mono font-medium text-[var(--accent-purple)] border border-[var(--accent-purple)]/30">
                {result.category}
              </span>
            </div>

            {/* Crucial: Score Badge labeled strictly as Visual Similarity */}
            <div
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs font-mono font-bold ${scoreBadgeStyle}`}
              title={`Cosine-based Visual Similarity Score: ${rawScore}`}
            >
              <span>{scorePercent}%</span>
              <span className="text-[10px] font-normal uppercase tracking-wider opacity-90">Visual Similarity</span>
            </div>
          </div>

          {/* Dish Name */}
          <h3 className="text-base sm:text-lg font-bold text-[var(--color-text)] group-hover:text-[var(--accent-cyan)] transition-colors">
            {result.name}
          </h3>

          {/* Nutrition Snippet */}
          {result.nutrition_summary && (
            <div className="flex items-center gap-3 text-xs font-mono text-[var(--color-text-2)] pt-0.5">
              {result.nutrition_summary.calories_kcal !== null && result.nutrition_summary.calories_kcal !== undefined && (
                <span>
                  <strong className="text-[var(--color-text)]">{Math.round(result.nutrition_summary.calories_kcal)}</strong> kcal
                </span>
              )}
              {result.nutrition_summary.protein_g !== null && result.nutrition_summary.protein_g !== undefined && (
                <>
                  <span>•</span>
                  <span>
                    <strong className="text-emerald-400">{result.nutrition_summary.protein_g.toFixed(1)}g</strong> protein
                  </span>
                </>
              )}
              {result.nutrition_provenance === 'verified_usda_match' && (
                <span className="text-[10px] px-1.5 py-0.2 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                  USDA Verified
                </span>
              )}
            </div>
          )}
        </div>

        {/* Footer: Compact Attribution & View Details CTA */}
        <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-[var(--card-border)]/60">
          <AttributionDetails attribution={result.attribution} compact />

          <button
            type="button"
            onClick={() => onSelect(result.dish_id)}
            className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--color-surface-2)] px-4 py-2 text-xs font-medium text-[var(--color-text)] hover:text-black hover:bg-[var(--accent-cyan)] transition-all cursor-pointer shrink-0"
            aria-label={`View complete culinary profile for ${result.name}`}
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Explore Dish Details</span>
          </button>
        </div>
      </div>
    </div>
  );
};

