'use client';

import React, { useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ReferenceLine,
  Cell,
  CartesianGrid,
} from 'recharts';
import type { DailyAnalyticsResponse } from '@/types/nutrition';

interface CalorieTrendChartProps {
  dailyData: DailyAnalyticsResponse[];
  dailyTargetKcal: number;
  className?: string;
}

interface ChartDataPoint {
  date: string;
  dayLabel: string;
  fullDate: string;
  calories: number | null;
  dayStatus: 'logged' | 'partial' | 'no_data';
  isComplete: boolean;
  targetKcal: number;
}

export const CalorieTrendChart: React.FC<CalorieTrendChartProps> = ({
  dailyData,
  dailyTargetKcal,
  className = '',
}) => {
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  // Format data points
  const chartData: ChartDataPoint[] = dailyData.map((day) => {
    // Format "YYYY-MM-DD" -> "Mon 03"
    let dayLabel = day.date.slice(5); // fallback "MM-DD"
    let fullDate = day.date;
    try {
      const parts = day.date.split('-');
      if (parts.length === 3) {
        const d = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
        dayLabel = d.toLocaleDateString('en-US', { weekday: 'short', day: 'numeric' });
        fullDate = d.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'short', day: 'numeric' });
      }
    } catch {}

    const calories = day.day_status === 'no_data' || typeof day.nutrients.calories_kcal !== 'number'
      ? null
      : Math.round(day.nutrients.calories_kcal);

    return {
      date: day.date,
      dayLabel,
      fullDate,
      calories,
      dayStatus: day.day_status,
      isComplete: day.data_completeness.is_calories_complete,
      targetKcal: Math.round(dailyTargetKcal),
    };
  });

  // Maximum value for Y-axis scaling
  const maxCalories = Math.max(
    dailyTargetKcal * 1.25,
    ...chartData.map((d) => (d.calories ?? 0) * 1.15),
    1000
  );

  if (!isMounted) {
    return (
      <div className={`flex items-center justify-center min-h-[300px] rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface-1)] ${className}`}>
        <div className="text-xs text-[var(--color-text-3)] font-mono animate-pulse">
          Loading calorie trend chart...
        </div>
      </div>
    );
  }

  return (
    <div className={`rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface-1)] p-5 shadow-sm ${className}`}>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
        <div>
          <h3 className="text-base font-bold text-[var(--color-text)] tracking-tight">
            Daily Calorie Intake Trend
          </h3>
          <p className="text-xs text-[var(--color-text-3)]">
            7-day chronological progression with target reference line
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs">
          <span className="flex items-center gap-1.5 text-[var(--color-text-2)] font-mono">
            <span className="w-2.5 h-2.5 rounded-xs bg-emerald-400 inline-block" />
            Within Target
          </span>
          <span className="flex items-center gap-1.5 text-[var(--color-text-2)] font-mono">
            <span className="w-2.5 h-2.5 rounded-xs bg-amber-400 inline-block" />
            Surplus
          </span>
          <span className="flex items-center gap-1.5 text-[var(--color-text-3)] font-mono">
            <span className="w-2.5 h-2.5 rounded-xs bg-slate-600 inline-block" />
            No Data
          </span>
        </div>
      </div>

      <div className="h-[280px] w-full" aria-label="Calorie intake trend chart">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} margin={{ top: 10, right: 10, left: -15, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
            <XAxis
              dataKey="dayLabel"
              tickLine={false}
              axisLine={{ stroke: 'rgba(255,255,255,0.1)' }}
              tick={{ fill: 'var(--color-text-3)', fontSize: 11 }}
            />
            <YAxis
              domain={[0, Math.ceil(maxCalories / 500) * 500]}
              tickLine={false}
              axisLine={{ stroke: 'rgba(255,255,255,0.1)' }}
              tick={{ fill: 'var(--color-text-3)', fontSize: 11 }}
              unit=" kcal"
            />
            <Tooltip
              content={({ active, payload }) => {
                if (!active || !payload || !payload.length) return null;
                const data = payload[0].payload as ChartDataPoint;
                return (
                  <div className="rounded-xl border border-[var(--color-line-strong)] bg-[var(--color-surface-2)] p-3 shadow-xl text-xs space-y-1.5 z-50">
                    <div className="font-semibold text-[var(--color-text)] border-b border-[var(--color-line)] pb-1">
                      {data.fullDate}
                    </div>
                    {data.calories !== null ? (
                      <>
                        <div className="flex items-center justify-between gap-4">
                          <span className="text-[var(--color-text-3)]">Intake:</span>
                          <span className="font-mono font-bold text-[var(--color-text)]">
                            {data.calories} kcal
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-4">
                          <span className="text-[var(--color-text-3)]">Target:</span>
                          <span className="font-mono text-[var(--color-text-2)]">
                            {data.targetKcal} kcal
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-4">
                          <span className="text-[var(--color-text-3)]">Progress:</span>
                          <span
                            className={`font-mono font-bold ${
                              data.calories > data.targetKcal ? 'text-amber-400' : 'text-emerald-400'
                            }`}
                          >
                            {Math.round((data.calories / data.targetKcal) * 100)}%
                            {data.calories > data.targetKcal &&
                              ` (+${data.calories - data.targetKcal} kcal surplus)`}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-4 pt-1 border-t border-[var(--color-line)]">
                          <span className="text-[var(--color-text-3)]">Coverage:</span>
                          <span className="uppercase text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-cyan-500/10 text-cyan-400">
                            {data.dayStatus}
                          </span>
                        </div>
                      </>
                    ) : (
                      <div className="text-slate-400 italic py-1">
                        No meal logs recorded for this day.
                      </div>
                    )}
                  </div>
                );
              }}
            />
            {dailyTargetKcal > 0 && (
              <ReferenceLine
                y={dailyTargetKcal}
                stroke="#06b6d4"
                strokeDasharray="4 4"
                strokeWidth={1.5}
                label={{
                  value: `Target: ${Math.round(dailyTargetKcal)} kcal`,
                  fill: '#06b6d4',
                  fontSize: 10,
                  position: 'insideTopRight',
                }}
              />
            )}
            <Bar dataKey="calories" radius={[6, 6, 0, 0]} maxBarSize={48}>
              {chartData.map((entry, index) => {
                let fillColor = '#334155'; // Slate for no_data / null
                if (entry.calories !== null) {
                  if (entry.calories > dailyTargetKcal) {
                    fillColor = '#f59e0b'; // Amber for surplus
                  } else {
                    fillColor = '#10b981'; // Emerald for within target
                  }
                }
                return <Cell key={`cell-${index}`} fill={fillColor} />;
              })}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="mt-2 text-[11px] text-[var(--color-text-3)] text-center font-mono">
        Unlogged days are distinguished with empty slots and are never coerced to 0 kcal.
      </div>
    </div>
  );
};
