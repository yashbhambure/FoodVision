'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeftRight, ShieldCheck, Sliders } from 'lucide-react';
import { getSubstitutionRecommendations } from '@/services/api';
import { loadStoredPreferences } from '@/services/substitutionPreferences';
import type {
  DietaryRestriction,
  SubstitutionCandidate,
  SubstitutionRecommendationResponse,
  UserPreferences,
  WellnessGoal,
} from '@/types/substitution';
import { NutritionalComparisonModal } from './NutritionalComparisonModal';
import { PreferenceManagementPanel } from './PreferenceManagementPanel';
import { PreferenceSummary } from './PreferenceSummary';
import { SubstitutionFilters } from './SubstitutionFilters';
import { SubstitutionResults } from './SubstitutionResults';

interface SubstitutionDashboardProps {
  initialFoodKey?: string | null;
  embedded?: boolean;
}

export const SubstitutionDashboard: React.FC<SubstitutionDashboardProps> = ({
  initialFoodKey,
  embedded = false,
}) => {
  const [baseFoodKey, setBaseFoodKey] = useState<string>(() => {
    return initialFoodKey || 'french_fries';
  });
  const [dietaryRestrictions, setDietaryRestrictions] = useState<DietaryRestriction[]>([]);
  const [wellnessGoals, setWellnessGoals] = useState<WellnessGoal[]>([
    'calorie_reduction',
    'high_protein',
  ]);
  const [servingSize, setServingSize] = useState<
    'small' | 'medium' | 'large' | 'custom' | null
  >('medium');
  const [customWeightG, setCustomWeightG] = useState<number>(150);

  const [data, setData] = useState<SubstitutionRecommendationResponse | null>(null);
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [comparingCandidate, setComparingCandidate] = useState<SubstitutionCandidate | null>(null);
  const [preferences, setPreferences] = useState<UserPreferences>(() => loadStoredPreferences());
  const [isPreferencePanelOpen, setIsPreferencePanelOpen] = useState<boolean>(false);

  // Request race-condition sequence guard
  const requestSeqRef = useRef<number>(0);
  const prevInitialKeyRef = useRef<string | null>(null);

  // Core recommendation fetch function
  const executeRecommendation = useCallback(
    async (
      targetFoodKey: string,
      restrictions: DietaryRestriction[],
      goals: WellnessGoal[],
      serving: 'small' | 'medium' | 'large' | 'custom' | null,
      customG: number,
      overridePrefs?: UserPreferences
    ) => {
      const seq = ++requestSeqRef.current;
      setStatus('loading');
      setErrorMessage(null);

      // Load client-side preferences (categories, cuisines, exclusions) from localStorage or override
      const clientPreferences = overridePrefs || loadStoredPreferences();

      try {
        const response = await getSubstitutionRecommendations({
          base_food_key: targetFoodKey,
          dietary_restrictions: restrictions,
          wellness_goals: goals,
          preferences: clientPreferences,
          serving_size: serving || undefined,
          custom_weight_g: serving === 'custom' ? customG : undefined,
          max_results: 5,
        });

        if (seq !== requestSeqRef.current) return;

        setData(response);
        setStatus('success');
      } catch (err: unknown) {
        if (seq !== requestSeqRef.current) return;

        const msg = err instanceof Error ? err.message : String(err);
        setErrorMessage(msg || 'Failed to generate substitution recommendations.');
        setStatus('error');
      }
    },
    []
  );

  // Sync with initialFoodKey prop when scanned dish changes
  useEffect(() => {
    if (initialFoodKey && initialFoodKey !== prevInitialKeyRef.current) {
      prevInitialKeyRef.current = initialFoodKey;
      setBaseFoodKey(initialFoodKey);
      executeRecommendation(
        initialFoodKey,
        dietaryRestrictions,
        wellnessGoals,
        servingSize,
        customWeightG
      );
    }
  }, [initialFoodKey, dietaryRestrictions, wellnessGoals, servingSize, customWeightG, executeRecommendation]);

  // Initial trigger on mount if not yet loaded
  useEffect(() => {
    if (status === 'idle') {
      executeRecommendation(
        baseFoodKey,
        dietaryRestrictions,
        wellnessGoals,
        servingSize,
        customWeightG
      );
    }
  }, [baseFoodKey, dietaryRestrictions, wellnessGoals, servingSize, customWeightG, status, executeRecommendation]);

  // Handler: Toggle single dietary restriction
  const handleToggleRestriction = (restriction: DietaryRestriction) => {
    setDietaryRestrictions((prev) => {
      const next = prev.includes(restriction)
        ? prev.filter((r) => r !== restriction)
        : [...prev, restriction];
      executeRecommendation(baseFoodKey, next, wellnessGoals, servingSize, customWeightG);
      return next;
    });
  };

  // Handler: Toggle single wellness goal
  const handleToggleGoal = (goal: WellnessGoal) => {
    setWellnessGoals((prev) => {
      const next = prev.includes(goal)
        ? prev.filter((g) => g !== goal)
        : [...prev, goal];
      executeRecommendation(baseFoodKey, dietaryRestrictions, next, servingSize, customWeightG);
      return next;
    });
  };

  // Handler: Change base food selection
  const handleSelectBaseFood = (foodKey: string) => {
    setBaseFoodKey(foodKey);
    executeRecommendation(foodKey, dietaryRestrictions, wellnessGoals, servingSize, customWeightG);
  };

  // Handler: Serving size change
  const handleChangeServingSize = (
    serving: 'small' | 'medium' | 'large' | 'custom' | null
  ) => {
    setServingSize(serving);
    executeRecommendation(baseFoodKey, dietaryRestrictions, wellnessGoals, serving, customWeightG);
  };

  // Handler: Custom weight change
  const handleChangeCustomWeight = (weight: number) => {
    setCustomWeightG(weight);
    if (servingSize === 'custom') {
      executeRecommendation(baseFoodKey, dietaryRestrictions, wellnessGoals, 'custom', weight);
    }
  };

  // Handler: Deselect filter from ZeroMatchCard suggestion
  const handleDeselectFilter = (filterName: string) => {
    const filterId = filterName.toLowerCase().replace(/[\s-]/g, '_') as DietaryRestriction;
    setDietaryRestrictions((prev) => {
      const next = prev.filter((r) => r !== filterId);
      executeRecommendation(baseFoodKey, next, wellnessGoals, servingSize, customWeightG);
      return next;
    });
  };

  // Handler: Reset filters
  const handleResetFilters = () => {
    setDietaryRestrictions([]);
    setWellnessGoals([]);
    setServingSize('medium');
    executeRecommendation(baseFoodKey, [], [], 'medium', 150);
  };

  // Handler: Preferences updated via PreferenceManagementPanel
  const handlePreferencesUpdated = (newPreferences: UserPreferences) => {
    setPreferences(newPreferences);
    executeRecommendation(
      baseFoodKey,
      dietaryRestrictions,
      wellnessGoals,
      servingSize,
      customWeightG,
      newPreferences
    );
  };

  return (
    <section
      aria-labelledby="substitution-engine-title"
      className={`w-full ${embedded ? '' : 'max-w-[1280px] mx-auto'}`}
    >
      <div className="app-panel p-5 sm:p-6 relative overflow-hidden space-y-6">
        {/* Corner Cyber Brackets */}
        <div className="corner-bracket corner-tl" />
        <div className="corner-bracket corner-tr" />
        <div className="corner-bracket corner-bl" />
        <div className="corner-bracket corner-br" />

        {/* Section Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--color-line)] pb-4">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-[var(--accent-cyan)]/10 text-[var(--accent-cyan)] border border-[var(--accent-cyan)]/30">
              <ArrowLeftRight className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3
                  id="substitution-engine-title"
                  className="text-lg font-semibold text-[var(--color-text)] tracking-tight"
                >
                  Smart Food Substitution Engine
                </h3>
                <span className="badge-tag badge-cyan font-mono text-[11px]">
                  PHASE 3 CERTIFIED
                </span>
                <span className="badge-tag badge-purple font-mono text-[11px]">
                  MULTI-CRITERIA RANKING
                </span>
              </div>
              <p className="text-xs text-[var(--color-text-2)] mt-0.5">
                Deterministic nutritional alternatives based on USDA assays, dietary compliance, macro similarity, and wellness goals.
              </p>
            </div>
          </div>

          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-mono bg-[var(--color-surface-2)] border border-[var(--color-line)] text-[var(--color-text-2)] self-start sm:self-auto">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
            <span>Strict Dietary Gating</span>
          </div>
        </div>

        {/* Personalization Quick Bar & Preferences Launch */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-2xl bg-[var(--color-surface-2)] border border-[var(--color-line)]">
          <PreferenceSummary
            preferences={preferences}
            onOpenEdit={() => setIsPreferencePanelOpen(true)}
            isCompact={true}
          />
          <button
            type="button"
            onClick={() => setIsPreferencePanelOpen(true)}
            aria-label="Open personal preferences panel"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-mono font-medium border border-purple-500/40 bg-purple-500/15 text-purple-200 hover:bg-purple-500/25 transition-colors cursor-pointer self-start sm:self-auto min-h-[44px]"
          >
            <Sliders className="h-3.5 w-3.5 text-purple-400" />
            <span>Personalize Preferences</span>
            {(preferences.preferred_categories.length > 0 ||
              preferences.preferred_cuisines.length > 0 ||
              preferences.excluded_food_keys.length > 0) && (
                <span className="w-2 h-2 rounded-full bg-purple-400 animate-pulse" />
              )}
          </button>
        </div>

        {/* Filter Configuration Panel */}
        <div className="p-4 sm:p-5 rounded-2xl bg-[var(--color-surface-2)] border border-[var(--color-line)]">
          <SubstitutionFilters
            baseFoodKey={baseFoodKey}
            onSelectBaseFood={handleSelectBaseFood}
            selectedRestrictions={dietaryRestrictions}
            onToggleRestriction={handleToggleRestriction}
            selectedGoals={wellnessGoals}
            onToggleGoal={handleToggleGoal}
            servingSize={servingSize}
            onChangeServingSize={handleChangeServingSize}
            customWeightG={customWeightG}
            onChangeCustomWeight={handleChangeCustomWeight}
            onSearch={() =>
              executeRecommendation(
                baseFoodKey,
                dietaryRestrictions,
                wellnessGoals,
                servingSize,
                customWeightG
              )
            }
            onReset={handleResetFilters}
            isLoading={status === 'loading'}
          />
        </div>

        {/* Results Presentation Container */}
        <div className="pt-2">
          <SubstitutionResults
            data={data}
            isLoading={status === 'loading'}
            error={errorMessage}
            onRetry={() =>
              executeRecommendation(
                baseFoodKey,
                dietaryRestrictions,
                wellnessGoals,
                servingSize,
                customWeightG
              )
            }
            onDeselectFilter={handleDeselectFilter}
            onResetFilters={handleResetFilters}
            onCompare={(cand) => setComparingCandidate(cand)}
          />
        </div>

        {/* Nutritional Comparison Modal (Stage 4) */}
        <NutritionalComparisonModal
          isOpen={comparingCandidate !== null}
          baseFoodKey={baseFoodKey}
          baseFoodName={data?.base_display_name || baseFoodKey}
          candidate={comparingCandidate}
          onClose={() => setComparingCandidate(null)}
        />

        {/* Preference Management Panel (Stage 5) */}
        <PreferenceManagementPanel
          isOpen={isPreferencePanelOpen}
          onClose={() => setIsPreferencePanelOpen(false)}
          onPreferencesUpdated={handlePreferencesUpdated}
          activePreferences={preferences}
        />
      </div>
    </section>
  );
};
