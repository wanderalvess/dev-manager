import { describe, expect, it } from 'vitest';
import { computeClickMarker, parseClickLine } from './inputAutomation';

describe('parseClickLine', () => {
  it('lê clique esquerdo e direito no formato antigo', () => {
    expect(parseClickLine('click 1 120 340')).toEqual({ button: 'left', x: 120, y: 340 });
    expect(parseClickLine('click 2 5 6\r')).toEqual({ button: 'right', x: 5, y: 6 });
  });

  it('aceita coordenada negativa de monitor à esquerda do principal', () => {
    expect(parseClickLine('click 1 -1500 40')).toEqual({ button: 'left', x: -1500, y: 40 });
  });

  it('lê a janela de origem e o retângulo do monitor do clique', () => {
    const line = 'click {"b":1,"x":300,"y":220,"ml":-1920,"mt":0,"mw":1920,"mh":1080,"p":"chrome","ti":"Hub – Evidências","dx":100,"dy":20}';
    expect(parseClickLine(line)).toEqual({
      button: 'left',
      x: 300,
      y: 220,
      monitor: { x: -1920, y: 0, width: 1920, height: 1080 },
      win: { process: 'chrome', title: 'Hub – Evidências', dx: 100, dy: 20 }
    });
    expect(parseClickLine('click {"b":2,"x":1,"y":2}')).toEqual({ button: 'right', x: 1, y: 2 });
  });

  it('ignora linhas que não são clique', () => {
    expect(parseClickLine('ready')).toBeNull();
    expect(parseClickLine('click x 1 2')).toBeNull();
    expect(parseClickLine('click {quebrado')).toBeNull();
    expect(parseClickLine('click {"b":1}')).toBeNull();
  });
});

describe('computeClickMarker', () => {
  it('usa o retângulo do monitor reportado pelo Windows mesmo quando o fallback diverge por DPI', () => {
    const marker = computeClickMarker(
      { x: -960, y: 540, monitor: { x: -1920, y: 0, width: 1920, height: 1080 } },
      { x: 0, y: 0, width: 2560, height: 1440 }
    );
    expect(marker).toEqual({ x: 0.5, y: 0.5 });
  });

  it('cai no retângulo do Electron quando o monitor não foi informado', () => {
    expect(computeClickMarker({ x: 480, y: 270 }, { x: 0, y: 0, width: 1920, height: 1080 })).toEqual({ x: 0.25, y: 0.25 });
    expect(computeClickMarker({ x: 3000, y: 270 }, { x: 0, y: 0, width: 1920, height: 1080 })).toBeUndefined();
  });
});
