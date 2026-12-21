/** Fases da instalação de rotina pelo Azure que o main informa (o backup acontece junto da gravação, em "installing"). */
export type AzureInstallPhase = 'downloading' | 'extracting' | 'installing';

/** Evento `routines:azure-install-progress`. `total` só existe quando o servidor informa o content-length. */
export interface AzureInstallProgress {
  phase: AzureInstallPhase;
  /** Bytes recebidos do artefato atual (na fase de download). */
  received: number;
  total?: number;
}

export type AzureInstallProgressListener = (progress: AzureInstallProgress) => void;
