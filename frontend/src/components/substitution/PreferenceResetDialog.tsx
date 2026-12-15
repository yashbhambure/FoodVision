'use client';

import React, { useEffect, useRef } from 'react';
import { AlertTriangle, RotateCcw, X } from 'lucide-react';

interface PreferenceResetDialogProps {
  isOpen: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const PreferenceResetDialog: React.FC<PreferenceResetDialogProps> = ({
  isOpen,
  onConfirm,
  onCancel,
}) => {
  const cancelButtonRef = useRef<HTMLButtonElement>(null);
  const prevActiveElementRef = useRef<HTMLElement | null>(null);

  // Focus cancel button on open, restore focus on close, & trap Escape key
  useEffect(() => {
    if (!isOpen) return;

    prevActiveElementRef.current = document.activeElement as HTMLElement | null;

    setTimeout(() => {
      cancelButtonRef.current?.focus();
    }, 50);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCancel();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      prevActiveElementRef.current?.focus();
    };
  }, [isOpen, onCancel]);

  if (!isOpen) return null;

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="reset-dialog-title"
      aria-describedby="reset-dialog-description"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div className="relative w-full max-w-md p-6 rounded-2xl bg-[var(--color-surface-1)] border border-rose-500/40 shadow-2xl space-y-4">
        {/* Header with Warning Icon */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-rose-500/20 text-rose-300 border border-rose-500/30">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div>
              <h3
                id="reset-dialog-title"
                className="text-base font-bold text-[var(--color-text)]"
              >
                Reset Stored Preferences?
              </h3>
              <p className="text-xs font-mono text-[var(--color-text-3)]">
                Local Storage Sanitization
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close dialog"
            className="min-h-[44px] min-w-[44px] p-2.5 rounded-xl text-[var(--color-text-3)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-2)] transition-colors cursor-pointer flex items-center justify-center"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Description */}
        <p
          id="reset-dialog-description"
          className="text-xs text-[var(--color-text-2)] leading-relaxed"
        >
          This will permanently clear all your saved food preferences from your browser&apos;s local storage, including:
        </p>

        <ul className="text-xs font-mono text-[var(--color-text-3)] space-y-1 list-disc list-inside bg-[var(--color-surface-2)] p-3 rounded-lg border border-[var(--color-line)]">
          <li>Preferred food categories</li>
          <li>Preferred culinary traditions</li>
          <li>All candidate dish exclusions</li>
        </ul>

        <p className="text-[11px] font-mono text-amber-300/90">
          Subsequent recommendation requests will revert to neutral baseline scoring (P = 0.70). This action cannot be undone.
        </p>

        {/* Action Buttons */}
        <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[var(--color-line)]">
          <button
            ref={cancelButtonRef}
            type="button"
            onClick={onCancel}
            className="px-4 py-2 rounded-xl text-xs font-mono font-medium border border-[var(--color-line)] bg-[var(--color-surface-2)] text-[var(--color-text)] hover:bg-[var(--color-surface-3)] transition-colors cursor-pointer min-h-[44px] flex items-center justify-center"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-mono font-bold bg-rose-500/25 text-rose-300 border border-rose-500/50 hover:bg-rose-500/35 transition-colors cursor-pointer shadow-[0_0_12px_rgba(244,63,94,0.25)] min-h-[44px] flex items-center justify-center"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset All Preferences</span>
          </button>
        </div>
      </div>
    </div>
  );
};

