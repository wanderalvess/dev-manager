import { describe, expect, it } from 'vitest';
import { formatRoutineExtensions, parsePort, parseRoutineExtensions } from './dirsTabParsers';

describe('parseRoutineExtensions', () => {
  it('normaliza com ponto e caixa alta, sem repetir', () => {
    expect(parseRoutineExtensions('exe, .bat, EXE')).toEqual(['.EXE', '.BAT']);
  });

  it('ignora entradas vazias', () => {
    expect(parseRoutineExtensions(' , ,')).toEqual([]);
  });
});

describe('formatRoutineExtensions', () => {
  it('usa .EXE e .PC como padrão, igual ao catálogo no main', () => {
    expect(formatRoutineExtensions(undefined)).toBe('.EXE, .PC');
    expect(formatRoutineExtensions([])).toBe('.EXE, .PC');
  });

  it('junta com vírgula e espaço', () => {
    expect(formatRoutineExtensions(['.EXE', '.PC'])).toBe('.EXE, .PC');
  });
});

describe('parsePort', () => {
  it('aceita de 1 a 65535', () => {
    expect(parsePort(' 8080 ')).toBe(8080);
    expect(parsePort('65535')).toBe(65535);
  });

  it('recusa vazio, zero, fora da faixa e texto', () => {
    for (const raw of ['', '0', '70000', 'abc', '80a', '-1', '80.5']) expect(parsePort(raw)).toBeNull();
  });
});
