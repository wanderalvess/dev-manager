import { describe, expect, it } from 'vitest';
import type { DbLockSession } from '../../../shared/databaseLockTypes';
import { formatSeconds, lockGrants, lockTree, sessionOrigin, type LockNode } from './lockTree';

const session = (id: string, blockedBy: string[] = [], extra: Partial<DbLockSession> = {}): DbLockSession => ({
  id, blockedBy, user: 'U', machine: null, program: null, module: null, seconds: 0, transactionSeconds: 0, sql: null,
  isRunning: false, lockedObjects: [], waitingFor: null, isHub: false, killSql: '', ...extra
});
const shape = (nodes: LockNode[]): unknown[] => nodes.map((n) => (n.waiting.length ? [n.session.id, shape(n.waiting)] : n.session.id));

describe('lockTree', () => {
  it('põe a fila em ordem: A trava B, que trava C', () => {
    const tree = lockTree([session('C', ['B']), session('A'), session('B', ['A'])]);
    expect(shape(tree.blockers)).toEqual([['A', [['B', ['C']]]]]);
    expect(tree.waitingCount).toBe(2);
    expect(tree.idleHolders).toEqual([]);
  });

  it('quem espera há mais tempo vem primeiro', () => {
    const tree = lockTree([session('A'), session('B', ['A'], { seconds: 5 }), session('C', ['A'], { seconds: 90 })]);
    expect(shape(tree.blockers)).toEqual([['A', ['C', 'B']]]);
  });

  it('separa a transação aberta sem ninguém esperando', () => {
    const tree = lockTree([session('A', [], { transactionSeconds: 3 }), session('B', [], { transactionSeconds: 60 })]);
    expect(tree.blockers).toEqual([]);
    expect(tree.idleHolders.map((s) => s.id)).toEqual(['B', 'A']);
  });

  it('mostra quem trava mesmo quando o banco não detalha a sessão', () => {
    const tree = lockTree([session('B', ['99'])]);
    expect(shape(tree.blockers)).toEqual([['99', ['B']]]);
    expect(tree.blockers[0].session.killSql).toBe('');
  });

  it('impasse: duas que se esperam aparecem uma vez cada', () => {
    expect(shape(lockTree([session('A', ['B']), session('B', ['A'])]).blockers)).toEqual([['A', ['B']]]);
  });

  it('quem espera duas sessões aparece uma vez só', () => {
    const tree = lockTree([session('A'), session('B'), session('C', ['A', 'B'])]);
    expect(shape(tree.blockers)).toEqual([['A', ['C']], 'B']);
  });
});

describe('textos', () => {
  it('tempo', () => {
    expect([null, 7, 95, 7260].map(formatSeconds)).toEqual(['', '7 s', '1 min 35 s', '2 h 1 min']);
  });
  it('origem: nome do programa sem o caminho, e o módulo só quando diz algo novo', () => {
    expect(sessionOrigin({ machine: 'PC01', program: 'C:\\WinThor\\PCSIS316.EXE', module: 'C:\\WinThor\\PCSIS' })).toBe('PC01 · PCSIS316.EXE');
    expect(sessionOrigin({ machine: 'srv', program: 'JDBC Thin Client', module: 'pedidos' })).toBe('srv · JDBC Thin Client · pedidos');
    expect(sessionOrigin({ machine: null, program: 'psql', module: 'psql' })).toBe('psql');
  });
  it('GRANT para o usuário da conexão', () => {
    expect(lockGrants('local').split('\n')[0]).toBe('GRANT SELECT ON SYS.V_$SESSION TO LOCAL;');
  });
});
