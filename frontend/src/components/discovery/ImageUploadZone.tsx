'use client';

import React, { useRef, useState } from 'react';
import { AlertCircle, Image as ImageIcon, UploadCloud } from 'lucide-react';
import {
  MAX_DISCOVERY_UPLOAD_BYTES,
  SUPPORTED_DISCOVERY_MIME_TYPES,
  validateDiscoveryUploadFile,
} from '@/services/discoveryApi';

interface ImageUploadZoneProps {
  onImageSelected: (file: File) => void;
  className?: string;
}

export const ImageUploadZone: React.FC<ImageUploadZoneProps> = ({
  onImageSelected,
  className = '',
}) => {
  const [isDragging, setIsDragging] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const processFile = (file?: File | null) => {
    if (!file) return;
    setValidationError(null);

    const validation = validateDiscoveryUploadFile(file);
    if (!validation.valid) {
      setValidationError(validation.error || 'Invalid image file.');
      return;
    }

    onImageSelected(file);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      processFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      processFile(e.target.files[0]);
    }
  };

  return (
    <div className={`space-y-3 ${className}`}>
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            fileInputRef.current?.click();
          }
        }}
        tabIndex={0}
        role="button"
        aria-label="Upload food photo for visual similarity search"
        className={`min-h-[44px] group relative flex flex-col items-center justify-center rounded-3xl border-2 border-dashed p-8 sm:p-12 text-center transition-all cursor-pointer ${
          isDragging
            ? 'border-[var(--accent-cyan)] bg-[var(--accent-cyan-dim)]/50 scale-[0.99]'
            : 'border-[var(--card-border)] bg-[var(--color-surface-1)] hover:border-[var(--accent-cyan)]/50 hover:bg-[var(--color-surface-2)]'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept={SUPPORTED_DISCOVERY_MIME_TYPES.join(',')}
          onChange={handleFileChange}
          className="hidden"
          aria-hidden="true"
        />

        {/* Upload Icon */}
        <div className="relative mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--color-surface-2)] text-[var(--accent-cyan)] shadow-inner transition-transform group-hover:scale-110">
          <UploadCloud className="w-8 h-8" />
        </div>

        <div className="space-y-1.5 max-w-md">
          <h3 className="text-base sm:text-lg font-semibold text-[var(--color-text)]">
            Drop your food photo here, or <span className="text-[var(--accent-cyan)] underline decoration-dotted">browse files</span>
          </h3>
          <p className="text-xs sm:text-sm text-[var(--color-text-2)]">
            Our visual similarity engine will extract a 768-D feature vector and find closest reference gallery dishes.
          </p>
        </div>

        {/* Constraints badges */}
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2 text-[11px] font-mono text-[var(--color-text-3)]">
          <span className="rounded-lg bg-[var(--color-surface-2)] px-2.5 py-1 border border-[var(--card-border)]">
            JPEG, PNG, WebP
          </span>
          <span className="rounded-lg bg-[var(--color-surface-2)] px-2.5 py-1 border border-[var(--card-border)]">
            Max 10 MB
          </span>
          <span className="rounded-lg bg-[var(--color-surface-2)] px-2.5 py-1 border border-[var(--card-border)]">
            Uploaded query images are not intentionally retained in permanent application storage after processing.
          </span>
        </div>
      </div>

      {/* Validation Error Banner */}
      {validationError && (
        <div
          role="alert"
          className="flex items-center gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-xs text-rose-400"
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{validationError}</span>
        </div>
      )}
    </div>
  );
};
