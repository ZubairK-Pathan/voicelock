/**
 * frontend/src/lib/speakerSamples.ts
 *
 * Shared constants and pure validation helpers for speaker enrollment audio samples.
 * Keeps client-side file checks aligned with backend limits in app/api/routes_speakers.py.
 */

export const MIN_ENROLLMENT_SAMPLES = 3;
export const TARGET_ENROLLMENT_SAMPLES = 5;
export const MAX_ENROLLMENT_SAMPLES = 10;

export const MAX_SAMPLE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB per sample
export const MAX_TOTAL_ENROLLMENT_BYTES = 50 * 1024 * 1024; // 50 MB total across samples

export const SUPPORTED_AUDIO_EXTENSIONS = [
  '.wav',
  '.mp3',
  '.m4a',
  '.flac',
  '.ogg',
  '.aac',
  '.wma',
  '.webm',
] as const;

export const AUDIO_FILE_ACCEPT = `${SUPPORTED_AUDIO_EXTENSIONS.join(',')},audio/*`;

export interface AudioFileLike {
  name: string;
  size: number;
}

export interface AudioUploadValidationResult<T extends AudioFileLike> {
  accepted: T[];
  errors: string[];
}

/**
 * Return the lowercased filename extension including its leading dot (e.g. ".wav").
 */
export function getAudioExtension(filename: string): string {
  const trimmed = filename.trim();
  const dotIdx = trimmed.lastIndexOf('.');
  if (dotIdx <= 0 || dotIdx === trimmed.length - 1) {
    return '';
  }
  return trimmed.slice(dotIdx).toLowerCase();
}

/**
 * Format byte counts concisely for sample list display.
 */
export function formatAudioSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) {
    return '0 B';
  }
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  if (bytes < 1024 * 1024) {
    return `${Math.round(bytes / 1024)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Validate uploaded audio files against extension, emptiness, size, and sample-count bounds.
 */
export function validateUploadedAudioFiles<T extends AudioFileLike>(
  files: readonly T[],
  existingCount: number,
  existingTotalBytes: number
): AudioUploadValidationResult<T> {
  const accepted: T[] = [];
  const errors: string[] = [];
  let runningCount = existingCount;
  let runningBytes = existingTotalBytes;
  let skippedForLimit = 0;

  for (const file of files) {
    if (runningCount >= MAX_ENROLLMENT_SAMPLES) {
      skippedForLimit += 1;
      continue;
    }

    const ext = getAudioExtension(file.name);
    if (!SUPPORTED_AUDIO_EXTENSIONS.includes(ext as (typeof SUPPORTED_AUDIO_EXTENSIONS)[number])) {
      errors.push(
        `"${file.name}" has unsupported format${ext ? ` (${ext})` : ''}. Allowed: ${SUPPORTED_AUDIO_EXTENSIONS.join(', ')}.`
      );
      continue;
    }

    if (file.size <= 0) {
      errors.push(`"${file.name}" is empty (0 bytes).`);
      continue;
    }

    if (file.size > MAX_SAMPLE_SIZE_BYTES) {
      errors.push(`"${file.name}" exceeds the 10 MB per-sample limit.`);
      continue;
    }

    if (runningBytes + file.size > MAX_TOTAL_ENROLLMENT_BYTES) {
      errors.push(`Adding "${file.name}" would exceed the 50 MB total enrollment limit.`);
      continue;
    }

    accepted.push(file);
    runningCount += 1;
    runningBytes += file.size;
  }

  if (skippedForLimit > 0) {
    errors.push(
      `Maximum of ${MAX_ENROLLMENT_SAMPLES} samples reached; ${skippedForLimit} additional file${skippedForLimit === 1 ? ' was' : 's were'} skipped.`
    );
  }

  return { accepted, errors };
}
