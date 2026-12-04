type ElectronVideoConstraints = MediaTrackConstraints & {
  mandatory: {
    chromeMediaSource: 'desktop';
    chromeMediaSourceId: string;
  };
};

export interface DisplayMediaDevices {
  getDisplayMedia(constraints: DisplayMediaStreamOptions): Promise<MediaStream>;
  getUserMedia(constraints: MediaStreamConstraints): Promise<MediaStream>;
}

const isNotAllowedError = (error: unknown): boolean =>
  typeof error === 'object' && error !== null && 'name' in error && error.name === 'NotAllowedError';

/** Qualidade da gravação de vídeo: controla o bitrate do WebM e o FPS da captura. */
export type EvidenceVideoQuality = 'alta' | 'media' | 'baixa';

export const EVIDENCE_VIDEO_QUALITY_OPTIONS: { value: EvidenceVideoQuality; label: string; bitsPerSecond: number; frameRate: number }[] = [
  { value: 'alta', label: 'Alta (30 fps, 5 Mbps)', bitsPerSecond: 5_000_000, frameRate: 30 },
  { value: 'media', label: 'Média (15 fps, 2,5 Mbps)', bitsPerSecond: 2_500_000, frameRate: 15 },
  { value: 'baixa', label: 'Baixa (10 fps, 1 Mbps)', bitsPerSecond: 1_000_000, frameRate: 10 }
];

export const DEFAULT_EVIDENCE_VIDEO_QUALITY: EvidenceVideoQuality = 'media';

export function evidenceVideoQualityOf(value: EvidenceVideoQuality): (typeof EVIDENCE_VIDEO_QUALITY_OPTIONS)[number] {
  return EVIDENCE_VIDEO_QUALITY_OPTIONS.find((o) => o.value === value) ?? EVIDENCE_VIDEO_QUALITY_OPTIONS[1];
}

export async function acquireEvidenceDisplayStream(
  devices: DisplayMediaDevices,
  sourceId: string,
  frameRate?: number
): Promise<MediaStream> {
  try {
    return await devices.getDisplayMedia({ audio: false, video: frameRate ? { frameRate } : true });
  } catch (error) {
    if (!isNotAllowedError(error) || !sourceId) throw error;

    const video = {
      mandatory: {
        chromeMediaSource: 'desktop',
        chromeMediaSourceId: sourceId,
        ...(frameRate ? { maxFrameRate: frameRate } : {})
      }
    } as ElectronVideoConstraints;

    return devices.getUserMedia({ audio: false, video });
  }
}
