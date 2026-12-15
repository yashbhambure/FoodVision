'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  BookmarkCheck,
  CalendarDays,
  CheckCircle2,
  Clock,
  Sparkles,
  UtensilsCrossed,
} from 'lucide-react';
import type {
  DailyNutrientValues,
  DietaryPreferences,
  MealCategory,
  MealPlanDishItem,
  MealPlanResponse,
  MealPlanSlot,
  NutritionTargets,
  PlanningPeriod,
  SavedPlanMetadata,
  UserNutritionProfile,
} from '@/types/nutrition';
import {
  fetchNutritionProfile,
  generateMealPlan,
} from '@/services/nutritionApi';
import { PlannerConfigPanel } from './PlannerConfigPanel';
import { MealPlanOverview } from './MealPlanOverview';
import { DailyPlanLayout } from './DailyPlanLayout';
import { PortionAdjustmentModal } from './PortionAdjustmentModal';
import { MealReplacementModal } from './MealReplacementModal';
import { SavePlanModal } from './SavePlanModal';
import { DisclaimerBanner } from '../common/DisclaimerBanner';

export const MealPlannerView: React.FC = () => {
  const [profile, setProfile] = useState<UserNutritionProfile | null>(null);
  const [activePlan, setActivePlan] = useState<MealPlanResponse | null>(null);

  // Configuration state
  const [period, setPeriod] = useState<PlanningPeriod>('1_day');
  const [singleMealCategory, setSingleMealCategory] = useState<MealCategory>('lunch');
  const [customTargets, setCustomTargets] = useState<Partial<NutritionTargets>>({});
  const [customDietary, setCustomDietary] = useState<Partial<DietaryPreferences>>({});

  // UI state
  const [activeDayIndex, setActiveDayIndex] = useState<number>(0);
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [saveSuccessNotice, setSaveSuccessNotice] = useState<string | null>(null);

  // Modals state
  const [portionModalSlot, setPortionModalSlot] = useState<MealPlanSlot | null>(null);
  const [replaceModalSlot, setReplaceModalSlot] = useState<MealPlanSlot | null>(null);
  const [isSaveModalOpen, setIsSaveModalOpen] = useState(false);

  // Initial load
  useEffect(() => {
    fetchNutritionProfile()
      .then((res) => setProfile(res))
      .catch(() => {});
  }, []);

  // Generate Plan Handler
  const handleGenerate = async (preserveLocks = false) => {
    try {
      setIsGenerating(true);
      setErrorMessage(null);
      setSaveSuccessNotice(null);

      // Collect locked slots from existing plan if requested
      const lockedSlots: MealPlanSlot[] = [];
      if (preserveLocks && activePlan) {
        for (const day of activePlan.days) {
          for (const s of day.slots) {
            if (s.is_locked && s.dish) {
              lockedSlots.push(s);
            }
          }
        }
      }

      const plan = await generateMealPlan({
        period,
        meal_category: period === 'single_meal' ? singleMealCategory : undefined,
        locked_slots: lockedSlots,
        custom_targets: Object.keys(customTargets).length > 0 ? customTargets : undefined,
        custom_dietary: Object.keys(customDietary).length > 0 ? customDietary : undefined,
      });

      setActivePlan(plan);
      setActiveDayIndex(0);
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Meal plan generation failed due to conflicting constraints.'
      );
    } finally {
      setIsGenerating(false);
    }
  };

  // Toggle slot lock status
  const handleToggleLock = (slotId: string) => {
    if (!activePlan) return;
    setActivePlan((prevPlan) => {
      if (!prevPlan) return null;
      const updatedDays = prevPlan.days.map((day) => ({
        ...day,
        slots: day.slots.map((s) => (s.slot_id === slotId ? { ...s, is_locked: !s.is_locked } : s)),
      }));
      return { ...prevPlan, days: updatedDays };
    });
  };

  // Portion saved handler
  const handlePortionSaved = (slotId: string, newGrams: number, newNutrients: DailyNutrientValues) => {
    if (!activePlan) return;
    setActivePlan((prevPlan) => {
      if (!prevPlan) return null;
      const updatedDays = prevPlan.days.map((day) => {
        let dayHasSlot = false;
        const updatedSlots = day.slots.map((s) => {
          if (s.slot_id === slotId && s.dish) {
            dayHasSlot = true;
            return {
              ...s,
              dish: {
                ...s.dish,
                portion_weight_g: newGrams,
                nutrients: newNutrients,
              },
            };
          }
          return s;
        });

        if (!dayHasSlot) return day;

        // Recalculate day nutrients sum
        const newDayNutrients: DailyNutrientValues = {
          calories_kcal: 0,
          protein_g: 0,
          carbohydrates_g: 0,
          fat_g: 0,
          fiber_g: null,
          sodium_mg: null,
        };
        for (const s of updatedSlots) {
          if (s.dish) {
            newDayNutrients.calories_kcal += s.dish.nutrients.calories_kcal;
            newDayNutrients.protein_g += s.dish.nutrients.protein_g;
            newDayNutrients.carbohydrates_g += s.dish.nutrients.carbohydrates_g;
            newDayNutrients.fat_g += s.dish.nutrients.fat_g;
          }
        }
        newDayNutrients.calories_kcal = Math.round(newDayNutrients.calories_kcal * 10) / 10;
        newDayNutrients.protein_g = Math.round(newDayNutrients.protein_g * 100) / 100;
        newDayNutrients.carbohydrates_g = Math.round(newDayNutrients.carbohydrates_g * 100) / 100;
        newDayNutrients.fat_g = Math.round(newDayNutrients.fat_g * 100) / 100;

        return {
          ...day,
          slots: updatedSlots,
          total_nutrients: newDayNutrients,
        };
      });

      return { ...prevPlan, days: updatedDays };
    });
  };

  // Dish replaced handler
  const handleDishReplaced = (slotId: string, newDish: MealPlanDishItem) => {
    if (!activePlan) return;
    setActivePlan((prevPlan) => {
      if (!prevPlan) return null;
      const updatedDays = prevPlan.days.map((day) => {
        let dayHasSlot = false;
        const updatedSlots = day.slots.map((s) => {
          if (s.slot_id === slotId) {
            dayHasSlot = true;
            return {
              ...s,
              dish: newDish,
            };
          }
          return s;
        });

        if (!dayHasSlot) return day;

        // Recalculate day totals
        const newDayNutrients: DailyNutrientValues = {
          calories_kcal: 0,
          protein_g: 0,
          carbohydrates_g: 0,
          fat_g: 0,
          fiber_g: null,
          sodium_mg: null,
        };
        for (const s of updatedSlots) {
          if (s.dish) {
            newDayNutrients.calories_kcal += s.dish.nutrients.calories_kcal;
            newDayNutrients.protein_g += s.dish.nutrients.protein_g;
            newDayNutrients.carbohydrates_g += s.dish.nutrients.carbohydrates_g;
            newDayNutrients.fat_g += s.dish.nutrients.fat_g;
          }
        }
        return {
          ...day,
          slots: updatedSlots,
          total_nutrients: newDayNutrients,
        };
      });

      return { ...prevPlan, days: updatedDays };
    });
  };

  // Plan saved callback
  const handlePlanSaved = (savedMeta: SavedPlanMetadata) => {
    setSaveSuccessNotice(`Meal plan "${savedMeta.plan_name}" successfully saved!`);
  };

  // Collect all slots for variety context
  const allPlanSlots: MealPlanSlot[] = activePlan
    ? activePlan.days.flatMap((d) => d.slots)
    : [];

  return (
    <div className="space-y-6 animate-in fade-in duration-300 pb-12">
      {/* 1. Header & Saved Plans Navigation Link */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[var(--color-line)] pb-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <div className="rounded-xl p-2 bg-gradient-to-br from-indigo-500/20 to-[var(--color-accent)]/20 text-[var(--color-accent)] border border-[var(--color-accent)]/30 shadow-xs">
              <CalendarDays className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[var(--color-text)]">
                  Smart Meal Planning Engine
                </h1>
                <span className="rounded-md border border-[var(--color-accent)]/30 bg-[var(--color-accent)]/10 px-2 py-0.5 text-[10px] font-mono uppercase tracking-widest text-[var(--color-accent)] font-semibold">
                  Phase 5C
                </span>
              </div>
              <p className="text-xs sm:text-sm text-[var(--color-text-3)]">
                Deterministic, explainable recommendation with variety control and portion scaling
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href="/meal-plans"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-1)] text-xs font-semibold text-[var(--color-text)] hover:bg-[var(--color-surface-2)] transition-colors focus:outline-hidden"
          >
            <BookmarkCheck className="w-4 h-4 text-emerald-400" />
            <span>Saved Meal Plans</span>
          </Link>
        </div>
      </div>

      {/* 2. Advisory Disclaimer */}
      {profile && (
        <DisclaimerBanner
          isAcknowledged={profile.disclaimer_acknowledged}
          onAcknowledged={() => {}}
        />
      )}

      {/* 3. Success / Error Feedback */}
      {errorMessage && (
        <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4 text-xs sm:text-sm text-rose-300 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        </div>
      )}

      {saveSuccessNotice && (
        <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-xs sm:text-sm text-emerald-300 flex items-center justify-between gap-3 animate-in fade-in duration-150">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
            <span>{saveSuccessNotice}</span>
          </div>
          <Link
            href="/meal-plans"
            className="text-xs font-semibold underline text-emerald-300 hover:text-white"
          >
            View in Saved Plans
          </Link>
        </div>
      )}

      {/* 4. Configuration Form */}
      <PlannerConfigPanel
        profile={profile}
        period={period}
        onPeriodChange={setPeriod}
        singleMealCategory={singleMealCategory}
        onSingleMealCategoryChange={setSingleMealCategory}
        customTargets={customTargets}
        onCustomTargetsChange={setCustomTargets}
        customDietary={customDietary}
        onCustomDietaryChange={setCustomDietary}
        onGenerate={() => handleGenerate(false)}
        isGenerating={isGenerating}
      />

      {/* 5. Render Active Plan */}
      {activePlan && (
        <div className="space-y-6 pt-2">
          {/* Plan Overview & Variety Analytics */}
          <MealPlanOverview
            plan={activePlan}
            onSaveClick={() => setIsSaveModalOpen(true)}
            onRegenerateClick={() => handleGenerate(true)}
            isRegenerating={isGenerating}
          />

          {/* Daily Slots Layout */}
          <DailyPlanLayout
            days={activePlan.days}
            activeDayIndex={activeDayIndex}
            onSelectDayIndex={setActiveDayIndex}
            onToggleLock={handleToggleLock}
            onOpenPortionModal={(slot) => setPortionModalSlot(slot)}
            onOpenReplaceModal={(slot) => setReplaceModalSlot(slot)}
          />
        </div>
      )}

      {/* Modals */}
      <PortionAdjustmentModal
        isOpen={portionModalSlot !== null}
        onClose={() => setPortionModalSlot(null)}
        slot={portionModalSlot}
        onPortionSaved={handlePortionSaved}
      />

      <MealReplacementModal
        isOpen={replaceModalSlot !== null}
        onClose={() => setReplaceModalSlot(null)}
        slot={replaceModalSlot}
        allPlanSlots={allPlanSlots}
        onDishReplaced={handleDishReplaced}
      />

      <SavePlanModal
        isOpen={isSaveModalOpen}
        onClose={() => setIsSaveModalOpen(false)}
        plan={activePlan}
        onPlanSaved={handlePlanSaved}
      />
    </div>
  );
};

