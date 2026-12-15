'use client';

import React from 'react';
import { CheckCircle2, Info } from 'lucide-react';

interface NutritionProvenanceBadgeProps {
  provenance: 'verified_reference_match' | 'estimated_reference_match' | string;
  className?: string;
  compact?: boolean;
}

export const NutritionProvenanceBadge: React.FC<NutritionProvenanceBadgeProps> = ({
  provenance,
  className = '',
  compact = false,
}) => {
  const isVerified = provenance === 'verified_reference_match';

  return (
    <div
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium tracking-wide transition-colors ${
        isVerified
          ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400 dark:text-emerald-300'
          : 'border-cyan-500/30 bg-cyan-500/10 text-cyan-400 dark:text-cyan-300'
      } ${className}`}
      title={
        isVerified
          ? 'Verified Reference Match: Portioned from authoritative reference food assay.'
          : 'Estimated Reference Match: Standard culinary portion estimate; optical classification does not weigh food.'
      }
    >
      {isVerified ? (
        <CheckCircle2 className={`${compact ? 'w-3 h-3' : 'w-3.5 h-3.5'} text-emerald-400`} />
      ) : (
        <Info className={`${compact ? 'w-3 h-3' : 'w-3.5 h-3.5'} text-cyan-400`} />
      )}
      <span>{isVerified ? 'Verified Reference' : 'Estimated Reference'}</span>
    </div>
  );
};

