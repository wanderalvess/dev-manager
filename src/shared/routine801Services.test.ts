import { describe, expect, it } from 'vitest';
import { checkInstalled, currentServices, filterRoutine801Services, groupRoutine801, suggestVersion } from './routine801Services';
import type { Routine801Feature } from './types';

const f = (nome: string, versao: string, extra: Partial<Routine801Feature> = {}): Routine801Feature => ({
  nome, versao, codigoRotina: 0, codigoModulo: 0, tipoProjeto: 'SERVICO', descricao: nome, status: 'HOMOLOGACAO', ...extra
});
const cat = (...funcionalidades: Routine801Feature[]) => ({ repositorios: [], funcionalidades });

describe('groupRoutine801', () => {
  it('junta as versões num serviço só, da mais nova para a mais antiga', () => {
    const [s] = groupRoutine801(cat(f('winthor-a', '1.9.0'), f('winthor-a', '1.10.0'), f('winthor-a', '1.2.0')), 'installs');
    expect(s.versoes.map((v) => v.versao)).toEqual(['1.10.0', '1.9.0', '1.2.0']);
  });

  it('só usa versaoAnterior como instalada nas atualizações', () => {
    const line = f('winthor-a', '1.2.0', { versaoAnterior: '1.2.0' });
    expect(groupRoutine801(cat(line), 'installs')[0].instalada).toBeUndefined();
    expect(groupRoutine801(cat(f('winthor-a', '1.3.0', { versaoAnterior: '1.2.0' })), 'updates')[0].instalada).toBe('1.2.0');
  });

  it('não oferece versão igual ou menor que a instalada como atualização', () => {
    const up = { versaoAnterior: '1.39.0.1' };
    const [s] = groupRoutine801(cat(f('winthor-a', '1.38.0.0', up), f('winthor-a', '1.39.0.1', up), f('winthor-a', '1.40.0.0', up)), 'updates');
    expect(s.versoes.map((v) => v.versao)).toEqual(['1.40.0.0']);
    expect(groupRoutine801(cat(f('winthor-a', '1.39.0.1', up)), 'updates')).toEqual([]);
  });
});

describe('suggestVersion', () => {
  it('prefere a liberada mais nova e nunca sugere bloqueada', () => {
    const list = [f('a', '3', { status: 'HOMOLOGACAO' }), f('a', '2', { status: 'LIBERADO' }), f('a', '1', { status: 'LIBERADO' })];
    expect(suggestVersion({ versoes: list })?.versao).toBe('2');
    expect(suggestVersion({ versoes: [f('a', '3', { status: 'BLOQUEADO' }), f('a', '2')] })?.versao).toBe('2');
    expect(suggestVersion({ versoes: [f('a', '3', { status: 'BLOQUEADO' })] })).toBeUndefined();
  });
});

describe('filtros e listas', () => {
  it('busca por nome, descrição e número da rotina', () => {
    const list = groupRoutine801(cat(f('winthor-fin-1296', '1', { codigoRotina: 1296, status: 'LIBERADO' }), f('winthor-b', '1')), 'installs');
    expect(filterRoutine801Services(list, '1296', false)).toHaveLength(1);
    expect(filterRoutine801Services(list, '', true).map((s) => s.nome)).toEqual(['winthor-fin-1296']);
  });

  it('em dia: só winthor-, sem os que têm atualização e com a versão mais nova', () => {
    const updates = groupRoutine801(cat(f('winthor-a', '2', { versaoAnterior: '1' })), 'updates');
    const installed = [['winthor-a', '1'], ['spring', '4'], ['winthor-b', '1.9'], ['winthor-b', '1.10']].map(([nome, versao]) => ({ nome, versao }));
    expect(currentServices(installed, updates).map((s) => [s.nome, s.instalada])).toEqual([['winthor-b', '1.10']]);
  });
});

describe('checkInstalled', () => {
  const want = [{ nome: 'winthor-a', versao: '2' }];
  it('confia na lista do Karaf quando existe', () => {
    expect(checkInstalled(want, [{ nome: 'winthor-a', versao: '2' }], null, null)[0].state).toBe('confirmed');
    expect(checkInstalled(want, [{ nome: 'winthor-a', versao: '1' }], null, null)[0]).toMatchObject({ state: 'unchanged', encontrada: '1' });
  });
  it('reconhece a versão com sufixo que o Karaf reescreve', () => {
    expect(checkInstalled([{ nome: 'a', versao: '0.0.5-RC.8' }], [{ nome: 'a', versao: '0.0.5.RC_8' }], null, null)[0].state).toBe('confirmed');
    expect(checkInstalled([{ nome: 'a', versao: '0.0.5-RC.8' }], [{ nome: 'a', versao: '0.0.5-RC.7' }], null, null)[0].state).toBe('unchanged');
  });
  it('sem a lista, usa os catálogos e admite que não sabe', () => {
    expect(checkInstalled(want, null, cat(f('winthor-a', '3', { versaoAnterior: '2' })), cat())[0].state).toBe('confirmed');
    expect(checkInstalled(want, null, cat(f('winthor-a', '3', { versaoAnterior: '1' })), cat())[0].state).toBe('unchanged');
    expect(checkInstalled(want, null, cat(), cat(f('winthor-a', '2')))[0].state).toBe('unchanged');
    expect(checkInstalled(want, null, cat(), cat())[0].state).toBe('unknown');
    expect(checkInstalled(want, null, null, null)[0].state).toBe('unknown');
  });
});
