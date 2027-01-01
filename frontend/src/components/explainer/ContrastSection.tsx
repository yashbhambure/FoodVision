'use client';

import React, { useState } from 'react';
import { GitCompare, ShieldAlert } from 'lucide-react';
import type { ExplainContrastResponse, PredictionItem } from '@/types';
import { FOOD_101_CLASSES } from '@/constants/food101Classes';

interface ContrastSectionProps {
  data: ExplainContrastResponse | null;
  isLoading: boolean;
  error: string | null;
  targetClass: string;
  targetClassIdx: number;
  topPredictions: PredictionItem[];
  previewUrl: string | null;
  onRunContrast: (alternativeClassIdx: number) => void;
}

export const ContrastSection: React.FC<ContrastSectionProps> = ({
  data,
  isLoading,
  error,
  targetClass,
  targetClassIdx,
  topPredictions,
  previewUrl,
  onRunContrast,
}) => {
  // Runner-up predictions excluding top-1
  const runnerUps = topPredictions.filter((p) => p.rank > 1).slice(0, 4);

  const [selectedAltIdx, setSelectedAltIdx] = useState<number>(() => {
    if (runnerUps.length > 0) {
      const found = FOOD_101_CLASSES.findIndex((c) => c.name.toLowerCase() === runnerUps[0].class_name.toLowerCase());
      return found >= 0 ? found : (targetClassIdx === 0 ? 1 : 0);
    }
    return targetClassIdx === 0 ? 1 : 0;
  });

  const getHeatmapColor = (val: number) => {
    // Green (favors target) to Red (favors alternative)
    const clamped = Math.max(0, Math.min(1, val));
    const r = Math.round(255 * clamped);
    const g = Math.round(255 * (1 - clamped));
    return `rgba(${r}, ${g}, 80, ${clamped * 0.7})`;
  };

  return (
    <div className="space-y-6">
      {/* Alternative Dish Selector Card */}
      <div className="p-5 sm:p-6 rounded-2xl bg-[var(--color-surface-1)] border border-[var(--color-line)] space-y-5">
        <div className="flex items-center gap-3 border-b border-[var(--color-line)] pb-3.5">
          <div className="p-2.5 rounded-xl bg-[var(--accent-cyan-dim)] text-[var(--accent-cyan)] shrink-0">
            <GitCompare className="h-4 w-4" />
          </div>
          <div>
            <h4 className="text-sm font-semibold text-[var(--color-text)] font-mono">
              Alternative Class Comparator
            </h4>
            <p className="text-xs text-[var(--color-text-3)] font-mono mt-0.5">
              Select an alternative food category to isolate discriminating visual regions and features.
            </p>
          </div>
        </div>

        {/* Quick Selection Chips from Top Runner-Up Predictions */}
        {runnerUps.length > 0 && (
          <div className="space-y-2">
            <span className="text-xs font-mono uppercase tracking-wider text-[var(--color-text-3)] block font-medium">
              Model Runner-Up Candidates
            </span>
            <div className="flex flex-wrap gap-2.5">
              {runnerUps.map((runner) => {
                const dishIdx = FOOD_101_CLASSES.findIndex(
                  (c) => c.name.toLowerCase() === runner.class_name.toLowerCase()
                );
                if (dishIdx < 0 || dishIdx === targetClassIdx) return null;
                const isSelected = selectedAltIdx === dishIdx;

                return (
                  <button
                    key={runner.class_name}
                    type="button"
                    onClick={() => setSelectedAltIdx(dishIdx)}
                    className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-mono transition-all flex items-center gap-2 ${
                      isSelected
                        ? 'bg-[var(--accent-cyan-dim)] text-[var(--accent-cyan)] border border-[var(--accent-cyan)]/40 font-semibold shadow-sm'
                        : 'bg-[var(--color-surface-2)] text-[var(--color-text-2)] hover:text-[var(--color-text)] border border-[var(--color-line)]'
                    }`}
                  >
                    <span>{runner.class_name}</span>
                    <span className="text-xs opacity-75 font-normal">({runner.percentage})</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Full 101-Class Dropdown Search */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-end pt-1">
          <div className="sm:col-span-8 flex flex-col gap-2">
            <label className="text-xs font-mono uppercase tracking-wider text-[var(--color-text-3)] font-medium">
              Or Choose from All 101 Food Categories
            </label>
            <div className="relative">
              <select
                aria-label="Alternative Food Category"
                value={selectedAltIdx}
                onChange={(e) => setSelectedAltIdx(parseInt(e.target.value, 10))}
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-line)] text-xs font-mono text-[var(--color-text)] focus:border-[var(--accent-cyan)] focus:outline-none cursor-pointer"
              >
                {FOOD_101_CLASSES.map((dish, idx) => {
                  if (idx === targetClassIdx) return null;
                  return (
                    <option key={dish.id} value={idx}>
                      {dish.name} (#{idx})
                    </option>
                  );
                })}
              </select>
            </div>
          </div>

          <div className="sm:col-span-4 self-end">
            <button
              type="button"
              disabled={isLoading || selectedAltIdx === targetClassIdx}
              onClick={() => onRunContrast(selectedAltIdx)}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[var(--accent-cyan)] hover:bg-[var(--accent-cyan)]/90 text-[var(--color-on-accent)] font-mono font-semibold text-xs transition-all shadow-md flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {isLoading ? (
                <>
                  <div className="h-4 w-4 rounded-full border-2 border-black/30 border-t-black animate-spin" />
                  <span>Computing...</span>
                </>
              ) : (
                <>
                  <GitCompare className="h-4 w-4" />
                  <span>Execute Contrast</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Error Banner */}
      {error && (
        <div className="p-4 sm:p-5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs font-mono flex items-center gap-3">
          <ShieldAlert className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Not-Yet-Executed Initial Prompt */}
      {!data && !isLoading && !error && (
        <div className="p-6 sm:p-8 rounded-2xl bg-[var(--color-surface-1)] border border-[var(--color-line)] text-center space-y-3.5">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--color-surface-2)] text-[var(--accent-cyan)] border border-[var(--color-line)]">
            <GitCompare className="h-6 w-6" />
          </div>
          <h4 className="text-sm font-semibold text-[var(--color-text)] font-mono">
            Ready for Contrast Analysis
          </h4>
          <p className="text-xs text-[var(--color-text-2)] font-mono max-w-md mx-auto leading-relaxed">
            Choose an alternative dish above and click &quot;Execute Contrast&quot; to inspect which visual regions and latent channels separated {targetClass} from the comparison class.
          </p>
        </div>
      )}

      {/* Populated Contrast Results */}
      {data && (
        <div className="space-y-6">
          {/* Top Comparison Metric Card */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-4 sm:p-5 rounded-xl bg-[var(--color-surface-1)] border border-[var(--color-line)] text-xs font-mono">
              <span className="text-[10px] text-[var(--color-text-3)] uppercase block font-medium">Predicted Class Logit</span>
              <span className="text-lg font-semibold text-[var(--accent-cyan)] block mt-1">
                {data.target_logit.toFixed(2)}
              </span>
              <span className="text-xs text-[var(--color-text-2)] mt-0.5 block">{data.target_class}</span>
            </div>

            <div className="p-4 sm:p-5 rounded-xl bg-[var(--color-surface-1)] border border-[var(--color-line)] text-xs font-mono">
              <span className="text-[10px] text-[var(--color-text-3)] uppercase block font-medium">Alternative Class Logit</span>
              <span className="text-lg font-semibold text-[var(--accent-purple)] block mt-1">
                {data.alternative_logit.toFixed(2)}
              </span>
              <span className="text-xs text-[var(--color-text-2)] mt-0.5 block">{data.alternative_class}</span>
            </div>

            <div className="p-4 sm:p-5 rounded-xl bg-[var(--color-surface-1)] border border-[var(--color-line)] text-xs font-mono">
              <span className="text-[10px] text-[var(--color-text-3)] uppercase block font-medium">Logit Difference (Δ)</span>
              <span className="text-lg font-semibold text-emerald-400 block mt-1">
                +{data.logit_difference.toFixed(2)}
              </span>
              <span className="text-xs text-[var(--color-text-2)] mt-0.5 block">Evidence Margin</span>
            </div>
          </div>

          {/* Differential Heatmap Display */}
          <div className="p-5 sm:p-6 rounded-2xl bg-[var(--color-surface-1)] border border-[var(--color-line)] space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-[var(--color-line)] pb-3.5 gap-2">
              <div>
                <h4 className="text-sm font-semibold text-[var(--color-text)] font-mono">
                  Differential Grad-CAM Heatmap
                </h4>
                <p className="text-xs text-[var(--color-text-3)] font-mono mt-0.5">
                  Highlights spatial regions that elevated {data.target_class} relative to {data.alternative_class}.
                </p>
              </div>
              <span className="text-xs font-mono text-[var(--color-text-3)] shrink-0">
                Grid: 7 × 7 (features[7])
              </span>
            </div>

            <div className="flex flex-col sm:flex-row gap-6 items-center justify-center pt-1">
              <div className="relative aspect-square w-full max-w-[340px] rounded-xl overflow-hidden bg-black/40 border border-[var(--color-line)] shadow-md">
                {previewUrl ? (
                  <img
                    src={previewUrl}
                    alt="Specimen"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-xs font-mono text-[var(--color-text-3)]">
                    Specimen Image
                  </div>
                )}

                {/* 7x7 Differential Heatmap */}
                {data.contrast_heatmap && (
                  <div className="absolute inset-0 grid grid-cols-7 grid-rows-7 pointer-events-none opacity-70">
                    {data.contrast_heatmap.flatMap((row, rIdx) =>
                      row.map((cellVal, cIdx) => (
                        <div
                          key={`diff-cam-${rIdx}-${cIdx}`}
                          style={{
                            backgroundColor: getHeatmapColor(cellVal),
                          }}
                        />
                      ))
                    )}
                  </div>
                )}
              </div>

              <div className="space-y-3.5 text-xs font-mono text-[var(--color-text-2)] max-w-xs">
                <div className="p-3.5 sm:p-4 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-line)] space-y-1.5">
                  <span className="text-xs text-[var(--color-text-3)] uppercase block font-semibold">
                    Interpretation Guide
                  </span>
                  <p className="leading-relaxed">
                    Areas with elevated differential activation indicate localized textures and boundaries where the model&apos;s gradient was strongest for {data.target_class} compared to {data.alternative_class}.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Differential Features: Favoring Target vs Alternative */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Features Favoring Target */}
            <div className="p-4 sm:p-5 rounded-xl bg-[var(--color-surface-1)] border border-[var(--color-line)] space-y-3.5">
              <div className="flex items-center gap-2 border-b border-[var(--color-line)] pb-3">
                <span className="badge-tag badge-cyan">Favors {data.target_class}</span>
                <span className="text-xs font-mono text-[var(--color-text-3)]">
                  ({data.features_favoring_target.length} features)
                </span>
              </div>

              <div className="space-y-2.5">
                {data.features_favoring_target.slice(0, 3).map((feat) => (
                  <div
                    key={`target-feat-${feat.feature_idx}`}
                    className="p-3 rounded-lg bg-[var(--color-surface-2)] border border-[var(--color-line)] text-xs font-mono"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-[var(--color-text)]">
                        Channel {feat.feature_idx}
                      </span>
                      <span className="text-[var(--accent-cyan)] font-semibold">
                        +{feat.differential_contribution.toFixed(3)}
                      </span>
                    </div>
                    <span className="text-xs text-[var(--color-text-3)] block mt-1">
                      Top Benchmark Category: {feat.top_class} ({feat.purity_percentage} of top-50 examples)
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Features Favoring Alternative */}
            <div className="p-4 sm:p-5 rounded-xl bg-[var(--color-surface-1)] border border-[var(--color-line)] space-y-3.5">
              <div className="flex items-center gap-2 border-b border-[var(--color-line)] pb-3">
                <span className="badge-tag badge-purple">Favors {data.alternative_class}</span>
                <span className="text-xs font-mono text-[var(--color-text-3)]">
                  ({data.features_favoring_alternative.length} features)
                </span>
              </div>

              <div className="space-y-2.5">
                {data.features_favoring_alternative.slice(0, 3).map((feat) => (
                  <div
                    key={`alt-feat-${feat.feature_idx}`}
                    className="p-3 rounded-lg bg-[var(--color-surface-2)] border border-[var(--color-line)] text-xs font-mono"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-[var(--color-text)]">
                        Channel {feat.feature_idx}
                      </span>
                      <span className="text-[var(--accent-purple)] font-semibold">
                        {feat.differential_contribution.toFixed(3)}
                      </span>
                    </div>
                    <span className="text-xs text-[var(--color-text-3)] block mt-1">
                      Top Benchmark Category: {feat.top_class} ({feat.purity_percentage} of top-50 examples)
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Mandatory Disclaimer */}
          <div className="p-4 sm:p-4.5 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-line)] flex items-start gap-3">
            <ShieldAlert className="h-4 w-4 text-[var(--color-text-3)] shrink-0 mt-0.5" />
            <p className="text-xs text-[var(--color-text-3)] font-mono leading-relaxed">
              <strong className="text-[var(--color-text-2)]">Contrast Notice:</strong> {data.disclaimer}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

