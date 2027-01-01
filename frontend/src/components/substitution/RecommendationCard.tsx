'use client';

import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Award,
  Check,
  ChevronDown,
  ChevronUp,
  CircleAlert,
  HelpCircle,
  Scale,
  Sparkles,
  Target,
  Utensils,
  X,
} from 'lucide-react';
import type { SubstitutionCandidate } from '@/types/substitution';

interface RecommendationCardProps {
  candidate: SubstitutionCandidate;
  baseFoodName?: string;
  onCompare?: (candidate: SubstitutionCandidate) => void;
}

export const RecommendationCard: React.FC<RecommendationCardProps> = ({
  candidate,
  baseFoodName = 'Original Dish',
  onCompare,
}) => {
  const [detailsExpanded, setDetailsExpanded] = useState(false);
  const [coverageOpen, setCoverageOpen] = useState(false);

  const {
    rank,
    display_name,
    food_category,
    cuisine,
    composite_score,
    ranking_status,
    is_rankable,
    scoring_breakdown,
    nutritional_comparison,
    data_completeness,
    dietary_flags,
    common_allergens,
    dominant_trade_off,
  } = candidate;

  const isRanked = ranking_status === 'ranked' && is_rankable && composite_score !== null;

  // Format dietary flag pill
  const renderDietaryFlag = (label: string, value: boolean | null) => {
    if (value === true) {
      return (
        <span
          key={label}
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs bg-emerald-500/12 text-emerald-800 dark:text-emerald-300 border border-emerald-500/30"
          title={`${label}: Verified Compliant`}
        >
          <Check className="h-3 w-3" />
          <span>{label}</span>
        </span>
      );
    }
    if (value === false) {
      return (
        <span
          key={label}
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs bg-rose-500/12 text-rose-800 dark:text-rose-300 border border-rose-500/30"
          title={`${label}: Incompatible`}
        >
          <X className="h-3 w-3" />
          <span>{label}</span>
        </span>
      );
    }
    return (
      <span
        key={label}
        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs bg-amber-500/12 text-amber-800 dark:text-amber-300 border border-amber-500/30"
        title={`${label}: Depends on recipe / unknown`}
      >
        <HelpCircle className="h-3 w-3" />
        <span>{label}</span>
      </span>
    );
  };

  // Format completeness tier badge with accessible explanation popover
  const renderCompletenessBadge = () => {
    const badgeColor =
      data_completeness.badge === 'HIGH'
        ? 'badge-cyan'
        : data_completeness.badge === 'MODERATE'
        ? 'badge-amber'
        : 'badge-purple';

    return (
      <div className="relative flex min-w-0 max-w-full flex-col items-start">
        <button
          type="button"
          onClick={() => setCoverageOpen((prev) => !prev)}
          onBlur={() => setCoverageOpen(false)}
          aria-expanded={coverageOpen}
          aria-label={`Data coverage: ${data_completeness.badge}. ${data_completeness.evaluated_nutrients_count} of ${data_completeness.total_nutrients_count} core nutrients have verified measurements. Click for details.`}
          className={`badge-tag ${badgeColor} max-w-full flex-wrap whitespace-normal gap-1 cursor-pointer focus:outline-hidden focus:ring-2 focus:ring-[var(--color-accent)]`}
          title={`${data_completeness.evaluated_nutrients_count} of ${data_completeness.total_nutrients_count} core nutrients measured`}
        >
          <span>{data_completeness.badge} data coverage</span>
          <span aria-hidden="true">·</span>
          <span>
            {data_completeness.evaluated_nutrients_count}/{data_completeness.total_nutrients_count}
          </span>
          <HelpCircle className="h-3 w-3 shrink-0" />
        </button>

        {coverageOpen && (
          <div
            role="tooltip"
            className="mt-1.5 w-64 max-w-full rounded-xl border border-[var(--color-line-strong)] bg-[var(--color-surface-elevated)] p-3 shadow-lg text-xs text-[var(--color-text-2)] leading-relaxed normal-case tracking-normal font-normal"
          >
            <span className="font-semibold text-[var(--color-text)] block mb-1">
              Nutrient data coverage (assay depth)
            </span>
            {data_completeness.evaluated_nutrients_count} of {data_completeness.total_nutrients_count} core nutrients have verified reference measurements for this dish. Missing values are kept blank rather than treated as zero.
          </div>
        )}
      </div>
    );
  };

  return (
    <article
      aria-label={`Recommendation candidate ${display_name}`}
      className="app-panel p-4 sm:p-5 relative overflow-hidden transition-all duration-200 hover:border-[var(--color-line-strong)] space-y-4"
    >
      {/* Corner Brackets */}
      <div className="corner-bracket corner-tl" />
      <div className="corner-bracket corner-tr" />
      <div className="corner-bracket corner-bl" />
      <div className="corner-bracket corner-br" />

      {/* Card Header: Rank, Dish Name, Score */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--color-line)] pb-3">
        <div className="min-w-0 flex items-start gap-3">
          {/* Rank Badge */}
          <div
            className={`flex items-center justify-center shrink-0 w-10 h-10 rounded-xl font-mono text-sm font-bold border ${
              isRanked && rank === 1
                ? 'bg-amber-500/15 text-amber-300 border-amber-500/40 shadow-[0_0_12px_rgba(245,158,11,0.2)]'
                : isRanked && rank === 2
                ? 'bg-[var(--accent-cyan)]/15 text-[var(--accent-cyan)] border-[var(--accent-cyan)]/40'
                : isRanked
                ? 'bg-[var(--color-surface-2)] text-[var(--color-text-2)] border-[var(--color-line)]'
                : 'bg-purple-500/10 text-purple-300 border-purple-500/30'
            }`}
          >
            {isRanked ? `#${rank}` : '—'}
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h4 className="text-base font-semibold text-[var(--color-text)] tracking-tight">
                {display_name}
              </h4>
              {renderCompletenessBadge()}
              {!isRanked && (
                <span className="badge-tag badge-purple max-w-full whitespace-normal font-mono text-[10px]">
                  UNRANKED (UNEVALUABLE GOALS)
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--color-text-3)] font-mono mt-0.5">
              <span>{food_category}</span>
              <span>·</span>
              <span>{cuisine} Tradition</span>
            </div>
          </div>
        </div>

        {/* Score Pill */}
        <div className="flex items-center gap-2 self-start sm:self-center">
          {isRanked ? (
            <div className="text-right">
              <div className="flex items-baseline gap-1 justify-end font-mono">
                <span className="text-2xl font-bold tracking-tight text-[var(--accent-cyan)]">
                  {composite_score.toFixed(1)}
                </span>
                <span className="text-xs text-[var(--color-text-3)]">/ 100</span>
              </div>
              <span className="text-[10px] text-[var(--color-text-3)] font-mono block">
                COMPOSITE MATCH
              </span>
            </div>
          ) : (
            <div className="px-3 py-1.5 rounded-xl bg-purple-500/10 border border-purple-500/30 text-right">
              <span className="text-xs font-mono font-semibold text-purple-300 block">
                SCORE N/A
              </span>
              <span className="text-[10px] text-[var(--color-text-3)] font-mono block">
                Goal Missing Data
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Dominant Trade-off Highlight */}
      <div className="p-3 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-line)] flex items-start gap-2.5">
        <Sparkles className="h-4 w-4 text-[var(--accent-cyan)] shrink-0 mt-0.5" />
        <div className="space-y-0.5">
          <span className="text-xs text-[var(--color-text-3)] block font-medium">
            Key nutritional trade-off
          </span>
          <p className="text-xs sm:text-sm text-[var(--color-text)] leading-relaxed">
            {dominant_trade_off}
          </p>
        </div>
      </div>

      {/* Unevaluable Goals Reason Notice (if applicable) */}
      {!isRanked && scoring_breakdown.unevaluable_reason && (
        <div className="p-3 rounded-xl bg-purple-500/10 border border-purple-500/30 flex items-start gap-2.5 text-xs text-purple-200">
          <CircleAlert className="h-4 w-4 text-purple-300 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <span className="font-semibold block font-mono text-[11px] text-purple-300">
              Goal Evaluability Notice:
            </span>
            <p className="leading-relaxed">{scoring_breakdown.unevaluable_reason}</p>
          </div>
        </div>
      )}

      {/* 4-Criteria Scoring Progress Grid */}
      <div className="space-y-1.5">
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,9.5rem),1fr))] gap-2.5 text-xs">
          {/* 1. Macro Similarity */}
          <div className="p-2.5 rounded-xl bg-[var(--color-surface-1)] border border-[var(--color-line)] space-y-1.5">
            <div className="flex items-center justify-between text-xs text-[var(--color-text-2)]">
              <span className="flex items-center gap-1">
                <Scale className="h-3.5 w-3.5 text-[var(--color-text-accent)]" />
                <span>Nutrition (30%)</span>
              </span>
              <span className="font-semibold text-[var(--color-text)]">
                {scoring_breakdown.macronutrient_similarity !== null
                  ? `${(scoring_breakdown.macronutrient_similarity * 100).toFixed(1)}%`
                  : 'N/A'}
              </span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-[var(--color-surface-3)] overflow-hidden">
              <div
                className="h-full bg-cyan-500 rounded-full transition-all duration-300"
                style={{
                  width: `${
                    scoring_breakdown.macronutrient_similarity !== null
                      ? scoring_breakdown.macronutrient_similarity * 100
                      : 0
                  }%`,
                }}
              />
            </div>
          </div>

          {/* 2. Culinary Compatibility */}
          <div className="p-2.5 rounded-xl bg-[var(--color-surface-1)] border border-[var(--color-line)] space-y-1.5">
            <div className="flex items-center justify-between text-xs text-[var(--color-text-2)]">
              <span className="flex items-center gap-1">
                <Utensils className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                <span>Meal fit (25%)</span>
              </span>
              <span className="font-semibold text-[var(--color-text)]">
                {(scoring_breakdown.culinary_compatibility * 100).toFixed(0)}%
              </span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-[var(--color-surface-3)] overflow-hidden">
              <div
                className="h-full bg-amber-500 rounded-full transition-all duration-300"
                style={{ width: `${scoring_breakdown.culinary_compatibility * 100}%` }}
              />
            </div>
          </div>

          {/* 3. Goal Alignment */}
          <div className="p-2.5 rounded-xl bg-[var(--color-surface-1)] border border-[var(--color-line)] space-y-1.5">
            <div className="flex items-center justify-between text-xs text-[var(--color-text-2)]">
              <span className="flex items-center gap-1">
                <Target className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>Goals (30%)</span>
              </span>
              <span className="font-semibold text-[var(--color-text)]">
                {scoring_breakdown.goal_alignment_score !== null
                  ? `${(scoring_breakdown.goal_alignment_score * 100).toFixed(0)}%`
                  : 'N/A'}
              </span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-[var(--color-surface-3)] overflow-hidden">
              <div
                className="h-full bg-emerald-500 rounded-full transition-all duration-300"
                style={{
                  width: `${
                    scoring_breakdown.goal_alignment_score !== null
                      ? scoring_breakdown.goal_alignment_score * 100
                      : 0
                  }%`,
                }}
              />
            </div>
          </div>

          {/* 4. User Preferences */}
          <div className="p-2.5 rounded-xl bg-[var(--color-surface-1)] border border-[var(--color-line)] space-y-1.5">
            <div className="flex items-center justify-between text-xs text-[var(--color-text-2)]">
              <span className="flex items-center gap-1">
                <Award className="h-3.5 w-3.5 text-[var(--color-accent)]" />
                <span>Preferences (15%)</span>
              </span>
              <span className="font-semibold text-[var(--color-text)]">
                {(scoring_breakdown.preference_score * 100).toFixed(0)}%
              </span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-[var(--color-surface-3)] overflow-hidden">
              <div
                className="h-full bg-indigo-500 rounded-full transition-all duration-300"
                style={{ width: `${scoring_breakdown.preference_score * 100}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Dietary Flags & Allergen Pills */}
      <div className="flex items-center justify-between gap-2 flex-wrap pt-1">
        <div className="flex items-center gap-1.5 flex-wrap">
          {renderDietaryFlag('Vegan', dietary_flags.vegan)}
          {renderDietaryFlag('Vegetarian', dietary_flags.vegetarian)}
          {renderDietaryFlag('Dairy-Free', dietary_flags.dairy_free)}
          {renderDietaryFlag('Gluten-Free', dietary_flags.gluten_free)}
        </div>

        {common_allergens && common_allergens.length > 0 && (
          <div className="flex items-center gap-1 text-xs text-rose-800 dark:text-rose-300 bg-rose-500/10 px-2 py-0.5 rounded-md border border-rose-500/25">
            <AlertTriangle className="h-3 w-3" />
            <span>Contains: {common_allergens.join(', ')}</span>
          </div>
        )}
      </div>

      {/* Action Row: Expand Details & Compare Nutrition Button */}
      <div className="pt-2 border-t border-[var(--color-line)] flex items-center justify-between gap-3 flex-wrap">
        <button
          type="button"
          onClick={() => setDetailsExpanded((prev) => !prev)}
          aria-expanded={detailsExpanded}
          aria-controls={`candidate-details-${candidate.food_key}`}
          className="flex items-center gap-1.5 text-xs font-mono text-[var(--color-text-2)] hover:text-[var(--color-text)] transition-colors py-2 min-h-[44px] cursor-pointer"
        >
          <span>
            {detailsExpanded
              ? 'Hide Nutritional Trade-offs & Breakdown'
              : 'View Nutritional Trade-offs & Breakdown'}
          </span>
          {detailsExpanded ? (
            <ChevronUp className="h-4 w-4" />
          ) : (
            <ChevronDown className="h-4 w-4" />
          )}
        </button>

        {onCompare && (
          <button
            type="button"
            onClick={() => onCompare(candidate)}
            aria-label={`Compare nutrition between ${baseFoodName} and ${display_name}`}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-mono font-medium min-h-[44px] bg-[var(--accent-cyan)]/15 text-[var(--accent-cyan)] border border-[var(--accent-cyan)]/30 hover:bg-[var(--accent-cyan)]/25 transition-colors cursor-pointer"
          >
            <ArrowLeftRight className="h-3.5 w-3.5" />
            <span>Compare Nutrition</span>
          </button>
        )}
      </div>

      {detailsExpanded && (
        <div
          id={`candidate-details-${candidate.food_key}`}
          className="pt-3 border-t border-[var(--color-line)]/50 space-y-3"
        >
          {/* Key Trade-offs List */}
            {nutritional_comparison.key_trade_offs &&
              nutritional_comparison.key_trade_offs.length > 0 && (
                <div className="space-y-1.5">
                  <span className="text-[11px] font-mono font-semibold text-[var(--color-text)] block">
                    Nutritional Comparisons vs {baseFoodName}:
                  </span>
                  <ul className="space-y-1 text-xs text-[var(--color-text-2)] list-disc pl-4">
                    {nutritional_comparison.key_trade_offs.map((item, idx) => (
                      <li key={idx} className="leading-relaxed">
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

            {/* Individual Goal Scores */}
            {scoring_breakdown.active_goals_evaluated &&
              scoring_breakdown.active_goals_evaluated.length > 0 && (
                <div className="p-2.5 rounded-xl bg-[var(--color-surface-1)] border border-[var(--color-line)] text-xs space-y-1.5">
                  <span className="text-[10px] font-mono text-[var(--color-text-3)] block uppercase">
                    Active Wellness Goal Scores Evaluated:
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {scoring_breakdown.active_goals_evaluated.map((g) => {
                      const scoreVal = scoring_breakdown.individual_goal_scores[g];
                      return (
                        <div
                          key={g}
                          className="flex items-center justify-between p-1.5 rounded-lg bg-[var(--color-surface-2)] text-[11px] font-mono"
                        >
                          <span className="text-[var(--color-text-2)]">{g}</span>
                          <span className="font-semibold text-emerald-400">
                            {scoreVal !== null && scoreVal !== undefined
                              ? `${(scoreVal * 100).toFixed(1)}%`
                              : 'Unevaluable'}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

            {/* Formula Notice */}
            <div className="p-3 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-line)] text-xs text-[var(--color-text-2)] leading-relaxed">
              <strong className="text-[var(--color-text)]">How the match score is calculated:</strong>{' '}
              30% nutrition similarity + 25% meal fit (how similar the dish role is) + 30% your nutrition goals + 15% your personal preferences, scaled to 0–100.
            </div>
          </div>
        )}
    </article>
  );
};
