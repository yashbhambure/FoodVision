import React from 'react';
import { AlertCircle, RotateCcw } from 'lucide-react';
import { Button } from './Button';

export interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
  className?: string;
}

export const ErrorState: React.FC<ErrorStateProps> = ({
  title = 'Analysis failure',
  message,
  onRetry,
  retryLabel = 'Try again',
  className = '',
}) => {
  return (
    <div
      className={`card flex flex-col items-center justify-center text-center ${className}`}
      style={{
        padding: 'var(--sp-6) var(--sp-5)',
        minHeight: '260px',
        backgroundColor: 'var(--color-surface-1)',
        border: '1px solid var(--color-error)',
        borderRadius: 'var(--r-card)',
        gap: 'var(--sp-4)',
      }}
      role="alert"
      aria-live="assertive"
    >
      {/* Error icon frame */}
      <div
        className="flex items-center justify-center"
        style={{
          width: '48px',
          height: '48px',
          borderRadius: 'var(--r-ctrl)',
          backgroundColor: 'var(--color-surface-2)',
          border: '1px solid var(--color-error)',
          color: 'var(--color-error)',
        }}
        aria-hidden="true"
      >
        <AlertCircle style={{ width: 24, height: 24 }} />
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
          {message}
        </p>
      </div>

      {/* Action button if provided */}
      {onRetry && (
        <Button
          variant="secondary"
          size="md"
          onClick={onRetry}
          leftIcon={<RotateCcw style={{ width: 16, height: 16 }} />}
          style={{ marginTop: 'var(--sp-2)' }}
        >
          {retryLabel}
        </Button>
      )}
    </div>
  );
};

export default ErrorState;
