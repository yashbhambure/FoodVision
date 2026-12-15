'use client';

import React from 'react';
import { Globe, Check, X } from 'lucide-react';

interface PreferredCuisinesSelectorProps {
  cuisines: string[];
  selected: string[];
  onToggle: (cuisine: string) => void;
  onClear: () => void;
  disabled?: boolean;
}

export const PreferredCuisinesSelector: React.FC<PreferredCuisinesSelectorProps> = ({
  cuisines,
  selected,
  onToggle,
  onClear,
  disabled = false,
}) => {
  const selectedSet = new Set(selected);

  return (
    <div className="space-y-3">
      {/* Header with Title and Clear Action */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <Globe className="h-4 w-4 text-cyan-400 shrink-0" />
          <h4 className="text-xs font-mono font-semibold tracking-wider text-[var(--color-text)] uppercase">
            Preferred Cuisines &amp; Traditions
          </h4>
          <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-cyan-500/15 border border-cyan-500/30 text-cyan-300">
            {selected.length} / {cuisines.length}
          </span>
        </div>

        {selected.length > 0 && (
          <button
            type="button"
            onClick={onClear}
            disabled={disabled}
            className="text-[11px] font-mono text-cyan-400 hover:text-cyan-300 hover:underline cursor-pointer disabled:opacity-50"
          >
            Clear Cuisines
          </button>
        )}
      </div>

      <p className="text-xs text-[var(--color-text-2)]">
        Select culinary cultures you enjoy. Alternative dishes matching your preferred cuisines receive higher ranking affinity in recommendation scoring.
      </p>

      {/* Cuisines Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
        {cuisines.map((cuisine) => {
          const isSelected = selectedSet.has(cuisine);
          return (
            <button
              key={cuisine}
              type="button"
              onClick={() => onToggle(cuisine)}
              disabled={disabled}
              aria-pressed={isSelected}
              className={`p-2.5 rounded-xl border text-center transition-all text-xs font-mono flex items-center justify-between gap-1.5 cursor-pointer min-h-[44px] ${isSelected
                  ? 'border-cyan-500/60 bg-cyan-500/20 text-cyan-200 shadow-[0_0_10px_rgba(6,182,212,0.15)] font-semibold'
                  : 'border-[var(--color-line)] bg-[var(--color-surface-1)] text-[var(--color-text-2)] hover:border-[var(--color-line-strong)] hover:text-[var(--color-text)]'
                } disabled:opacity-50`}
            >
              <span className="truncate">{cuisine}</span>
              <span
                className={`w-3.5 h-3.5 rounded-md flex items-center justify-center shrink-0 border transition-colors ${isSelected
                    ? 'bg-cyan-500 border-cyan-400 text-black'
                    : 'border-[var(--color-line)] bg-[var(--color-surface-2)]'
                  }`}
              >
                {isSelected && <Check className="h-2.5 w-2.5 stroke-[3]" />}
              </span>
            </button>
          );
        })}
      </div>

      {/* Selected Items Chips / Empty State */}
      {selected.length === 0 ? (
        <div className="p-3 rounded-lg bg-[var(--color-surface-2)] border border-dashed border-[var(--color-line)] text-center text-xs font-mono text-[var(--color-text-3)]">
          No cuisine preferences active. All cuisines are weighted neutrally.
        </div>
      ) : (
        <div className="flex items-center gap-1.5 flex-wrap pt-1">
          <span className="text-[11px] font-mono text-[var(--color-text-3)] mr-1">
            Active:
          </span>
          {selected.map((cui) => (
            <span
              key={cui}
              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-mono bg-cyan-500/20 text-cyan-200 border border-cyan-500/40"
            >
              <span>{cui}</span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggle(cui);
                }}
                disabled={disabled}
                aria-label={`Remove cuisine preference ${cui}`}
                className="hover:text-white cursor-pointer ml-0.5 min-h-[28px] min-w-[28px] p-1 inline-flex items-center justify-center rounded-full hover:bg-white/10"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
};

