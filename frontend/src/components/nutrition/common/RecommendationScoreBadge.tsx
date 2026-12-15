'use client';

import React, { useState } from 'react';
import { Award, ChevronDown, ChevronUp, Sparkles } from 'lucide-react';

interface RecommendationScoreBadgeProps {
  score: number;
  caloricScore?: number;
  cuisineBonus?: number;
  provenanceBonus?: number;
  varietyPenalty?: number;
  reasons?: string[];
  className?: string;
  showBreakdown?: boolean;
}

export const RecommendationScoreBadge: React.FC<RecommendationScoreBadgeProps> = ({
  score,
  caloricScore,
  cuisineBonus,
  provenanceBonus,
  varietyPenalty,
  reasons = [],
  className = '',
  showBreakdown = false,
}) => {
  const [expanded, setExpanded] = useState(false);

  // Score color logic based on bounded 0.0 - 70.0 scale
  const getColorClasses = (val: number) => {
    if (val >= 50.0) {
      return 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400';
    }
    if (val >= 35.0) {
      return 'border-cyan-500/30 bg-cyan-500/10 text-cyan-400';
    }
    return 'border-amber-500/30 bg-amber-500/10 text-amber-400';
  };

  const hasBreakdownData =
    caloricScore !== undefined ||
    cuisineBonus !== undefined ||
    provenanceBonus !== undefined ||
    varietyPenalty !== undefined ||
    reasons.length > 0;

  return (
    <div className={`inline-block ${className}`}>
      <button
        type="button"
        onClick={() => hasBreakdownData && setExpanded(!expanded)}
        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-mono font-semibold transition-all ${getColorClasses(
          score
        )} ${hasBreakdownData ? 'cursor-pointer hover:brightness-110 focus:outline-hidden focus:ring-1 focus:ring-[var(--color-accent)]' : 'cursor-default'}`}
        aria-expanded={expanded}
        aria-label={`Recommendation score: ${score.toFixed(1)} out of 70. Click to view breakdown.`}
      >
        <Sparkles className="w-3.5 h-3.5" />
        <span>{score.toFixed(1)}/70 pts</span>
        {hasBreakdownData && (
          <span className="text-[var(--color-text-3)] ml-0.5">
            {expanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
          </span>
        )}
      </button>

      {expanded && hasBreakdownData && (
        <div className="mt-2 p-3 rounded-xl border border-[var(--color-line-strong)] bg-[var(--color-surface-2)] text-xs text-[var(--color-text)] shadow-xl animate-in fade-in slide-in-from-top-1 duration-150 z-20">
          <div className="font-semibold text-xs tracking-wider uppercase text-[var(--color-text-3)] mb-2 flex items-center gap-1.5">
            <Award className="w-3.5 h-3.5 text-[var(--color-accent)]" />
            Deterministic Score Breakdown
          </div>

          <div className="space-y-1.5 font-mono text-[11px]">
            {caloricScore !== undefined && (
              <div className="flex justify-between items-center text-[var(--color-text-2)]">
                <span>Caloric Fitness:</span>
                <span className="font-semibold text-[var(--color-text)]">{caloricScore.toFixed(1)} / 50</span>
              </div>
            )}
            {cuisineBonus !== undefined && (
              <div className="flex justify-between items-center text-[var(--color-text-2)]">
                <span>Cuisine Affinity:</span>
                <span className="font-semibold text-emerald-400">+{cuisineBonus.toFixed(1)}</span>
              </div>
            )}
            {provenanceBonus !== undefined && (
              <div className="flex justify-between items-center text-[var(--color-text-2)]">
                <span>Reference Provenance:</span>
                <span className="font-semibold text-cyan-400">+{provenanceBonus.toFixed(1)}</span>
              </div>
            )}
            {varietyPenalty !== undefined && varietyPenalty > 0 && (
              <div className="flex justify-between items-center text-[var(--color-text-2)]">
                <span>Repetition Penalty:</span>
                <span className="font-semibold text-rose-400">-{varietyPenalty.toFixed(1)}</span>
              </div>
            )}
            <div className="border-t border-[var(--color-line)] pt-1.5 mt-1.5 flex justify-between items-center font-bold">
              <span>Total Score:</span>
              <span className={getColorClasses(score).split(' ')[2]}>{score.toFixed(1)} / 70.0</span>
            </div>
          </div>

          {reasons.length > 0 && (
            <div className="mt-2.5 pt-2 border-t border-[var(--color-line)] space-y-1">
              <span className="text-[10px] uppercase tracking-wider text-[var(--color-text-3)] block font-semibold">
                Selection Reasons:
              </span>
              <ul className="list-disc list-inside space-y-0.5 text-[var(--color-text-2)] text-[11px]">
                {reasons.map((reason, idx) => (
                  <li key={idx} className="leading-tight">
                    {reason}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

