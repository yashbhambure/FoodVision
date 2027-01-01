'use client';

import { scheduleRequest } from '@/services/scheduleRequest';
import React, { useState, useEffect } from 'react';
import {
  Boxes,
  Layers,
  AlertCircle,
  CheckCircle2,
  Sliders,
  RefreshCw,
  Eye,
  EyeOff,
  Crosshair,
  Image as ImageIcon,
} from 'lucide-react';
import type {
  FoodSegmentationResponse,
} from '@/types';
import { segmentFood } from '@/services/api';

interface MultiFoodDetectionOverlayProps {
  imageFile: File | null;
  previewUrl: string | null;
  className?: string;
  onSelectFood?: (foodLabel: string) => void;
}

type ViewMode = 'segmentation' | 'detection' | 'original';

export function MultiFoodDetectionOverlay({
  imageFile,
  previewUrl,
  className = '',
  onSelectFood,
}: MultiFoodDetectionOverlayProps) {
  // Active View Mode: 'segmentation' (Phase 6B), 'detection' (Phase 6A), or 'original'
  const [viewMode, setViewMode] = useState<ViewMode>('segmentation');

  // Segmentation & Detection Data
  const [segData, setSegData] = useState<FoodSegmentationResponse | null>(null);

  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Filter & Detection Controls
  const [confidenceThreshold, setConfidenceThreshold] = useState<number>(0.25);
  const [classifyCrops, setClassifyCrops] = useState<boolean>(true);
  const [activeRegionId, setActiveRegionId] = useState<string | null>(null);

  // Visibility toggle set for individual food regions
  const [hiddenRegionIds, setHiddenRegionIds] = useState<Set<string>>(new Set());

  // Run segmentation and detection
  const runVisionAnalysis = async (file: File, conf: number, crops: boolean) => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      // Execute Phase 6B segmentation (which includes bounding boxes, polygon masks, and crop classifications)
      const segRes = await segmentFood(file, conf, crops);
      setSegData(segRes);

      if (segRes.regions.length > 0) {
        setActiveRegionId(segRes.regions[0].region_id);
      } else {
        setActiveRegionId(null);
      }
      setHiddenRegionIds(new Set());
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Visual segmentation failed';
      setErrorMessage(msg);
    } finally {
      setIsLoading(false);
    }
  };

  // Only a new image triggers an automatic request. Control changes wait for Apply.
  const analyzeNewImage = React.useEffectEvent((imageFile: File) => {
    runVisionAnalysis(imageFile, confidenceThreshold, classifyCrops);
  });

  useEffect(() => scheduleRequest(() => {
    if (imageFile) {
      analyzeNewImage(imageFile);
    } else {
      setSegData(null);
      setActiveRegionId(null);
      setErrorMessage(null);
      setHiddenRegionIds(new Set());
    }
  }), [imageFile]);

  const handleApplyThreshold = () => {
    if (imageFile) {
      runVisionAnalysis(imageFile, confidenceThreshold, classifyCrops);
    }
  };

  const toggleRegionVisibility = (regionId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setHiddenRegionIds((prev) => {
      const next = new Set(prev);
      if (next.has(regionId)) {
        next.delete(regionId);
      } else {
        next.add(regionId);
      }
      return next;
    });
  };

  if (!previewUrl) {
    return null;
  }

  const activeRegions = segData?.regions || [];
  const activeCount = segData?.regions_count || 0;

  return (
    <div className={`p-5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] space-y-5 shadow-xs ${className}`}>
      {/* Header & Badges */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-border)] pb-4">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            <Layers className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-semibold text-[var(--color-text-1)]">
                Food Segmentation & Visual Isolation
              </h3>
              <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25 whitespace-nowrap">
                Visual Masks
              </span>
            </div>
            <p className="text-xs text-[var(--color-text-3)]">
              Pixel-level food masks with YOLOv8n-seg & ConvNeXt-Tiny hybrid refinement
            </p>
          </div>
        </div>

        {/* View Mode Switcher */}
        <div className="flex items-center p-1 rounded-lg bg-[var(--color-surface-2)] border border-[var(--color-border)] text-xs font-medium">
          <button
            onClick={() => setViewMode('segmentation')}
            className={`px-3 py-1 rounded-md transition-all flex items-center gap-1.5 ${
              viewMode === 'segmentation'
                ? 'bg-emerald-500 text-white shadow-xs'
                : 'text-[var(--color-text-2)] hover:text-[var(--color-text-1)]'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Pixel Masks</span>
          </button>
          <button
            onClick={() => setViewMode('detection')}
            className={`px-3 py-1 rounded-md transition-all flex items-center gap-1.5 ${
              viewMode === 'detection'
                ? 'bg-emerald-500 text-white shadow-xs'
                : 'text-[var(--color-text-2)] hover:text-[var(--color-text-1)]'
            }`}
          >
            <Boxes className="w-3.5 h-3.5" />
            <span>Boxes</span>
          </button>
          <button
            onClick={() => setViewMode('original')}
            className={`px-3 py-1 rounded-md transition-all flex items-center gap-1.5 ${
              viewMode === 'original'
                ? 'bg-emerald-500 text-white shadow-xs'
                : 'text-[var(--color-text-2)] hover:text-[var(--color-text-1)]'
            }`}
          >
            <ImageIcon className="w-3.5 h-3.5" />
            <span>Original</span>
          </button>
        </div>

        {/* Runtime Performance & Model Info */}
        {segData && (
          <div className="flex items-center gap-2 text-xs font-mono">
            <span className="px-2 py-1 rounded bg-[var(--color-surface-2)] text-[var(--color-text-2)] border border-[var(--color-border)]">
              {segData.model_name}
            </span>
            <span className="px-2 py-1 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              {segData.processing_time_ms.toFixed(1)} ms
            </span>
          </div>
        )}
      </div>

      {/* Controls Bar */}
      <div className="p-3.5 rounded-lg bg-[var(--color-surface-2)] border border-[var(--color-border)] flex flex-wrap items-center justify-between gap-4 text-xs">
        <div className="flex items-center gap-3 flex-1 min-w-0 w-full sm:min-w-[240px] sm:w-auto">
          <span className="flex items-center gap-1.5 font-medium text-[var(--color-text-2)] whitespace-nowrap">
            <Sliders className="w-3.5 h-3.5 text-emerald-400" />
            Confidence: <span className="font-mono text-emerald-400">{(confidenceThreshold * 100).toFixed(0)}%</span>
          </span>
          <input
            type="range"
            min="0.10"
            max="0.85"
            step="0.05"
            value={confidenceThreshold}
            onChange={(e) => setConfidenceThreshold(parseFloat(e.target.value))}
            className="w-full h-1.5 bg-[var(--color-border)] rounded-lg appearance-none cursor-pointer accent-emerald-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 cursor-pointer text-[var(--color-text-2)] select-none">
            <input
              type="checkbox"
              checked={classifyCrops}
              onChange={(e) => setClassifyCrops(e.target.checked)}
              className="rounded border-[var(--color-border)] bg-[var(--color-surface)] text-emerald-500 focus:ring-emerald-500/30"
            />
            <span>Fine-grained Crops</span>
          </label>

          <button
            onClick={handleApplyThreshold}
            disabled={isLoading}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 font-medium transition-colors border border-emerald-500/30 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Re-analyze</span>
          </button>
        </div>
      </div>

      {/* Fallback Banner if Engaged */}
      {errorMessage && <p role="alert" className="text-sm text-[var(--color-error)]">{errorMessage}</p>}
      {segData?.is_fallback && (
        <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
          <div>
            <span className="font-semibold">Whole-Image Fallback Mode Engaged: </span>
            <span>{segData.fallback_reason || 'No discrete food masks detected above threshold.'}</span>
            <div className="text-[11px] text-amber-400/80 mt-1">
              Primary Food-101 ConvNeXt-Tiny classifier analyzed the entire frame as a single item.
            </div>
          </div>
        </div>
      )}

      {/* Visual Segmentation Viewport & Inventory Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Interactive Image with SVG Polygon & Box Overlays */}
        <div className="lg:col-span-7 flex flex-col justify-center">
          <div className="relative rounded-lg overflow-hidden border border-[var(--color-border)] bg-black/40 flex items-center justify-center">
            {/* The base image */}
            <img
              src={previewUrl}
              alt="Visual food segmentation viewport"
              className="w-full h-auto max-h-[440px] object-contain block mx-auto select-none"
            />

            {/* SVG Overlay scaled using viewBox 0 0 1000 1000 to match normalized coordinates */}
            {viewMode !== 'original' && activeRegions.length > 0 && (
              <svg
                viewBox="0 0 1000 1000"
                preserveAspectRatio="none"
                className="absolute inset-0 w-full h-full pointer-events-auto"
              >
                {activeRegions.map((reg) => {
                  if (hiddenRegionIds.has(reg.region_id)) return null;

                  const isActive = activeRegionId === reg.region_id;
                  const color = reg.color_hex || '#10B981';

                  // Bounding box bounds (0-1000 scale)
                  const bx = reg.box_normalized.x1 * 1000;
                  const by = reg.box_normalized.y1 * 1000;
                  const bw = (reg.box_normalized.x2 - reg.box_normalized.x1) * 1000;
                  const bh = (reg.box_normalized.y2 - reg.box_normalized.y1) * 1000;

                  return (
                    <g
                      key={reg.region_id}
                      className="cursor-pointer transition-all duration-150"
                      onClick={() => {
                        setActiveRegionId(reg.region_id);
                        if (onSelectFood) onSelectFood(reg.label);
                      }}
                    >
                      {/* Mode 1: Pixel-level Instance Segmentation Polygon Mask */}
                      {viewMode === 'segmentation' && (
                        <polygon
                          points={reg.polygon_svg_points}
                          fill={color}
                          fillOpacity={isActive ? 0.40 : 0.25}
                          stroke={color}
                          strokeWidth={isActive ? 3.5 : 2.0}
                          strokeLinejoin="round"
                          strokeLinecap="round"
                        />
                      )}

                      {/* Mode 2: Rectangular Bounding Box */}
                      {viewMode === 'detection' && (
                        <rect
                          x={bx}
                          y={by}
                          width={bw}
                          height={bh}
                          fill={color}
                          fillOpacity={isActive ? 0.25 : 0.12}
                          stroke={color}
                          strokeWidth={isActive ? 3.5 : 2.0}
                          strokeDasharray={segData?.is_fallback ? '8 4' : undefined}
                        />
                      )}

                      {/* Tag Label at Top-Left */}
                      <g transform={`translate(${bx}, ${Math.max(0, by - 26)})`}>
                        <rect
                          width={Math.max(80, reg.label.length * 8.5 + 44)}
                          height={22}
                          rx={4}
                          fill={color}
                          opacity={0.94}
                        />
                        <text
                          x={6}
                          y={15}
                          fill="#ffffff"
                          fontSize={11}
                          fontWeight="bold"
                        >
                          {reg.label} {(reg.confidence * 100).toFixed(0)}%
                        </text>
                      </g>
                    </g>
                  );
                })}
              </svg>
            )}

            {/* Loading Indicator */}
            {isLoading && (
              <div className="absolute inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center gap-2 text-xs font-mono text-emerald-400">
                <RefreshCw className="w-5 h-5 animate-spin" />
                <span>Running YOLOv8n-seg Visual Isolation...</span>
              </div>
            )}
          </div>
        </div>

        {/* Right: Isolated Food Regions & Per-Region Visibility Controls */}
        <div className="lg:col-span-5 flex flex-col space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-semibold text-[var(--color-text-1)] uppercase tracking-wider flex items-center gap-1.5">
              <Crosshair className="w-3.5 h-3.5 text-emerald-400" />
              Isolated Food Regions ({activeCount})
            </h4>
            {segData && segData.food_inventory.length > 0 && (
              <span className="text-[11px] font-mono text-emerald-400">
                {segData.food_inventory.length} unique dish{segData.food_inventory.length > 1 ? 'es' : ''}
              </span>
            )}
          </div>

          {/* Unique Inventory Pills */}
          {segData && segData.food_inventory.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {segData.food_inventory.map((foodName) => (
                <button
                  key={foodName}
                  onClick={() => onSelectFood && onSelectFood(foodName)}
                  className="px-2.5 py-1 rounded-md text-xs font-medium bg-emerald-500/10 text-emerald-300 border border-emerald-500/20 hover:bg-emerald-500/20 transition-colors flex items-center gap-1"
                >
                  <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                  <span>{foodName}</span>
                </button>
              ))}
            </div>
          )}

          {/* Regions List with Individual Visibility Controls */}
          <div className="flex-1 space-y-2 overflow-y-auto max-h-[340px] pr-1">
            {activeRegions.map((reg) => {
              const isActive = activeRegionId === reg.region_id;
              const isHidden = hiddenRegionIds.has(reg.region_id);
              const color = reg.color_hex || '#10B981';

              return (
                <div
                  key={reg.region_id}
                  onClick={() => {
                    setActiveRegionId(reg.region_id);
                    if (onSelectFood) onSelectFood(reg.label);
                  }}
                  className={`p-3 rounded-lg border text-xs cursor-pointer transition-all duration-150 ${
                    isHidden
                      ? 'opacity-50 bg-[var(--color-surface-2)] border-[var(--color-border)]'
                      : isActive
                      ? 'bg-[var(--color-surface-2)] border-emerald-500 shadow-xs'
                      : 'bg-[var(--color-surface-1)] border-[var(--color-border)] hover:bg-[var(--color-surface-2)]'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: color }}
                      />
                      <span className="font-semibold text-[var(--color-text-1)] text-sm">
                        {reg.label}
                      </span>
                      {reg.fine_grained_class && reg.fine_grained_class !== reg.label && (
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-300 border border-blue-500/20">
                          Refined: {reg.fine_grained_class}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="font-mono font-medium text-emerald-400">
                        {(reg.confidence * 100).toFixed(1)}%
                      </span>

                      {/* Region Visibility Toggle Button */}
                      <button
                        type="button"
                        onClick={(e) => toggleRegionVisibility(reg.region_id, e)}
                        title={isHidden ? 'Show this food region' : 'Hide this food region'}
                        className={`p-1 rounded transition-colors ${
                          isHidden
                            ? 'text-[var(--color-text-3)] hover:text-[var(--color-text-1)]'
                            : 'text-emerald-400 hover:text-emerald-300'
                        }`}
                      >
                        {isHidden ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>

                  {/* Confidence Progress Bar */}
                  <div className="w-full bg-[var(--color-border)] h-1.5 rounded-full overflow-hidden mb-2">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${Math.min(100, reg.confidence * 100)}%`,
                        backgroundColor: color,
                      }}
                    />
                  </div>

                  {/* Mask Metrics: Area, Vertices & Pixel Bounds */}
                  <div className="grid grid-cols-2 gap-2 text-[11px] font-mono text-[var(--color-text-3)]">
                    <div>
                      Mask Area: <span className="text-[var(--color-text-2)]">{reg.area_percentage.toFixed(1)}%</span>
                    </div>
                    <div>
                      Polygon: <span className="text-[var(--color-text-2)]">{reg.points_count} pts</span> ({reg.box_pixels.width}x{reg.box_pixels.height}px)
                    </div>
                  </div>
                </div>
              );
            })}

            {activeRegions.length === 0 && !isLoading && (
              <div className="p-4 rounded-lg bg-[var(--color-surface-2)] border border-dashed border-[var(--color-border)] text-center text-xs text-[var(--color-text-3)]">
                No food regions detected at current confidence threshold ({confidenceThreshold * 100}%).
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
