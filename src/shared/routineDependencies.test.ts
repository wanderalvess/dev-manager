import { describe, it, expect } from 'vitest';
import { compareWtaVersions, isMigrationPending, toMigrationPayload } from './routineDependencies';

const base = { nome: 'X', descricao: '', tipo: 'T', versao: '2.1.01.000', versaoAtual: '00.00.00.000', updatable: true };

describe('routineDependencies', () => {
  it('compara versões com zeros à esquerda', () => {
    expect(compareWtaVersions('2.1.01.000', '02.01.01.000')).toBe(0);
    expect(compareWtaVersions('00.00.00.000', '2.1.01.000')).toBe(-1);
    expect(compareWtaVersions('03.00.03.000', '02.99.99.999')).toBe(1);
  });
  it('pendente quando não instalado ou desatualizado', () => {
    expect(isMigrationPending(base)).toBe(true);
    expect(isMigrationPending({ ...base, versaoAtual: '2.1.01.000' })).toBe(false);
  });
  it('payload descarta $selected', () => {
    expect(toMigrationPayload({ ...base, $selected: false })).toEqual(base);
  });
});
