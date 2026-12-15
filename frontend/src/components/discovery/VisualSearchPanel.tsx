'use client';

import React, { useState } from 'react';
import { AlertCircle, RefreshCw, RotateCcw } from 'lucide-react';
import type { VisualSimilarityResponse } from '@/types/discovery';
import { searchVisualSimilarity } from '@/services/discoveryApi';
import { ImageUploadZone } from './ImageUploadZone';
import { SearchPreview } from './SearchPreview';
import { SimilarityResults } from './SimilarityResults';
import { SimilarityResultSkeleton } from './DiscoverySkeleton';

interface VisualSearchPanelProps {
  onSelectDish: (dishId: string) => void;
  onSearchCompleted?: (count: number) => void;
}

export const VisualSearchPanel: React.FC<VisualSearchPanelProps> = ({
  onSelectDish,
  onSearchCompleted,
}) => {
  const [stagedImage, setStagedImage] = useState<File | null>(null);
  const [isSearching, setIsSearching] = useState<boolean>(false);
  const [searchResponse, setSearchResponse] = useState<VisualSimilarityResponse | null>(null);
  const [searchError, setSearchError] = useState<string | null>(null);

  const handleImageSelected = (file: File) => {
    setStagedImage(file);
    setSearchResponse(null);
    setSearchError(null);
  };

  const handleRemoveImage = () => {
    setStagedImage(null);
    setSearchResponse(null);
    setSearchError(null);
  };

  const handleExecuteSearch = async (topK: number, similarityThreshold?: number | null) => {
    if (!stagedImage) return;

    setIsSearching(true);
    setSearchError(null);

    try {
      const res = await searchVisualSimilarity(stagedImage, topK, similarityThreshold);
      setSearchResponse(res);
      if (onSearchCompleted) {
        onSearchCompleted(res.total_results);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Visual similarity search failed.';
      setSearchError(msg);
    } finally {
      setIsSearching(false);
    }
  };

  const handleResetSearch = () => {
    setStagedImage(null);
    setSearchResponse(null);
    setSearchError(null);
    if (onSearchCompleted) {
      onSearchCompleted(0);
    }
  };

  return (
    <div className="space-y-6">
      {/* Search Error State */}
      {searchError && (
        <div
          role="alert"
          className="flex flex-col sm:flex-row items-center justify-between gap-4 rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4 text-xs text-rose-400"
        >
          <div className="flex items-center gap-3">
            <AlertCircle className="w-5 h-5 shrink-0" />
            <div>
              <span className="font-semibold block text-sm">Visual Search Error</span>
              <span>{searchError}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setSearchError(null)}
            className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/20 px-3 py-1.5 font-medium hover:bg-rose-500/30 transition-all cursor-pointer shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Dismiss</span>
          </button>
        </div>
      )}

      {/* Searching Progress Skeleton */}
      {isSearching && (
        <div className="space-y-4" role="status" aria-live="polite">
          <div className="flex items-center justify-center gap-3 rounded-2xl border border-[var(--accent-cyan)]/30 bg-[var(--accent-cyan-dim)]/20 p-6 text-sm font-mono text-[var(--accent-cyan)]">
            <RefreshCw className="w-5 h-5 animate-spin" />
            <span>Extracting 768-D visual feature embedding and computing cosine dot products...</span>
          </div>

          <div className="space-y-3">
            <SimilarityResultSkeleton />
            <SimilarityResultSkeleton />
            <SimilarityResultSkeleton />
          </div>
        </div>
      )}

      {/* Results View */}
      {!isSearching && searchResponse && stagedImage && (
        <SimilarityResults
          response={searchResponse}
          queryImageFile={stagedImage}
          onReset={handleResetSearch}
          onSelectDish={onSelectDish}
        />
      )}

      {/* Staged Image Preview View */}
      {!isSearching && !searchResponse && stagedImage && (
        <SearchPreview
          imageFile={stagedImage}
          onRemove={handleRemoveImage}
          onSearch={handleExecuteSearch}
          isSearching={isSearching}
        />
      )}

      {/* Empty / Initial Upload Zone */}
      {!isSearching && !searchResponse && !stagedImage && (
        <ImageUploadZone onImageSelected={handleImageSelected} />
      )}
    </div>
  );
};

