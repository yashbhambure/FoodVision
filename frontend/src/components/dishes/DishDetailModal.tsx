'use client';

import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  ChefHat,
  Clock,
  Edit2,
  Flame,
  Info,
  Loader2,
  Sparkles,
  Timer,
  Utensils,
  X,
} from 'lucide-react';
import { getDishRecipe, getDishThumbnailUrl } from '@/services/api';
import type { CustomDishRecipe, TaughtDishItem } from '@/types';

interface DishDetailModalProps {
  dish: TaughtDishItem;
  isOpen: boolean;
  onClose: () => void;
  onEditRecipe: () => void;
}

export const DishDetailModal: React.FC<DishDetailModalProps> = (props) =>
  props.isOpen ? <DishDetailModalContent key={props.dish.id} {...props} /> : null;

const DishDetailModalContent: React.FC<DishDetailModalProps> = ({
  dish,
  isOpen,
  onClose,
  onEditRecipe,
}) => {
  const [recipe, setRecipe] = useState<CustomDishRecipe | null>(dish.recipe || null);
  const [isLoading, setIsLoading] = useState(!dish.recipe);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'ingredients' | 'steps' | 'nutrition'>('ingredients');

  useEffect(() => {
    if (!isOpen) return;
    if (dish.recipe) return;
    getDishRecipe(dish.id)
      .then((res) => {
        if (res.success && res.recipe) {
          setRecipe(res.recipe);
        } else {
          setRecipe(null);
        }
      })
      .catch(() => {
        setError("Could not load the recipe.");
        setRecipe(null);
      })
      .finally(() => {
        setIsLoading(false);
      });
  }, [dish.id, dish.recipe, isOpen]);

  // Accessibility: escape key
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const prepSteps = recipe?.preparation_steps || [];
  const cookSteps = recipe?.cooking_steps || [];
  const allSteps = recipe?.steps || [...prepSteps, ...cookSteps];
  const nutrition = recipe?.nutrition;
  const provenance = recipe?.provenance;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-xs">
      <div
        className="app-panel w-full max-w-4xl max-h-[92vh] flex flex-col rounded-2xl border border-[var(--color-line-strong)] bg-[var(--color-surface-1)] shadow-2xl relative overflow-hidden"
        role="dialog"
        aria-modal="true"
        aria-labelledby="dish-detail-title"
      >
        <div className="corner-bracket corner-tl" />
        <div className="corner-bracket corner-tr" />
        <div className="corner-bracket corner-bl" />
        <div className="corner-bracket corner-br" />

        {/* Modal Header */}
        <div className="p-4 sm:p-6 border-b border-[var(--color-line)] flex flex-wrap items-start justify-between gap-3 sm:gap-4 shrink-0 bg-[var(--color-surface-2)]">
          <div className="flex min-w-0 flex-1 items-start gap-3 sm:gap-4">
            <div className="w-14 h-14 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-3)] flex items-center justify-center shrink-0 overflow-hidden relative">
              {dish.has_thumbnail ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={getDishThumbnailUrl(dish.id)}
                  alt={dish.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <Utensils className="h-6 w-6 text-[var(--accent-cyan)]" />
              )}
            </div>

            <div className="min-w-0 break-words">
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <span className="badge-tag badge-cyan">RECIPE DOSSIER</span>
                {dish.cuisine && <span className="badge-tag badge-purple">{dish.cuisine}</span>}
                {dish.category && (
                  <span className="badge-tag border border-[var(--color-line)] text-[var(--color-text-2)]">
                    {dish.category}
                  </span>
                )}
                {provenance?.is_ai_generated && (
                  <span className="badge-tag border border-amber-500/40 bg-amber-500/10 text-amber-300 flex items-center gap-1">
                    <Sparkles className="h-3 w-3" />
                    AI-SUGGESTED
                  </span>
                )}
              </div>
              <h2 id="dish-detail-title" className="text-xl sm:text-2xl font-bold text-[var(--color-text)] tracking-tight">
                {dish.name}
              </h2>
              <p className="text-xs text-[var(--color-text-2)] font-mono mt-0.5">
                {dish.example_count} reference photos taught · Centroid bound to active model checkpoint
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onEditRecipe}
              className="min-h-[44px] min-w-[44px] px-3.5 py-2 rounded-xl border border-[var(--accent-cyan)]/40 bg-[var(--accent-cyan-dim)] text-xs font-mono font-medium text-[var(--accent-cyan)] hover:bg-[var(--accent-cyan-dim)]/80 flex items-center gap-1.5 transition-all"
            >
              <Edit2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Edit Recipe</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] min-w-[44px] p-2.5 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] text-[var(--color-text-3)] hover:text-[var(--color-text)] flex items-center justify-center transition-all"
              aria-label="Close modal"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Modal Content Scrollable Area */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">
          {isLoading ? (
            <div className="p-12 text-center text-xs text-[var(--color-text-3)] font-mono flex flex-col items-center justify-center gap-3">
              <Loader2 className="h-6 w-6 animate-spin text-[var(--accent-cyan)]" />
              <span>Loading structured recipe profile...</span>
            </div>
          ) : error ? (
            <div className="p-4 rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-300 text-xs font-mono flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          ) : !recipe ? (
            <div className="p-8 sm:p-12 text-center rounded-2xl border border-dashed border-[var(--color-line)] bg-[var(--color-surface-2)] space-y-3">
              <BookOpen className="h-10 w-10 text-[var(--color-text-3)] mx-auto" />
              <h3 className="text-base font-semibold text-[var(--color-text)]">
                No Recipe Intelligence Saved Yet
              </h3>
              <p className="text-xs text-[var(--color-text-2)] font-mono max-w-md mx-auto">
                This custom dish was taught with visual prototypes, but does not yet have structured ingredients, preparation steps, or nutritional breakdown.
              </p>
              <button
                type="button"
                onClick={onEditRecipe}
                className="mt-2 min-h-[44px] min-w-[44px] px-5 py-2.5 rounded-xl bg-[var(--color-accent)] text-[var(--color-on-accent)] text-xs font-mono font-semibold hover:opacity-95 transition-all inline-flex items-center gap-2"
              >
                <ChefHat className="h-4 w-4" />
                <span>Create Recipe Now (Manual or AI-Assisted)</span>
              </button>
            </div>
          ) : (
            <>
              {/* Summary Metrics Banner */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3.5 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)]">
                  <span className="text-[11px] font-mono text-[var(--color-text-3)] uppercase block flex items-center gap-1.5">
                    <Utensils className="h-3.5 w-3.5 text-[var(--accent-cyan)]" />
                    Servings
                  </span>
                  <span className="text-lg font-bold text-[var(--color-text)] font-mono block mt-1">
                    {recipe.servings} {recipe.servings === 1 ? 'portion' : 'portions'}
                  </span>
                </div>

                <div className="p-3.5 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)]">
                  <span className="text-[11px] font-mono text-[var(--color-text-3)] uppercase block flex items-center gap-1.5">
                    <Timer className="h-3.5 w-3.5 text-[var(--accent-purple)]" />
                    Prep Time
                  </span>
                  <span className="text-lg font-bold text-[var(--color-text)] font-mono block mt-1">
                    {recipe.prep_time_minutes ? `${recipe.prep_time_minutes} min` : '—'}
                  </span>
                </div>

                <div className="p-3.5 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)]">
                  <span className="text-[11px] font-mono text-[var(--color-text-3)] uppercase block flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5 text-amber-400" />
                    Cook Time
                  </span>
                  <span className="text-lg font-bold text-[var(--color-text)] font-mono block mt-1">
                    {recipe.cook_time_minutes ? `${recipe.cook_time_minutes} min` : '—'}
                  </span>
                </div>

                <div className="p-3.5 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)]">
                  <span className="text-[11px] font-mono text-[var(--color-text-3)] uppercase block flex items-center gap-1.5">
                    <Flame className="h-3.5 w-3.5 text-rose-400" />
                    Energy / Portion
                  </span>
                  <span className="text-lg font-bold text-rose-400 font-mono block mt-1">
                    {nutrition?.calories_kcal != null
                      ? `${Math.round(nutrition.calories_kcal)} kcal`
                      : dish.estimated_calories != null
                        ? `${dish.estimated_calories} kcal`
                        : 'Unassayed'}
                  </span>
                </div>
              </div>

              {/* Provenance and Scientific Disclaimer */}
              <div className="p-4 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] text-xs font-mono space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[var(--accent-cyan)] flex items-center gap-1.5">
                    <Info className="h-3.5 w-3.5" />
                    Provenance: {provenance?.source_type === 'ai_suggested' ? 'AI-Assisted Synthesis' : provenance?.source_type === 'verified_reference' ? 'External Reference Source' : 'Manual Entry'}
                  </span>
                  {provenance?.attribution && (
                    <span className="text-[11px] text-[var(--color-text-3)] truncate max-w-xs">
                      {provenance.attribution}
                    </span>
                  )}
                </div>
                <p className="text-[var(--color-text-2)] leading-relaxed">
                  {nutrition?.disclaimer ||
                    'Nutritional breakdown is computed deterministically using standard culinary density tables and reference food assays. Values represent educational estimates, not certified laboratory analyses.'}
                </p>
              </div>

              {/* Tab Navigation */}
              <div className="flex border-b border-[var(--color-line)] gap-2">
                <button
                  type="button"
                  onClick={() => setActiveTab('ingredients')}
                  className={`min-h-[44px] px-4 py-2 text-xs font-mono font-semibold border-b-2 transition-all flex items-center gap-2 ${
                    activeTab === 'ingredients'
                      ? 'border-[var(--accent-cyan)] text-[var(--accent-cyan)] bg-[var(--color-surface-2)]'
                      : 'border-transparent text-[var(--color-text-3)] hover:text-[var(--color-text)]'
                  }`}
                >
                  <Utensils className="h-3.5 w-3.5" />
                  <span>Ingredients ({recipe.ingredients.length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('steps')}
                  className={`min-h-[44px] px-4 py-2 text-xs font-mono font-semibold border-b-2 transition-all flex items-center gap-2 ${
                    activeTab === 'steps'
                      ? 'border-[var(--accent-cyan)] text-[var(--accent-cyan)] bg-[var(--color-surface-2)]'
                      : 'border-transparent text-[var(--color-text-3)] hover:text-[var(--color-text)]'
                  }`}
                >
                  <ChefHat className="h-3.5 w-3.5" />
                  <span>Preparation & Cooking ({allSteps.length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('nutrition')}
                  className={`min-h-[44px] px-4 py-2 text-xs font-mono font-semibold border-b-2 transition-all flex items-center gap-2 ${
                    activeTab === 'nutrition'
                      ? 'border-[var(--accent-cyan)] text-[var(--accent-cyan)] bg-[var(--color-surface-2)]'
                      : 'border-transparent text-[var(--color-text-3)] hover:text-[var(--color-text)]'
                  }`}
                >
                  <Flame className="h-3.5 w-3.5" />
                  <span>Nutritional Intelligence</span>
                </button>
              </div>

              {/* Tab 1: Ingredients */}
              {activeTab === 'ingredients' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {recipe.ingredients.map((ing, idx) => (
                      <div
                        key={ing.id || idx}
                        className="p-3.5 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] flex items-start justify-between gap-3 text-xs font-mono"
                      >
                        <div>
                          <span className="font-semibold text-[var(--color-text)] text-sm block">
                            {ing.name}
                          </span>
                          {ing.preparation_notes && (
                            <span className="text-[11px] text-[var(--color-text-3)] block mt-0.5">
                              {ing.preparation_notes}
                            </span>
                          )}
                        </div>
                        <span className="px-2.5 py-1 rounded-md bg-[var(--color-surface-1)] border border-[var(--color-line)] text-[var(--accent-cyan)] font-semibold shrink-0">
                          {ing.quantity} {ing.unit}
                        </span>
                      </div>
                    ))}
                  </div>

                  {recipe.cooking_tips && recipe.cooking_tips.length > 0 && (
                    <div className="p-4 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] space-y-2">
                      <span className="text-xs font-mono font-semibold text-[var(--accent-purple)] uppercase block">
                        Chef Tips & Culinary Guidance
                      </span>
                      <ul className="list-disc list-inside space-y-1 text-xs text-[var(--color-text-2)] font-mono">
                        {recipe.cooking_tips.map((tip, idx) => (
                          <li key={idx}>{tip}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              {/* Tab 2: Steps */}
              {activeTab === 'steps' && (
                <div className="space-y-4">
                  {allSteps.map((step, idx) => {
                    const isPrep = step.stage === 'preparation';
                    return (
                      <div
                        key={step.step_number || idx}
                        className="p-4 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] space-y-2 text-xs font-mono"
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="w-6 h-6 rounded-full bg-[var(--accent-cyan)]/20 text-[var(--accent-cyan)] font-bold flex items-center justify-center text-xs">
                              {step.step_number}
                            </span>
                            <span className="font-semibold text-sm text-[var(--color-text)]">
                              {step.title || `Step ${step.step_number}`}
                            </span>
                            <span
                              className={`text-[10px] px-2 py-0.5 rounded font-semibold uppercase ${
                                isPrep
                                  ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30'
                                  : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                              }`}
                            >
                              {isPrep ? 'Preparation' : 'Cooking'}
                            </span>
                          </div>

                          <div className="flex items-center gap-3 text-xs text-[var(--color-text-3)]">
                            {step.cooking_temperature && (
                              <span>Heat: {step.cooking_temperature}</span>
                            )}
                            {step.duration_minutes && (
                              <span className="flex items-center gap-1 text-[var(--color-text-2)]">
                                <Clock className="h-3 w-3" />
                                {step.duration_minutes} min
                              </span>
                            )}
                          </div>
                        </div>

                        <p className="text-[var(--color-text-2)] leading-relaxed text-xs pt-1">
                          {step.instructions}
                        </p>

                        {step.cooking_notes && (
                          <div className="p-2.5 rounded-lg bg-[var(--color-surface-1)] border border-[var(--color-line)] text-[11px] text-[var(--color-text-3)] mt-2">
                            <span className="font-semibold text-amber-400">Note: </span>
                            {step.cooking_notes}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Tab 3: Nutrition */}
              {activeTab === 'nutrition' && (
                <div className="space-y-4">
                  {nutrition ? (
                    <>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        <div className="p-4 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] text-xs font-mono">
                          <span className="text-[var(--color-text-3)] block uppercase">Energy / Portion</span>
                          <span className="text-xl font-bold text-rose-400 block mt-1">
                            {nutrition.calories_kcal != null ? `${Math.round(nutrition.calories_kcal)} kcal` : 'Unassayed'}
                          </span>
                        </div>

                        <div className="p-4 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] text-xs font-mono">
                          <span className="text-[var(--color-text-3)] block uppercase">Protein</span>
                          <span className="text-xl font-bold text-[var(--color-text)] block mt-1">
                            {nutrition.protein_g != null ? `${nutrition.protein_g} g` : '—'}
                          </span>
                        </div>

                        <div className="p-4 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] text-xs font-mono">
                          <span className="text-[var(--color-text-3)] block uppercase">Carbohydrates</span>
                          <span className="text-xl font-bold text-[var(--color-text)] block mt-1">
                            {nutrition.carbohydrates_g != null ? `${nutrition.carbohydrates_g} g` : '—'}
                          </span>
                        </div>

                        <div className="p-4 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] text-xs font-mono">
                          <span className="text-[var(--color-text-3)] block uppercase">Total Fat</span>
                          <span className="text-xl font-bold text-[var(--color-text)] block mt-1">
                            {nutrition.fat_g != null ? `${nutrition.fat_g} g` : '—'}
                          </span>
                        </div>

                        <div className="p-4 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] text-xs font-mono">
                          <span className="text-[var(--color-text-3)] block uppercase">Dietary Fiber</span>
                          <span className="text-xl font-bold text-[var(--color-text)] block mt-1">
                            {nutrition.fiber_g != null ? `${nutrition.fiber_g} g` : '—'}
                          </span>
                        </div>

                        <div className="p-4 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] text-xs font-mono">
                          <span className="text-[var(--color-text-3)] block uppercase">Sodium</span>
                          <span className="text-xl font-bold text-[var(--color-text)] block mt-1">
                            {nutrition.sodium_mg != null ? `${nutrition.sodium_mg} mg` : '—'}
                          </span>
                        </div>
                      </div>

                      <div className="p-4 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] flex items-center justify-between text-xs font-mono">
                        <div>
                          <span className="font-semibold text-[var(--color-text)] block">
                            Assay Completeness: {nutrition.completeness.toUpperCase()}
                          </span>
                          <span className="text-[var(--color-text-3)] block mt-0.5">
                            {nutrition.assayed_ingredients_count} of {nutrition.total_ingredients_count} ingredients matched with reference catalog.
                          </span>
                        </div>
                        <span
                          className={`badge-tag ${
                            nutrition.completeness === 'complete'
                              ? 'badge-emerald'
                              : nutrition.completeness === 'partial'
                                ? 'badge-amber'
                                : 'badge-rose'
                          }`}
                        >
                          {nutrition.completeness}
                        </span>
                      </div>
                    </>
                  ) : (
                    <div className="p-8 text-center text-xs text-[var(--color-text-3)] font-mono">
                      No nutritional breakdown available. Click &quot;Edit Recipe&quot; to calculate.
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};

