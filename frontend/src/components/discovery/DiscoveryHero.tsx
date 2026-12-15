'use client';

import React from 'react';
import { Camera, Compass, Database, Eye, Layers, Sparkles } from 'lucide-react';

interface DiscoveryHeroProps {
  activeTab: 'gallery' | 'search' | 'explorer';
  onTabChange: (tab: 'gallery' | 'search' | 'explorer') => void;
  gallerySize?: number;
}

export const DiscoveryHero: React.FC<DiscoveryHeroProps> = ({
  activeTab,
  onTabChange,
  gallerySize = 160,
}) => {
  return (
    <section className="relative overflow-hidden rounded-3xl border border-[var(--card-border)] bg-gradient-to-br from-[var(--color-surface-1)] via-[var(--color-surface-1)]/80 to-[var(--color-surface-2)]/60 p-6 sm:p-8 md:p-10 shadow-lg">
      {/* Background Decorative Glow */}
      <div
        className="pointer-events-none absolute -top-24 -right-24 h-96 w-96 rounded-full bg-[var(--accent-cyan)]/10 blur-3xl"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -bottom-24 -left-24 h-96 w-96 rounded-full bg-[var(--accent-purple)]/10 blur-3xl"
        aria-hidden="true"
      />

      <div className="relative z-10 max-w-4xl space-y-6">
        {/* Badge */}
        <div className="inline-flex items-center gap-2 rounded-full border border-[var(--accent-cyan)]/30 bg-[var(--accent-cyan-dim)] px-3 py-1 text-xs font-mono font-medium text-[var(--accent-cyan)]">
          <Sparkles className="w-3.5 h-3.5" />
          <span>FoodVision AI • Visual Intelligence v2</span>
        </div>

        {/* Title */}
        <div className="space-y-3">
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-extrabold tracking-tight text-[var(--color-text)]">
            Visual Food <span className="text-transparent bg-clip-text bg-gradient-to-r from-[var(--accent-cyan)] to-[var(--accent-purple)]">Discovery</span>
          </h1>
          <p className="text-sm sm:text-base md:text-lg text-[var(--color-text-2)] leading-relaxed max-w-3xl">
            Explore 160 curated global dishes or upload a food photo to discover visually similar culinary creations
            powered by our 768-dimensional ConvNeXt-Tiny feature embeddings and instant cosine similarity search.
          </p>
        </div>

        {/* System Capability Pills */}
        <div className="flex flex-wrap items-center gap-2.5 pt-1 text-xs font-mono">
          <div className="flex items-center gap-1.5 rounded-xl border border-[var(--card-border)] bg-[var(--color-surface-2)] px-3 py-1.5 text-[var(--color-text-2)] shadow-xs">
            <Database className="w-3.5 h-3.5 text-[var(--accent-cyan)]" />
            <span>{gallerySize} Curated Dishes</span>
          </div>

          <div className="flex items-center gap-1.5 rounded-xl border border-[var(--card-border)] bg-[var(--color-surface-2)] px-3 py-1.5 text-[var(--color-text-2)] shadow-xs">
            <Layers className="w-3.5 h-3.5 text-[var(--accent-purple)]" />
            <span>768-D Feature Embeddings</span>
          </div>

          <div className="flex items-center gap-1.5 rounded-xl border border-[var(--card-border)] bg-[var(--color-surface-2)] px-3 py-1.5 text-[var(--color-text-2)] shadow-xs">
            <Eye className="w-3.5 h-3.5 text-emerald-400" />
            <span>Cosine Similarity Engine</span>
          </div>
        </div>

        {/* Quick CTA Modes */}
        <div className="pt-2 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => onTabChange('search')}
            className={`min-h-[44px] inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-medium transition-all cursor-pointer shadow-sm ${
              activeTab === 'search'
                ? 'bg-gradient-to-r from-[var(--accent-cyan)] to-[var(--accent-purple)] text-black font-semibold shadow-[0_0_20px_rgba(0,240,255,0.3)]'
                : 'border border-[var(--color-line)] bg-[var(--color-surface-1)] text-[var(--color-text)] hover:border-[var(--accent-cyan)]/50'
            }`}
          >
            <Camera className="w-4 h-4" />
            <span>Visual Search</span>
          </button>

          <button
            type="button"
            onClick={() => onTabChange('gallery')}
            className={`min-h-[44px] inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-medium transition-all cursor-pointer shadow-sm ${
              activeTab === 'gallery'
                ? 'bg-gradient-to-r from-[var(--accent-cyan)] to-[var(--accent-purple)] text-black font-semibold shadow-[0_0_20px_rgba(0,240,255,0.3)]'
                : 'border border-[var(--color-line)] bg-[var(--color-surface-1)] text-[var(--color-text)] hover:border-[var(--accent-cyan)]/50'
            }`}
          >
            <Compass className="w-4 h-4" />
            <span>Explore Reference Gallery</span>
          </button>

          <button
            type="button"
            onClick={() => onTabChange('explorer')}
            className={`min-h-[44px] inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-medium transition-all cursor-pointer shadow-sm ${
              activeTab === 'explorer'
                ? 'bg-gradient-to-r from-[var(--accent-cyan)] to-[var(--accent-purple)] text-black font-semibold shadow-[0_0_20px_rgba(0,240,255,0.3)]'
                : 'border border-[var(--color-line)] bg-[var(--color-surface-1)] text-[var(--color-text)] hover:border-[var(--accent-cyan)]/50'
            }`}
          >
            <Layers className="w-4 h-4" />
            <span>Food Explorer</span>
          </button>
        </div>
      </div>
    </section>
  );
};

