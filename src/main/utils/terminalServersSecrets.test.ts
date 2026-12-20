import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  decryptTerminalServers,
  encryptTerminalServers,
  preserveTerminalServerPasswords,
  sanitizeTerminalServers
} from './terminalServersSecrets';
import type { TerminalServer } from '../../shared/types';

let dir: string;
beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rdp-secrets-'));
});
afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

const server = (extra: Partial<TerminalServer> = {}): TerminalServer => ({ id: 's1', name: 'QA', host: 'qa.local', password: 'segredo', ...extra });

describe('senhas dos servidores RDP', () => {
  it('criptografa para o disco e volta ao texto original', () => {
    const [onDisk] = encryptTerminalServers([server()], dir)!;
    expect(onDisk.password).not.toBe('segredo');
    expect(onDisk.password).not.toContain('segredo');
    expect(decryptTerminalServers([onDisk], dir)![0].password).toBe('segredo');
  });

  it('sem senha não mexe no servidor', () => {
    expect(encryptTerminalServers([server({ password: undefined })], dir)![0].password).toBeUndefined();
  });

  it('a versão para a tela nunca leva a senha', () => {
    const [s] = sanitizeTerminalServers([server(), server({ id: 's2', password: undefined })])!;
    expect(s).toMatchObject({ password: '', hasPassword: true });
    expect(sanitizeTerminalServers([server({ password: undefined })])![0]).toMatchObject({ password: '', hasPassword: false });
  });
});

describe('preserveTerminalServerPasswords', () => {
  const current = [server()];

  it('save que ecoa a lista sanitizada mantém a senha salva', () => {
    const [kept] = preserveTerminalServerPasswords([server({ password: '', hasPassword: true })], current);
    expect(kept.password).toBe('segredo');
    expect('hasPassword' in kept).toBe(false);
  });

  it('senha nova vence a salva', () => {
    expect(preserveTerminalServerPasswords([server({ password: 'nova' })], current)[0].password).toBe('nova');
  });

  it('trocar o host ou a porta descarta a senha salva', () => {
    expect(preserveTerminalServerPasswords([server({ host: 'outro.local', password: '' })], current)[0].password).toBe('');
    expect(preserveTerminalServerPasswords([server({ port: 3390, password: '' })], current)[0].password).toBe('');
  });

  it('hasPassword false explícito apaga a senha salva', () => {
    expect(preserveTerminalServerPasswords([server({ password: '', hasPassword: false })], current)[0].password).toBe('');
  });

  it('servidor novo sem senha continua sem senha', () => {
    expect(preserveTerminalServerPasswords([server({ id: 'novo', password: '' })], current)[0].password).toBe('');
  });
});
