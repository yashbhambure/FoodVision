'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  TrendingUp,
  Calendar,
  Clock,
  Globe,
  RefreshCw,
  AlertCircle,
  Plus,
  History,
  Sparkles,
  BarChart3,
  CalendarDays,
  ShieldCheck,
  BookmarkCheck,
  Compass,
} from 'lucide-react';
import type { DailyAnalyticsResponse, WeeklyAnalyticsResponse } from '@/types/nutrition';
import { fetchDailyAnalytics, fetchWeeklyAnalytics } from '@/services/nutritionApi';
import { CalorieTrendChart } from './CalorieTrendChart';
import { MacroTrendChart } from './MacroTrendChart';
import { CategoryBreakdownChart } from './CategoryBreakdownChart';
import { LoggedDayAveragesCard } from './LoggedDayAveragesCard';
import { WeeklyCompletenessCard } from './WeeklyCompletenessCard';
import { AccessibleAnalyticsTable } from './AccessibleAnalyticsTable';
import { DailyAnalyticsBreakdown } from './DailyAnalyticsBreakdown';
import { SavedPlanProgressCard } from './SavedPlanProgressCard';
import { PlanComparisonView } from './PlanComparisonView';
import { FrequentFoodsCard } from './FrequentFoodsCard';
import { CuisineInsightsCard } from './CuisineInsightsCard';
import { AdvancedNutritionInsightsCard } from './AdvancedNutritionInsightsCard';
import { PersonalizedRecommendationsCard } from './PersonalizedRecommendationsCard';

const COMMON_TIMEZONES = [
  'Asia/Kolkata',
  'America/New_York',
  'America/Los_Angeles',
  'Europe/London',
  'UTC',
];

export const NutritionAnalyticsView: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'weekly' | 'daily' | 'insights' | 'ai-intelligence'>('weekly');
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null);
  const [timezone, setTimezone] = useState<string>('Asia/Kolkata');
  const [selectedDate, setSelectedDate] = useState<string>(() => {
    const today = new Date();
    const y = today.getFullYear();
    const m = String(today.getMonth() + 1).padStart(2, '0');
    const d = String(today.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  });

  const [weeklyData, setWeeklyData] = useState<WeeklyAnalyticsResponse | null>(null);
  const [dailyData, setDailyData] = useState<DailyAnalyticsResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Auto-detect browser timezone on mount
  useEffect(() => {
    try {
      const userTz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (userTz) {
        setTimezone(userTz);
      }
    } catch {}
  }, []);

  // Fetch analytics data
  const loadAnalytics = useCallback(async (isSilent = false) => {
    if (!isSilent) setIsLoading(true);
    else setIsRefreshing(true);
    setErrorMessage(null);

    try {
      const [weeklyRes, dailyRes] = await Promise.all([
        fetchWeeklyAnalytics({ end_date: selectedDate, days: 7, timezone }),
        fetchDailyAnalytics({ date: selectedDate, timezone }),
      ]);

      setWeeklyData(weeklyRes);
      setDailyData(dailyRes);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to load nutrition analytics.';
      setErrorMessage(msg);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [selectedDate, timezone]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  return (
    <div className="space-y-6 animate-in fade-in duration-300 pb-16">
      {/* 1. Header Section */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[var(--color-line)] pb-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <div className="rounded-xl p-2 bg-gradient-to-br from-indigo-500/20 to-cyan-500/20 text-cyan-400 border border-cyan-500/30 shadow-xs">
              <TrendingUp className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[var(--color-text)]">
                  Nutrition Analytics &amp; Progress
                </h1>
                <span className="rounded-md border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 text-[10px] font-mono uppercase tracking-widest text-cyan-400 font-semibold">
                  Phase 5E
                </span>
              </div>
              <p className="text-xs sm:text-sm text-[var(--color-text-3)]">
                Calorie intake trends, logged-day averages, category breakdown, and progress tracking
              </p>
            </div>
          </div>
        </div>

        {/* Global Controls & Action Links */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Timezone Selector */}
          <div className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-1)] text-xs text-[var(--color-text-2)]">
            <Globe className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
            <select
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              className="bg-transparent font-mono focus:outline-hidden cursor-pointer"
              aria-label="Select Timezone for Calendar Boundaries"
            >
              {COMMON_TIMEZONES.includes(timezone) ? null : (
                <option value={timezone} className="bg-[var(--color-surface-2)]">
                  {timezone} (Local)
                </option>
              )}
              {COMMON_TIMEZONES.map((tz) => (
                <option key={tz} value={tz} className="bg-[var(--color-surface-2)]">
                  {tz}
                </option>
              ))}
            </select>
          </div>

          {/* Refresh Button */}
          <button
            type="button"
            onClick={() => loadAnalytics(true)}
            disabled={isRefreshing || isLoading}
            className="p-2.5 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-1)] text-[var(--color-text-2)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-2)] transition-colors focus:outline-hidden disabled:opacity-50"
            title="Refresh analytics data"
            aria-label="Refresh analytics data"
          >
            <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin text-cyan-400' : ''}`} />
          </button>

          {/* Link to Meal Logs */}
          <Link
            href="/meal-history"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-[var(--color-surface-1)] border border-[var(--color-line)] text-[var(--color-text-2)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-2)] transition-colors focus:outline-hidden"
          >
            <History className="w-4 h-4 text-cyan-400" />
            <span>Meal History</span>
          </Link>

          {/* Link to Planner */}
          <Link
            href="/meal-planner"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-gradient-to-r from-[var(--color-accent)] to-indigo-600 hover:brightness-110 text-white shadow-md shadow-[var(--color-accent)]/20 transition-all focus:outline-hidden"
          >
            <Sparkles className="w-4 h-4" />
            <span>Meal Planner</span>
          </Link>
        </div>
      </div>

      {/* 2. Advisory Notice */}
      <div className="rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-1)] p-3.5 text-xs text-[var(--color-text-3)] flex items-start gap-2.5">
        <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          <strong className="text-[var(--color-text-2)]">Nutrition Intelligence Notice:</strong> Consumed
          nutrition data is derived exclusively from your actual recorded meal logs. Planned meals from
          the smart planner are not counted as consumed. This system provides informational nutritional
          intelligence and does not provide clinical diagnosis or medical advice.
        </p>
      </div>

      {/* 3. View Switcher Tabs */}
      <div className="flex items-center gap-2 border-b border-[var(--color-line)] pb-2">
        <button
          type="button"
          onClick={() => setActiveTab('weekly')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-colors focus:outline-hidden cursor-pointer ${
            activeTab === 'weekly'
              ? 'bg-[var(--color-surface-2)] text-[var(--color-text)] border border-[var(--color-line-strong)] shadow-xs'
              : 'text-[var(--color-text-3)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-1)]'
          }`}
        >
          <BarChart3 className="w-4 h-4 text-cyan-400" />
          <span>7-Day Trends &amp; Averages</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('daily')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-colors focus:outline-hidden cursor-pointer ${
            activeTab === 'daily'
              ? 'bg-[var(--color-surface-2)] text-[var(--color-text)] border border-[var(--color-line-strong)] shadow-xs'
              : 'text-[var(--color-text-3)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-1)]'
          }`}
        >
          <CalendarDays className="w-4 h-4 text-amber-400" />
          <span>Daily Breakdown ({selectedDate})</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('insights');
            setSelectedPlanId(null);
          }}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-colors focus:outline-hidden cursor-pointer ${
            activeTab === 'insights'
              ? 'bg-[var(--color-surface-2)] text-[var(--color-text)] border border-[var(--color-line-strong)] shadow-xs'
              : 'text-[var(--color-text-3)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-1)]'
          }`}
        >
          <BookmarkCheck className="w-4 h-4 text-emerald-400" />
          <span>Progress &amp; Plan Insights</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('ai-intelligence');
            setSelectedPlanId(null);
          }}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-colors focus:outline-hidden cursor-pointer ${
            activeTab === 'ai-intelligence'
              ? 'bg-[var(--color-surface-2)] text-[var(--color-text)] border border-[var(--color-line-strong)] shadow-xs'
              : 'text-[var(--color-text-3)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-1)]'
          }`}
        >
          <Sparkles className="w-4 h-4 text-purple-400" />
          <span>AI Nutrition Intelligence</span>
        </button>
      </div>

      {/* 4. Error Message */}
      {errorMessage && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-300 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-semibold">Unable to load nutrition analytics</p>
            <p className="text-xs text-rose-300/80">{errorMessage}</p>
          </div>
        </div>
      )}

      {/* 5. Loading State */}
      {isLoading && (
        <div className="min-h-[400px] flex flex-col items-center justify-center space-y-3">
          <RefreshCw className="w-8 h-8 text-cyan-400 animate-spin" />
          <p className="text-xs text-[var(--color-text-3)] font-mono">
            Calculating 7-day intake analytics and logged-day averages...
          </p>
        </div>
      )}

      {/* 6. Content Views */}
      {!isLoading && !errorMessage && (
        <>
          {activeTab === 'weekly' && weeklyData && (
            <div className="space-y-6">
              {/* Completeness Summary */}
              <WeeklyCompletenessCard summary={weeklyData.data_completeness} />

              {/* Logged-Day Averages */}
              <LoggedDayAveragesCard
                averages={weeklyData.averages}
                targets={weeklyData.targets}
              />

              {/* Charts Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <CalorieTrendChart
                  dailyData={weeklyData.daily_breakdown}
                  dailyTargetKcal={weeklyData.targets.calories_kcal}
                />
                <CategoryBreakdownChart
                  dailyData={weeklyData.daily_breakdown}
                />
              </div>

              {/* Macronutrient Grouped Bar Chart */}
              <MacroTrendChart dailyData={weeklyData.daily_breakdown} />

              {/* Accessible Data Table */}
              <AccessibleAnalyticsTable
                dailyData={weeklyData.daily_breakdown}
                averages={weeklyData.averages}
              />
            </div>
          )}

          {activeTab === 'daily' && dailyData && (
            <DailyAnalyticsBreakdown
              data={dailyData}
              selectedDate={selectedDate}
              onDateChange={(newDate) => setSelectedDate(newDate)}
            />
          )}

          {activeTab === 'insights' && (
            <div className="space-y-6">
              {selectedPlanId ? (
                <PlanComparisonView
                  planId={selectedPlanId}
                  onBack={() => setSelectedPlanId(null)}
                />
              ) : (
                <>
                  <SavedPlanProgressCard onSelectPlan={(id) => setSelectedPlanId(id)} />
                  <FrequentFoodsCard timezone={timezone} />
                  <CuisineInsightsCard timezone={timezone} />
                </>
              )}
            </div>
          )}

          {activeTab === 'ai-intelligence' && (
            <div className="space-y-6">
              <AdvancedNutritionInsightsCard
                timezone={timezone}
                endDate={selectedDate}
              />
              <PersonalizedRecommendationsCard
                timezone={timezone}
              />
            </div>
          )}
        </>
      )}
    </div>
  );
};

