import React from 'react';

export interface TensorChipProps {
  shape: number[] | string;
  label?: string;
  className?: string;
}

/**
 * TensorChip component following INSTRUMENT spec:
 * Monospace 12px chip, e.g. "1 x 768 x 7 x 7", always formatted consistently,
 * with hairline border and surface-2 background.
 */
export const TensorChip: React.FC<TensorChipProps> = ({ shape, label, className = '' }) => {
  const formattedShape = Array.isArray(shape) ? shape.join(' \u00D7 ') : shape;

  return (
    <span
      className={`mono inline-flex items-center gap-1.5 ${className}`}
      style={{
        height: '20px',
        lineHeight: '18px',
        padding: '0 var(--sp-2)',
        backgroundColor: 'var(--color-surface-2)',
        border: '1px solid var(--color-line)',
        borderRadius: 'var(--r-ctrl)',
        fontSize: 'var(--fs-12)',
        color: 'var(--color-text-2)',
        whiteSpace: 'nowrap',
      }}
    >
      {label && <span style={{ color: 'var(--color-text-3)' }}>{label}:</span>}
      <span style={{ color: 'var(--color-text)', fontWeight: 500 }}>{formattedShape}</span>
    </span>
  );
};

export default TensorChip;
