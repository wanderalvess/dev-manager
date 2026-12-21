import type { EvidenceMarker, EvidenceResult } from '../../../shared/evidenceTypes';

export const VIDEO_EXTENSIONS = ['mp4', 'webm'] as const;
export const videoExtensionOf = (data: Buffer): (typeof VIDEO_EXTENSIONS)[number] =>
  data.length >= 8 && data.subarray(4, 8).toString('latin1') === 'ftyp' ? 'mp4' : 'webm';
export const RESULTS: readonly EvidenceResult[] = ['pending', 'passed', 'failed', 'blocked'];

export const text = (value: unknown, max: number): string | undefined => {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim().slice(0, max);
  return trimmed || undefined;
};

export const validMarker = (marker: EvidenceMarker | undefined): EvidenceMarker | undefined =>
  marker && Number.isFinite(marker.x) && Number.isFinite(marker.y) && marker.x >= 0 && marker.x <= 1 && marker.y >= 0 && marker.y <= 1
    ? { x: marker.x, y: marker.y }
    : undefined;
