'use client';

import React, { useState, useEffect } from 'react';
import {
  UtensilsCrossed,
  Calendar,
  Clock,
  Sparkles,
  Flame,
  Activity,
  Layers,
  ChevronRight,
  Info,
} from 'lucide-react';
import type { FrequentFoodItem, FrequentFoodsResponse } from '@/types/nutrition';
import { fetchFrequentFoods } from '@/services/nutritionApi';

interface FrequentFoodsCardProps {
  timezone: string;
}

export const FrequentFoodsCard: React.FC<FrequentFoodsCardProps> = ({ timezone }) => {
  const [period, setPeriod] = useState<'7d' | '30d' | '90d' | 'all'>('30d');
  const [data, setData] = useState<FrequentFoodsResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    const loadFrequentFoods = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const res = await fetchFrequentFoods({ period, timezone, limit: 10 });
        if (isMounted) {
          setData(res);
        }
      } catch (err: unknown) {
        if (isMounted) {
          setError(err instanceof Error ? err.message : 'Failed to load frequent foods.');
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };

    loadFrequentFoods();
    return () => {
      isMounted = false;
    };
  }, [period, timezone]);

  const formatDate = (isoString?: string) => {
    if (!isoString) return '--';
    try {
      const d = new Date(isoString);
      return d.toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    } catch {
      return isoString;
    }
  };

  return (
    <div className="rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface-1)] p-5 space-y-5">
      {/* Header & Period Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-0.5">
          <h3 className="text-sm font-bold text-[var(--color-text)] flex items-center gap-2">
            <UtensilsCrossed className="w-4 h-4 text-cyan-400" />
            Frequently Logged Foods
          </h3>
          <p className="text-xs text-[var(--color-text-3)]">
            Dishes most frequently recorded in your consumed meal logs
          </p>
        </div>

        {/* Period Selector Tabs */}
        <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-line)] text-xs">
          {(['7d', '30d', '90d', 'all'] as const).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPeriod(p)}
              className={`px-2.5 py-1 rounded-lg font-medium transition-colors cursor-pointer ${
                period === p
                  ? 'bg-[var(--color-surface-1)] text-cyan-400 font-semibold shadow-xs'
                  : 'text-[var(--color-text-3)] hover:text-[var(--color-text)]'
              }`}
            >
              {p === '7d' ? '7 Days' : p === '30d' ? '30 Days' : p === '90d' ? '90 Days' : 'All Time'}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="py-8 text-center text-xs text-[var(--color-text-3)] animate-pulse">
          <Sparkles className="w-5 h-5 mx-auto text-cyan-400 animate-spin mb-2" />
          Analyzing logged dishes...
        </div>
      ) : error ? (
        <div className="p-3.5 rounded-xl border border-rose-500/30 bg-rose-500/10 text-xs text-rose-300">
          {error}
        </div>
      ) : !data || data.items.length === 0 ? (
        <div className="py-8 text-center text-xs text-[var(--color-text-3)] space-y-1">
          <p className="font-semibold text-[var(--color-text-2)]">No foods logged for this period</p>
          <p>Dishes you log in your meal journal will appear here with frequency metrics.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Summary Metric Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            <div className="p-3 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-line)] shadow-xs">
              <span className="text-[10px] uppercase font-bold text-[var(--color-text-3)] block">
                Unique Foods Logged
              </span>
              <span className="text-lg font-bold font-mono text-[var(--color-text)]">
                {data.total_unique_foods}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-line)] shadow-xs">
              <span className="text-[10px] uppercase font-bold text-[var(--color-text-3)] block">
                Total Meals in Period
              </span>
              <span className="text-lg font-bold font-mono text-[var(--color-text)]">
                {data.total_logged_meals}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-line)] col-span-2 sm:col-span-1 shadow-xs">
              <span className="text-[10px] uppercase font-bold text-[var(--color-text-3)] block">
                Top Dish Frequency
              </span>
              <span className="text-lg font-bold font-mono text-cyan-400">
                {data.items[0]?.logged_count || 0} times
              </span>
            </div>
          </div>

          {/* Foods Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--color-line)] text-[var(--color-text-3)]">
                  <th className="py-2.5 px-3 font-semibold w-10">#</th>
                  <th className="py-2.5 px-3 font-semibold">Dish &amp; Classification</th>
                  <th className="py-2.5 px-3 font-semibold text-center">Times Logged</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Avg Portion</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Avg Calories</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Last Logged</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-line)]">
                {data.items.map((item: FrequentFoodItem, idx: number) => (
                  <tr
                    key={item.food_id}
                    className="hover:bg-[var(--color-surface-2)] transition-colors"
                  >
                    <td className="py-3 px-3 font-mono font-bold text-[var(--color-text-3)]">
                      {idx + 1}
                    </td>
                    <td className="py-3 px-3">
                      <div className="space-y-0.5">
                        <span className="font-semibold text-[var(--color-text)] block">
                          {item.dish_name}
                        </span>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {item.cuisine && (
                            <span className="text-[10px] px-1.5 py-0.2 rounded-sm bg-[var(--color-surface-2)] text-cyan-300 font-mono">
                              {item.cuisine}
                            </span>
                          )}
                          {item.category && (
                            <span className="text-[10px] px-1.5 py-0.2 rounded-sm bg-[var(--color-surface-2)] text-[var(--color-text-3)] font-mono">
                              {item.category}
                            </span>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3 text-center">
                      <span className="inline-block px-2 py-0.5 rounded-full font-mono font-bold text-xs bg-cyan-500/10 text-cyan-400 border border-cyan-500/30">
                        {item.logged_count}x
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-[var(--color-text-2)]">
                      {item.average_portion_g}g
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-[var(--color-text)] font-semibold">
                      {item.average_calories_kcal !== null && item.average_calories_kcal !== undefined
                        ? `${item.average_calories_kcal.toFixed(0)} kcal`
                        : '--'}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-[var(--color-text-3)]">
                      {formatDate(item.last_logged_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Observations */}
          {data.observations && data.observations.length > 0 && (
            <div className="pt-2 border-t border-[var(--color-line)] space-y-1">
              <span className="text-[10px] uppercase font-bold text-[var(--color-text-3)] tracking-wider">
                Factual Frequency Notes
              </span>
              <ul className="text-xs text-[var(--color-text-2)] space-y-1">
                {data.observations.map((obs, i) => (
                  <li key={i} className="flex items-start gap-1.5">
                    <span className="text-cyan-400 font-bold">•</span>
                    <span>{obs}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

