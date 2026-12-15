'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  Sliders,
  Save,
  RotateCcw,
  X,
  Layers,
  Globe,
  ShieldAlert,
} from 'lucide-react';
import type { UserPreferences } from '@/types/substitution';
import {
  loadStoredPreferences,
  saveStoredPreferences,
  clearStoredPreferences,
  isLocalStorageAvailable,
  DEFAULT_USER_PREFERENCES,
} from '@/services/substitutionPreferences';
import { getSubstitutionPreferences } from '@/services/api';
import {
  REFERENCE_FOODS,
  SUPPORTED_CATEGORIES,
  SUPPORTED_CUISINES,
} from '@/constants/substitution';
import { PreferencePersistenceStatus, type PersistenceStatus } from './PreferencePersistenceStatus';
import { PreferenceSummary } from './PreferenceSummary';
import { PreferenceResetDialog } from './PreferenceResetDialog';
import { PreferredCategoriesSelector } from './PreferredCategoriesSelector';
import { PreferredCuisinesSelector } from './PreferredCuisinesSelector';
import { ExcludedFoodsSelector } from './ExcludedFoodsSelector';

interface PreferenceManagementPanelProps {
  isOpen: boolean;
  onClose: () => void;
  onPreferencesUpdated: (newPreferences: UserPreferences) => void;
  activePreferences?: UserPreferences;
}

export const PreferenceManagementPanel: React.FC<PreferenceManagementPanelProps> = ({
  isOpen,
  onClose,
  onPreferencesUpdated,
  activePreferences,
}) => {
  const [preferences, setPreferences] = useState<UserPreferences>(() =>
    activePreferences ? { ...activePreferences } : { ...DEFAULT_USER_PREFERENCES }
  );
  const [savedPreferences, setSavedPreferences] = useState<UserPreferences>(() =>
    activePreferences ? { ...activePreferences } : { ...DEFAULT_USER_PREFERENCES }
  );
  const [status, setStatus] = useState<PersistenceStatus>('idle');
  const [isResetDialogOpen, setIsResetDialogOpen] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<'categories' | 'cuisines' | 'exclusions'>('categories');
  const [categoriesList, setCategoriesList] = useState<string[]>(SUPPORTED_CATEGORIES);
  const [cuisinesList, setCuisinesList] = useState<string[]>(SUPPORTED_CUISINES);

  // Focus restoration & modal ref
  const prevActiveElementRef = React.useRef<HTMLElement | null>(null);
  const panelRef = React.useRef<HTMLDivElement>(null);

  // Focus restoration and Escape listener
  useEffect(() => {
    if (!isOpen) return;

    prevActiveElementRef.current = document.activeElement as HTMLElement | null;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    setTimeout(() => {
      panelRef.current?.focus();
    }, 50);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isResetDialogOpen) {
        onClose();
        return;
      }

      if (e.key === 'Tab' && panelRef.current && !isResetDialogOpen) {
        const focusable = panelRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];

        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = originalOverflow;
      prevActiveElementRef.current?.focus();
    };
  }, [isOpen, isResetDialogOpen, onClose]);

  // Initialize or re-sync preferences when modal opens
  useEffect(() => {
    if (!isOpen) return;

    if (!isLocalStorageAvailable()) {
      setStatus('storage_unavailable');
    }

    const stored = loadStoredPreferences();
    setPreferences(stored);
    setSavedPreferences(stored);
    setStatus('idle');

    // Fetch live backend discovery taxonomy to confirm complete alignment
    let isMounted = true;
    getSubstitutionPreferences()
      .then((cfg) => {
        if (!isMounted || !cfg) return;
        if (cfg.supported_categories?.length > 0) {
          setCategoriesList(cfg.supported_categories);
        }
        if (cfg.supported_cuisines?.length > 0) {
          setCuisinesList(cfg.supported_cuisines);
        }
      })
      .catch(() => {
        // Fall back gracefully to compile-time constants (offline safe)
      });

    return () => {
      isMounted = false;
    };
  }, [isOpen]);

  // Derive pending changes flag
  const hasPendingChanges =
    JSON.stringify(preferences.preferred_categories.slice().sort()) !==
    JSON.stringify(savedPreferences.preferred_categories.slice().sort()) ||
    JSON.stringify(preferences.preferred_cuisines.slice().sort()) !==
    JSON.stringify(savedPreferences.preferred_cuisines.slice().sort()) ||
    JSON.stringify(preferences.excluded_food_keys.slice().sort()) !==
    JSON.stringify(savedPreferences.excluded_food_keys.slice().sort());

  // Category toggle handler
  const handleToggleCategory = useCallback((category: string) => {
    setPreferences((prev) => {
      const exists = prev.preferred_categories.includes(category);
      const next = exists
        ? prev.preferred_categories.filter((c) => c !== category)
        : [...prev.preferred_categories, category];
      return { ...prev, preferred_categories: next };
    });
    setStatus('idle');
  }, []);

  const handleClearCategories = useCallback(() => {
    setPreferences((prev) => ({ ...prev, preferred_categories: [] }));
    setStatus('idle');
  }, []);

  // Cuisine toggle handler
  const handleToggleCuisine = useCallback((cuisine: string) => {
    setPreferences((prev) => {
      const exists = prev.preferred_cuisines.includes(cuisine);
      const next = exists
        ? prev.preferred_cuisines.filter((c) => c !== cuisine)
        : [...prev.preferred_cuisines, cuisine];
      return { ...prev, preferred_cuisines: next };
    });
    setStatus('idle');
  }, []);

  const handleClearCuisines = useCallback(() => {
    setPreferences((prev) => ({ ...prev, preferred_cuisines: [] }));
    setStatus('idle');
  }, []);

  // Food exclusion toggle handler
  const handleToggleExclude = useCallback((foodKey: string) => {
    setPreferences((prev) => {
      const exists = prev.excluded_food_keys.includes(foodKey);
      const next = exists
        ? prev.excluded_food_keys.filter((k) => k !== foodKey)
        : [...prev.excluded_food_keys, foodKey];
      return { ...prev, excluded_food_keys: next };
    });
    setStatus('idle');
  }, []);

  const handleClearExclusions = useCallback(() => {
    setPreferences((prev) => ({ ...prev, excluded_food_keys: [] }));
    setStatus('idle');
  }, []);

  // Save changes to localStorage & propagate to dashboard
  const handleSave = () => {
    const success = saveStoredPreferences(preferences);
    if (success) {
      setSavedPreferences({ ...preferences });
      setStatus('saved');
      onPreferencesUpdated(preferences);
    } else {
      setStatus('storage_unavailable');
    }
  };

  // Reset confirmation execution
  const handleConfirmReset = () => {
    clearStoredPreferences();
    const defaults = { ...DEFAULT_USER_PREFERENCES };
    setPreferences(defaults);
    setSavedPreferences(defaults);
    setStatus('reset');
    setIsResetDialogOpen(false);
    onPreferencesUpdated(defaults);
  };

  if (!isOpen) return null;

  return (
    <>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="preferences-panel-title"
        className="fixed inset-0 z-40 flex items-center justify-center p-2 sm:p-4 md:p-6 bg-black/80 backdrop-blur-md animate-fade-in"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div
          ref={panelRef}
          tabIndex={-1}
          className="relative w-full max-w-3xl max-h-[92vh] flex flex-col rounded-2xl bg-[var(--color-surface-1)] border border-[var(--color-line)] shadow-2xl overflow-hidden focus:outline-hidden"
        >
          {/* Header */}
          <div className="p-4 sm:p-5 border-b border-[var(--color-line)] flex items-center justify-between gap-3 bg-[var(--color-surface-2)]">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-xl bg-purple-500/20 text-purple-300 border border-purple-500/30">
                <Sliders className="h-5 w-5" />
              </div>
              <div>
                <h3
                  id="preferences-panel-title"
                  className="text-base sm:text-lg font-bold text-[var(--color-text)] flex items-center gap-2"
                >
                  Personal Substitution Preferences
                </h3>
                <p className="text-xs font-mono text-[var(--color-text-3)]">
                  Deterministic Scoring Calibration &amp; Local Storage Persistence
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close preferences panel"
              className="min-h-[44px] min-w-[44px] p-2.5 rounded-xl text-[var(--color-text-3)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-2)] transition-colors cursor-pointer flex items-center justify-center shrink-0"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Status & Overview Bar */}
          <div className="px-4 sm:px-5 py-3 border-b border-[var(--color-line)] bg-[var(--color-surface-2)] flex items-center justify-between gap-3 flex-wrap">
            <PreferencePersistenceStatus
              status={status}
              hasUnsavedChanges={hasPendingChanges}
            />

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsResetDialogOpen(true)}
                className="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-mono text-[var(--color-text-3)] hover:text-rose-300 hover:bg-rose-500/10 border border-transparent hover:border-rose-500/30 transition-colors cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset Defaults</span>
              </button>

              <button
                type="button"
                onClick={handleSave}
                disabled={!hasPendingChanges}
                className={`min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-mono font-bold transition-all cursor-pointer ${hasPendingChanges
                    ? 'bg-purple-500 text-white shadow-[0_0_12px_rgba(168,85,247,0.4)] hover:bg-purple-600'
                    : 'bg-[var(--color-surface-2)] text-[var(--color-text-3)] border border-[var(--color-line)] opacity-60 cursor-not-allowed'
                  }`}
              >
                <Save className="h-3.5 w-3.5" />
                <span>Save Preferences</span>
              </button>
            </div>
          </div>

          {/* Navigation Tabs (WCAG 2.2 tablist pattern) */}
          <div
            role="tablist"
            aria-label="Preference categories"
            className="flex border-b border-[var(--color-line)] px-4 sm:px-5 pt-2 gap-2 bg-[var(--color-surface-2)] overflow-x-auto no-scrollbar"
          >
            <button
              id="tab-categories"
              role="tab"
              aria-selected={activeTab === 'categories'}
              aria-controls="tabpanel-categories"
              type="button"
              onClick={() => setActiveTab('categories')}
              className={`min-h-[44px] pb-2 px-3 text-xs font-mono border-b-2 transition-all flex items-center gap-1.5 cursor-pointer shrink-0 ${activeTab === 'categories'
                  ? 'border-purple-400 text-purple-300 font-semibold'
                  : 'border-transparent text-[var(--color-text-3)] hover:text-[var(--color-text)]'
                }`}
            >
              <Layers className="h-3.5 w-3.5" />
              <span>Categories ({preferences.preferred_categories.length})</span>
            </button>

            <button
              id="tab-cuisines"
              role="tab"
              aria-selected={activeTab === 'cuisines'}
              aria-controls="tabpanel-cuisines"
              type="button"
              onClick={() => setActiveTab('cuisines')}
              className={`min-h-[44px] pb-2 px-3 text-xs font-mono border-b-2 transition-all flex items-center gap-1.5 cursor-pointer shrink-0 ${activeTab === 'cuisines'
                  ? 'border-cyan-400 text-cyan-300 font-semibold'
                  : 'border-transparent text-[var(--color-text-3)] hover:text-[var(--color-text)]'
                }`}
            >
              <Globe className="h-3.5 w-3.5" />
              <span>Cuisines ({preferences.preferred_cuisines.length})</span>
            </button>

            <button
              id="tab-exclusions"
              role="tab"
              aria-selected={activeTab === 'exclusions'}
              aria-controls="tabpanel-exclusions"
              type="button"
              onClick={() => setActiveTab('exclusions')}
              className={`min-h-[44px] pb-2 px-3 text-xs font-mono border-b-2 transition-all flex items-center gap-1.5 cursor-pointer shrink-0 ${activeTab === 'exclusions'
                  ? 'border-rose-400 text-rose-300 font-semibold'
                  : 'border-transparent text-[var(--color-text-3)] hover:text-[var(--color-text)]'
                }`}
            >
              <ShieldAlert className="h-3.5 w-3.5" />
              <span>Exclusions ({preferences.excluded_food_keys.length})</span>
            </button>
          </div>

          {/* Scrollable Content Area */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5">
            <PreferenceSummary preferences={preferences} />

            <div
              id="tabpanel-categories"
              role="tabpanel"
              aria-labelledby="tab-categories"
              hidden={activeTab !== 'categories'}
            >
              {activeTab === 'categories' && (
                <PreferredCategoriesSelector
                  categories={categoriesList}
                  selected={preferences.preferred_categories}
                  onToggle={handleToggleCategory}
                  onClear={handleClearCategories}
                />
              )}
            </div>

            <div
              id="tabpanel-cuisines"
              role="tabpanel"
              aria-labelledby="tab-cuisines"
              hidden={activeTab !== 'cuisines'}
            >
              {activeTab === 'cuisines' && (
                <PreferredCuisinesSelector
                  cuisines={cuisinesList}
                  selected={preferences.preferred_cuisines}
                  onToggle={handleToggleCuisine}
                  onClear={handleClearCuisines}
                />
              )}
            </div>

            <div
              id="tabpanel-exclusions"
              role="tabpanel"
              aria-labelledby="tab-exclusions"
              hidden={activeTab !== 'exclusions'}
            >
              {activeTab === 'exclusions' && (
                <ExcludedFoodsSelector
                  availableFoods={REFERENCE_FOODS}
                  excludedKeys={preferences.excluded_food_keys}
                  onToggleExclude={handleToggleExclude}
                  onClear={handleClearExclusions}
                />
              )}
            </div>
          </div>

          {/* Footer */}
          <div className="p-4 border-t border-[var(--color-line)] bg-[var(--color-surface-2)] flex items-center justify-between text-[11px] font-mono text-[var(--color-text-3)]">
            <span className="hidden sm:inline">Client-side storage key: foodvision_substitution_preferences_v1</span>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-5 py-2 rounded-lg border border-[var(--color-line)] bg-[var(--color-surface-1)] text-[var(--color-text)] hover:bg-[var(--color-surface-2)] transition-colors cursor-pointer ml-auto"
            >
              Close
            </button>
          </div>
        </div>
      </div>

      {/* Confirmation Reset Modal */}
      <PreferenceResetDialog
        isOpen={isResetDialogOpen}
        onConfirm={handleConfirmReset}
        onCancel={() => setIsResetDialogOpen(false)}
      />
    </>
  );
};

