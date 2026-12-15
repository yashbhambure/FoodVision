'use client';

import React, { useState } from 'react';
import { Eye, Layers, Sliders } from 'lucide-react';
import type { DetectedIngredient } from '@/types';

interface IngredientOverlayProps {
  previewUrl: string;
  overlayUrl?: string | null;
  detectedIngredients: DetectedIngredient[];
  selectedId: number | null;
}

export const IngredientOverlay: React.FC<IngredientOverlayProps> = ({
  previewUrl,
  overlayUrl,
  detectedIngredients,
  selectedId,
}) => {
  const [viewMode, setViewMode] = useState<'blend' | 'original' | 'mask'>('blend');
  const [opacity, setOpacity] = useState<number>(0.65);

  const selectedIngredient = detectedIngredients.find((i) => i.id === selectedId);

  return (
    <div className="space-y-4">
      {/* Control Bar: Mode Toggles & Opacity Slider */}
      <div className="p-3 sm:p-4 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-line)] flex flex-col sm:flex-row items-center justify-between gap-3">
        {/* View Mode Buttons */}
        <div className="inline-flex rounded-xl p-1 bg-[var(--color-surface-1)] border border-[var(--color-line)] w-full sm:w-auto">
          <button
            type="button"
            onClick={() => setViewMode('blend')}
            className={`min-h-[44px] flex-1 sm:flex-initial px-3.5 py-2 rounded-lg text-xs font-mono font-medium transition-all flex items-center justify-center gap-2 ${
              viewMode === 'blend'
                ? 'bg-[var(--accent-cyan-dim)] text-[var(--accent-cyan)] border border-[var(--accent-cyan)]/40 shadow-xs'
                : 'text-[var(--color-text-2)] hover:text-[var(--color-text)]'
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            <span>Overlay Blend</span>
          </button>

          <button
            type="button"
            onClick={() => setViewMode('original')}
            className={`min-h-[44px] flex-1 sm:flex-initial px-3.5 py-2 rounded-lg text-xs font-mono font-medium transition-all flex items-center justify-center gap-2 ${
              viewMode === 'original'
                ? 'bg-[var(--accent-cyan-dim)] text-[var(--accent-cyan)] border border-[var(--accent-cyan)]/40 shadow-xs'
                : 'text-[var(--color-text-2)] hover:text-[var(--color-text)]'
            }`}
          >
            <Eye className="h-3.5 w-3.5" />
            <span>Original</span>
          </button>

          <button
            type="button"
            onClick={() => setViewMode('mask')}
            className={`min-h-[44px] flex-1 sm:flex-initial px-3.5 py-2 rounded-lg text-xs font-mono font-medium transition-all flex items-center justify-center gap-2 ${
              viewMode === 'mask'
                ? 'bg-[var(--accent-cyan-dim)] text-[var(--accent-cyan)] border border-[var(--accent-cyan)]/40 shadow-xs'
                : 'text-[var(--color-text-2)] hover:text-[var(--color-text)]'
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            <span>Mask Only</span>
          </button>
        </div>

        {/* Opacity Slider (visible in Blend mode) */}
        {viewMode === 'blend' && (
          <div className="flex items-center gap-3 w-full sm:w-56 text-xs font-mono text-[var(--color-text-3)]">
            <Sliders className="h-3.5 w-3.5 shrink-0 text-[var(--accent-cyan)]" />
            <span className="shrink-0">Opacity</span>
            <input
              type="range"
              min="0.1"
              max="1.0"
              step="0.05"
              value={opacity}
              onChange={(e) => setOpacity(parseFloat(e.target.value))}
              className="w-full accent-[var(--accent-cyan)] cursor-pointer"
              aria-label="Mask overlay opacity slider"
            />
            <span className="w-9 text-right font-semibold text-[var(--color-text)]">
              {Math.round(opacity * 100)}%
            </span>
          </div>
        )}
      </div>

      {/* Visual Canvas Display */}
      <div className="relative rounded-2xl overflow-hidden border border-[var(--color-line)] bg-black/40 aspect-square max-h-[440px] sm:max-h-[480px] flex items-center justify-center mx-auto w-full">
        {/* Layer 1: Original Image */}
        {(viewMode === 'blend' || viewMode === 'original') && (
          <img
            src={previewUrl}
            alt="Original food photo"
            className="absolute inset-0 w-full h-full object-contain"
          />
        )}

        {/* Layer 2: Segmentation Mask Overlay */}
        {overlayUrl && (viewMode === 'blend' || viewMode === 'mask') && (
          <img
            src={overlayUrl}
            alt="Ingredient segmentation overlay"
            style={{ opacity: viewMode === 'blend' ? opacity : 1.0 }}
            className={`absolute inset-0 w-full h-full object-contain transition-opacity duration-150 ${
              viewMode === 'mask' ? 'bg-[#0a0e1a]' : ''
            }`}
          />
        )}

        {/* Layer 3: Selected Ingredient Bounding Box Highlight */}
        {selectedIngredient && selectedIngredient.bbox && (
          <div
            className="absolute pointer-events-none transition-all duration-200 border-2 rounded-lg"
            style={{
              borderColor: selectedIngredient.color,
              top: `${selectedIngredient.bbox.ymin * 100}%`,
              left: `${selectedIngredient.bbox.xmin * 100}%`,
              width: `${(selectedIngredient.bbox.xmax - selectedIngredient.bbox.xmin) * 100}%`,
              height: `${(selectedIngredient.bbox.ymax - selectedIngredient.bbox.ymin) * 100}%`,
              boxShadow: `0 0 16px ${selectedIngredient.color}80`,
            }}
          >
            <span
              className="absolute -top-7 left-0 px-2 py-0.5 rounded text-[11px] font-mono font-bold text-black shadow-md truncate max-w-[200px]"
              style={{ backgroundColor: selectedIngredient.color }}
            >
              {selectedIngredient.display_name} ({selectedIngredient.area_percentage})
            </span>
          </div>
        )}
      </div>
    </div>
  );
};

