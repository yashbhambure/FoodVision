import React from 'react';

export interface ConfidenceMeterProps {
  /** Confidence value between 0.0 and 1.0 (or 0 and 100) */
  value: number;
  /** Guardrail threshold between 0.0 and 1.0 (or 0 and 100), default 0.40 */
  threshold?: number;
  /** Explicit low confidence indicator flag */
  isLowConfidence?: boolean;
  /** Accessible label */
  ariaLabel?: string;
  className?: string;
}

export const ConfidenceMeter: React.FC<ConfidenceMeterProps> = ({
  value,
  threshold = 0.40,
  isLowConfidence,
  ariaLabel = 'Classification confidence meter',
  className = '',
}) => {
  // Normalize value to 0-100 range
  const normVal = value <= 1.0 ? value * 100 : value;
  const clampedVal = Math.max(0, Math.min(100, Math.round(normVal)));

  // Normalize threshold to 0-100 range
  const normThresh = threshold <= 1.0 ? threshold * 100 : threshold;
  const clampedThresh = Math.max(0, Math.min(100, Math.round(normThresh)));

  const isLow = isLowConfidence !== undefined ? isLowConfidence : clampedVal < clampedThresh;
  const fillColor = isLow ? 'var(--color-warning)' : 'var(--color-accent)';

  return (
    <div className={`w-full flex flex-col gap-1.5 ${className}`}>
      {/* Visual meter track and fill container */}
      <div
        className="relative w-full overflow-hidden"
        style={{
          height: '12px',
          backgroundColor: 'var(--color-surface-3)',
          borderRadius: 'var(--r-ctrl)',
          border: '1px solid var(--color-line)',
        }}
        role="meter"
        aria-label={ariaLabel}
        aria-valuenow={clampedVal}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        {/* Progress fill bar */}
        <div
          style={{
            width: `${clampedVal}%`,
            height: '100%',
            backgroundColor: fillColor,
            borderRadius: clampedVal > 98 ? 'var(--r-ctrl)' : 'var(--r-ctrl) 0 0 var(--r-ctrl)',
            transition: 'width var(--t-base) ease-out',
          }}
        />

        {/* 40% Threshold Tick indicator */}
        <div
          style={{
            position: 'absolute',
            left: `${clampedThresh}%`,
            top: 0,
            bottom: 0,
            width: '2px',
            backgroundColor: 'var(--color-text-1)',
            transform: 'translateX(-50%)',
            zIndex: 2,
          }}
          title={`Guardrail threshold: ${clampedThresh}%`}
          aria-hidden="true"
        />
      </div>

      {/* Numerical and legend label row */}
      <div
        className="flex items-center justify-between text-xs tabular-nums"
        style={{
          color: 'var(--color-text-3)',
          fontSize: 'var(--fs-12)',
          lineHeight: 'var(--lh-12)',
        }}
      >
        <span>0%</span>
        <span
          style={{
            position: 'relative',
            left: `${(clampedThresh - 50) * 0.4}%`, // Optical nudge toward tick mark
            color: 'var(--color-text-2)',
            fontWeight: 'var(--fw-medium)',
          }}
        >
          {clampedThresh}% threshold
        </span>
        <span>100%</span>
      </div>
    </div>
  );
};

export default ConfidenceMeter;
