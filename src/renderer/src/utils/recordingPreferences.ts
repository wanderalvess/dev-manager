import { DEFAULT_EVIDENCE_VIDEO_QUALITY, EVIDENCE_VIDEO_QUALITY_OPTIONS, type EvidenceVideoQuality } from './evidenceCapture';

/** Preferências de gravação de tela, iguais em Evidências e em Servidores (RDP). */
export interface RecordingPreferences {
  /** Pasta dos vídeos; vazio = a pasta de gravações do Hub. */
  folder: string;
  quality: EvidenceVideoQuality;
}

export const DEFAULT_RECORDING_PREFERENCES: RecordingPreferences = { folder: '', quality: DEFAULT_EVIDENCE_VIDEO_QUALITY };

export function sanitizeRecordingPreferences(raw: unknown): RecordingPreferences {
  const v = (raw && typeof raw === 'object' ? raw : {}) as Partial<Record<keyof RecordingPreferences, unknown>>;
  return {
    folder: typeof v.folder === 'string' ? v.folder.trim() : '',
    quality: EVIDENCE_VIDEO_QUALITY_OPTIONS.find((o) => o.value === v.quality)?.value ?? DEFAULT_EVIDENCE_VIDEO_QUALITY
  };
}

/** Motivo de não aceitar a pasta, ou null. O processo principal também recusa pasta de rede. */
export function recordingFolderProblem(folder: string): string | null {
  return /^(\\\\|\/\/)/.test(folder.trim()) ? 'Pasta de rede (\\\\servidor\\...) não é aceita. Escolha uma pasta deste computador.' : null;
}

const STORAGE_KEY = 'recording.preferences';
const listeners = new Set<() => void>();
let current: RecordingPreferences | null = null;

export function getRecordingPreferences(): RecordingPreferences {
  if (!current) {
    try {
      current = sanitizeRecordingPreferences(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}'));
    } catch {
      current = DEFAULT_RECORDING_PREFERENCES;
    }
  }
  return current;
}

export function updateRecordingPreferences(patch: Partial<RecordingPreferences>): void {
  current = sanitizeRecordingPreferences({ ...getRecordingPreferences(), ...patch });
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
  } catch {
    // Sem armazenamento, a escolha vale até fechar o app
  }
  listeners.forEach((notify) => notify());
}

export function subscribeRecordingPreferences(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
