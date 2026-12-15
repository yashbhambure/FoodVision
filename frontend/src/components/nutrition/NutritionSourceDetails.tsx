'use client';

import React, { useState } from 'react';
import { ChevronDown, ChevronUp, BookOpen, ExternalLink, ShieldCheck, AlertTriangle } from 'lucide-react';
import type { ProvenanceInfo } from '@/types';

interface NutritionSourceDetailsProps {
  displayName: string;
  referenceDescription: string;
  preparationType: string;
  foodId: string;
  provenance: ProvenanceInfo;
  limitations: Record<string, string>;
  disclaimer: string;
}

export const NutritionSourceDetails: React.FC<NutritionSourceDetailsProps> = ({
  displayName,
  referenceDescription,
  preparationType,
  foodId,
  provenance,
  limitations,
  disclaimer,
}) => {
  const [isExpanded, setIsExpanded] = useState<boolean>(false);

  return (
    <div className="rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-1)] overflow-hidden transition-all">
      {/* Accordion Toggle Header */}
      <button
        type="button"
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full p-4 flex items-center justify-between gap-3 text-left hover:bg-[var(--color-surface-2)] transition-colors cursor-pointer"
        aria-expanded={isExpanded}
      >
        <div className="flex items-center gap-2.5">
          <div className="p-1.5 rounded-lg bg-[var(--accent-cyan)]/10 text-[var(--accent-cyan)]">
            <BookOpen className="h-4 w-4" />
          </div>
          <div>
            <h4 className="text-sm font-semibold text-[var(--color-text)]">
              Scientific Reference Provenance & Limitations
            </h4>
            <p className="text-xs text-[var(--color-text-3)] font-mono">
              Source: {provenance.source_name} (ID: {provenance.source_id}) &bull; Status: {provenance.verification_status}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="badge-tag badge-cyan text-[10px] font-mono hidden sm:inline-block">
            {provenance.data_type}
          </span>
          {isExpanded ? (
            <ChevronUp className="h-4 w-4 text-[var(--color-text-3)]" />
          ) : (
            <ChevronDown className="h-4 w-4 text-[var(--color-text-3)]" />
          )}
        </div>
      </button>

      {/* Expanded Details Body */}
      {isExpanded && (
        <div className="p-4 pt-0 border-t border-[var(--color-line)] mt-1 space-y-4">
          <div className="pt-3 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            {/* Left Column: Reference Specimen & Source Details */}
            <div className="space-y-2.5">
              <div className="p-3 rounded-lg bg-[var(--color-surface-2)] border border-[var(--color-line)] space-y-1">
                <span className="text-[10px] font-mono text-[var(--color-text-3)] uppercase block">
                  Reference Specimen Analyzed
                </span>
                <p className="font-semibold text-[var(--color-text)]">{displayName} <span className="font-mono text-[10px] text-[var(--color-text-3)] font-normal">({foodId})</span></p>
                <p className="text-[var(--color-text-2)]">{referenceDescription}</p>
                <p className="text-[11px] font-mono text-[var(--color-text-3)] pt-1">
                  Preparation: {preparationType}
                </p>
              </div>

              <div className="p-3 rounded-lg bg-[var(--color-surface-2)] border border-[var(--color-line)] space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono text-[var(--color-text-3)] uppercase">
                    Authoritative Database
                  </span>
                  <span className="inline-flex items-center gap-1 text-[10px] font-mono text-emerald-400">
                    <ShieldCheck className="h-3 w-3" />
                    Verified Citation
                  </span>
                </div>
                <p className="font-medium text-[var(--color-text)]">{provenance.source_name}</p>
                <div className="flex items-center gap-2 font-mono text-[11px] text-[var(--color-text-2)]">
                  <span>Accession: #{provenance.source_id}</span>
                  <span>&bull;</span>
                  <span>Retrieved: {provenance.retrieval_date}</span>
                </div>
                {provenance.citation_notes && (
                  <p className="text-[11px] text-[var(--color-text-3)]">{provenance.citation_notes}</p>
                )}
                {provenance.source_url && (
                  <a
                    href={provenance.source_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-mono text-[var(--accent-cyan)] hover:underline pt-1"
                  >
                    <span>View Primary Laboratory Entry</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
            </div>

            {/* Right Column: Culinary Caveats & Optical Limitations */}
            <div className="space-y-2.5">
              <div className="p-3 rounded-lg bg-[var(--color-surface-2)] border border-[var(--color-line)] space-y-2">
                <span className="text-[10px] font-mono text-[var(--color-text-3)] uppercase block">
                  Regional & Culinary Caveats
                </span>
                {limitations.regional_notes && (
                  <p className="text-[var(--color-text-2)]">
                    <strong className="text-[var(--color-text)]">Regional Variation:</strong> {limitations.regional_notes}
                  </p>
                )}
                {limitations.cooking_variation && (
                  <p className="text-[var(--color-text-2)]">
                    <strong className="text-[var(--color-text)]">Preparation Impact:</strong> {limitations.cooking_variation}
                  </p>
                )}
              </div>

              {/* Warning Disclaimer Box */}
              <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-200 text-xs space-y-1">
                <div className="flex items-center gap-1.5 font-semibold text-amber-300 font-mono text-[11px]">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                  <span>OPTICAL ESTIMATION LIMITATION</span>
                </div>
                <p className="text-[11px] leading-relaxed text-amber-200/90">
                  {disclaimer}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

