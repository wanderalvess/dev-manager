import { describe, expect, it, vi } from 'vitest';
import type { EvidenceSession } from '../../../shared/evidenceTypes';
import { formatRecordingClock, storeRecording } from './recordingStorage';
import { recordingFolderProblem, sanitizeRecordingPreferences } from './recordingPreferences';

const data = new ArrayBuffer(4);
const session = { id: 's1' } as EvidenceSession;
const makeApi = () => ({
  evidenceSaveVideo: vi.fn().mockResolvedValue(session),
  recordingSave: vi.fn().mockResolvedValue({ file: 'D:\\v\\a.mp4' })
});

describe('storeRecording', () => {
  it('salva só na evidência quando ela é o destino', async () => {
    const api = makeApi();
    expect(await storeRecording(api, data, { evidenceId: 's1', folder: 'D:\\v', name: 'a' })).toEqual({ session });
    expect(api.recordingSave).not.toHaveBeenCalled();
  });

  it('salva na pasta escolhida', async () => {
    const api = makeApi();
    expect(await storeRecording(api, data, { folder: 'D:\\v', name: 'a' })).toEqual({ file: 'D:\\v\\a.mp4' });
    expect(api.recordingSave).toHaveBeenCalledWith(data, 'a', 'D:\\v');
  });

  it('evidência que falha não perde o vídeo: vai para a pasta com aviso', async () => {
    const api = makeApi();
    api.evidenceSaveVideo.mockRejectedValue(new Error("Error invoking remote method 'evidence:save-video': Error: Sessão não encontrada."));
    const r = await storeRecording(api, data, { evidenceId: 's1', folder: '', name: 'a' });
    expect(r.file).toBe('D:\\v\\a.mp4');
    expect(r.warning).toContain('(Sessão não encontrada.)');
  });

  it('avisa quando a pasta escolhida não pôde ser usada', async () => {
    const api = makeApi();
    api.recordingSave.mockResolvedValue({ file: 'C:\\hub\\a.mp4', folderError: 'EPERM' });
    expect((await storeRecording(api, data, { folder: 'E:\\v', name: 'a' })).warning).toContain('EPERM');
  });
});

describe('formatRecordingClock', () => {
  it('mostra horas só quando passa de uma hora', () => {
    expect(formatRecordingClock(65)).toBe('01:05');
    expect(formatRecordingClock(3725)).toBe('01:02:05');
  });
});

describe('preferências de gravação', () => {
  it('descarta valores inválidos', () => {
    expect(sanitizeRecordingPreferences({ folder: 3, quality: 'x' })).toEqual({ folder: '', quality: 'media' });
    expect(sanitizeRecordingPreferences({ folder: ' D:\\v ', quality: 'alta' })).toEqual({ folder: 'D:\\v', quality: 'alta' });
  });

  it('recusa pasta de rede', () => {
    expect(recordingFolderProblem('\\\\srv\\videos')).toBeTruthy();
    expect(recordingFolderProblem('D:\\videos')).toBeNull();
  });
});
