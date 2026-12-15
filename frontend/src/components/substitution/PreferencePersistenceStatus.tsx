'use client';

import React from 'react';
import { CheckCircle2, Info, AlertTriangle, AlertCircle, RotateCcw } from 'lucide-react';

export type PersistenceStatus =
  | 'idle'
  | 'saved'
  | 'loaded'
  | 'reset'
  | 'storage_unavailable'
  | 'invalid_schema';

interface PreferencePersistenceStatusProps {
  status: PersistenceStatus;
  hasUnsavedChanges?: boolean;
}

export const PreferencePersistenceStatus: React.FC<PreferencePersistenceStatusProps> = ({
  status,
  hasUnsavedChanges = false,
}) => {
  if (status === 'idle' && !hasUnsavedChanges) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="inline-flex items-center gap-1.5 text-xs font-mono text-[var(--color-text-3)]"
      >
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500/60" />
        <span>Synchronized with local storage</span>
      </div>
    );
  }

  if (hasUnsavedChanges) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-mono bg-amber-500/10 text-amber-300 border border-amber-500/30"
      >
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
        <span>Unsaved changes pending</span>
      </div>
    );
  }

  switch (status) {
    case 'saved':
      return (
        <div
          role="status"
          aria-live="polite"
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-mono bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
        >
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
          <span>Preferences saved to browser storage</span>
        </div>
      );

    case 'loaded':
      return (
        <div
          role="status"
          aria-live="polite"
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-mono bg-cyan-500/10 text-cyan-300 border border-cyan-500/30"
        >
          <Info className="h-3.5 w-3.5 shrink-0" />
          <span>Preferences loaded from storage</span>
        </div>
      );

    case 'reset':
      return (
        <div
          role="status"
          aria-live="polite"
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-mono bg-purple-500/15 text-purple-300 border border-purple-500/30"
        >
          <RotateCcw className="h-3.5 w-3.5 shrink-0" />
          <span>Preferences reset to defaults</span>
        </div>
      );

    case 'storage_unavailable':
      return (
        <div
          role="status"
          aria-live="polite"
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-mono bg-rose-500/15 text-rose-300 border border-rose-500/30"
        >
          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          <span>Local storage unavailable (session only)</span>
        </div>
      );

    case 'invalid_schema':
      return (
        <div
          role="status"
          aria-live="polite"
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-mono bg-amber-500/15 text-amber-300 border border-amber-500/30"
        >
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
          <span>Corrupted preferences safely reset</span>
        </div>
      );

    default:
      return null;
  }
};

