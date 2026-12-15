'use client';

import React from 'react';
import { AlertCircle, Apple, Droplet } from 'lucide-react';
import type { DailyNutrientValues, TargetProgress } from '@/types/nutrition';

interface NutrientBreakdownProps {
  consumedTotals: DailyNutrientValues;
  targetProgress: Record<string, TargetProgress>;
  incompleteNutrients?: string[];
  className?: string;
}

export const NutrientBreakdown: React.FC<NutrientBreakdownProps> = ({
  consumedTotals,
  targetProgress,
  incompleteNutrients = [],
  className = '',
}) => {
  const fiberProgress = targetProgress['fiber_g'];
  const sodiumProgress = targetProgress['sodium_mg'];

  const hasIncompleteFiber = incompleteNutrients.includes('fiber_g');
  const hasIncompleteSodium = incompleteNutrients.includes('sodium_mg');

  return (
    <div
      className={`rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface-1)] p-5 shadow-md space-y-4 ${className}`}
    >
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-sm text-[var(--color-text)]">
          Dietary Fiber &amp; Sodium Monitoring
        </h3>
        {incompleteNutrients.length > 0 && (
          <span className="inline-flex items-center gap-1 text-[11px] font-mono text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-full border border-amber-500/20">
            <AlertCircle className="w-3 h-3" /> Incomplete assay notice
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Fiber Card */}
        <div className="rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] p-4 space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Apple className="w-4 h-4 text-emerald-400" />
              <span className="text-xs font-semibold text-[var(--color-text)]">Dietary Fiber</span>
            </div>
            {hasIncompleteFiber && (
              <span className="text-[10px] text-amber-400 font-mono">Partial Assay</span>
            )}
          </div>

          <div className="flex items-baseline justify-between pt-1">
            <div className="flex items-baseline gap-1">
              <span className="text-xl font-bold font-mono text-[var(--color-text)]">
                {consumedTotals.fiber_g !== null && consumedTotals.fiber_g !== undefined
                  ? consumedTotals.fiber_g.toFixed(1)
                  : '—'}
              </span>
              <span className="text-xs text-[var(--color-text-3)] font-mono">g</span>
            </div>
            <div className="text-xs font-mono text-[var(--color-text-3)]">
              Target: {fiberProgress?.target_value ? `${fiberProgress.target_value.toFixed(0)}g` : '—'}
            </div>
          </div>

          {fiberProgress && fiberProgress.target_value > 0 && (
            <div className="space-y-1">
              <div
                role="progressbar"
                aria-valuenow={fiberProgress.progress_pct ? Math.round(fiberProgress.progress_pct) : 0}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Dietary fiber progress"
                className="h-1.5 w-full rounded-full bg-[var(--color-surface-3)] overflow-hidden"
              >
                <div
                  className="h-full rounded-full bg-emerald-400 transition-all duration-300"
                  style={{ width: `${Math.min(100, fiberProgress.progress_pct || 0)}%` }}
                />
              </div>
              <div className="flex justify-between text-[11px] font-mono text-[var(--color-text-3)]">
                <span>{fiberProgress.progress_pct ? `${Math.round(fiberProgress.progress_pct)}% of target` : '—'}</span>
                <span>
                  {fiberProgress.remaining_value > 0
                    ? `${fiberProgress.remaining_value.toFixed(1)}g remaining`
                    : 'Target reached'}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Sodium Card */}
        <div className="rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] p-4 space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Droplet className="w-4 h-4 text-cyan-400" />
              <span className="text-xs font-semibold text-[var(--color-text)]">Sodium</span>
            </div>
            {hasIncompleteSodium && (
              <span className="text-[10px] text-amber-400 font-mono">Partial Assay</span>
            )}
          </div>

          <div className="flex items-baseline justify-between pt-1">
            <div className="flex items-baseline gap-1">
              <span className="text-xl font-bold font-mono text-[var(--color-text)]">
                {consumedTotals.sodium_mg !== null && consumedTotals.sodium_mg !== undefined
                  ? Math.round(consumedTotals.sodium_mg)
                  : '—'}
              </span>
              <span className="text-xs text-[var(--color-text-3)] font-mono">mg</span>
            </div>
            <div className="text-xs font-mono text-[var(--color-text-3)]">
              Limit: {sodiumProgress?.target_value ? `${sodiumProgress.target_value.toFixed(0)}mg` : '—'}
            </div>
          </div>

          {sodiumProgress && sodiumProgress.target_value > 0 && (
            <div className="space-y-1">
              <div
                role="progressbar"
                aria-valuenow={sodiumProgress.progress_pct ? Math.round(sodiumProgress.progress_pct) : 0}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Sodium allowance progress"
                className="h-1.5 w-full rounded-full bg-[var(--color-surface-3)] overflow-hidden"
              >
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    sodiumProgress.is_exceeded ? 'bg-amber-400' : 'bg-cyan-400'
                  }`}
                  style={{ width: `${Math.min(100, sodiumProgress.progress_pct || 0)}%` }}
                />
              </div>
              <div className="flex justify-between text-[11px] font-mono text-[var(--color-text-3)]">
                <span className={sodiumProgress.is_exceeded ? 'text-amber-400 font-semibold' : ''}>
                  {sodiumProgress.progress_pct ? `${Math.round(sodiumProgress.progress_pct)}%` : '—'}
                </span>
                <span className={sodiumProgress.is_exceeded ? 'text-amber-400' : ''}>
                  {sodiumProgress.is_exceeded
                    ? `+${Math.round(sodiumProgress.surplus_value)}mg over limit`
                    : `${Math.round(sodiumProgress.remaining_value)}mg remaining`}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>

      {incompleteNutrients.length > 0 && (
        <p className="text-[11px] text-[var(--color-text-3)] leading-relaxed italic">
          Note: One or more consumed foods had unassayed micronutrient laboratory data. Reported totals represent
          assayed items only; unassayed items are strictly excluded from totals rather than assumed zero.
        </p>
      )}
    </div>
  );
};

