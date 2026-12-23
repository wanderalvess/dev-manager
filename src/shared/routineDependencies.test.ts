import { describe, it, expect } from 'vitest';
import { compareWtaVersions, isMigrationMissing, isMigrationPending, parseMigrationQuery, toMigrationPayload } from './routineDependencies';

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
  it('não instalado é só a versão zerada', () => {
    expect(isMigrationMissing(base)).toBe(true);
    expect(isMigrationMissing({ ...base, versaoAtual: '4.0.05.000' })).toBe(false);
  });
  it('separa vários nomes, sem repetir, e aceita vazio', () => {
    expect(parseMigrationQuery(' PCMOV, PCNFENT;PCMOV\nPERMISSAO_ACESSO.930 ')).toEqual(['PCMOV', 'PCNFENT', 'PERMISSAO_ACESSO.930']);
    expect(parseMigrationQuery('  ')).toEqual([]);
  });
});
