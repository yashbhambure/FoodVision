'use client';

import { getUseTta } from '@/services/inferencePreferences';

import React, { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { ImageScanner } from '@/components/upload/ImageScanner';
import { ScanLine } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { PredictionPanel } from '@/components/panels/PredictionPanel';
import { RunTimingPanel } from '@/components/panels/RunTimingPanel';
import { PatternExplainer } from '@/components/explainer/PatternExplainer';
import { IngredientSection } from '@/components/ingredients/IngredientSection';
import { NutritionSection } from '@/components/nutrition/NutritionSection';
import { SubstitutionDashboard } from '@/components/substitution/SubstitutionDashboard';
import { MultiFoodDetectionOverlay } from '@/components/predictions/MultiFoodDetectionOverlay';
import { PortionIntelligenceCard } from '@/components/predictions/PortionIntelligenceCard';
import { MultimodalAssistantCard } from '@/components/assistant/MultimodalAssistantCard';
import { getReferenceThumbnailUrl, predictImage } from '@/services/api';
import type { PredictionResponse } from '@/types';
import {
  makeHistoryThumbnail,
  saveLocalHistoryRecord,
  type LocalHistoryRecord,
  FEEDBACK_SCHEMA_VERSION,
} from '@/services/localFeedback';

function AnalyzerContent() {
  const searchParams = useSearchParams();
  const sampleParam = searchParams.get('sample');
  const referenceParam = searchParams.get('reference');
  const analysisInFlight = useRef(false);
  const referenceRequested = useRef<string | null>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [selectedPreviewUrl, setSelectedPreviewUrl] = useState<string | null>(null);
  const [selectedFileName, setSelectedFileName] = useState<string | null>(null);
  const [selectedFileSize, setSelectedFileSize] = useState<string | null>(null);

  const [prediction, setPrediction] = useState<PredictionResponse | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);

  useEffect(() => {
    if (selectedPreviewUrl) return () => URL.revokeObjectURL(selectedPreviewUrl);
  }, [selectedPreviewUrl]);

  const handleImageSelected = useCallback(async (file: File) => {
    if (analysisInFlight.current) return;
    analysisInFlight.current = true;
    setSelectedFile(file);
    setSelectedFileName(file.name);
    setSelectedFileSize(`${(file.size / (1024 * 1024)).toFixed(2)} MB`);

    const preview = URL.createObjectURL(file);
    setSelectedPreviewUrl(preview);
    setIsAnalyzing(true);
    setAnalysisError(null);
    setPrediction(null);

    try {
      const result = await predictImage(file, getUseTta());
      setPrediction(result);

      // Save to browser-local history record (up to 1,000 items)
      const record: LocalHistoryRecord = {
        schema_version: FEEDBACK_SCHEMA_VERSION,
        id: `hist_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        timestamp: Date.now(),
        preview_url: await makeHistoryThumbnail(file),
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
      analysisInFlight.current = false;
      setIsAnalyzing(false);
    }
  }, []);

  useEffect(() => {
    if (!referenceParam || !/^\d+$/.test(referenceParam) || referenceRequested.current === referenceParam) return;
    referenceRequested.current = referenceParam;
    fetch(getReferenceThumbnailUrl(Number(referenceParam)))
      .then((res) => {
        if (!res.ok) throw new Error('Reference image unavailable');
        return res.blob();
      })
      .then((blob) => handleImageSelected(new File([blob], `reference-${referenceParam}.webp`, { type: blob.type })))
      .catch(() => setAnalysisError('Could not load the selected reference image. Please try another image.'));
  }, [referenceParam, handleImageSelected]);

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
    <div className="space-y-8">
      <PageHeader
        title="Food photo analyzer"
        description="Choose a photo to identify the dish, review prediction confidence, and explore its estimated nutrition."
        icon={<ScanLine className="h-5 w-5" />}
      />
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-stretch">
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

      {/* Phase 6A/6B: Multi-Food Recognition & Object Detection Section */}
      {selectedPreviewUrl && (
        <section id="multi-food-detection-section" className="w-full">
          <MultiFoodDetectionOverlay
            imageFile={selectedFile}
            previewUrl={selectedPreviewUrl}
          />
        </section>
      )}

      {/* Phase 6C: Portion Estimation & Volume Intelligence Section */}
      {selectedFile && (
        <section id="portion-intelligence-section" className="w-full">
          <PortionIntelligenceCard
            imageFile={selectedFile}
          />
        </section>
      )}

      {/* Ingredient Intelligence Section */}
      {selectedFile && (
        <IngredientSection
          imageFile={selectedFile}
          previewUrl={selectedPreviewUrl}
          dishHint={prediction?.raw_class}
        />
      )}

      {/* Smart Nutrition Intelligence Section */}
      <NutritionSection
        prediction={prediction}
        isAnalyzing={isAnalyzing}
      />

      {/* Smart Food Substitution Engine Section */}
      <SubstitutionDashboard
        initialFoodKey={prediction?.raw_class}
        embedded={true}
      />

      {/* Phase 6E: Multimodal Food Intelligence Assistant Section */}
      <section id="multimodal-assistant-section" className="w-full">
        <MultimodalAssistantCard
          imageFile={selectedFile}
          previewUrl={selectedPreviewUrl}
          prediction={prediction}
        />
      </section>

      {/* Dedicated Insights / Pattern Explainer Subsection */}
      <section id="pattern-explainer-section" className="w-full">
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
