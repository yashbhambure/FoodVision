'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  CalendarDays,
  HeartPulse,
  History,
  Plus,
  RefreshCw,
  Settings,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import type { DailyLogsResponse, UserNutritionProfile } from '@/types/nutrition';
import { deleteMealLog, fetchDailyLogs, fetchNutritionProfile } from '@/services/nutritionApi';
import { DisclaimerBanner } from '../common/DisclaimerBanner';
import { DailyNutritionOverview } from './DailyNutritionOverview';
import { MacroProgressCard } from './MacroProgressCard';
import { NutrientBreakdown } from './NutrientBreakdown';
import { MealDistributionCard } from './MealDistributionCard';
import { LoggedMealsList } from './LoggedMealsList';
import { LogMealModal } from './LogMealModal';
import { NutritionProfileModal } from '../profile/NutritionProfileModal';

export const NutritionDashboard: React.FC = () => {
  const [profile, setProfile] = useState<UserNutritionProfile | null>(null);
  const [dailyData, setDailyData] = useState<DailyLogsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Selected date state (defaults to today YYYY-MM-DD in local time)
  const [selectedDate, setSelectedDate] = useState<string>(() => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  });

  // Modal controls
  const [isLogModalOpen, setIsLogModalOpen] = useState(false);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);

  const loadData = async (dateStr: string, isSilent = false) => {
    try {
      if (!isSilent) setLoading(true);
      else setRefreshing(true);
      setErrorMessage(null);

      const [profRes, logsRes] = await Promise.all([
        fetchNutritionProfile(),
        fetchDailyLogs(dateStr),
      ]);

      setProfile(profRes);
      setDailyData(logsRes);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to connect to nutrition intelligence service.';
      setErrorMessage(msg);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadData(selectedDate);
  }, [selectedDate]);

  const handleDeleteMeal = async (logId: string) => {
    await deleteMealLog(logId);
    await loadData(selectedDate, true);
  };

  const handleMealLogged = () => {
    loadData(selectedDate, true);
  };

  const handleProfileUpdated = (updated: UserNutritionProfile) => {
    setProfile(updated);
    loadData(selectedDate, true);
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300 pb-12">
      {/* 1. Header Section */}
      <div className="flex max-lg:flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-[var(--color-line)] pb-5">
        <div className="min-w-0 flex-1">
          <div className="flex items-start sm:items-center gap-3">
            <div className="rounded-xl p-2 bg-[var(--color-accent)]/10 text-[var(--color-accent)] border border-[var(--color-accent)]/20 shadow-xs shrink-0">
              <HeartPulse className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[var(--color-text)]">
                  Personalized Nutrition Intelligence
                </h1>
                <span className="inline-flex items-center whitespace-nowrap shrink-0 rounded-md border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 text-[10px] font-mono uppercase tracking-widest text-cyan-600 dark:text-cyan-400 font-semibold">
                  PHASE 5
                </span>
              </div>
              <p className="text-xs sm:text-sm text-[var(--color-text-3)] mt-0.5">
                Daily target tracking, verified nutrient scaling, and smart meal planning
              </p>
            </div>
          </div>
        </div>

        {/* Action Controls: organized responsive grid on small/medium screens, consistently right-aligned rows on desktop */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 max-lg:w-full lg:w-auto lg:shrink-0 lg:flex lg:flex-col lg:items-end lg:gap-2">
          <div className="contents lg:flex lg:items-center lg:justify-end lg:gap-2">
            {profile && (
              <button
                type="button"
                onClick={() => setIsProfileModalOpen(true)}
                className="min-h-[44px] max-lg:w-full lg:w-auto inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-1)] text-xs font-semibold text-[var(--color-text)] hover:bg-[var(--color-surface-2)] transition-colors focus:outline-hidden cursor-pointer whitespace-nowrap"
              >
                <Settings className="w-4 h-4 text-[var(--color-text-3)] shrink-0" />
                <span>Targets &amp; Dietary</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsLogModalOpen(true)}
              className="min-h-[44px] max-lg:w-full lg:w-auto inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-[var(--color-surface-2)] border border-[var(--color-line)] text-[var(--color-text)] hover:bg-[var(--color-surface-3)] transition-colors focus:outline-hidden cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Record Meal</span>
            </button>

            <Link
              href="/meal-history"
              className="min-h-[44px] max-lg:w-full lg:w-auto inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-[var(--color-surface-1)] border border-[var(--color-line)] text-[var(--color-text-2)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-2)] transition-colors focus:outline-hidden whitespace-nowrap"
            >
              <History className="w-4 h-4 text-[var(--color-accent)] shrink-0" />
              <span>Meal History</span>
            </Link>
          </div>

          <div className="contents lg:flex lg:items-center lg:justify-end lg:gap-2">
            <button
              type="button"
              onClick={() => loadData(selectedDate, true)}
              disabled={refreshing || loading}
              className="min-h-[44px] min-w-[44px] max-lg:w-full lg:w-auto inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-1)] text-xs font-semibold text-[var(--color-text-2)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-2)] transition-colors focus:outline-hidden disabled:opacity-50 cursor-pointer whitespace-nowrap"
              title="Refresh daily metrics"
              aria-label="Refresh daily metrics"
            >
              <RefreshCw className={`w-4 h-4 shrink-0 ${refreshing ? 'animate-spin text-cyan-400' : ''}`} />
              <span className="lg:hidden">Refresh</span>
            </button>

            <Link
              href="/nutrition/insights"
              className="min-h-[44px] max-lg:w-full lg:w-auto inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-[var(--color-surface-1)] border border-[var(--color-line)] text-[var(--color-text-2)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-2)] transition-colors focus:outline-hidden whitespace-nowrap"
            >
              <TrendingUp className="w-4 h-4 text-cyan-400 shrink-0" />
              <span>Analytics &amp; Trends</span>
            </Link>

            <Link
              href="/meal-planner"
              className="min-h-[44px] max-lg:w-full lg:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-gradient-to-r from-[var(--color-accent)] to-indigo-600 hover:brightness-110 text-white shadow-md shadow-[var(--color-accent)]/20 transition-all focus:outline-hidden whitespace-nowrap"
            >
              <Sparkles className="w-4 h-4 shrink-0" />
              <span>Generate Meal Plan</span>
            </Link>
          </div>
        </div>
      </div>

      {/* 2. Advisory Disclaimer */}
      {profile && (
        <DisclaimerBanner
          isAcknowledged={profile.disclaimer_acknowledged}
          onAcknowledged={() => loadData(selectedDate, true)}
        />
      )}

      {/* 3. Error State */}
      {errorMessage && (
        <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4 text-xs sm:text-sm text-rose-300 flex items-center justify-between gap-3">
          <span>{errorMessage}</span>
          <button
            type="button"
            onClick={() => loadData(selectedDate)}
            className="px-3 py-1.5 rounded-lg border border-rose-500/30 bg-rose-500/20 text-xs font-semibold hover:bg-rose-500/30 transition-colors"
          >
            Retry Connection
          </button>
        </div>
      )}

      {/* 4. Loading State Skeleton */}
      {loading && !dailyData && (
        <div className="space-y-4">
          <div className="h-44 rounded-2xl bg-[var(--color-surface-1)] animate-pulse" />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="h-32 rounded-2xl bg-[var(--color-surface-1)] animate-pulse" />
            <div className="h-32 rounded-2xl bg-[var(--color-surface-1)] animate-pulse" />
            <div className="h-32 rounded-2xl bg-[var(--color-surface-1)] animate-pulse" />
          </div>
        </div>
      )}

      {/* 5. Main Dashboard Content */}
      {dailyData && (
        <div className="space-y-6">
          {/* Calorie Overview */}
          <DailyNutritionOverview
            calorieProgress={dailyData.daily_summary.target_progress['calories_kcal']}
            totalMealsCount={dailyData.total_meals_logged}
          />

          {/* Macronutrients Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <MacroProgressCard
              title="Protein"
              progress={dailyData.daily_summary.target_progress['protein_g']}
              colorTheme="emerald"
            />
            <MacroProgressCard
              title="Carbohydrates"
              progress={dailyData.daily_summary.target_progress['carbohydrates_g']}
              colorTheme="cyan"
            />
            <MacroProgressCard
              title="Lipids / Fat"
              progress={dailyData.daily_summary.target_progress['fat_g']}
              colorTheme="purple"
            />
          </div>

          {/* Micronutrient Monitoring & Incomplete Assays */}
          <NutrientBreakdown
            consumedTotals={dailyData.daily_summary.consumed_totals}
            targetProgress={dailyData.daily_summary.target_progress}
            incompleteNutrients={dailyData.daily_summary.incomplete_nutrients}
          />

          {/* Meal Slot Distribution */}
          <MealDistributionCard distribution={dailyData.daily_summary.meal_distribution} />

          {/* Logged Meals List & Date Navigation */}
          <LoggedMealsList
            selectedDate={selectedDate}
            onDateChange={setSelectedDate}
            logs={dailyData.logs}
            onDeleteLog={handleDeleteMeal}
            onOpenLogModal={() => setIsLogModalOpen(true)}
          />
        </div>
      )}

      {/* Modals */}
      <LogMealModal
        isOpen={isLogModalOpen}
        onClose={() => setIsLogModalOpen(false)}
        onMealLogged={handleMealLogged}
      />

      {profile && (
        <NutritionProfileModal
          isOpen={isProfileModalOpen}
          onClose={() => setIsProfileModalOpen(false)}
          profile={profile}
          onProfileUpdated={handleProfileUpdated}
        />
      )}
    </div>
  );
};

