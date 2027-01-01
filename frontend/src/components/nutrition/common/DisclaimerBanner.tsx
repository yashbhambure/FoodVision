'use client';

import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, ShieldCheck } from 'lucide-react';
import { acknowledgeDisclaimer } from '@/services/nutritionApi';

interface DisclaimerBannerProps {
  isAcknowledged: boolean;
  onAcknowledged?: () => void;
  className?: string;
  collapsible?: boolean;
}

export const DisclaimerBanner: React.FC<DisclaimerBannerProps> = ({
  isAcknowledged,
  onAcknowledged,
  className = '',

}) => {
  const [acknowledged, setAcknowledged] = useState(isAcknowledged);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleAcknowledge = async () => {
    try {
      setLoading(true);
      setError(null);
      await acknowledgeDisclaimer();
      setAcknowledged(true);
      if (onAcknowledged) {
        onAcknowledged();
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to acknowledge disclaimer.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      role="region"
      aria-label="Nutrition & Dietary Advisory Disclaimer"
      className={`rounded-2xl border p-4 sm:p-5 transition-all ${
        acknowledged
          ? 'border-[var(--color-line)] bg-[var(--color-surface-1)] text-[var(--color-text-2)]'
          : 'border-amber-500/40 bg-amber-500/5 text-[var(--color-text)] shadow-lg shadow-amber-500/5'
      } ${className}`}
    >
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3">
          <div
            className={`mt-0.5 shrink-0 rounded-xl p-2 ${
              acknowledged
                ? 'bg-[var(--color-surface-2)] text-emerald-400'
                : 'bg-amber-500/20 text-amber-400'
            }`}
          >
            {acknowledged ? <ShieldCheck className="w-5 h-5" /> : <AlertCircle className="w-5 h-5" />}
          </div>
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-sm text-[var(--color-text)]">
                Scientific &amp; Nutritional Advisory
              </span>
              {acknowledged && (
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/12 px-2 py-0.5 text-xs font-medium text-emerald-800 dark:text-emerald-300 whitespace-nowrap">
                  <CheckCircle2 className="w-3 h-3" /> Acknowledged
                </span>
              )}
            </div>
            <p className="text-xs sm:text-sm text-[var(--color-text-2)] leading-relaxed">
              Nutritional values are calculated from standard culinary reference portions and verified laboratory
              assays. Optical classification identifies dish category only and cannot weigh food, measure dissolved
              sodium, or assess hidden oils. FoodVision AI does not provide medical dietary advice or clinical diagnosis.
            </p>
            {error && <p className="text-xs text-rose-400 font-medium">{error}</p>}
          </div>
        </div>

        {!acknowledged && (
          <div className="shrink-0 w-full sm:w-auto">
            <button
              type="button"
              disabled={loading}
              onClick={handleAcknowledge}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold tracking-wide bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 shadow-md shadow-amber-500/20 transition-all focus:outline-hidden focus:ring-2 focus:ring-amber-400 disabled:opacity-50 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              {loading ? 'Acknowledging...' : 'Acknowledge Advisory'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

