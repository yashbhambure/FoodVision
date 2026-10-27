'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  NeuralHudNavbar,
  type HudTab,
} from '@/components/hud/NeuralHudNavbar';
import { NeuralScanner } from '@/components/hud/NeuralScanner';
import { NeuralDiagnostics } from '@/components/hud/NeuralDiagnostics';
import { ArchitectureHud } from '@/components/hud/ArchitectureHud';
import { BenchmarksHud } from '@/components/hud/BenchmarksHud';
import { HistoryHud } from '@/components/hud/HistoryHud';
import { SettingsHud } from '@/components/hud/SettingsHud';
import { DynamicInfiniteGrid } from '@/components/hud/DynamicInfiniteGrid';
import { NeuralTelemetryDock } from '@/components/hud/NeuralTelemetryDock';
import {
  fetchHealth,
  fetchModelInfo,
  fetchBenchmarks,
  fetchMetrics,
  predictImage,
  ApiError,
} from '@/services/api';
import type {
  HealthResponse,
  ModelInfoResponse,
  BenchmarkResponse,
  MetricsResponse,
  PredictionResponse,
  HistoryItem,
} from '@/types';

export default function FoodVisionDashboard() {
  const [currentTab, setCurrentTab] = useState<HudTab>('analyzer');

  // Backend telemetry state
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [modelInfo, setModelInfo] = useState<ModelInfoResponse | null>(null);
  const [benchmarks, setBenchmarks] = useState<BenchmarkResponse | null>(null);
  const [metrics, setMetrics] = useState<MetricsResponse | null>(null);
  const [isBackendHealthy, setIsBackendHealthy] = useState<boolean | null>(null);

  // Active specimen & prediction state
  const [selectedPreviewUrl, setSelectedPreviewUrl] = useState<string | null>(null);
  const [selectedFileName, setSelectedFileName] = useState<string | null>(null);
  const [selectedFileSize, setSelectedFileSize] = useState<string | null>(null);
  const [prediction, setPrediction] = useState<PredictionResponse | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);

  // Settings & session history
  const [useTta, setUseTta] = useState<boolean>(false);
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [history, setHistory] = useState<HistoryItem[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = localStorage.getItem('foodvision_history');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  // Sync theme with document element
  useEffect(() => {
    try {
      const savedTheme = localStorage.getItem('foodvision_theme') as 'dark' | 'light';
      if (savedTheme) {
        setTheme(savedTheme);
        document.documentElement.classList.toggle('dark', savedTheme === 'dark');
        document.documentElement.classList.toggle('light', savedTheme === 'light');
      }
    } catch {}
  }, []);

  const handleToggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    document.documentElement.classList.toggle('dark', next === 'dark');
    document.documentElement.classList.toggle('light', next === 'light');
    try {
      localStorage.setItem('foodvision_theme', next);
    } catch {}
  };

  const handleToggleTta = () => {
    setUseTta((prev) => !prev);
  };

  // Health check probe
  const checkHealth = useCallback(async (): Promise<boolean> => {
    try {
      const h = await fetchHealth(4000);
      setHealth(h);
      const ok = Boolean(h.status === 'ok' && h.model_loaded);
      setIsBackendHealthy(ok);
      return ok;
    } catch {
      setHealth(null);
      setIsBackendHealthy(false);
      return false;
    }
  }, []);

  // Poll health and load metadata
  useEffect(() => {
    let active = true;

    const loadMetadata = async () => {
      try {
        const [info, bench, metr] = await Promise.all([
          fetchModelInfo(5000).catch(() => null),
          fetchBenchmarks(5000).catch(() => null),
          fetchMetrics(5000).catch(() => null),
        ]);
        if (active) {
          if (info) setModelInfo(info);
          if (bench) setBenchmarks(bench);
          if (metr) setMetrics(metr);
        }
      } catch {}
    };

    const init = async () => {
      const ok = await checkHealth();
      if (ok && active) {
        await loadMetadata();
      }
    };
    init();

    const interval = setInterval(() => {
      checkHealth();
    }, 15000);

    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [checkHealth]);

  // Execute inference on selected food specimen
  const handleImageSelected = async (file: File) => {
    const previewUrl = URL.createObjectURL(file);
    setSelectedPreviewUrl(previewUrl);
    setSelectedFileName(file.name);
    setSelectedFileSize(`${(file.size / 1024).toFixed(1)} KB`);
    setIsAnalyzing(true);
    setAnalysisError(null);

    try {
      const result = await predictImage(file, useTta);
      setPrediction(result);

      // Create history item
      const historyItem: HistoryItem = {
        id: `scan_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        timestamp: Date.now(),
        predicted_class: result.predicted_class,
        raw_class: result.raw_class,
        confidence: result.confidence,
        confidence_percentage: result.confidence_percentage,
        inference_time_ms: result.inference_time_ms,
        inference_mode: result.inference_mode,
        calorie_info: result.calorie_info,
        top_predictions: result.top_predictions,
        is_low_confidence: result.is_low_confidence,
        preview_url: previewUrl,
      };

      setHistory((prev) => {
        const updated = [historyItem, ...prev.slice(0, 49)];
        try {
          localStorage.setItem('foodvision_history', JSON.stringify(updated));
        } catch {}
        return updated;
      });
    } catch (err: any) {
      if (err instanceof ApiError) {
        setAnalysisError(`Inference API Error (${err.status}): ${err.detail}`);
      } else {
        setAnalysisError(err?.message || 'Failed to process culinary specimen. Ensure FastAPI backend is running on port 8000.');
      }
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleDeleteHistoryItem = (id: string) => {
    setHistory((prev) => {
      const updated = prev.filter((item) => item.id !== id);
      try {
        localStorage.setItem('foodvision_history', JSON.stringify(updated));
      } catch {}
      return updated;
    });
  };

  const handleClearHistory = () => {
    setHistory([]);
    try {
      localStorage.removeItem('foodvision_history');
    } catch {}
  };

  return (
    <div className="relative min-h-screen flex flex-col justify-between bg-[var(--color-bg)] text-[var(--color-text)] selection:bg-[var(--hud-cyan)]/20 selection:text-[var(--hud-cyan)]">
      {/* Dynamic Infinitely Moving Neural Grid Background */}
      <DynamicInfiniteGrid />

      {/* Main HUD Navbar */}
      <NeuralHudNavbar
        currentTab={currentTab}
        onTabChange={setCurrentTab}
        health={health}
        isBackendHealthy={isBackendHealthy}
        useTta={useTta}
        onToggleTta={handleToggleTta}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        historyCount={history.length}
      />

      {/* Main Content Area — Expands gracefully to fit full page without clumsiness */}
      <main className="relative z-10 mx-auto w-full max-w-[1920px] px-4 sm:px-6 md:px-8 lg:px-10 xl:px-12 py-5 flex-1 flex flex-col justify-start">
        {currentTab === 'analyzer' && (
          <>
            <div className="hud-layout-grid">
              <div className="flex flex-col">
                <NeuralScanner
                  onImageSelected={handleImageSelected}
                  isAnalyzing={isAnalyzing}
                  selectedPreviewUrl={selectedPreviewUrl}
                  selectedFileName={selectedFileName}
                  selectedFileSize={selectedFileSize}
                />
              </div>
              <div className="flex flex-col">
                <NeuralDiagnostics
                  prediction={prediction}
                  isAnalyzing={isAnalyzing}
                  error={analysisError}
                />
              </div>
            </div>

            {/* Bottom Panoramic Neural Telemetry & Benchmark Dock */}
            <NeuralTelemetryDock />
          </>
        )}

        {currentTab === 'architecture' && <ArchitectureHud modelInfo={modelInfo} />}

        {currentTab === 'benchmarks' && <BenchmarksHud benchmarks={benchmarks} metrics={metrics} />}

        {currentTab === 'history' && (
          <HistoryHud
            history={history}
            onDeleteItem={handleDeleteHistoryItem}
            onClearAll={handleClearHistory}
          />
        )}

        {currentTab === 'settings' && (
          <SettingsHud
            health={health}
            isBackendHealthy={isBackendHealthy}
            onRefreshHealth={checkHealth}
            useTta={useTta}
            onToggleTta={handleToggleTta}
            theme={theme}
            onToggleTheme={handleToggleTheme}
          />
        )}
      </main>

      {/* High-Tech HUD Telemetry Footer */}
      <footer className="relative z-10 border-t border-[var(--hud-card-border)] bg-[var(--color-bg)]/85 py-3.5 text-center text-xs text-[var(--color-text-3)] backdrop-blur-md">
        <div className="mx-auto flex max-w-[1920px] flex-col sm:flex-row items-center justify-between px-4 sm:px-6 md:px-8 lg:px-10 xl:px-12 gap-2">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-[var(--hud-cyan)] shadow-[0_0_8px_var(--hud-cyan)]" />
            <span>FOODVISION // CONVNEXT-TINY (ETH ZURICH FOOD-101)</span>
          </div>
          <div className="flex items-center gap-3">
            <span>27.89M WEIGHTS</span>
            <span>•</span>
            <span>89.77% TOP-1 ACC</span>
            <span>•</span>
            <span>40% SAFETY GUARDRAIL</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
