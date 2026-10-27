/**
 * frontend/src/components/upload/UploadZone.tsx
 * Dropzone and preview component for food images.
 * Supports drag-and-drop, file browsing, clipboard paste (Ctrl+V),
 * metadata extraction (filename, filesize, pixel dimensions), and replace/remove controls.
 */

import React, { useEffect, useRef, useState } from 'react';
import {
  FileImage,
  ImageIcon,
  RotateCcw,
  Trash2,
  UploadCloud,
} from 'lucide-react';

interface UploadZoneProps {
  selectedFile: File | null;
  previewUrl: string | null;
  onFileSelect: (file: File) => void;
  onClear: () => void;
  isLoading: boolean;
  maxUploadMb?: number;
}

export const UploadZone: React.FC<UploadZoneProps> = ({
  selectedFile,
  previewUrl,
  onFileSelect,
  onClear,
  isLoading,
  maxUploadMb = 10,
}) => {
  const [isDragOver, setIsDragOver] = useState(false);
  const [dimensions, setDimensions] = useState<{ width: number; height: number } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Support clipboard paste (Ctrl+V) safely
  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      if (!e.clipboardData || isLoading) return;
      const items = e.clipboardData.items;
      for (let i = 0; i < items.length; i++) {
        if (items[i].type.startsWith('image/')) {
          const file = items[i].getAsFile();
          if (file) {
            e.preventDefault();
            onFileSelect(file);
            break;
          }
        }
      }
    };

    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [isLoading, onFileSelect]);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isLoading) setIsDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
    if (isLoading) return;

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      onFileSelect(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      onFileSelect(e.target.files[0]);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (!isLoading) {
        fileInputRef.current?.click();
      }
    }
  };

  return (
    <div className="w-full">
      <input
        ref={fileInputRef}
        type="file"
        id="food-photo-upload"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={handleFileChange}
        disabled={isLoading}
        aria-label="Select food image file"
      />

      {!previewUrl ? (
        /* Empty Drag and Drop Zone with Keyboard Accessibility */
        <div
          role="button"
          tabIndex={0}
          aria-label="Upload food photo dropzone. Press Enter or Space to browse files, or drag and drop an image."
          onKeyDown={handleKeyDown}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          className={`relative border-2 border-dashed rounded-xl p-8 sm:p-10 text-center cursor-pointer transition-all duration-200 flex flex-col items-center justify-center gap-3 group focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 ${
            isDragOver
              ? 'border-indigo-600 bg-indigo-500/10'
              : 'border-subtle bg-black/[0.015] dark:bg-white/[0.015] hover:border-indigo-500/40 hover:bg-black/[0.03] dark:hover:bg-white/[0.03]'
          }`}
        >
          <div className="w-12 h-12 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-600 dark:text-indigo-400">
            <UploadCloud className="w-6 h-6" />
          </div>

          <div className="space-y-1 max-w-xs">
            <p className="text-sm font-semibold text-primary">
              Drop a photo here, or{' '}
              <span className="text-indigo-600 dark:text-indigo-400 underline underline-offset-4">
                browse
              </span>
            </p>
            <p className="text-xs text-secondary leading-relaxed">
              JPEG, PNG, WebP up to {maxUploadMb} MB
            </p>
          </div>

          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded text-xs font-mono text-muted bg-black/5 dark:bg-white/5 border border-subtle">
            <FileImage className="w-3 h-3 text-cyan-600 dark:text-cyan-400" />
            <span>Center-cropped to 224 × 224 · Paste Ctrl+V supported</span>
          </div>
        </div>
      ) : (
        /* Polished Image Preview Box */
        <div className="space-y-3">
          <div className="relative rounded-xl overflow-hidden border border-subtle bg-black/40 flex items-center justify-center group shadow-sm min-h-[240px] max-h-[340px]">
            {/* Display uploaded image preserving native aspect ratio without distortion */}
            <img
              src={previewUrl}
              alt={selectedFile ? `Uploaded preview of ${selectedFile.name}` : 'Uploaded food photo preview'}
              onLoad={(e) =>
                setDimensions({
                  width: e.currentTarget.naturalWidth,
                  height: e.currentTarget.naturalHeight,
                })
              }
              className="w-full h-auto max-h-[340px] object-contain transition-transform duration-300"
            />

            {/* Quick Action Overlay Controls (min-h 44px) */}
            <div className="absolute top-3 right-3 flex items-center gap-2">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  fileInputRef.current?.click();
                }}
                disabled={isLoading}
                className="min-h-[44px] flex items-center gap-1.5 px-3 py-2 rounded-[8px] text-xs font-medium bg-black/80 hover:bg-black text-white backdrop-blur-md border border-white/20 shadow-md transition-all cursor-pointer"
                title="Select a different photo"
                aria-label="Replace photo"
              >
                <RotateCcw className="w-3.5 h-3.5 text-cyan-400" />
                <span>Replace</span>
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onClear();
                }}
                disabled={isLoading}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-[8px] bg-black/80 hover:bg-rose-950/90 text-white hover:text-rose-300 backdrop-blur-md border border-white/20 shadow-md transition-all cursor-pointer"
                title="Remove photo"
                aria-label="Remove photo"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* File Metadata Strip: Filename, File Size, Image Dimensions */}
          <div className="flex items-center justify-between text-xs font-mono text-secondary px-1 gap-2 flex-wrap">
            <div className="flex items-center gap-1.5 truncate max-w-[200px]">
              <ImageIcon className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400 shrink-0" />
              <span className="truncate">{selectedFile?.name}</span>
            </div>
            <div className="flex items-center gap-3 text-muted shrink-0">
              {dimensions && (
                <span>
                  {dimensions.width} × {dimensions.height} px
                </span>
              )}
              <span>
                {((selectedFile?.size || 0) / (1024 * 1024)).toFixed(2)} MB
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default UploadZone;
