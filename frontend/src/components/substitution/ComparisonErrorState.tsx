'use client';

import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface ComparisonErrorStateProps {
  error: string;
  onRetry?: () => void;
  onClose?: () => void;
}

export const ComparisonErrorState: React.FC<ComparisonErrorStateProps> = ({
  error,
  onRetry,
  onClose,
}) => {
  return (
    <div
      role="alert"
      className="p-6 rounded-2xl border border-rose-500/40 bg-rose-500/5 space-y-4"
    >
      <div className="flex items-center gap-2.5 text-rose-400 font-mono text-xs font-semibold">
        <AlertTriangle className="h-5 w-5 shrink-0" />
        <span>NUTRITIONAL COMPARISON FAILED</span>
      </div>
      <p className="text-xs text-[var(--color-text-2)] leading-relaxed">{error}</p>
      <div className="flex items-center gap-3 pt-1">
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-mono font-medium min-h-[44px] bg-rose-500/20 text-rose-300 border border-rose-500/30 hover:bg-rose-500/30 transition-colors cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Retry Comparison</span>
          </button>
        )}
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-mono text-[var(--color-text-3)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-2)] transition-colors cursor-pointer"
          >
            Close
          </button>
        )}
      </div>
    </div>
  );
};

