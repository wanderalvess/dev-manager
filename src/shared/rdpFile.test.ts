import { describe, expect, it } from 'vitest';
import { decodeRdpFile, parseRdpAddress, parseRdpFile, splitRdpLogin } from './rdpFile';
import { buildRdpFileContent, normalizeServerInput } from './terminalServers';

describe('splitRdpLogin', () => {
  it('separa DOMÍNIO\\usuário', () => {
    expect(splitRdpLogin(' SP01\\wanderson ')).toEqual({ username: 'wanderson', domain: 'SP01' });
  });

  it('deixa inteiro o que não tem uma única barra no meio', () => {
    expect(splitRdpLogin('wanderson')).toEqual({ username: 'wanderson', domain: '' });
    expect(splitRdpLogin('user@empresa.local')).toEqual({ username: 'user@empresa.local', domain: '' });
    expect(splitRdpLogin('\\user').domain).toBe('');
    expect(splitRdpLogin('a\\b\\c').domain).toBe('');
  });
});

describe('parseRdpAddress', () => {
  it('lê host, host:porta e IPv6 entre colchetes', () => {
    expect(parseRdpAddress('srv01')).toEqual({ host: 'srv01' });
    expect(parseRdpAddress(' srv01:3390 ')).toEqual({ host: 'srv01', port: 3390 });
    expect(parseRdpAddress('[fe80::1]:3390')).toEqual({ host: 'fe80::1', port: 3390 });
    expect(parseRdpAddress('fe80::1')).toEqual({ host: 'fe80::1' });
  });
});

describe('parseRdpFile', () => {
  const file = ['screen mode id:i:2', 'full address:s:srv-homolog:3390', 'username:s:SP01\\wanderson', 'redirectprinters:i:1', 'drivestoredirect:s:C:\\;', 'audiomode:i:2', 'authentication level:i:0', 'password 51:b:01000000D08C'].join('\r\n');

  it('traz endereço, login e opções; ignora a senha cifrada', () => {
    const parsed = parseRdpFile(file, 'Homologação');
    expect(parsed).toEqual({
      name: 'Homologação',
      host: 'srv-homolog',
      port: 3390,
      username: 'wanderson',
      domain: 'SP01',
      options: { printers: true, drives: true, audio: 'none', authentication: 'connect' }
    });
    expect(JSON.stringify(parsed)).not.toContain('01000000');
  });

  it('o que foi lido passa na validação do cadastro', () => {
    expect(normalizeServerInput(parseRdpFile(file, 'Homologação')).ok).toBe(true);
  });

  it('arquivo sem endereço devolve host vazio', () => {
    expect(parseRdpFile('screen mode id:i:2').host).toBe('');
  });

  it('lê de volta o que o Hub exporta', () => {
    const saved = normalizeServerInput({ name: 'QA', host: 'qa38', port: 3390, username: 'CORP\\ana', options: { drives: true, keyboard: 'local' } });
    if (!saved.ok) throw new Error(saved.error);
    const back = parseRdpFile(buildRdpFileContent(saved.server), 'QA');
    expect(back).toMatchObject({ host: 'qa38', port: 3390, username: 'ana', domain: 'CORP', options: { drives: true, keyboard: 'local' } });
  });
});

describe('decodeRdpFile', () => {
  it('lê UTF-16 com BOM (como o mstsc grava) e UTF-8', () => {
    const text = 'full address:s:srv';
    const utf16 = new Uint8Array([0xff, 0xfe, ...Buffer.from(text, 'utf16le')]);
    expect(decodeRdpFile(utf16)).toBe(text);
    expect(decodeRdpFile(new Uint8Array([0xef, 0xbb, 0xbf, ...Buffer.from(text, 'utf8')]))).toBe(text);
  });
});
