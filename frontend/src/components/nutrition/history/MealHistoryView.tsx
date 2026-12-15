'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Calendar,
  Clock,
  Edit2,
  Filter,
  History,
  Layers,
  RotateCcw,
  Search,
  Trash2,
  Utensils,
  ChevronLeft,
  ChevronRight,
  Globe,
  Loader2,
  X,
  AlertCircle,
} from 'lucide-react';
import type { LoggedMealRecord, MealCategory, MealHistoryResponse, UpdateMealLogRequest } from '@/types/nutrition';
import { fetchMealHistory, updateMealLog, deleteMealLog } from '@/services/nutritionApi';
import { NutritionProvenanceBadge } from '../common/NutritionProvenanceBadge';
import { EditMealLogModal } from './EditMealLogModal';
import { DeleteMealConfirmModal } from './DeleteMealConfirmModal';

interface GroupedDay {
  dateStr: string;
  formattedDate: string;
  meals: LoggedMealRecord[];
  totalCalories: number;
  totalProtein: number;
  totalCarbs: number;
  totalFat: number;
}

const COMMON_TIMEZONES = [
  'Asia/Kolkata',
  'America/New_York',
  'America/Los_Angeles',
  'Europe/London',
  'UTC',
];

export const MealHistoryView: React.FC = () => {
  // Filters & Pagination State
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [timezone, setTimezone] = useState<string>('Asia/Kolkata');
  const [pageSize, setPageSize] = useState<number>(25);
  const [currentPage, setCurrentPage] = useState<number>(0);

  // Data & Network State
  const [historyData, setHistoryData] = useState<MealHistoryResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Modal State
  const [editingLog, setEditingLog] = useState<LoggedMealRecord | null>(null);
  const [deletingLog, setDeletingLog] = useState<LoggedMealRecord | null>(null);

  // Auto-detect browser timezone on mount if standard
  useEffect(() => {
    try {
      const userTz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (userTz) {
        setTimezone(userTz);
      }
    } catch {
      // Fallback to Asia/Kolkata
    }
  }, []);

  // Debounce search input (300ms)
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchQuery);
      setCurrentPage(0); // Reset page on new search
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Load History from API
  const loadHistory = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetchMealHistory({
        start_date: startDate || undefined,
        end_date: endDate || undefined,
        meal_category: selectedCategory !== 'all' ? selectedCategory : undefined,
        query: debouncedQuery || undefined,
        timezone: timezone,
        limit: pageSize,
        offset: currentPage * pageSize,
      });
      setHistoryData(res);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load meal history.');
    } finally {
      setIsLoading(false);
    }
  }, [startDate, endDate, selectedCategory, debouncedQuery, timezone, pageSize, currentPage]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  // Date Range Quick Presets
  const applyPreset = (preset: 'today' | '7days' | '30days' | 'all') => {
    setCurrentPage(0);
    if (preset === 'all') {
      setStartDate('');
      setEndDate('');
      return;
    }

    const today = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    const formatYMD = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

    const endStr = formatYMD(today);

    if (preset === 'today') {
      setStartDate(endStr);
      setEndDate(endStr);
    } else if (preset === '7days') {
      const past = new Date(today);
      past.setDate(past.getDate() - 6);
      setStartDate(formatYMD(past));
      setEndDate(endStr);
    } else if (preset === '30days') {
      const past = new Date(today);
      past.setDate(past.getDate() - 29);
      setStartDate(formatYMD(past));
      setEndDate(endStr);
    }
  };

  // Handle Edit Save
  const handleSaveEdit = async (logId: string, updates: UpdateMealLogRequest) => {
    await updateMealLog(logId, updates);
    await loadHistory();
  };

  // Handle Delete Confirm
  const handleConfirmDelete = async () => {
    if (!deletingLog) return;
    await deleteMealLog(deletingLog.log_id);
    await loadHistory();
  };

  // Group items by local calendar date in the active timezone
  const groupedDays: GroupedDay[] = useMemo(() => {
    if (!historyData || !historyData.items.length) return [];

    const map = new Map<string, LoggedMealRecord[]>();

    for (const item of historyData.items) {
      let localDateKey: string;
      try {
        const itemDate = new Date(item.consumed_at);
        localDateKey = new Intl.DateTimeFormat('en-CA', {
          timeZone: timezone,
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
        }).format(itemDate); // Outputs "YYYY-MM-DD"
      } catch {
        localDateKey = item.consumed_at.slice(0, 10);
      }

      const existing = map.get(localDateKey) || [];
      existing.push(item);
      map.set(localDateKey, existing);
    }

    const days: GroupedDay[] = [];
    for (const [dateStr, meals] of map.entries()) {
      let formattedDate = dateStr;
      try {
        const [y, m, d] = dateStr.split('-').map(Number);
        const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
        formattedDate = new Intl.DateTimeFormat(undefined, {
          timeZone: timezone,
          weekday: 'long',
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        }).format(dt);
      } catch {
        formattedDate = dateStr;
      }

      const totals = meals.reduce(
        (acc, m) => {
          acc.calories += m.nutrients.calories_kcal || 0;
          acc.protein += m.nutrients.protein_g || 0;
          acc.carbs += m.nutrients.carbohydrates_g || 0;
          acc.fat += m.nutrients.fat_g || 0;
          return acc;
        },
        { calories: 0, protein: 0, carbs: 0, fat: 0 }
      );

      days.push({
        dateStr,
        formattedDate,
        meals,
        totalCalories: Math.round(totals.calories),
        totalProtein: Math.round(totals.protein * 10) / 10,
        totalCarbs: Math.round(totals.carbs * 10) / 10,
        totalFat: Math.round(totals.fat * 10) / 10,
      });
    }

    return days;
  }, [historyData, timezone]);

  const categoryColor = (cat: MealCategory) => {
    switch (cat) {
      case 'breakfast':
        return 'text-amber-400 bg-amber-500/10 border-amber-500/20';
      case 'lunch':
        return 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20';
      case 'snack':
        return 'text-cyan-400 bg-cyan-500/10 border-cyan-500/20';
      case 'dinner':
        return 'text-indigo-400 bg-indigo-500/10 border-indigo-500/20';
      default:
        return 'text-slate-400 bg-slate-500/10 border-slate-500/20';
    }
  };

  const formatLocalTime = (isoString: string) => {
    try {
      const dt = new Date(isoString);
      return new Intl.DateTimeFormat(undefined, {
        timeZone: timezone,
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
      }).format(dt);
    } catch {
      return isoString;
    }
  };

  const totalCount = historyData?.total_count || 0;
  const totalPages = Math.ceil(totalCount / pageSize);

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[var(--color-line)] pb-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[var(--color-accent)]/15 border border-[var(--color-accent)]/25 flex items-center justify-center text-[var(--color-accent)]">
              <History className="w-4 h-4" />
            </div>
            <h1 className="text-xl font-bold text-[var(--color-text)]">
              Meal History & Consumption Records
            </h1>
          </div>
          <p className="text-xs text-[var(--color-text-2)]">
            Explore previously logged meals, filter by date and category, and review portion-scaled nutrition.
          </p>
        </div>

        {/* Timezone Selector & Refresh */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] text-xs text-[var(--color-text-2)]">
            <Globe className="w-3.5 h-3.5 text-[var(--color-accent)]" />
            <select
              value={timezone}
              onChange={(e) => {
                setTimezone(e.target.value);
                setCurrentPage(0);
              }}
              className="bg-transparent font-mono text-xs text-[var(--color-text)] focus:outline-hidden cursor-pointer"
              aria-label="Active Timezone"
            >
              {!COMMON_TIMEZONES.includes(timezone) && (
                <option value={timezone} className="bg-[var(--color-surface-1)]">
                  {timezone} (Detected)
                </option>
              )}
              {COMMON_TIMEZONES.map((tz) => (
                <option key={tz} value={tz} className="bg-[var(--color-surface-1)]">
                  {tz}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={loadHistory}
            disabled={isLoading}
            className="p-2 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] text-[var(--color-text-2)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-3)] transition-colors focus:outline-hidden cursor-pointer disabled:opacity-50"
            title="Refresh meal history"
            aria-label="Refresh meal history"
          >
            <RotateCcw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface-1)] p-4 shadow-sm space-y-3.5">
        {/* Row 1: Search & Category Chips */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Search Box */}
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--color-text-3)]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search food by name (e.g. Masala Dosa, Biryani)..."
              className="w-full pl-9.5 pr-8 py-2 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] text-xs text-[var(--color-text)] placeholder-[var(--color-text-3)] focus:border-[var(--color-accent)] focus:outline-hidden"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[var(--color-text-3)] hover:text-[var(--color-text)]"
                aria-label="Clear search query"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Category Chips */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0">
            {(['all', 'breakfast', 'lunch', 'snack', 'dinner'] as const).map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    setSelectedCategory(cat);
                    setCurrentPage(0);
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-medium border capitalize whitespace-nowrap transition-colors cursor-pointer ${active
                    ? 'border-[var(--color-accent)] bg-[var(--color-accent)]/15 text-[var(--color-accent)] font-semibold'
                    : 'border-[var(--color-line)] bg-[var(--color-surface-2)] text-[var(--color-text-2)] hover:text-[var(--color-text)]'
                    }`}
                >
                  {cat === 'all' ? 'All Categories' : cat}
                </button>
              );
            })}
          </div>
        </div>

        {/* Row 2: Date Filters & Presets */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-2 border-t border-[var(--color-line)]/50">
          {/* Date Range Inputs */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-[var(--color-text-2)] flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-[var(--color-accent)]" />
              <span>Date Range:</span>
            </span>
            <input
              type="date"
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                setCurrentPage(0);
              }}
              className="px-2.5 py-1 rounded-lg border border-[var(--color-line)] bg-[var(--color-surface-2)] text-xs font-mono text-[var(--color-text)] focus:border-[var(--color-accent)] focus:outline-hidden"
              aria-label="Start Date"
            />
            <span className="text-xs text-[var(--color-text-3)]">to</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value);
                setCurrentPage(0);
              }}
              className="px-2.5 py-1 rounded-lg border border-[var(--color-line)] bg-[var(--color-surface-2)] text-xs font-mono text-[var(--color-text)] focus:border-[var(--color-accent)] focus:outline-hidden"
              aria-label="End Date"
            />
          </div>

          {/* Quick Preset Buttons */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => applyPreset('today')}
              className="px-2.5 py-1 rounded-lg border border-[var(--color-line)] bg-[var(--color-surface-2)] text-xs font-medium text-[var(--color-text-2)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-3)] transition-colors cursor-pointer"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => applyPreset('7days')}
              className="px-2.5 py-1 rounded-lg border border-[var(--color-line)] bg-[var(--color-surface-2)] text-xs font-medium text-[var(--color-text-2)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-3)] transition-colors cursor-pointer"
            >
              Last 7 Days
            </button>
            <button
              type="button"
              onClick={() => applyPreset('30days')}
              className="px-2.5 py-1 rounded-lg border border-[var(--color-line)] bg-[var(--color-surface-2)] text-xs font-medium text-[var(--color-text-2)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-3)] transition-colors cursor-pointer"
            >
              Last 30 Days
            </button>
            <button
              type="button"
              onClick={() => applyPreset('all')}
              className="px-2.5 py-1 rounded-lg border border-[var(--color-line)] bg-[var(--color-surface-2)] text-xs font-medium text-[var(--color-text-2)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-3)] transition-colors cursor-pointer"
            >
              All Time
            </button>
          </div>
        </div>
      </div>

      {/* Error Banner */}
      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 flex items-center justify-between gap-3 text-xs text-rose-300">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={loadHistory}
            className="px-3 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 font-semibold transition-colors cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* Results Header & Summary */}
      <div className="flex items-center justify-between text-xs text-[var(--color-text-2)]">
        <div className="flex items-center gap-2">
          <Layers className="w-4 h-4 text-[var(--color-accent)]" />
          <span>
            {isLoading ? (
              'Loading records...'
            ) : (
              <>
                Found <strong className="text-[var(--color-text)]">{totalCount}</strong> matching meal
                {totalCount === 1 ? '' : 's'}
              </>
            )}
          </span>
        </div>

        {/* Page Size Selector */}
        <div className="flex items-center gap-2">
          <span>Show:</span>
          <select
            value={pageSize}
            onChange={(e) => {
              setPageSize(Number(e.target.value));
              setCurrentPage(0);
            }}
            className="rounded-lg border border-[var(--color-line)] bg-[var(--color-surface-2)] px-2 py-1 text-xs text-[var(--color-text)] focus:outline-hidden cursor-pointer"
          >
            <option value={10}>10</option>
            <option value={25}>25</option>
            <option value={50}>50</option>
            <option value={100}>100</option>
          </select>
        </div>
      </div>

      {/* Loading Skeleton */}
      {isLoading && (
        <div className="space-y-4 py-8">
          <div className="flex items-center justify-center gap-2 text-xs text-[var(--color-text-3)]">
            <Loader2 className="w-5 h-5 animate-spin text-[var(--color-accent)]" />
            <span>Retrieving meal consumption history...</span>
          </div>
        </div>
      )}

      {/* Empty State */}
      {!isLoading && !error && groupedDays.length === 0 && (
        <div className="rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface-1)] p-12 text-center space-y-3">
          <div className="mx-auto w-12 h-12 rounded-full bg-[var(--color-surface-2)] flex items-center justify-center text-[var(--color-text-3)]">
            <Utensils className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h3 className="text-sm font-semibold text-[var(--color-text)]">
              No Meal Logs Found
            </h3>
            <p className="text-xs text-[var(--color-text-3)] max-w-sm mx-auto">
              No meal consumption records matched your applied search, date range, or category filter.
            </p>
          </div>
          <div className="pt-2 flex justify-center gap-2">
            {(searchQuery || selectedCategory !== 'all' || startDate || endDate) && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedCategory('all');
                  setStartDate('');
                  setEndDate('');
                  setCurrentPage(0);
                }}
                className="px-3.5 py-1.5 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] text-xs font-medium text-[var(--color-text)] hover:bg-[var(--color-surface-3)] transition-colors cursor-pointer"
              >
                Clear All Filters
              </button>
            )}
          </div>
        </div>
      )}

      {/* Grouped Day Cards */}
      {!isLoading && !error && groupedDays.map((day) => (
        <div
          key={day.dateStr}
          className="rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface-1)] overflow-hidden shadow-sm space-y-3 p-4"
        >
          {/* Day Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[var(--color-line)] pb-3">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[var(--color-accent)]" />
              <h2 className="text-sm font-bold text-[var(--color-text)]">
                {day.formattedDate}
              </h2>
              <span className="rounded-full bg-[var(--color-surface-2)] border border-[var(--color-line)] px-2 py-0.5 text-[10px] font-mono text-[var(--color-text-3)]">
                {day.meals.length} meal{day.meals.length === 1 ? '' : 's'}
              </span>
            </div>

            {/* Daily Nutrient Totals Pill */}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono text-[var(--color-text-2)] bg-[var(--color-surface-2)] px-3 py-1.5 rounded-xl border border-[var(--color-line)]">
              <span>
                <strong className="text-[var(--color-text)]">{day.totalCalories}</strong> kcal
              </span>
              <span>·</span>
              <span>P: {day.totalProtein}g</span>
              <span>C: {day.totalCarbs}g</span>
              <span>F: {day.totalFat}g</span>
            </div>
          </div>

          {/* Meals for this day */}
          <div className="space-y-2.5">
            {day.meals.map((meal) => (
              <div
                key={meal.log_id}
                className="rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3 hover:border-[var(--color-line-strong)] transition-colors"
              >
                <div className="space-y-1.5 flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-md border px-2 py-0.5 text-[10px] font-mono uppercase font-bold tracking-wider ${categoryColor(
                        meal.meal_category
                      )}`}
                    >
                      {meal.meal_category}
                    </span>
                    <span className="font-semibold text-sm text-[var(--color-text)] truncate">
                      {meal.dish_name}
                    </span>
                    <NutritionProvenanceBadge provenance={meal.nutrition_provenance} compact />
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono text-[var(--color-text-3)]">
                    <span className="flex items-center gap-1 text-[var(--color-text-2)] font-medium">
                      <Clock className="w-3 h-3 text-[var(--color-accent)]" />
                      {formatLocalTime(meal.consumed_at)}
                    </span>
                    <span>·</span>
                    <span className="text-[var(--color-text-2)]">
                      Portion: {Math.round(meal.consumed_weight_g)}g
                    </span>
                    <span>·</span>
                    <span className="text-[var(--color-text)] font-semibold">
                      {Math.round(meal.nutrients.calories_kcal)} kcal
                    </span>
                    <span>P: {meal.nutrients.protein_g.toFixed(1)}g</span>
                    <span>C: {meal.nutrients.carbohydrates_g.toFixed(1)}g</span>
                    <span>F: {meal.nutrients.fat_g.toFixed(1)}g</span>
                    {meal.nutrients.fiber_g !== null && meal.nutrients.fiber_g !== undefined && (
                      <span>Fiber: {meal.nutrients.fiber_g.toFixed(1)}g</span>
                    )}
                    {meal.nutrients.sodium_mg !== null && meal.nutrients.sodium_mg !== undefined && (
                      <span>Na: {Math.round(meal.nutrients.sodium_mg)}mg</span>
                    )}
                  </div>

                  {meal.notes && (
                    <p className="text-xs text-[var(--color-text-3)] italic">
                      Note: {meal.notes}
                    </p>
                  )}
                </div>

                {/* Actions: Edit & Delete */}
                <div className="flex items-center gap-1.5 shrink-0 self-end md:self-center">
                  <button
                    type="button"
                    onClick={() => setEditingLog(meal)}
                    className="p-2 rounded-lg text-[var(--color-text-3)] hover:text-[var(--color-accent)] hover:bg-[var(--color-surface-3)] transition-colors focus:outline-hidden cursor-pointer"
                    title={`Edit ${meal.dish_name} portion or category`}
                    aria-label={`Edit ${meal.dish_name} meal log`}
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeletingLog(meal)}
                    className="p-2 rounded-lg text-[var(--color-text-3)] hover:text-rose-400 hover:bg-rose-500/10 transition-colors focus:outline-hidden cursor-pointer"
                    title={`Delete ${meal.dish_name} meal log`}
                    aria-label={`Delete ${meal.dish_name} meal log`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}

      {/* Pagination Footer */}
      {!isLoading && !error && totalPages > 1 && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-[var(--color-line)] pt-4 text-xs text-[var(--color-text-2)]">
          <div>
            Showing <strong className="text-[var(--color-text)]">{currentPage * pageSize + 1}</strong> to{' '}
            <strong className="text-[var(--color-text)]">
              {Math.min((currentPage + 1) * pageSize, totalCount)}
            </strong>{' '}
            of <strong className="text-[var(--color-text)]">{totalCount}</strong> meals
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={currentPage === 0}
              onClick={() => setCurrentPage((p) => Math.max(0, p - 1))}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] hover:bg-[var(--color-surface-3)] text-[var(--color-text)] transition-colors disabled:opacity-40 cursor-pointer"
              aria-label="Previous Page"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Previous</span>
            </button>

            <span className="font-mono text-xs px-2">
              Page {currentPage + 1} of {totalPages}
            </span>

            <button
              type="button"
              disabled={!historyData?.has_more}
              onClick={() => setCurrentPage((p) => p + 1)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] hover:bg-[var(--color-surface-3)] text-[var(--color-text)] transition-colors disabled:opacity-40 cursor-pointer"
              aria-label="Next Page"
            >
              <span>Next</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      <EditMealLogModal
        isOpen={!!editingLog}
        log={editingLog}
        onClose={() => setEditingLog(null)}
        onSave={handleSaveEdit}
      />

      {/* Delete Confirmation Modal */}
      <DeleteMealConfirmModal
        isOpen={!!deletingLog}
        dishName={deletingLog?.dish_name || 'this dish'}
        onClose={() => setDeletingLog(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
};

