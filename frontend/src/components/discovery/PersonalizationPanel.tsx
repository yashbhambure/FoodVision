'use client';

import React, { useEffect, useState, useRef } from 'react';
import {
  RotateCcw,
  ShieldAlert,
  Sparkles,
  X,
} from 'lucide-react';
import type { DiscoveryPreferences } from '@/types/discovery';
import {
  getDiscoveryPreferences,
  saveDiscoveryPreferences,
  resetDiscoveryPreferences,
} from '@/services/discoveryPreferences';
import { CATALOG_CUISINES, CATALOG_CATEGORIES } from './catalogOptions';

interface PersonalizationPanelProps {
  isOpen: boolean;
  onClose: () => void;
  onPreferencesUpdated: (prefs: DiscoveryPreferences) => void;
}

export const PersonalizationPanel: React.FC<PersonalizationPanelProps> = (props) =>
  props.isOpen ? <PersonalizationPanelContent {...props} /> : null;

const PersonalizationPanelContent: React.FC<PersonalizationPanelProps> = ({
  isOpen,
  onClose,
  onPreferencesUpdated,
}) => {
  const [prefs, setPrefs] = useState<DiscoveryPreferences>(getDiscoveryPreferences);
  const [excInput, setExcInput] = useState<string>('');
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      const timer = setTimeout(() => closeBtnRef.current?.focus(), 50);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const toggleCuisine = (c: string) => {
    const current = prefs.preferred_cuisines || [];
    const updated = current.includes(c) ? current.filter((x) => x !== c) : [...current, c];
    setPrefs({ ...prefs, preferred_cuisines: updated });
  };

  const toggleCategory = (cat: string) => {
    const current = prefs.preferred_categories || [];
    const updated = current.includes(cat) ? current.filter((x) => x !== cat) : [...current, cat];
    setPrefs({ ...prefs, preferred_categories: updated });
  };

  const toggleDietary = (flag: string) => {
    const current = prefs.dietary_preferences || [];
    const updated = current.includes(flag) ? current.filter((x) => x !== flag) : [...current, flag];
    setPrefs({ ...prefs, dietary_preferences: updated });
  };

  const handleAddExcluded = () => {
    const clean = excInput.trim().toLowerCase();
    if (clean && !prefs.excluded_ingredients.includes(clean)) {
      setPrefs({ ...prefs, excluded_ingredients: [...prefs.excluded_ingredients, clean] });
      setExcInput('');
    }
  };

  const handleRemoveExcluded = (ing: string) => {
    setPrefs({
      ...prefs,
      excluded_ingredients: prefs.excluded_ingredients.filter((i) => i !== ing),
    });
  };

  const handleSave = () => {
    saveDiscoveryPreferences(prefs);
    onPreferencesUpdated(prefs);
    onClose();
  };

  const handleReset = () => {
    const defaults = resetDiscoveryPreferences();
    setPrefs(defaults);
    onPreferencesUpdated(defaults);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 md:p-6 bg-black/75 backdrop-blur-sm overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="personalization-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="relative my-8 w-full max-w-2xl overflow-hidden rounded-3xl border border-[var(--card-border)] bg-[var(--color-surface-1)] shadow-2xl transition-all"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--card-border)] p-5 sm:p-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent-cyan-dim)] text-[var(--accent-cyan)] border border-[var(--accent-cyan)]/30">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 id="personalization-modal-title" className="text-lg font-bold text-[var(--color-text)]">
                Personalized Discovery Preferences
              </h2>
              <p className="text-xs text-[var(--color-text-3)] font-mono">
                Stored privately in your browser • Zero server-side tracking
              </p>
            </div>
          </div>

          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Close preferences dialog"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-[var(--color-text-3)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-2)] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="max-h-[70vh] overflow-y-auto p-5 sm:p-6 space-y-6">
          {/* Preferred Cuisines */}
          <div className="space-y-2">
            <span className="text-xs font-mono font-semibold uppercase tracking-wider text-[var(--color-text-2)] block">
              Favorite Cuisines
            </span>
            <div className="flex flex-wrap gap-2">
              {CATALOG_CUISINES.filter((c) => c.value).map((c) => {
                const isSelected = prefs.preferred_cuisines.includes(c.value);
                return (
                  <button
                    key={c.value}
                    type="button"
                    onClick={() => toggleCuisine(c.value)}
                    className={`min-h-[44px] rounded-xl px-3.5 py-2 text-xs font-mono transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-[var(--accent-cyan)] text-[var(--color-on-accent)] font-bold shadow-xs'
                        : 'border border-[var(--card-border)] bg-[var(--color-surface-2)] text-[var(--color-text-2)] hover:text-[var(--color-text)]'
                    }`}
                  >
                    {c.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Preferred Categories */}
          <div className="space-y-2">
            <span className="text-xs font-mono font-semibold uppercase tracking-wider text-[var(--color-text-2)] block">
              Favorite Categories
            </span>
            <div className="flex flex-wrap gap-2">
              {CATALOG_CATEGORIES.filter((cat) => cat.value).map((cat) => {
                const isSelected = prefs.preferred_categories.includes(cat.value);
                return (
                  <button
                    key={cat.value}
                    type="button"
                    onClick={() => toggleCategory(cat.value)}
                    className={`min-h-[44px] rounded-xl px-3.5 py-2 text-xs font-mono transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-[var(--accent-purple)] text-white font-bold shadow-xs'
                        : 'border border-[var(--card-border)] bg-[var(--color-surface-2)] text-[var(--color-text-2)] hover:text-[var(--color-text)]'
                    }`}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Dietary Preferences */}
          <div className="space-y-2">
            <span className="text-xs font-mono font-semibold uppercase tracking-wider text-[var(--color-text-2)] block">
              Dietary Lifestyle Preferences
            </span>
            <div className="flex flex-wrap gap-2">
              {[
                { key: 'vegetarian', label: 'Vegetarian' },
                { key: 'vegan', label: 'Vegan' },
                { key: 'gluten_free', label: 'Gluten-Free' },
                { key: 'dairy_free', label: 'Dairy-Free' },
                { key: 'nut_free', label: 'Nut-Free' },
              ].map(({ key, label }) => {
                const isSelected = prefs.dietary_preferences.includes(key);
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => toggleDietary(key)}
                    className={`min-h-[44px] rounded-xl px-3.5 py-2 text-xs font-mono transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-emerald-500 text-black font-bold shadow-xs'
                        : 'border border-[var(--card-border)] bg-[var(--color-surface-2)] text-[var(--color-text-2)] hover:text-[var(--color-text)]'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Excluded Ingredients */}
          <div className="space-y-2.5 rounded-2xl border border-[var(--card-border)] bg-[var(--color-surface-2)] p-4">
            <div className="flex items-center gap-2 text-xs font-mono font-semibold text-rose-400">
              <ShieldAlert className="w-4 h-4" />
              <span>Excluded Ingredients (Discovery Exclusion)</span>
            </div>
            <p className="text-[11px] text-[var(--color-text-3)] font-mono leading-relaxed">
              Ingredient exclusions help filter discovery results based on available catalog information. They do not guarantee allergen safety or account for hidden ingredients, cross-contamination, or incomplete ingredient data. Always verify ingredients with the food provider.
            </p>

            <div className="flex items-center gap-2">
              <input
                type="text"
                value={excInput}
                onChange={(e) => setExcInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddExcluded();
                  }
                }}
                placeholder="e.g. peanuts, shellfish, cilantro"
                className="min-h-[44px] flex-1 rounded-xl border border-[var(--card-border)] bg-[var(--color-surface-1)] px-3 text-xs text-[var(--color-text)] font-mono focus:outline-hidden focus:border-rose-400"
              />
              <button
                type="button"
                onClick={handleAddExcluded}
                className="min-h-[44px] px-4 rounded-xl bg-rose-500/20 text-rose-400 border border-rose-500/30 text-xs font-mono cursor-pointer hover:bg-rose-500/30"
              >
                Add
              </button>
            </div>

            {prefs.excluded_ingredients.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {prefs.excluded_ingredients.map((ing) => (
                  <span
                    key={ing}
                    className="inline-flex items-center gap-1 rounded-lg bg-rose-500/10 text-rose-400 border border-rose-500/20 px-2.5 py-1 text-xs font-mono"
                  >
                    <span>−{ing}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveExcluded(ing)}
                      className="hover:text-rose-300 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-[var(--card-border)] p-4 sm:p-6 bg-[var(--color-surface-2)]">
          <button
            type="button"
            onClick={handleReset}
            className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-[var(--card-border)] bg-[var(--color-surface-1)] px-4 py-2 text-xs font-mono text-[var(--color-text-2)] hover:text-rose-400 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset All</span>
          </button>

          <button
            type="button"
            onClick={handleSave}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[var(--color-accent)] px-6 py-2.5 text-xs font-bold text-[var(--color-on-accent)] font-mono shadow-md cursor-pointer hover:shadow-[0_0_16px_rgba(0,240,255,0.3)]"
          >
            <span>Save Preferences</span>
          </button>
        </div>
      </div>
    </div>
  );
};

