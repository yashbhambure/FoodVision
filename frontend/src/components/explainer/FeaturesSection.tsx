'use client';

import React, { useState } from 'react';
import { Cpu, Sparkles, ShieldAlert, ChevronDown, ChevronUp } from 'lucide-react';
import type { ExplainFeaturesResponse, LearnedFeatureItem } from '@/types';
import { getApiBase } from '@/services/api';

interface FeaturesSectionProps {
  data: ExplainFeaturesResponse;
}

export const FeaturesSection: React.FC<FeaturesSectionProps> = ({ data }) => {
  const [expandedFeatureIdx, setExpandedFeatureIdx] = useState<number | null>(
    data.features && data.features.length > 0 ? data.features[0].feature_idx : null
  );

  return (
    <div className="space-y-6">
      {/* Top Banner: Total Positive Attribution */}
      <div className="p-4 rounded-xl bg-[var(--color-surface-1)] border border-[var(--color-line)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-xl bg-[var(--accent-purple-dim)] text-[var(--accent-purple)] shrink-0">
            <Cpu className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--color-text-3)]">
                Latent Classifier Layer (768 Features)
              </span>
              <span className="badge-tag badge-purple">Top 6 Positive Contributors</span>
            </div>
            <h4 className="text-base font-semibold text-[var(--color-text)] font-mono mt-0.5">
              Evidence Favoring {data.target_class}
            </h4>
          </div>
        </div>

        <div className="text-right text-xs font-mono text-[var(--color-text-3)]">
          <span>Positive Weight Sum: {data.total_positive_evidence.toFixed(2)}</span>
          <span className="block text-[11px]">Latency: {data.latency_ms.toFixed(1)} ms</span>
        </div>
      </div>

      {/* Feature Cards List */}
      <div className="space-y-3.5">
        {data.features.map((feature, rankIdx) => {
          const isExpanded = expandedFeatureIdx === feature.feature_idx;

          return (
            <div
              key={feature.feature_idx}
              className={`rounded-2xl bg-[var(--color-surface-1)] border transition-all overflow-hidden ${
                isExpanded
                  ? 'border-[var(--accent-purple)]/50 shadow-[0_0_20px_rgba(168,85,247,0.12)]'
                  : 'border-[var(--color-line)] hover:border-[var(--accent-purple)]/30'
              }`}
            >
              {/* Feature Header Card */}
              <button
                type="button"
                onClick={() =>
                  setExpandedFeatureIdx(isExpanded ? null : feature.feature_idx)
                }
                className="w-full p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-left transition-colors hover:bg-[var(--color-surface-2)]/40"
              >
                <div className="flex items-center gap-3">
                  <span className="flex items-center justify-center h-8 w-8 rounded-lg bg-[var(--color-surface-2)] text-xs font-mono font-bold text-[var(--accent-purple)] border border-[var(--color-line)] shrink-0">
                    #{rankIdx + 1}
                  </span>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold font-mono text-[var(--color-text)]">
                        Channel {feature.feature_idx}
                      </span>
                      <span className="badge-tag badge-cyan">
                        {feature.share_percentage} of Positive Evidence
                      </span>
                    </div>
                    <p className="text-xs text-[var(--color-text-3)] font-mono mt-0.5">
                      Top Activating Category: <strong className="text-[var(--color-text-2)]">{feature.top_class}</strong> ({feature.purity_percentage} purity across top-50 benchmark reference examples; indicates category prevalence, not prediction confidence)
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-4 self-end sm:self-auto">
                  <div className="text-right font-mono">
                    <span className="text-[10px] text-[var(--color-text-3)] uppercase block">Weight × Activation</span>
                    <span className="text-sm font-semibold text-[var(--accent-purple)]">
                      +{feature.contribution.toFixed(3)}
                    </span>
                  </div>
                  <div className="p-1 rounded-lg text-[var(--color-text-3)]">
                    {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                  </div>
                </div>
              </button>

              {/* Expanded Detail Tray */}
              {isExpanded && (
                <div className="p-4 border-t border-[var(--color-line)] bg-[var(--color-surface-2)]/40 space-y-4">
                  {/* Benchmark Exemplar Photos */}
                  <div>
                    <h5 className="text-[11px] font-mono uppercase tracking-wider text-[var(--color-text-3)] mb-2.5">
                      Top Benchmark Reference Examples for Channel {feature.feature_idx}
                    </h5>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {feature.exemplars.map((ex, exIdx) => {
                        const thumbUrl = ex.thumbnail_url.startsWith('http')
                          ? ex.thumbnail_url
                          : `${getApiBase()}${ex.thumbnail_url}`;

                        return (
                          <div
                            key={ex.id}
                            className="p-2.5 rounded-xl bg-[var(--color-surface-1)] border border-[var(--color-line)] flex flex-col justify-between"
                          >
                            <div className="relative aspect-square w-full rounded-lg overflow-hidden bg-black/30 mb-2">
                              <img
                                src={thumbUrl}
                                alt={`Benchmark reference example ${ex.class_name}`}
                                loading="lazy"
                                className="w-full h-full object-cover"
                                onError={(e) => {
                                  (e.target as HTMLElement).style.display = 'none';
                                }}
                              />
                              <span className="absolute top-1 left-1 px-1 py-0.5 rounded text-[9px] font-mono bg-black/80 text-white/90">
                                Ref #{exIdx + 1}
                              </span>
                            </div>

                            <span className="text-xs font-mono font-medium text-[var(--color-text)] truncate">
                              {ex.class_name}
                            </span>
                            <span className="text-[10px] font-mono text-[var(--accent-purple)] mt-0.5">
                              Act: {ex.feature_value.toFixed(2)}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Class Activation Distribution Preview */}
                  {feature.class_distribution_top50 && feature.class_distribution_top50.length > 0 && (
                    <div className="p-3.5 rounded-xl bg-[var(--color-surface-1)] border border-[var(--color-line)]">
                      <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--color-text-3)] block mb-2">
                        Class Distribution Across Top-50 Benchmark Reference Examples
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {feature.class_distribution_top50.slice(0, 5).map((dist) => (
                          <span
                            key={dist.class_name}
                            className="px-2.5 py-1 rounded-lg bg-[var(--color-surface-2)] border border-[var(--color-line)] text-xs font-mono text-[var(--color-text-2)]"
                          >
                            <strong className="text-[var(--color-text)]">{dist.class_name}</strong>: {dist.count} ({dist.share_pct})
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Mandatory Polysemantic Feature Disclaimer */}
      <div className="p-3.5 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-line)] flex items-start gap-3">
        <ShieldAlert className="h-4 w-4 text-[var(--color-text-3)] shrink-0 mt-0.5" />
        <p className="text-xs text-[var(--color-text-3)] font-mono leading-relaxed">
          <strong className="text-[var(--color-text-2)]">Polysemantic Attribution Notice:</strong> {data.disclaimer}
        </p>
      </div>
    </div>
  );
};

