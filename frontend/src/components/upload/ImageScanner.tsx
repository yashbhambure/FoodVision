'use client';

import React, { useRef, useState } from 'react';
import {
  UploadCloud,
  Camera,
  Image as ImageIcon,
  Sparkles,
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

interface ImageScannerProps {
  onImageSelected: (file: File) => void;
  isAnalyzing: boolean;
  selectedPreviewUrl: string | null;
  selectedFileName: string | null;
  selectedFileSize: string | null;
}

export const ImageScanner: React.FC<ImageScannerProps> = ({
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
    <div className="flex flex-col gap-5 h-full justify-between">
      {/* Scanner Main Frame */}
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`app-panel app-panel-glow relative flex flex-col items-center justify-center p-5 sm:p-6 text-center transition-all flex-1 min-h-[350px] sm:min-h-[360px] ${
          isDragOver
            ? 'border-[var(--accent-cyan)] bg-[var(--accent-cyan-dim)]/20 shadow-[0_0_30px_rgba(0,240,255,0.3)]'
            : 'border-[var(--card-border)] hover:border-[var(--card-hover-border)]'
        }`}
      >
        <div className="corner-bracket corner-tl" />
        <div className="corner-bracket corner-tr" />
        <div className="corner-bracket corner-bl" />
        <div className="corner-bracket corner-br" />

        {/* Scanline Beam during inference */}
        {isAnalyzing && <div className="scan-beam" />}

        {/* Hidden inputs */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/jpg"
          aria-label="Upload food photo file"
          style={{ display: 'none' }}
          onChange={handleFileChange}
        />
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          aria-label="Capture food photo with camera"
          style={{ display: 'none' }}
          onChange={handleFileChange}
        />

        {selectedPreviewUrl ? (
          /* Active Image Scanner Preview */
          <div className="relative w-full max-w-md overflow-hidden rounded-xl border border-[var(--card-border)] bg-[#05070D]">
            <img
              src={selectedPreviewUrl}
              alt="Food specimen preview"
              className="h-64 sm:h-[280px] w-full object-cover transition-transform duration-500 hover:scale-105 block"
            />
            {/* Overlay metadata chips */}
            <div className="absolute top-2.5 left-2.5 flex items-center gap-2">
              <span className="badge-tag badge-cyan">
                {isAnalyzing ? 'PROCESSING SPECIMEN...' : 'SPECIMEN LOADED'}
              </span>
              <span className="badge-tag badge-purple">224×224 RGB</span>
            </div>

            <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between rounded-lg bg-black/75 px-3 py-1.5 backdrop-blur-md text-xs font-mono text-[var(--color-text-2)]">
              <span className="truncate max-w-[200px]">{selectedFileName || 'specimen.jpg'}</span>
              <span>{selectedFileSize || 'Standard Size'}</span>
            </div>

            {/* Replace image button */}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              aria-label="Replace current food image"
              className="min-h-[44px] min-w-[44px] absolute top-2.5 right-2.5 flex h-9 w-9 items-center justify-center rounded-lg bg-black/60 text-white backdrop-blur-md hover:bg-black/80 transition-colors cursor-pointer"
              title="Replace image"
            >
              <RefreshCw className="h-4 w-4" />
            </button>
          </div>
        ) : (
          /* Drop Zone Empty State */
          <div className="flex flex-col items-center gap-4 max-w-sm">
            <div className="relative flex h-16 w-16 items-center justify-center rounded-2xl border border-[var(--accent-cyan)]/40 bg-[var(--accent-cyan-dim)] shadow-[0_0_24px_rgba(0,240,255,0.25)]">
              <UploadCloud className="h-8 w-8 text-[var(--accent-cyan)] animate-bounce" />
            </div>

            <div>
              <h3 className="text-base sm:text-lg font-semibold text-[var(--color-text)] tracking-wide">
                Drop Food Photo Here
              </h3>
              <p className="mt-1 text-xs text-[var(--color-text-3)] font-mono">
                Supports JPEG, PNG, and WebP (up to 10 MB). Automatically normalized to 224×224 tensor coordinates.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[44px] min-w-[44px] px-4 py-2 rounded-xl bg-gradient-to-r from-[var(--accent-cyan)] to-[var(--accent-purple)] text-black text-xs font-mono font-semibold hover:opacity-95 transition-all flex items-center gap-2"
              >
                <ImageIcon className="h-4 w-4" />
                <span>SELECT IMAGE</span>
              </button>
              <button
                type="button"
                onClick={() => cameraInputRef.current?.click()}
                className="min-h-[44px] min-w-[44px] px-4 py-2 rounded-xl border border-[var(--color-line-strong)] bg-[var(--color-surface-2)] text-xs font-mono font-medium text-[var(--color-text)] hover:border-[var(--accent-cyan)] transition-colors flex items-center gap-2"
              >
                <Camera className="h-4 w-4 text-[var(--accent-cyan)]" />
                <span>CAPTURE PHOTO</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Quick Test Presets Picker */}
      <div className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-mono tracking-wider text-[var(--color-text-3)] flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5 text-[var(--accent-purple)]" />
            VERIFIED SPECIMEN PRESETS (FOOD-101)
          </span>
          <span className="text-xs font-mono text-[var(--color-text-3)]">
            CLICK TO ANALYZE
          </span>
        </div>

        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
          {SAMPLE_DISHES.map((dish) => (
            <button
              key={dish.id}
              onClick={() => handleSelectSample(dish)}
              disabled={isAnalyzing}
              className="min-h-[44px] group relative flex flex-col items-center rounded-xl border border-[var(--card-border)] bg-[var(--color-surface-1)] p-2 sm:p-2.5 text-center transition-all hover:border-[var(--accent-cyan)] hover:bg-[var(--accent-cyan-dim)]/10 hover:shadow-lg disabled:opacity-50"
            >
              <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-lg overflow-hidden shrink-0">
                <img
                  src={dish.imagePath}
                  alt={dish.name}
                  className="w-full h-full object-cover block"
                />
              </div>
              <span className="text-xs font-medium text-[var(--color-text)] group-hover:text-[var(--accent-cyan)] truncate max-w-full mt-1.5">
                {dish.name}
              </span>
              <span className="text-xs text-[var(--color-text-3)] font-mono mt-0.5">
                {dish.emoji} 101
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
