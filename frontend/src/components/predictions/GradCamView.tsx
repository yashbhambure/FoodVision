/**
 * frontend/src/components/predictions/GradCamView.tsx
 * Scientific Grad-CAM saliency explanation visualization.
 * Uses features[7] exclusively (features[5] and layer selector removed from UI).
 * Renders normalized activation heatmap overlay with opacity control.
 */

import React, { useEffect, useRef, useState } from 'react';
import {
  Flame,
  Loader2,
  Sliders,
  Eye,
  EyeOff,
} from 'lucide-react';
import { explainImage } from '../../services/api';
import type { ExplainResponse } from '../../types';

function getTurboColor(x: number, alpha: number): string {
  const r = Math.round(255 * Math.sin(x * Math.PI * 0.8 + 0.2));
  const g = Math.round(255 * Math.sin(x * Math.PI));
  const b = Math.round(255 * Math.cos(x * Math.PI * 0.7));
  return `rgba(${Math.max(0, r)}, ${Math.max(0, g)}, ${Math.max(0, b)}, ${alpha})`;
}

interface GradCamViewProps {
  imageFile: File | null;
  previewUrl: string | null;
  predictedClass: string;
  targetClassIdx?: number;
}

export const GradCamView: React.FC<GradCamViewProps> = ({
  imageFile,
  previewUrl,
  predictedClass,
  targetClassIdx,
}) => {
  const [explanation, setExplanation] = useState<ExplainResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [opacity, setOpacity] = useState<number>(0.65);
  const [showOverlay, setShowOverlay] = useState<boolean>(true);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Load explanation using features[7] only
  useEffect(() => {
    if (!imageFile) {
      setExplanation(null);
      return;
    }

    let active = true;
    const fetchSaliency = async () => {
      setLoading(true);
      setError(null);
      try {
        const data = await explainImage(imageFile, 'features[7]', targetClassIdx);
        if (active) {
          setExplanation(data);
        }
      } catch (err: unknown) {
        if (active) {
          const msg = err instanceof Error ? err.message : 'Failed to extract Grad-CAM explanation.';
          setError(msg);
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    fetchSaliency();

    return () => {
      active = false;
    };
  }, [imageFile, targetClassIdx]);

  // Render heatmap to canvas when explanation or opacity changes
  useEffect(() => {
    if (!canvasRef.current || !explanation || !explanation.heatmap) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const grid = explanation.heatmap;
    const rows = grid.length;
    const cols = grid[0].length;

    const width = 280;
    const height = 280;
    canvas.width = width;
    canvas.height = height;

    const cellW = width / cols;
    const cellH = height / rows;

    ctx.clearRect(0, 0, width, height);

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const val = Math.max(0, Math.min(1, grid[r][c]));
        if (val > 0.02) {
          ctx.fillStyle = getTurboColor(val, opacity);
          ctx.fillRect(c * cellW, r * cellH, cellW, cellH);
        }
      }
    }
  }, [explanation, opacity]);

  if (!imageFile && !previewUrl) {
    return (
      <div className="p-4 text-center text-xs text-[var(--color-text-3)] font-mono">
        Upload an image to generate visual explanation.
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-[var(--cyber-card-border)] bg-[var(--color-surface-1)] p-4 space-y-4">
      {/* Title Bar (Layer selector removed) */}
      <div className="flex items-center justify-between border-b border-[var(--cyber-card-border)] pb-3">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--cyber-purple-dim)] text-[var(--cyber-purple)]">
            <Flame className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-[var(--color-text)]">
              Grad-CAM Saliency Explanation
            </h3>
            <p className="text-[11px] text-[var(--color-text-3)] font-mono">
              features[7] activation mapping · ConvNeXt-Tiny
            </p>
          </div>
        </div>

        <span className="cyber-tag cyber-tag-purple">features[7]</span>
      </div>

      {/* Visual Overlay Display & Controls */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
        {/* Saliency Overlay Display */}
        <div className="relative mx-auto flex h-[240px] w-[240px] items-center justify-center overflow-hidden rounded-xl border border-[var(--cyber-card-border)] bg-black/20 shadow-inner">
          {previewUrl && (
            <img
              src={previewUrl}
              alt={predictedClass || 'Culinary specimen'}
              className="absolute inset-0 h-full w-full object-cover"
            />
          )}

          {showOverlay && explanation && (
            <canvas
              ref={canvasRef}
              className="absolute inset-0 h-full w-full object-cover transition-opacity duration-300"
              style={{ mixBlendMode: 'screen' }}
            />
          )}

          {loading && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/60 text-white text-xs gap-2">
              <Loader2 className="h-6 w-6 animate-spin text-[var(--cyber-cyan)]" />
              <span>Computing activation map...</span>
            </div>
          )}

          {error && (
            <div className="absolute inset-x-2 bottom-2 rounded-lg bg-rose-950/80 border border-rose-500/40 p-2 text-rose-200 text-xs text-center">
              {error}
            </div>
          )}
        </div>

        {/* Controls & Details */}
        <div className="space-y-3 text-xs">
          <div className="space-y-2 rounded-xl border border-[var(--cyber-card-border)] bg-[var(--color-surface-2)] p-3">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[var(--color-text-2)] flex items-center gap-1.5">
                <Sliders className="h-3.5 w-3.5 text-[var(--cyber-cyan)]" />
                Overlay Opacity: {Math.round(opacity * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setShowOverlay(!showOverlay)}
                className="min-h-[44px] min-w-[44px] flex items-center gap-1 text-[11px] font-mono text-[var(--cyber-cyan)] hover:underline"
              >
                {showOverlay ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                <span>{showOverlay ? 'Hide' : 'Show'}</span>
              </button>
            </div>

            <input
              type="range"
              min="0.1"
              max="1.0"
              step="0.05"
              value={opacity}
              onChange={(e) => setOpacity(parseFloat(e.target.value))}
              className="w-full accent-[var(--cyber-cyan)] cursor-pointer"
            />
          </div>

          <div className="rounded-xl border border-[var(--cyber-card-border)] bg-[var(--color-surface-2)] p-3 space-y-1 font-mono text-[11px]">
            <div className="flex justify-between text-[var(--color-text-3)]">
              <span>Grid Dimension</span>
              <span className="text-[var(--color-text)]">
                {explanation?.heatmap_size ? `${explanation.heatmap_size[0]}×${explanation.heatmap_size[1]}` : '7×7'}
              </span>
            </div>
            <div className="flex justify-between text-[var(--color-text-3)]">
              <span>Computation Time</span>
              <span className="text-[var(--color-text)]">
                {explanation?.latency_ms ? `${explanation.latency_ms.toFixed(1)}ms` : '—'}
              </span>
            </div>
            <div className="flex justify-between text-[var(--color-text-3)]">
              <span>Target Class</span>
              <span className="text-[var(--cyber-cyan)] truncate max-w-[120px]">
                {predictedClass}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
