'use client';

import React from 'react';
import { CheckCircle2, AlertTriangle, ShieldCheck } from 'lucide-react';
import type { ExplainNeighborsResponse } from '@/types';
import { getApiBase } from '@/services/api';

interface NeighborsSectionProps {
  data: ExplainNeighborsResponse;
}

export const NeighborsSection: React.FC<NeighborsSectionProps> = ({ data }) => {
  return (
    <div className="space-y-6">
      {/* Top Banner: Consensus Status & Plurality Summary */}
      <div className="p-4 sm:p-5 rounded-xl bg-[var(--color-surface-1)] border border-[var(--color-line)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div
            className={`p-2 rounded-xl shrink-0 ${
              data.model_agrees_with_vote
                ? 'bg-emerald-500/20 text-emerald-400'
                : 'bg-amber-500/20 text-amber-400'
            }`}
          >
            {data.model_agrees_with_vote ? (
              <CheckCircle2 className="h-5 w-5" />
            ) : (
              <AlertTriangle className="h-5 w-5" />
            )}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--color-text-3)]">
                k=5 Benchmark Consensus
              </span>
              <span
                className={`badge-tag ${
                  data.model_agrees_with_vote ? 'badge-emerald' : 'badge-amber'
                }`}
              >
                {data.model_agrees_with_vote ? 'Consensus Match' : 'Consensus Dissent'}
              </span>
            </div>
            <h4 className="text-base font-semibold text-[var(--color-text)] font-mono mt-0.5">
              Plurality Vote: {data.plurality_class}
            </h4>
          </div>
        </div>

        <div className="text-right text-xs font-mono text-[var(--color-text-3)]">
          <span>Search Population: 25,250 official test embeddings</span>
          <span className="block text-[11px]">Latency: {data.latency_ms.toFixed(1)} ms</span>
        </div>
      </div>

      {/* Neighbor Cards Grid (Top 5 Reference Photos) */}
      <div className="space-y-3">
        <h4 className="text-xs font-mono uppercase tracking-wider text-[var(--color-text-3)]">
          Top-5 Cosine-Nearest Food-101 Benchmark Vectors
        </h4>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5 sm:gap-4">
          {data.neighbors.map((neighbor, idx) => {
            const thumbUrl = neighbor.thumbnail_url.startsWith('http')
              ? neighbor.thumbnail_url
              : `${getApiBase()}${neighbor.thumbnail_url}`;

            return (
              <div
                key={neighbor.id}
                className="group p-2.5 sm:p-3 rounded-2xl bg-[var(--color-surface-1)] border border-[var(--color-line)] hover:border-[var(--accent-cyan)]/40 transition-all flex flex-col justify-between"
              >
                <div>
                  {/* Thumbnail Image */}
                  <div className="relative aspect-square w-full rounded-xl overflow-hidden bg-black/30 border border-[var(--color-line)] mb-2.5">
                    <img
                      src={thumbUrl}
                      alt={`Reference food item ${neighbor.class_name}`}
                      loading="lazy"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      onError={(e) => {
                        // Fallback placeholder if reference thumbnail fails to load
                        (e.target as HTMLElement).style.display = 'none';
                      }}
                    />
                    <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-black/70 text-white/90 border border-white/20">
                      #{idx + 1}
                    </span>
                  </div>

                  {/* Class Name & Raw Tag */}
                  <h5 className="text-xs font-semibold text-[var(--color-text)] truncate font-mono">
                    {neighbor.class_name}
                  </h5>
                  <span className="text-[10px] font-mono text-[var(--color-text-3)] block truncate">
                    Ref #{neighbor.id}
                  </span>
                </div>

                {/* Similarity Score */}
                <div className="mt-3 pt-2.5 border-t border-[var(--color-line)] flex items-center justify-between text-xs font-mono">
                  <span className="text-[10px] text-[var(--color-text-3)] uppercase">Cosine Sim</span>
                  <span className="font-semibold text-[var(--accent-cyan)]">
                    {neighbor.similarity_percentage}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Vote Distribution Breakdown */}
      <div className="p-4 sm:p-5 rounded-xl bg-[var(--color-surface-1)] border border-[var(--color-line)] space-y-3">
        <h4 className="text-xs font-mono uppercase tracking-wider text-[var(--color-text-3)]">
          k=5 Plurality Distribution
        </h4>

        <div className="space-y-2">
          {data.vote_distribution.map((vote) => (
            <div
              key={vote.class_name}
              className="flex items-center justify-between p-2.5 rounded-lg bg-[var(--color-surface-2)] border border-[var(--color-line)] text-xs font-mono"
            >
              <div className="flex items-center gap-2">
                <span className="font-medium text-[var(--color-text)]">{vote.class_name}</span>
                <span className="text-[10px] text-[var(--color-text-3)]">
                  ({vote.votes} of 5 votes)
                </span>
              </div>

              <div className="flex items-center gap-3">
                <div className="w-24 sm:w-36 h-2 rounded-full bg-[var(--color-surface-1)] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[var(--accent-cyan)] to-[var(--accent-purple)]"
                    style={{ width: vote.percentage }}
                  />
                </div>
                <span className="font-semibold text-[var(--color-text)] w-12 text-right">
                  {vote.percentage}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Mandatory Approved Benchmark Qualification Banner */}
      <div className="p-4 sm:p-5 rounded-2xl bg-[var(--color-surface-2)] border border-[var(--color-line)] space-y-2">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-[var(--accent-cyan)]" />
          <h5 className="text-xs font-mono font-semibold text-[var(--color-text)] uppercase tracking-wider">
            Approved Benchmark Reliability Finding
          </h5>
        </div>
        <p className="text-xs text-[var(--color-text-2)] font-mono leading-relaxed">
          {data.benchmark_qualification}
        </p>
      </div>
    </div>
  );
};

