import React from 'react';

interface WordmarkProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg';
  showSubtitle?: boolean;
}

export const KernelMark: React.FC<{ size?: number; className?: string }> = ({
  size = 22,
  className = '',
}) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 ${className}`}
      aria-hidden="true"
    >
      <rect x="2" y="2" width="5.5" height="5.5" rx="1.5" fill="currentColor" opacity="0.3" />
      <rect x="9.25" y="2" width="5.5" height="5.5" rx="1.5" fill="currentColor" opacity="0.45" />
      <rect x="16.5" y="2" width="5.5" height="5.5" rx="1.5" fill="currentColor" opacity="0.3" />

      <rect x="2" y="9.25" width="5.5" height="5.5" rx="1.5" fill="currentColor" opacity="0.45" />
      {/* Central active compute kernel */}
      <rect x="9.25" y="9.25" width="5.5" height="5.5" rx="1.5" fill="var(--color-accent)" />
      <rect x="16.5" y="9.25" width="5.5" height="5.5" rx="1.5" fill="currentColor" opacity="0.45" />

      <rect x="2" y="16.5" width="5.5" height="5.5" rx="1.5" fill="currentColor" opacity="0.3" />
      <rect x="9.25" y="16.5" width="5.5" height="5.5" rx="1.5" fill="currentColor" opacity="0.45" />
      <rect x="16.5" y="16.5" width="5.5" height="5.5" rx="1.5" fill="currentColor" opacity="0.3" />
    </svg>
  );
};

export const Wordmark: React.FC<WordmarkProps> = ({
  className = '',
  size = 'md',
  showSubtitle: _showSubtitle = true,
}) => {
  const iconSize = size === 'sm' ? 18 : size === 'lg' ? 26 : 22;
  const textSize = size === 'sm' ? 'var(--fs-14)' : size === 'lg' ? 'var(--fs-20)' : 'var(--fs-16)';

  return (
    <div
      className={`inline-flex items-center gap-3 select-none ${className}`}
      style={{ color: 'var(--color-text)' }}
    >
      <div
        className="flex items-center justify-center shrink-0"
        style={{
          width: iconSize + 12,
          height: iconSize + 12,
          borderRadius: 'var(--r-ctrl)',
          backgroundColor: 'var(--color-surface-2)',
          border: '1px solid var(--color-line)',
        }}
      >
        <KernelMark size={iconSize} />
      </div>

      <div className="flex flex-col text-left">
        <span
          style={{
            fontFamily: "'Google Sans', ui-sans-serif, system-ui, sans-serif",
            fontWeight: 600,
            fontSize: textSize,
            letterSpacing: '-0.02em',
            lineHeight: 1.2,
            color: 'var(--color-text)',
          }}
        >
          FoodVision
        </span>
      </div>
    </div>
  );
};

export default Wordmark;
