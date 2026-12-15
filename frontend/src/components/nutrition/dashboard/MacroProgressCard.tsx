'use client';

import React from 'react';
import type { TargetProgress } from '@/types/nutrition';

interface MacroProgressCardProps {
  title: string;
  progress?: TargetProgress | null;
  colorTheme: 'emerald' | 'cyan' | 'purple' | 'amber';
  icon?: React.ReactNode;
  className?: string;
}

export const MacroProgressCard: React.FC<MacroProgressCardProps> = ({
  title,
  progress,
  colorTheme,
  icon,
  className = '',
}) => {
  const targetVal = progress?.target_value ?? 0;
  const consumedVal = progress?.consumed_value ?? 0;
  const remainingVal = progress?.remaining_value ?? 0;
  const progressPct = progress?.progress_pct ?? null;
  const isExceeded = progress?.is_exceeded ?? false;
  const surplusVal = progress?.surplus_value ?? 0;

  const isAvailable = progressPct !== null && !isNaN(progressPct) && isFinite(progressPct);
  const normalizedPct = isAvailable ? Math.max(0, progressPct) : 0;
  const visualPct = Math.min(100, normalizedPct);

  // ARIA specification compliance: aria-valuenow MUST NOT exceed aria-valuemax.
  // When over target (>100%), scale ariaValueMax so aria-valuenow accurately conveys actual progress without an ARIA validator violation.
  const ariaValueNow = isAvailable ? Math.round(normalizedPct) : undefined;
  const ariaValueMax = isAvailable ? Math.max(100, Math.round(normalizedPct)) : 100;
  const ariaValueText = isAvailable
    ? normalizedPct > 100 || isExceeded
      ? `${Math.round(normalizedPct)}% of target (${Math.round(normalizedPct - 100)}% over target, +${surplusVal.toFixed(1)}g surplus)`
      : `${Math.round(normalizedPct)}% of target`
    : 'Target unavailable';

  const colorStyles = {
    emerald: {
      bar: 'bg-emerald-400',
      border: 'border-emerald-500/20',
      text: 'text-emerald-400',
      badge: 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30',
    },
    cyan: {
      bar: 'bg-cyan-400',
      border: 'border-cyan-500/20',
      text: 'text-cyan-400',
      badge: 'bg-cyan-500/10 text-cyan-300 border-cyan-500/30',
    },
    purple: {
      bar: 'bg-[var(--accent-purple,#9285FF)]',
      border: 'border-[var(--accent-purple)]/20',
      text: 'text-[var(--accent-purple,#9285FF)]',
      badge: 'bg-[var(--accent-purple)]/10 text-[var(--accent-purple)] border-[var(--accent-purple)]/30',
    },
    amber: {
      bar: 'bg-amber-400',
      border: 'border-amber-500/20',
      text: 'text-amber-400',
      badge: 'bg-amber-500/10 text-amber-300 border-amber-500/30',
    },
  }[colorTheme];

  return (
    <div
      className={`rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface-1)] p-4 sm:p-5 shadow-md flex flex-col justify-between ${className}`}
    >
      <div>
        {/* Header */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {icon && <span className={colorStyles.text}>{icon}</span>}
            <span className="font-semibold text-sm text-[var(--color-text)]">{title}</span>
          </div>
          <span
            className={`rounded-full border px-2 py-0.5 text-xs font-mono font-medium ${
              isExceeded
                ? 'border-amber-500/30 bg-amber-500/10 text-amber-400'
                : isAvailable
                ? colorStyles.badge
                : 'border-[var(--color-line)] bg-[var(--color-surface-2)] text-[var(--color-text-3)]'
            }`}
          >
            {isAvailable ? `${Math.round(progressPct)}%` : 'No Target'}
          </span>
        </div>

        {/* Quantities */}
        <div className="mt-3 flex items-baseline justify-between">
          <div>
            <span className="text-2xl font-bold font-mono text-[var(--color-text)]">
              {consumedVal.toFixed(1)}
            </span>
            <span className="text-xs text-[var(--color-text-3)] font-mono ml-1">g consumed</span>
          </div>
          <div className="text-right text-xs font-mono text-[var(--color-text-3)]">
            Target:{' '}
            <span className="text-[var(--color-text-2)] font-semibold">
              {targetVal > 0 ? `${targetVal.toFixed(0)}g` : '—'}
            </span>
          </div>
        </div>
      </div>

      {/* Progress Bar & Subtitle */}
      <div className="mt-4 space-y-1.5">
        <div
          role="progressbar"
          aria-valuenow={ariaValueNow}
          aria-valuemin={0}
          aria-valuemax={ariaValueMax}
          aria-valuetext={ariaValueText}
          aria-label={`${title}: ${ariaValueText}`}
          className="h-2 w-full rounded-full bg-[var(--color-surface-3)] overflow-hidden"
        >
          {isAvailable && (
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                isExceeded ? 'bg-amber-400' : colorStyles.bar
              }`}
              style={{ width: `${visualPct}%` }}
            />
          )}
        </div>

        <div className="flex justify-between items-center text-[11px] font-mono text-[var(--color-text-3)]">
          <span>{isExceeded ? 'Target Exceeded' : 'Remaining Allowance'}</span>
          <span className={isExceeded ? 'text-amber-400 font-semibold' : 'text-[var(--color-text-2)]'}>
            {isExceeded
              ? `+${surplusVal.toFixed(1)}g surplus`
              : targetVal > 0
              ? `${Math.max(0, remainingVal).toFixed(1)}g left`
              : '—'}
          </span>
        </div>
      </div>
    </div>
  );
};

