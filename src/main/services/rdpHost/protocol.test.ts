import { describe, expect, it } from 'vitest';
import { LineBuffer, boundsCommand, connectCommand, desktopSize, fallbackReason, isNormalEnd, parseHostEvent, simpleCommand } from './protocol';

const b64 = (s: string) => Buffer.from(s, 'utf8').toString('base64');

describe('protocolo do auxiliar RDP', () => {
  it('connect leva host, usuário, domínio e senha em Base64 (acentos e TAB não quebram a linha)', () => {
    const line = connectCommand({ host: 'qa38.local', port: 3390, user: 'ana', domain: 'EMP', password: 'sén\tha', width: 1280, height: 800 });
    expect(line.endsWith('\n')).toBe(true);
    const parts = line.trimEnd().split('\t');
    expect(parts).toEqual(['connect', b64('qa38.local'), '3390', b64('ana'), b64('EMP'), b64('sén\tha'), '1280', '800', '1', '0', '0', '0', '1', '2']);
    expect(line).not.toContain('sén');
  });

  it('connect leva as opções do servidor como números, na ordem que o auxiliar lê', () => {
    const line = connectCommand({ host: 'a', port: 3389, user: '', domain: '', password: '', width: 800, height: 600, options: { clipboard: false, printers: true, drives: true, audio: 'none', keyboard: 'local', authentication: 'block' } });
    expect(line.trimEnd().split('\t').slice(8)).toEqual(['0', '1', '1', '2', '0', '1']);
  });

  it('bounds arredonda, limita e marca a visibilidade', () => {
    expect(boundsCommand({ x: 10.4, y: 20.6, width: 900.2, height: 0 }, true)).toBe('bounds\t10\t21\t900\t1\t1\n');
    expect(boundsCommand({ x: 0, y: 0, width: 800, height: 600 }, false)).toBe('bounds\t0\t0\t800\t600\t0\n');
    expect(boundsCommand({ x: Number.NaN, y: 0, width: 800, height: 600 }, true)).toContain('bounds\t-100000\t');
  });

  it('o tamanho da área remota fica entre 640x480 e 8192, em múltiplos de 4', () => {
    expect(desktopSize(null)).toEqual({ width: 1280, height: 800 });
    expect(desktopSize({ width: 1003, height: 702 })).toEqual({ width: 1000, height: 700 });
    expect(desktopSize({ width: 100, height: 100 })).toEqual({ width: 640, height: 480 });
    expect(desktopSize({ width: 99999, height: 99999 })).toEqual({ width: 8192, height: 8192 });
  });

  it('interpreta os eventos do auxiliar', () => {
    expect(parseHostEvent('ready')).toEqual({ kind: 'ready' });
    expect(parseHostEvent('state\tconnected')).toEqual({ kind: 'state', state: 'connected' });
    expect(parseHostEvent('state\talgo')).toBeNull();
    expect(parseHostEvent(`disconnected\t516\t0\t${b64('Não foi possível conectar.')}\r`)).toEqual({
      kind: 'disconnected',
      code: 516,
      extended: 0,
      text: 'Não foi possível conectar.'
    });
    expect(parseHostEvent(`error\t${b64('falhou')}`)).toEqual({ kind: 'error', message: 'falhou' });
    expect(parseHostEvent('lixo')).toBeNull();
  });

  it('LineBuffer devolve só linhas completas, mesmo com a linha chegando em pedaços', () => {
    const buf = new LineBuffer();
    expect(buf.push('ready\nstate\tconn')).toEqual(['ready']);
    expect(buf.push(Buffer.from('ecting\n\n'))).toEqual(['state\tconnecting']);
    expect(buf.push('parcial')).toEqual([]);
  });

  it('desconexões 1, 2 e 3 são fim normal; as demais, erro', () => {
    expect([1, 2, 3].every(isNormalEnd)).toBe(true);
    expect(isNormalEnd(516)).toBe(false);
    expect(fallbackReason(1)).toMatch(/desconectou/);
    expect(fallbackReason(516)).toContain('516');
    expect(simpleCommand('reconnect')).toBe('reconnect\n');
  });
});
