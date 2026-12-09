import type { UsageReportStatus } from '../../../shared/usageReport';

const when = (iso: string | null): string => (iso ? new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '');

/** Linhas do status do envio ao Portal, para Configurações → Uso & privacidade. */
export function portalStatusLines(status: UsageReportStatus | null): string[] {
  if (!status) return [];
  const lines: string[] = [];
  lines.push(status.lastSentAt ? `Último envio: ${when(status.lastSentAt)}` : 'Nenhum envio feito ainda');
  lines.push(`Pendentes: ${status.pendingDays} ${status.pendingDays === 1 ? 'dia' : 'dias'} sem envio`);
  if (status.lastError) {
    lines.push(`Último erro: ${status.lastError}`);
    if (status.nextRetryAt) lines.push(`Nova tentativa a partir de ${when(status.nextRetryAt)}`);
  }
  return lines;
}

export function sharedStatusLines(status: UsageReportStatus | null): string[] {
  if (!status) return [];
  const lines = [status.sharedLastWriteAt ? `Última gravação: ${when(status.sharedLastWriteAt)}` : 'Nenhuma gravação feita ainda'];
  if (status.sharedLastError) lines.push(`Último erro: ${status.sharedLastError}`);
  return lines;
}

export function reportKeyPlaceholder(hasKey: boolean): string {
  return hasKey ? 'Chave salva (deixe em branco para manter)' : 'Chave de API do Portal';
}
