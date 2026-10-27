import React from 'react';
import { useTheme } from '../../context/useTheme';

export interface SkeletonProps {
  className?: string;
  width?: string | number;
  height?: string | number;
  borderRadius?: string;
  style?: React.CSSProperties;
}

export const Skeleton: React.FC<SkeletonProps> = ({
  className = '',
  width = '100%',
  height = '16px',
  borderRadius = 'var(--r-ctrl)',
  style = {},
}) => {
  const { reducedMotion } = useTheme();

  return (
    <div
      className={`skeleton-shimmer ${className}`}
      style={{
        width,
        height,
        borderRadius,
        backgroundColor: 'var(--color-surface-2)',
        backgroundImage: reducedMotion
          ? 'none'
          : 'linear-gradient(90deg, var(--color-surface-2) 0%, var(--color-surface-3) 50%, var(--color-surface-2) 100%)',
        backgroundSize: '200% 100%',
        animation: reducedMotion ? 'none' : 'skeletonPulse 1.8s ease-in-out infinite',
        border: '1px solid var(--color-line)',
        ...style,
      }}
      aria-hidden="true"
    />
  );
};

export default Skeleton;
