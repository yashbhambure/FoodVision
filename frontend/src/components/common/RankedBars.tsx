import React from 'react';
import type { PredictionItem } from '../../types';

export interface RankedBarsProps {
  /** Array of top ranked candidate predictions */
  predictions: PredictionItem[];
  /** Optional index offset to start from (e.g. 1 to display ranks 2 through 5) */
  startIndex?: number;
  /** Maximum number of rows to show */
  maxCount?: number;
  className?: string;
}

export const RankedBars: React.FC<RankedBarsProps> = ({
  predictions,
  startIndex = 1,
  maxCount = 4,
  className = '',
}) => {
  const displayItems = predictions.slice(startIndex, startIndex + maxCount);
  if (displayItems.length === 0) return null;

  return (
    <div
      className={`flex flex-col ${className}`}
      style={{
        gap: 'var(--sp-2)',
        width: '100%',
      }}
      role="list"
      aria-label="Alternative predicted dish probabilities"
    >
      {displayItems.map((pred, idx) => {
        const rank = startIndex + idx + 1;
        const pct = Math.max(0, Math.min(100, Math.round(pred.confidence * 100)));
        const formattedPct = pred.percentage || `${(pred.confidence * 100).toFixed(1)}%`;

        return (
          <div
            key={pred.raw_class || pred.class_name}
            className="flex items-center justify-between"
            style={{
              padding: 'var(--sp-2) var(--sp-3)',
              backgroundColor: 'var(--color-surface-2)',
              borderRadius: 'var(--r-ctrl)',
              border: '1px solid var(--color-line)',
              gap: 'var(--sp-3)',
              minHeight: '36px',
            }}
            role="listitem"
          >
            {/* Rank badge & Dish label */}
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <span
                className="mono shrink-0"
                style={{
                  fontSize: 'var(--fs-12)',
                  lineHeight: 'var(--lh-12)',
                  color: 'var(--color-text-3)',
                  fontWeight: 'var(--fw-medium)',
                  minWidth: '20px',
                }}
              >
                #{rank}
              </span>
              <span
                className="truncate"
                style={{
                  fontSize: 'var(--fs-14)',
                  lineHeight: 'var(--lh-14)',
                  color: 'var(--color-text)',
                  fontWeight: 'var(--fw-medium)',
                }}
                title={pred.class_name}
              >
                {pred.class_name}
              </span>
            </div>

            {/* Quiet relative bar track & percentage */}
            <div className="flex items-center gap-3 shrink-0" style={{ width: '130px' }}>
              <div
                className="flex-1 overflow-hidden"
                style={{
                  height: '6px',
                  backgroundColor: 'var(--color-surface-3)',
                  borderRadius: 'var(--r-ctrl)',
                }}
                aria-hidden="true"
              >
                <div
                  style={{
                    width: `${pct}%`,
                    height: '100%',
                    backgroundColor: 'var(--color-text-3)',
                    borderRadius: 'var(--r-ctrl)',
                  }}
                />
              </div>

              <span
                className="tabular-nums mono text-right shrink-0"
                style={{
                  fontSize: 'var(--fs-12)',
                  lineHeight: 'var(--lh-12)',
                  color: 'var(--color-text-2)',
                  fontWeight: 'var(--fw-medium)',
                  minWidth: '44px',
                }}
              >
                {formattedPct}
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
};

export default RankedBars;
