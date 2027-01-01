'use client';

import { scheduleRequest } from '@/services/scheduleRequest';
import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Layers,
  Users,
  Cpu,
  GitCompare,
  RotateCw,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import type {
  PredictionResponse,
  ExplainRegionsResponse,
  ExplainNeighborsResponse,
  ExplainFeaturesResponse,
  ExplainContrastResponse,
} from '@/types';
import {
  fetchExplainRegions,
  fetchExplainNeighbors,
  fetchExplainFeatures,
  fetchExplainContrast,
  ApiError,
} from '@/services/api';
import { FOOD_101_CLASSES } from '@/constants/food101Classes';
import { RegionsSection } from './RegionsSection';
import { NeighborsSection } from './NeighborsSection';
import { FeaturesSection } from './FeaturesSection';
import { ContrastSection } from './ContrastSection';

export type ExplainerTab = 'regions' | 'neighbors' | 'features' | 'contrast';

interface PatternExplainerProps {
  imageFile: File | null;
  previewUrl: string | null;
  prediction: PredictionResponse | null;
  initialTab?: ExplainerTab;
  compact?: boolean;
}

type TabStatus = 'idle' | 'loading' | 'success' | 'error' | 'unavailable';

export const PatternExplainer: React.FC<PatternExplainerProps> = ({
  imageFile,
  previewUrl,
  prediction,
  initialTab = 'regions',
  compact = false,
}) => {
  const [activeTab, setActiveTab] = useState<ExplainerTab>(initialTab);

  // Per-tab cached data
  const [regionsData, setRegionsData] = useState<ExplainRegionsResponse | null>(null);
  const [neighborsData, setNeighborsData] = useState<ExplainNeighborsResponse | null>(null);
  const [featuresData, setFeaturesData] = useState<ExplainFeaturesResponse | null>(null);
  const [contrastData, setContrastData] = useState<ExplainContrastResponse | null>(null);

  // Per-tab status
  const [statusMap, setStatusMap] = useState<Record<ExplainerTab, TabStatus>>({
    regions: 'idle',
    neighbors: 'idle',
    features: 'idle',
    contrast: 'idle',
  });

  // Per-tab error message
  const [errorMap, setErrorMap] = useState<Record<ExplainerTab, string | null>>({
    regions: null,
    neighbors: null,
    features: null,
    contrast: null,
  });

  // Track upload signature to invalidate stale data on new photo
  const currentUploadSigRef = useRef<string>('');
  const newUploadSig = imageFile
    ? `${imageFile.name}_${imageFile.size}_${imageFile.lastModified}`
    : '';

  // Reset explanation state when a new image is uploaded
  useEffect(() => {
    if (newUploadSig !== currentUploadSigRef.current) {
      currentUploadSigRef.current = newUploadSig;
      setRegionsData(null);
      setNeighborsData(null);
      setFeaturesData(null);
      setContrastData(null);
      setStatusMap({
        regions: 'idle',
        neighbors: 'idle',
        features: 'idle',
        contrast: 'idle',
      });
      setErrorMap({
        regions: null,
        neighbors: null,
        features: null,
        contrast: null,
      });
    }
  }, [newUploadSig]);

  // Find target class index from prediction
  const targetClassIdx = React.useMemo(() => {
    if (!prediction) return 0;
    const idx = FOOD_101_CLASSES.findIndex(
      (c) =>
        c.name.toLowerCase() === prediction.predicted_class.toLowerCase() ||
        c.id.toLowerCase() === prediction.raw_class.toLowerCase()
    );
    return idx >= 0 ? idx : 0;
  }, [prediction]);

  // Fetch Regions & Ablation
  const loadRegions = useCallback(async () => {
    if (!imageFile) return;
    setStatusMap((prev) => ({ ...prev, regions: 'loading' }));
    setErrorMap((prev) => ({ ...prev, regions: null }));

    try {
      const resp = await fetchExplainRegions(imageFile, targetClassIdx);
      setRegionsData(resp);
      setStatusMap((prev) => ({ ...prev, regions: 'success' }));
    } catch (err: unknown) {
      if (err instanceof ApiError && err.status === 503) {
        setStatusMap((prev) => ({ ...prev, regions: 'unavailable' }));
        setErrorMap((prev) => ({ ...prev, regions: err.detail }));
      } else {
        const msg = err instanceof Error ? err.message : 'Failed to compute visual regions.';
        setStatusMap((prev) => ({ ...prev, regions: 'error' }));
        setErrorMap((prev) => ({ ...prev, regions: msg }));
      }
    }
  }, [imageFile, targetClassIdx]);

  // Fetch Reference Neighbors
  const loadNeighbors = useCallback(async () => {
    if (!imageFile) return;
    setStatusMap((prev) => ({ ...prev, neighbors: 'loading' }));
    setErrorMap((prev) => ({ ...prev, neighbors: null }));

    try {
      const resp = await fetchExplainNeighbors(imageFile);
      setNeighborsData(resp);
      setStatusMap((prev) => ({ ...prev, neighbors: 'success' }));
    } catch (err: unknown) {
      if (err instanceof ApiError && err.status === 503) {
        setStatusMap((prev) => ({ ...prev, neighbors: 'unavailable' }));
        setErrorMap((prev) => ({ ...prev, neighbors: err.detail }));
      } else {
        const msg = err instanceof Error ? err.message : 'Failed to retrieve reference neighbors.';
        setStatusMap((prev) => ({ ...prev, neighbors: 'error' }));
        setErrorMap((prev) => ({ ...prev, neighbors: msg }));
      }
    }
  }, [imageFile]);

  // Fetch Feature Patterns
  const loadFeatures = useCallback(async () => {
    if (!imageFile) return;
    setStatusMap((prev) => ({ ...prev, features: 'loading' }));
    setErrorMap((prev) => ({ ...prev, features: null }));

    try {
      const resp = await fetchExplainFeatures(imageFile, targetClassIdx);
      setFeaturesData(resp);
      setStatusMap((prev) => ({ ...prev, features: 'success' }));
    } catch (err: unknown) {
      if (err instanceof ApiError && err.status === 503) {
        setStatusMap((prev) => ({ ...prev, features: 'unavailable' }));
        setErrorMap((prev) => ({ ...prev, features: err.detail }));
      } else {
        const msg = err instanceof Error ? err.message : 'Failed to extract feature patterns.';
        setStatusMap((prev) => ({ ...prev, features: 'error' }));
        setErrorMap((prev) => ({ ...prev, features: msg }));
      }
    }
  }, [imageFile, targetClassIdx]);

  // Fetch Contrast vs Alternative (triggered only on user selection)
  const loadContrast = useCallback(
    async (alternativeClassIdx: number) => {
      if (!imageFile) return;
      setStatusMap((prev) => ({ ...prev, contrast: 'loading' }));
      setErrorMap((prev) => ({ ...prev, contrast: null }));

      try {
        const resp = await fetchExplainContrast(imageFile, alternativeClassIdx, targetClassIdx);
        setContrastData(resp);
        setStatusMap((prev) => ({ ...prev, contrast: 'success' }));
      } catch (err: unknown) {
        if (err instanceof ApiError && err.status === 503) {
          setStatusMap((prev) => ({ ...prev, contrast: 'unavailable' }));
          setErrorMap((prev) => ({ ...prev, contrast: err.detail }));
        } else {
          const msg = err instanceof Error ? err.message : 'Failed to compute contrastive analysis.';
          setStatusMap((prev) => ({ ...prev, contrast: 'error' }));
          setErrorMap((prev) => ({ ...prev, contrast: msg }));
        }
      }
    },
    [imageFile, targetClassIdx]
  );

  // Automatically trigger lazy-loading when a tab becomes active if it is idle
  useEffect(() => scheduleRequest(() => {
    if (!imageFile) return;

    if (activeTab === 'regions' && statusMap.regions === 'idle') {
      loadRegions();
    } else if (activeTab === 'neighbors' && statusMap.neighbors === 'idle') {
      loadNeighbors();
    } else if (activeTab === 'features' && statusMap.features === 'idle') {
      loadFeatures();
    }
    // Contrast is NOT automatically loaded on tab switch to avoid eager execution;
    // it executes only when the user selects an alternative dish or clicks Compare.
  }), [activeTab, imageFile, statusMap, loadRegions, loadNeighbors, loadFeatures]);

  // Tab definitions
  const tabs: { id: ExplainerTab; label: string; icon: React.ReactNode }[] = [
    {
      id: 'regions',
      label: 'Regions & Ablation',
      icon: <Layers className="h-4 w-4" />,
    },
    {
      id: 'neighbors',
      label: 'Reference Neighbors',
      icon: <Users className="h-4 w-4" />,
    },
    {
      id: 'features',
      label: 'Feature Patterns',
      icon: <Cpu className="h-4 w-4" />,
    },
    {
      id: 'contrast',
      label: 'Contrast vs Alternative',
      icon: <GitCompare className="h-4 w-4" />,
    },
  ];

  // If no specimen has been analyzed yet
  if (!prediction || !imageFile) {
    return (
      <div className="app-panel p-5 sm:p-6 text-center space-y-2.5">
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--color-surface-2)] text-[var(--color-text-3)] border border-[var(--color-line)]">
          <Sparkles className="h-6 w-6" />
        </div>
        <h3 className="text-base font-semibold text-[var(--color-text)] font-mono">
          Pattern Explainer Standby
        </h3>
        <p className="text-xs text-[var(--color-text-2)] font-mono max-w-md mx-auto">
          Upload or select a food photo above to inspect cell-level Grad-CAM attribution, nearest benchmark reference examples, latent feature channels, and alternative class discrimination.
        </p>
      </div>
    );
  }

  const currentStatus = statusMap[activeTab];
  const currentError = errorMap[activeTab];

  return (
    <div className={`app-panel ${compact ? 'p-3.5 sm:p-4' : 'p-5 sm:p-6'} space-y-6 relative overflow-hidden`}>
      <div className="corner-bracket corner-tl" />
      <div className="corner-bracket corner-tr" />
      <div className="corner-bracket corner-bl" />
      <div className="corner-bracket corner-br" />

      {/* Header Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[var(--color-line)] pb-4 mb-2">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="badge-tag badge-cyan">Model Internals</span>
            <span className="badge-tag badge-purple">Visual Explanation</span>
          </div>
          <h3 className="text-lg font-semibold text-[var(--color-text)] font-mono tracking-tight">
            Pattern Explainer & Attribution Insights
          </h3>
          <p className="text-xs text-[var(--color-text-3)] font-mono mt-0.5">
            Target Specimen: <strong className="text-[var(--color-text)]">{prediction.predicted_class}</strong> ({prediction.confidence_percentage} confidence)
          </p>
        </div>

        {/* Tab Navigation (Touch-friendly >= 44px) */}
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap rounded-xl p-1 bg-[var(--color-surface-2)] border border-[var(--color-line)] w-full lg:w-auto gap-1.5">
          {tabs.map((t) => {
            const isActive = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`min-h-[44px] px-3 py-2 rounded-lg text-xs font-mono font-medium transition-all flex items-center justify-center sm:justify-start gap-2 ${
                  isActive
                    ? 'bg-[var(--accent-cyan-dim)] text-[var(--accent-cyan)] border border-[var(--accent-cyan)]/40 shadow-sm'
                    : 'text-[var(--color-text-2)] hover:text-[var(--color-text)] border border-transparent'
                }`}
              >
                {t.icon}
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Content Area Based on Status */}
      {currentStatus === 'loading' && (
        <div className="py-12 flex flex-col items-center justify-center text-center space-y-3">
          <div className="h-10 w-10 rounded-full border-2 border-[var(--accent-cyan)]/20 border-t-[var(--accent-cyan)] animate-spin" />
          <h4 className="text-sm font-semibold text-[var(--color-text)] font-mono">
            {activeTab === 'regions' && 'Computing cell-level Grad-CAM & connected regions...'}
            {activeTab === 'neighbors' && 'Querying 25,250 official test reference vectors...'}
            {activeTab === 'features' && 'Extracting latent classifier feature contributions...'}
            {activeTab === 'contrast' && 'Computing differential contrastive gradients...'}
          </h4>
          <p className="text-xs text-[var(--color-text-3)] font-mono max-w-xs">
            Lazy-loading explanation computations without impacting primary inference.
          </p>
        </div>
      )}

      {currentStatus === 'unavailable' && (
        <div className="p-6 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-center space-y-3">
          <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/20 text-amber-400">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <h4 className="text-sm font-semibold text-amber-400 font-mono">
            Explanation Service Unavailable (HTTP 503)
          </h4>
          <p className="text-xs text-[var(--color-text-2)] font-mono max-w-md mx-auto leading-relaxed">
            {currentError ||
              'The explanation engine requires offline artifacts validated against the exact active checkpoint hash. Service is safely gated to prevent mismatched representations.'}
          </p>
          <button
            type="button"
            onClick={() => {
              if (activeTab === 'regions') loadRegions();
              else if (activeTab === 'neighbors') loadNeighbors();
              else if (activeTab === 'features') loadFeatures();
            }}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-line)] text-xs font-mono text-[var(--color-text)] hover:border-amber-400 transition-all inline-flex items-center gap-2"
          >
            <RotateCw className="h-3.5 w-3.5" />
            <span>Retry Connection</span>
          </button>
        </div>
      )}

      {currentStatus === 'error' && (
        <div className="p-6 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-center space-y-3">
          <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-rose-500/20 text-rose-400">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <h4 className="text-sm font-semibold text-rose-400 font-mono">
            Analysis Request Failed
          </h4>
          <p className="text-xs text-[var(--color-text-2)] font-mono max-w-md mx-auto">
            {currentError || 'An unexpected error occurred while executing the explanation.'}
          </p>
          <button
            type="button"
            onClick={() => {
              if (activeTab === 'regions') loadRegions();
              else if (activeTab === 'neighbors') loadNeighbors();
              else if (activeTab === 'features') loadFeatures();
            }}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-line)] text-xs font-mono text-[var(--color-text)] hover:border-rose-400 transition-all inline-flex items-center gap-2"
          >
            <RotateCw className="h-3.5 w-3.5" />
            <span>Retry</span>
          </button>
        </div>
      )}

      {/* Populated Tab Views */}
      {currentStatus === 'success' && activeTab === 'regions' && regionsData && (
        <RegionsSection data={regionsData} previewUrl={previewUrl} />
      )}

      {currentStatus === 'success' && activeTab === 'neighbors' && neighborsData && (
        <NeighborsSection data={neighborsData} />
      )}

      {currentStatus === 'success' && activeTab === 'features' && featuresData && (
        <FeaturesSection data={featuresData} />
      )}

      {/* Contrast view handles idle, running, and populated internally */}
      {activeTab === 'contrast' && currentStatus !== 'loading' && currentStatus !== 'unavailable' && (
        <ContrastSection
          data={contrastData}
          isLoading={statusMap.contrast === 'loading'}
          error={errorMap.contrast}
          targetClass={prediction.predicted_class}
          targetClassIdx={targetClassIdx}
          topPredictions={prediction.top_predictions || []}
          previewUrl={previewUrl}
          onRunContrast={loadContrast}
        />
      )}
    </div>
  );
};

