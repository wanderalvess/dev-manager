import { useCallback, useEffect, useState } from 'react';
import type { EvidenceCaptureSource, EvidenceSessionListItem } from '../../../../shared/evidenceTypes';
import { recordingErrorText, storeRecording } from '../../utils/recordingStorage';
import { getRecordingPreferences } from '../../utils/recordingPreferences';
import { useScreenRecorder } from '../recording/useScreenRecorder';
import { useTabActivity } from '../app/useTabActivity';

/** Destino do vídeo: a pasta de gravações ou uma evidência existente (vira um passo "Gravação NN"). */
export type RdpRecordingTarget = 'folder' | string;

/** Fonte padrão: o monitor em que o Hub estiver na hora de gravar. */
export const HUB_MONITOR = 'hub-monitor';

export type RdpRecordingNotice = { kind: 'info' | 'warning' | 'error'; text: string; file?: string } | null;

/**
 * Gravação em Servidores (RDP). Por padrão grava o monitor em que o Hub está: a sessão é uma janela do Windows sobre a
 * página, e gravar só a janela do Hub não pegaria a imagem dela. Outro monitor ou janela pode ser escolhido nas opções.
 */
export function useRdpRecording(sessionName: string | undefined) {
  const { recording, starting, paused, seconds, start: startRecorder, stop, togglePause } = useScreenRecorder();
  useTabActivity('terminal-servers', 'recording', 'Gravando a tela', recording);
  const [target, setTarget] = useState<RdpRecordingTarget>('folder');
  const [evidences, setEvidences] = useState<EvidenceSessionListItem[]>([]);
  const [sourceId, setSourceId] = useState<string>(HUB_MONITOR);
  const [sources, setSources] = useState<EvidenceCaptureSource[]>([]);
  const [notice, setNotice] = useState<RdpRecordingNotice>(null);

  useEffect(() => {
    // Erro e aviso ficam até o usuário dispensar: dizem onde o vídeo foi parar
    if (notice?.kind !== 'info') return undefined;
    const timer = setTimeout(() => setNotice(null), 12000);
    return () => clearTimeout(timer);
  }, [notice]);

  const refreshSources = useCallback(async () => {
    try {
      const list = await window.electronAPI.evidenceListSources();
      setSources(list);
      setSourceId((current) => (current === HUB_MONITOR || list.some((s) => s.id === current) ? current : HUB_MONITOR));
    } catch {
      setSources([]);
      setSourceId(HUB_MONITOR);
    }
  }, []);

  /** Evidências (a mais recente primeiro) e telas/janelas, lidas ao abrir as opções. */
  const refreshOptions = useCallback(async () => {
    void refreshSources();
    try {
      const list = await window.electronAPI.evidenceList();
      setEvidences(list);
      setTarget((current) => (current === 'folder' || list.some((e) => e.id === current) ? current : 'folder'));
    } catch {
      setEvidences([]);
      setTarget('folder');
    }
  }, [refreshSources]);

  const start = useCallback(async () => {
    const api = window.electronAPI;
    const { folder, quality } = getRecordingPreferences();
    try {
      const source = sourceId === HUB_MONITOR ? await api.recordingHubMonitor() : sourceId;
      if (!source) throw new Error('não encontrei o monitor do Hub para gravar.');
      await startRecorder({
        sourceId: source,
        quality,
        onData: async (data) => {
          try {
            const saved = await storeRecording(api, data, { evidenceId: target === 'folder' ? undefined : target, folder, name: sessionName || 'sessao-rdp' });
            if (saved.warning) setNotice({ kind: 'warning', text: saved.warning, file: saved.file });
            else if (saved.file) setNotice({ kind: 'info', text: 'Gravação salva.', file: saved.file });
            else setNotice({ kind: 'info', text: 'Gravação salva na evidência (veja em Evidências).' });
          } catch (err) {
            setNotice({ kind: 'error', text: `Não consegui salvar a gravação: ${recordingErrorText(err)}` });
          }
        }
      });
      setNotice(null);
    } catch (err) {
      const name = err instanceof DOMException ? `[${err.name}] ` : '';
      setNotice({ kind: 'error', text: `Falha ao gravar a tela: ${name}${recordingErrorText(err)}` });
    }
  }, [sourceId, target, sessionName, startRecorder]);

  return {
    recording,
    starting,
    paused,
    seconds,
    start,
    stop,
    togglePause,
    target,
    setTarget,
    evidences,
    sources,
    sourceId,
    setSourceId,
    refreshSources,
    refreshOptions,
    notice,
    dismissNotice: () => setNotice(null)
  };
}
