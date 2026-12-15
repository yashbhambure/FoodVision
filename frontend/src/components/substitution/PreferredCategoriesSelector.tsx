'use client';

import React from 'react';
import { Layers, Check, X } from 'lucide-react';

interface PreferredCategoriesSelectorProps {
  categories: string[];
  selected: string[];
  onToggle: (category: string) => void;
  onClear: () => void;
  disabled?: boolean;
}

export const PreferredCategoriesSelector: React.FC<PreferredCategoriesSelectorProps> = ({
  categories,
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
          <Layers className="h-4 w-4 text-purple-400 shrink-0" />
          <h4 className="text-xs font-mono font-semibold tracking-wider text-[var(--color-text)] uppercase">
            Preferred Food Categories
          </h4>
          <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-purple-500/15 border border-purple-500/30 text-purple-300">
            {selected.length} / {categories.length}
          </span>
        </div>

        {selected.length > 0 && (
          <button
            type="button"
            onClick={onClear}
            disabled={disabled}
            className="text-[11px] font-mono text-purple-400 hover:text-purple-300 hover:underline cursor-pointer disabled:opacity-50"
          >
            Clear Categories
          </button>
        )}
      </div>

      <p className="text-xs text-[var(--color-text-2)]">
        Select dish categories you prefer. Candidates belonging to these categories receive a higher personal preference score ($P$) during recommendation ranking.
      </p>

      {/* Categories Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
        {categories.map((category) => {
          const isSelected = selectedSet.has(category);
          return (
            <button
              key={category}
              type="button"
              onClick={() => onToggle(category)}
              disabled={disabled}
              aria-pressed={isSelected}
              className={`p-2.5 rounded-xl border text-left transition-all text-xs font-mono flex items-center justify-between gap-2 cursor-pointer min-h-[44px] ${isSelected
                  ? 'border-purple-500/60 bg-purple-500/20 text-purple-200 shadow-[0_0_10px_rgba(168,85,247,0.15)] font-semibold'
                  : 'border-[var(--color-line)] bg-[var(--color-surface-1)] text-[var(--color-text-2)] hover:border-[var(--color-line-strong)] hover:text-[var(--color-text)]'
                } disabled:opacity-50`}
            >
              <span className="truncate">{category}</span>
              <span
                className={`w-4 h-4 rounded-md flex items-center justify-center shrink-0 border transition-colors ${isSelected
                    ? 'bg-purple-500 border-purple-400 text-white'
                    : 'border-[var(--color-line)] bg-[var(--color-surface-2)]'
                  }`}
              >
                {isSelected && <Check className="h-3 w-3 stroke-[3]" />}
              </span>
            </button>
          );
        })}
      </div>

      {/* Selected Items Chips / Empty State */}
      {selected.length === 0 ? (
        <div className="p-3 rounded-lg bg-[var(--color-surface-2)] border border-dashed border-[var(--color-line)] text-center text-xs font-mono text-[var(--color-text-3)]">
          No category preferences active. All categories are weighted neutrally.
        </div>
      ) : (
        <div className="flex items-center gap-1.5 flex-wrap pt-1">
          <span className="text-[11px] font-mono text-[var(--color-text-3)] mr-1">
            Active:
          </span>
          {selected.map((cat) => (
            <span
              key={cat}
              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-mono bg-purple-500/20 text-purple-200 border border-purple-500/40"
            >
              <span>{cat}</span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggle(cat);
                }}
                disabled={disabled}
                aria-label={`Remove category preference ${cat}`}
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

