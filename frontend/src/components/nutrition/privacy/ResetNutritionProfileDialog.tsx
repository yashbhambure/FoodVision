'use client';

import React, { useState } from 'react';
import {
  X,
  RotateCcw,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Loader2,
} from 'lucide-react';

interface ResetNutritionProfileDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void>;
  isResetting?: boolean;
}

export const ResetNutritionProfileDialog: React.FC<ResetNutritionProfileDialogProps> = ({
  isOpen,
  onClose,
  onConfirm,
  isResetting = false,
}) => {
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleReset = async () => {
    setError(null);
    try {
      await onConfirm();
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Profile reset failed. Please try again.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reset-profile-title"
    >
      <div className="relative w-full max-w-lg rounded-2xl border border-amber-500/30 bg-[var(--color-surface-1)] p-6 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[var(--color-line)] pb-4">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-amber-500/10 text-amber-400 border border-amber-500/20">
              <RotateCcw className="h-5 w-5" />
            </div>
            <div>
              <h2 id="reset-profile-title" className="text-lg font-semibold text-[var(--color-text)]">
                Reset Nutrition Profile
              </h2>
              <p className="text-xs text-[var(--color-text-3)] font-mono">
                Restore default targets & dietary preferences
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isResetting}
            className="p-1.5 rounded-lg text-[var(--color-text-3)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-2)] transition-colors"
            aria-label="Close dialog"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {error && (
          <div className="p-3 rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-300 text-xs flex items-center gap-2 font-mono">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Warning Banner */}
        <div className="p-4 rounded-xl border border-amber-500/30 bg-amber-500/10 text-amber-200 text-xs space-y-2">
          <div className="flex items-center gap-2 font-semibold text-amber-300">
            <AlertTriangle className="h-4 w-4" />
            <span>Profile Defaults Will Be Restored</span>
          </div>
          <p className="leading-relaxed">
            This action will reset your personal nutrition targets, biological attributes, dietary restrictions, preferred categories, and nutrition goals back to baseline defaults.
          </p>
        </div>

        {/* Impact List: Reset vs Preserved */}
        <div className="space-y-3 text-xs">
          <div className="space-y-1.5 rounded-xl bg-[var(--color-surface-2)] p-3.5 border border-[var(--color-line)]">
            <span className="text-[11px] font-semibold text-rose-400 flex items-center gap-1.5 font-mono">
              <XCircle className="h-3.5 w-3.5" />
              WHAT WILL BE RESET:
            </span>
            <ul className="list-disc list-inside space-y-1 text-[var(--color-text-2)] text-[11px] font-mono pl-1">
              <li>Calorie target restored to 2,000 kcal (macros: 100g P, 250g C, 65g F)</li>
              <li>Dietary restrictions and excluded ingredients cleared</li>
              <li>Preferred meal categories and nutrition goals cleared</li>
              <li>Height, weight, age, sex, and activity level cleared</li>
              <li>Medical disclaimer status reset to unacknowledged</li>
            </ul>
          </div>

          <div className="space-y-1.5 rounded-xl bg-[var(--color-surface-2)] p-3.5 border border-[var(--color-line)]">
            <span className="text-[11px] font-semibold text-emerald-400 flex items-center gap-1.5 font-mono">
              <CheckCircle2 className="h-3.5 w-3.5" />
              WHAT WILL BE PRESERVED:
            </span>
            <ul className="list-disc list-inside space-y-1 text-[var(--color-text-2)] text-[11px] font-mono pl-1">
              <li>All consumed meal history logs and nutrition records</li>
              <li>All saved meal plans and recipes</li>
              <li>Calculated meal history analytics and trends</li>
            </ul>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            disabled={isResetting}
            className="px-4 py-2 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] text-xs font-semibold text-[var(--color-text-2)] hover:text-[var(--color-text)] hover:border-[var(--color-line-strong)] transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleReset}
            disabled={isResetting}
            className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold transition-colors flex items-center gap-2 shadow-sm disabled:opacity-50"
          >
            {isResetting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Resetting Profile...</span>
              </>
            ) : (
              <>
                <RotateCcw className="h-4 w-4" />
                <span>Reset Profile Settings</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

