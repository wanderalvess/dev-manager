import { describe, expect, it } from 'vitest';
import type { UsageReportStatus } from '../../../shared/usageReport';
import { portalStatusLines, reportKeyPlaceholder, sharedStatusLines } from './usageReportView';

const status = (extra: Partial<UsageReportStatus> = {}): UsageReportStatus => ({
  portalEnabled: true,
  portalConfigured: true,
  sharedFolderEnabled: false,
  sharedFolderConfigured: false,
  lastSentAt: null,
  pendingDays: 3,
  failures: 0,
  lastError: null,
  nextRetryAt: null,
  sharedLastWriteAt: null,
  sharedLastError: null,
  ...extra
});

describe('portalStatusLines', () => {
  it('sem status não mostra nada', () => expect(portalStatusLines(null)).toEqual([]));

  it('mostra pendentes e que nada foi enviado', () => {
    expect(portalStatusLines(status())).toEqual(['Nenhum envio feito ainda', 'Pendentes: 3 dias sem envio']);
    expect(portalStatusLines(status({ pendingDays: 1 }))[1]).toBe('Pendentes: 1 dia sem envio');
  });

  it('mostra o último erro e a próxima tentativa', () => {
    const lines = portalStatusLines(status({ lastError: 'HTTP 401', nextRetryAt: '2026-12-09T15:00:00Z', failures: 2 }));
    expect(lines).toContain('Último erro: HTTP 401');
    expect(lines.some((l) => l.startsWith('Nova tentativa a partir de'))).toBe(true);
  });
});

describe('sharedStatusLines / reportKeyPlaceholder', () => {
  it('pasta compartilhada', () => {
    expect(sharedStatusLines(status())).toEqual(['Nenhuma gravação feita ainda']);
    expect(sharedStatusLines(status({ sharedLastError: 'EACCES' }))).toContain('Último erro: EACCES');
  });

  it('o campo da chave diz quando já há uma salva', () => {
    expect(reportKeyPlaceholder(true)).toMatch(/salva/);
    expect(reportKeyPlaceholder(false)).toMatch(/Chave de API/);
  });
});
