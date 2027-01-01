'use client';

import { scheduleRequest } from '@/services/scheduleRequest';
import React, { useState, useEffect, useMemo } from 'react';
import {
  Sparkles,
  Info,
  AlertTriangle,
  RefreshCw,
  CheckCircle2,
  XCircle,
  HelpCircle,
  Utensils,
  BookOpen,
  Eye,
  ChevronDown,
  ChevronUp,
  ShieldAlert,
} from 'lucide-react';
import type {
  IngredientAnalysisV3Response,
  IngredientItemV3,
  RecipeVariationV3,
} from '@/types';
import { analyzeIngredientsV3 } from '@/services/api';

interface IngredientIntelligenceV3CardProps {
  imageFile: File | null;
  previewUrl: string | null;
  dishHint?: string;
  className?: string;
}

type FilterTab = 'all' | 'visual' | 'recipe';

export function IngredientIntelligenceV3Card({
  imageFile,

  dishHint,
  className = '',
}: IngredientIntelligenceV3CardProps) {
  const [data, setData] = useState<IngredientAnalysisV3Response | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Filters & Controls
  const [activeTab, setActiveTab] = useState<FilterTab>('all');
  const [includeRecipeReference, setIncludeRecipeReference] = useState<boolean>(true);
  const confidenceThreshold = 0.15;
  const [selectedVariationId, setSelectedVariationId] = useState<string | null>(null);
  const [showVariations, setShowVariations] = useState<boolean>(false);

  // Run Ingredient Analysis
  const runAnalysis = async (file: File, hint?: string, conf?: number, incRecipe?: boolean) => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const res = await analyzeIngredientsV3(
        file,
        hint || undefined,
        conf ?? confidenceThreshold,
        incRecipe ?? includeRecipeReference
      );
      setData(res);
      setSelectedVariationId(null);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Ingredient analysis failed';
      setErrorMessage(msg);
    } finally {
      setIsLoading(false);
    }
  };

  // Only a new image triggers an automatic request. Control changes wait for Apply.
  const analyzeNewImage = React.useEffectEvent((imageFile: File, dishHint?: string) => {
    runAnalysis(imageFile, dishHint, confidenceThreshold, includeRecipeReference);
  });

  useEffect(() => scheduleRequest(() => {
    if (imageFile) {
      analyzeNewImage(imageFile, dishHint);
    } else {
      setData(null);
      setErrorMessage(null);
    }
  }), [imageFile, dishHint]);

  const handleApplySettings = () => {
    if (imageFile) {
      runAnalysis(imageFile, dishHint, confidenceThreshold, includeRecipeReference);
    }
  };

  // Filtered ingredients
  const filteredIngredients = useMemo(() => {
    if (!data) return [];
    if (activeTab === 'visual') {
      return data.ingredients.filter((i) => i.source === 'visually_detected');
    }
    if (activeTab === 'recipe') {
      return data.ingredients.filter((i) => i.source === 'recipe_reference' || i.source === 'model_inferred');
    }
    return data.ingredients;
  }, [data, activeTab]);

  // Group by category
  const groupedIngredients = useMemo(() => {
    const groups: Record<string, IngredientItemV3[]> = {};
    for (const item of filteredIngredients) {
      const cat = item.category || 'General Ingredients';
      if (!groups[cat]) {
        groups[cat] = [];
      }
      groups[cat].push(item);
    }
    return groups;
  }, [filteredIngredients]);

  // Selected recipe variation
  const selectedVariation: RecipeVariationV3 | undefined = useMemo(() => {
    if (!data?.recipe_reference?.variations || !selectedVariationId) return undefined;
    return data.recipe_reference.variations.find((v) => v.variation_id === selectedVariationId);
  }, [data, selectedVariationId]);

  if (!imageFile) {
    return null;
  }

  const recipe = data?.recipe_reference;
  const dietary = data?.dietary_summary;

  const renderDietaryChip = (
    label: string,
    value?: boolean | null,
    impactNote?: string | null
  ) => {
    let statusClass = 'bg-amber-500/10 text-amber-300 border-amber-500/20';
    let icon = <HelpCircle className="w-3 h-3 text-amber-400" />;
    let text = 'Recipe-Dependent';

    if (value === true) {
      statusClass = 'bg-emerald-500/10 text-emerald-300 border-emerald-500/20';
      icon = <CheckCircle2 className="w-3 h-3 text-emerald-400" />;
      text = 'Verified';
    } else if (value === false) {
      statusClass = 'bg-rose-500/10 text-rose-300 border-rose-500/20';
      icon = <XCircle className="w-3 h-3 text-rose-400" />;
      text = 'Incompatible';
    }

    return (
      <div
        key={label}
        className={`px-2.5 py-1.5 rounded-lg border flex items-center justify-between gap-2 text-xs font-mono ${statusClass}`}
        title={impactNote || `${label}: ${text}`}
      >
        <span className="font-sans font-medium text-[var(--color-text-1)]">{label}:</span>
        <span className="flex items-center gap-1">
          {icon}
          <span>{text}</span>
        </span>
      </div>
    );
  };

  return (
    <div className={`p-5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] space-y-5 shadow-xs ${className}`}>
      {/* Header & Badges */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-border)] pb-4">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-lg bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
            <Utensils className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-semibold text-[var(--color-text-1)]">
                Ingredient Intelligence & Recipe Understanding
              </h3>
              <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-[var(--accent-cyan-dim)] text-[var(--color-text-accent)] border border-[var(--accent-cyan)]/30 whitespace-nowrap">
                Visible &amp; Recipe
              </span>
            </div>
            <p className="text-xs text-[var(--color-text-3)] mt-0.5">
              Distinguishes visible surface components from canonical recipe references
            </p>
          </div>
        </div>

        {data && (
          <div className="flex items-center gap-2 text-xs">
            {data.dish_display_name && (
              <span className="px-2.5 py-1 rounded-md bg-[var(--color-surface-2)] border border-[var(--color-border)] text-[var(--color-text-1)] font-semibold">
                🍽️ {data.dish_display_name}
              </span>
            )}
            <span className="px-2.5 py-1 rounded-md bg-[var(--color-surface-2)] border border-[var(--color-border)] text-[var(--color-text-3)] font-mono">
              {data.processing_time_ms.toFixed(0)} ms
            </span>
          </div>
        )}
      </div>

      {/* Control & Filter Bar */}
      <div className="p-3.5 rounded-lg bg-[var(--color-surface-2)] border border-[var(--color-border)] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Tabs */}
          <div className="inline-flex rounded-lg p-1 bg-[var(--color-surface)] border border-[var(--color-border)]">
            <button
              type="button"
              onClick={() => setActiveTab('all')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                activeTab === 'all'
                  ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30'
                  : 'text-[var(--color-text-3)] hover:text-[var(--color-text-1)]'
              }`}
            >
              All Components ({data?.ingredients_count ?? 0})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('visual')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'visual'
                  ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30'
                  : 'text-[var(--color-text-3)] hover:text-[var(--color-text-1)]'
              }`}
            >
              <Eye className="w-3 h-3" />
              Visually Detected ({data?.visually_detected_count ?? 0})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('recipe')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'recipe'
                  ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30'
                  : 'text-[var(--color-text-3)] hover:text-[var(--color-text-1)]'
              }`}
            >
              <BookOpen className="w-3 h-3" />
              Recipe Reference ({data?.recipe_inferred_count ?? 0})
            </button>
          </div>

          {/* Recipe Knowledge Toggle */}
          <div className="flex items-center gap-3">
            <label className="flex items-center gap-1.5 text-xs text-[var(--color-text-2)] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={includeRecipeReference}
                onChange={(e) => setIncludeRecipeReference(e.target.checked)}
                className="rounded-sm border-[var(--color-border)] text-cyan-500 focus:ring-cyan-500"
              />
              Include Canonical Recipe Data
            </label>

            <button
              type="button"
              onClick={handleApplySettings}
              disabled={isLoading}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-cyan-500/10 text-cyan-300 hover:bg-cyan-500/20 border border-cyan-500/30 transition-colors cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              Re-analyze
            </button>
          </div>
        </div>
      </div>

      {/* Error state */}
      {errorMessage && (
        <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Loading state */}
      {isLoading && (
        <div className="py-8 flex flex-col items-center justify-center gap-2 text-[var(--color-text-3)]">
          <RefreshCw className="w-6 h-6 animate-spin text-cyan-400" />
          <span className="text-xs">Analyzing surface pixels and cross-referencing culinary recipe database...</span>
        </div>
      )}

      {/* Results Content */}
      {!isLoading && data && (
        <div className="space-y-5">
          {/* Dietary Compliance Banner */}
          {dietary && (
            <div className="p-3.5 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-border)] space-y-2.5 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[var(--color-text-1)] uppercase tracking-wider flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
                  Conservative Dietary Assessment
                </span>
                <span className="text-[10px] font-mono text-[var(--color-text-3)]">
                  Status: {dietary.evidence_status}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
                {renderDietaryChip('Vegetarian', dietary.vegetarian)}
                {renderDietaryChip('Vegan', dietary.vegan)}
                {renderDietaryChip('Gluten-Free', dietary.gluten_free)}
                {renderDietaryChip('Dairy-Free', dietary.dairy_free)}
                {renderDietaryChip('Nut-Free', dietary.nut_free)}
              </div>

              {dietary.notes && (
                <p className="text-[11px] text-[var(--color-text-3)] italic">
                  * {dietary.notes}
                </p>
              )}
            </div>
          )}

          {/* Potential Allergens Banner */}
          {data.potential_allergens.length > 0 && (
            <div className="p-3.5 rounded-xl bg-[var(--color-surface-2)] border border-amber-500/30 flex items-start gap-2.5 text-xs shadow-xs">
              <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <span className="font-semibold text-amber-300">
                  Potential Canonical Allergens:
                </span>
                <div className="flex flex-wrap gap-1.5 mt-1">
                  {data.potential_allergens.map((alg) => (
                    <span
                      key={alg}
                      className="px-2 py-0.5 rounded-md bg-[var(--color-surface-1)] border border-amber-500/30 text-amber-200 text-[11px] font-mono capitalize"
                    >
                      {alg}
                    </span>
                  ))}
                </div>
                <p className="text-[10px] text-[var(--color-text-3)]">
                  Informational reference only. Optical recognition cannot detect microscopic traces, shared fryers, or guarantee allergen absence.
                </p>
              </div>
            </div>
          )}

          {/* Recipe Variations Accordion */}
          {recipe && recipe.variations.length > 0 && (
            <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-2)] overflow-hidden shadow-xs">
              <button
                type="button"
                onClick={() => setShowVariations(!showVariations)}
                className="w-full p-3 flex items-center justify-between text-xs font-medium text-[var(--color-text-1)] hover:bg-[var(--color-surface-3)] transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <BookOpen className="w-3.5 h-3.5 text-cyan-400" />
                  Recipe Variations & Preparations ({recipe.variations.length})
                </span>
                {showVariations ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>

              {showVariations && (
                <div className="p-3.5 border-t border-[var(--color-border)] space-y-3 bg-[var(--color-surface-1)]">
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                    {recipe.variations.map((v) => {
                      const isSelected = selectedVariationId === v.variation_id;
                      return (
                        <div
                          key={v.variation_id}
                          onClick={() => setSelectedVariationId(isSelected ? null : v.variation_id)}
                          className={`p-3 rounded-lg border transition-all cursor-pointer text-xs ${
                            isSelected
                              ? 'border-cyan-500 bg-cyan-500/15'
                              : 'border-[var(--color-border)] bg-[var(--color-surface-2)] hover:border-[var(--color-border-hover)]'
                          }`}
                        >
                          <div className="flex items-center justify-between mb-1">
                            <strong className="text-[var(--color-text-1)]">{v.variation_name}</strong>
                          </div>
                          <p className="text-[11px] text-[var(--color-text-3)] line-clamp-2 mb-2">
                            {v.description}
                          </p>
                          {v.added_ingredients.length > 0 && (
                            <div className="text-[10px] text-cyan-300 font-mono">
                              + Added: {v.added_ingredients.join(', ')}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {selectedVariation && (
                    <div className="p-3 rounded-lg bg-[var(--color-surface-2)] border border-cyan-500/30 text-xs space-y-1.5">
                      <strong className="text-cyan-300 font-medium">Variation Details: {selectedVariation.variation_name}</strong>
                      <p className="text-[var(--color-text-2)]">{selectedVariation.description}</p>
                      {selectedVariation.dietary_impact && (
                        <p className="text-[11px] text-[var(--color-text-3)] italic">
                          Dietary Impact: {selectedVariation.dietary_impact.notes || 'Modified compliance profile'}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Grouped Ingredients Taxonomy */}
          <div className="space-y-4">
            {Object.keys(groupedIngredients).length === 0 ? (
              <div className="p-4 rounded-lg bg-[var(--color-surface-2)] text-center text-xs text-[var(--color-text-3)]">
                No ingredients found matching the selected filter tab.
              </div>
            ) : (
              Object.entries(groupedIngredients).map(([category, items]) => (
                <div key={category} className="space-y-2">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-3)] font-mono border-b border-[var(--color-border)] pb-1.5 flex items-center justify-between">
                    <span>{category}</span>
                    <span className="text-[10px] font-normal">{items.length} item{items.length !== 1 ? 's' : ''}</span>
                  </h4>

                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                    {items.map((ing) => {
                      const isVisual = ing.source === 'visually_detected';
                      return (
                        <div
                          key={ing.ingredient_id}
                          className="p-3.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-2)] hover:border-[var(--color-border-hover)] hover:bg-[var(--color-surface-3)] transition-all space-y-2 text-xs shadow-xs"
                        >
                          {/* Name & Source Badge */}
                          <div className="flex items-start justify-between gap-1.5">
                            <span className="font-semibold text-[var(--color-text-1)] capitalize">
                              {ing.display_name}
                            </span>
                            {isVisual ? (
                              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 flex items-center gap-1 shrink-0">
                                <Eye className="w-2.5 h-2.5" /> Visual
                              </span>
                            ) : (
                              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-300 border border-amber-500/20 flex items-center gap-1 shrink-0">
                                <BookOpen className="w-2.5 h-2.5" /> Recipe
                              </span>
                            )}
                          </div>

                          {/* Metric Detail Line */}
                          <div className="flex items-center justify-between text-[11px] font-mono text-[var(--color-text-3)]">
                            {isVisual ? (
                              <>
                                <span>Conf: {ing.confidence_percentage || `${((ing.confidence || 0) * 100).toFixed(1)}%`}</span>
                                {ing.area_percentage !== undefined && ing.area_percentage !== null && (
                                  <span>Area: {ing.area_percentage}%</span>
                                )}
                              </>
                            ) : (
                              <span className="text-[10px] truncate" title={ing.provenance || 'Canonical reference'}>
                                Ref: {ing.provenance || 'Standard Recipe'}
                              </span>
                            )}
                          </div>

                          {/* Allergens tag if any */}
                          {ing.common_allergens && ing.common_allergens.length > 0 && (
                            <div className="flex flex-wrap gap-1 pt-1 border-t border-[var(--color-border)]">
                              {ing.common_allergens.map((alg) => (
                                <span
                                  key={alg}
                                  className="text-[9px] font-mono px-1.5 py-0.2 rounded bg-rose-500/10 text-rose-300 border border-rose-500/20 capitalize"
                                >
                                  Contains: {alg}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Model Provenance & Status Disclosure */}
          {data.model_metadata && (
            <div className="p-3 rounded-lg bg-[var(--color-surface-2)] border border-[var(--color-border)] font-mono text-[10px] text-[var(--color-text-3)] space-y-1">
              <div>
                <strong className="text-[var(--color-text-2)]">Segmenter Status: </strong>
                <span>{data.model_metadata.ingredient_segmenter?.status || 'initialized_baseline'}</span>
                <span className="opacity-70"> ({data.model_metadata.ingredient_segmenter?.architecture})</span>
              </div>
              <div className="text-[9px] opacity-70">
                {data.model_metadata.ingredient_segmenter?.note}
              </div>
            </div>
          )}

          {/* Scientific Limitation Disclaimer */}
          <div className="p-3.5 rounded-lg bg-cyan-500/5 border border-cyan-500/15 flex items-start gap-2.5 text-[11px] text-[var(--color-text-3)]">
            <Info className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
            <div className="space-y-1 leading-relaxed">
              <strong className="text-cyan-300/90 font-medium">Scientific & Clinical Disclaimers:</strong>
              {data.disclaimers.map((d, idx) => (
                <p key={idx}>• {d}</p>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

