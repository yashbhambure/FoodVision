'use client';

import React from 'react';
import { CheckCircle2, AlertTriangle, FileQuestion, Layers, Award } from 'lucide-react';
import type { WeeklyCompletenessSummary } from '@/types/nutrition';

interface WeeklyCompletenessCardProps {
  summary: WeeklyCompletenessSummary;
  className?: string;
}

export const WeeklyCompletenessCard: React.FC<WeeklyCompletenessCardProps> = ({
  summary,
  className = '',
}) => {
  const {
    total_days,
    days_with_data,
    days_with_partial_data,
    days_without_data,
    complete_nutrient_days_count,
    provenance_summary,
  } = summary;

  return (
    <div className={`rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface-1)] p-5 shadow-sm space-y-4 ${className}`}>
      <div className="flex items-center gap-2.5">
        <div className="rounded-xl p-2 bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
          <Layers className="w-5 h-5" />
        </div>
        <div>
          <h3 className="text-base font-bold text-[var(--color-text)] tracking-tight">
            Weekly Data Completeness &amp; Provenance
          </h3>
          <p className="text-xs text-[var(--color-text-3)] font-mono">
            Audit of logging consistency and reference match quality
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {/* Days with Data */}
        <div className="rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] p-3">
          <div className="flex items-center gap-1.5 text-xs text-emerald-400 font-semibold">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Logged Days</span>
          </div>
          <div className="mt-1 flex items-baseline gap-1">
            <span className="text-2xl font-bold font-mono text-[var(--color-text)]">
              {days_with_data}
            </span>
            <span className="text-xs text-[var(--color-text-3)] font-mono">/ {total_days}</span>
          </div>
        </div>

        {/* Partial Days */}
        <div className="rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] p-3">
          <div className="flex items-center gap-1.5 text-xs text-cyan-400 font-semibold">
            <Layers className="w-3.5 h-3.5" />
            <span>Partial Days</span>
          </div>
          <div className="mt-1 flex items-baseline gap-1">
            <span className="text-2xl font-bold font-mono text-[var(--color-text)]">
              {days_with_partial_data}
            </span>
            <span className="text-xs text-[var(--color-text-3)] font-mono">days</span>
          </div>
        </div>

        {/* Without Data */}
        <div className="rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] p-3">
          <div className="flex items-center gap-1.5 text-xs text-slate-400 font-semibold">
            <FileQuestion className="w-3.5 h-3.5" />
            <span>Unlogged Days</span>
          </div>
          <div className="mt-1 flex items-baseline gap-1">
            <span className="text-2xl font-bold font-mono text-[var(--color-text)]">
              {days_without_data}
            </span>
            <span className="text-xs text-[var(--color-text-3)] font-mono">days</span>
          </div>
        </div>

        {/* Complete Nutrient Days */}
        <div className="rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] p-3">
          <div className="flex items-center gap-1.5 text-xs text-indigo-400 font-semibold">
            <Award className="w-3.5 h-3.5" />
            <span>Complete Assays</span>
          </div>
          <div className="mt-1 flex items-baseline gap-1">
            <span className="text-2xl font-bold font-mono text-[var(--color-text)]">
              {complete_nutrient_days_count}
            </span>
            <span className="text-xs text-[var(--color-text-3)] font-mono">days</span>
          </div>
        </div>
      </div>

      {/* Provenance breakdown */}
      <div className="rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] p-3.5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2">
          <span className="text-[var(--color-text-2)] font-semibold">Meal Provenance Quality:</span>
          <span className="text-[var(--color-text-3)] font-mono">
            {provenance_summary.total_logged_meals} total meals logged
          </span>
        </div>
        <div className="flex items-center gap-3 font-mono">
          <span className="flex items-center gap-1.5 text-emerald-400">
            <span className="w-2 h-2 rounded-full bg-emerald-400 inline-block" />
            {provenance_summary.verified_reference_count} verified reference
          </span>
          <span className="flex items-center gap-1.5 text-cyan-400">
            <span className="w-2 h-2 rounded-full bg-cyan-400 inline-block" />
            {provenance_summary.estimated_reference_count} estimated reference
          </span>
          {provenance_summary.incomplete_nutrient_record_count > 0 && (
            <span className="flex items-center gap-1.5 text-amber-400">
              <AlertTriangle className="w-3 h-3" />
              {provenance_summary.incomplete_nutrient_record_count} incomplete
            </span>
          )}
        </div>
      </div>
    </div>
  );
};

