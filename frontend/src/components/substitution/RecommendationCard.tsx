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
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-mono bg-emerald-500/10 text-emerald-400 border border-emerald-500/25"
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
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-mono bg-rose-500/10 text-rose-400 border border-rose-500/25"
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
        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-mono bg-amber-500/10 text-amber-300 border border-amber-500/25"
        title={`${label}: Recipe-Dependent / Unassayed`}
      >
        <HelpCircle className="h-3 w-3" />
        <span>{label}</span>
      </span>
    );
  };

  // Format completeness tier badge
  const renderCompletenessBadge = () => {
    const badgeColor =
      data_completeness.badge === 'HIGH'
        ? 'badge-cyan'
        : data_completeness.badge === 'MODERATE'
        ? 'badge-amber'
        : 'badge-purple';

    return (
      <span
        className={`badge-tag ${badgeColor} font-mono text-[10px] inline-flex items-center gap-1`}
        title={`${data_completeness.evaluated_nutrients_count} of ${data_completeness.total_nutrients_count} core nutrients assayed`}
      >
        <span>{data_completeness.badge} ASSAY DEPTH</span>
        <span>·</span>
        <span>
          {data_completeness.evaluated_nutrients_count}/{data_completeness.total_nutrients_count}
        </span>
      </span>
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
        <div className="flex items-start gap-3">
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

          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h4 className="text-base font-semibold text-[var(--color-text)] tracking-tight">
                {display_name}
              </h4>
              {renderCompletenessBadge()}
              {!isRanked && (
                <span className="badge-tag badge-purple font-mono text-[10px]">
                  UNRANKED (UNEVALUABLE GOALS)
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 text-xs text-[var(--color-text-3)] font-mono mt-0.5">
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
          <span className="text-[10px] font-mono text-[var(--color-text-3)] block uppercase tracking-wider">
            Primary Nutritional Comparison Trade-off
          </span>
          <p className="text-xs text-[var(--color-text)] leading-relaxed">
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
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
        {/* 1. Macro Similarity */}
        <div className="p-2.5 rounded-xl bg-[var(--color-surface-1)] border border-[var(--color-line)] space-y-1">
          <div className="flex items-center justify-between text-[10px] font-mono text-[var(--color-text-3)]">
            <span className="flex items-center gap-1">
              <Scale className="h-3 w-3 text-cyan-400" />
              <span>MACROS (N)</span>
            </span>
            <span className="font-bold text-[var(--color-text)]">
              {scoring_breakdown.macronutrient_similarity !== null
                ? `${(scoring_breakdown.macronutrient_similarity * 100).toFixed(1)}%`
                : 'N/A'}
            </span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-[var(--color-surface-3)] overflow-hidden">
            <div
              className="h-full bg-cyan-400 rounded-full transition-all duration-300"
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
        <div className="p-2.5 rounded-xl bg-[var(--color-surface-1)] border border-[var(--color-line)] space-y-1">
          <div className="flex items-center justify-between text-[10px] font-mono text-[var(--color-text-3)]">
            <span className="flex items-center gap-1">
              <Utensils className="h-3 w-3 text-amber-400" />
              <span>ROLE (C)</span>
            </span>
            <span className="font-bold text-[var(--color-text)]">
              {(scoring_breakdown.culinary_compatibility * 100).toFixed(0)}%
            </span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-[var(--color-surface-3)] overflow-hidden">
            <div
              className="h-full bg-amber-400 rounded-full transition-all duration-300"
              style={{ width: `${scoring_breakdown.culinary_compatibility * 100}%` }}
            />
          </div>
        </div>

        {/* 3. Goal Alignment */}
        <div className="p-2.5 rounded-xl bg-[var(--color-surface-1)] border border-[var(--color-line)] space-y-1">
          <div className="flex items-center justify-between text-[10px] font-mono text-[var(--color-text-3)]">
            <span className="flex items-center gap-1">
              <Target className="h-3 w-3 text-emerald-400" />
              <span>GOALS (G)</span>
            </span>
            <span className="font-bold text-[var(--color-text)]">
              {scoring_breakdown.goal_alignment_score !== null
                ? `${(scoring_breakdown.goal_alignment_score * 100).toFixed(0)}%`
                : 'N/A'}
            </span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-[var(--color-surface-3)] overflow-hidden">
            <div
              className="h-full bg-emerald-400 rounded-full transition-all duration-300"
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
        <div className="p-2.5 rounded-xl bg-[var(--color-surface-1)] border border-[var(--color-line)] space-y-1">
          <div className="flex items-center justify-between text-[10px] font-mono text-[var(--color-text-3)]">
            <span className="flex items-center gap-1">
              <Award className="h-3 w-3 text-purple-400" />
              <span>TASTE (P)</span>
            </span>
            <span className="font-bold text-[var(--color-text)]">
              {(scoring_breakdown.preference_score * 100).toFixed(0)}%
            </span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-[var(--color-surface-3)] overflow-hidden">
            <div
              className="h-full bg-purple-400 rounded-full transition-all duration-300"
              style={{ width: `${scoring_breakdown.preference_score * 100}%` }}
            />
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
          <div className="flex items-center gap-1 text-[11px] font-mono text-rose-300 bg-rose-500/10 px-2 py-0.5 rounded-md border border-rose-500/20">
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
            <div className="p-2.5 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-line)] text-[11px] text-[var(--color-text-3)] font-mono leading-relaxed">
              Formula: S = 100 × (0.30·N + 0.25·C + 0.30·G + 0.15·P). Score calculated deterministically by FoodVision AI substitution service.
            </div>
          </div>
        )}
    </article>
  );
};
