'use client';

import React from 'react';
import {
  Layers,
  ShieldCheck,
  Zap,
  Box,
  Binary,
  GitBranch,
} from 'lucide-react';
import type { ModelInfoResponse } from '@/types';

interface ArchitecturePanelProps {
  modelInfo?: ModelInfoResponse | null;
}

export const ArchitecturePanel: React.FC<ArchitecturePanelProps> = () => {
  return (
    <div className="space-y-8">
      {/* Architecture Header & Model Specs */}
      <div className="app-panel p-5 sm:p-6 relative overflow-hidden">
        <div className="corner-bracket corner-tl" />
        <div className="corner-bracket corner-tr" />
        <div className="corner-bracket corner-bl" />
        <div className="corner-bracket corner-br" />

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="badge-tag badge-cyan">VISION BACKBONE</span>
              <span className="badge-tag badge-purple">FINE-TUNED ON FOOD-101</span>
            </div>
            <h2 className="text-2xl font-semibold tracking-tight text-[var(--color-text)]">
              ConvNeXt-Tiny Architecture
            </h2>
            <p className="mt-1 text-xs text-[var(--color-text-2)] max-w-2xl leading-relaxed font-mono">
              Modernized pure-convolutional vision backbone inspired by Vision Transformers (ViT). Incorporates 7×7 depthwise convolutions, inverted bottleneck design (4× channel expansion), LayerNorm normalization, and GELU activations.
            </p>
          </div>

          <div className="flex flex-wrap md:flex-col items-start gap-2.5 text-xs font-mono">
            <div className="rounded-xl bg-[var(--color-surface-2)] px-3.5 py-2 border border-[var(--color-line)]">
              <span className="text-[var(--color-text-3)] font-medium">PARAMETERS: </span>
              <span className="font-semibold text-[var(--accent-cyan)]">27,897,797</span>
            </div>
            <div className="rounded-xl bg-[var(--color-surface-2)] px-3.5 py-2 border border-[var(--color-line)]">
              <span className="text-[var(--color-text-3)] font-medium">CHECKPOINT: </span>
              <span className="font-semibold text-[var(--accent-purple)]">106.6 MB (.pth)</span>
            </div>
            <div className="rounded-xl bg-[var(--color-surface-2)] px-3.5 py-2 border border-[var(--color-line)]">
              <span className="text-[var(--color-text-3)] font-medium">INPUT TENSOR: </span>
              <span className="font-semibold text-[var(--accent-emerald)]">224 × 224 × 3 RGB</span>
            </div>
          </div>
        </div>
      </div>

      {/* ConvNeXt Block Micro-Anatomy Diagram */}
      <div className="app-panel p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-[var(--color-line)] pb-3.5">
          <span className="text-xs font-semibold tracking-wider text-[var(--accent-cyan)] flex items-center gap-2 font-mono">
            <GitBranch className="h-4 w-4" />
            CONVNEXT INVERTED BOTTLENECK BLOCK DESIGN
          </span>
          <span className="text-xs text-[var(--color-text-3)] font-mono">
            DEPTHWISE + POINTWISE 4× EXPANSION
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5 text-center text-xs pt-1">
          <div className="flex flex-col items-center rounded-xl bg-[var(--color-surface-1)] p-3.5 sm:p-4 border border-[var(--color-line)]">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--accent-cyan-dim)] text-[var(--accent-cyan)] mb-2.5">
              <Box className="h-4 w-4" />
            </div>
            <span className="font-semibold text-[var(--color-text)]">7×7 Depthwise Conv</span>
            <span className="text-xs text-[var(--color-text-3)] mt-1.5 font-mono leading-relaxed">
              Groups = C (Large receptive field matching ViT self-attention)
            </span>
          </div>

          <div className="flex flex-col items-center rounded-xl bg-[var(--color-surface-1)] p-3.5 sm:p-4 border border-[var(--color-line)]">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--accent-purple-dim)] text-[var(--accent-purple)] mb-2.5">
              <Layers className="h-4 w-4" />
            </div>
            <span className="font-semibold text-[var(--color-text)]">LayerNorm</span>
            <span className="text-xs text-[var(--color-text-3)] mt-1.5 font-mono leading-relaxed">
              Normalized across channels (replaces BatchNorm for stability)
            </span>
          </div>

          <div className="flex flex-col items-center rounded-xl bg-[var(--color-surface-1)] p-3.5 sm:p-4 border border-[var(--color-line)]">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-500/20 text-indigo-400 mb-2.5">
              <Zap className="h-4 w-4" />
            </div>
            <span className="font-semibold text-[var(--color-text)]">1×1 Conv (4× Expansion)</span>
            <span className="text-xs text-[var(--color-text-3)] mt-1.5 font-mono leading-relaxed">
              C → 4C with GELU non-linear activation
            </span>
          </div>

          <div className="flex flex-col items-center rounded-xl bg-[var(--color-surface-1)] p-3.5 sm:p-4 border border-[var(--color-line)]">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--accent-emerald)]/20 text-[var(--accent-emerald)] mb-2.5">
              <Binary className="h-4 w-4" />
            </div>
            <span className="font-semibold text-[var(--color-text)]">1×1 Conv (Projection)</span>
            <span className="text-xs text-[var(--color-text-3)] mt-1.5 font-mono leading-relaxed">
              4C → C linear compression
            </span>
          </div>

          <div className="flex flex-col items-center rounded-xl bg-[var(--color-surface-1)] p-3.5 sm:p-4 border border-[var(--color-line)]">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/20 text-amber-400 mb-2.5">
              <ShieldCheck className="h-4 w-4" />
            </div>
            <span className="font-semibold text-[var(--color-text)]">Residual Add</span>
            <span className="text-xs text-[var(--color-text-3)] mt-1.5 font-mono leading-relaxed">
              Input + Output skip connection with LayerScale
            </span>
          </div>
        </div>
      </div>

      {/* Layer-by-Layer Stage Tensor Specifications */}
      <div className="app-panel p-5 sm:p-6 space-y-5">
        <div className="flex items-center justify-between border-b border-[var(--color-line)] pb-3.5">
          <span className="text-xs font-semibold tracking-wider text-[var(--accent-purple)] flex items-center gap-2 font-mono">
            <Layers className="h-4 w-4" />
            FEED-FORWARD STAGES & TENSOR DIMENSIONS
          </span>
          <span className="text-xs text-[var(--color-text-3)] font-mono">
            TOTAL DEPTH = [3, 3, 9, 3] = 18 BLOCKS
          </span>
        </div>

        {/* Visual Stage Channel Expansion Flow */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-center text-xs">
          <div className="rounded-xl bg-[var(--color-surface-1)] p-3 border border-[var(--color-line)]">
            <span className="text-xs text-[var(--accent-cyan)] font-mono font-semibold block">STEM</span>
            <span className="font-semibold text-[var(--color-text)] text-xs block mt-1">56 × 56</span>
            <span className="text-xs text-[var(--color-text-3)] font-mono block mt-0.5">96 channels</span>
          </div>
          <div className="rounded-xl bg-[var(--color-surface-1)] p-3 border border-[var(--color-line)]">
            <span className="text-xs text-[var(--accent-cyan)] font-mono font-semibold block">STAGE 1</span>
            <span className="font-semibold text-[var(--color-text)] text-xs block mt-1">56 × 56</span>
            <span className="text-xs text-[var(--color-text-3)] font-mono block mt-0.5">96 channels</span>
          </div>
          <div className="rounded-xl bg-[var(--color-surface-1)] p-3 border border-[var(--color-line)]">
            <span className="text-xs text-[var(--accent-purple)] font-mono font-semibold block">STAGE 2</span>
            <span className="font-semibold text-[var(--color-text)] text-xs block mt-1">28 × 28</span>
            <span className="text-xs text-[var(--color-text-3)] font-mono block mt-0.5">192 channels</span>
          </div>
          <div className="rounded-xl bg-[var(--color-surface-1)] p-3 border border-[var(--color-line)]">
            <span className="text-xs text-[var(--accent-purple)] font-mono font-semibold block">STAGE 3</span>
            <span className="font-semibold text-[var(--color-text)] text-xs block mt-1">14 × 14</span>
            <span className="text-xs text-[var(--color-text-3)] font-mono block mt-0.5">384 channels</span>
          </div>
          <div className="rounded-xl bg-[var(--color-surface-1)] p-3 border border-[var(--color-line)]">
            <span className="text-xs text-[var(--accent-emerald)] font-mono font-semibold block">STAGE 4</span>
            <span className="font-semibold text-[var(--color-text)] text-xs block mt-1">7 × 7</span>
            <span className="text-xs text-[var(--color-text-3)] font-mono block mt-0.5">768 channels</span>
          </div>
          <div className="rounded-xl bg-[var(--color-surface-1)] p-3 border border-[var(--color-line)]">
            <span className="text-xs text-amber-400 font-mono font-semibold block">CLASSIFIER</span>
            <span className="font-semibold text-[var(--color-text)] text-xs block mt-1">1 × 1</span>
            <span className="text-xs text-[var(--color-text-3)] font-mono block mt-0.5">101 classes</span>
          </div>
        </div>

        <div className="overflow-x-auto pt-1">
          <table className="w-full text-left text-xs font-mono">
            <thead>
              <tr className="border-b border-[var(--color-line)] text-[var(--color-text-3)]">
                <th className="pb-2.5 font-medium">STAGE</th>
                <th className="pb-2.5 font-medium">MODULE NAME</th>
                <th className="pb-2.5 font-medium">BLOCKS (DEPTH)</th>
                <th className="pb-2.5 font-medium">CHANNELS</th>
                <th className="pb-2.5 font-medium">OUTPUT SHAPE</th>
                <th className="pb-2.5 font-medium">TRANSFORMATION</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--color-line)] text-[var(--color-text-2)]">
              <tr>
                <td className="py-2.5 text-[var(--accent-cyan)] font-semibold">STEM</td>
                <td className="py-2.5">features.0</td>
                <td className="py-2.5">1</td>
                <td className="py-2.5">96</td>
                <td className="py-2.5 font-semibold text-[var(--color-text)]">[1, 96, 56, 56]</td>
                <td className="py-2.5 text-xs text-[var(--color-text-3)]">Patchify 4×4 conv, stride 4, LayerNorm</td>
              </tr>
              <tr>
                <td className="py-2.5 text-[var(--accent-cyan)] font-semibold">STAGE 1</td>
                <td className="py-2.5">features.1</td>
                <td className="py-2.5">3 blocks</td>
                <td className="py-2.5">96</td>
                <td className="py-2.5 font-semibold text-[var(--color-text)]">[1, 96, 56, 56]</td>
                <td className="py-2.5 text-xs text-[var(--color-text-3)]">High-resolution local texture extraction</td>
              </tr>
              <tr>
                <td className="py-2.5 text-[var(--accent-purple)] font-semibold">STAGE 2</td>
                <td className="py-2.5">features.2-3</td>
                <td className="py-2.5">3 blocks</td>
                <td className="py-2.5">192</td>
                <td className="py-2.5 font-semibold text-[var(--color-text)]">[1, 192, 28, 28]</td>
                <td className="py-2.5 text-xs text-[var(--color-text-3)]">2×2 downsample conv, intermediate features</td>
              </tr>
              <tr>
                <td className="py-2.5 text-[var(--accent-purple)] font-semibold">STAGE 3</td>
                <td className="py-2.5">features.4-5</td>
                <td className="py-2.5">9 blocks</td>
                <td className="py-2.5">384</td>
                <td className="py-2.5 font-semibold text-[var(--color-text)]">[1, 384, 14, 14]</td>
                <td className="py-2.5 text-xs text-[var(--color-text-3)]">Core semantic representation layer (deepest stage)</td>
              </tr>
              <tr>
                <td className="py-2.5 text-[var(--accent-emerald)] font-semibold">STAGE 4</td>
                <td className="py-2.5">features.6-7</td>
                <td className="py-2.5">3 blocks</td>
                <td className="py-2.5">768</td>
                <td className="py-2.5 font-semibold text-[var(--color-text)]">[1, 768, 7, 7]</td>
                <td className="py-2.5 text-xs text-[var(--color-text-3)]">Global culinary category discriminators</td>
              </tr>
              <tr>
                <td className="py-2.5 text-amber-400 font-semibold">CLASSIFIER</td>
                <td className="py-2.5">classifier.2</td>
                <td className="py-2.5">Head</td>
                <td className="py-2.5">101</td>
                <td className="py-2.5 font-semibold text-[var(--color-text)]">[1, 101]</td>
                <td className="py-2.5 text-xs text-[var(--color-text-3)]">AdaptiveAvgPool2d(1) → LayerNorm → Linear head</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
