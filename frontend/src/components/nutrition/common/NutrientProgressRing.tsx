'use client';

import React, { useId } from 'react';
import styles from './NutrientProgressRing.module.css';

interface NutrientProgressRingProps {
  percentage: number | null;
  size?: number;
  strokeWidth?: number;
  color?: string;
  label?: string;
  ariaLabel?: string;
  sublabel?: string;
  icon?: React.ReactNode;
  isExceeded?: boolean;
  className?: string;
}

export const NutrientProgressRing: React.FC<NutrientProgressRingProps> = ({
  percentage,
  size = 130,
  strokeWidth = 10,
  color = 'var(--color-text-accent)',
  label,
  ariaLabel,
  sublabel,
  icon,
  isExceeded = false,
  className = '',
}) => {
  const gradientId = useId();
  const available = percentage !== null && Number.isFinite(percentage);
  const progress = available ? Math.max(0, percentage) : 0;
  const over = available && (isExceeded || progress > 100);
  const accent = !available ? 'var(--color-text-3)' : over ? 'var(--color-warning)' : color;
  const fill = Math.min(progress, 100);
  const radius = (size - strokeWidth) / 2 - 6;
  const center = size / 2;
  const ticks = radius - strokeWidth / 2 - 6;

  // The arc represents one full target. Keep the actual percentage for text and assistive tech.
  const ariaValueNow = available ? progress : undefined;
  const ariaValueMax = Math.max(100, progress);
  const ariaValueText = !available ? 'Target unavailable' : [
    `${progress}% of target`,
    over ? 'over daily target' : '',
    sublabel,
  ].filter(Boolean).join(', ');
  const display = available ? `${progress}%` : 'N/A';

  return (
    <div className={`${styles.wrap} ${className}`} style={{ width: size, color: accent }}>
      <div className={styles.dial} role="progressbar"
        aria-label={ariaLabel ?? label ?? 'Daily target progress'} aria-valuenow={ariaValueNow}
        aria-valuemin={0} aria-valuemax={ariaValueMax} aria-valuetext={ariaValueText}>
        <svg viewBox={`0 0 ${size} ${size}`} aria-hidden="true" fill="none">
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
              <stop stopColor="currentColor" />
              <stop offset="1" stopColor="currentColor" stopOpacity=".55" />
            </linearGradient>
          </defs>
          <g transform={`translate(${center} ${center})`}>
            <circle r={radius} stroke="var(--color-line-strong)" strokeWidth={strokeWidth} opacity=".66" />
            <circle r={ticks} pathLength="120" stroke="currentColor" opacity=".36" strokeWidth="3" strokeDasharray=".45 1.55" />
            <circle r={ticks} pathLength="120" stroke="currentColor" opacity=".85" strokeWidth="6" strokeDasharray=".5 9.5" />
            {available && <>
              <circle className={styles.arc} transform="rotate(-90)" r={radius} pathLength="100"
                stroke={`url(#${gradientId})`} strokeWidth={strokeWidth} strokeDasharray="100"
                strokeDashoffset={100 - fill} />
              <g className={styles.marker} style={{ transform: `rotate(${fill * 3.6}deg)` }}>
                <circle cy={-radius} r={strokeWidth * .85} fill="currentColor" opacity=".18" />
                <circle cy={-radius} r={strokeWidth * .55} fill="currentColor" />
                <circle cy={-radius} r={strokeWidth * .26} fill="var(--color-bg)" />
              </g>
            </>}
          </g>
        </svg>
        <div className={styles.face} aria-hidden="true">
          {icon}
          <strong style={{ fontSize: `min(20cqi, ${94 / display.length}cqi)` }}>{display}</strong>
          {sublabel && <span>{sublabel}</span>}
        </div>
      </div>
      {label && <span className={styles.label}>{label}</span>}
    </div>
  );
};
