import type { DbLockSession } from '../../../shared/databaseLockTypes';

export interface LockNode {
  session: DbLockSession;
  waiting: LockNode[];
}

export interface LockTree {
  /** Quem trava, com quem espera abaixo. */
  blockers: LockNode[];
  /** Transação aberta segurando objeto, sem ninguém esperando. */
  idleHolders: DbLockSession[];
  /** Sessões que esperam alguém. */
  waitingCount: number;
}

/** A que trava pode não vir na lista: outro nó do RAC, processo interno ou transação preparada. */
const unseen = (id: string): DbLockSession => ({
  id,
  blockedBy: [],
  user: null,
  machine: null,
  program: null,
  module: null,
  seconds: null,
  transactionSeconds: null,
  sql: null,
  isRunning: false,
  lockedObjects: [],
  waitingFor: null,
  isHub: false,
  killSql: ''
});

const longestFirst = (a: DbLockSession, b: DbLockSession): number => (b.seconds ?? 0) - (a.seconds ?? 0);

export function lockTree(sessions: DbLockSession[]): LockTree {
  const byId = new Map(sessions.map((s) => [s.id, s]));
  const waiting = sessions.filter((s) => s.blockedBy.length > 0);
  const blockerIds = new Set(waiting.flatMap((s) => s.blockedBy));
  const placed = new Set<string>();

  const node = (session: DbLockSession): LockNode => {
    placed.add(session.id);
    const children = waiting.filter((w) => !placed.has(w.id) && w.blockedBy.includes(session.id)).sort(longestFirst);
    return { session, waiting: children.filter((c) => !placed.has(c.id)).map(node) };
  };

  const heads = [...blockerIds].map((id) => byId.get(id) ?? unseen(id)).filter((s) => s.blockedBy.length === 0);
  const blockers = heads.map(node);
  // Duas sessões que se esperam não têm cabeça: entram por uma delas até o banco desfazer o impasse
  for (const session of waiting) if (!placed.has(session.id)) blockers.push(node(session));

  return {
    blockers,
    idleHolders: sessions.filter((s) => s.blockedBy.length === 0 && !blockerIds.has(s.id)).sort((a, b) => (b.transactionSeconds ?? 0) - (a.transactionSeconds ?? 0)),
    waitingCount: waiting.length
  };
}

/** Máquina, programa e módulo numa linha. O programa pode vir como caminho, e o Oracle costuma repeti-lo, cortado, no módulo. */
export function sessionOrigin(s: Pick<DbLockSession, 'machine' | 'program' | 'module'>): string {
  const program = s.program?.split(/[\\/]/).filter(Boolean).pop();
  const module = s.module && !/^[A-Za-z]:\\/.test(s.module) && s.module !== s.program ? s.module : null;
  return [s.machine, program, module].filter(Boolean).join(' · ');
}

/** `95` → `1 min 35 s`: o tamanho da espera decide se vale chamar alguém. */
export function formatSeconds(total: number | null): string {
  if (total === null) return '';
  const s = Math.max(0, Math.round(total));
  if (s < 60) return `${s} s`;
  if (s < 3600) return `${Math.floor(s / 60)} min ${s % 60} s`;
  return `${Math.floor(s / 3600)} h ${Math.floor((s % 3600) / 60)} min`;
}

/** O que a pessoa faz para liberar, quando quem trava é o próprio Hub. */
export const HUB_SESSION_HINT = 'Esta sessão é do próprio Hub: confirme (F11) ou desfaça (F12) a transação na aba do editor.';

/** Leitura das `V$` que a aba precisa. Roda com o usuário que administra o banco. */
export const lockGrants = (user: string): string =>
  ['V_$SESSION', 'V_$TRANSACTION', 'V_$LOCKED_OBJECT', 'V_$SQLAREA'].map((view) => `GRANT SELECT ON SYS.${view} TO ${user.toUpperCase()};`).join('\n');
