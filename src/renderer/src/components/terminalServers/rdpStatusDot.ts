import type { RdpSessionStatus } from '../../../../shared/types';

/** Cor e nome do estado da sessão, na lista aberta e na recolhida. */
export const RDP_STATUS_DOT: Record<RdpSessionStatus, { className: string; label: string }> = {
  starting: { className: 'bg-warning animate-pulse', label: 'Abrindo' },
  connecting: { className: 'bg-warning animate-pulse', label: 'Conectando' },
  connected: { className: 'bg-success', label: 'Conectado' },
  disconnected: { className: 'bg-muted-foreground/50', label: 'Desconectado' }
};
