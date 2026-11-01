'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { ImageScanner } from '@/components/upload/ImageScanner';
import { PredictionPanel } from '@/components/panels/PredictionPanel';
import { RunTimingPanel } from '@/components/panels/RunTimingPanel';
import { PatternExplainer } from '@/components/explainer/PatternExplainer';
import { predictImage } from '@/services/api';
import type { PredictionResponse } from '@/types';
import {
  saveLocalHistoryRecord,
  type LocalHistoryRecord,
  FEEDBACK_SCHEMA_VERSION,
} from '@/services/localFeedback';

function AnalyzerContent() {
  const searchParams = useSearchParams();
  const sampleParam = searchParams.get('sample');

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [selectedPreviewUrl, setSelectedPreviewUrl] = useState<string | null>(null);
  const [selectedFileName, setSelectedFileName] = useState<string | null>(null);
  const [selectedFileSize, setSelectedFileSize] = useState<string | null>(null);

  const [prediction, setPrediction] = useState<PredictionResponse | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);

  const handleImageSelected = useCallback(async (file: File) => {
    setSelectedFile(file);
    setSelectedFileName(file.name);
    setSelectedFileSize(`${(file.size / (1024 * 1024)).toFixed(2)} MB`);

    const preview = URL.createObjectURL(file);
    setSelectedPreviewUrl(preview);
    setIsAnalyzing(true);
    setAnalysisError(null);

    try {
      const result = await predictImage(file, false);
      setPrediction(result);

      // Save to browser-local history record (up to 1,000 items)
      const record: LocalHistoryRecord = {
        schema_version: FEEDBACK_SCHEMA_VERSION,
        id: `hist_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        timestamp: Date.now(),
        preview_url: preview,
        predicted_class: result.predicted_class,
        raw_class: result.raw_class,
        confidence: result.confidence,
        confidence_percentage: result.confidence_percentage,
        calories: result.calorie_info?.calories || null,
        serving: result.calorie_info?.serving || null,
        calorie_info: result.calorie_info || null,
        top_predictions: result.top_predictions || [],
        inference_mode: result.inference_mode,
        inference_time_ms: result.inference_time_ms,
        is_low_confidence: result.is_low_confidence,
        reliability_str: result.reliability?.display_string || null,
        unfamiliar_warning: result.unfamiliar?.is_unfamiliar ? result.unfamiliar.message : null,
        matched_taught_dish_name: result.matched_taught_dish?.name || null,
        candidate_guess: result.best_known_guess?.class_name || null,
        feedback: null,
      };

      saveLocalHistoryRecord(record);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Analysis failed. Please try again.';
      setAnalysisError(msg);
    } finally {
      setIsAnalyzing(false);
    }
  }, []);

  // Handle sample query param if coming from Overview launcher
  useEffect(() => {
    if (sampleParam && !selectedFile) {
      const samplePath = `/samples/${sampleParam}.jpg`;
      fetch(samplePath)
        .then((res) => res.blob())
        .then((blob) => {
          const file = new File([blob], `${sampleParam}.jpg`, { type: 'image/jpeg' });
          handleImageSelected(file);
        })
        .catch(() => {});
    }
  }, [sampleParam, selectedFile, handleImageSelected]);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left Column: Image Scanner (Upload, Camera, Presets) */}
        <div className="lg:col-span-6 flex flex-col h-full">
          <ImageScanner
            onImageSelected={handleImageSelected}
            isAnalyzing={isAnalyzing}
            selectedPreviewUrl={selectedPreviewUrl}
            selectedFileName={selectedFileName}
            selectedFileSize={selectedFileSize}
          />
        </div>

        {/* Right Column: Prediction Diagnostics & Grad-CAM */}
        <div className="lg:col-span-6 flex flex-col h-full">
          <PredictionPanel
            prediction={prediction}
            isAnalyzing={isAnalyzing}
            error={analysisError}
            imageFile={selectedFile}
            previewUrl={selectedPreviewUrl}
          />
        </div>
      </div>

      {/* Dedicated Insights / Pattern Explainer Subsection */}
      <section id="pattern-explainer-section">
        <PatternExplainer
          imageFile={selectedFile}
          previewUrl={selectedPreviewUrl}
          prediction={prediction}
        />
      </section>

      {/* Bottom Timing Panel */}
      <RunTimingPanel timing={prediction?.stage_timings_ms} />
    </div>
  );
}

export default function AnalyzerPage() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-center text-xs font-mono text-[var(--color-text-3)]">
          Loading food analyzer...
        </div>
      }
    >
      <AnalyzerContent />
    </Suspense>
  );
}
