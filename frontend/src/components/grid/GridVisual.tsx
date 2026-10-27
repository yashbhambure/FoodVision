'use client';

import React from 'react';

interface GridVisualProps {
  className?: string;
}

export const HeroGrid: React.FC<GridVisualProps> = ({ className = '' }) => {
  return (
    <div
      aria-hidden="true"
      className={`absolute inset-0 overflow-hidden pointer-events-none select-none ${className}`}
    >
      <div
        className="absolute inset-0 opacity-20"
        style={{
          backgroundImage: `linear-gradient(to right, var(--color-line) 1px, transparent 1px),
                            linear-gradient(to bottom, var(--color-line) 1px, transparent 1px)`,
          backgroundSize: '36px 36px',
        }}
      />
      <div
        className="absolute inset-0"
        style={{
          background: 'radial-gradient(circle at 50% 30%, rgba(0, 240, 255, 0.08) 0%, transparent 70%)',
        }}
      />
    </div>
  );
};

export const WorkspaceGrid: React.FC<GridVisualProps> = ({ className = '' }) => {
  return (
    <div
      aria-hidden="true"
      className={`absolute inset-0 overflow-hidden pointer-events-none select-none ${className}`}
    >
      <div
        className="absolute inset-0 opacity-15"
        style={{
          backgroundImage: `linear-gradient(to right, var(--color-line) 1px, transparent 1px),
                            linear-gradient(to bottom, var(--color-line) 1px, transparent 1px)`,
          backgroundSize: '24px 24px',
        }}
      />
    </div>
  );
};
