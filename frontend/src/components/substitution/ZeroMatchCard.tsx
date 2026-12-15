'use client';

import React from 'react';
import { ArrowRight, Filter, RefreshCw, ShieldAlert, Sparkles } from 'lucide-react';
import type { ZeroMatchContext } from '@/types/substitution';

interface ZeroMatchCardProps {
  context: ZeroMatchContext;
  onDeselectFilter?: (filterName: string) => void;
  onRemoveExclusion?: (foodKey: string) => void;
  onResetFilters?: () => void;
}

export const ZeroMatchCard: React.FC<ZeroMatchCardProps> = ({
  context,
  onDeselectFilter,
  onRemoveExclusion,
  onResetFilters,
}) => {
  const { rejection_breakdown, informational_suggestions, summary } = context;

  return (
    <div
      role="region"
      aria-labelledby="zero-match-title"
      className="p-5 sm:p-6 rounded-2xl border border-amber-500/30 bg-amber-500/5 space-y-5"
    >
      {/* Header */}
      <div className="flex items-start gap-3">
        <div className="p-2 rounded-xl bg-amber-500/10 text-amber-400 border border-amber-500/30 shrink-0 mt-0.5">
          <ShieldAlert className="h-5 w-5" />
        </div>
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <h4 id="zero-match-title" className="text-sm font-semibold text-[var(--color-text)] tracking-tight">
              No Eligible Substitutions Found
            </h4>
            <span className="badge-tag badge-amber font-mono text-[10px]">
              STAGE 1 ELIGIBILITY CONSTRAINT
            </span>
          </div>
          <p className="text-xs text-[var(--color-text-2)] leading-relaxed">
            {summary || 'No alternatives in the reference database meet your active dietary restrictions and exclusions.'}
          </p>
        </div>
      </div>

      {/* Rejection Breakdown Tally */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="p-3 rounded-xl bg-[var(--color-surface-1)] border border-[var(--color-line)] text-center">
          <span className="text-[10px] text-[var(--color-text-3)] font-mono block">DIETARY FILTERS</span>
          <span className="text-lg font-bold font-mono text-amber-400">
            {rejection_breakdown.rejected_by_dietary_filter}
          </span>
          <span className="text-[10px] text-[var(--color-text-3)] block">excluded</span>
        </div>
        <div className="p-3 rounded-xl bg-[var(--color-surface-1)] border border-[var(--color-line)] text-center">
          <span className="text-[10px] text-[var(--color-text-3)] font-mono block">USER EXCLUSIONS</span>
          <span className="text-lg font-bold font-mono text-[var(--color-text-2)]">
            {rejection_breakdown.rejected_by_user_exclusion}
          </span>
          <span className="text-[10px] text-[var(--color-text-3)] block">excluded</span>
        </div>
        <div className="p-3 rounded-xl bg-[var(--color-surface-1)] border border-[var(--color-line)] text-center">
          <span className="text-[10px] text-[var(--color-text-3)] font-mono block">SELF-SUBSTITUTION</span>
          <span className="text-lg font-bold font-mono text-[var(--color-text-2)]">
            {rejection_breakdown.rejected_by_self_substitution}
          </span>
          <span className="text-[10px] text-[var(--color-text-3)] block">base dish</span>
        </div>
        <div className="p-3 rounded-xl bg-[var(--color-surface-1)] border border-[var(--color-line)] text-center">
          <span className="text-[10px] text-[var(--color-text-3)] font-mono block">INCOMPLETE MACROS</span>
          <span className="text-lg font-bold font-mono text-[var(--color-text-2)]">
            {rejection_breakdown.rejected_by_insufficient_macro_data}
          </span>
          <span className="text-[10px] text-[var(--color-text-3)] block">unassayed</span>
        </div>
      </div>

      {/* Actionable Recovery Suggestions */}
      {informational_suggestions && informational_suggestions.length > 0 && (
        <div className="space-y-2.5 pt-1">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--color-text)]">
            <Sparkles className="h-3.5 w-3.5 text-[var(--accent-cyan)]" />
            <span>Actionable Filter Adjustments</span>
          </div>

          <div className="space-y-2">
            {informational_suggestions.map((suggestion, idx) => (
              <div
                key={idx}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-3 rounded-xl bg-[var(--color-surface-1)] border border-[var(--color-line)]"
              >
                <div className="flex items-center gap-2">
                  <div className="p-1 rounded bg-[var(--color-surface-2)] text-[var(--accent-cyan)] shrink-0">
                    <Filter className="h-3.5 w-3.5" />
                  </div>
                  <div>
                    <p className="text-xs text-[var(--color-text)] font-medium">
                      {suggestion.description}
                    </p>
                    <span className="text-[10px] text-[var(--color-text-3)] font-mono">
                      Projected eligible alternatives: {suggestion.projected_eligible_count}
                    </span>
                  </div>
                </div>

                {suggestion.action_type === 'TOGGLE_FILTER' && suggestion.filter_name && onDeselectFilter && (
                  <button
                    type="button"
                    onClick={() => onDeselectFilter(suggestion.filter_name!)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono font-medium min-h-[36px] bg-[var(--accent-cyan)]/15 text-[var(--accent-cyan)] border border-[var(--accent-cyan)]/30 hover:bg-[var(--accent-cyan)]/25 transition-colors cursor-pointer self-start sm:self-auto"
                  >
                    <span>Deselect {suggestion.filter_name}</span>
                    <ArrowRight className="h-3 w-3" />
                  </button>
                )}

                {suggestion.action_type === 'REMOVE_EXCLUSION' && suggestion.food_key && onRemoveExclusion && (
                  <button
                    type="button"
                    onClick={() => onRemoveExclusion(suggestion.food_key!)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono font-medium min-h-[36px] bg-purple-500/15 text-purple-300 border border-purple-500/30 hover:bg-purple-500/25 transition-colors cursor-pointer self-start sm:self-auto"
                  >
                    <span>Unexclude {suggestion.food_key}</span>
                    <ArrowRight className="h-3 w-3" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Global Reset Option */}
      {onResetFilters && (
        <div className="pt-2 border-t border-[var(--color-line)] flex items-center justify-between">
          <span className="text-xs text-[var(--color-text-3)]">
            Reset all dietary restrictions to explore all 12 reference dishes:
          </span>
          <button
            type="button"
            onClick={onResetFilters}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono text-[var(--color-text-2)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-2)] transition-colors cursor-pointer"
          >
            <RefreshCw className="h-3 w-3" />
            <span>Reset All Filters</span>
          </button>
        </div>
      )}
    </div>
  );
};
