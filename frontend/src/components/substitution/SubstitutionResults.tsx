'use client';

import React from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  CircleAlert,
  Info,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import type {
  SubstitutionCandidate,
  SubstitutionRecommendationResponse,
} from '@/types/substitution';
import { RecommendationCard } from './RecommendationCard';
import { ZeroMatchCard } from './ZeroMatchCard';

interface SubstitutionResultsProps {
  data: SubstitutionRecommendationResponse | null;
  isLoading: boolean;
  error: string | null;
  onRetry?: () => void;
  onDeselectFilter?: (filterName: string) => void;
  onRemoveExclusion?: (foodKey: string) => void;
  onResetFilters?: () => void;
  onCompare?: (candidate: SubstitutionCandidate) => void;
}

export const SubstitutionResults: React.FC<SubstitutionResultsProps> = ({
  data,
  isLoading,
  error,
  onRetry,
  onDeselectFilter,
  onRemoveExclusion,
  onResetFilters,
  onCompare,
}) => {
  // 1. Loading State
  if (isLoading) {
    return (
      <div className="p-10 text-center rounded-2xl bg-[var(--color-surface-1)] border border-[var(--color-line)] space-y-4">
        <div className="relative flex h-14 w-14 items-center justify-center mx-auto">
          <div className="absolute inset-0 rounded-full border-2 border-[var(--accent-cyan)]/20 border-t-[var(--accent-cyan)] animate-spin" />
          <ArrowLeftRight className="h-6 w-6 text-[var(--accent-cyan)]" />
        </div>
        <div className="space-y-1">
          <h4 className="text-sm font-semibold text-[var(--color-text)] font-mono">
            EVALUATING NUTRITIONAL SUBSTITUTION CANDIDATES
          </h4>
          <p className="text-xs text-[var(--color-text-3)] font-mono max-w-md mx-auto">
            Checking your dietary requirements, nutrition similarity, meal fit, and selected nutrition goals...
          </p>
        </div>
      </div>
    );
  }

  // 2. Error State
  if (error) {
    return (
      <div className="p-6 rounded-2xl border border-rose-500/40 bg-rose-500/5 space-y-3">
        <div className="flex items-center gap-2.5 text-rose-400 font-mono text-xs font-semibold">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>RECOMMENDATION ENGINE ERROR</span>
        </div>
        <p className="text-xs text-[var(--color-text-2)] leading-relaxed">{error}</p>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-mono font-medium min-h-[44px] bg-rose-500/20 text-rose-300 border border-rose-500/30 hover:bg-rose-500/30 transition-colors cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Retry Recommendation Request</span>
          </button>
        )}
      </div>
    );
  }

  // 3. Idle / No Data
  if (!data) {
    return (
      <div className="p-10 text-center rounded-2xl bg-[var(--color-surface-1)] border border-[var(--color-line)] space-y-2">
        <ArrowLeftRight className="h-8 w-8 text-[var(--color-text-3)] mx-auto opacity-40" />
        <h4 className="text-sm font-semibold text-[var(--color-text-2)]">
          Ready to Recommend Substitutions
        </h4>
        <p className="text-xs text-[var(--color-text-3)] max-w-md mx-auto">
          Select a food above, adjust your dietary restrictions and wellness goals, and click &ldquo;Find Alternatives&rdquo; to compute data-driven recommendations.
        </p>
      </div>
    );
  }

  // 4. Zero-Match State
  if (data.eligible_candidates_count === 0 && data.zero_match_context) {
    return (
      <ZeroMatchCard
        context={data.zero_match_context}
        onDeselectFilter={onDeselectFilter}
        onRemoveExclusion={onRemoveExclusion}
        onResetFilters={onResetFilters}
      />
    );
  }

  const {
    base_display_name,
    total_candidates_evaluated,
    eligible_candidates_count,
    ranked_candidates_count,
    unevaluable_candidates_count,
    recommendations,
    unevaluable_candidates,
    disclaimer,
  } = data;

  return (
    <div className="space-y-6">
      {/* Explicit Limitations / Provenance Notice */}
      {data.explicit_limitations && (
        <div className="p-4 rounded-xl border border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-200 space-y-1">
          <div className="flex items-center gap-2 font-mono text-xs font-semibold">
            <Info className="h-4 w-4 shrink-0 text-amber-500" />
            <span className="uppercase tracking-wider">
              {data.source_type === 'custom_recipe' ? 'Custom Dish Recipe Notice' : 'Provisional Food Notice'}
            </span>
            <span className="text-[10px] px-2 py-0.5 rounded-full font-mono bg-amber-500/20 text-amber-700 dark:text-amber-300">
              {(data.source_type || 'unsupported_food').replace(/_/g, ' ').toUpperCase()}
            </span>
          </div>
          <p className="text-xs leading-relaxed text-amber-900/80 dark:text-amber-100/80">
            {data.explicit_limitations}
          </p>
        </div>
      )}

      {/* Results Header Bar */}
      <div className="flex flex-col gap-2 border-b border-[var(--color-line)] pb-3.5">
        <div className="flex items-center gap-2 flex-wrap">
          <h3 className="text-base font-semibold text-[var(--color-text)]">
            Alternatives for {base_display_name}
          </h3>
          <span className="badge-tag badge-cyan">
            {ranked_candidates_count} ranked {ranked_candidates_count === 1 ? 'alternative' : 'alternatives'}
          </span>
          {data.source_type !== 'verified_catalog' && (
            <span className="badge-tag badge-amber">
              {data.source_type === 'custom_recipe' ? 'Custom recipe' : 'Provisional match'}
            </span>
          )}
          {unevaluable_candidates_count > 0 && (
            <span className="badge-tag badge-purple">
              {unevaluable_candidates_count} missing goal data
            </span>
          )}
        </div>
        <p className="text-xs sm:text-sm text-[var(--color-text-2)] leading-relaxed">
          Checked {total_candidates_evaluated} reference dishes · {eligible_candidates_count} met your dietary requirements.
          {' '}Match score blends nutrition match (30%), meal fit (25%), nutrition goals (30%), and your preferences (15%).
        </p>
      </div>

      {/* Ranked Candidates Section */}
      {ranked_candidates_count > 0 && (
        <div className="space-y-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--color-text-2)] uppercase tracking-wider">
            <Sparkles className="h-3.5 w-3.5 text-[var(--color-text-accent)]" />
            <span>Ranked alternatives (highest match first)</span>
          </div>

          <div className="space-y-4">
            {recommendations.map((candidate) => (
              <RecommendationCard
                key={candidate.food_key}
                candidate={candidate}
                baseFoodName={base_display_name}
                onCompare={onCompare}
              />
            ))}
          </div>
        </div>
      )}

      {/* Unevaluable Candidates Section (Visually Separated) */}
      {unevaluable_candidates && unevaluable_candidates.length > 0 && (
        <div className="space-y-4 pt-4 border-t border-[var(--color-line)]">
          <div className="p-4 rounded-xl bg-indigo-500/8 border border-indigo-500/25 space-y-1.5">
            <div className="flex items-center gap-2 text-indigo-700 dark:text-indigo-300 text-xs sm:text-sm font-semibold">
              <CircleAlert className="h-4 w-4 shrink-0" />
              <span>Alternatives missing required goal data ({unevaluable_candidates.length})</span>
            </div>
            <p className="text-xs sm:text-sm text-[var(--color-text-2)] leading-relaxed">
              These dishes meet all of your dietary requirements and exclusions, but cannot receive a match score because one or more selected nutrition goals lack verified measurements (for example, protein-per-calorie on a zero-calorie food). Missing values are never replaced with zero.
            </p>
          </div>

          <div className="space-y-4">
            {unevaluable_candidates.map((candidate) => (
              <RecommendationCard
                key={candidate.food_key}
                candidate={candidate}
                baseFoodName={base_display_name}
                onCompare={onCompare}
              />
            ))}
          </div>
        </div>
      )}

      {/* Scientific & Clinical Disclaimer */}
      {disclaimer && (
        <div className="p-3.5 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-line)] flex items-start gap-2.5">
          <Info className="h-4 w-4 text-[var(--color-text-accent)] shrink-0 mt-0.5" />
          <p className="text-xs sm:text-sm text-[var(--color-text-2)] leading-relaxed">
            {disclaimer}
          </p>
        </div>
      )}
    </div>
  );
};

