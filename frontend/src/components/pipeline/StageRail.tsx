/**
 * frontend/src/components/pipeline/StageRail.tsx
 * StageRail replaces the legacy pipeline component across FoodVision AI.
 * Displays authoritative 5-stage inference architecture with authentic timings,
 * traveling accent pulse during runs, accessible keyboard controls, and reduced-motion support.
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Database,
  Eye,
  Layers,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Zap,
} from 'lucide-react';
import { PipelineNeuralGrid } from '../neural-grid/NeuralGrid';
import { useTheme } from '../../context/useTheme';
import type { ModelInfoResponse, PipelineState, PredictionResponse } from '../../types';

export interface StageRailProps {
  state?: PipelineState;
  prediction?: PredictionResponse | null;
  isLoading?: boolean;
  errorMessage?: string | null;
  modelInfo?: ModelInfoResponse | null;
  className?: string;
}

interface RailStage {
  id: number;
  number: string;
  title: string;
  module: string;
  tensorShape: string;
  timing?: string;
  statusText: string;
  description: string;
  icon: React.ReactNode;
}

export const StageRail: React.FC<StageRailProps> = ({
  state: explicitState,
  prediction,
  isLoading = false,
  errorMessage,
  modelInfo,
  className = '',
}) => {
  const { reducedMotion } = useTheme();

  // Effective state derived from props
  const effectiveState: PipelineState = useMemo(() => {
    if (explicitState) return explicitState;
    if (errorMessage) return 'error';
    if (isLoading) return 'running';
    if (prediction) {
      return prediction.is_low_confidence ? 'low_confidence' : 'complete';
    }
    return 'idle';
  }, [explicitState, errorMessage, isLoading, prediction]);

  const [activeStageIndex, setActiveStageIndex] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1); // 1x or 2x
  const [pulsePosition, setPulsePosition] = useState<number>(0); // 0 to 100%

  const animTimerRef = useRef<number | null>(null);

  // Real stage timings if prediction is available
  const timings = prediction?.stage_timings_ms;
  const tPreprocess = timings ? `${timings.preprocess.toFixed(1)} ms` : undefined;
  const tForward = timings ? `${timings.forward.toFixed(1)} ms` : undefined;
  const tPostprocess = timings ? `${timings.postprocess.toFixed(1)} ms` : undefined;
  const tTotal = timings
    ? `${timings.total.toFixed(1)} ms`
    : prediction?.inference_time_ms
    ? `${prediction.inference_time_ms.toFixed(1)} ms`
    : undefined;

  // Architectural specifications from /api/model-info
  const arch = modelInfo?.architecture || 'ConvNeXt-Tiny';
  const paramCount = modelInfo?.parameter_count
    ? `${(modelInfo.parameter_count / 1_000_000).toFixed(1)}M (${modelInfo.parameter_count.toLocaleString()})`
    : '—';
  const thresholdPct = modelInfo?.low_confidence_threshold
    ? Math.round(modelInfo.low_confidence_threshold * 100)
    : 40;

  // Build 5 authoritative workflow stages
  const stages: RailStage[] = useMemo(() => {
    return [
      {
        id: 1,
        number: '01',
        title: 'Input Preprocess',
        module: 'EXIF -> 256px -> 224 Center Crop -> Norm',
        tensorShape: '[1, 3, 224, 224]',
        timing: tPreprocess,
        statusText:
          effectiveState === 'idle'
            ? 'Awaits photo input'
            : effectiveState === 'running'
            ? 'Transforming image buffer'
            : 'RGB normalized',
        description:
          'Parses EXIF orientation, converts color to RGB, resizes shortest side to 256px, crops 224x224 center patch, and normalizes channels with ImageNet statistics.',
        icon: <Eye style={{ width: 16, height: 16 }} />,
      },
      {
        id: 2,
        number: '02',
        title: 'Feature Extraction',
        module: `${arch} Backbone (4 Hierarchical Stages)`,
        tensorShape: '[1, 768, 7, 7]',
        timing: tForward,
        statusText:
          effectiveState === 'idle'
            ? `${paramCount} parameters ready`
            : effectiveState === 'running'
            ? 'Forward pass computing'
            : '768-d spatial features extracted',
        description:
          `Applies depthwise separable convolutions across 4 progressive stages (96, 192, 384, 768 channels) to extract hierarchical culinary textures and semantic dish shapes.`,
        icon: <Layers style={{ width: 16, height: 16 }} />,
      },
      {
        id: 3,
        number: '03',
        title: 'Pooling & Softmax',
        module: 'AdaptiveAvgPool2d -> Linear(768, 101) -> Softmax',
        tensorShape: '[1, 101]',
        timing: tPostprocess,
        statusText:
          effectiveState === 'idle'
            ? '101 benchmark classes'
            : effectiveState === 'running'
            ? 'Calculating logits'
            : prediction
            ? `Top-1: ${prediction.predicted_class} (${prediction.confidence_percentage})`
            : 'Probability distribution generated',
        description:
          'Condenses 7x7 spatial activation maps via global average pooling, computes linear logits over 101 Food-101 categories, and normalizes probabilities via Softmax.',
        icon: <Sparkles style={{ width: 16, height: 16 }} />,
      },
      {
        id: 4,
        number: '04',
        title: 'Confidence Guardrail',
        module: `Out-of-Distribution Heuristic (Threshold: ${thresholdPct}%)`,
        tensorShape: `Threshold: ${thresholdPct}%`,
        timing: undefined,
        statusText:
          effectiveState === 'idle'
            ? `${thresholdPct}% safety suppression threshold`
            : effectiveState === 'running'
            ? 'Evaluating threshold'
            : effectiveState === 'low_confidence'
            ? `Suppressed: ${prediction?.confidence_percentage || '<40%'} is below ${thresholdPct}%`
            : `Verified: ${prediction?.confidence_percentage} >= ${thresholdPct}%`,
        description:
          `Enforces empirical safeguard: predictions with maximum softmax confidence below ${thresholdPct}% are flagged as uncertain and calorie lookups are suppressed.`,
        icon:
          effectiveState === 'low_confidence' ? (
            <ShieldAlert style={{ width: 16, height: 16 }} />
          ) : (
            <ShieldCheck style={{ width: 16, height: 16 }} />
          ),
      },
      {
        id: 5,
        number: '05',
        title: 'Nutritional Energy',
        module: 'calories.csv (Typical Serving Table)',
        tensorShape:
          prediction?.calorie_info
            ? `${prediction.calorie_info.calories} kcal`
            : effectiveState === 'low_confidence'
            ? 'Suppressed'
            : 'Table lookup',
        timing: undefined,
        statusText:
          effectiveState === 'idle'
            ? 'Serving database loaded'
            : effectiveState === 'running'
            ? 'Querying serving table'
            : prediction?.calorie_info
            ? `${prediction.calorie_info.calories} kcal / ${prediction.calorie_info.serving}`
            : effectiveState === 'low_confidence'
            ? 'Nutritional lookup withheld'
            : 'Serving table lookup',
        description:
          'Matches predicted culinary dish with verified nutritional database values. Only returned when the confidence guardrail passes.',
        icon: <Database style={{ width: 16, height: 16 }} />,
      },
    ];
  }, [
    arch,
    effectiveState,
    paramCount,
    prediction,
    tForward,
    tPostprocess,
    tPreprocess,
    thresholdPct,
  ]);

  const activeStage = stages[activeStageIndex] || stages[0];

  // Live region announcement derived directly without effect
  const ariaAnnouncement = `Stage ${activeStage.number}: ${activeStage.title}. Output: ${activeStage.tensorShape}. Status: ${activeStage.statusText}. ${activeStage.timing ? 'Latency: ' + activeStage.timing : ''}`;

  // Accent pulse animation along the rail
  useEffect(() => {
    if (reducedMotion || (!isPlaying && effectiveState !== 'running')) {
      return;
    }

    const start = Date.now();
    const duration = 2000 / playbackSpeed;

    const frame = () => {
      const elapsed = Date.now() - start;
      const progress = (elapsed % duration) / duration;
      setPulsePosition(progress * 100);

      const nextIdx = Math.min(4, Math.floor(progress * 5));
      setActiveStageIndex(nextIdx);

      animTimerRef.current = requestAnimationFrame(frame);
    };

    animTimerRef.current = requestAnimationFrame(frame);

    return () => {
      if (animTimerRef.current) cancelAnimationFrame(animTimerRef.current);
    };
  }, [effectiveState, isPlaying, playbackSpeed, reducedMotion]);

  const effectivePulsePos =
    reducedMotion || (!isPlaying && effectiveState !== 'running')
      ? activeStageIndex * 25
      : pulsePosition;

  // Stepping controls
  const handlePrevStage = () => {
    setIsPlaying(false);
    setActiveStageIndex((prev) => (prev > 0 ? prev - 1 : stages.length - 1));
  };

  const handleNextStage = () => {
    setIsPlaying(false);
    setActiveStageIndex((prev) => (prev < stages.length - 1 ? prev + 1 : 0));
  };

  const handleReplay = () => {
    setActiveStageIndex(0);
    setPulsePosition(0);
    setIsPlaying(true);
  };

  // Keyboard navigation
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      handlePrevStage();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      handleNextStage();
    } else if (e.key === 'Home') {
      e.preventDefault();
      setIsPlaying(false);
      setActiveStageIndex(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      setIsPlaying(false);
      setActiveStageIndex(stages.length - 1);
    } else if (e.key === ' ' || e.key === 'Enter') {
      // Toggle play/pause
      if (e.target === e.currentTarget) {
        e.preventDefault();
        setIsPlaying((p) => !p);
      }
    }
  };

  return (
    <div
      className={`card flex flex-col w-full overflow-hidden relative ${className}`}
      style={{
        padding: 'var(--sp-5)',
        backgroundColor: 'var(--color-surface-1)',
        border: '1px solid var(--color-line)',
        borderRadius: 'var(--r-card)',
        gap: 'var(--sp-5)',
      }}
      tabIndex={0}
      onKeyDown={handleKeyDown}
      role="region"
      aria-label="Inference StageRail Pipeline"
    >
      <PipelineNeuralGrid />

      {/* Screen reader live region */}
      <div role="status" aria-live="polite" className="sr-only">
        {ariaAnnouncement}
      </div>

      {/* -------------------------------------------------------------------
          TOP STRIP: Architecture Header & Real Run Latency Summary
          ------------------------------------------------------------------- */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: '16px',
          paddingBottom: '14px',
          borderBottom: '1px solid var(--color-line)',
          width: '100%',
          flexWrap: 'wrap',
          gap: '12px',
        }}
      >
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
          <div
            className="flex items-center justify-center shrink-0"
            style={{
              width: '36px',
              height: '36px',
              borderRadius: 'var(--r-ctrl)',
              backgroundColor: 'var(--color-surface-2)',
              border: '1px solid var(--color-line)',
              color: 'var(--color-accent)',
            }}
            aria-hidden="true"
          >
            <Zap style={{ width: 18, height: 18 }} />
          </div>
          <div>
            <h3
              style={{
                fontSize: 'var(--fs-16)',
                lineHeight: 'var(--lh-16)',
                fontWeight: 'var(--fw-semibold)',
                color: 'var(--color-text)',
                margin: 0,
                whiteSpace: 'nowrap',
              }}
            >
              Sequential 5-stage inference flow
            </h3>
            <span
              style={{
                fontSize: 'var(--fs-12)',
                lineHeight: 'var(--lh-12)',
                color: 'var(--color-text-3)',
                whiteSpace: 'nowrap',
              }}
            >
              {arch} &bull; {paramCount} params &bull; 101 Food-101 categories
            </span>
          </div>
        </div>

        {/* Real latency badge or Model ready on CPU status pill */}
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            padding: '4px 10px',
            borderRadius: '6px',
            fontSize: '11px',
            lineHeight: 1,
            fontWeight: 500,
            backgroundColor: 'var(--color-surface-2)',
            border: '1px solid var(--color-line)',
            whiteSpace: 'nowrap',
            flexShrink: 0,
          }}
        >
          <span
            style={{
              width: 7,
              height: 7,
              borderRadius: '50%',
              backgroundColor: tTotal ? 'var(--color-success)' : 'var(--color-accent)',
              flexShrink: 0,
            }}
          />
          <span style={{ color: 'var(--color-text)', fontSize: '11px', whiteSpace: 'nowrap' }}>
            {tTotal ? `Inference: ${tTotal}` : 'Model ready on CPU'}
          </span>
        </div>
      </div>

      {/* -------------------------------------------------------------------
          THE STAGE RAIL (Horizontal track with 5 interactive stage nodes)
          ------------------------------------------------------------------- */}
      <div className="relative w-full flex flex-col" style={{ padding: 'var(--sp-2) 0' }}>
        {/* Continuous background rail track line */}
        <div
          className="absolute left-6 right-6"
          style={{
            top: '20px',
            height: '2px',
            backgroundColor: 'var(--color-line)',
            zIndex: 1,
          }}
          aria-hidden="true"
        />

        {/* Single accent pulse traveling along the rail during runs */}
        {!reducedMotion && (effectiveState === 'running' || isPlaying) && (
          <div
            className="absolute"
            style={{
              top: '19px',
              left: `${effectivePulsePos}%`,
              width: '40px',
              height: '4px',
              backgroundColor: 'var(--color-accent)',
              borderRadius: '2px',
              boxShadow: '0 0 12px var(--color-accent)',
              transform: 'translateX(-50%)',
              zIndex: 2,
              transition: 'left 60ms linear',
            }}
            aria-hidden="true"
          />
        )}

        {/* 5 Stage Node Buttons (Strict 5-column grid with identical card styling) */}
        <div
          className="relative z-10 w-full"
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(5, minmax(0, 1fr))',
            gap: '12px',
          }}
        >
          {stages.map((stg, idx) => {
            const isSelected = activeStageIndex === idx;
            const hasRunTiming = Boolean(stg.timing);

            return (
              <button
                key={stg.id}
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  setActiveStageIndex(idx);
                }}
                className="flex flex-col text-left cursor-pointer focus-ring transition-all"
                style={{
                  padding: '12px',
                  borderRadius: '6px',
                  background: isSelected ? 'rgba(6, 182, 212, 0.08)' : 'rgba(255, 255, 255, 0.02)',
                  border: isSelected ? '1px solid #06B6D4' : '1px solid rgba(255, 255, 255, 0.08)',
                  boxShadow: isSelected ? '0 0 12px rgba(6, 182, 212, 0.25)' : 'none',
                  minWidth: 0,
                  minHeight: '84px',
                  justifyContent: 'space-between',
                  boxSizing: 'border-box',
                }}
                aria-label={`Select stage ${stg.number}: ${stg.title}`}
                aria-current={isSelected ? 'step' : undefined}
              >
                {/* Top: Node circle on the card */}
                <div className="flex items-center justify-between w-full mb-1">
                  <div
                    className="flex items-center justify-center shrink-0"
                    style={{
                      width: '24px',
                      height: '24px',
                      borderRadius: '50%',
                      backgroundColor: isSelected
                        ? '#06B6D4'
                        : hasRunTiming
                        ? 'var(--color-surface-3)'
                        : 'var(--color-surface-2)',
                      color: isSelected
                        ? '#05070D'
                        : hasRunTiming
                        ? 'var(--color-text)'
                        : 'var(--color-text-3)',
                      border: isSelected ? '1px solid #06B6D4' : '1px solid rgba(255, 255, 255, 0.1)',
                      fontSize: '11px',
                      fontWeight: 700,
                      fontFamily: 'monospace',
                    }}
                  >
                    {stg.number}
                  </div>

                  <span
                    style={{
                      color: isSelected ? '#06B6D4' : 'var(--color-text-3)',
                      display: 'flex',
                      alignItems: 'center',
                    }}
                  >
                    {stg.icon}
                  </span>
                </div>

                {/* Stage Title */}
                <span
                  style={{
                    fontSize: '13px',
                    lineHeight: '16px',
                    fontWeight: isSelected ? 600 : 500,
                    color: isSelected ? 'var(--color-text)' : 'var(--color-text-2)',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    width: '100%',
                    display: 'block',
                  }}
                  title={stg.title}
                >
                  {stg.title}
                </span>

                {/* Stage Tensor / Fact Tag */}
                <span
                  className="mono"
                  style={{
                    fontSize: '11px',
                    lineHeight: '14px',
                    color: isSelected ? '#06B6D4' : 'var(--color-text-3)',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    width: '100%',
                    display: 'block',
                    marginTop: '4px',
                  }}
                  title={stg.timing || stg.tensorShape}
                >
                  {stg.timing || stg.tensorShape}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* -------------------------------------------------------------------
          ACTIVE STAGE INSPECTION PANEL (Tokens, real telemetry, no claims)
          ------------------------------------------------------------------- */}
      {/* -------------------------------------------------------------------
          ACTIVE STAGE INSPECTION PANEL (Tokens, real telemetry, no claims)
          ------------------------------------------------------------------- */}
      <div
        style={{
          padding: '16px',
          display: 'flex',
          flexDirection: 'column',
          gap: '10px',
          backgroundColor: 'var(--color-surface-2)',
          border: '1px solid var(--color-line)',
          borderRadius: 'var(--r-ctrl)',
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-subtle pb-3" style={{ borderBottom: '1px solid var(--color-line)' }}>
          <div className="flex items-center min-w-0">
            <span
              className="mono"
              style={{
                fontSize: 'var(--fs-12)',
                lineHeight: '18px',
                padding: '4px 10px',
                marginRight: '8px',
                borderRadius: '6px',
                backgroundColor: 'var(--color-surface-3)',
                color: 'var(--color-accent)',
                border: '1px solid var(--color-line)',
                display: 'inline-flex',
                alignItems: 'center',
                fontWeight: 600,
                whiteSpace: 'nowrap',
                flexShrink: 0,
              }}
            >
              Stage {activeStage.number}
            </span>
            <span
              style={{
                fontSize: 'var(--fs-16)',
                fontWeight: 'var(--fw-semibold)',
                color: 'var(--color-text)',
                whiteSpace: 'nowrap',
              }}
            >
              {activeStage.title}
            </span>
          </div>

          {/* Tensor output chip */}
          <div className="flex items-center gap-2">
            <span
              className="mono"
              style={{
                fontSize: 'var(--fs-12)',
                lineHeight: '18px',
                height: '20px',
                padding: '0 var(--sp-2)',
                borderRadius: 'var(--r-ctrl)',
                backgroundColor: 'var(--color-surface-3)',
                color: 'var(--color-text-2)',
                border: '1px solid var(--color-line)',
                display: 'inline-flex',
                alignItems: 'center',
                whiteSpace: 'nowrap',
              }}
            >
              Shape: {activeStage.tensorShape}
            </span>
            {activeStage.timing && (
              <span
                className="mono tabular-nums"
                style={{
                  fontSize: 'var(--fs-12)',
                  lineHeight: '18px',
                  height: '20px',
                  padding: '0 var(--sp-2)',
                  borderRadius: 'var(--r-ctrl)',
                  backgroundColor: 'var(--color-surface-3)',
                  color: 'var(--color-success)',
                  border: '1px solid var(--color-line)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  whiteSpace: 'nowrap',
                }}
              >
                {activeStage.timing}
              </span>
            )}
          </div>
        </div>

        {/* Computational Module & Description */}
        <div className="flex flex-col gap-1">
          <span
            className="mono"
            style={{
              fontSize: 'var(--fs-12)',
              color: 'var(--color-text-3)',
            }}
          >
            Operation: {activeStage.module}
          </span>
          <p
            style={{
              fontSize: 'var(--fs-14)',
              lineHeight: 'var(--lh-14)',
              color: 'var(--color-text-2)',
              margin: 0,
            }}
          >
            {activeStage.description}
          </p>
        </div>

        {/* Status / Verdict strip */}
        <div
          className="flex items-center gap-2 pt-2 border-t border-subtle"
          style={{
            borderTop: '1px solid var(--color-line)',
            fontSize: 'var(--fs-12)',
            color: 'var(--color-text-2)',
          }}
        >
          <span style={{ color: 'var(--color-accent)' }}>&bull;</span>
          <span>{activeStage.statusText}</span>
        </div>
      </div>

      {/* -------------------------------------------------------------------
          BOTTOM CONTROLS TOOLBAR (Playback Footer Bar)
          ------------------------------------------------------------------- */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginTop: '16px',
          paddingTop: '14px',
          borderTop: '1px solid var(--color-line)',
          width: '100%',
          flexWrap: 'wrap',
          gap: '12px',
        }}
      >
        {/* Stepping & Playback controls: gap 6px */}
        <div className="btn-group-transport" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
          {/* Step Previous */}
          <button
            type="button"
            onClick={handlePrevStage}
            aria-label="Previous pipeline stage"
            className="cursor-pointer flex items-center justify-center focus-ring"
            style={{
              width: '36px',
              height: '36px',
              borderRadius: 'var(--r-ctrl)',
              border: '1px solid var(--color-ctrl-border)',
              backgroundColor: 'var(--color-surface-2)',
              color: 'var(--color-text-2)',
            }}
          >
            <ChevronLeft style={{ width: 16, height: 16 }} />
          </button>

          {/* Play / Pause Toggle */}
          <button
            type="button"
            onClick={() => setIsPlaying((p) => !p)}
            aria-label={isPlaying ? 'Pause animation' : 'Play animation'}
            className="cursor-pointer flex items-center gap-2 focus-ring btn-icon-label"
            style={{
              height: '36px',
              padding: '0 16px',
              borderRadius: '8px',
              border: '1px solid var(--color-accent)',
              backgroundColor: isPlaying ? 'var(--color-surface-2)' : 'transparent',
              color: 'var(--color-accent)',
              fontSize: 'var(--fs-14)',
              fontWeight: 'var(--fw-medium)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
              whiteSpace: 'nowrap',
            }}
          >
            {isPlaying ? (
              <>
                <Pause style={{ width: 14, height: 14 }} />
                <span>Pause</span>
              </>
            ) : (
              <>
                <Play style={{ width: 14, height: 14 }} />
                <span>Play pulse</span>
              </>
            )}
          </button>

          {/* Step Next */}
          <button
            type="button"
            onClick={handleNextStage}
            aria-label="Next pipeline stage"
            className="cursor-pointer flex items-center justify-center focus-ring"
            style={{
              width: '36px',
              height: '36px',
              borderRadius: 'var(--r-ctrl)',
              border: '1px solid var(--color-ctrl-border)',
              backgroundColor: 'var(--color-surface-2)',
              color: 'var(--color-text-2)',
            }}
          >
            <ChevronRight style={{ width: 16, height: 16 }} />
          </button>

          {/* Replay */}
          <button
            type="button"
            onClick={handleReplay}
            aria-label="Replay pipeline from stage 1"
            className="cursor-pointer flex items-center justify-center focus-ring"
            style={{
              width: '36px',
              height: '36px',
              borderRadius: 'var(--r-ctrl)',
              border: '1px solid var(--color-ctrl-border)',
              backgroundColor: 'var(--color-surface-2)',
              color: 'var(--color-text-2)',
            }}
            title="Replay from start"
          >
            <RotateCcw style={{ width: 14, height: 14 }} />
          </button>
        </div>

        {/* Speed toggle and reduced motion badge: gap 6px */}
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
          {/* 1x / 2x Speed toggles */}
          <div
            className="inline-flex items-center"
            style={{
              backgroundColor: 'var(--color-surface-2)',
              border: '1px solid var(--color-ctrl-border)',
              borderRadius: 'var(--r-ctrl)',
              height: '36px',
              padding: '2px',
              gap: '4px',
            }}
            role="group"
            aria-label="Animation speed"
          >
            <button
              type="button"
              onClick={() => setPlaybackSpeed(1)}
              className="cursor-pointer flex items-center justify-center focus-ring"
              style={{
                width: '32px',
                height: '30px',
                borderRadius: '4px',
                border: 'none',
                backgroundColor: playbackSpeed === 1 ? 'var(--color-surface-1)' : 'transparent',
                color: playbackSpeed === 1 ? 'var(--color-accent)' : 'var(--color-text-3)',
                fontSize: '11px',
                fontWeight: 600,
              }}
              aria-label="1x speed"
              aria-pressed={playbackSpeed === 1}
            >
              1x
            </button>
            <button
              type="button"
              onClick={() => setPlaybackSpeed(2)}
              className="cursor-pointer flex items-center justify-center focus-ring"
              style={{
                width: '32px',
                height: '30px',
                borderRadius: '4px',
                border: 'none',
                backgroundColor: playbackSpeed === 2 ? 'var(--color-surface-1)' : 'transparent',
                color: playbackSpeed === 2 ? 'var(--color-accent)' : 'var(--color-text-3)',
                fontSize: '11px',
                fontWeight: 600,
              }}
              aria-label="2x speed"
              aria-pressed={playbackSpeed === 2}
            >
              2x
            </button>
          </div>

          {/* Reduced motion indicator if enabled */}
          {reducedMotion && (
            <span
              style={{
                fontSize: 'var(--fs-12)',
                color: 'var(--color-warning)',
                padding: '0 var(--sp-2)',
                whiteSpace: 'nowrap',
              }}
            >
              Motion reduced
            </span>
          )}
        </div>
      </div>
    </div>
  );
};

export default StageRail;
