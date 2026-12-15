'use client';

import React, { useState } from 'react';
import { Layers, Eye, EyeOff, ShieldAlert, Sparkles, AlertCircle } from 'lucide-react';
import type { ExplainRegionsResponse } from '@/types';

interface RegionsSectionProps {
  data: ExplainRegionsResponse;
  previewUrl: string | null;
}

export const RegionsSection: React.FC<RegionsSectionProps> = ({ data, previewUrl }) => {
  const [showHeatmap, setShowHeatmap] = useState(true);
  const [heatmapOpacity, setHeatmapOpacity] = useState(0.65);
  const [showBoundingBoxes, setShowBoundingBoxes] = useState(true);
  const [selectedRegionId, setSelectedRegionId] = useState<number | null>(
    data.regions && data.regions.length > 0 ? data.regions[0].id : null
  );

  const ablated = data.ablated_prediction;
  const activeRegion = data.regions.find((r) => r.id === selectedRegionId) || data.regions[0];

  // Helper to color heatmap cells
  const getCellColor = (val: number, opacity: number) => {
    // Turbo-like colormap from dark blue (0) -> cyan (0.3) -> yellow (0.7) -> bright red (1.0)
    const clamped = Math.max(0, Math.min(1, val));
    let r = 0, g = 0, b = 0;
    if (clamped < 0.25) {
      const t = clamped / 0.25;
      r = Math.round(15 + 10 * t);
      g = Math.round(30 + 150 * t);
      b = Math.round(160 + 95 * t);
    } else if (clamped < 0.5) {
      const t = (clamped - 0.25) / 0.25;
      r = Math.round(25 + 20 * t);
      g = Math.round(180 + 55 * t);
      b = Math.round(255 - 120 * t);
    } else if (clamped < 0.75) {
      const t = (clamped - 0.5) / 0.25;
      r = Math.round(45 + 210 * t);
      g = Math.round(235 - 30 * t);
      b = Math.round(135 - 120 * t);
    } else {
      const t = (clamped - 0.75) / 0.25;
      r = Math.round(255);
      g = Math.round(205 - 165 * t);
      b = Math.round(15 + 20 * t);
    }
    return `rgba(${r}, ${g}, ${b}, ${clamped * opacity})`;
  };

  return (
    <div className="space-y-6">
      {/* Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 sm:p-4 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-line)] text-xs font-mono">
        <div className="flex items-center gap-4">
          <label className="flex items-center gap-2 cursor-pointer text-[var(--color-text)]">
            <input
              type="checkbox"
              checked={showHeatmap}
              onChange={(e) => setShowHeatmap(e.target.checked)}
              className="rounded border-[var(--color-line)] text-[var(--accent-cyan)] focus:ring-[var(--accent-cyan)]"
            />
            <span className="flex items-center gap-1.5 font-medium">
              <Layers className="h-3.5 w-3.5 text-[var(--accent-cyan)]" />
              Grad-CAM Heatmap
            </span>
          </label>

          <label className="flex items-center gap-2 cursor-pointer text-[var(--color-text)]">
            <input
              type="checkbox"
              checked={showBoundingBoxes}
              onChange={(e) => setShowBoundingBoxes(e.target.checked)}
              className="rounded border-[var(--color-line)] text-[var(--accent-purple)] focus:ring-[var(--accent-purple)]"
            />
            <span className="flex items-center gap-1.5 font-medium">
              {showBoundingBoxes ? (
                <Eye className="h-3.5 w-3.5 text-[var(--accent-purple)]" />
              ) : (
                <EyeOff className="h-3.5 w-3.5 text-[var(--color-text-3)]" />
              )}
              Region Boxes ({data.regions.length})
            </span>
          </label>
        </div>

        {showHeatmap && (
          <div className="flex items-center gap-2 min-w-[160px]">
            <span className="text-[var(--color-text-3)]">Opacity</span>
            <input
              type="range"
              min="0.1"
              max="1.0"
              step="0.05"
              value={heatmapOpacity}
              onChange={(e) => setHeatmapOpacity(parseFloat(e.target.value))}
              className="w-24 accent-[var(--accent-cyan)] cursor-pointer"
            />
            <span className="text-[var(--color-text-2)] w-8 text-right font-mono">
              {Math.round(heatmapOpacity * 100)}%
            </span>
          </div>
        )}
      </div>

      {/* Main Visual Display & Region Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start">
        {/* Left: Image with Overlays */}
        <div className="lg:col-span-6 xl:col-span-6 flex flex-col items-center">
          <div className="relative w-full aspect-square max-w-[420px] rounded-2xl overflow-hidden bg-black/40 border border-[var(--color-line)] shadow-lg select-none">
            {/* Base Image */}
            {previewUrl ? (
              <img
                src={previewUrl}
                alt="Analyzed food specimen"
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-xs font-mono text-[var(--color-text-3)]">
                Specimen Image
              </div>
            )}

            {/* 7x7 Grad-CAM Heatmap Grid Overlay */}
            {showHeatmap && data.heatmap && (
              <div
                className="absolute inset-0 grid grid-cols-7 grid-rows-7 pointer-events-none transition-opacity duration-300"
                style={{ opacity: heatmapOpacity }}
              >
                {data.heatmap.flatMap((row, rIdx) =>
                  row.map((cellVal, cIdx) => (
                    <div
                      key={`cam-${rIdx}-${cIdx}`}
                      style={{
                        backgroundColor: getCellColor(cellVal, 1.0),
                      }}
                      className="transition-colors duration-200"
                    />
                  ))
                )}
              </div>
            )}

            {/* Interactive Connected Region Bounding Boxes */}
            {showBoundingBoxes &&
              data.regions.map((region) => {
                const [ymin, xmin, ymax, xmax] = region.bbox;
                const isSelected = selectedRegionId === region.id;
                const topPct = `${(ymin * 100).toFixed(2)}%`;
                const leftPct = `${(xmin * 100).toFixed(2)}%`;
                const widthPct = `${((xmax - xmin) * 100).toFixed(2)}%`;
                const heightPct = `${((ymax - ymin) * 100).toFixed(2)}%`;

                return (
                  <button
                    key={`box-${region.id}`}
                    type="button"
                    onClick={() => setSelectedRegionId(region.id)}
                    style={{
                      top: topPct,
                      left: leftPct,
                      width: widthPct,
                      height: heightPct,
                    }}
                    className={`absolute border-2 rounded-lg transition-all text-left ${
                      isSelected
                        ? 'border-[var(--accent-cyan)] bg-[var(--accent-cyan)]/20 shadow-[0_0_15px_rgba(0,240,255,0.4)] z-20'
                        : 'border-white/70 bg-white/10 hover:border-white hover:bg-white/20 z-10'
                    }`}
                  >
                    <span
                      className={`absolute -top-6 left-0 px-2 py-0.5 rounded text-[10px] font-mono font-semibold uppercase tracking-wider whitespace-nowrap shadow-md ${
                        isSelected
                          ? 'bg-[var(--accent-cyan)] text-black'
                          : 'bg-black/80 text-white/90 border border-white/20'
                      }`}
                    >
                      Region {region.id}: {region.location_word} ({region.area_percentage})
                    </span>
                  </button>
                );
              })}
          </div>

          <div className="mt-3 flex items-center justify-between w-full max-w-[460px] text-[11px] font-mono text-[var(--color-text-3)]">
            <span>Cell-Level Grid: 7 × 7 (features[7])</span>
            <span>Latency: {data.latency_ms.toFixed(1)} ms</span>
          </div>
        </div>

        {/* Right: Region Details & Crop Predictions */}
        <div className="lg:col-span-6 xl:col-span-6 space-y-3.5">
          <div className="p-4 sm:p-5 rounded-xl bg-[var(--color-surface-1)] border border-[var(--color-line)]">
            <div className="flex items-center justify-between border-b border-[var(--color-line)] pb-3 mb-3">
              <div>
                <span className="text-[10px] font-mono text-[var(--color-text-3)] uppercase tracking-wider block">
                  Connected Region Selection
                </span>
                <h4 className="text-sm font-semibold text-[var(--color-text)] font-mono">
                  Region {activeRegion?.id}: {activeRegion?.location_word}
                </h4>
              </div>
              <span className="badge-tag badge-cyan">
                {activeRegion?.area_percentage} Area
              </span>
            </div>

            {/* Region Selector Pills */}
            <div className="flex gap-2 mb-4">
              {data.regions.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setSelectedRegionId(r.id)}
                  className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-mono transition-all text-center ${
                    selectedRegionId === r.id
                      ? 'bg-[var(--accent-cyan-dim)] text-[var(--accent-cyan)] border border-[var(--accent-cyan)]/40 font-semibold shadow-sm'
                      : 'bg-[var(--color-surface-2)] text-[var(--color-text-2)] hover:text-[var(--color-text)] border border-[var(--color-line)]'
                  }`}
                >
                  Region {r.id}
                </button>
              ))}
            </div>

            {/* Region Metrics */}
            <div className="grid grid-cols-2 gap-2 text-xs font-mono mb-4">
              <div className="p-2.5 rounded-lg bg-[var(--color-surface-2)] border border-[var(--color-line)]">
                <span className="text-[10px] text-[var(--color-text-3)] block uppercase">CAM Cells</span>
                <span className="text-sm font-semibold text-[var(--color-text)]">
                  {activeRegion?.cell_count} of 49 cells
                </span>
              </div>
              <div className="p-2.5 rounded-lg bg-[var(--color-surface-2)] border border-[var(--color-line)]">
                <span className="text-[10px] text-[var(--color-text-3)] block uppercase">Influence Sum</span>
                <span className="text-sm font-semibold text-[var(--accent-cyan)]">
                  {activeRegion?.sum_influence.toFixed(2)}
                </span>
              </div>
            </div>

            {/* Region-Only Crop Predictions */}
            <div className="space-y-2">
              <span className="text-[11px] font-mono text-[var(--color-text-3)] uppercase tracking-wider block">
                Region-Only Crop Prediction (Top-3)
              </span>
              <div className="space-y-1.5">
                {activeRegion?.crop_top3.map((crop, idx) => (
                  <div
                    key={crop.class_name}
                    className="flex items-center justify-between p-2 rounded-lg bg-[var(--color-surface-2)] border border-[var(--color-line)] text-xs font-mono"
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-[var(--color-text-3)] w-4">#{idx + 1}</span>
                      <span className="font-medium text-[var(--color-text)]">{crop.class_name}</span>
                    </div>
                    <span className="font-semibold text-[var(--accent-cyan)]">
                      {crop.percentage}
                    </span>
                  </div>
                ))}
              </div>
              <p className="text-[10px] text-[var(--color-text-3)] font-mono italic mt-1.5">
                {activeRegion?.crop_disclaimer}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Top-Region Ablation & Confidence Comparison Card */}
      {ablated && (
        <div className="p-5 sm:p-6 rounded-2xl bg-[var(--color-surface-1)] border border-[var(--color-line)] space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[var(--color-line)] pb-3">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-[var(--accent-purple-dim)] text-[var(--accent-purple)]">
                <Sparkles className="h-4 w-4" />
              </div>
              <div>
                <h4 className="text-sm font-semibold text-[var(--color-text)] font-mono">
                  Top-Region Ablation & Faithfulness Impact
                </h4>
                <p className="text-xs text-[var(--color-text-3)] font-mono">
                  What happens when Region 1 ({ablated.area_percentage} area) is hidden from the model?
                </p>
              </div>
            </div>

            {ablated.is_prediction_flipped ? (
              <span className="badge-tag badge-amber flex items-center gap-1 self-start sm:self-auto">
                <AlertCircle className="h-3 w-3" />
                Prediction Flipped to {ablated.new_predicted_class}
              </span>
            ) : (
              <span className="badge-tag badge-cyan self-start sm:self-auto">
                Class Retained ({ablated.original_predicted_class})
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-3 sm:p-3.5 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-line)] text-xs font-mono">
              <span className="text-[10px] text-[var(--color-text-3)] block uppercase">Original Confidence</span>
              <span className="text-lg font-semibold text-[var(--accent-cyan)] block mt-0.5">
                {(ablated.original_confidence * 100).toFixed(1)}%
              </span>
              <span className="text-[11px] text-[var(--color-text-2)]">{ablated.original_predicted_class}</span>
            </div>

            <div className="p-3 sm:p-3.5 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-line)] text-xs font-mono">
              <span className="text-[10px] text-[var(--color-text-3)] block uppercase">Ablated Confidence</span>
              <span className="text-lg font-semibold text-amber-400 block mt-0.5">
                {(ablated.new_confidence * 100).toFixed(1)}%
              </span>
              <span className="text-[11px] text-[var(--color-text-2)]">Masked top-influence region</span>
            </div>

            <div className="p-3 sm:p-3.5 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-line)] text-xs font-mono">
              <span className="text-[10px] text-[var(--color-text-3)] block uppercase">Softmax Probability Drop</span>
              <span className="text-lg font-semibold text-rose-400 block mt-0.5">
                {ablated.probability_drop_percentage}
              </span>
              <span className="text-[11px] text-[var(--color-text-2)]">
                Δ = -{(ablated.probability_drop_pp * 100).toFixed(1)} percentage points
              </span>
            </div>
          </div>

          {/* Comparative Progress Meter */}
          <div className="space-y-1.5 pt-2">
            <div className="flex items-center justify-between text-xs font-mono text-[var(--color-text-3)]">
              <span>Original Confidence ({(ablated.original_confidence * 100).toFixed(1)}%)</span>
              <span>Ablated Confidence ({(ablated.new_confidence * 100).toFixed(1)}%)</span>
            </div>
            <div className="h-3 w-full rounded-full bg-[var(--color-surface-2)] overflow-hidden p-0.5 border border-[var(--color-line)] flex">
              <div
                className="h-full rounded-l-full bg-gradient-to-r from-[var(--accent-cyan)] to-[var(--accent-purple)] transition-all duration-500"
                style={{ width: `${Math.min(100, Math.max(5, ablated.new_confidence * 100))}%` }}
              />
              <div
                className="h-full bg-rose-500/50 transition-all duration-500"
                style={{
                  width: `${Math.min(100, Math.max(0, (ablated.original_confidence - ablated.new_confidence) * 100))}%`,
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Prominent Mandatory Coarse-Region Disclaimer */}
      <div className="p-4 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-line)] flex items-start gap-3">
        <ShieldAlert className="h-4 w-4 text-[var(--color-text-3)] shrink-0 mt-0.5" />
        <p className="text-xs text-[var(--color-text-3)] font-mono leading-relaxed">
          <strong className="text-[var(--color-text-2)]">Regional Attribution Notice:</strong> {data.disclaimer}
        </p>
      </div>
    </div>
  );
};

