import { useState } from 'react';
import type { EvidenceSession } from '../../../../shared/evidenceTypes';
import { getRecordingPreferences } from '../../utils/recordingPreferences';
import { recordingErrorText, storeRecording } from '../../utils/recordingStorage';
import { useScreenRecorder } from '../recording/useScreenRecorder';
import { useTabActivity } from '../app/useTabActivity';

export type EvidenceRecordingTarget = 'evidence' | 'folder';

interface Options {
  session: EvidenceSession | null;
  sourceId: string;
  run: <T>(fn: () => Promise<T>) => Promise<T | undefined>;
  setMessage: (message: { kind: 'info' | 'error'; text: string } | null) => void;
  /** O vídeo virou passo: recebe a evidência atualizada. */
  onSaved: (session: EvidenceSession) => Promise<void>;
}

/** Gravação de vídeo em Evidências: vira passo da evidência aberta ou só um arquivo na pasta escolhida. */
export function useEvidenceRecording({ session, sourceId, run, setMessage, onSaved }: Options) {
  const recorder = useScreenRecorder();
  const [target, setTarget] = useState<EvidenceRecordingTarget>('evidence');
  useTabActivity('evidence', 'recording', 'Gravando a tela', recorder.recording);

  const start = async () => {
    if (!session || !sourceId) return;
    const { folder, quality } = getRecordingPreferences();
    const destination = { evidenceId: target === 'evidence' ? session.id : undefined, folder, name: session.title || 'evidencia' };
    try {
      await recorder.start({
        sourceId,
        quality,
        onData: async (data) => {
          await run(async () => {
            const saved = await storeRecording(window.electronAPI, data, destination);
            if (saved.session) await onSaved(saved.session);
            const where = saved.session ? 'Gravação salva na pasta da evidência.' : `Gravação salva em ${saved.file}`;
            setMessage(saved.warning ? { kind: 'error', text: `${saved.warning} ${where}` } : { kind: 'info', text: where });
          });
        }
      });
      setMessage(null);
    } catch (err) {
      const name = err instanceof DOMException ? `[${err.name}] ` : '';
      setMessage({ kind: 'error', text: `Falha ao gravar a tela: ${name}${recordingErrorText(err)}` });
    }
  };

  return { ...recorder, start, target, setTarget };
}
