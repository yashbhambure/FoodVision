/**
 * frontend/src/components/pipeline/types.ts
 * Types and static dataset for the Deep Learning Inference Pipeline.
 */

export interface StageInfo {
  step: number;
  title: string;
  sub: string;
  desc: string;
  colorHex: string;
  tensorShape: string;
  latencyMs: string;
}

export const STAGE_DATA: StageInfo[] = [
  {
    step: 1,
    title: 'Image Input',
    sub: 'EXIF & RGB Format',
    desc: 'Automatic EXIF orientation correction and sanitization to standard 3-channel RGB matrix.',
    colorHex: '#22D3EE', // Cyan
    tensorShape: '[B, 3, H, W]',
    latencyMs: '2.4 ms',
  },
  {
    step: 2,
    title: 'Preprocessing',
    sub: '256px → 224 Crop',
    desc: 'Shortest-edge resize to 256px, deterministic center-crop to 224×224, and ImageNet standardization.',
    colorHex: '#818CF8', // Indigo
    tensorShape: '[B, 3, 224, 224]',
    latencyMs: '5.1 ms',
  },
  {
    step: 3,
    title: 'ConvNeXt-Tiny',
    sub: 'Feature Backbone',
    desc: 'Convolutional feature extraction with 768-dim pooled representations and optional horizontal-flip TTA averaging.',
    colorHex: '#C084FC', // Lavender/Purple
    tensorShape: '[B, 768]',
    latencyMs: '42.8 ms',
  },
  {
    step: 4,
    title: 'Softmax Ranking',
    sub: 'Top-5 Probability',
    desc: 'Categorical softmax layer computing probability distributions across all 101 target Food-101 dishes.',
    colorHex: '#34D399', // Emerald
    tensorShape: '[B, 101]',
    latencyMs: '1.2 ms',
  },
  {
    step: 5,
    title: 'Calorie Lookup',
    sub: 'Guardrail Heuristic',
    desc: 'Standard serving calorie estimate if confidence ≥ 40%; withheld if below threshold to prevent misinformation.',
    colorHex: '#FBBF24', // Amber
    tensorShape: 'Tuple(cal, serving)',
    latencyMs: '0.8 ms',
  },
];
