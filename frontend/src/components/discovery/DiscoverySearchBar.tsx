'use client';

import React, { useEffect, useRef, useState } from 'react';
import { History, Search, X } from 'lucide-react';
import { fetchSearchSuggestions } from '@/services/discoveryApi';
import {
  addRecentSearch,
  getRecentSearches,
  clearRecentSearches,
} from '@/services/discoveryPreferences';
import type { SearchSuggestionItem } from '@/types/discovery';
import { SearchSuggestions } from './SearchSuggestions';

interface DiscoverySearchBarProps {
  value: string;
  onChange: (query: string) => void;
  onSearchSubmit?: (query: string) => void;
  placeholder?: string;
  className?: string;
}

export const DiscoverySearchBar: React.FC<DiscoverySearchBarProps> = ({
  value,
  onChange,
  onSearchSubmit,
  placeholder = 'Search 160 dishes by name, aliases, ingredients, or tags...',
  className = '',
}) => {
  const [suggestions, setSuggestions] = useState<SearchSuggestionItem[]>([]);
  const [isFocused, setIsFocused] = useState<boolean>(false);
  const [selectedIndex, setSelectedIndex] = useState<number>(-1);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  // Load recent searches on mount / focus
  useEffect(() => {
    setRecentSearches(getRecentSearches());
  }, [isFocused]);

  // Fetch suggestions with debouncing
  useEffect(() => {
    if (!value || value.trim().length < 2) {
      setSuggestions([]);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => {
      fetchSearchSuggestions(value.trim(), 8, controller.signal)
        .then((res) => setSuggestions(res.suggestions))
        .catch(() => setSuggestions([]));
    }, 200);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [value]);

  // Handle outside click dismissal
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsFocused(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const handleSelectTerm = (term: string) => {
    onChange(term);
    addRecentSearch(term);
    setRecentSearches(getRecentSearches());
    setIsFocused(false);
    setSuggestions([]);
    if (onSearchSubmit) {
      onSearchSubmit(term);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (suggestions.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((prev) => (prev + 1) % suggestions.length);
        return;
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((prev) => (prev - 1 + suggestions.length) % suggestions.length);
        return;
      } else if (e.key === 'Enter') {
        if (selectedIndex >= 0 && selectedIndex < suggestions.length) {
          e.preventDefault();
          handleSelectTerm(suggestions[selectedIndex].text);
          return;
        }
      }
    }

    if (e.key === 'Enter') {
      if (value.trim()) {
        addRecentSearch(value.trim());
        setRecentSearches(getRecentSearches());
        setIsFocused(false);
        if (onSearchSubmit) {
          onSearchSubmit(value.trim());
        }
      }
    } else if (e.key === 'Escape') {
      setIsFocused(false);
      inputRef.current?.blur();
    }
  };

  const showRecent = isFocused && !value.trim() && recentSearches.length > 0;
  const showSuggestions = isFocused && Boolean(value.trim()) && suggestions.length > 0;

  return (
    <div ref={containerRef} className={`relative w-full ${className}`}>
      {/* Search Input Container */}
      <div className="relative flex items-center">
        <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4 text-[var(--color-text-3)]">
          <Search className="w-5 h-5 text-[var(--accent-cyan)]" />
        </div>

        <input
          ref={inputRef}
          type="text"
          value={value}
          onChange={(e) => {
            onChange(e.target.value);
            setSelectedIndex(-1);
          }}
          onFocus={() => setIsFocused(true)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          aria-label="Search dishes across reference catalog"
          className="min-h-[48px] w-full rounded-2xl border border-[var(--card-border)] bg-[var(--color-surface-1)] pl-12 pr-12 text-sm text-[var(--color-text)] placeholder-[var(--color-text-3)] shadow-xs focus:border-[var(--accent-cyan)] focus:outline-hidden focus:ring-2 focus:ring-[var(--accent-cyan)]/20 transition-all font-mono"
        />

        {value && (
          <button
            type="button"
            onClick={() => {
              onChange('');
              setSuggestions([]);
              inputRef.current?.focus();
            }}
            aria-label="Clear search input"
            className="absolute inset-y-0 right-0 min-h-[44px] min-w-[44px] flex items-center justify-center text-[var(--color-text-3)] hover:text-[var(--color-text)] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Autocomplete Suggestions Popup */}
      <SearchSuggestions
        suggestions={suggestions}
        selectedIndex={selectedIndex}
        onSelectSuggestion={handleSelectTerm}
        isOpen={showSuggestions}
      />

      {/* Recent Searches Dropdown when Input is Empty */}
      {showRecent && (
        <div
          role="region"
          aria-label="Recent searches"
          className="absolute top-full left-0 right-0 z-40 mt-1.5 overflow-hidden rounded-2xl border border-[var(--card-border)] bg-[var(--color-surface-1)] p-3 shadow-xl space-y-2"
        >
          <div className="flex items-center justify-between border-b border-[var(--card-border)] pb-2 text-[11px] font-mono text-[var(--color-text-3)]">
            <div className="flex items-center gap-1.5 font-semibold uppercase tracking-wider">
              <History className="w-3.5 h-3.5 text-[var(--accent-cyan)]" />
              <span>Recent Searches</span>
            </div>
            <button
              type="button"
              onClick={() => {
                clearRecentSearches();
                setRecentSearches([]);
              }}
              className="text-rose-400 hover:underline cursor-pointer"
            >
              Clear History
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5 pt-1">
            {recentSearches.map((term) => (
              <button
                key={term}
                type="button"
                onClick={() => handleSelectTerm(term)}
                className="min-h-[36px] inline-flex items-center gap-1.5 rounded-lg bg-[var(--color-surface-2)] px-3 py-1.5 text-xs font-mono text-[var(--color-text-2)] hover:text-[var(--color-text)] hover:bg-[var(--accent-cyan-dim)] hover:border-[var(--accent-cyan)]/40 border border-[var(--card-border)] transition-all cursor-pointer"
              >
                <span>{term}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

