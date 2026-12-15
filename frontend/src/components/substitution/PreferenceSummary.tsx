'use client';

import React from 'react';
import { SlidersHorizontal, Layers, Globe, ShieldAlert } from 'lucide-react';
import type { UserPreferences } from '@/types/substitution';

interface PreferenceSummaryProps {
  preferences: UserPreferences;
  onOpenEdit?: () => void;
  isCompact?: boolean;
}

export const PreferenceSummary: React.FC<PreferenceSummaryProps> = ({
  preferences,
  onOpenEdit,
  isCompact = false,
}) => {
  const catCount = preferences.preferred_categories.length;
  const cuiCount = preferences.preferred_cuisines.length;
  const excCount = preferences.excluded_food_keys.length;
  const totalActive = catCount + cuiCount + excCount;

  if (isCompact) {
    return (
      <div className="flex items-center gap-2 flex-wrap text-xs font-mono">
        <span className="text-[var(--color-text-3)] flex items-center gap-1">
          <SlidersHorizontal className="h-3 w-3 text-purple-400" />
          Active Filters:
        </span>
        <span
          className={`px-2 py-0.5 rounded-full border text-[11px] ${catCount > 0
              ? 'bg-purple-500/20 border-purple-500/40 text-purple-200'
              : 'bg-[var(--color-surface-2)] border-[var(--color-line)] text-[var(--color-text-3)]'
            }`}
        >
          {catCount} {catCount === 1 ? 'Category' : 'Categories'}
        </span>
        <span
          className={`px-2 py-0.5 rounded-full border text-[11px] ${cuiCount > 0
              ? 'bg-cyan-500/20 border-cyan-500/40 text-cyan-200'
              : 'bg-[var(--color-surface-2)] border-[var(--color-line)] text-[var(--color-text-3)]'
            }`}
        >
          {cuiCount} {cuiCount === 1 ? 'Cuisine' : 'Cuisines'}
        </span>
        <span
          className={`px-2 py-0.5 rounded-full border text-[11px] ${excCount > 0
              ? 'bg-rose-500/20 border-rose-500/40 text-rose-200'
              : 'bg-[var(--color-surface-2)] border-[var(--color-line)] text-[var(--color-text-3)]'
            }`}
        >
          {excCount} Excluded
        </span>
        {onOpenEdit && (
          <button
            type="button"
            onClick={onOpenEdit}
            className="text-[11px] text-purple-400 hover:text-purple-300 underline cursor-pointer ml-1"
          >
            Manage
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="p-4 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-line)] space-y-3">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4 text-purple-400 shrink-0" />
          <h4 className="text-xs font-mono font-semibold tracking-wider text-[var(--color-text)] uppercase">
            Personalization Profile Overview
          </h4>
        </div>
        {onOpenEdit && (
          <button
            type="button"
            onClick={onOpenEdit}
            className="text-xs font-mono text-purple-400 hover:text-purple-300 underline cursor-pointer"
          >
            Edit Preferences
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <div className="p-2.5 rounded-lg bg-[var(--color-surface-1)] border border-[var(--color-line)] flex items-center gap-2.5">
          <Layers className="h-4 w-4 text-purple-400 shrink-0" />
          <div>
            <div className="text-[11px] font-mono text-[var(--color-text-3)]">Preferred Categories</div>
            <div className="text-xs font-semibold text-[var(--color-text)]">
              {catCount === 0 ? 'None selected (neutral)' : `${catCount} active`}
            </div>
          </div>
        </div>

        <div className="p-2.5 rounded-lg bg-[var(--color-surface-1)] border border-[var(--color-line)] flex items-center gap-2.5">
          <Globe className="h-4 w-4 text-cyan-400 shrink-0" />
          <div>
            <div className="text-[11px] font-mono text-[var(--color-text-3)]">Preferred Cuisines</div>
            <div className="text-xs font-semibold text-[var(--color-text)]">
              {cuiCount === 0 ? 'None selected (neutral)' : `${cuiCount} active`}
            </div>
          </div>
        </div>

        <div className="p-2.5 rounded-lg bg-[var(--color-surface-1)] border border-[var(--color-line)] flex items-center gap-2.5">
          <ShieldAlert className="h-4 w-4 text-rose-400 shrink-0" />
          <div>
            <div className="text-[11px] font-mono text-[var(--color-text-3)]">Excluded Foods</div>
            <div className="text-xs font-semibold text-[var(--color-text)]">
              {excCount === 0 ? '0 excluded' : `${excCount} hard gate`}
            </div>
          </div>
        </div>
      </div>

      <p className="text-[11px] font-mono text-[var(--color-text-3)] leading-relaxed">
        {totalActive > 0
          ? 'Scoring impact: Active category & cuisine preferences contribute 15% weight to recommendation ranking (P score). Excluded foods are strictly disqualified in Stage 1 eligibility filtering regardless of score.'
          : 'Scoring impact: No personal preference filters active. Candidate alternatives are evaluated using the standard neutral baseline score (P = 0.70 / 100).'
        }
      </p>
    </div>
  );
};

