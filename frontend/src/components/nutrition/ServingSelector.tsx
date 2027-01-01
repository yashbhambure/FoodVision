'use client';

import React, { useState } from 'react';
import { Scale, Check, AlertCircle } from 'lucide-react';
import type { ServingAssumptions, ServingSize } from '@/types';

interface ServingSelectorProps {
  servingAssumptions: ServingAssumptions;
  currentServing: ServingSize;
  currentWeight: number;
  onSelectServing: (size: ServingSize, customWeight?: number) => void;
  isLoading?: boolean;
}

export const ServingSelector: React.FC<ServingSelectorProps> = ({
  servingAssumptions,
  currentServing,
  currentWeight,
  onSelectServing,
  isLoading = false,
}) => {
  const [customInput, setCustomInput] = useState<string>(
    currentServing === 'custom' ? String(currentWeight) : '150'
  );
  const [inputError, setInputError] = useState<string | null>(null);

  const tiers: { key: 'small' | 'medium' | 'large'; label: string; desc: string }[] = [
    { key: 'small', label: 'Small', desc: 'Light Portion' },
    { key: 'medium', label: 'Medium', desc: 'Standard Reference' },
    { key: 'large', label: 'Large', desc: 'Generous Portion' },
  ];

  const handleCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const val = parseFloat(customInput);
    if (isNaN(val) || val <= 0.0) {
      setInputError('Portion weight must be greater than 0g.');
      return;
    }
    if (val > 2000.0) {
      setInputError('Portion weight cannot exceed 2,000g.');
      return;
    }
    setInputError(null);
    onSelectServing('custom', val);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 text-xs font-mono text-[var(--color-text-2)] uppercase">
          <Scale className="h-4 w-4 text-[var(--accent-cyan)]" />
          <span>Serving Portion Selection</span>
        </div>
        <span className="text-xs font-mono text-[var(--color-text-3)]">
          Base: 1 {servingAssumptions.standard_unit} ({servingAssumptions.weights_g.medium}g reference)
        </span>
      </div>

      {/* Standard Serving Options Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        {tiers.map((tier) => {
          const weight = servingAssumptions.weights_g[tier.key];
          const isSelected = currentServing === tier.key;

          return (
            <button
              key={tier.key}
              type="button"
              disabled={isLoading}
              onClick={() => onSelectServing(tier.key)}
              className={`p-3 rounded-xl border text-left transition-all min-h-[56px] flex flex-col justify-between cursor-pointer ${
                isSelected
                  ? 'border-[var(--accent-cyan)] bg-[var(--accent-cyan-dim)] text-[var(--color-text)] shadow-sm'
                  : 'border-[var(--color-line)] bg-[var(--color-surface-2)] text-[var(--color-text-2)] hover:border-[var(--color-line-strong)] hover:text-[var(--color-text)]'
              } disabled:opacity-50`}
            >
              <div className="flex items-center justify-between w-full">
                <span className="text-xs font-semibold">{tier.label}</span>
                {isSelected && <Check className="h-3.5 w-3.5 text-[var(--accent-cyan)] shrink-0" />}
              </div>
              <div className="text-[11px] font-mono text-[var(--color-text-3)] mt-1">
                {weight}g
              </div>
            </button>
          );
        })}

        {/* Custom Portion Button */}
        <button
          type="button"
          disabled={isLoading}
          onClick={() => {
            const parsed = parseFloat(customInput);
            const val = !isNaN(parsed) && parsed > 0 && parsed <= 2000 ? parsed : 150;
            onSelectServing('custom', val);
          }}
          className={`p-3 rounded-xl border text-left transition-all min-h-[56px] flex flex-col justify-between cursor-pointer ${
            currentServing === 'custom'
              ? 'border-[var(--accent-cyan)] bg-[var(--accent-cyan-dim)] text-[var(--color-text)] shadow-sm'
              : 'border-[var(--color-line)] bg-[var(--color-surface-2)] text-[var(--color-text-2)] hover:border-[var(--color-line-strong)] hover:text-[var(--color-text)]'
          } disabled:opacity-50`}
        >
          <div className="flex items-center justify-between w-full">
            <span className="text-xs font-semibold">Custom</span>
            {currentServing === 'custom' && <Check className="h-3.5 w-3.5 text-[var(--accent-cyan)] shrink-0" />}
          </div>
          <div className="text-[11px] font-mono text-[var(--color-text-3)] mt-1">
            Exact Grams
          </div>
        </button>
      </div>

      {/* Custom Gram Input Panel (Active when Custom is selected) */}
      {currentServing === 'custom' && (
        <form
          onSubmit={handleCustomSubmit}
          className="p-3.5 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-1)] flex flex-col sm:flex-row items-stretch sm:items-center gap-3 transition-all"
        >
          <div className="flex-1 space-y-1">
            <label htmlFor="custom-gram-input" className="block text-xs font-mono text-[var(--color-text-2)]">
              Specify Custom Portion Weight (1g – 2,000g):
            </label>
            <div className="relative">
              <input
                id="custom-gram-input"
                type="number"
                min="1"
                max="2000"
                step="1"
                value={customInput}
                onChange={(e) => {
                  setCustomInput(e.target.value);
                  setInputError(null);
                }}
                placeholder="e.g. 150"
                className="w-full px-3 py-2 text-sm rounded-lg bg-[var(--color-surface-2)] border border-[var(--color-line)] text-[var(--color-text)] font-mono focus:outline-none focus:border-[var(--accent-cyan)] transition-colors min-h-[44px]"
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-mono text-[var(--color-text-3)]">
                grams
              </span>
            </div>
            {inputError && (
              <p className="text-[11px] text-rose-400 font-mono flex items-center gap-1 mt-1">
                <AlertCircle className="h-3 w-3 shrink-0" />
                <span>{inputError}</span>
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="inline-flex items-center justify-center gap-2 px-5 py-2 rounded-xl text-xs font-mono font-medium min-h-[44px] transition-all bg-[var(--accent-cyan-dim)] text-[var(--accent-cyan)] border border-[var(--accent-cyan)]/40 hover:bg-[var(--accent-cyan)] hover:text-[var(--color-on-accent)] cursor-pointer self-stretch sm:self-end disabled:opacity-50"
          >
            Apply Portion
          </button>
        </form>
      )}

      {/* Serving Basis Density Note */}
      {servingAssumptions.density_notes && (
        <p className="text-[11px] text-[var(--color-text-3)] font-mono italic">
          Note: {servingAssumptions.density_notes}
        </p>
      )}
    </div>
  );
};

