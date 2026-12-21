// Funções puras do progresso de instalação da etapa Versão (evento routines:azure-install-progress).
import type { AzureInstallPhase, AzureInstallProgress } from '../../../shared/azureInstallProgress';

/** 1536 -> "1,5 KB"; 3 MB em diante com uma casa decimal. */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit++;
  }
  const text = unit === 0 ? String(Math.round(value)) : value.toFixed(1).replace('.', ',');
  return `${text} ${units[unit]}`;
}

/** Porcentagem inteira (0–100) quando o total é conhecido; senão null (barra indeterminada). */
export function progressPercent(progress: AzureInstallProgress | null): number | null {
  if (!progress) return null;
  if (progress.phase !== 'downloading') return 100;
  if (!progress.total || progress.total <= 0) return null;
  return Math.max(0, Math.min(100, Math.round((progress.received / progress.total) * 100)));
}

export const PHASE_LABEL: Record<AzureInstallPhase, string> = {
  downloading: 'Baixando do Azure',
  extracting: 'Extraindo o pacote',
  installing: 'Instalando (com backup)'
};

/** Texto da fase atual; no download inclui os bytes (e o total, se conhecido). */
export function progressLabel(progress: AzureInstallProgress | null): string {
  if (!progress) return 'Preparando a instalação';
  if (progress.phase !== 'downloading') return PHASE_LABEL[progress.phase];
  const done = formatBytes(progress.received);
  return progress.total ? `${PHASE_LABEL.downloading}: ${done} de ${formatBytes(progress.total)}` : `${PHASE_LABEL.downloading}: ${done}`;
}

/** Uma fase não volta atrás (vários artefatos reiniciam o contador de bytes, mas a fase só avança). */
export function mergeProgress(prev: AzureInstallProgress | null, next: AzureInstallProgress): AzureInstallProgress {
  const order: AzureInstallPhase[] = ['downloading', 'extracting', 'installing'];
  if (prev && order.indexOf(next.phase) < order.indexOf(prev.phase)) return prev;
  return next;
}
