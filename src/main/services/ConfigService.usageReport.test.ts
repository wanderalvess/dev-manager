import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { ConfigService } from './ConfigService';

describe('ConfigService — chave do Portal (envio de métricas)', () => {
  let tmpDir: string;
  let originalConfigDir: string | undefined;
  let originalAppData: string | undefined;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dev-manager-usage-report-'));
    originalConfigDir = process.env.CONFIG_DIR;
    originalAppData = process.env.APPDATA;
    process.env.CONFIG_DIR = tmpDir;
    delete process.env.APPDATA;
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
    if (originalConfigDir === undefined) delete process.env.CONFIG_DIR;
    else process.env.CONFIG_DIR = originalConfigDir;
    if (originalAppData === undefined) delete process.env.APPDATA;
    else process.env.APPDATA = originalAppData;
  });

  const kb = (portalApiKey: string, portalUrl = 'https://portal.example.com') => ({
    usageReport: { portalEnabled: true, portalUrl, portalApiKey }
  });

  it('grava a chave criptografada e devolve texto plano em getSettings', () => {
    const service = new ConfigService();
    service.saveSettings(kb('chave-portal-secreta-123'));

    expect(fs.readFileSync(service.getConfigFilePath(), 'utf-8')).not.toContain('chave-portal-secreta-123');
    expect(service.getSettings().usageReport?.portalApiKey).toBe('chave-portal-secreta-123');
  });

  it('sanitizeSecrets esconde a chave mas informa que ela existe', () => {
    const service = new ConfigService();
    service.saveSettings(kb('chave-portal-secreta-123'));

    const sanitized = service.sanitizeSecrets(service.getSettings());
    expect(sanitized.usageReport?.portalApiKey).toBe('');
    expect(sanitized.hasUsageReportKey).toBe(true);
  });

  it('preserva a chave quando o cliente reenvia vazio com a mesma URL, e apaga se a URL mudar', () => {
    const service = new ConfigService();
    service.saveSettings(kb('chave-original'));

    const same = service.saveSettings(kb('', 'https://portal.example.com'));
    expect(same.usageReport?.portalApiKey).toBe('chave-original');

    const moved = service.saveSettings(kb('', 'https://outro.example.com'));
    expect(moved.usageReport?.portalApiKey).toBe('');
  });
});
