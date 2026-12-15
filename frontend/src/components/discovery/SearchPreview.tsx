'use client';

import React, { useEffect, useState } from 'react';
import { Camera, RefreshCw, Sliders, Trash2 } from 'lucide-react';

interface SearchPreviewProps {
  imageFile: File;
  onRemove: () => void;
  onSearch: (topK: number, similarityThreshold?: number | null) => void;
  isSearching: boolean;
}

export const SearchPreview: React.FC<SearchPreviewProps> = ({
  imageFile,
  onRemove,
  onSearch,
  isSearching,
}) => {
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [topK, setTopK] = useState<number>(5);
  const [useThreshold, setUseThreshold] = useState<boolean>(false);
  const [threshold, setThreshold] = useState<number>(0.5);

  useEffect(() => {
    const url = URL.createObjectURL(imageFile);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [imageFile]);

  const handleSearchClick = () => {
    onSearch(topK, useThreshold ? threshold : null);
  };

  const fileSizeMb = (imageFile.size / (1024 * 1024)).toFixed(2);

  return (
    <div className="rounded-3xl border border-[var(--card-border)] bg-[var(--color-surface-1)] p-6 sm:p-8 space-y-6 shadow-md">
      <div className="flex flex-col md:flex-row items-center gap-6">
        {/* Preview Frame */}
        <div className="relative h-56 w-56 shrink-0 overflow-hidden rounded-2xl border-2 border-[var(--accent-cyan)]/30 bg-[var(--color-surface-2)] shadow-sm">
          {previewUrl && (
            <img
              src={previewUrl}
              alt="Query food preview"
              className="h-full w-full object-cover"
            />
          )}
          <div className="absolute bottom-2 left-2 right-2 rounded-md bg-black/60 backdrop-blur-md px-2 py-1 text-center text-[10px] font-mono text-white truncate">
            {imageFile.name} ({fileSizeMb} MB)
          </div>
        </div>

        {/* Query Controls */}
        <div className="flex-1 w-full space-y-5">
          <div className="flex items-center justify-between border-b border-[var(--card-border)] pb-3">
            <div>
              <h3 className="font-semibold text-base sm:text-lg text-[var(--color-text)]">
                Query Image Staged
              </h3>
              <p className="text-xs text-[var(--color-text-2)]">
                Ready to compare against 160 reference food gallery dishes.
              </p>
            </div>

            <button
              type="button"
              onClick={onRemove}
              disabled={isSearching}
              aria-label="Remove staged query image"
              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-400 hover:bg-rose-500/20 disabled:opacity-40 transition-all cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>

          {/* Top-K Candidates Slider */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-mono">
              <label htmlFor="top-k-slider" className="flex items-center gap-1.5 text-[var(--color-text-2)] font-medium">
                <Sliders className="w-3.5 h-3.5 text-[var(--accent-cyan)]" />
                <span>Return Top Candidates (K):</span>
              </label>
              <span className="font-bold text-[var(--color-text)] px-2 py-0.5 rounded-md bg-[var(--color-surface-2)] border border-[var(--card-border)]">
                {topK} dishes
              </span>
            </div>
            <input
              id="top-k-slider"
              type="range"
              min="1"
              max="20"
              step="1"
              value={topK}
              disabled={isSearching}
              onChange={(e) => setTopK(Number(e.target.value))}
              className="w-full accent-[var(--accent-cyan)] cursor-pointer"
            />
            <div className="flex justify-between text-[10px] font-mono text-[var(--color-text-3)]">
              <span>1 dish</span>
              <span>10 dishes</span>
              <span>20 dishes</span>
            </div>
          </div>

          {/* Optional Similarity Threshold */}
          <div className="rounded-xl border border-[var(--card-border)] bg-[var(--color-surface-2)] p-3 space-y-2.5">
            <div className="flex items-center justify-between">
              <label htmlFor="toggle-threshold" className="text-xs font-mono text-[var(--color-text-2)] flex items-center gap-2 cursor-pointer">
                <input
                  id="toggle-threshold"
                  type="checkbox"
                  checked={useThreshold}
                  disabled={isSearching}
                  onChange={(e) => setUseThreshold(e.target.checked)}
                  className="rounded border-[var(--card-border)] text-[var(--accent-cyan)] focus:ring-[var(--accent-cyan)] cursor-pointer"
                />
                <span>Filter by minimum similarity score</span>
              </label>

              {useThreshold && (
                <span className="text-xs font-mono font-bold text-[var(--accent-cyan)]">
                  {(threshold * 100).toFixed(0)}%
                </span>
              )}
            </div>

            {useThreshold && (
              <div className="space-y-1 pt-1">
                <input
                  type="range"
                  min="0.0"
                  max="1.0"
                  step="0.05"
                  value={threshold}
                  disabled={isSearching}
                  onChange={(e) => setThreshold(Number(e.target.value))}
                  className="w-full accent-[var(--accent-cyan)] cursor-pointer"
                  aria-label="Minimum visual similarity threshold"
                />
                <div className="flex justify-between text-[10px] font-mono text-[var(--color-text-3)]">
                  <span>0% (any similarity)</span>
                  <span>50%</span>
                  <span>100% (identical)</span>
                </div>
              </div>
            )}
          </div>

          {/* Search Trigger CTA */}
          <div className="pt-2">
            <button
              type="button"
              onClick={handleSearchClick}
              disabled={isSearching}
              className="min-h-[48px] w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[var(--accent-cyan)] to-[var(--accent-purple)] px-6 py-3 text-sm font-bold text-black shadow-lg hover:shadow-[0_0_24px_rgba(0,240,255,0.4)] disabled:opacity-50 disabled:cursor-not-allowed transition-all cursor-pointer"
            >
              {isSearching ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Comparing 160 Gallery Embeddings...</span>
                </>
              ) : (
                <>
                  <Camera className="w-4 h-4" />
                  <span>Find Visually Similar Dishes</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

