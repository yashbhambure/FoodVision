'use client';

import React from 'react';
import {
  CheckCircle2,
  Info,
  MinusCircle,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import type { NutrientDelta } from '@/types/substitution';

interface ComparisonSummaryProps {
  dominantTradeOff: string;
  keyTradeOffs: string[];
  deltas: Record<string, NutrientDelta>;
  baseFoodName: string;
  candidateName: string;
  disclaimer?: string;
}

export const ComparisonSummary: React.FC<ComparisonSummaryProps> = ({
  dominantTradeOff,
  keyTradeOffs,
  deltas,
  baseFoodName,
  candidateName,
  disclaimer,
}) => {
  // Compute tally of trade-offs from backend data
  const deltaList = Object.values(deltas);
  const favorableCount = deltaList.filter((d) => d.trade_off_type === 'favorable').length;
  const adverseCount = deltaList.filter((d) => d.trade_off_type === 'adverse').length;
  const neutralCount = deltaList.filter((d) => d.trade_off_type === 'neutral').length;

  return (
    <div className="space-y-4">
      {/* 1. Dominant Trade-off Highlight Banner */}
      <div className="p-4 rounded-xl bg-[var(--accent-cyan)]/10 border border-[var(--accent-cyan)]/30 flex items-start gap-3">
        <Sparkles className="h-5 w-5 text-[var(--accent-cyan)] shrink-0 mt-0.5" />
        <div className="space-y-1">
          <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--accent-cyan)] font-semibold block">
            Executive Comparative Assessment
          </span>
          <p className="text-sm font-semibold text-[var(--color-text)] leading-snug">
            {dominantTradeOff}
          </p>
        </div>
      </div>

      {/* 2. Three-Way Metric Shift Tally Chips */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            <span className="text-xs font-mono text-[var(--color-text-2)]">Favorable Targets</span>
          </div>
          <span className="text-sm font-bold font-mono text-emerald-300">
            {favorableCount} nutrient{favorableCount === 1 ? '' : 's'}
          </span>
        </div>

        <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/25 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-amber-400" />
            <span className="text-xs font-mono text-[var(--color-text-2)]">Compromises</span>
          </div>
          <span className="text-sm font-bold font-mono text-amber-300">
            {adverseCount} nutrient{adverseCount === 1 ? '' : 's'}
          </span>
        </div>

        <div className="p-3 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-line)] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <MinusCircle className="h-4 w-4 text-[var(--color-text-3)]" />
            <span className="text-xs font-mono text-[var(--color-text-2)]">Neutral Shifts</span>
          </div>
          <span className="text-sm font-bold font-mono text-[var(--color-text)]">
            {neutralCount} nutrient{neutralCount === 1 ? '' : 's'}
          </span>
        </div>
      </div>

      {/* 3. Detailed Trade-off Disclosures */}
      {keyTradeOffs && keyTradeOffs.length > 0 && (
        <div className="p-3.5 rounded-xl bg-[var(--color-surface-1)] border border-[var(--color-line)] space-y-2">
          <span className="text-xs font-mono font-semibold text-[var(--color-text)] block">
            Nutritional Trade-offs for {candidateName} vs {baseFoodName}:
          </span>
          <ul className="space-y-1.5 text-xs text-[var(--color-text-2)] list-disc pl-4">
            {keyTradeOffs.map((tradeOff, idx) => (
              <li key={idx} className="leading-relaxed">
                {tradeOff}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* 4. Scientific Attribution Notice */}
      <div className="p-3 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-line)] flex items-start gap-2.5">
        <Info className="h-4 w-4 text-[var(--accent-cyan)] shrink-0 mt-0.5" />
        <p className="text-[11px] text-[var(--color-text-3)] font-mono leading-relaxed">
          {disclaimer ||
            'Nutritional comparisons are data-driven evaluations derived from authoritative food composition databases and deterministic culinary taxonomies. They do not constitute clinical nutrition advice.'}
        </p>
      </div>
    </div>
  );
};
