import React from 'react';

export interface MetricProps {
  label: string;
  value: string | number;
  source: string;
  className?: string;
  badge?: string;
}

/**
 * Metric component following the INSTRUMENT design specification:
 * - label: 14px, var(--color-text-2)
 * - value: 28px / 600 weight, tabular figures, var(--color-text)
 * - source: 12px, var(--color-text-3)
 * The only component allowed to print an accuracy figure, ensuring strict attribution.
 */
export const Metric: React.FC<MetricProps> = ({
  label,
  value,
  source,
  className = '',
  badge,
}) => {
  return (
    <div
      className={`card flex flex-col justify-between ${className}`}
      style={{
        padding: 'var(--sp-4)',
        minHeight: '136px',
      }}
    >
      <div>
        <div className="flex items-center justify-between gap-2" style={{ marginBottom: 'var(--sp-2)' }}>
          <span
            style={{
              fontSize: 'var(--fs-14)',
              lineHeight: 'var(--lh-14)',
              color: 'var(--color-text-2)',
              fontWeight: 'var(--fw-medium)',
            }}
          >
            {label}
          </span>
          {badge && (
            <span
              style={{
                fontSize: 'var(--fs-12)',
                lineHeight: '18px',
                height: '20px',
                display: 'inline-flex',
                alignItems: 'center',
                color: 'var(--color-text-3)',
                padding: '0 var(--sp-2)',
                border: '1px solid var(--color-line)',
                borderRadius: 'var(--r-ctrl)',
                backgroundColor: 'var(--color-surface-2)',
              }}
            >
              {badge}
            </span>
          )}
        </div>
        <div
          className="tabular-nums"
          style={{
            fontSize: 'var(--fs-28)',
            lineHeight: 'var(--lh-28)',
            fontWeight: 'var(--fw-semibold)',
            color: 'var(--color-text)',
            letterSpacing: '-0.02em',
          }}
        >
          {value}
        </div>
      </div>
      <div
        style={{
          marginTop: 'var(--sp-3)',
          fontSize: 'var(--fs-12)',
          lineHeight: 'var(--lh-12)',
          color: 'var(--color-text-3)',
        }}
        title={`Source: ${source}`}
      >
        {source}
      </div>
    </div>
  );
};

export default Metric;
