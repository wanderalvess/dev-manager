import { describe, expect, it } from 'vitest';
import {
  captureFileName,
  captureLogsCommand,
  capturesToPrune,
  describeCapture,
  filterCaptureChunk,
  isCaptureNoise,
  newCaptureState,
  resumeCapture
} from './infrStartCapture';

const L = (time: string, text: string) => `2026-12-08T14:30:${time}Z ${text}`;

describe('captura do log da subida', () => {
  it('descarta DEBUG e TRACE, conta, e mantém o resto', () => {
    const chunk = [
      L('01.000000000', '2026-12-08 14:30:01,000 main | INFO  | Karaf started'),
      L('01.100000000', '2026-12-08 14:30:01,100 x | TRACE | jsp noise'),
      L('01.200000000', '2026-12-08 14:30:01,200 x | DEBUG | jsp noise'),
      L('01.300000000', '[ERRO] Variável obrigatória DB_USER')
    ].join('\n');
    const r = filterCaptureChunk(newCaptureState(), `${chunk}\n`);
    expect(r.text).toContain('Karaf started');
    expect(r.text).toContain('[ERRO] Variável');
    expect(r.text).not.toContain('jsp noise');
    expect(r.state.filtered).toBe(2);
    expect(isCaptureNoise('a | DEBUG | b')).toBe(true);
    expect(isCaptureNoise('a | INFO  | b')).toBe(false);
  });

  it('junta uma linha cortada entre dois pedaços', () => {
    const a = filterCaptureChunk(newCaptureState(), L('01.0', 'primeira parte'));
    expect(a.text).toBe('');
    const b = filterCaptureChunk(a.state, ' e o resto\n');
    expect(b.text).toBe(`${L('01.0', 'primeira parte e o resto')}\n`);
    const fin = filterCaptureChunk(newCaptureState(), 'sem quebra', { final: true });
    expect(fin.text).toBe('sem quebra\n');
  });

  it('esconde segredos antes de gravar', () => {
    const r = filterCaptureChunk(newCaptureState(), `${L('01.0', 'DB_PASSWORD=S3nh4Forte conectando')}\n`);
    expect(r.text).not.toContain('S3nh4Forte');
  });

  it('respeita o teto de tamanho e avisa que cortou', () => {
    let state = newCaptureState();
    let kept = '';
    for (let i = 0; i < 50; i++) {
      const r = filterCaptureChunk(state, `${L(String(10 + (i % 40)).padStart(2, '0') + '.0', `linha ${i} `.padEnd(100, 'x'))}\n`, { maxBytes: 1000 });
      state = r.state;
      kept += r.text;
    }
    expect(Buffer.byteLength(kept)).toBeLessThanOrEqual(1000);
    expect(state.truncated).toBe(true);
  });

  it('depois de reconectar não repete o que já foi gravado', () => {
    const first = filterCaptureChunk(newCaptureState(), `${L('01.000000000', 'a')}\n${L('02.000000000', 'b')}\n`);
    const again = filterCaptureChunk(resumeCapture(first.state), `${L('01.000000000', 'a')}\n${L('02.000000000', 'b')}\n${L('03.000000000', 'c')}\n`);
    expect(again.text).not.toContain(' a\n');
    expect(again.text).toContain(' c');
  });

  it('nome do arquivo, poda e comando de seguir o log', () => {
    const at = new Date(2026, 11, 8, 14, 5, 9);
    expect(captureFileName('39', at)).toBe('subida-39-20261208-140509.log');
    expect(captureFileName('a;b', at)).toBeUndefined();
    const names = ['subida-39-20261201-100000.log', 'subida-39-20261202-100000.log', 'subida-39-20261203-100000.log', 'outro.txt'];
    expect(capturesToPrune(names, 2)).toEqual(['subida-39-20261201-100000.log']);
    expect(capturesToPrune(names, 5)).toEqual([]);
    expect(captureLogsCommand('wta-39', '2026-12-08T14:30:00Z')).toBe('docker logs -f --timestamps --since 2026-12-08T14:30:00Z wta-39 2>&1');
    expect(captureLogsCommand('wta-39;rm', '2026-12-08T14:30:00Z')).toBeUndefined();
    expect(captureLogsCommand('wta-39', 'ontem')).toBeUndefined();
  });

  it('descreve o arquivo para a tela', () => {
    expect(describeCapture({ path: 'C:/x/subida.log', lines: 5, filtered: 12, truncated: true })).toBe('Log da subida: C:/x/subida.log (12 linhas DEBUG/TRACE de fora, cortado no limite de tamanho)');
    expect(describeCapture({ path: 'C:/x/subida.log', lines: 5, filtered: 0, truncated: false })).toBe('Log da subida: C:/x/subida.log');
  });
});
