'use client';

import React, { useState } from 'react';
import {
  X,
  Trash2,
  AlertOctagon,
  Download,
  AlertCircle,
  Loader2,
  ShieldAlert,
} from 'lucide-react';

interface DeleteAllUserDataDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (confirmationPhrase: string) => Promise<void>;
  onExportBeforeDelete?: () => void;
  isDeleting?: boolean;
}

const REQUIRED_PHRASE = 'DELETE MY FOODVISION DATA';

export const DeleteAllUserDataDialog: React.FC<DeleteAllUserDataDialogProps> = ({
  isOpen,
  onClose,
  onConfirm,
  onExportBeforeDelete,
  isDeleting = false,
}) => {
  const [typedPhrase, setTypedPhrase] = useState('');
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const isConfirmed = typedPhrase.trim() === REQUIRED_PHRASE;

  const handleDelete = async () => {
    if (!isConfirmed) {
      setError(`You must type exactly "${REQUIRED_PHRASE}" to confirm.`);
      return;
    }
    setError(null);
    try {
      await onConfirm(typedPhrase.trim());
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Deletion failed. Please try again.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xs animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-all-data-title"
    >
      <div className="relative w-full max-w-lg rounded-2xl border border-rose-500/40 bg-[var(--color-surface-1)] p-6 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[var(--color-line)] pb-4">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-rose-500/15 text-rose-400 border border-rose-500/30">
              <AlertOctagon className="h-5 w-5" />
            </div>
            <div>
              <h2 id="delete-all-data-title" className="text-lg font-semibold text-rose-400">
                Delete All Personal Nutrition Data
              </h2>
              <p className="text-xs text-[var(--color-text-3)] font-mono">
                Irreversible local database purge
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isDeleting}
            className="p-1.5 rounded-lg text-[var(--color-text-3)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-2)] transition-colors"
            aria-label="Close dialog"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {error && (
          <div className="p-3 rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-300 text-xs flex items-center gap-2 font-mono">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Danger Warning Box */}
        <div className="p-4 rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-200 text-xs space-y-2">
          <div className="flex items-center gap-2 font-semibold text-rose-400">
            <ShieldAlert className="h-4 w-4" />
            <span>Permanent & Irreversible Action</span>
          </div>
          <p className="leading-relaxed">
            This action will permanently delete all your logged meal records, saved meal plans, personalized targets, and dietary constraints from your local SQLite database.
          </p>
        </div>

        {/* What Will Be Deleted & Retained */}
        <div className="space-y-3 text-xs rounded-xl bg-[var(--color-surface-2)] p-4 border border-[var(--color-line)] font-mono">
          <div>
            <span className="text-[11px] font-semibold text-rose-400 block mb-1">
              PERMANENTLY DELETED:
            </span>
            <ul className="list-disc list-inside space-y-1 text-rose-300 text-[11px]">
              <li>All logged meals and consumed nutrition history entries</li>
              <li>All saved meal plans, slot configurations, and dish assignments</li>
            </ul>
          </div>
          <div className="border-t border-[var(--color-line)] pt-2">
            <span className="text-[11px] font-semibold text-amber-400 block mb-1">
              PROFILE ROW RETAINED &amp; RESET TO BASELINE:
            </span>
            <ul className="list-disc list-inside space-y-1 text-[var(--color-text-3)] text-[11px]">
              <li>Default profile row is retained but restored to baseline targets (2,000 kcal, 100g P, 250g C, 65g F)</li>
              <li>Dietary preferences, restrictions, and goals cleared</li>
              <li>Medical disclaimer status reset to unacknowledged</li>
            </ul>
          </div>
        </div>

        {/* Pre-deletion export suggestion */}
        {onExportBeforeDelete && (
          <div className="flex items-center justify-between p-3 rounded-xl bg-cyan-500/10 border border-cyan-500/20 text-xs">
            <div className="text-cyan-300">
              <span className="font-semibold block">Want a backup first?</span>
              <span className="text-[11px] text-[var(--color-text-3)]">Download your data before proceeding with deletion.</span>
            </div>
            <button
              type="button"
              onClick={onExportBeforeDelete}
              className="px-3 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 border border-cyan-500/40 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export JSON</span>
            </button>
          </div>
        )}

        {/* High Friction Confirmation Input */}
        <div className="space-y-2">
          <label htmlFor="confirm-phrase-input" className="block text-xs font-medium text-[var(--color-text-2)] font-mono">
            Type <span className="font-bold text-rose-400 select-all">{REQUIRED_PHRASE}</span> below to confirm:
          </label>
          <input
            id="confirm-phrase-input"
            type="text"
            value={typedPhrase}
            onChange={(e) => setTypedPhrase(e.target.value)}
            disabled={isDeleting}
            placeholder={REQUIRED_PHRASE}
            autoComplete="off"
            spellCheck="false"
            className="w-full rounded-xl border border-[var(--color-line-strong)] bg-[var(--color-surface-2)] px-3.5 py-2.5 text-xs font-mono text-[var(--color-text)] placeholder-[var(--color-text-3)] focus:border-rose-500 focus:outline-hidden"
          />
        </div>

        {/* Actions */}
        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            disabled={isDeleting}
            className="px-4 py-2 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] text-xs font-semibold text-[var(--color-text-2)] hover:text-[var(--color-text)] hover:border-[var(--color-line-strong)] transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleDelete}
            disabled={!isConfirmed || isDeleting}
            className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold transition-colors flex items-center gap-2 shadow-sm disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            {isDeleting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Deleting Data...</span>
              </>
            ) : (
              <>
                <Trash2 className="h-4 w-4" />
                <span>Permanently Delete All Data</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

