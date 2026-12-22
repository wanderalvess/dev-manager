import { describe, expect, it } from 'vitest';
import { DEFAULT_RDP_OPTIONS, normalizeRdpOptions, rdpOptionCodes, rdpOptionLines, resolveRdpOptions } from './rdpOptions';

describe('opções da sessão RDP', () => {
  it('o padrão não expõe unidades e avisa quando o servidor não é confirmado', () => {
    expect(resolveRdpOptions(undefined)).toEqual(DEFAULT_RDP_OPTIONS);
    expect(rdpOptionCodes(undefined)).toEqual({ clipboard: 1, printers: 0, drives: 0, audio: 0, keyboard: 1, authentication: 2 });
  });

  it('guarda só o que difere do padrão', () => {
    expect(normalizeRdpOptions({ ...DEFAULT_RDP_OPTIONS })).toBeUndefined();
    expect(normalizeRdpOptions({ clipboard: true, drives: true, audio: 'none' })).toEqual({ drives: true, audio: 'none' });
  });

  it('descarta valores inválidos vindos do disco ou da API', () => {
    expect(normalizeRdpOptions({ drives: 'sim', audio: 'alto', authentication: 7, keyboard: null })).toBeUndefined();
    expect(normalizeRdpOptions('x')).toBeUndefined();
  });

  it('gera as linhas do .rdp com os números do Windows', () => {
    expect(rdpOptionLines({ drives: true, printers: true, clipboard: false, audio: 'remote', keyboard: 'fullscreen', authentication: 'block' })).toEqual([
      'redirectclipboard:i:0',
      'redirectprinters:i:1',
      'drivestoredirect:s:*',
      'audiomode:i:1',
      'keyboardhook:i:2',
      'authentication level:i:1'
    ]);
    expect(rdpOptionLines(undefined)).toContain('drivestoredirect:s:');
  });
});
