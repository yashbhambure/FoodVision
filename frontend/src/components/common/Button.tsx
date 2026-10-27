import React from 'react';
import { Loader2 } from 'lucide-react';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'icon';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  children?: React.ReactNode;
}

/**
 * Accessible button component complying with INSTRUMENT design spec:
 * - Solid accent for primary (no gradients, no lift, no glow)
 * - Strict 8px radius (--r-ctrl)
 * - 44px standard height for touch targets
 * - 2px accent focus-ring with 2px offset
 */
export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  isLoading = false,
  disabled = false,
  leftIcon,
  rightIcon,
  children,
  className = '',
  style,
  ...props
}) => {
  const isDisabled = disabled || isLoading;

  // Size styling
  const sizeStyles: Record<ButtonSize, React.CSSProperties> = {
    sm: {
      height: '44px',
      minHeight: '44px',
      minWidth: '44px',
      padding: '0 var(--sp-3)',
      fontSize: 'var(--fs-12)',
      gap: 'var(--sp-2)',
    },
    md: {
      height: '44px',
      padding: '0 var(--sp-4)',
      fontSize: 'var(--fs-14)',
      gap: 'var(--sp-2)',
    },
    lg: {
      height: '44px',
      padding: '0 var(--sp-5)',
      fontSize: 'var(--fs-16)',
      gap: 'var(--sp-3)',
    },
  };

  // Variant styling
  const getVariantStyle = (v: ButtonVariant): React.CSSProperties => {
    switch (v) {
      case 'primary':
        return {
          backgroundColor: 'var(--color-accent)',
          color: 'var(--color-on-accent)',
          border: '1px solid transparent',
          fontWeight: 'var(--fw-medium)',
        };
      case 'secondary':
        return {
          backgroundColor: 'var(--color-surface-2)',
          color: 'var(--color-text)',
          border: '1px solid var(--color-ctrl-border)',
          fontWeight: 'var(--fw-medium)',
        };
      case 'ghost':
        return {
          backgroundColor: 'transparent',
          color: 'var(--color-text-2)',
          border: '1px solid transparent',
          fontWeight: 'var(--fw-regular)',
        };
      case 'icon':
        return {
          backgroundColor: 'var(--color-surface-2)',
          color: 'var(--color-text-2)',
          border: '1px solid var(--color-line)',
          width: '44px',
          height: '44px',
          padding: 0,
          justifyContent: 'center',
        };
    }
  };

  const baseStyle: React.CSSProperties = {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 'var(--r-ctrl)',
    fontFamily: "'Google Sans', ui-sans-serif, system-ui, sans-serif",
    lineHeight: 1,
    cursor: isDisabled ? 'not-allowed' : 'pointer',
    opacity: isDisabled ? 0.45 : 1,
    transition: 'background-color var(--t-fast) ease, border-color var(--t-fast) ease',
    textDecoration: 'none',
    userSelect: 'none',
    ...sizeStyles[size],
    ...getVariantStyle(variant),
    ...style,
  };

  return (
    <button
      disabled={isDisabled}
      className={`focus-ring btn-${variant} ${className}`}
      style={baseStyle}
      {...props}
    >
      {isLoading ? (
        <>
          <Loader2 style={{ width: 16, height: 16, animation: 'spin 1s linear infinite' }} />
          {children && <span>{children}</span>}
        </>
      ) : (
        <>
          {leftIcon && <span className="shrink-0 flex items-center">{leftIcon}</span>}
          {children && <span>{children}</span>}
          {rightIcon && <span className="shrink-0 flex items-center">{rightIcon}</span>}
        </>
      )}
    </button>
  );
};

export default Button;
