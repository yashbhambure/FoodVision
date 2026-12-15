'use client';

import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  BookOpen,
  Calculator,
  CheckCircle2,
  ChefHat,
  Clock,
  Flame,
  Info,
  Loader2,
  Plus,
  Sparkles,
  Timer,
  Trash2,
  Utensils,
  X,
} from 'lucide-react';
import {
  calculateRecipeNutrition,
  generateRecipeSuggestion,
  saveDishRecipe,
} from '@/services/api';
import {
  type CustomDishRecipe,
  type RecipeIngredient,
  type RecipeNutritionEstimate,
  type RecipeProvenance,
  type RecipeStep,
  SUPPORTED_RECIPE_UNITS,
  type TaughtDishItem,
} from '@/types';

interface RecipeEditorModalProps {
  dish: TaughtDishItem;
  isOpen: boolean;
  onClose: () => void;
  onSaved: (updatedDish: TaughtDishItem) => void;
}

const COMMON_DIETARY_TAGS = [
  'Vegetarian',
  'Vegan',
  'Gluten-Free',
  'Dairy-Free',
  'Nut-Free',
  'Low-Carb',
  'High-Protein',
  'Keto',
];

export const RecipeEditorModal: React.FC<RecipeEditorModalProps> = ({
  dish,
  isOpen,
  onClose,
  onSaved,
}) => {
  const existingRecipe = dish.recipe;

  // Form State
  const [dishName, setDishName] = useState<string>(existingRecipe?.dish_name || dish.name);
  const [description, setDescription] = useState<string>(existingRecipe?.description || dish.description || '');
  const [cuisine, setCuisine] = useState<string>(existingRecipe?.cuisine || dish.cuisine || '');
  const [category, setCategory] = useState<string>(existingRecipe?.category || dish.category || 'Main Course');
  const [servings, setServings] = useState<number>(existingRecipe?.servings || dish.servings || 2);
  const [prepTime, setPrepTime] = useState<string>(
    existingRecipe?.prep_time_minutes ? String(existingRecipe.prep_time_minutes) : '15'
  );
  const [cookTime, setCookTime] = useState<string>(
    existingRecipe?.cook_time_minutes ? String(existingRecipe.cook_time_minutes) : '20'
  );

  // Ingredients State
  const [ingredients, setIngredients] = useState<RecipeIngredient[]>(
    existingRecipe?.ingredients && existingRecipe.ingredients.length > 0
      ? existingRecipe.ingredients
      : [
          {
            id: 'ing_1',
            name: dish.name,
            quantity: 150,
            unit: 'g',
            preparation_notes: 'cleaned and portioned',
            order: 0,
          },
        ]
  );

  // Steps State (Unified ordered array)
  const [steps, setSteps] = useState<RecipeStep[]>(
    existingRecipe?.steps && existingRecipe.steps.length > 0
      ? existingRecipe.steps
      : existingRecipe?.preparation_steps || existingRecipe?.cooking_steps
        ? [
            ...(existingRecipe.preparation_steps || []),
            ...(existingRecipe.cooking_steps || []),
          ]
        : [
            {
              step_number: 1,
              stage: 'preparation',
              title: 'Mise en place',
              instructions: 'Gather and prepare all ingredients according to recipe specifications.',
              duration_minutes: 10,
            },
            {
              step_number: 2,
              stage: 'cooking',
              title: 'Cook dish',
              instructions: 'Heat skillet over medium flame and cook until golden brown and cooked through.',
              duration_minutes: 15,
              cooking_temperature: 'Medium',
            },
          ]
  );

  // Dietary Flags
  const [dietaryFlags, setDietaryFlags] = useState<string[]>(
    existingRecipe?.dietary_flags || dish.dietary_flags || []
  );

  // Cooking Tips
  const [cookingTips, setCookingTips] = useState<string[]>(
    existingRecipe?.cooking_tips || []
  );
  const [newTipInput, setNewTipInput] = useState<string>('');

  // Provenance
  const [sourceType, setSourceType] = useState<'manual' | 'ai_suggested' | 'verified_reference'>(
    existingRecipe?.provenance?.source_type || 'manual'
  );
  const [sourceName, setSourceName] = useState<string>(existingRecipe?.provenance?.source_name || '');
  const [sourceUrl, setSourceUrl] = useState<string>(existingRecipe?.provenance?.source_url || '');
  const [attribution, setAttribution] = useState<string>(existingRecipe?.provenance?.attribution || '');

  // Live Nutrition Preview State
  const [liveNutrition, setLiveNutrition] = useState<RecipeNutritionEstimate | null>(
    existingRecipe?.nutrition || null
  );
  const [isCalculatingNutrition, setIsCalculatingNutrition] = useState(false);

  // General Status
  const [isSaving, setIsSaving] = useState(false);
  const [isGeneratingAI, setIsGeneratingAI] = useState(false);
  const [showRegenerateConfirm, setShowRegenerateConfirm] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string; retryable?: boolean } | null>(null);

  if (!isOpen) return null;

  // --- Handlers: Ingredients ---
  const handleAddIngredient = () => {
    const newId = `ing_${Date.now()}`;
    setIngredients((prev) => [
      ...prev,
      {
        id: newId,
        name: '',
        quantity: 100,
        unit: 'g',
        preparation_notes: '',
        order: prev.length,
      },
    ]);
  };

  const handleUpdateIngredient = (index: number, field: keyof RecipeIngredient, value: unknown) => {
    setIngredients((prev) => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [field]: value };
      return updated;
    });
  };

  const handleRemoveIngredient = (index: number) => {
    setIngredients((prev) => prev.filter((_, i) => i !== index));
  };

  const handleMoveIngredient = (index: number, direction: 'up' | 'down') => {
    if (direction === 'up' && index === 0) return;
    if (direction === 'down' && index === ingredients.length - 1) return;
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    setIngredients((prev) => {
      const copy = [...prev];
      const temp = copy[index];
      copy[index] = copy[targetIndex];
      copy[targetIndex] = temp;
      return copy;
    });
  };

  // --- Handlers: Steps ---
  const handleAddStep = () => {
    const nextNumber = steps.length + 1;
    setSteps((prev) => [
      ...prev,
      {
        step_number: nextNumber,
        stage: 'cooking',
        title: `Step ${nextNumber}`,
        instructions: '',
        duration_minutes: 10,
      },
    ]);
  };

  const handleUpdateStep = (index: number, field: keyof RecipeStep, value: unknown) => {
    setSteps((prev) => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [field]: value };
      return updated;
    });
  };

  const handleRemoveStep = (index: number) => {
    setSteps((prev) => {
      const filtered = prev.filter((_, i) => i !== index);
      // Re-number steps
      return filtered.map((s, idx) => ({ ...s, step_number: idx + 1 }));
    });
  };

  const handleMoveStep = (index: number, direction: 'up' | 'down') => {
    if (direction === 'up' && index === 0) return;
    if (direction === 'down' && index === steps.length - 1) return;
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    setSteps((prev) => {
      const copy = [...prev];
      const temp = copy[index];
      copy[index] = copy[targetIndex];
      copy[targetIndex] = temp;
      return copy.map((s, idx) => ({ ...s, step_number: idx + 1 }));
    });
  };

  // --- Handlers: Dietary & Tips ---
  const toggleDietaryTag = (tag: string) => {
    setDietaryFlags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleAddTip = () => {
    if (!newTipInput.trim()) return;
    setCookingTips((prev) => [...prev, newTipInput.trim()]);
    setNewTipInput('');
  };

  const handleRemoveTip = (index: number) => {
    setCookingTips((prev) => prev.filter((_, i) => i !== index));
  };

  // --- AI Recipe Generation ---
  const handleGenerateAI = async (confirmed: boolean = false) => {
    // If recipe already exists with ingredients, ask user confirmation before overwriting preview
    if (!confirmed && (existingRecipe || (ingredients.length > 0 && ingredients[0].name.trim().length > 0))) {
      setShowRegenerateConfirm(true);
      return;
    }

    setShowRegenerateConfirm(false);
    setIsGeneratingAI(true);
    setStatusMessage(null);
    try {
      const res = await generateRecipeSuggestion({
        dish_name: dishName.trim() || dish.name,
        cuisine: cuisine.trim() || undefined,
        description: description.trim() || undefined,
        servings: Math.max(1, servings),
        key_ingredients: ingredients.map((i) => i.name).filter(Boolean),
        dietary_preferences: dietaryFlags.length > 0 ? dietaryFlags : undefined,
      });

      const gen = res.recipe || res.suggested_recipe;
      if (res.success && gen) {
        if (gen.dish_name) setDishName(gen.dish_name);
        if (gen.description) setDescription(gen.description);
        if (gen.cuisine) setCuisine(gen.cuisine);
        if (gen.category) setCategory(gen.category);
        if (gen.servings) setServings(gen.servings);
        if (gen.prep_time_minutes) setPrepTime(String(gen.prep_time_minutes));
        if (gen.cook_time_minutes) setCookTime(String(gen.cook_time_minutes));
        if (gen.ingredients && gen.ingredients.length > 0) setIngredients(gen.ingredients);
        if (gen.steps && gen.steps.length > 0) setSteps(gen.steps);
        if (gen.cooking_tips && gen.cooking_tips.length > 0) setCookingTips(gen.cooking_tips);
        if (gen.dietary_flags && gen.dietary_flags.length > 0) setDietaryFlags(gen.dietary_flags);
        if (gen.nutrition) setLiveNutrition(gen.nutrition);

        setSourceType('ai_suggested');
        setSourceName(res.provider_name || 'FoodVision Recipe Intelligence Assistant');
        setAttribution(gen.provenance?.attribution || 'Generated by FoodVision Recipe Engine');

        const modelNote = res.model_name ? ` via ${res.model_name}` : '';
        setStatusMessage({
          type: 'success',
          text: `Generated recipe draft${modelNote}! Review and edit ingredients, measurements, or cooking steps below, then click "Save Recipe".`,
        });
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to generate recipe with AI.';
      setStatusMessage({ type: 'error', text: msg, retryable: true });
    } finally {
      setIsGeneratingAI(false);
    }
  };

  // --- Live Nutrition Calculation ---
  const handleRecalculateNutrition = async () => {
    const validIngs = ingredients.filter((i) => i.name.trim().length > 0 && i.quantity > 0);
    if (validIngs.length === 0) {
      setStatusMessage({ type: 'error', text: 'Add at least one valid ingredient with quantity to calculate nutrition.' });
      return;
    }

    setIsCalculatingNutrition(true);
    try {
      const res = await calculateRecipeNutrition({
        ingredients: validIngs,
        servings: Math.max(1, servings),
      });
      if (res.success && res.nutrition) {
        setLiveNutrition(res.nutrition);
        setStatusMessage({
          type: 'success',
          text: `Calculated energy: ~${Math.round(res.nutrition.calories_kcal || 0)} kcal/portion (${res.nutrition.completeness} assay).`,
        });
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Calculation error.';
      setStatusMessage({ type: 'error', text: msg });
    } finally {
      setIsCalculatingNutrition(false);
    }
  };

  // --- Save Recipe ---
  const handleSaveRecipe = async () => {
    const validIngredients = ingredients.filter((i) => i.name.trim().length > 0);
    if (validIngredients.length === 0) {
      setStatusMessage({ type: 'error', text: 'Please add at least one ingredient to the recipe.' });
      return;
    }

    const validSteps = steps.filter((s) => s.instructions.trim().length >= 3);
    if (validSteps.length === 0) {
      setStatusMessage({ type: 'error', text: 'Please add at least one cooking or prep instruction (min 3 characters).' });
      return;
    }

    setIsSaving(true);
    setStatusMessage(null);

    try {
      // Split steps into preparation and cooking stages
      const prepList = validSteps.filter((s) => s.stage === 'preparation');
      const cookList = validSteps.filter((s) => s.stage === 'cooking');

      const provenancePayload: RecipeProvenance = {
        source_type: sourceType,
        source_name: sourceName.trim() || undefined,
        source_url: sourceUrl.trim() || undefined,
        attribution: attribution.trim() || undefined,
        is_ai_generated: sourceType === 'ai_suggested',
        retrieval_date: new Date().toISOString(),
      };

      const recipePayload: CustomDishRecipe = {
        dish_name: dishName,
        description: description.trim() || undefined,
        cuisine: cuisine.trim() || undefined,
        category: category.trim() || undefined,
        servings: Math.max(1, servings),
        prep_time_minutes: prepTime.trim() ? parseInt(prepTime, 10) : undefined,
        cook_time_minutes: cookTime.trim() ? parseInt(cookTime, 10) : undefined,
        ingredients: validIngredients.map((ing, idx) => ({
          ...ing,
          name: ing.name.trim(),
          order: idx,
        })),
        preparation_steps: prepList,
        cooking_steps: cookList,
        steps: validSteps,
        cooking_tips: cookingTips,
        dietary_flags: dietaryFlags,
        provenance: provenancePayload,
        nutrition: liveNutrition,
        updated_at: new Date().toISOString(),
      };

      const res = await saveDishRecipe(dish.id, recipePayload);
      if (res.success && res.recipe) {
        // Construct updated dish record
        const updatedDishItem: TaughtDishItem = {
          ...dish,
          has_recipe: true,
          ingredient_count: res.recipe.ingredients.length,
          step_count: (res.recipe.preparation_steps?.length || 0) + (res.recipe.cooking_steps?.length || 0),
          cuisine: res.recipe.cuisine,
          servings: res.recipe.servings,
          category: res.recipe.category,
          prep_time_minutes: res.recipe.prep_time_minutes,
          cook_time_minutes: res.recipe.cook_time_minutes,
          dietary_flags: res.recipe.dietary_flags,
          recipe: res.recipe,
        };

        onSaved(updatedDishItem);
        onClose();
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to save recipe.';
      setStatusMessage({ type: 'error', text: msg });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-xs">
      <div
        className="app-panel w-full max-w-4xl max-h-[92vh] flex flex-col rounded-2xl border border-[var(--color-line-strong)] bg-[var(--color-surface-1)] shadow-2xl relative overflow-hidden"
        role="dialog"
        aria-modal="true"
        aria-labelledby="recipe-editor-title"
      >
        <div className="corner-bracket corner-tl" />
        <div className="corner-bracket corner-tr" />
        <div className="corner-bracket corner-bl" />
        <div className="corner-bracket corner-br" />

        {/* Modal Header */}
        <div className="p-5 sm:p-6 border-b border-[var(--color-line)] flex items-center justify-between gap-4 shrink-0 bg-[var(--color-surface-2)]">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-gradient-to-r from-[var(--accent-cyan-dim)] to-[var(--accent-purple-dim)] text-[var(--accent-cyan)] shrink-0">
              <ChefHat className="h-6 w-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="badge-tag badge-cyan">RECIPE INTELLIGENCE STUDIO</span>
                <span className="badge-tag badge-purple">VERSION 3.0</span>
              </div>
              <h2 id="recipe-editor-title" className="text-xl sm:text-2xl font-bold text-[var(--color-text)] tracking-tight mt-1">
                Edit Recipe: {dish.name}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] p-2.5 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] text-[var(--color-text-3)] hover:text-[var(--color-text)] flex items-center justify-center transition-all"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Editor Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-7">
          {/* Status Message */}
          {statusMessage && (
            <div
              className={`p-3.5 sm:p-4 rounded-xl border text-xs font-mono flex items-center justify-between gap-3 ${
                statusMessage.type === 'success'
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                  : 'border-rose-500/40 bg-rose-500/10 text-rose-300'
              }`}
            >
              <div className="flex items-center gap-2.5">
                {statusMessage.type === 'success' ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                ) : (
                  <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
                )}
                <span>{statusMessage.text}</span>
              </div>
              {statusMessage.type === 'error' && statusMessage.retryable && (
                <button
                  type="button"
                  onClick={() => handleGenerateAI(true)}
                  disabled={isGeneratingAI}
                  className="min-h-[36px] px-3 py-1.5 rounded-lg border border-rose-500/50 bg-rose-500/20 text-rose-200 text-xs font-mono hover:bg-rose-500/30 flex items-center gap-1 shrink-0"
                >
                  <Sparkles className="h-3 w-3" />
                  <span>Retry</span>
                </button>
              )}
            </div>
          )}

          {/* Quick AI Suggestion Action Banner */}
          <div className="p-4 sm:p-5 rounded-2xl border border-[var(--accent-purple)]/40 bg-gradient-to-r from-[var(--accent-purple-dim)]/30 to-[var(--accent-cyan-dim)]/20 space-y-3">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="badge-tag badge-purple">AI-ASSISTED RECIPE GENERATION</span>
                  <span className="badge-tag badge-cyan">GOOGLE GEMINI 2.5 FLASH</span>
                </div>
                <h3 className="font-semibold text-sm text-[var(--color-text)] mt-0.5">
                  Generate Structured Recipe with FoodVision AI
                </h3>
                <p className="text-xs text-[var(--color-text-2)] font-mono mt-0.5 max-w-xl">
                  Enter dish name and click generate. AI synthesizes realistic ingredients, culinary units, preparation steps, and cooking times. All generated fields appear in an editable preview for your review before saving.
                </p>
              </div>

              {!showRegenerateConfirm && (
                <button
                  type="button"
                  onClick={() => handleGenerateAI(false)}
                  disabled={isGeneratingAI || !dishName.trim()}
                  className="min-h-[44px] min-w-[44px] px-5 py-2.5 rounded-xl bg-[var(--accent-purple)] text-white font-mono text-xs font-semibold hover:bg-[var(--accent-purple)]/90 transition-all flex items-center gap-2 shrink-0 disabled:opacity-50 shadow-md"
                >
                  {isGeneratingAI ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Generating Recipe Draft...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4" />
                      <span>Generate Recipe</span>
                    </>
                  )}
                </button>
              )}
            </div>

            {/* Regeneration Confirmation Prompt */}
            {showRegenerateConfirm && (
              <div className="p-3.5 rounded-xl border border-amber-500/40 bg-amber-500/10 text-xs font-mono space-y-2">
                <div className="flex items-center gap-2 text-amber-300 font-semibold">
                  <AlertCircle className="h-4 w-4 text-amber-400" />
                  <span>Review Before Regenerating Recipe Draft</span>
                </div>
                <p className="text-[var(--color-text-2)]">
                  You already have ingredient and instruction entries. Generating a new draft will replace the unsaved items in this editor. Your previously saved recipe on disk will not change until you click &quot;Save Recipe&quot;.
                </p>
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => handleGenerateAI(true)}
                    className="min-h-[38px] px-4 py-1.5 rounded-lg bg-[var(--accent-purple)] text-white text-xs font-semibold hover:bg-[var(--accent-purple)]/90"
                  >
                    Confirm &amp; Generate New Draft
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowRegenerateConfirm(false)}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-lg border border-[var(--color-line)] bg-[var(--color-surface-2)] text-[var(--color-text-2)] hover:text-[var(--color-text)] text-xs"
                  >
                    Keep Existing Recipe
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Section 1: Recipe Metadata */}
          <div className="space-y-4">
            <span className="text-xs font-mono font-semibold text-[var(--accent-cyan)] uppercase tracking-wide block">
              1. Dish Profile &amp; Culinary Metadata
            </span>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="text-xs font-mono text-[var(--color-text-3)] uppercase block mb-1 font-medium">
                  Dish Name (Minimum Input)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Grandma's Lasagna"
                  value={dishName}
                  onChange={(e) => setDishName(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] text-xs text-[var(--color-text)] font-mono focus:outline-hidden focus:border-[var(--accent-cyan)]"
                />
              </div>

              <div>
                <label className="text-xs font-mono text-[var(--color-text-3)] uppercase block mb-1 font-medium">
                  Cuisine / Tradition
                </label>
                <input
                  type="text"
                  placeholder="e.g. Italian, South Asian, Mexican"
                  value={cuisine}
                  onChange={(e) => setCuisine(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] text-xs text-[var(--color-text)] font-mono focus:outline-hidden focus:border-[var(--accent-cyan)]"
                />
              </div>

              <div>
                <label className="text-xs font-mono text-[var(--color-text-3)] uppercase block mb-1 font-medium">
                  Category
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] text-xs text-[var(--color-text)] font-mono focus:outline-hidden focus:border-[var(--accent-cyan)]"
                >
                  <option value="Main Course">Main Course</option>
                  <option value="Appetizer">Appetizer</option>
                  <option value="Soup">Soup</option>
                  <option value="Salad">Salad</option>
                  <option value="Dessert">Dessert</option>
                  <option value="Breakfast">Breakfast</option>
                  <option value="Side Dish">Side Dish</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-mono text-[var(--color-text-3)] uppercase block mb-1 font-medium">
                  Servings Count
                </label>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={servings}
                  onChange={(e) => setServings(Math.max(1, parseInt(e.target.value || '1', 10)))}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] text-xs text-[var(--color-text)] font-mono focus:outline-hidden focus:border-[var(--accent-cyan)]"
                />
              </div>

              <div>
                <label className="text-xs font-mono text-[var(--color-text-3)] uppercase block mb-1 font-medium">
                  Times (Prep / Cook Mins)
                </label>
                <div className="flex gap-2">
                  <input
                    type="number"
                    placeholder="Prep"
                    min={0}
                    value={prepTime}
                    onChange={(e) => setPrepTime(e.target.value)}
                    className="w-1/2 min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] text-xs text-[var(--color-text)] font-mono focus:outline-hidden focus:border-[var(--accent-cyan)]"
                  />
                  <input
                    type="number"
                    placeholder="Cook"
                    min={0}
                    value={cookTime}
                    onChange={(e) => setCookTime(e.target.value)}
                    className="w-1/2 min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] text-xs text-[var(--color-text)] font-mono focus:outline-hidden focus:border-[var(--accent-cyan)]"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="text-xs font-mono text-[var(--color-text-3)] uppercase block mb-1 font-medium">
                Short Description / Culinary Notes
              </label>
              <textarea
                rows={2}
                placeholder="Brief summary of dish characteristics, flavor profile, or heritage..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                maxLength={500}
                className="w-full p-3 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] text-xs text-[var(--color-text)] font-mono focus:outline-hidden focus:border-[var(--accent-cyan)] resize-none"
              />
            </div>

            {/* Dietary Tags */}
            <div>
              <label className="text-xs font-mono text-[var(--color-text-3)] uppercase block mb-1.5 font-medium">
                Dietary Flags & Allergen Suitability
              </label>
              <div className="flex flex-wrap gap-2">
                {COMMON_DIETARY_TAGS.map((tag) => {
                  const selected = dietaryFlags.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => toggleDietaryTag(tag)}
                      className={`min-h-[44px] px-3.5 py-1.5 rounded-lg text-xs font-mono transition-all border ${
                        selected
                          ? 'border-[var(--accent-cyan)] bg-[var(--accent-cyan-dim)] text-[var(--accent-cyan)] font-semibold'
                          : 'border-[var(--color-line)] bg-[var(--color-surface-2)] text-[var(--color-text-3)] hover:text-[var(--color-text)]'
                      }`}
                    >
                      {tag}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Section 2: Structured Ingredients */}
          <div className="space-y-4 pt-4 border-t border-[var(--color-line)]">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-xs font-mono font-semibold text-[var(--accent-cyan)] uppercase tracking-wide block">
                  2. Structured Ingredients ({ingredients.length})
                </span>
                <span className="text-xs text-[var(--color-text-3)] font-mono">
                  Supported units: g, kg, ml, litre, teaspoon, tablespoon, cup, piece, slice, pinch, to taste.
                </span>
              </div>
              <button
                type="button"
                onClick={handleAddIngredient}
                className="min-h-[44px] min-w-[44px] px-3.5 py-2 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] text-xs font-mono font-medium text-[var(--accent-cyan)] hover:border-[var(--accent-cyan)] transition-all flex items-center gap-1.5"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Ingredient</span>
              </button>
            </div>

            <div className="space-y-2.5">
              {ingredients.map((ing, idx) => (
                <div
                  key={ing.id || idx}
                  className="p-3.5 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] grid grid-cols-12 gap-2 sm:gap-3 items-center"
                >
                  {/* Order control */}
                  <div className="col-span-1 flex flex-col items-center justify-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => handleMoveIngredient(idx, 'up')}
                      className="p-1 rounded hover:bg-[var(--color-surface-3)] text-[var(--color-text-3)] disabled:opacity-20"
                    >
                      <ArrowUp className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === ingredients.length - 1}
                      onClick={() => handleMoveIngredient(idx, 'down')}
                      className="p-1 rounded hover:bg-[var(--color-surface-3)] text-[var(--color-text-3)] disabled:opacity-20"
                    >
                      <ArrowDown className="h-3 w-3" />
                    </button>
                  </div>

                  {/* Name */}
                  <div className="col-span-5 sm:col-span-4">
                    <input
                      type="text"
                      placeholder="Ingredient name"
                      value={ing.name}
                      onChange={(e) => handleUpdateIngredient(idx, 'name', e.target.value)}
                      className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-[var(--color-line)] bg-[var(--color-surface-1)] text-xs text-[var(--color-text)] font-mono focus:outline-hidden focus:border-[var(--accent-cyan)]"
                    />
                  </div>

                  {/* Quantity */}
                  <div className="col-span-3 sm:col-span-2">
                    <input
                      type="number"
                      step="any"
                      min={0}
                      placeholder="Qty"
                      value={ing.quantity}
                      onChange={(e) =>
                        handleUpdateIngredient(idx, 'quantity', parseFloat(e.target.value || '0'))
                      }
                      className="w-full min-h-[44px] px-2.5 py-2 rounded-lg border border-[var(--color-line)] bg-[var(--color-surface-1)] text-xs text-[var(--color-text)] font-mono focus:outline-hidden focus:border-[var(--accent-cyan)]"
                    />
                  </div>

                  {/* Unit Selector */}
                  <div className="col-span-3 sm:col-span-2">
                    <select
                      value={ing.unit}
                      onChange={(e) => handleUpdateIngredient(idx, 'unit', e.target.value)}
                      className="w-full min-h-[44px] px-2 py-2 rounded-lg border border-[var(--color-line)] bg-[var(--color-surface-1)] text-xs text-[var(--color-text)] font-mono focus:outline-hidden focus:border-[var(--accent-cyan)]"
                    >
                      {SUPPORTED_RECIPE_UNITS.map((u) => (
                        <option key={u} value={u}>
                          {u}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Preparation Notes */}
                  <div className="col-span-10 sm:col-span-2">
                    <input
                      type="text"
                      placeholder="Notes (optional)"
                      value={ing.preparation_notes || ''}
                      onChange={(e) => handleUpdateIngredient(idx, 'preparation_notes', e.target.value)}
                      className="w-full min-h-[44px] px-2.5 py-2 rounded-lg border border-[var(--color-line)] bg-[var(--color-surface-1)] text-xs text-[var(--color-text-2)] font-mono focus:outline-hidden focus:border-[var(--accent-cyan)]"
                    />
                  </div>

                  {/* Delete button */}
                  <div className="col-span-2 sm:col-span-1 flex justify-end">
                    <button
                      type="button"
                      onClick={() => handleRemoveIngredient(idx)}
                      className="min-h-[44px] min-w-[44px] p-2 rounded-lg border border-rose-500/30 text-rose-400 hover:bg-rose-500/10 flex items-center justify-center transition-all"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Section 3: Preparation & Cooking Steps */}
          <div className="space-y-4 pt-4 border-t border-[var(--color-line)]">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-xs font-mono font-semibold text-[var(--accent-cyan)] uppercase tracking-wide block">
                  3. Step-by-Step Instructions ({steps.length})
                </span>
                <span className="text-xs text-[var(--color-text-3)] font-mono">
                  Separate preparation (mise en place) from thermal cooking stages.
                </span>
              </div>
              <button
                type="button"
                onClick={handleAddStep}
                className="min-h-[44px] min-w-[44px] px-3.5 py-2 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] text-xs font-mono font-medium text-[var(--accent-cyan)] hover:border-[var(--accent-cyan)] transition-all flex items-center gap-1.5"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Step</span>
              </button>
            </div>

            <div className="space-y-3.5">
              {steps.map((step, idx) => (
                <div
                  key={step.step_number || idx}
                  className="p-4 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <span className="w-6 h-6 rounded-full bg-[var(--accent-cyan)]/20 text-[var(--accent-cyan)] font-bold flex items-center justify-center text-xs font-mono">
                        {step.step_number}
                      </span>
                      <select
                        value={step.stage}
                        onChange={(e) =>
                          handleUpdateStep(idx, 'stage', e.target.value as 'preparation' | 'cooking')
                        }
                        className="min-h-[44px] px-2.5 py-1.5 rounded-lg border border-[var(--color-line)] bg-[var(--color-surface-1)] text-xs font-mono text-[var(--color-text)] font-semibold"
                      >
                        <option value="preparation">Preparation (Mise en Place)</option>
                        <option value="cooking">Cooking Stage</option>
                      </select>
                      <input
                        type="text"
                        placeholder="Step Title (e.g. Sauté Aromatics)"
                        value={step.title || ''}
                        onChange={(e) => handleUpdateStep(idx, 'title', e.target.value)}
                        className="min-h-[44px] px-3 py-1.5 rounded-lg border border-[var(--color-line)] bg-[var(--color-surface-1)] text-xs font-mono text-[var(--color-text)]"
                      />
                    </div>

                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        placeholder="Mins"
                        min={0}
                        value={step.duration_minutes || ''}
                        onChange={(e) =>
                          handleUpdateStep(
                            idx,
                            'duration_minutes',
                            e.target.value ? parseInt(e.target.value, 10) : undefined
                          )
                        }
                        className="w-20 min-h-[44px] px-2.5 py-1.5 rounded-lg border border-[var(--color-line)] bg-[var(--color-surface-1)] text-xs font-mono text-[var(--color-text)]"
                      />
                      <input
                        type="text"
                        placeholder="Heat/Temp"
                        value={step.cooking_temperature || ''}
                        onChange={(e) => handleUpdateStep(idx, 'cooking_temperature', e.target.value)}
                        className="w-24 min-h-[44px] px-2.5 py-1.5 rounded-lg border border-[var(--color-line)] bg-[var(--color-surface-1)] text-xs font-mono text-[var(--color-text)]"
                      />
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => handleMoveStep(idx, 'up')}
                        className="min-h-[44px] min-w-[44px] p-2 rounded-lg border border-[var(--color-line)] bg-[var(--color-surface-1)] hover:border-[var(--accent-cyan)] text-[var(--color-text-3)] disabled:opacity-20 flex items-center justify-center"
                      >
                        <ArrowUp className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === steps.length - 1}
                        onClick={() => handleMoveStep(idx, 'down')}
                        className="min-h-[44px] min-w-[44px] p-2 rounded-lg border border-[var(--color-line)] bg-[var(--color-surface-1)] hover:border-[var(--accent-cyan)] text-[var(--color-text-3)] disabled:opacity-20 flex items-center justify-center"
                      >
                        <ArrowDown className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveStep(idx)}
                        className="min-h-[44px] min-w-[44px] p-2 rounded-lg border border-rose-500/30 text-rose-400 hover:bg-rose-500/10 flex items-center justify-center"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <textarea
                    rows={2}
                    placeholder="Provide clear step instructions..."
                    value={step.instructions}
                    onChange={(e) => handleUpdateStep(idx, 'instructions', e.target.value)}
                    className="w-full p-3 rounded-lg border border-[var(--color-line)] bg-[var(--color-surface-1)] text-xs text-[var(--color-text)] font-mono focus:outline-hidden focus:border-[var(--accent-cyan)] resize-none"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Section 4: Live Nutrition Estimation */}
          <div className="p-4 sm:p-5 rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface-2)] space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <span className="text-xs font-mono font-semibold text-[var(--accent-cyan)] uppercase tracking-wide block">
                  4. Nutritional Intelligence Preview
                </span>
                <span className="text-xs text-[var(--color-text-3)] font-mono">
                  Calculated automatically across all ingredients per standard serving ({servings} portions).
                </span>
              </div>
              <button
                type="button"
                onClick={handleRecalculateNutrition}
                disabled={isCalculatingNutrition}
                className="min-h-[44px] min-w-[44px] px-3.5 py-2 rounded-xl border border-[var(--accent-cyan)]/40 bg-[var(--accent-cyan-dim)] text-xs font-mono font-semibold text-[var(--accent-cyan)] hover:bg-[var(--accent-cyan-dim)]/80 flex items-center gap-1.5 transition-all self-start sm:self-auto"
              >
                {isCalculatingNutrition ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Calculator className="h-3.5 w-3.5" />
                )}
                <span>Recalculate Nutrition</span>
              </button>
            </div>

            {liveNutrition && (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                <div className="p-3 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-1)] text-xs font-mono">
                  <span className="text-[var(--color-text-3)] block uppercase text-[10px]">Calories</span>
                  <span className="text-base font-bold text-rose-400 block mt-0.5">
                    {liveNutrition.calories_kcal != null ? `${Math.round(liveNutrition.calories_kcal)} kcal` : '—'}
                  </span>
                </div>
                <div className="p-3 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-1)] text-xs font-mono">
                  <span className="text-[var(--color-text-3)] block uppercase text-[10px]">Protein</span>
                  <span className="text-base font-bold text-[var(--color-text)] block mt-0.5">
                    {liveNutrition.protein_g != null ? `${liveNutrition.protein_g}g` : '—'}
                  </span>
                </div>
                <div className="p-3 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-1)] text-xs font-mono">
                  <span className="text-[var(--color-text-3)] block uppercase text-[10px]">Carbs</span>
                  <span className="text-base font-bold text-[var(--color-text)] block mt-0.5">
                    {liveNutrition.carbohydrates_g != null ? `${liveNutrition.carbohydrates_g}g` : '—'}
                  </span>
                </div>
                <div className="p-3 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-1)] text-xs font-mono">
                  <span className="text-[var(--color-text-3)] block uppercase text-[10px]">Total Fat</span>
                  <span className="text-base font-bold text-[var(--color-text)] block mt-0.5">
                    {liveNutrition.fat_g != null ? `${liveNutrition.fat_g}g` : '—'}
                  </span>
                </div>
                <div className="p-3 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-1)] text-xs font-mono">
                  <span className="text-[var(--color-text-3)] block uppercase text-[10px]">Fiber</span>
                  <span className="text-base font-bold text-[var(--color-text)] block mt-0.5">
                    {liveNutrition.fiber_g != null ? `${liveNutrition.fiber_g}g` : '—'}
                  </span>
                </div>
                <div className="p-3 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-1)] text-xs font-mono">
                  <span className="text-[var(--color-text-3)] block uppercase text-[10px]">Assay Match</span>
                  <span className="text-xs font-bold text-emerald-400 block mt-1 uppercase">
                    {liveNutrition.completeness}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Section 5: Provenance & Attribution */}
          <div className="space-y-4 pt-4 border-t border-[var(--color-line)]">
            <span className="text-xs font-mono font-semibold text-[var(--accent-cyan)] uppercase tracking-wide block">
              5. Recipe Provenance & Verified Attribution
            </span>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-xs font-mono text-[var(--color-text-3)] uppercase block mb-1 font-medium">
                  Source Type
                </label>
                <select
                  value={sourceType}
                  onChange={(e) =>
                    setSourceType(e.target.value as 'manual' | 'ai_suggested' | 'verified_reference')
                  }
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] text-xs text-[var(--color-text)] font-mono"
                >
                  <option value="manual">User Manual Authored</option>
                  <option value="ai_suggested">FoodVision AI Suggested</option>
                  <option value="verified_reference">External Recipe Reference</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-mono text-[var(--color-text-3)] uppercase block mb-1 font-medium">
                  Source Name / Chef
                </label>
                <input
                  type="text"
                  placeholder="e.g. Grandma, Food Network, Chef John"
                  value={sourceName}
                  onChange={(e) => setSourceName(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] text-xs text-[var(--color-text)] font-mono"
                />
              </div>

              <div>
                <label className="text-xs font-mono text-[var(--color-text-3)] uppercase block mb-1 font-medium">
                  Reference URL
                </label>
                <input
                  type="url"
                  placeholder="https://..."
                  value={sourceUrl}
                  onChange={(e) => setSourceUrl(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] text-xs text-[var(--color-text)] font-mono"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="p-4 sm:p-5 border-t border-[var(--color-line)] bg-[var(--color-surface-2)] flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
          <div className="text-xs font-mono text-[var(--color-text-3)] flex items-center gap-1.5">
            <Info className="h-3.5 w-3.5 text-emerald-400" />
            <span>Prototype embeddings & checkpoint binding remain locked.</span>
          </div>

          <div className="flex items-center gap-2.5 w-full sm:w-auto">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="min-h-[44px] min-w-[44px] px-4 py-2.5 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-1)] text-xs font-mono font-medium text-[var(--color-text-2)] hover:text-[var(--color-text)] flex-1 sm:flex-none transition-all"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSaveRecipe}
              disabled={isSaving}
              className="min-h-[44px] min-w-[44px] px-6 py-2.5 rounded-xl bg-gradient-to-r from-[var(--accent-cyan)] to-[var(--accent-purple)] text-black text-xs font-mono font-semibold hover:opacity-95 transition-all flex items-center justify-center gap-2 flex-1 sm:flex-none shadow-md disabled:opacity-50"
            >
              {isSaving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Saving Recipe...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Save Recipe Intelligence</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

