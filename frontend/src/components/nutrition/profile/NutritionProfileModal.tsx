'use client';

import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Flame, Loader2, Settings, ShieldCheck, Sliders, Target, Utensils, X } from 'lucide-react';
import type { DietaryPreferences, NutritionTargets, UserNutritionProfile } from '@/types/nutrition';
import { acknowledgeDisclaimer, updateNutritionProfile } from '@/services/nutritionApi';

interface NutritionProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  profile: UserNutritionProfile;
  onProfileUpdated: (updated: UserNutritionProfile) => void;
}

// Match the planner's meal weights, redistributing the snack when omitted.
function mealWeights(includeSnack: boolean) {
  const weights = [['Breakfast', 25], ['Lunch', 35], ['Snack', 10], ['Dinner', 30]] as const;
  return weights.filter(([name]) => includeSnack || name !== 'Snack')
    .map(([name, weight]) => name + ' (' + Number((weight * 100 / (includeSnack ? 100 : 90)).toFixed(2)) + '%)')
    .join(', ');
}

const AVAILABLE_CUISINES = [
  'american',
  'chinese',
  'french',
  'greek',
  'indian',
  'italian',
  'japanese',
  'mediterranean',
  'mexican',
  'spanish',
  'thai',
  'vietnamese',
];

const SUPPORTED_CATEGORIES: Array<{ id: string; label: string; desc: string }> = [
  { id: 'breakfast', label: 'Breakfast', desc: 'Morning energizing meal' },
  { id: 'lunch', label: 'Lunch', desc: 'Midday balanced fuel' },
  { id: 'snack', label: 'Snacks', desc: 'Light intermediate fuel' },
  { id: 'dinner', label: 'Dinner', desc: 'Evening restorative meal' },
];

const SUPPORTED_GOALS: Array<{ id: string; label: string; desc: string }> = [
  { id: 'maintenance', label: 'Maintenance', desc: 'Maintain current weight and energy balance' },
  { id: 'muscle_gain', label: 'Muscle Gain', desc: 'Support active lean tissue synthesis' },
  { id: 'weight_management', label: 'Weight Management', desc: 'Conscious caloric control' },
  { id: 'balanced_nutrition', label: 'Balanced Nutrition', desc: 'Harmonious macronutrient distribution' },
  { id: 'general_wellness', label: 'General Wellness', desc: 'Sustained daily vitality & micronutrient density' },
];

export const NutritionProfileModal: React.FC<NutritionProfileModalProps> = (props) =>
  props.isOpen ? <NutritionProfileModalContent {...props} /> : null;

const NutritionProfileModalContent: React.FC<NutritionProfileModalProps> = ({
  isOpen,
  onClose,
  profile,
  onProfileUpdated,
}) => {
  // Local form state
  const [targets, setTargets] = useState<NutritionTargets>(profile.targets);
  const [dietary, setDietary] = useState<DietaryPreferences>(profile.dietary);
  const [preferredMealCategories, setPreferredMealCategories] = useState<string[]>(
    profile.preferred_meal_categories || []
  );
  const [nutritionGoals, setNutritionGoals] = useState<string[]>(
    profile.nutrition_goals || []
  );
  const [disclaimerAck, setDisclaimerAck] = useState<boolean>(profile.disclaimer_acknowledged);

  const [newExclusion, setNewExclusion] = useState('');
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successNotice, setSuccessNotice] = useState(false);


  // Escape key handler
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleTargetChange = (key: keyof NutritionTargets, val: string) => {
    const num = parseFloat(val);
    setTargets((prev) => ({
      ...prev,
      [key]: isNaN(num) ? 0 : num,
    }));
  };

  const handleToggleDietary = (flag: keyof DietaryPreferences) => {
    setDietary((prev) => ({
      ...prev,
      [flag]: !prev[flag],
    }));
  };

  const handleToggleCuisine = (cuisine: string) => {
    setDietary((prev) => {
      const exists = prev.preferred_cuisines.includes(cuisine);
      return {
        ...prev,
        preferred_cuisines: exists
          ? prev.preferred_cuisines.filter((c) => c !== cuisine)
          : [...prev.preferred_cuisines, cuisine],
      };
    });
  };

  const handleAddExclusion = (e: React.KeyboardEvent | React.MouseEvent) => {
    if ('key' in e && e.key !== 'Enter') return;
    e.preventDefault();
    const clean = newExclusion.trim().toLowerCase();
    if (!clean) return;
    if (!dietary.excluded_ingredients.includes(clean)) {
      setDietary((prev) => ({
        ...prev,
        excluded_ingredients: [...prev.excluded_ingredients, clean],
      }));
    }
    setNewExclusion('');
  };

  const handleRemoveExclusion = (item: string) => {
    setDietary((prev) => ({
      ...prev,
      excluded_ingredients: prev.excluded_ingredients.filter((i) => i !== item),
    }));
  };

  const handleToggleCategory = (catId: string) => {
    setPreferredMealCategories((prev) =>
      prev.includes(catId) ? prev.filter((c) => c !== catId) : [...prev, catId]
    );
  };

  const handleClearCategories = () => {
    setPreferredMealCategories([]);
  };

  const handleToggleGoal = (goalId: string) => {
    setNutritionGoals((prev) =>
      prev.includes(goalId) ? prev.filter((g) => g !== goalId) : [...prev, goalId]
    );
  };

  const handleClearGoals = () => {
    setNutritionGoals([]);
  };

  const handleAcknowledge = async () => {
    try {
      const res = await acknowledgeDisclaimer();
      setDisclaimerAck(true);
      onProfileUpdated(res);
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Disclaimer acknowledgement failed');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setErrorMessage(null);

      // Validate targets bounds
      if (targets.calories_kcal < 500 || targets.calories_kcal > 5000) {
        throw new Error('Calories target must be between 500 and 5,000 kcal.');
      }
      if (targets.protein_g < 10 || targets.protein_g > 400) {
        throw new Error('Protein target must be between 10g and 400g.');
      }
      if (targets.carbohydrates_g < 10 || targets.carbohydrates_g > 600) {
        throw new Error('Carbohydrates target must be between 10g and 600g.');
      }
      if (targets.fat_g < 10 || targets.fat_g > 300) {
        throw new Error('Fat target must be between 10g and 300g.');
      }

      const updated = await updateNutritionProfile({
        targets,
        dietary,
        preferred_meal_categories: preferredMealCategories,
        nutrition_goals: nutritionGoals,
      });

      onProfileUpdated(updated);
      setSuccessNotice(true);
      setTimeout(() => {
        onClose();
      }, 500);
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to save profile changes.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-settings-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200"
    >
      <div className="relative w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl border border-[var(--color-line-strong)] bg-[var(--color-surface-1)] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--color-line)] p-5">
          <div className="flex items-center gap-2.5">
            <div className="rounded-xl p-2 bg-[var(--color-accent)]/10 text-[var(--color-accent)] border border-[var(--color-accent)]/20">
              <Settings className="w-5 h-5" />
            </div>
            <div>
              <h3 id="profile-settings-title" className="text-base font-bold text-[var(--color-text)]">
                Nutrition Profile &amp; Dietary Targets
              </h3>
              <p className="text-xs text-[var(--color-text-3)] font-mono">
                Configure your personalized targets, dietary restrictions, and meal schedule
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[var(--color-text-3)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-2)] transition-colors focus:outline-hidden"
            aria-label="Close settings"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body (Scrollable) */}
        <form onSubmit={handleSubmit} className="overflow-y-auto p-5 space-y-6 flex-1">
          {errorMessage && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-400 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {successNotice && (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-400 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Nutrition profile updated successfully!</span>
            </div>
          )}

          {/* Section 1: Daily Nutritional Targets */}
          <div className="space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-3)] flex items-center gap-1.5">
              <Flame className="w-3.5 h-3.5 text-amber-400" />
              Daily Intake Targets
            </h4>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {/* Calories */}
              <div className="space-y-1">
                <label className="text-xs text-[var(--color-text-2)] font-medium">Energy (kcal)</label>
                <input
                  type="number"
                  min="500"
                  max="5000"
                  step="50"
                  value={targets.calories_kcal}
                  onChange={(e) => handleTargetChange('calories_kcal', e.target.value)}
                  className="w-full rounded-xl border border-[var(--color-ctrl-border,#667794)] bg-[var(--color-surface-2)] px-3 py-2 text-xs font-mono text-[var(--color-text)]"
                />
              </div>

              {/* Protein */}
              <div className="space-y-1">
                <label className="text-xs text-[var(--color-text-2)] font-medium">Protein (g)</label>
                <input
                  type="number"
                  min="10"
                  max="400"
                  step="5"
                  value={targets.protein_g}
                  onChange={(e) => handleTargetChange('protein_g', e.target.value)}
                  className="w-full rounded-xl border border-[var(--color-ctrl-border,#667794)] bg-[var(--color-surface-2)] px-3 py-2 text-xs font-mono text-[var(--color-text)]"
                />
              </div>

              {/* Carbs */}
              <div className="space-y-1">
                <label className="text-xs text-[var(--color-text-2)] font-medium">Carbohydrates (g)</label>
                <input
                  type="number"
                  min="10"
                  max="600"
                  step="10"
                  value={targets.carbohydrates_g}
                  onChange={(e) => handleTargetChange('carbohydrates_g', e.target.value)}
                  className="w-full rounded-xl border border-[var(--color-ctrl-border,#667794)] bg-[var(--color-surface-2)] px-3 py-2 text-xs font-mono text-[var(--color-text)]"
                />
              </div>

              {/* Fat */}
              <div className="space-y-1">
                <label className="text-xs text-[var(--color-text-2)] font-medium">Lipids / Fat (g)</label>
                <input
                  type="number"
                  min="10"
                  max="300"
                  step="5"
                  value={targets.fat_g}
                  onChange={(e) => handleTargetChange('fat_g', e.target.value)}
                  className="w-full rounded-xl border border-[var(--color-ctrl-border,#667794)] bg-[var(--color-surface-2)] px-3 py-2 text-xs font-mono text-[var(--color-text)]"
                />
              </div>

              {/* Fiber */}
              <div className="space-y-1">
                <label className="text-xs text-[var(--color-text-2)] font-medium">Dietary Fiber (g)</label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="2"
                  value={targets.fiber_g ?? 28}
                  onChange={(e) => handleTargetChange('fiber_g', e.target.value)}
                  className="w-full rounded-xl border border-[var(--color-ctrl-border,#667794)] bg-[var(--color-surface-2)] px-3 py-2 text-xs font-mono text-[var(--color-text)]"
                />
              </div>

              {/* Sodium */}
              <div className="space-y-1">
                <label className="text-xs text-[var(--color-text-2)] font-medium">Sodium Limit (mg)</label>
                <input
                  type="number"
                  min="0"
                  max="5000"
                  step="100"
                  value={targets.sodium_mg ?? 2300}
                  onChange={(e) => handleTargetChange('sodium_mg', e.target.value)}
                  className="w-full rounded-xl border border-[var(--color-ctrl-border,#667794)] bg-[var(--color-surface-2)] px-3 py-2 text-xs font-mono text-[var(--color-text)]"
                />
              </div>
            </div>
          </div>

          {/* Section 2: Dietary Constraints (5 Authentic Flags) */}
          <div className="space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-3)] flex items-center gap-1.5">
              <Sliders className="w-3.5 h-3.5 text-cyan-400" />
              Authentic Dietary Restrictions
            </h4>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {[
                { key: 'is_vegetarian', label: 'Vegetarian' },
                { key: 'is_vegan', label: 'Strict Vegan' },
                { key: 'is_gluten_free', label: 'Gluten-Free' },
                { key: 'is_dairy_free', label: 'Dairy-Free' },
                { key: 'is_nut_free', label: 'Nut-Free' },
              ].map((item) => {
                const isActive = dietary[item.key as keyof DietaryPreferences] as boolean;
                return (
                  <button
                    type="button"
                    key={item.key}
                    onClick={() => handleToggleDietary(item.key as keyof DietaryPreferences)}
                    className={`p-2.5 rounded-xl border text-xs font-medium flex items-center justify-between transition-all ${
                      isActive
                        ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                        : 'border-[var(--color-line)] bg-[var(--color-surface-2)] text-[var(--color-text-2)] hover:border-[var(--color-line-strong)]'
                    }`}
                  >
                    <span>{item.label}</span>
                    <span
                      className={`h-2 w-2 rounded-full ${
                        isActive ? 'bg-emerald-400 shadow-[0_0_8px_#34D399]' : 'bg-[var(--color-surface-3)]'
                      }`}
                    />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Section: Preferred Meal Categories */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-3)] flex items-center gap-1.5">
                <Utensils className="w-3.5 h-3.5 text-cyan-400" />
                Preferred Meal Categories ({preferredMealCategories.length} selected)
              </h4>
              {preferredMealCategories.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearCategories}
                  className="text-[11px] text-[var(--color-accent)] hover:underline cursor-pointer"
                >
                  Clear all
                </button>
              )}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {SUPPORTED_CATEGORIES.map((cat) => {
                const isSelected = preferredMealCategories.includes(cat.id);
                return (
                  <button
                    type="button"
                    key={cat.id}
                    onClick={() => handleToggleCategory(cat.id)}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      isSelected
                        ? 'border-cyan-500/40 bg-cyan-500/10 text-cyan-300 ring-1 ring-cyan-500/30'
                        : 'border-[var(--color-line)] bg-[var(--color-surface-2)] text-[var(--color-text-3)] hover:text-[var(--color-text)]'
                    }`}
                  >
                    <div className="font-semibold text-xs text-[var(--color-text)]">{cat.label}</div>
                    <div className="text-[10px] opacity-80 mt-0.5">{cat.desc}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Section: Personal Nutrition Goals */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-3)] flex items-center gap-1.5">
                  <Target className="w-3.5 h-3.5 text-[var(--accent-purple,#9285FF)]" />
                  Personal Nutrition Goals ({nutritionGoals.length} selected)
                </h4>
                <p className="text-[11px] text-[var(--color-text-3)] mt-0.5">
                  User-defined organizational goals. Selecting goals does not automatically alter targets or prescribe medical advice.
                </p>
              </div>
              {nutritionGoals.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearGoals}
                  className="text-[11px] text-[var(--color-accent)] hover:underline cursor-pointer shrink-0 ml-2"
                >
                  Clear all
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {SUPPORTED_GOALS.map((goal) => {
                const isSelected = nutritionGoals.includes(goal.id);
                return (
                  <button
                    type="button"
                    key={goal.id}
                    onClick={() => handleToggleGoal(goal.id)}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      isSelected
                        ? 'border-[var(--accent-purple)]/50 bg-[var(--accent-purple)]/10 text-[var(--accent-purple)] ring-1 ring-[var(--accent-purple)]/30'
                        : 'border-[var(--color-line)] bg-[var(--color-surface-2)] text-[var(--color-text-3)] hover:text-[var(--color-text)]'
                    }`}
                  >
                    <div className="font-semibold text-xs text-[var(--color-text)]">{goal.label}</div>
                    <div className="text-[10px] opacity-80 mt-0.5">{goal.desc}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Section 3: Meal Frequency */}
          <div className="space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-3)]">
              Daily Meal Frequency
            </h4>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setDietary((prev) => ({ ...prev, meal_frequency: 3 }))}
                className={`p-3 rounded-xl border text-left transition-all ${
                  dietary.meal_frequency === 3
                    ? 'border-[var(--color-accent)] bg-[var(--color-accent)]/10 text-[var(--color-text)]'
                    : 'border-[var(--color-line)] bg-[var(--color-surface-2)] text-[var(--color-text-3)]'
                }`}
              >
                <div className="font-semibold text-xs">3 Meals / Day</div>
                <div className="text-[11px] opacity-80">{mealWeights(false)}</div>
              </button>

              <button
                type="button"
                onClick={() => setDietary((prev) => ({ ...prev, meal_frequency: 4 }))}
                className={`p-3 rounded-xl border text-left transition-all ${
                  dietary.meal_frequency === 4
                    ? 'border-[var(--color-accent)] bg-[var(--color-accent)]/10 text-[var(--color-text)]'
                    : 'border-[var(--color-line)] bg-[var(--color-surface-2)] text-[var(--color-text-3)]'
                }`}
              >
                <div className="font-semibold text-xs">4 Meals / Day</div>
                <div className="text-[11px] opacity-80">{mealWeights(true)}</div>
              </button>
            </div>
          </div>

          {/* Section 4: Preferred Cuisines */}
          <div className="space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-3)]">
              Preferred Cuisines (+15 pts Recommendation Bonus)
            </h4>
            <div className="flex flex-wrap gap-1.5">
              {AVAILABLE_CUISINES.map((cuisine) => {
                const isSelected = dietary.preferred_cuisines.includes(cuisine);
                return (
                  <button
                    type="button"
                    key={cuisine}
                    onClick={() => handleToggleCuisine(cuisine)}
                    className={`px-3 py-1.5 rounded-lg border text-xs capitalize transition-all ${
                      isSelected
                        ? 'border-cyan-500/40 bg-cyan-500/10 text-cyan-300 font-semibold'
                        : 'border-[var(--color-line)] bg-[var(--color-surface-2)] text-[var(--color-text-3)] hover:text-[var(--color-text)]'
                    }`}
                  >
                    {cuisine}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Section 5: Ingredient Discovery Exclusions */}
          <div className="space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-3)]">
              Ingredient Discovery Exclusions
            </h4>
            <div className="flex items-center gap-2">
              <input
                type="text"
                placeholder="e.g. peanuts, shrimp, mushrooms..."
                value={newExclusion}
                onChange={(e) => setNewExclusion(e.target.value)}
                onKeyDown={handleAddExclusion}
                  className="min-w-0 flex-1 rounded-xl border border-[var(--color-ctrl-border,#667794)] bg-[var(--color-surface-2)] px-3 py-2 text-xs text-[var(--color-text)] focus:border-[var(--color-accent)] focus:outline-hidden"
              />
              <button
                type="button"
                onClick={handleAddExclusion}
                className="px-3 py-2 rounded-xl text-xs font-medium border border-[var(--color-line)] bg-[var(--color-surface-2)] text-[var(--color-text)] hover:bg-[var(--color-surface-3)] transition-colors"
              >
                Add
              </button>
            </div>

            {dietary.excluded_ingredients.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {dietary.excluded_ingredients.map((item) => (
                  <span
                    key={item}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-rose-500/30 bg-rose-500/10 text-xs font-mono text-rose-300"
                  >
                    <span>{item}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveExclusion(item)}
                      className="hover:text-white"
                      aria-label={`Remove exclusion ${item}`}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Section 6: Advisory Disclaimer Status */}
          <div className="rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                <span className="text-xs font-semibold text-[var(--color-text)]">
                  Scientific Disclaimer Acknowledgement
                </span>
              </div>
              <p className="text-[11px] text-[var(--color-text-3)]">
                {disclaimerAck
                  ? 'Advisory acknowledged. FoodVision AI is for educational nutritional estimation only.'
                  : 'Pending acknowledgement. Please acknowledge before clinical relying on targets.'}
              </p>
            </div>

            {!disclaimerAck && (
              <button
                type="button"
                onClick={handleAcknowledge}
                className="px-3 py-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 text-xs font-semibold text-amber-300 hover:bg-amber-500/20 transition-colors"
              >
                Acknowledge Now
              </button>
            )}
          </div>
        </form>

        {/* Footer Actions */}
        <div className="flex items-center justify-end gap-3 p-4 border-t border-[var(--color-line)] bg-[var(--color-surface-1)]">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-medium text-[var(--color-text-2)] hover:bg-[var(--color-surface-2)] transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-[var(--color-accent)] hover:brightness-110 text-[var(--color-on-accent)] shadow-sm transition-all disabled:opacity-50 cursor-pointer"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
            <span>{saving ? 'Saving Changes...' : 'Save Nutrition Profile'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

