import { useCallback, useEffect, useRef, useState } from 'react';
import type { EvidenceSessionListItem } from '../../../../shared/evidenceTypes';
import {
  acquireEvidenceDisplayStream,
  DEFAULT_EVIDENCE_VIDEO_QUALITY,
  evidenceVideoQualityOf,
  type EvidenceVideoQuality
} from '../../utils/evidenceCapture';

/** Destino do vídeo: a pasta de gravações do Hub ou uma evidência existente (vira um passo "Gravação NN"). */
export type RdpRecordingTarget = 'folder' | string;

export type RdpRecordingNotice = { kind: 'info' | 'error'; text: string; file?: string } | null;

const errorText = (err: unknown) => (err instanceof Error ? err.message : String(err));

const pickMime = () =>
  ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find((m) =>
    typeof MediaRecorder.isTypeSupported === 'function' ? MediaRecorder.isTypeSupported(m) : m === 'video/webm'
  );

/**
 * Grava o monitor em que o Hub está (a sessão RDP é uma janela do Windows sobre a página; gravar só a janela do Hub não
 * pegaria a imagem dela). Usa a mesma captura da tela de Evidências. Ao parar, salva na pasta de gravações ou como
 * passo de uma evidência escolhida.
 */
export function useRdpRecording(sessionName: string | undefined) {
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [quality, setQuality] = useState<EvidenceVideoQuality>(DEFAULT_EVIDENCE_VIDEO_QUALITY);
  const [target, setTarget] = useState<RdpRecordingTarget>('folder');
  const [evidences, setEvidences] = useState<EvidenceSessionListItem[]>([]);
  const [notice, setNotice] = useState<RdpRecordingNotice>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);

  useEffect(() => {
    if (!recording) return undefined;
    setSeconds(0);
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [recording]);

  useEffect(() => {
    if (!notice) return undefined;
    const timer = setTimeout(() => setNotice(null), 12000);
    return () => clearTimeout(timer);
  }, [notice]);

  /** Evidências para escolher como destino; a mais recente primeiro. */
  const refreshEvidences = useCallback(async () => {
    try {
      const list = await window.electronAPI.evidenceList();
      setEvidences(list);
      setTarget((current) => (current === 'folder' || list.some((e) => e.id === current) ? current : 'folder'));
    } catch {
      setEvidences([]);
    }
  }, []);

  const start = useCallback(async () => {
    if (recorderRef.current) return;
    const api = window.electronAPI;
    try {
      const sourceId = await api.rdpRecordingSource();
      if (!sourceId) throw new Error('Não encontrei o monitor do Hub para gravar.');
      // O pedido de captura é atendido no processo principal com esta fonte (mesmo caminho de Evidências)
      await api.evidenceSetRecordingSource(sourceId);
      const q = evidenceVideoQualityOf(quality);
      const stream = await acquireEvidenceDisplayStream(navigator.mediaDevices, sourceId, q.frameRate);
      const chunks: Blob[] = [];
      const mime = pickMime();
      const recorder = new MediaRecorder(stream, { videoBitsPerSecond: q.bitsPerSecond, ...(mime ? { mimeType: mime } : {}) });
      const destination = target;
      const label = sessionName || 'sessao-rdp';
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        recorderRef.current = null;
        setRecording(false);
        void (async () => {
          try {
            const data = await new Blob(chunks, { type: recorder.mimeType || 'video/webm' }).arrayBuffer();
            if (destination === 'folder') {
              const file = await api.rdpSaveRecording(data, label);
              setNotice({ kind: 'info', text: 'Gravação salva.', file });
            } else {
              await api.evidenceSaveVideo(destination, data);
              setNotice({ kind: 'info', text: 'Gravação salva na evidência (veja em Evidências).' });
            }
          } catch (err) {
            setNotice({ kind: 'error', text: `Não consegui salvar a gravação: ${errorText(err)}` });
          }
        })();
      };
      recorder.start(1000);
      recorderRef.current = recorder;
      setNotice(null);
      setRecording(true);
    } catch (err) {
      const name = err instanceof DOMException ? `[${err.name}] ` : '';
      setNotice({ kind: 'error', text: `Falha ao gravar a tela: ${name}${errorText(err)}` });
    }
  }, [quality, target, sessionName]);

  const stop = useCallback(() => {
    if (recorderRef.current?.state === 'recording') recorderRef.current.stop();
  }, []);

  // Sair da tela com a gravação rodando salva o que já foi gravado, em vez de perder
  useEffect(
    () => () => {
      if (recorderRef.current?.state === 'recording') recorderRef.current.stop();
    },
    []
  );

  const openFolder = useCallback(() => void window.electronAPI.rdpOpenRecordingsFolder(), []);

  return { recording, seconds, quality, setQuality, target, setTarget, evidences, refreshEvidences, notice, dismissNotice: () => setNotice(null), start, stop, openFolder };
}
