'use client';

import React, { useEffect, useState } from 'react';
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip } from 'recharts';
import type { DailyAnalyticsResponse } from '@/types/nutrition';

interface CategoryBreakdownChartProps {
  dailyData: DailyAnalyticsResponse[];
  className?: string;
}

interface CategorySlice {
  name: string;
  category: 'breakfast' | 'lunch' | 'snack' | 'dinner';
  calories: number;
  mealCount: number;
  percentage: number;
  color: string;
}

const CATEGORY_COLORS: Record<string, string> = {
  breakfast: '#f59e0b', // Amber
  lunch: '#10b981',     // Emerald
  snack: '#06b6d4',     // Cyan
  dinner: '#6366f1',    // Indigo
};

const CATEGORY_NAMES: Record<string, string> = {
  breakfast: 'Breakfast',
  lunch: 'Lunch',
  snack: 'Snack',
  dinner: 'Dinner',
};

export const CategoryBreakdownChart: React.FC<CategoryBreakdownChartProps> = ({
  dailyData,
  className = '',
}) => {
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  // Aggregate category metrics across all days
  const categoryTotals: Record<'breakfast' | 'lunch' | 'snack' | 'dinner', { calories: number; count: number }> = {
    breakfast: { calories: 0, count: 0 },
    lunch: { calories: 0, count: 0 },
    snack: { calories: 0, count: 0 },
    dinner: { calories: 0, count: 0 },
  };

  dailyData.forEach((day) => {
    if (day.day_status === 'no_data') return;
    (['breakfast', 'lunch', 'snack', 'dinner'] as const).forEach((cat) => {
      const item = day.meal_distribution[cat];
      if (item) {
        categoryTotals[cat].count += item.logged_meal_count;
        if (typeof item.calories_kcal === 'number') {
          categoryTotals[cat].calories += item.calories_kcal;
        }
      }
    });
  });

  const totalWeeklyCalories = Object.values(categoryTotals).reduce((acc, curr) => acc + curr.calories, 0);
  const totalMeals = Object.values(categoryTotals).reduce((acc, curr) => acc + curr.count, 0);

  const chartSlices: CategorySlice[] = (['breakfast', 'lunch', 'snack', 'dinner'] as const)
    .map((cat) => {
      const cal = categoryTotals[cat].calories;
      const pct = totalWeeklyCalories > 0 ? (cal / totalWeeklyCalories) * 100 : 0;
      return {
        name: CATEGORY_NAMES[cat],
        category: cat,
        calories: Math.round(cal),
        mealCount: categoryTotals[cat].count,
        percentage: Math.round(pct * 10) / 10,
        color: CATEGORY_COLORS[cat],
      };
    })
    .filter((slice) => slice.mealCount > 0 || slice.calories > 0);

  if (!isMounted) {
    return (
      <div className={`flex items-center justify-center min-h-[300px] rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface-1)] ${className}`}>
        <div className="text-xs text-[var(--color-text-3)] font-mono animate-pulse">
          Loading meal distribution...
        </div>
      </div>
    );
  }

  return (
    <div className={`rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface-1)] p-5 shadow-sm ${className}`}>
      <div className="mb-4">
        <h3 className="text-base font-bold text-[var(--color-text)] tracking-tight">
          Meal Category Distribution
        </h3>
        <p className="text-xs text-[var(--color-text-3)]">
          Caloric contribution by meal category across the 7-day period
        </p>
      </div>

      {totalWeeklyCalories === 0 || chartSlices.length === 0 ? (
        <div className="h-[280px] flex flex-col items-center justify-center text-center p-6 border border-dashed border-[var(--color-line)] rounded-xl">
          <p className="text-sm font-semibold text-[var(--color-text-2)]">No Meal Category Data</p>
          <p className="text-xs text-[var(--color-text-3)] mt-1 max-w-xs">
            Log meals across breakfast, lunch, snack, or dinner to view caloric distribution.
          </p>
        </div>
      ) : (
        <div className="flex flex-col md:flex-row items-center justify-between gap-6">
          {/* Donut Chart */}
          <div className="relative h-[220px] w-[220px] shrink-0">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={chartSlices}
                  dataKey="calories"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={85}
                  paddingAngle={3}
                >
                  {chartSlices.map((entry, index) => (
                    <Cell key={`slice-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload || !payload.length) return null;
                    const item = payload[0].payload as CategorySlice;
                    return (
                      <div className="rounded-xl border border-[var(--color-line-strong)] bg-[var(--color-surface-2)] p-2.5 shadow-xl text-xs space-y-1">
                        <div className="font-semibold text-[var(--color-text)] flex items-center gap-1.5">
                          <span
                            className="w-2 h-2 rounded-full inline-block"
                            style={{ backgroundColor: item.color }}
                          />
                          {item.name}
                        </div>
                        <div className="font-mono text-[var(--color-text-2)]">
                          {item.calories} kcal ({item.percentage}%)
                        </div>
                        <div className="text-[11px] text-[var(--color-text-3)] font-mono">
                          {item.mealCount} {item.mealCount === 1 ? 'meal' : 'meals'} logged
                        </div>
                      </div>
                    );
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <span className="text-xs text-[var(--color-text-3)] uppercase font-mono tracking-wider">
                Total
              </span>
              <span className="text-base font-bold font-mono text-[var(--color-text)]">
                {Math.round(totalWeeklyCalories)}
              </span>
              <span className="text-[10px] text-[var(--color-text-3)] font-mono">kcal</span>
            </div>
          </div>

          {/* Breakdown List */}
          <div className="grid grid-cols-2 gap-3 w-full flex-1">
            {(['breakfast', 'lunch', 'snack', 'dinner'] as const).map((cat) => {
              const slice = chartSlices.find((s) => s.category === cat);
              const color = CATEGORY_COLORS[cat];
              const name = CATEGORY_NAMES[cat];
              const cal = slice?.calories ?? 0;
              const pct = slice?.percentage ?? 0;
              const count = slice?.mealCount ?? 0;

              return (
                <div
                  key={cat}
                  className="rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] p-3 space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[var(--color-text)] flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full" style={{ backgroundColor: color }} />
                      {name}
                    </span>
                    <span className="text-[11px] font-mono text-[var(--color-text-3)]">
                      {count} {count === 1 ? 'meal' : 'meals'}
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between pt-0.5">
                    <span className="text-sm font-bold font-mono text-[var(--color-text)]">
                      {cal > 0 ? `${cal} kcal` : '—'}
                    </span>
                    <span className="text-xs font-mono font-semibold" style={{ color }}>
                      {pct > 0 ? `${pct}%` : '0%'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
