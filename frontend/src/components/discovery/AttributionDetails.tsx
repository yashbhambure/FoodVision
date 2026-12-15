'use client';

import React from 'react';
import { ExternalLink, ShieldCheck, User } from 'lucide-react';
import type { AssetAttribution } from '@/types/discovery';

interface AttributionDetailsProps {
  attribution?: AssetAttribution | null;
  className?: string;
  compact?: boolean;
}

export const AttributionDetails: React.FC<AttributionDetailsProps> = ({
  attribution,
  className = '',
  compact = false,
}) => {
  if (!attribution) {
    return (
      <div className={`text-xs text-[var(--color-text-3)] italic ${className}`}>
        No photographic attribution metadata available.
      </div>
    );
  }

  if (compact) {
    return (
      <div className={`text-xs text-[var(--color-text-3)] flex items-center gap-1.5 flex-wrap ${className}`}>
        <span className="font-medium text-[var(--color-text-2)]">Photo:</span>
        <span>{attribution.photographer || 'Wikimedia Commons'}</span>
        <span>•</span>
        <span className="inline-flex items-center gap-1 text-[var(--accent-cyan)] font-mono text-[11px]">
          {attribution.license_name}
        </span>
      </div>
    );
  }

  return (
    <div
      className={`rounded-xl border border-[var(--card-border)] bg-[var(--color-surface-2)] p-4 space-y-3 ${className}`}
      aria-label="Image licensing attribution"
    >
      <div className="flex items-center justify-between gap-2 border-b border-[var(--card-border)] pb-2">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--color-text-2)] font-mono">
          <ShieldCheck className="w-4 h-4 text-emerald-400" />
          <span>Image Provenance & Licensing</span>
        </div>
        <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
          Verified Asset
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
        <div>
          <span className="text-[var(--color-text-3)] block mb-0.5">Photographer / Creator</span>
          <div className="flex items-center gap-1.5 font-medium text-[var(--color-text)]">
            <User className="w-3.5 h-3.5 text-[var(--color-text-3)]" />
            <span>{attribution.photographer || 'Wikimedia Commons Contributor'}</span>
          </div>
        </div>

        <div>
          <span className="text-[var(--color-text-3)] block mb-0.5">License</span>
          <div className="flex items-center gap-1.5">
            {attribution.license_url ? (
              <a
                href={attribution.license_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-mono text-[var(--accent-cyan)] hover:underline"
              >
                <span>{attribution.license_name}</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            ) : (
              <span className="font-mono text-[var(--color-text)]">{attribution.license_name}</span>
            )}
          </div>
        </div>

        <div>
          <span className="text-[var(--color-text-3)] block mb-0.5">Source Repository</span>
          <div>
            <a
              href={attribution.source_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[var(--accent-purple)] hover:underline truncate max-w-full"
            >
              <span className="truncate">{attribution.source_name || 'Wikimedia Commons'}</span>
              <ExternalLink className="w-3 h-3 shrink-0" />
            </a>
          </div>
        </div>

        <div>
          <span className="text-[var(--color-text-3)] block mb-0.5">Attribution Requirement</span>
          <span className="text-[var(--color-text-2)]">
            {attribution.attribution_required ? 'Required by license terms' : 'Public Domain (Optional)'}
          </span>
        </div>
      </div>

      {attribution.attribution_text && (
        <div className="pt-2 border-t border-[var(--card-border)] text-[11px] text-[var(--color-text-3)] font-mono leading-relaxed bg-[var(--color-surface-1)] p-2.5 rounded-lg">
          <span className="font-semibold text-[var(--color-text-2)] block mb-0.5">Formal Attribution String:</span>
          {attribution.attribution_text}
        </div>
      )}
    </div>
  );
};

