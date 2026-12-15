'use client';

import React, { useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid,
} from 'recharts';
import type { DailyAnalyticsResponse } from '@/types/nutrition';

interface MacroTrendChartProps {
  dailyData: DailyAnalyticsResponse[];
  className?: string;
}

interface MacroPoint {
  dayLabel: string;
  fullDate: string;
  protein: number | null;
  carbs: number | null;
  fat: number | null;
  dayStatus: string;
}

export const MacroTrendChart: React.FC<MacroTrendChartProps> = ({
  dailyData,
  className = '',
}) => {
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  const chartData: MacroPoint[] = dailyData.map((day) => {
    let dayLabel = day.date.slice(5);
    let fullDate = day.date;
    try {
      const parts = day.date.split('-');
      if (parts.length === 3) {
        const d = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
        dayLabel = d.toLocaleDateString('en-US', { weekday: 'short', day: 'numeric' });
        fullDate = d.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'short', day: 'numeric' });
      }
    } catch {}

    const isNoData = day.day_status === 'no_data';
    return {
      dayLabel,
      fullDate,
      protein: isNoData || typeof day.nutrients.protein_g !== 'number' ? null : Math.round(day.nutrients.protein_g * 10) / 10,
      carbs: isNoData || typeof day.nutrients.carbohydrates_g !== 'number' ? null : Math.round(day.nutrients.carbohydrates_g * 10) / 10,
      fat: isNoData || typeof day.nutrients.fat_g !== 'number' ? null : Math.round(day.nutrients.fat_g * 10) / 10,
      dayStatus: day.day_status,
    };
  });

  if (!isMounted) {
    return (
      <div className={`flex items-center justify-center min-h-[300px] rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface-1)] ${className}`}>
        <div className="text-xs text-[var(--color-text-3)] font-mono animate-pulse">
          Loading macronutrient trend chart...
        </div>
      </div>
    );
  }

  return (
    <div className={`rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface-1)] p-5 shadow-sm ${className}`}>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
        <div>
          <h3 className="text-base font-bold text-[var(--color-text)] tracking-tight">
            Macronutrient Intake Trends
          </h3>
          <p className="text-xs text-[var(--color-text-3)]">
            Daily protein, carbohydrate, and fat consumption in grams
          </p>
        </div>
      </div>

      <div className="h-[280px] w-full" aria-label="Macronutrient intake trend chart">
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
              tickLine={false}
              axisLine={{ stroke: 'rgba(255,255,255,0.1)' }}
              tick={{ fill: 'var(--color-text-3)', fontSize: 11 }}
              unit="g"
            />
            <Tooltip
              content={({ active, payload }) => {
                if (!active || !payload || !payload.length) return null;
                const point = payload[0].payload as MacroPoint;
                if (point.protein === null && point.carbs === null && point.fat === null) {
                  return (
                    <div className="rounded-xl border border-[var(--color-line-strong)] bg-[var(--color-surface-2)] p-3 shadow-xl text-xs space-y-1">
                      <div className="font-semibold text-[var(--color-text)]">{point.fullDate}</div>
                      <div className="text-slate-400 italic">No macronutrient data logged.</div>
                    </div>
                  );
                }
                return (
                  <div className="rounded-xl border border-[var(--color-line-strong)] bg-[var(--color-surface-2)] p-3 shadow-xl text-xs space-y-2 z-50">
                    <div className="font-semibold text-[var(--color-text)] border-b border-[var(--color-line)] pb-1">
                      {point.fullDate}
                    </div>
                    <div className="space-y-1 font-mono">
                      <div className="flex items-center justify-between gap-4 text-cyan-400">
                        <span>Protein:</span>
                        <span className="font-bold">{point.protein ?? '—'} g</span>
                      </div>
                      <div className="flex items-center justify-between gap-4 text-amber-400">
                        <span>Carbohydrates:</span>
                        <span className="font-bold">{point.carbs ?? '—'} g</span>
                      </div>
                      <div className="flex items-center justify-between gap-4 text-purple-400">
                        <span>Fat:</span>
                        <span className="font-bold">{point.fat ?? '—'} g</span>
                      </div>
                    </div>
                  </div>
                );
              }}
            />
            <Legend
              verticalAlign="top"
              align="right"
              iconType="circle"
              wrapperStyle={{ paddingBottom: 10, fontSize: 11 }}
            />
            <Bar dataKey="protein" name="Protein" fill="#06b6d4" radius={[4, 4, 0, 0]} maxBarSize={16} />
            <Bar dataKey="carbs" name="Carbs" fill="#f59e0b" radius={[4, 4, 0, 0]} maxBarSize={16} />
            <Bar dataKey="fat" name="Fat" fill="#a855f7" radius={[4, 4, 0, 0]} maxBarSize={16} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};
