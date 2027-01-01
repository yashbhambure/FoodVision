'use client';

import { useId, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, ChartNoAxesCombined, ChevronDown, Crosshair, Image, Layers3, X } from 'lucide-react';
import type { MetricsResponse } from '@/types';
import styles from './metrics.module.css';

const number = (value: number) => value.toLocaleString('en-US');
const percent = (value: number) => value.toFixed(2) + '%';
const dishName = (name: string) => name.replaceAll('_', ' ').replace(/\b\w/g, char => char.toUpperCase());

// Keep the published Food-101 snapshot together so its counts never mix with another evaluation.
const snapshot = {
  top1: 89.76, top5: 98.18, f1: 89.73, precision: 89.74, recall: 89.76,
  correct: 22664, test: 25250, train: 75750, classes: 101,
};

function benchmark(response: MetricsResponse | null | undefined) {
  const metrics = response?.available ? response.metrics : null;
  const first = metrics?.headline_metrics?.v2_top1_test;
  const fifth = metrics?.headline_metrics?.v2_top5_test;
  const evaluation = metrics?.full_test_eval;
  const dataset = metrics?.dataset;
  const test = first?.total_count ?? evaluation?.sample_size;
  const train = dataset?.official_split?.train;
  const correct = first?.correct_count;

  if (!test || !train || !dataset?.total_classes || correct == null || correct > test ||
    first?.value == null || fifth?.value == null || evaluation?.macro_f1 == null ||
    evaluation.macro_precision == null || evaluation.macro_recall == null) {
    return { ...snapshot, saved: true, dishes: [] };
  }
  return {
    saved: false, test, train, correct, classes: dataset.total_classes,
    top1: first.value, top5: fifth.value, f1: evaluation.macro_f1 * 100,
    precision: evaluation.macro_precision * 100, recall: evaluation.macro_recall * 100,
    dishes: metrics?.per_class_metrics ?? [],
  };
}

function ScoreRing({ value }: { value: number }) {
  return (
    <svg viewBox="0 0 80 80" fill="none" className={styles.ring} aria-hidden="true">
      <circle cx="40" cy="40" r="34" stroke="var(--color-line-strong)" strokeWidth="5" opacity=".55" />
      <circle cx="40" cy="40" r="34" pathLength="100" transform="rotate(-90 40 40)"
        stroke="currentColor" strokeWidth="5" strokeDasharray="100" strokeDashoffset={100 - value} />
      <circle cx="40" cy="40" r="26" pathLength="120" stroke="currentColor" opacity=".6"
        strokeDasharray="1 2" strokeWidth="3" />
    </svg>
  );
}

function Bar({ label, value, total }: { label: string; value: number; total?: number }) {
  return (
    <div className={styles.row}>
      <span>{label}</span>
      <span aria-hidden="true"><i style={{ width: (total ? value / total * 100 : value) + '%' }} /></span>
      <strong>{total ? number(value) : percent(value)}</strong>
    </div>
  );
}

export function PerformanceMetrics({ response }: { response: MetricsResponse | null | undefined }) {
  const data = benchmark(response);
  const [active, setActive] = useState<number | null>(null);
  const [selectedDish, setSelectedDish] = useState('');
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const panel = useId();
  const dish = data.dishes.find(item => item.class_name === selectedDish);
  const total = data.train + data.test;
  const testShare = data.test / total * 100;
  const metrics = [
    {
      label: 'Top-1 accuracy', value: data.top1, icon: Crosshair,
      caption: number(data.correct) + ' correct predictions',
      title: 'First choice',
      explanation: `The model’s highest-ranked dish matched the label on ${number(data.correct)} of ${number(data.test)} test photos.`,
    },
    {
      label: 'Top-5 accuracy', value: data.top5, icon: Layers3,
      caption: `${(data.top5 - data.top1).toFixed(2)} pts above Top-1`,
      title: 'Five chances to match',
      explanation: `A prediction counts as correct if the true dish appears anywhere in the first five results. It was missing from ${percent(100 - data.top5)} of those lists.`,
    },
    {
      label: 'Macro F1 score', value: data.f1, icon: ChartNoAxesCombined,
      caption: `${data.classes} equally weighted classes`,
      title: 'Precision and recall by dish',
      explanation: `F1 combines precision and recall for each dish. Macro F1 averages those scores, giving each of the ${data.classes} classes equal weight.`,
    },
    {
      label: 'Test images', value: testShare, icon: Image,
      caption: `${Number(testShare.toFixed(2))}% of the dataset`,
      title: 'Official Food-101 split',
      explanation: `Food-101 contains ${number(total)} photos across ${data.classes} dish classes. The ${number(data.test)} test photos are held out from training to measure performance on unseen images.`,
    },
  ];

  function closePanel() {
    if (active !== null) buttons.current[active]?.focus({ preventScroll: true });
    setActive(null);
  }

  return (
    <section className={styles.benchmarks} aria-label="Food-101 benchmark results"
      onKeyDown={event => { if (event.key === 'Escape' && active !== null) closePanel(); }}>
      {metrics.map(({ label, value, caption, icon: Icon }, index) => (
        <button type="button" className={styles.card} key={label} data-metric={index}
          ref={element => { buttons.current[index] = element; }}
          aria-controls={panel} aria-expanded={active === index}
          onClick={() => setActive(active === index ? null : index)}>
          <span className={styles.label}>{label}<ChevronDown size={16} aria-hidden="true" /></span>
          <span className={styles.reading}>
            <span className={styles.value}>{index === 3 ? number(data.test) : <>{value.toFixed(2)}<span>%</span></>}</span>
            <span className={styles.instrument} aria-hidden="true"><ScoreRing value={value} /><Icon /></span>
          </span>
          <span className={styles.caption}>{caption}</span>
        </button>
      ))}

      {response !== undefined && data.saved && (
        <p className={styles.notice} role="status">Showing the saved Food-101 benchmark. The full report is unavailable.</p>
      )}
      <div id={panel} hidden={active === null} className={styles.detail} data-metric={active}>
        {active !== null && <>
          <div className={styles.copy}>
            <h3>{metrics[active].title}</h3>
            <p>{metrics[active].explanation}</p>
            <Link href="/insights">View model insights <ArrowUpRight size={15} /></Link>
          </div>
          <div className={styles.chart}>
            {active === 0 && <>
              <Bar label="Correct" value={data.correct} total={data.test} />
              <Bar label="Missed" value={data.test - data.correct} total={data.test} />
            </>}
            {active === 1 && <>
              <Bar label="Top-1" value={data.top1} />
              <Bar label="Top-5" value={data.top5} />
            </>}
            {active === 2 && <>
              {data.dishes.length > 0 && (
                <select aria-label="Compare scores by dish" value={selectedDish} onChange={e => setSelectedDish(e.target.value)}>
                  <option value="">All classes · macro average</option>
                  {data.dishes.map(item => (
                    <option key={item.class_name} value={item.class_name}>{dishName(item.class_name)}</option>
                  ))}
                </select>
              )}
              <Bar label="Precision" value={dish ? dish.precision * 100 : data.precision} />
              <Bar label="Recall" value={dish ? dish.recall * 100 : data.recall} />
              <Bar label="F1 score" value={dish ? dish.f1 * 100 : data.f1} />
            </>}
            {active === 3 && <>
              <Bar label="Training" value={data.train} total={total} />
              <Bar label="Test" value={data.test} total={total} />
            </>}
          </div>
          <button type="button" className={styles.close} onClick={closePanel} aria-label="Close metric details"><X size={18} /></button>
        </>}
      </div>
    </section>
  );
}
