'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  Sparkles,
  Utensils,
  ArrowRight,
  ShieldCheck,
  RefreshCw,
  AlertCircle,
  HelpCircle,
  ChevronRight,
  X,
  Scale,
  Check,
  CheckCircle,
} from 'lucide-react';
import type {
  PersonalizedFoodRecommendation,
  PersonalizedRecommendationsResponse,
  ContextualSubstitutionItem,
} from '@/types';
import {
  fetchPersonalizedRecommendations,
  fetchContextualSubstitutions,
} from '@/services/api';

interface PersonalizedRecommendationsCardProps {
  timezone?: string;
  profileId?: string;
}

export const PersonalizedRecommendationsCard: React.FC<PersonalizedRecommendationsCardProps> = ({
  timezone = 'Asia/Kolkata',
  profileId,
}) => {
  const [data, setData] = useState<PersonalizedRecommendationsResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [limit, setLimit] = useState<number>(6);

  // Substitution Drawer / Modal state
  const [activeSubDish, setActiveSubDish] = useState<{ id: string; name: string } | null>(null);
  const [substitutions, setSubstitutions] = useState<ContextualSubstitutionItem[]>([]);
  const [isLoadingSubs, setIsLoadingSubs] = useState<boolean>(false);
  const [subsError, setSubsError] = useState<string | null>(null);

  const loadRecommendations = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetchPersonalizedRecommendations({
        limit,
        timezone,
        profileId,
      });
      setData(res);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to load recommendations.';
      setError(msg);
    } finally {
      setIsLoading(false);
    }
  }, [limit, timezone, profileId]);

  useEffect(() => {
    loadRecommendations();
  }, [loadRecommendations]);

  const handleOpenSubstitutions = async (foodId: string, foodName: string) => {
    setActiveSubDish({ id: foodId, name: foodName });
    setIsLoadingSubs(true);
    setSubsError(null);
    try {
      const res = await fetchContextualSubstitutions({
        foodId,
        profileId,
      });
      setSubstitutions(res.substitutions);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to load substitutions.';
      setSubsError(msg);
    } finally {
      setIsLoadingSubs(false);
    }
  };

  const getRecommendationBadge = (type: string) => {
    switch (type) {
      case 'nutrient_gap':
        return {
          label: 'Fills Target Gap',
          classes: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30',
        };
      case 'variety':
        return {
          label: 'Cuisine Diversity',
          classes: 'bg-purple-500/10 text-purple-400 border-purple-500/30',
        };
      case 'low_repetition':
        return {
          label: 'Low Repetition',
          classes: 'bg-amber-500/10 text-amber-400 border-amber-500/30',
        };
      default:
        return {
          label: 'Balanced Option',
          classes: 'bg-cyan-500/10 text-cyan-400 border-cyan-500/30',
        };
    }
  };

  return (
    <div className="rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface-1)] p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--color-line)] pb-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            <Utensils className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-[var(--color-text)]">
              Personalized Food Recommendations
            </h3>
            <p className="text-xs text-[var(--color-text-3)]">
              Deterministic, explainable food suggestions tailored to your dietary profile and targets
            </p>
          </div>
        </div>

        {/* Controls */}
        <div className="flex items-center gap-2">
          <select
            value={limit}
            onChange={(e) => setLimit(Number(e.target.value))}
            aria-label="Number of recommendations"
            className="text-xs px-3 py-1.5 rounded-lg bg-[var(--color-surface-2)] border border-[var(--color-line)] text-[var(--color-text)] focus:outline-hidden"
          >
            <option value={4}>Top 4 Items</option>
            <option value={6}>Top 6 Items</option>
            <option value={8}>Top 8 Items</option>
            <option value={12}>Top 12 Items</option>
          </select>
          <button
            type="button"
            onClick={() => loadRecommendations()}
            disabled={isLoading}
            className="p-1.5 rounded-lg bg-[var(--color-surface-2)] border border-[var(--color-line)] text-[var(--color-text-3)] hover:text-[var(--color-text)] transition-colors cursor-pointer"
            title="Refresh Recommendations"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-emerald-400' : ''}`} />
          </button>
        </div>
      </div>

      {/* Active Dietary Constraints */}
      {data && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-[var(--color-text-3)] flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            Active Filters:
          </span>
          {data.active_dietary_constraints.length > 0 ? (
            data.active_dietary_constraints.map((constraint) => (
              <span
                key={constraint}
                className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-300 border border-emerald-500/20 capitalize"
              >
                ✓ {constraint.replace('_', ' ')}
              </span>
            ))
          ) : (
            <span className="text-[10px] text-[var(--color-text-3)] italic">
              Standard (no restrictions active)
            </span>
          )}
        </div>
      )}

      {/* Loading & Error States */}
      {isLoading && (
        <div className="py-12 flex flex-col items-center justify-center space-y-2 text-xs text-[var(--color-text-3)]">
          <RefreshCw className="w-6 h-6 animate-spin text-emerald-400" />
          <span>Evaluating catalog dishes against personal nutritional targets...</span>
        </div>
      )}

      {error && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-xs text-rose-300 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
          <span>{error}</span>
        </div>
      )}

      {/* Recommendations Grid */}
      {!isLoading && !error && data && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {data.recommendations.map((rec) => {
              const badge = getRecommendationBadge(rec.recommendation_type);
              return (
                <div
                  key={rec.recommendation_id}
                  className="p-4 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-line)] hover:border-[var(--color-line-strong)] transition-all flex flex-col justify-between space-y-3"
                >
                  <div className="space-y-2">
                    {/* Badge & Category */}
                    <div className="flex items-center justify-between text-[10px]">
                      <span className={`px-2 py-0.5 rounded-md border font-semibold ${badge.classes}`}>
                        {badge.label}
                      </span>
                      <span className="text-[var(--color-text-3)] capitalize">
                        {rec.cuisine} • {rec.category}
                      </span>
                    </div>

                    {/* Dish Name */}
                    <h4 className="text-sm font-semibold text-[var(--color-text)]">
                      {rec.food_name}
                    </h4>

                    {/* Serving & Nutrition Highlights */}
                    <div className="grid grid-cols-3 gap-1 py-1.5 px-2 rounded-lg bg-[var(--color-surface-1)] border border-[var(--color-line)] text-center">
                      <div>
                        <div className="text-[10px] text-[var(--color-text-3)]">Calories</div>
                        <div className="text-xs font-bold text-[var(--color-text)]">
                          {rec.calories_kcal.toFixed(0)} kcal
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-[var(--color-text-3)]">Protein</div>
                        <div className="text-xs font-bold text-emerald-400">
                          {rec.protein_g.toFixed(1)}g
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-[var(--color-text-3)]">Fiber</div>
                        <div className="text-xs font-bold text-cyan-400">
                          {rec.fiber_g !== null ? `${rec.fiber_g.toFixed(1)}g` : '—'}
                        </div>
                      </div>
                    </div>

                    {/* Explainable Rationale */}
                    <p className="text-xs text-[var(--color-text-2)] leading-relaxed">
                      {rec.reason}
                    </p>
                  </div>

                  {/* Actions & Substitutes */}
                  <div className="pt-2 border-t border-[var(--color-line)] flex items-center justify-between">
                    <span className="text-[10px] text-[var(--color-text-3)]">
                      Portion: {rec.serving_weight_g.toFixed(0)}g
                    </span>
                    <button
                      type="button"
                      onClick={() => handleOpenSubstitutions(rec.food_id, rec.food_name)}
                      className="text-xs text-purple-400 hover:text-purple-300 font-medium inline-flex items-center gap-1 cursor-pointer"
                    >
                      Substitutes
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Explanation Summary */}
          {data.explanation_summary && (
            <div className="p-3 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-line)] text-xs text-[var(--color-text-3)]">
              {data.explanation_summary}
            </div>
          )}

          {/* Disclaimer */}
          <div className="border-t border-[var(--color-line)] pt-3">
            <p className="text-[10px] text-[var(--color-text-3)] leading-relaxed">
              {data.disclaimer}
            </p>
          </div>
        </div>
      )}

      {/* Substitutions Modal / Drawer */}
      {activeSubDish && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in">
          <div className="bg-[var(--color-surface-1)] border border-[var(--color-line)] rounded-2xl max-w-lg w-full p-6 space-y-4 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[var(--color-line)] pb-3">
              <div>
                <h4 className="text-sm font-semibold text-[var(--color-text)]">
                  Smart Substitutions for {activeSubDish.name}
                </h4>
                <p className="text-xs text-[var(--color-text-3)]">
                  Nutritional trade-offs and dietary profile compatibility
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveSubDish(null)}
                className="p-1 rounded-lg text-[var(--color-text-3)] hover:text-[var(--color-text)] transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {isLoadingSubs && (
              <div className="py-8 flex flex-col items-center justify-center space-y-2 text-xs text-[var(--color-text-3)]">
                <RefreshCw className="w-5 h-5 animate-spin text-purple-400" />
                <span>Evaluating catalog substitutes and macronutrient trade-offs...</span>
              </div>
            )}

            {subsError && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-xs text-rose-300">
                {subsError}
              </div>
            )}

            {!isLoadingSubs && !subsError && (
              <div className="space-y-3">
                {substitutions.length > 0 ? (
                  substitutions.map((sub) => (
                    <div
                      key={sub.substitute_food_id}
                      className="p-3 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-line)] space-y-2"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-[var(--color-text)]">
                          {sub.substitute_dish_name}
                        </span>
                        <div className="flex items-center gap-2">
                          {sub.dietary_compatibility && (
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
                              Diet Compatible
                            </span>
                          )}
                        </div>
                      </div>
                      <p className="text-xs text-[var(--color-text-2)]">
                        {sub.tradeoff_explanation}
                      </p>
                      <div className="flex items-center gap-3 text-[10px] text-[var(--color-text-3)] pt-1">
                        <span>
                          Calories:{' '}
                          <span
                            className={
                              sub.calories_delta <= 0 ? 'text-emerald-400 font-semibold' : 'text-amber-400'
                            }
                          >
                            {sub.calories_delta > 0 ? `+${sub.calories_delta}` : sub.calories_delta} kcal
                          </span>
                        </span>
                        <span>
                          Protein:{' '}
                          <span
                            className={
                              sub.protein_delta_g >= 0 ? 'text-cyan-400 font-semibold' : 'text-slate-400'
                            }
                          >
                            {sub.protein_delta_g > 0 ? `+${sub.protein_delta_g}` : sub.protein_delta_g}g
                          </span>
                        </span>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-[var(--color-text-3)] text-center py-4">
                    No compatible substitutions found matching your active dietary preferences.
                  </p>
                )}
              </div>
            )}

            <div className="pt-2 text-right">
              <button
                type="button"
                onClick={() => setActiveSubDish(null)}
                className="px-4 py-1.5 rounded-lg bg-[var(--color-surface-2)] border border-[var(--color-line)] text-xs text-[var(--color-text)] hover:bg-[var(--color-surface-3)] cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

