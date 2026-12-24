import { describe, it, expect } from 'vitest';
import { compareWtaVersions, describeUpdateFailure, isMigrationMissing, isMigrationPending, parseMigrationQuery, toMigrationPayload } from './routineDependencies';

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
  it('explica a recusa do WTA, com as dependências limitadas', () => {
    expect(describeUpdateFailure(400, null)).toBe('HTTP 400');
    expect(describeUpdateFailure(500, { message: 'Falhou', details: [null] })).toBe('Falhou [HTTP 500]');
    const details = Array.from({ length: 7 }, (_, i) => ({ code: `D${i}` }));
    expect(describeUpdateFailure(500, { details })).toBe('o WTA recusou (D0; D1; D2; D3; D4 e mais 2) [HTTP 500]');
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
