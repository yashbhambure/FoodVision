'use client';

import React from 'react';
import { Camera, Clock, Info, Layers, RotateCcw } from 'lucide-react';
import type { VisualSimilarityResponse } from '@/types/discovery';
import { SimilarityResultCard } from './SimilarityResultCard';

interface SimilarityResultsProps {
  response: VisualSimilarityResponse;
  queryImageFile: File;
  onReset: () => void;
  onSelectDish: (dishId: string) => void;
}

export const SimilarityResults: React.FC<SimilarityResultsProps> = ({
  response,
  queryImageFile,
  onReset,
  onSelectDish,
}) => {
  const queryPreviewUrl = React.useMemo(() => {
    return URL.createObjectURL(queryImageFile);
  }, [queryImageFile]);

  React.useEffect(() => {
    return () => {
      URL.revokeObjectURL(queryPreviewUrl);
    };
  }, [queryPreviewUrl]);

  return (
    <div className="space-y-6">
      {/* Search Metadata & Header Summary Bar */}
      <div className="rounded-2xl border border-[var(--card-border)] bg-[var(--color-surface-1)] p-4 sm:p-5 shadow-xs">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            {/* Thumbnail of query */}
            <div className="relative h-14 w-14 shrink-0 rounded-xl overflow-hidden border border-[var(--accent-cyan)]/40 bg-[var(--color-surface-2)]">
              <img
                src={queryPreviewUrl}
                alt="Uploaded query image"
                className="h-full w-full object-cover"
              />
            </div>

            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-base sm:text-lg text-[var(--color-text)]">
                  Visual Similarity Results
                </h3>
                <span className="rounded-full bg-[var(--accent-cyan-dim)] text-[var(--accent-cyan)] border border-[var(--accent-cyan)]/30 px-2 py-0.5 text-xs font-mono font-bold">
                  {response.total_results} {response.total_results === 1 ? 'match' : 'matches'}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-3 pt-1 text-xs font-mono text-[var(--color-text-3)]">
                <span className="flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{response.processing_time_ms.toFixed(1)} ms execution</span>
                </span>
                <span>•</span>
                <span className="flex items-center gap-1">
                  <Layers className="w-3.5 h-3.5 text-[var(--accent-purple)]" />
                  <span>{response.query.model} ({response.query.embedding_dimension}-D)</span>
                </span>
              </div>
            </div>
          </div>

          {/* Action button */}
          <button
            type="button"
            onClick={onReset}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-[var(--card-border)] bg-[var(--color-surface-2)] px-4 py-2 text-xs font-medium text-[var(--color-text)] hover:border-[var(--accent-cyan)] transition-all cursor-pointer shrink-0"
          >
            <Camera className="w-3.5 h-3.5 text-[var(--accent-cyan)]" />
            <span>Search Another Image</span>
          </button>
        </div>
      </div>

      {/* Scientific / Legal Clarification Callout */}
      <div
        role="note"
        className="flex items-start gap-3 rounded-2xl border border-[var(--card-border)] bg-[var(--color-surface-2)] p-4 text-xs text-[var(--color-text-2)] leading-relaxed"
      >
        <Info className="w-4 h-4 text-[var(--accent-cyan)] shrink-0 mt-0.5" />
        <div>
          <strong className="text-[var(--color-text)] block mb-0.5">
            About Visual Similarity Scores:
          </strong>
          Visual similarity reflects ConvNeXt-Tiny visual feature proximity in the 768-dimensional embedding space.
          High similarity indicates visual appearance and compositional resemblance, but does NOT imply recipe, ingredient, or nutritional equivalence.
        </div>
      </div>

      {/* Results List or Empty State */}
      {response.results.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-[var(--card-border)] bg-[var(--color-surface-1)] p-12 text-center space-y-4">
          <RotateCcw className="w-10 h-10 text-[var(--color-text-3)] opacity-60" />
          <div className="space-y-1">
            <h4 className="text-base font-semibold text-[var(--color-text)]">
              No gallery dishes met the similarity threshold
            </h4>
            <p className="text-xs text-[var(--color-text-2)] max-w-md">
              Try searching again with a lower minimum similarity threshold or a different photo angle.
            </p>
          </div>
          <button
            type="button"
            onClick={onReset}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[var(--accent-cyan)] px-4 py-2 text-xs font-bold text-[var(--color-on-accent)] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Search Again</span>
          </button>
        </div>
      ) : (
        <div className="space-y-4" role="feed" aria-label="Visual similarity search results">
          {response.results.map((result, idx) => (
            <SimilarityResultCard
              key={result.dish_id}
              result={result}
              rank={idx + 1}
              onSelect={onSelectDish}
            />
          ))}
        </div>
      )}
    </div>
  );
};
