import React from 'react';
import { Utensils } from 'lucide-react';
import { Button } from './Button';

export interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  actionLabel,
  onAction,
  className = '',
}) => {
  return (
    <div
      className={`card flex flex-col items-center justify-center text-center ${className}`}
      style={{
        padding: 'var(--sp-7) var(--sp-5)',
        minHeight: '280px',
        backgroundColor: 'var(--color-surface-1)',
        border: '1px solid var(--color-line)',
        borderRadius: 'var(--r-card)',
        gap: 'var(--sp-4)',
      }}
      role="region"
      aria-label={title}
    >
      {/* Icon frame */}
      <div
        className="flex items-center justify-center"
        style={{
          width: '48px',
          height: '48px',
          borderRadius: 'var(--r-ctrl)',
          backgroundColor: 'var(--color-surface-2)',
          border: '1px solid var(--color-line)',
          color: 'var(--color-text-3)',
        }}
        aria-hidden="true"
      >
        {icon || <Utensils style={{ width: 24, height: 24 }} />}
      </div>

      {/* Narrative */}
      <div className="flex flex-col" style={{ gap: 'var(--sp-2)', maxWidth: '44ch' }}>
        <h3
          style={{
            fontSize: 'var(--fs-16)',
            lineHeight: 'var(--lh-16)',
            fontWeight: 'var(--fw-semibold)',
            color: 'var(--color-text)',
            margin: 0,
          }}
        >
          {title}
        </h3>
        <p
          style={{
            fontSize: 'var(--fs-14)',
            lineHeight: 'var(--lh-14)',
            color: 'var(--color-text-2)',
            margin: 0,
          }}
        >
          {description}
        </p>
      </div>

      {/* Action button if provided */}
      {actionLabel && onAction && (
        <Button
          variant="secondary"
          size="md"
          onClick={onAction}
          style={{ marginTop: 'var(--sp-2)' }}
        >
          {actionLabel}
        </Button>
      )}
    </div>
  );
};

export default EmptyState;
