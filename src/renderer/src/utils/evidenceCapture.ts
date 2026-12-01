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

export async function acquireEvidenceDisplayStream(
  devices: DisplayMediaDevices,
  sourceId: string
): Promise<MediaStream> {
  try {
    return await devices.getDisplayMedia({ audio: false, video: true });
  } catch (error) {
    if (!isNotAllowedError(error) || !sourceId) throw error;

    const video = {
      mandatory: {
        chromeMediaSource: 'desktop',
        chromeMediaSourceId: sourceId
      }
    } as ElectronVideoConstraints;

    return devices.getUserMedia({ audio: false, video });
  }
}
