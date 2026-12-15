/**
 * frontend/src/utils/imageValidation.ts
 * Reliable client-side image validation and MIME sniffing.
 * 
 * Inspects leading magic bytes to identify:
 * - JPEG: FF D8 FF
 * - PNG:  89 50 4E 47 0D 0A 1A 0A
 * - WebP: RIFF (bytes 0-3) + WEBP (bytes 8-11)
 * 
 * Safely resolves files with missing/empty MIME types or application/octet-stream,
 * preserving original bytes without unnecessary conversion or recompression.
 */

export const MAX_IMAGE_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

export type SupportedImageMime = 'image/jpeg' | 'image/png' | 'image/webp';

export interface ImageFormatInfo {
  format: 'JPEG' | 'PNG' | 'WEBP';
  mimeType: SupportedImageMime;
  extension: '.jpg' | '.png' | '.webp';
}

export interface ImageValidationResult {
  valid: boolean;
  error?: string;
  file: File;
  detectedFormat?: ImageFormatInfo;
}

/**
 * Sniffs image format from the first 16 bytes of an ArrayBuffer or Uint8Array.
 */
export function sniffImageFormatFromHeader(header: Uint8Array): ImageFormatInfo | null {
  if (header.length < 3) return null;

  // JPEG: FF D8 FF
  if (header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff) {
    return {
      format: 'JPEG',
      mimeType: 'image/jpeg',
      extension: '.jpg',
    };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    header.length >= 8 &&
    header[0] === 0x89 &&
    header[1] === 0x50 &&
    header[2] === 0x4e &&
    header[3] === 0x47 &&
    header[4] === 0x0d &&
    header[5] === 0x0a &&
    header[6] === 0x1a &&
    header[7] === 0x0a
  ) {
    return {
      format: 'PNG',
      mimeType: 'image/png',
      extension: '.png',
    };
  }

  // WebP: RIFF (bytes 0-3) ... WEBP (bytes 8-11)
  if (
    header.length >= 12 &&
    header[0] === 0x52 && // 'R'
    header[1] === 0x49 && // 'I'
    header[2] === 0x46 && // 'F'
    header[3] === 0x46 && // 'F'
    header[8] === 0x57 && // 'W'
    header[9] === 0x45 && // 'E'
    header[10] === 0x42 && // 'B'
    header[11] === 0x50 // 'P'
  ) {
    return {
      format: 'WEBP',
      mimeType: 'image/webp',
      extension: '.webp',
    };
  }

  return null;
}

/**
 * Checks for known unsupported format headers to provide targeted user feedback.
 */
export function detectUnsupportedFormat(header: Uint8Array): string | null {
  if (header.length >= 6) {
    // GIF: GIF87a or GIF89a
    if (
      header[0] === 0x47 && // 'G'
      header[1] === 0x49 && // 'I'
      header[2] === 0x46 && // 'F'
      header[3] === 0x38 // '8'
    ) {
      return 'GIF';
    }
  }

  if (header.length >= 2) {
    // BMP: BM
    if (header[0] === 0x42 && header[1] === 0x4d) {
      return 'BMP';
    }
  }

  return null;
}

/**
 * Validates a single File object:
 * - Rejects 0-byte and oversized files (> 10MB).
 * - Reads header bytes to verify genuine JPEG, PNG, or WebP magic signature.
 * - If file.type is 'application/octet-stream' or empty, or if filename has no extension,
 *   constructs a normalized File with the correct MIME type and extension, preserving
 *   the exact underlying byte buffer without transcoding.
 */
export async function validateImageFile(file: File): Promise<ImageValidationResult> {
  if (!file) {
    return {
      valid: false,
      error: 'No file provided.',
      file,
    };
  }

  if (file.size === 0) {
    return {
      valid: false,
      error: `File "${file.name || 'unnamed'}" is empty (0 bytes).`,
      file,
    };
  }

  if (file.size > MAX_IMAGE_UPLOAD_BYTES) {
    const sizeMb = (file.size / (1024 * 1024)).toFixed(1);
    return {
      valid: false,
      error: `Image "${file.name}" (${sizeMb} MB) exceeds the maximum allowed upload size (10 MB).`,
      file,
    };
  }

  try {
    const headerSlice = file.slice(0, 16);
    const buffer = await headerSlice.arrayBuffer();
    const header = new Uint8Array(buffer);

    const detected = sniffImageFormatFromHeader(header);

    if (!detected) {
      const unsupported = detectUnsupportedFormat(header);
      if (unsupported) {
        return {
          valid: false,
          error: `Unsupported image format (${unsupported}) for "${file.name}". Please upload JPEG, PNG, or WebP.`,
          file,
        };
      }
      return {
        valid: false,
        error: `Unsupported or invalid image format for "${file.name}". Please upload JPEG, PNG, or WebP.`,
        file,
      };
    }

    // Check if filename has an extension
    let resolvedName = file.name || 'image';
    const hasValidExt = /\.(jpe?g|png|webp)$/i.test(resolvedName);

    if (!hasValidExt) {
      // Append detected extension so multipart headers have a proper extension
      resolvedName = `${resolvedName}${detected.extension}`;
    }

    // If MIME type is missing, generic, or incorrect, normalize it while preserving original bytes
    const isGenericMime = !file.type || file.type === 'application/octet-stream';
    const isMismatched = file.type && file.type !== detected.mimeType;

    if (isGenericMime || isMismatched || !hasValidExt) {
      const normalizedFile = new File([file], resolvedName, {
        type: detected.mimeType,
        lastModified: file.lastModified || Date.now(),
      });
      return {
        valid: true,
        file: normalizedFile,
        detectedFormat: detected,
      };
    }

    return {
      valid: true,
      file,
      detectedFormat: detected,
    };
  } catch (err) {
    return {
      valid: false,
      error: `Error inspecting "${file.name}": ${err instanceof Error ? err.message : String(err)}`,
      file,
    };
  }
}

/**
 * Validates a list of files concurrently.
 * Returns valid File objects and an array of diagnostic error messages.
 */
export async function validateMultipleImageFiles(files: File[]): Promise<{
  validFiles: File[];
  errors: string[];
}> {
  const results = await Promise.all(files.map((f) => validateImageFile(f)));

  const validFiles: File[] = [];
  const errors: string[] = [];

  for (const res of results) {
    if (res.valid) {
      validFiles.push(res.file);
    } else if (res.error) {
      errors.push(res.error);
    }
  }

  return { validFiles, errors };
}

