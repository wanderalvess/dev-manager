import { describe, expect, it, vi } from 'vitest';
import { acquireEvidenceDisplayStream, type DisplayMediaDevices } from './evidenceCapture';

const stream = {} as MediaStream;

describe('acquireEvidenceDisplayStream', () => {
  it('pede o FPS escolhido na qualidade quando informado', async () => {
    const stream = {} as MediaStream;
    const devices: DisplayMediaDevices = {
      getDisplayMedia: vi.fn().mockResolvedValue(stream),
      getUserMedia: vi.fn()
    };

    await acquireEvidenceDisplayStream(devices, 'screen:1:0', 10);

    expect(devices.getDisplayMedia).toHaveBeenCalledWith({ audio: false, video: { frameRate: 10 } });
  });

  it('usa getDisplayMedia quando a permissão funciona', async () => {
    const devices: DisplayMediaDevices = {
      getDisplayMedia: vi.fn().mockResolvedValue(stream),
      getUserMedia: vi.fn()
    };

    await expect(acquireEvidenceDisplayStream(devices, 'screen:1:0')).resolves.toBe(stream);
    expect(devices.getDisplayMedia).toHaveBeenCalledWith({ audio: false, video: true });
    expect(devices.getUserMedia).not.toHaveBeenCalled();
  });

  it('usa a fonte escolhida pelo Electron se getDisplayMedia for negado', async () => {
    const devices: DisplayMediaDevices = {
      getDisplayMedia: vi.fn().mockRejectedValue({ name: 'NotAllowedError' }),
      getUserMedia: vi.fn().mockResolvedValue(stream)
    };

    await expect(acquireEvidenceDisplayStream(devices, 'window:42:0')).resolves.toBe(stream);
    expect(devices.getUserMedia).toHaveBeenCalledWith({
      audio: false,
      video: {
        mandatory: {
          chromeMediaSource: 'desktop',
          chromeMediaSourceId: 'window:42:0'
        }
      }
    });
  });

  it('preserva outros erros da captura', async () => {
    const failure = new Error('dispositivo indisponível');
    const devices: DisplayMediaDevices = {
      getDisplayMedia: vi.fn().mockRejectedValue(failure),
      getUserMedia: vi.fn()
    };

    await expect(acquireEvidenceDisplayStream(devices, 'screen:1:0')).rejects.toBe(failure);
    expect(devices.getUserMedia).not.toHaveBeenCalled();
  });
});
