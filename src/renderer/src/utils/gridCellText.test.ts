import { describe, expect, it } from 'vitest';
import { createGridFormat, toBrazilianDate } from './gridCellText';

/** O mesmo que o driver faz: a hora local do banco vira ISO UTC no fuso desta máquina. */
const fromDriver = (y: number, m: number, d: number, h = 0, mi = 0, s = 0, ms = 0) => new Date(y, m - 1, d, h, mi, s, ms).toISOString();

describe('createGridFormat', () => {
  const format = createGridFormat({}, true);

  it('mostra a data que está no banco, e não a data em UTC', () => {
    expect(format.text('DT', fromDriver(2026, 12, 25))).toBe('25/12/2026');
    expect(format.text('DT', fromDriver(2026, 12, 25, 23, 5, 9))).toBe('25/12/2026 23:05:09');
    expect(format.text('DT', fromDriver(2026, 12, 25, 23, 5, 9, 120))).toBe('25/12/2026 23:05:09.120');
    expect(format.localDate('DT', fromDriver(2026, 1, 2, 3, 4, 5))).toBe('2026-01-02 03:04:05');
  });

  it('no modo web deixa como veio, porque o servidor pode estar em outro fuso', () => {
    const iso = '2026-12-25T03:00:00.000Z';
    expect(createGridFormat({}, false).text('DT', iso)).toBe(iso);
  });

  it('texto com cara de data só vira data quando a coluna é de data', () => {
    const typed = createGridFormat({ OBS: 'VARCHAR2(30)', DT: 'DATE' }, true);
    const iso = fromDriver(2026, 12, 25);
    expect(typed.text('OBS', iso)).toBe(iso);
    expect(typed.text('DT', iso)).toBe('25/12/2026');
    expect(typed.text('DT', '2026-12-25 10:00:00')).toBe('25/12/2026 10:00:00');
    expect(format.text('X', '2026-12-25')).toBe('2026-12-25');
  });

  it('nulo é vazio e objeto é JSON', () => {
    expect(format.text('A', null)).toBe('');
    expect(format.text('A', undefined)).toBe('');
    expect(format.text('A', 0)).toBe('0');
    expect(format.text('A', { a: 1 })).toBe('{"a":1}');
  });

  it('toBrazilianDate esconde só a meia-noite', () => {
    expect(toBrazilianDate('2026-03-01 00:00:00')).toBe('01/03/2026');
    expect(toBrazilianDate('2026-03-01 00:00:01')).toBe('01/03/2026 00:00:01');
  });
});
