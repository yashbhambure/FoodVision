'use client';

import React, { useState } from 'react';
import { Table, ChevronDown, ChevronUp } from 'lucide-react';
import type { DailyAnalyticsResponse, WeeklyNutrientAverages } from '@/types/nutrition';

interface AccessibleAnalyticsTableProps {
  dailyData: DailyAnalyticsResponse[];
  averages: WeeklyNutrientAverages;
  className?: string;
}

export const AccessibleAnalyticsTable: React.FC<AccessibleAnalyticsTableProps> = ({
  dailyData,
  averages,
  className = '',
}) => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className={`rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface-1)] p-5 shadow-sm space-y-4 ${className}`}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Table className="w-4 h-4 text-cyan-400" />
          <h4 className="text-sm font-bold text-[var(--color-text)]">
            Accessible Tabular Nutrition Data
          </h4>
        </div>
        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          aria-expanded={isOpen}
          aria-controls="analytics-tabular-data"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--color-line)] bg-[var(--color-surface-2)] text-xs font-semibold text-[var(--color-text-2)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-3)] transition-colors focus:outline-hidden"
        >
          <span>{isOpen ? 'Hide Tabular Data' : 'Show Tabular Data'}</span>
          {isOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
      </div>

      <div
        id="analytics-tabular-data"
        className={`overflow-x-auto transition-all duration-200 ${isOpen ? 'block' : 'hidden'}`}
        tabIndex={0}
        role="region"
        aria-label="Daily Nutrition Records and Logged-Day Averages Table"
      >
        <table className="w-full text-left text-xs font-mono border-collapse">
          <thead>
            <tr className="border-b border-[var(--color-line)] bg-[var(--color-surface-2)] text-[var(--color-text-2)]">
              <th scope="col" className="p-2.5 font-semibold">Date</th>
              <th scope="col" className="p-2.5 font-semibold">Status</th>
              <th scope="col" className="p-2.5 font-semibold">Meals</th>
              <th scope="col" className="p-2.5 font-semibold text-right">Calories</th>
              <th scope="col" className="p-2.5 font-semibold text-right">Protein</th>
              <th scope="col" className="p-2.5 font-semibold text-right">Carbs</th>
              <th scope="col" className="p-2.5 font-semibold text-right">Fat</th>
              <th scope="col" className="p-2.5 font-semibold text-right">Fiber</th>
              <th scope="col" className="p-2.5 font-semibold text-right">Sodium</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--color-line)] text-[var(--color-text)]">
            {dailyData.map((day) => {
              const isNoData = day.day_status === 'no_data';
              return (
                <tr
                  key={day.date}
                  className={`hover:bg-[var(--color-surface-2)] ${
                    isNoData ? 'opacity-60 text-slate-400' : ''
                  }`}
                >
                  <td className="p-2.5 font-semibold text-[var(--color-text)]">{day.date}</td>
                  <td className="p-2.5 uppercase text-[10px]">
                    <span
                      className={`px-1.5 py-0.5 rounded ${
                        day.day_status === 'logged'
                          ? 'bg-emerald-500/10 text-emerald-400'
                          : day.day_status === 'partial'
                          ? 'bg-cyan-500/10 text-cyan-400'
                          : 'bg-slate-700/30 text-slate-400'
                      }`}
                    >
                      {day.day_status}
                    </span>
                  </td>
                  <td className="p-2.5">{day.logged_meal_count}</td>
                  <td className="p-2.5 text-right">
                    {typeof day.nutrients.calories_kcal === 'number' ? `${Math.round(day.nutrients.calories_kcal)} kcal` : '—'}
                  </td>
                  <td className="p-2.5 text-right">
                    {typeof day.nutrients.protein_g === 'number' ? `${day.nutrients.protein_g.toFixed(1)}g` : '—'}
                  </td>
                  <td className="p-2.5 text-right">
                    {typeof day.nutrients.carbohydrates_g === 'number' ? `${day.nutrients.carbohydrates_g.toFixed(1)}g` : '—'}
                  </td>
                  <td className="p-2.5 text-right">
                    {typeof day.nutrients.fat_g === 'number' ? `${day.nutrients.fat_g.toFixed(1)}g` : '—'}
                  </td>
                  <td className="p-2.5 text-right">
                    {typeof day.nutrients.fiber_g === 'number' ? `${day.nutrients.fiber_g.toFixed(1)}g` : '—'}
                  </td>
                  <td className="p-2.5 text-right">
                    {typeof day.nutrients.sodium_mg === 'number' ? `${Math.round(day.nutrients.sodium_mg)}mg` : '—'}
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-[var(--color-line-strong)] bg-[var(--color-surface-2)] font-bold text-cyan-300">
              <td className="p-2.5" colSpan={3}>
                Logged-Day Average ({averages.calories_kcal.included_days_count} eligible days)
              </td>
              <td className="p-2.5 text-right">
                {averages.calories_kcal.average_value !== null
                  ? `${Math.round(averages.calories_kcal.average_value)} kcal`
                  : '—'}
              </td>
              <td className="p-2.5 text-right">
                {averages.protein_g.average_value !== null
                  ? `${averages.protein_g.average_value.toFixed(1)}g`
                  : '—'}
              </td>
              <td className="p-2.5 text-right">
                {averages.carbohydrates_g.average_value !== null
                  ? `${averages.carbohydrates_g.average_value.toFixed(1)}g`
                  : '—'}
              </td>
              <td className="p-2.5 text-right">
                {averages.fat_g.average_value !== null
                  ? `${averages.fat_g.average_value.toFixed(1)}g`
                  : '—'}
              </td>
              <td className="p-2.5 text-right">
                {averages.fiber_g.average_value !== null
                  ? `${averages.fiber_g.average_value.toFixed(1)}g`
                  : '—'}
              </td>
              <td className="p-2.5 text-right">
                {averages.sodium_mg.average_value !== null
                  ? `${Math.round(averages.sodium_mg.average_value)}mg`
                  : '—'}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
};
