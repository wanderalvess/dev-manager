import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import type { UsageDays, UsageReportSettings } from '../../shared/types';
import { validateUsageReport } from '../../shared/usageReport';
import { UsageReportService } from './UsageReportService';

const ID = '123e4567-e89b-42d3-a456-426614174000';
let dir: string;
let now: Date;
const state = { cfg: {} as UsageReportSettings, enabled: true as boolean | undefined, role: undefined as string | undefined };

const days = (): UsageDays => ({
  '2026-12-09': { 'environment/pipeline-one-click/ui': { runs: 2, ok: 2, failed: 0, totalMs: 4000, okMs: 4000 } }
});

const ok = { ok: true, status: 200, statusText: 'OK' } as never;
function make(post = vi.fn().mockResolvedValue(ok)) {
  const service = new UsageReportService(
    { getSettings: () => ({ usageReport: state.cfg, userRole: state.role as never, usageMetricsEnabled: state.enabled, usageBaselines: undefined }) },
    { getInstallId: () => ID, getDays: days },
    { dir, now: () => now, appVersion: '1.96.0', post }
  );
  return { service, post };
}
const portal = (extra: Partial<UsageReportSettings> = {}): UsageReportSettings => ({
  portalEnabled: true,
  portalUrl: 'https://portal.example.invalid/',
  portalApiKey: 'chave-secreta',
  ...extra
});

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'usage-report-'));
  now = new Date(2026, 11, 9, 12, 0, 0);
  Object.assign(state, { cfg: {}, enabled: true, role: undefined });
});
afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

describe('UsageReportService: mesmo payload nos dois caminhos', () => {
  it('a API e o arquivo levam exatamente o mesmo relatório', async () => {
    const shared = fs.mkdtempSync(path.join(os.tmpdir(), 'usage-shared-'));
    state.cfg = portal({ sharedFolder: shared });
    state.role = 'qa';
    const { service, post } = make();
    await service.sendToPortal();
    expect(service.writeSharedFile().success).toBe(true);
    const sent = JSON.parse(post.mock.calls[0][1].body);
    const written = JSON.parse(fs.readFileSync(path.join(shared, `hub-usage-${ID}.json`), 'utf-8'));
    const exported = JSON.parse(service.getExport().content);
    expect(written).toEqual(sent);
    expect(exported).toEqual(sent);
    expect(sent.role).toBe('qa');
    expect(validateUsageReport(sent)).toEqual([]);
    fs.rmSync(shared, { recursive: true, force: true });
  });

  it('o payload não leva a chave nem a URL do Portal', async () => {
    state.cfg = portal();
    const { service, post } = make();
    await service.sendToPortal();
    expect(post.mock.calls[0][1].body).not.toContain('chave-secreta');
    expect(post.mock.calls[0][1].body).not.toContain('portal.example');
  });
});

describe('UsageReportService.sendToPortal', () => {
  it('faz POST em /api/v1/hub-usage com X-Api-Key', async () => {
    state.cfg = portal();
    const { service, post } = make();
    expect((await service.sendToPortal()).success).toBe(true);
    expect(post.mock.calls[0][0]).toBe('https://portal.example.invalid/api/v1/hub-usage');
    expect(post.mock.calls[0][1]).toMatchObject({ method: 'POST', headers: expect.objectContaining({ 'X-Api-Key': 'chave-secreta' }) });
    const status = service.getStatus();
    expect(status.lastSentAt).not.toBeNull();
    expect(status.pendingDays).toBe(0);
    expect(status.failures).toBe(0);
  });

  it('sem URL ou chave não envia nada', async () => {
    state.cfg = { portalEnabled: true, portalUrl: 'https://portal.example.invalid' };
    const { service, post } = make();
    expect((await service.sendToPortal()).success).toBe(false);
    expect(post).not.toHaveBeenCalled();
  });

  it('recusa URL insegura (endpoint de metadados de nuvem)', async () => {
    state.cfg = portal({ portalUrl: 'http://169.254.169.254' });
    const { service, post } = make();
    expect((await service.sendToPortal()).success).toBe(false);
    expect(post).not.toHaveBeenCalled();
  });

  it('Portal fora do ar: guarda o erro sem a chave, conta a falha e agenda nova tentativa', async () => {
    state.cfg = portal();
    const { service } = make(vi.fn().mockRejectedValue(new Error('connect ETIMEDOUT chave-secreta')));
    const r = await service.sendToPortal();
    expect(r.success).toBe(false);
    expect(r.message).not.toContain('chave-secreta');
    const status = service.getStatus();
    expect(status.failures).toBe(1);
    expect(status.lastError).toContain('ETIMEDOUT');
    expect(status.nextRetryAt).not.toBeNull();
    expect(status.pendingDays).toBe(1);
  });

  it('HTTP de erro conta como falha', async () => {
    state.cfg = portal();
    const { service } = make(vi.fn().mockResolvedValue({ ok: false, status: 401, statusText: 'Unauthorized' }));
    const r = await service.sendToPortal();
    expect(r).toEqual({ success: false, message: 'O Portal respondeu HTTP 401 Unauthorized' });
  });
});

describe('UsageReportService.runDue', () => {
  it('desligado por padrão: não envia nem grava nada', async () => {
    const { service, post } = make();
    await service.runDue();
    expect(post).not.toHaveBeenCalled();
  });

  it('envia uma vez por dia e de novo no dia seguinte', async () => {
    state.cfg = portal();
    const { service, post } = make();
    await service.runDue();
    await service.runDue();
    expect(post).toHaveBeenCalledTimes(1);
    now = new Date(2026, 11, 10, 9, 0, 0);
    await service.runDue();
    expect(post).toHaveBeenCalledTimes(2);
  });

  it('depois de falhar, espera o backoff e reenvia', async () => {
    state.cfg = portal();
    const post = vi.fn().mockRejectedValueOnce(new Error('fora da VPN')).mockResolvedValue(ok);
    const { service } = make(post);
    await service.runDue();
    await service.runDue(); // ainda dentro da espera
    expect(post).toHaveBeenCalledTimes(1);
    now = new Date(now.getTime() + 61_000);
    await service.runDue();
    expect(post).toHaveBeenCalledTimes(2);
    expect(service.getStatus().failures).toBe(0);
  });

  it('com a contagem de uso desligada não envia nada', async () => {
    state.cfg = portal();
    state.enabled = false;
    const { service, post } = make();
    await service.runDue();
    expect(post).not.toHaveBeenCalled();
  });

  it('grava o arquivo na pasta compartilhada uma vez por dia, sem mexer no de outro', async () => {
    const shared = fs.mkdtempSync(path.join(os.tmpdir(), 'usage-shared-'));
    fs.writeFileSync(path.join(shared, 'hub-usage-outra-pessoa.json'), 'intacto');
    state.cfg = { sharedFolderEnabled: true, sharedFolder: shared };
    const { service } = make();
    await service.runDue();
    expect(fs.existsSync(path.join(shared, `hub-usage-${ID}.json`))).toBe(true);
    expect(fs.readFileSync(path.join(shared, 'hub-usage-outra-pessoa.json'), 'utf-8')).toBe('intacto');
    expect(service.getStatus().sharedLastWriteAt).not.toBeNull();
    fs.rmSync(shared, { recursive: true, force: true });
  });

  it('pasta inválida vira erro de status, sem lançar', () => {
    state.cfg = { sharedFolderEnabled: true, sharedFolder: 'relativa' };
    const { service } = make();
    expect(service.writeSharedFile().success).toBe(false);
  });
});
