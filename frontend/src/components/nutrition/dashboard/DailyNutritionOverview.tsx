'use client';

import React, { useState } from 'react';
import { Beef, Check, ChevronLeft, ChevronRight, Droplet, Flame, TrendingUp, TrendingDown, Wheat } from 'lucide-react';
import type { TargetProgress } from '@/types/nutrition';
import { NutrientProgressRing } from '../common/NutrientProgressRing';
import styles from './DailyNutritionOverview.module.css';

const nutrients = [
  { key: 'calories_kcal', name: 'Calories', title: 'Daily Energy Intake', unit: 'kcal', icon: Flame, color: 'var(--color-text-accent)' },
  { key: 'protein_g', name: 'Protein', title: 'Daily Protein Intake', unit: 'g', icon: Beef, color: 'var(--color-success)' },
  { key: 'carbohydrates_g', name: 'Carbs', title: 'Daily Carbohydrate Intake', unit: 'g', icon: Wheat, color: 'var(--color-accent-blue)' },
  { key: 'fat_g', name: 'Fat', title: 'Daily Fat Intake', unit: 'g', icon: Droplet, color: 'var(--color-accent-purple)' },
];

interface DailyNutritionOverviewProps {
  targetProgress: Record<string, TargetProgress>;
  totalMealsCount: number;
  className?: string;
}

export const DailyNutritionOverview: React.FC<DailyNutritionOverviewProps> = ({
  targetProgress,
  totalMealsCount,
  className = '',
}) => {
  const [index, setIndex] = useState(0);
  const { key, title, name, unit, icon: Icon, color } = nutrients[index];
  const progress = targetProgress[key];
  const available = progress?.target_value > 0 && Number.isFinite(progress.progress_pct);
  const over = available && progress.is_exceeded;
  const format = (value: number) => value.toLocaleString('en-US', { maximumFractionDigits: unit === 'g' ? 1 : 0 });
  const consumed = progress ? format(progress.consumed_value) : '—';
  const target = available ? format(progress.target_value) : '—';
  const balance = over ? progress.surplus_value : Math.max(0, progress?.remaining_value ?? 0);
  const balanceText = balance > 0 && format(balance) === '0' ? '<1' : format(balance);
  const status = !available ? 'No daily target configured' : over
    ? `${balanceText} ${unit} over the daily target`
    : balance === 0 ? 'Daily target reached' : `${balanceText} ${unit} remaining to reach target`;
  const StatusIcon = over ? TrendingUp : balance === 0 ? Check : TrendingDown;
  const previous = (index + nutrients.length - 1) % nutrients.length;
  const next = (index + 1) % nutrients.length;

  return (
    <div className={`${styles.overview} ${className}`} style={{ color: over ? 'var(--color-warning)' : color }}>
      <div className={styles.summary}>
        <div className={styles.heading}>
          <span><Icon size={20} aria-hidden="true" /></span>
          <div>
            <h2>{title}</h2>
            <p>{totalMealsCount} {totalMealsCount === 1 ? 'meal' : 'meals'} recorded</p>
          </div>
        </div>
        <dl className={styles.numbers}>
          <div><dt>Consumed</dt><dd>{consumed} <small>{unit}</small></dd></div>
          <div><dt>Daily target</dt><dd>{target} <small>{unit}</small></dd></div>
          <div><dt>{over ? 'Surplus' : 'Remaining'}</dt>
            <dd>{available ? (over ? '+' : '') + balanceText : '—'} <small>{unit}</small></dd>
          </div>
        </dl>
        <p className={styles.status}>{available && <StatusIcon size={16} aria-hidden="true" />}{status}</p>
      </div>
      <div className={styles.controls} role="group" aria-label="Daily target progress">
        <NutrientProgressRing
          ariaLabel={`${name} target progress`}
          percentage={available ? progress.progress_pct : null}
          size={176}
          strokeWidth={10}
          color={color}
          isExceeded={over}
          icon={<Icon />}
          sublabel={available ? `${consumed} / ${target} ${unit}` : 'No target'}
        />
        <div className={styles.switcher}>
          <button type="button" aria-label={`Show ${nutrients[previous].name} progress`} onClick={() => setIndex(previous)}>
            <ChevronLeft size={18} />
          </button>
          <span aria-live="polite" aria-atomic="true">
            {name}<span className="sr-only"> {available ? `${progress.progress_pct}% of target. ${status}` : status}</span>
          </span>
          <button type="button" aria-label={`Show ${nutrients[next].name} progress`} onClick={() => setIndex(next)}>
            <ChevronRight size={18} />
          </button>
        </div>
      </div>
    </div>
  );
};

