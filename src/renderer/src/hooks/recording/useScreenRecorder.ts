import { useCallback, useEffect, useRef, useState } from 'react';
import { acquireEvidenceDisplayStream, evidenceVideoQualityOf, withCaptureTimeout, type EvidenceVideoQuality } from '../../utils/evidenceCapture';

const pickMime = () =>
  ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find((m) =>
    typeof MediaRecorder.isTypeSupported === 'function' ? MediaRecorder.isTypeSupported(m) : m === 'video/webm'
  );

const CAPTURE_TIMEOUT_MS = 15000;

/** Gravador de tela usado por Evidências e Servidores (RDP): iniciar, pausar, parar e tempo gravado. */
export function useScreenRecorder() {
  const [recording, setRecording] = useState(false);
  const [starting, setStarting] = useState(false);
  const [paused, setPaused] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const startingRef = useRef(false);

  useEffect(() => {
    if (!recording || paused) return undefined;
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [recording, paused]);

  /** Começa a gravar a fonte; `onData` recebe o vídeo ao parar (ou quando a janela gravada é fechada). */
  const start = useCallback(async (input: { sourceId: string; quality: EvidenceVideoQuality; onData: (data: ArrayBuffer) => Promise<void> }) => {
    if (recorderRef.current || startingRef.current) return;
    startingRef.current = true;
    setStarting(true);
    let stream: MediaStream | undefined;
    try {
      // A fonte é única no processo principal e as telas a disputam: informe sempre logo antes de capturar
      const available = await window.electronAPI.evidenceSetRecordingSource(input.sourceId);
      if (!available) throw new Error('a tela ou janela escolhida não está disponível (fechada ou minimizada). Escolha outra.');
      const quality = evidenceVideoQualityOf(input.quality);
      stream = await withCaptureTimeout(acquireEvidenceDisplayStream(navigator.mediaDevices, input.sourceId, quality.frameRate), CAPTURE_TIMEOUT_MS);
      const captured = stream;
      const chunks: Blob[] = [];
      const mime = pickMime();
      const recorder = new MediaRecorder(captured, { videoBitsPerSecond: quality.bitsPerSecond, ...(mime ? { mimeType: mime } : {}) });
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };
      recorder.onstop = () => {
        captured.getTracks().forEach((t) => t.stop());
        recorderRef.current = null;
        setRecording(false);
        setPaused(false);
        // O formato real é detectado pelo conteúdo ao salvar; o tipo aqui é só o que o gravador informou
        void new Blob(chunks, { type: recorder.mimeType || 'video/webm' }).arrayBuffer().then(input.onData);
      };
      recorder.start(1000);
      recorderRef.current = recorder;
      setSeconds(0);
      setPaused(false);
      setRecording(true);
    } catch (err) {
      stream?.getTracks().forEach((t) => t.stop());
      throw err;
    } finally {
      startingRef.current = false;
      setStarting(false);
    }
  }, []);

  const stop = useCallback(() => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') recorderRef.current.stop();
  }, []);

  const togglePause = useCallback(() => {
    const recorder = recorderRef.current;
    if (recorder?.state === 'recording') {
      recorder.pause();
      setPaused(true);
    } else if (recorder?.state === 'paused') {
      recorder.resume();
      setPaused(false);
    }
  }, []);

  // Sair da tela com a gravação rodando salva o que já foi gravado, em vez de perder
  useEffect(() => stop, [stop]);

  return { recording, starting, paused, seconds, start, stop, togglePause };
}
