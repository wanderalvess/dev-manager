import { describe, expect, it } from 'vitest';
import path from 'path';
import type { RoutineItem } from '../../shared/types';
import { isRoutinePackage, mergeRoutinePackages, routineFileKey, toggleFavoriteId } from './routineCatalogUtils';

const item = (fullPath: string, over: Partial<RoutineItem> = {}): RoutineItem => ({
  id: path.basename(fullPath),
  name: path.basename(fullPath),
  module: 'MOD-001',
  fullPath,
  sizeMb: '1.0 MB',
  isFavorite: false,
  ...over
});

describe('routineFileKey / isRoutinePackage', () => {
  it('.EXE e .PC da mesma rotina têm a mesma chave', () => {
    expect(routineFileKey('PCSIS132.EXE')).toBe('PCSIS132');
    expect(routineFileKey('pcsis132.pc')).toBe('PCSIS132');
    expect(routineFileKey('ATALHO.BAT')).toBe('ATALHO.BAT');
  });
  it('só .PC é pacote', () => {
    expect(isRoutinePackage('PCSIS132.PC')).toBe(true);
    expect(isRoutinePackage('PCSIS132.pc')).toBe(true);
    expect(isRoutinePackage('PCSIS132.EXE')).toBe(false);
  });
});

describe('mergeRoutinePackages', () => {
  const dir = path.join('C:', 'Winthor', 'Prod', 'MOD-001');
  const other = path.join('C:', 'Winthor', 'Prod', 'MOD-002');

  it('com .PC e .EXE na mesma pasta, fica um cartão só, o do .PC', () => {
    const res = mergeRoutinePackages([item(path.join(dir, 'PCSIS132.EXE')), item(path.join(dir, 'PCSIS132.PC'))], new Set());
    expect(res.map((r) => r.name)).toEqual(['PCSIS132.PC']);
  });

  it('em pastas diferentes, ou só um dos dois, nada é juntado', () => {
    const res = mergeRoutinePackages(
      [item(path.join(dir, 'PCSIS132.EXE')), item(path.join(other, 'PCSIS132.PC')), item(path.join(dir, 'PCSIS146.EXE'))],
      new Set()
    );
    expect(res.map((r) => r.name).sort()).toEqual(['PCSIS132.EXE', 'PCSIS132.PC', 'PCSIS146.EXE']);
  });

  it('favorita gravada com .EXE continua favorita no cartão do .PC', () => {
    const res = mergeRoutinePackages([item(path.join(dir, 'PCSIS132.EXE'), { isFavorite: true }), item(path.join(dir, 'PCSIS132.PC'))], new Set(['PCSIS132.EXE']));
    expect(res).toHaveLength(1);
    expect(res[0].isFavorite).toBe(true);
  });
});

describe('toggleFavoriteId', () => {
  it('desmarca a rotina mesmo se foi favoritada pelo outro nome', () => {
    expect(toggleFavoriteId(['PCSIS132.EXE', 'PCSIS146.EXE'], 'PCSIS132.PC')).toEqual(['PCSIS146.EXE']);
  });
  it('marca pelo nome do cartão quando ainda não é favorita', () => {
    expect(toggleFavoriteId(['PCSIS146.EXE'], 'PCSIS132.PC')).toEqual(['PCSIS146.EXE', 'PCSIS132.PC']);
  });
});
