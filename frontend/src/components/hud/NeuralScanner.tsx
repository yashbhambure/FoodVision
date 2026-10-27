'use client';

import React, { useRef, useState } from 'react';
import {
  UploadCloud,
  Camera,
  Image as ImageIcon,
  CheckCircle2,
  Sparkles,
  ArrowRight,
  Maximize2,
  RefreshCw,
} from 'lucide-react';

export interface SampleDish {
  id: string;
  name: string;
  emoji: string;
  imagePath: string;
  category: string;
}

const SAMPLE_DISHES: SampleDish[] = [
  { id: 'pizza', name: 'Pizza', emoji: '🍕', imagePath: '/samples/pizza.jpg', category: 'Italian / Baked' },
  { id: 'hamburger', name: 'Hamburger', emoji: '🍔', imagePath: '/samples/hamburger.jpg', category: 'American / Grill' },
  { id: 'sushi', name: 'Sushi', emoji: '🍣', imagePath: '/samples/sushi.jpg', category: 'Japanese / Raw' },
  { id: 'apple_pie', name: 'Apple Pie', emoji: '🥧', imagePath: '/samples/apple_pie.jpg', category: 'Dessert / Pastry' },
  { id: 'ramen', name: 'Ramen', emoji: '🍜', imagePath: '/samples/ramen.jpg', category: 'Noodle / Broth' },
  { id: 'macarons', name: 'Macarons', emoji: '🧁', imagePath: '/samples/macarons.jpg', category: 'Confectionery' },
];

interface NeuralScannerProps {
  onImageSelected: (file: File) => void;
  isAnalyzing: boolean;
  selectedPreviewUrl: string | null;
  selectedFileName: string | null;
  selectedFileSize: string | null;
}

export const NeuralScanner: React.FC<NeuralScannerProps> = ({
  onImageSelected,
  isAnalyzing,
  selectedPreviewUrl,
  selectedFileName,
  selectedFileSize,
}) => {
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
  };

  const handleDragLeave = () => {
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      const file = files[0];
      if (file.type.startsWith('image/')) {
        onImageSelected(file);
      }
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      onImageSelected(files[0]);
    }
  };

  const handleSelectSample = async (sample: SampleDish) => {
    try {
      const res = await fetch(sample.imagePath);
      const blob = await res.blob();
      const file = new File([blob], `${sample.id}.jpg`, { type: 'image/jpeg' });
      onImageSelected(file);
    } catch (err) {
      console.error('Failed to load sample image:', err);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      {/* HUD Scanner Main Frame */}
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`hud-panel hud-panel-glow relative flex flex-col items-center justify-center p-6 text-center transition-all min-h-[300px] sm:min-h-[340px] ${
          isDragOver
            ? 'border-[var(--hud-cyan)] bg-[var(--hud-cyan-dim)]/20 shadow-[0_0_30px_rgba(0,240,255,0.3)]'
            : 'border-[var(--hud-card-border)] hover:border-[var(--hud-card-hover-border)]'
        }`}
      >
        {/* HUD Precision Corner Brackets */}
        <div className="hud-corner-bracket hud-corner-tl" />
        <div className="hud-corner-bracket hud-corner-tr" />
        <div className="hud-corner-bracket hud-corner-bl" />
        <div className="hud-corner-bracket hud-corner-br" />

        {/* Laser Scanline Beam during inference */}
        {isAnalyzing && <div className="hud-scan-beam" />}

        {/* Hidden inputs */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/jpg"
          className="hud-file-input-hidden"
          style={{ display: 'none' }}
          onChange={handleFileChange}
        />
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hud-file-input-hidden"
          style={{ display: 'none' }}
          onChange={handleFileChange}
        />

        {selectedPreviewUrl ? (
          /* Active Image Scanner Preview */
          <div className="relative w-full max-w-md overflow-hidden rounded-xl border border-[var(--hud-card-border)] bg-[#05070D]">
            <img
              src={selectedPreviewUrl}
              alt="Food specimen preview"
              className="h-64 sm:h-72 w-full object-cover transition-transform duration-500 hover:scale-105"
              style={{ width: '100%', height: 270, objectFit: 'cover', display: 'block' }}
            />
            {/* Overlay metadata chips */}
            <div className="absolute top-2.5 left-2.5 flex items-center gap-2">
              <span className="hud-tag hud-tag-cyan">
                {isAnalyzing ? 'SCANNING SPECIMEN...' : 'SPECIMEN LOADED'}
              </span>
              <span className="hud-tag hud-tag-purple">224×224 RGB</span>
            </div>

            <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between rounded-lg bg-black/75 px-3 py-1.5 backdrop-blur-md text-[11px] font-mono text-[var(--color-text-2)]">
              <span className="truncate max-w-[200px]">{selectedFileName || 'specimen.jpg'}</span>
              <span>{selectedFileSize || 'Standard Size'}</span>
            </div>

            {/* Change button */}
            <button
              onClick={() => fileInputRef.current?.click()}
              className="absolute top-2.5 right-2.5 flex h-8 w-8 items-center justify-center rounded-lg bg-black/60 text-white backdrop-blur-md hover:bg-black/80 transition-colors"
              title="Replace image"
            >
              <RefreshCw className="h-4 w-4" />
            </button>
          </div>
        ) : (
          /* Drop Zone Empty State */
          <div className="flex flex-col items-center gap-4 max-w-sm">
            <div className="relative flex h-16 w-16 items-center justify-center rounded-2xl border border-[var(--hud-cyan)]/40 bg-[var(--hud-cyan-dim)] shadow-[0_0_24px_rgba(0,240,255,0.25)]">
              <UploadCloud className="h-8 w-8 text-[var(--hud-cyan)] animate-bounce" />
            </div>

            <div>
              <h3 className="text-base sm:text-lg font-semibold text-[var(--color-text)] tracking-wide">
                Drop Culinary Specimen Here
              </h3>
              <p className="mt-1 text-xs text-[var(--color-text-3)]">
                Supports JPEG, PNG, and WebP (up to 15MB). Automatically sanitized and normalized to ImageNet 224×224 tensor coordinates.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="hud-btn-primary flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold"
              >
                <ImageIcon className="h-4 w-4" />
                <span>SELECT IMAGE</span>
              </button>
              <button
                type="button"
                onClick={() => cameraInputRef.current?.click()}
                className="flex items-center gap-2 rounded-xl border border-[var(--color-line-strong)] bg-[var(--color-surface-2)] px-4 py-2 text-xs font-semibold text-[var(--color-text)] hover:border-[var(--hud-cyan)] transition-colors"
              >
                <Camera className="h-4 w-4 text-[var(--hud-cyan)]" />
                <span>CAPTURE PHOTO</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Quick Test Culinary Presets Picker */}
      <div className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-mono tracking-wider text-[var(--color-text-3)] flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5 text-[var(--hud-purple)]" />
            INSTANT SPECIMEN PRESETS (FOOD-101 VERIFIED)
          </span>
          <span className="text-[11px] font-mono text-[var(--color-text-3)]">
            CLICK TO INFER IMMEDIATELY
          </span>
        </div>

        <div className="hud-preset-grid">
          {SAMPLE_DISHES.map((dish) => (
            <button
              key={dish.id}
              onClick={() => handleSelectSample(dish)}
              disabled={isAnalyzing}
              className="group relative flex flex-col items-center rounded-xl border border-[var(--hud-card-border)] bg-[var(--color-surface-1)]/80 p-2.5 text-center transition-all hover:border-[var(--hud-cyan)] hover:bg-[var(--hud-cyan-dim)]/10 hover:shadow-lg disabled:opacity-50"
            >
              <div
                className="hud-preset-thumb-box"
                style={{ width: 48, height: 48, minWidth: 48, minHeight: 48, maxWidth: 48, maxHeight: 48, overflow: 'hidden', borderRadius: 8 }}
              >
                <img
                  src={dish.imagePath}
                  alt={dish.name}
                  className="hud-preset-thumb-img"
                  style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                />
              </div>
              <span className="text-xs font-medium text-[var(--color-text)] group-hover:text-[var(--hud-cyan)] truncate max-w-full">
                {dish.name}
              </span>
              <span className="text-[10px] text-[var(--color-text-3)] font-mono">
                {dish.emoji} 101-dish
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Multi-Stage Neural Pipeline Telemetry StageRail */}
      <div className="hud-panel p-4">
        <div className="mb-3 flex items-center justify-between border-b border-[var(--color-line)] pb-2">
          <span className="text-xs font-mono tracking-wider text-[var(--hud-cyan)] flex items-center gap-1.5">
            <Maximize2 className="h-3.5 w-3.5" />
            CONVNEXT-TINY PIPELINE TRANSFORMATION STAGES
          </span>
          <span className="text-[11px] font-mono text-[var(--color-text-3)]">
            DETERMINISTIC // 224×224 CENTER CROP
          </span>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-6 gap-2 text-center text-xs font-mono">
          <div className="flex flex-col items-center rounded-lg bg-[var(--color-surface-2)]/60 p-2 border border-[var(--color-line)]">
            <span className="text-[10px] text-[var(--color-text-3)]">[01] EXIF</span>
            <span className="text-[var(--hud-emerald)] font-semibold flex items-center gap-1 mt-1">
              <CheckCircle2 className="h-3 w-3" /> ROTATION
            </span>
            <span className="text-[9px] text-[var(--color-text-3)] mt-0.5">Transpose</span>
          </div>

          <div className="flex flex-col items-center rounded-lg bg-[var(--color-surface-2)]/60 p-2 border border-[var(--color-line)]">
            <span className="text-[10px] text-[var(--color-text-3)]">[02] SANITIZE</span>
            <span className="text-[var(--hud-emerald)] font-semibold flex items-center gap-1 mt-1">
              <CheckCircle2 className="h-3 w-3" /> RGB 3-CH
            </span>
            <span className="text-[9px] text-[var(--color-text-3)] mt-0.5">Alpha Strip</span>
          </div>

          <div className="flex flex-col items-center rounded-lg bg-[var(--color-surface-2)]/60 p-2 border border-[var(--color-line)]">
            <span className="text-[10px] text-[var(--color-text-3)]">[03] RESIZE</span>
            <span className="text-[var(--hud-cyan)] font-semibold flex items-center gap-1 mt-1">
              <ArrowRight className="h-3 w-3" /> 256×256
            </span>
            <span className="text-[9px] text-[var(--color-text-3)] mt-0.5">Bicubic Aspect</span>
          </div>

          <div className="flex flex-col items-center rounded-lg bg-[var(--color-surface-2)]/60 p-2 border border-[var(--color-line)]">
            <span className="text-[10px] text-[var(--color-text-3)]">[04] CROP</span>
            <span className="text-[var(--hud-cyan)] font-semibold flex items-center gap-1 mt-1">
              <ArrowRight className="h-3 w-3" /> 224×224
            </span>
            <span className="text-[9px] text-[var(--color-text-3)] mt-0.5">Center Box</span>
          </div>

          <div className="flex flex-col items-center rounded-lg bg-[var(--color-surface-2)]/60 p-2 border border-[var(--color-line)]">
            <span className="text-[10px] text-[var(--color-text-3)]">[05] CONVNEXT</span>
            <span className="text-[var(--hud-purple)] font-semibold flex items-center gap-1 mt-1">
              <Sparkles className="h-3 w-3" /> 27.89M
            </span>
            <span className="text-[9px] text-[var(--color-text-3)] mt-0.5">768-d Vector</span>
          </div>

          <div className="flex flex-col items-center rounded-lg bg-[var(--color-surface-2)]/60 p-2 border border-[var(--color-line)]">
            <span className="text-[10px] text-[var(--color-text-3)]">[06] SOFTMAX</span>
            <span className="text-[var(--hud-emerald)] font-semibold flex items-center gap-1 mt-1">
              <CheckCircle2 className="h-3 w-3" /> 101 DISH
            </span>
            <span className="text-[9px] text-[var(--color-text-3)] mt-0.5">Calorie Lookup</span>
          </div>
        </div>
      </div>
    </div>
  );
};
