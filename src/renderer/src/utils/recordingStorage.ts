import type { EvidenceSession } from '../../../shared/evidenceTypes';
import type { RecordingSaveResult } from '../../../shared/recordingTypes';

export interface RecordingStorageApi {
  evidenceSaveVideo(id: string, data: ArrayBuffer): Promise<EvidenceSession>;
  recordingSave(data: ArrayBuffer, name: string, folder?: string): Promise<RecordingSaveResult>;
}

export interface StoredRecording {
  /** Preenchido quando o vídeo virou passo da evidência. */
  session?: EvidenceSession;
  /** Preenchido quando o vídeo foi para uma pasta. */
  file?: string;
  /** O vídeo foi salvo, mas não onde o usuário pediu. */
  warning?: string;
}

export const recordingErrorText = (err: unknown): string =>
  err instanceof Error ? err.message.replace(/^Error invoking remote method '[^']+': (Error: )?/, '') : String(err);

/** Salva o vídeo no destino pedido; se a evidência falhar, ele vai para a pasta, para a gravação não se perder. */
export async function storeRecording(
  api: RecordingStorageApi,
  data: ArrayBuffer,
  target: { evidenceId?: string; folder: string; name: string }
): Promise<StoredRecording> {
  let evidenceError: string | undefined;
  if (target.evidenceId) {
    try {
      return { session: await api.evidenceSaveVideo(target.evidenceId, data) };
    } catch (err) {
      evidenceError = recordingErrorText(err);
    }
  }
  const saved = await api.recordingSave(data, target.name, target.folder || undefined);
  const warnings = [
    evidenceError && `Não consegui salvar na evidência (${evidenceError}); o vídeo foi para a pasta.`,
    saved.folderError && `Não consegui usar a pasta escolhida (${saved.folderError}); o vídeo foi para a pasta de gravações do Hub.`
  ].filter(Boolean);
  return { file: saved.file, ...(warnings.length ? { warning: warnings.join(' ') } : {}) };
}

export const formatRecordingClock = (total: number): string => {
  const pad = (n: number) => String(n).padStart(2, '0');
  const hours = Math.floor(total / 3600);
  return `${hours ? `${pad(hours)}:` : ''}${pad(Math.floor((total % 3600) / 60))}:${pad(total % 60)}`;
};
