import React, { useEffect } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

export type ToastVariant = 'info' | 'success' | 'warning' | 'error';

export interface ToastProps {
  message: string;
  variant?: ToastVariant;
  onDismiss?: () => void;
  durationMs?: number;
  className?: string;
}

export const Toast: React.FC<ToastProps> = ({
  message,
  variant = 'info',
  onDismiss,
  durationMs = 4000,
  className = '',
}) => {
  useEffect(() => {
    if (!durationMs || !onDismiss) return;
    const timer = setTimeout(() => {
      onDismiss();
    }, durationMs);
    return () => clearTimeout(timer);
  }, [durationMs, onDismiss]);

  const variantColors: Record<ToastVariant, { icon: React.ReactNode; color: string }> = {
    info: {
      icon: <Info style={{ width: 16, height: 16 }} />,
      color: 'var(--color-accent)',
    },
    success: {
      icon: <CheckCircle2 style={{ width: 16, height: 16 }} />,
      color: 'var(--color-success)',
    },
    warning: {
      icon: <AlertCircle style={{ width: 16, height: 16 }} />,
      color: 'var(--color-warning)',
    },
    error: {
      icon: <AlertCircle style={{ width: 16, height: 16 }} />,
      color: 'var(--color-error)',
    },
  };

  const { icon, color } = variantColors[variant];

  return (
    <div
      role={variant === 'error' ? 'alert' : 'status'}
      aria-live={variant === 'error' ? 'assertive' : 'polite'}
      className={`fixed bottom-6 right-6 z-50 flex items-center shadow-lg ${className}`}
      style={{
        padding: 'var(--sp-3) var(--sp-4)',
        backgroundColor: 'var(--color-surface-1)',
        border: `1px solid ${color}`,
        borderRadius: 'var(--r-ctrl)',
        gap: 'var(--sp-3)',
        maxWidth: '400px',
      }}
    >
      <span style={{ color, display: 'flex', alignItems: 'center' }} aria-hidden="true">
        {icon}
      </span>
      <span
        style={{
          fontSize: 'var(--fs-14)',
          lineHeight: 'var(--lh-14)',
          color: 'var(--color-text)',
          fontWeight: 'var(--fw-medium)',
          flex: 1,
        }}
      >
        {message}
      </span>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="flex items-center justify-center cursor-pointer focus-ring"
          style={{
            minWidth: '44px',
            minHeight: '44px',
            background: 'none',
            border: 'none',
            color: 'var(--color-text-3)',
            borderRadius: 'var(--r-ctrl)',
            padding: 0,
          }}
          aria-label="Dismiss notification"
        >
          <X style={{ width: 16, height: 16 }} />
        </button>
      )}
    </div>
  );
};

export default Toast;
