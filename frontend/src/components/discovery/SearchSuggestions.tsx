'use client';

import React from 'react';
import { Sparkles, Utensils, Tag } from 'lucide-react';
import type { SearchSuggestionItem } from '@/types/discovery';

interface SearchSuggestionsProps {
  suggestions: SearchSuggestionItem[];
  selectedIndex: number;
  onSelectSuggestion: (text: string) => void;
  isOpen: boolean;
}

export const SearchSuggestions: React.FC<SearchSuggestionsProps> = ({
  suggestions,
  selectedIndex,
  onSelectSuggestion,
  isOpen,
}) => {
  if (!isOpen || suggestions.length === 0) return null;

  return (
    <div
      role="listbox"
      aria-label="Search suggestions"
      className="absolute top-full left-0 right-0 z-40 mt-1.5 overflow-hidden rounded-2xl border border-[var(--card-border)] bg-[var(--color-surface-1)] shadow-xl"
    >
      <div className="p-2 border-b border-[var(--card-border)] text-[10px] font-mono uppercase tracking-wider text-[var(--color-text-3)] flex items-center gap-1.5">
        <Sparkles className="w-3 h-3 text-[var(--accent-cyan)]" />
        <span>Matching catalog suggestions</span>
      </div>

      <div className="max-h-60 overflow-y-auto p-1 divide-y divide-[var(--card-border)]">
        {suggestions.map((item, idx) => {
          const isSelected = idx === selectedIndex;
          const isDish = item.suggestion_type === 'dish';

          return (
            <button
              key={`${item.suggestion_type}-${item.text}-${idx}`}
              type="button"
              role="option"
              aria-selected={isSelected}
              onClick={() => onSelectSuggestion(item.text)}
              className={`min-h-[44px] w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-left text-xs font-mono transition-all cursor-pointer ${
                isSelected
                  ? 'bg-[var(--accent-cyan-dim)] text-[var(--color-text-accent)] border border-[var(--accent-cyan)]/40'
                  : 'text-[var(--color-text-2)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-2)]'
              }`}
            >
              <div className="flex items-center gap-2.5 truncate">
                {isDish ? (
                  <Utensils className="w-3.5 h-3.5 text-[var(--accent-cyan)] shrink-0" />
                ) : (
                  <Tag className="w-3.5 h-3.5 text-[var(--accent-purple)] shrink-0" />
                )}
                <span className="truncate font-medium">{item.text}</span>
              </div>

              <span className="text-[10px] px-2 py-0.5 rounded-md bg-[var(--color-surface-2)] text-[var(--color-text-3)] shrink-0 capitalize">
                {item.suggestion_type}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

