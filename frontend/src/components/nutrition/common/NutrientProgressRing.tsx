'use client';

import React from 'react';

interface NutrientProgressRingProps {
  percentage: number | null;
  size?: number;
  strokeWidth?: number;
  color?: string; // e.g. '#34D399' or 'var(--color-accent)'
  label?: string;
  sublabel?: string;
  isExceeded?: boolean;
  className?: string;
}

export const NutrientProgressRing: React.FC<NutrientProgressRingProps> = ({
  percentage,
  size = 120,
  strokeWidth = 10,
  color = 'var(--color-accent, #9285FF)',
  label,
  sublabel,
  isExceeded = false,
  className = '',
}) => {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  // Percentage can be null (undefined/zero target), or > 100% (unclamped surplus)
  const isAvailable = percentage !== null && !isNaN(percentage) && isFinite(percentage);
  const normalizedPct = isAvailable ? Math.max(0, percentage) : 0;

  // Progress ring visually caps at 100% stroke fill, but ring color reflects surplus
  const strokeDashoffset = isAvailable
    ? circumference - (Math.min(100, normalizedPct) / 100) * circumference
    : circumference;

  const ringColor = isExceeded || (isAvailable && normalizedPct > 100)
    ? 'var(--color-warning, #FBBF24)'
    : isAvailable && normalizedPct >= 90
    ? 'var(--color-success, #34D399)'
    : color;

  // ARIA specification compliance: aria-valuenow MUST NOT exceed aria-valuemax
  const ariaValueNow = isAvailable ? Math.round(normalizedPct) : undefined;
  const ariaValueMax = isAvailable ? Math.max(100, Math.round(normalizedPct)) : 100;

  // Natural language screen-reader description for on-track, exceeded, or unavailable intake
  const ariaValueText = isAvailable
    ? normalizedPct > 100 || isExceeded
      ? `${Math.round(normalizedPct)}% of target (${Math.round(normalizedPct - 100)}% over daily target)`
      : `${Math.round(normalizedPct)}% of target`
    : 'Target unavailable';

  return (
    <div
      className={`relative inline-flex flex-col items-center justify-center ${className}`}
      role="progressbar"
      aria-valuenow={ariaValueNow}
      aria-valuemin={0}
      aria-valuemax={ariaValueMax}
      aria-valuetext={ariaValueText}
      aria-label={label ? `${label}: ${ariaValueText}` : ariaValueText}
    >
      <svg width={size} height={size} className="transform -rotate-90">
        {/* Background track */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke="var(--color-line-strong, #2D3B55)"
          strokeWidth={strokeWidth}
          fill="transparent"
          strokeOpacity={0.4}
        />
        {/* Progress stroke */}
        {isAvailable && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke={ringColor}
            strokeWidth={strokeWidth}
            fill="transparent"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
            className="transition-all duration-500 ease-out"
          />
        )}
      </svg>

      {/* Center content - visual percentage is NEVER clamped to 100% */}
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-2">
        <span className="font-mono font-bold text-lg sm:text-xl text-[var(--color-text)]">
          {isAvailable ? `${Math.round(percentage)}%` : 'N/A'}
        </span>
        {sublabel && (
          <span className="text-[10px] sm:text-xs text-[var(--color-text-3)] font-medium leading-none mt-0.5 truncate max-w-[85%]">
            {sublabel}
          </span>
        )}
      </div>

      {label && (
        <span className="text-xs font-semibold text-[var(--color-text-2)] mt-2 text-center">
          {label}
        </span>
      )}
    </div>
  );
};
