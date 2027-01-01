'use client';

import { scheduleRequest } from '@/services/scheduleRequest';
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowRight, ArrowUpRight, BarChart2, CheckCircle, ChevronRight,
  Cpu, ScanLine, RefreshCw, Shuffle, Waypoints,
} from 'lucide-react';
import { NeuralDiagram } from '@/components/common/NeuralDiagram';
import { PerformanceMetrics } from './PerformanceMetrics';
import { InferencePipeline } from './InferencePipeline';
import styles from './overview.module.css';
import { fetchModelInfo, fetchMetrics, fetchRandomTestSample, getReferenceThumbnailUrl, type RandomTestSample } from '@/services/api';
import type { ModelInfoResponse, MetricsResponse } from '@/types';

export default function OverviewPage() {
  const [modelInfo, setModelInfo] = useState<ModelInfoResponse | null>(null);
  const [metrics, setMetrics] = useState<MetricsResponse | null>();
  const [randomSample, setRandomSample] = useState<RandomTestSample | null>(null);
  const [isRandomLoading, setIsRandomLoading] = useState(true);
  const [randomError, setRandomError] = useState(false);
  const [thumbError, setThumbError] = useState(false);

  const drawRandomPhoto = () => {
    setIsRandomLoading(true);
    setRandomError(false);
    setThumbError(false);
    setRandomSample(null);
    fetchRandomTestSample()
      .then(setRandomSample)
      .catch(() => setRandomError(true))
      .finally(() => setIsRandomLoading(false));
  };

  useEffect(() => scheduleRequest(() => {
    fetchModelInfo(4000).then(setModelInfo).catch(() => {});
    fetchMetrics(4000).then(setMetrics).catch(() => setMetrics(null));
    drawRandomPhoto();
  }), []);

  const handleShuffleRandom = () => {
    drawRandomPhoto();
  };

  return (
    <div className={styles.overview}>
      <section className={styles.hero}>
        <div className={styles.intro}>
          <div className={styles.eyebrow}><Waypoints size={17} /> Deep learning · Food-101</div>
          <h1>Visual food <span>intelligence</span></h1>
          <p>Identify dishes from a photo, explore how the model sees them, and estimate nutrition per serving.</p>
          <div className={styles.actions}>
            <Link href="/analyzer"><ScanLine size={18} /> Analyze a photo <ArrowRight size={16} /></Link>
            <Link href="/insights"><BarChart2 size={17} /> Model insights</Link>
          </div>
        </div>
        <figure className={styles.scene} aria-label="Illustration of ingredients in a salmon bowl">
          <img src="/vision-bowl.webp" alt="Salmon, edamame, avocado and vegetables on rice" width="1536" height="1024" fetchPriority="high" />
          <svg viewBox="0 0 600 400" aria-hidden="true">
            <g fill="none" stroke="currentColor" strokeWidth="1.6">
              <path d="M130 74V44H160 M440 44H470V74 M470 326V356H440 M160 356H130V326" />
              <path d="M272 158 212 105H99 M386 102 420 72H532 M367 264 425 305H523" strokeWidth="1" />
            </g>
            {[[272,158],[386,102],[367,264]].map(([x,y]) => (
              <g key={x}><circle cx={x} cy={y} r="9" fill="currentColor" opacity=".35" />
                <circle cx={x} cy={y} r="4" fill="white" stroke="currentColor" strokeWidth="2" /></g>
            ))}
          </svg>
          <span>Salmon</span><span>Edamame</span><span>Avocado</span>
        </figure>
      </section>

      <PerformanceMetrics response={metrics} />

      <InferencePipeline model={modelInfo} />

      <div className={styles.details}>
        <section className={`app-panel ${styles.panel}`}>
          <div className={styles.heading}>
            <h2><Cpu /> Model specifications</h2>
            <Link href="/insights">View report <ArrowUpRight size={15} /></Link>
          </div>
          <div className={styles.model}>
            <NeuralDiagram />
            <div><h3>ConvNeXt-Tiny</h3><span className="technical text-xs text-[var(--color-text-3)]">foodvision_v2.pth</span></div>
          </div>
          <dl className={styles.specs}>
            <div><dt>Parameters</dt><dd>27,897,797</dd></div>
            <div><dt>Checkpoint</dt><dd>106.5 MiB</dd></div>
            <div><dt>Runtime</dt><dd>PyTorch · CPU · FP32</dd></div>
            <div><dt>Feature blocks</dt><dd>3 / 3 / 9 / 3</dd></div>
          </dl>
          <p className="text-xs text-[var(--color-text-2)]">Calorie estimates are withheld below {Math.round((modelInfo?.low_confidence_threshold ?? .4) * 100)}% confidence.</p>
        </section>
        <section className={`app-panel ${styles.panel}`}>
          <div className={styles.heading}>
            <h2><Shuffle /> Random test photo</h2>
            <span className="badge-tag badge-cyan">{randomSample ? `Test #${randomSample.index}` : 'Food-101'}</span>
          </div>
          {/* Loading State */}
          {isRandomLoading && (
            <div
              role="status"
              aria-live="polite"
              className="p-4 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] flex items-center gap-3 text-xs sm:text-sm text-[var(--color-text-2)]"
            >
              <RefreshCw className="w-4 h-4 animate-spin text-[var(--color-text-accent)] shrink-0" />
              <span>Loading a random test photo from Food-101...</span>
            </div>
          )}

          {/* Error State */}
          {!isRandomLoading && randomError && (
            <div
              role="alert"
              className="p-4 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] space-y-2.5 text-sm"
            >
              <div className="flex items-start gap-2 text-[var(--color-text-2)]">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>Random photos need the local model service. You can still browse sample photos in the analyzer.</span>
              </div>
            </div>
          )}

          {/* Loaded State */}
          {!isRandomLoading && !randomError && randomSample && (
            <div className="p-3 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-2)] space-y-3">
              <div className="flex items-center gap-3">
                {!thumbError ? (
                  <img
                    src={getReferenceThumbnailUrl(randomSample.index)}
                    alt={`Food-101 test image #${randomSample.index}: ${randomSample.true_class}`}
                    onError={() => setThumbError(true)}
                    className="w-16 h-16 rounded-lg object-cover border border-[var(--color-line)] shrink-0 bg-[var(--color-surface-3)]"
                  />
                ) : (
                  <div className="w-16 h-16 rounded-lg border border-[var(--color-line)] shrink-0 bg-[var(--color-surface-3)] flex items-center justify-center text-xs text-[var(--color-text-3)]">
                    No preview
                  </div>
                )}
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="text-xs text-[var(--color-text-3)]">
                    Selected image · #{randomSample.index}
                  </div>
                  <div className="text-sm font-semibold text-[var(--color-text)] truncate">
                    {randomSample.true_class}
                  </div>
                  <div className="text-xs text-[var(--color-text-2)]">
                    Predicted: <strong className="text-[var(--color-text-accent)]">{randomSample.predicted_class}</strong> ({randomSample.confidence_pct})
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-[var(--color-line)] text-xs">
                <span className="text-[var(--color-text-2)]">Match status:</span>
                {randomSample.is_correct ? (
                  <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400">
                    <CheckCircle className="w-3.5 h-3.5" />
                    <span>Correct match</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 font-semibold text-rose-700 dark:text-rose-400">
                    <AlertCircle className="w-3.5 h-3.5" />
                    <span>Misclassified</span>
                  </span>
                )}
              </div>
            </div>
          )}

          <p className="text-xs text-[var(--color-text-2)] leading-relaxed">
            The analyzer uses a 128 × 128 thumbnail. Its prediction may differ from the original Food-101 result.
          </p>

          <div className="mt-auto pt-3 border-t border-[var(--color-line)] flex flex-wrap items-center justify-between gap-2 text-xs">
            <button
              type="button"
              onClick={handleShuffleRandom}
              disabled={isRandomLoading}
              className="text-[var(--color-text-accent)] hover:underline min-h-[44px] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 font-medium"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRandomLoading ? 'animate-spin' : ''}`} />
              <span>{randomError ? 'Retry' : 'Another photo'}</span>
            </button>

            {randomSample && !isRandomLoading && !randomError && !thumbError ? (
              <Link
                href={`/analyzer?reference=${randomSample.index}`}
                className="min-h-[44px] px-3.5 py-2 rounded-lg bg-[var(--color-surface-1)] border border-[var(--color-line)] hover:border-[var(--accent-cyan)] text-[var(--color-text)] inline-flex items-center gap-1.5 font-semibold transition-colors whitespace-nowrap"
              >
                <span>Analyze thumbnail #{randomSample.index}</span>
                <ChevronRight className="w-3.5 h-3.5 text-[var(--color-text-accent)]" />
              </Link>
            ) : randomError ? (
              <Link className="inline-flex items-center gap-2 min-h-11" href="/analyzer">
                Browse examples <ArrowUpRight size={15} />
              </Link>
            ) : (
              <button
                type="button"
                disabled
                aria-disabled="true"
                className="min-h-[44px] px-3.5 py-2 rounded-lg bg-[var(--color-surface-2)] border border-[var(--color-line)] text-[var(--color-text-3)] inline-flex items-center gap-1.5 font-semibold opacity-60 cursor-not-allowed whitespace-nowrap"
              >
                <span>Analyze</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
