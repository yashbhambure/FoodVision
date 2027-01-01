'use client';

import React, { useRef, useState } from 'react';
import {
  UploadCloud,
  Camera,
  Image as ImageIcon,
  Sparkles,
  RefreshCw,
} from 'lucide-react';

import { SAMPLE_DISHES, type SampleDish } from './samples';
export type { SampleDish } from './samples';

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
  const [dropError, setDropError] = useState('');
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
    if (isAnalyzing) return;
    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      const file = files[0];
      if (['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
        setDropError('');
        onImageSelected(file);
      } else {
        setDropError('Please choose a JPEG, PNG, or WebP image.');
      }
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      setDropError('');
      onImageSelected(files[0]);
    }
    e.target.value = '';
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
        className={`app-panel scanner-frame relative flex flex-col items-center justify-center p-5 sm:p-6 text-center transition-all flex-1 min-h-[350px] sm:min-h-[360px] ${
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
              alt="Selected food photo"
              className="h-64 sm:h-[280px] w-full object-cover transition-transform duration-500 hover:scale-105 block"
            />
            {/* Overlay metadata chips */}
            <div className="absolute top-2.5 left-2.5 right-16 flex flex-wrap items-center gap-1 rounded-md bg-black/90 p-1 w-fit max-w-[calc(100%-5rem)]">
              <span className="badge-tag badge-cyan !text-white">
                {isAnalyzing ? 'Analyzing…' : 'Image ready'}
              </span>
              <span className="badge-tag badge-purple !text-white">224×224 RGB</span>
            </div>

            <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2 rounded-lg bg-black/75 px-3 py-1.5 backdrop-blur-md text-xs font-mono text-white">
              <span className="min-w-0 truncate">{selectedFileName || 'specimen.jpg'}</span>
              <span className="shrink-0">{selectedFileSize || 'Standard Size'}</span>
            </div>

            {/* Replace image button */}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isAnalyzing}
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
            <div className="relative flex h-16 w-16 items-center justify-center rounded-full bg-[var(--accent-cyan-dim)]">
              <UploadCloud className="h-8 w-8 text-[var(--accent-cyan)]" />
            </div>

            <div>
              <h3 className="text-lg sm:text-xl font-semibold text-[var(--color-text)] tracking-tight">
                Upload a photo
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[var(--color-text-2)]">
                Drag and drop a photo here, or choose one from your device. JPEG, PNG, and WebP up to 10 MB.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isAnalyzing}
                className="min-h-[44px] min-w-[44px] px-4 py-2 rounded-xl bg-[var(--color-accent)] text-[var(--color-on-accent)] text-sm font-mono font-semibold hover:opacity-95 transition-all flex items-center gap-2"
              >
                <ImageIcon className="h-4 w-4" />
                <span>Select image</span>
              </button>
              <button
                type="button"
                onClick={() => cameraInputRef.current?.click()}
                disabled={isAnalyzing}
                className="min-h-[44px] min-w-[44px] px-4 py-2 rounded-xl border border-[var(--color-line-strong)] bg-[var(--color-surface-2)] text-xs font-mono font-medium text-[var(--color-text)] hover:border-[var(--accent-cyan)] transition-colors flex items-center gap-2"
              >
                <Camera className="h-4 w-4 text-[var(--accent-cyan)]" />
                <span>Capture photo</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {dropError && <p role="alert" className="text-sm text-[var(--color-error)]">{dropError}</p>}

      {/* Quick Test Presets Picker */}
      <div className="flex flex-col gap-2.5">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <span className="text-xs font-mono tracking-wider text-[var(--color-text-3)] flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5 text-[var(--accent-purple)]" />
            Try an example
          </span>
          <span className="text-xs font-mono text-[var(--color-text-3)]">
            Select to analyze
          </span>
        </div>

        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
          {SAMPLE_DISHES.map((dish) => (
            <button
              key={dish.id}
              onClick={() => handleSelectSample(dish)}
              disabled={isAnalyzing}
              className="min-h-[44px] group relative flex flex-col items-center rounded-xl border border-[var(--card-border)] bg-[var(--color-surface-1)] p-1.5 text-center transition-all hover:border-[var(--accent-cyan)] hover:bg-[var(--accent-cyan-dim)]/10 hover:shadow-lg disabled:opacity-50"
            >
              <div className="w-full aspect-[4/3] rounded-lg overflow-hidden shrink-0">
                <img
                  src={dish.imagePath}
                  alt={dish.name}
                  className="w-full h-full object-cover block"
                />
              </div>
              <span className="text-xs font-medium text-[var(--color-text)] group-hover:text-[var(--accent-cyan)] max-w-full mt-1.5">
                {dish.name}
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
