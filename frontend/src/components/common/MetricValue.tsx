/**
 * frontend/src/components/common/MetricValue.tsx
 * Shared benchmark metric abstraction. Every accuracy metric is bound
 * to an explicit source label and evaluation environment (Kaggle GPU vs. local CPU).
 */

import React from 'react';

export interface MetricValueProps {
  label: string;
  value: string | number;
  source: string;
  sampleSize?: string | number;
  icon?: React.ReactNode;
  size?: 'sm' | 'base' | 'lg';
  className?: string;
}

export const MetricValue: React.FC<MetricValueProps> = ({
  label,
  value,
  source,
  sampleSize = '25,250 images',
  icon,
  size = 'base',
  className = '',
}) => {
  const valueSizeClass =
    size === 'lg'
      ? 'text-2xl sm:text-3xl font-semibold'
      : size === 'sm'
      ? 'text-base sm:text-lg font-semibold'
      : 'text-xl sm:text-2xl font-semibold';

  return (
    <div className={`flex flex-col justify-between ${className}`}>
      <div className="flex items-center justify-between gap-2 mb-1">
        <span className="text-xs font-mono uppercase font-semibold text-muted truncate">
          {label}
        </span>
        {icon && <span className="text-secondary shrink-0">{icon}</span>}
      </div>

      <div className={`${valueSizeClass} text-primary tabular-nums tracking-tight`}>
        {typeof value === 'number' ? `${value}%` : value}
      </div>

      <div className="mt-1 pt-1 border-t border-subtle/50 text-xs font-mono text-muted flex flex-col gap-0.5">
        <span className="truncate" title={source}>
          {source}
        </span>
        {sampleSize && (
          <span className="text-muted/80">
            Split: {sampleSize}
          </span>
        )}
      </div>
    </div>
  );
};
