import { describe, expect, it } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import {
  decryptIntegrationCredentials,
  encryptIntegrationCredentials,
  preserveIntegrationCredentials,
  sanitizeIntegrationCredentials
} from './integrationCredentialsSecrets';

const creds = { jira: { baseUrl: 'https://j', token: 'segredo', email: 'a@b.com' } };

describe('integrationCredentialsSecrets', () => {
  it('criptografa em disco e volta igual', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cred-'));
    const enc = encryptIntegrationCredentials(creds, dir)!;
    expect(enc.jira!.token).not.toContain('segredo');
    expect(decryptIntegrationCredentials(enc, dir)!.jira!.token).toBe('segredo');
  });

  it('sanitize esconde o token e informa hasToken', () => {
    expect(sanitizeIntegrationCredentials(creds)!.jira).toMatchObject({ token: '', hasToken: true });
  });

  it('token em branco mantém o atual, exceto se a URL mudou', () => {
    const keep = preserveIntegrationCredentials({ jira: { baseUrl: 'https://j', token: '', hasToken: true } }, creds)!;
    expect(keep.jira!.token).toBe('segredo');
    expect(keep.jira).not.toHaveProperty('hasToken');
    const moved = preserveIntegrationCredentials({ jira: { baseUrl: 'https://outro', token: '' } }, creds)!;
    expect(moved.jira!.token).toBe('');
  });

  it('corrigir só o caminho mantém o token; trocar protocolo, porta ou servidor apaga', () => {
    const save = (baseUrl: string) => preserveIntegrationCredentials({ jira: { baseUrl, token: '' } }, { jira: { baseUrl: 'https://j.com', token: 'segredo' } })!.jira!.token;
    expect(save('https://j.com/rest/atm/1.0')).toBe('segredo');
    for (const other of ['http://j.com', 'https://j.com:8443', 'https://j.com.outro.com', 'https://j.com@outro.com', 'j.com']) expect(save(other)).toBe('');
  });
});
