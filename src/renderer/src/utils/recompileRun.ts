import type { DbCompileError, DbObjectRef, DbRecompileResult } from '../../../shared/databaseCodeTypes';
import type { DbObjectType } from '../../../shared/types';

/** Primeiro o que os outros usam, por último quem usa: assim um objeto já encontra o que precisa compilado. */
const ORDER: DbObjectType[] = ['TYPE', 'PACKAGE', 'SYNONYM', 'VIEW', 'MATERIALIZED VIEW', 'FUNCTION', 'PROCEDURE', 'TYPE BODY', 'PACKAGE BODY', 'TRIGGER'];
const MAX_PASSES = 3;

export interface RecompileProgress {
  current: DbObjectRef;
  done: number;
  total: number;
  /** Volta em que está: a partir da segunda, só os que ainda não compilaram. */
  pass: number;
}

export interface RecompileSummary {
  fixed: DbObjectRef[];
  /** Tentados e ainda inválidos, com o erro do banco ou da conexão. */
  stillInvalid: Array<DbObjectRef & { error?: string }>;
  /** Por que parou antes do fim, se parou. */
  stopped?: 'cancelled' | 'blocked';
  blockedReason?: string;
}

export const recompileOrder = <T extends DbObjectRef>(objects: T[]): T[] => [...objects].sort((a, b) => ORDER.indexOf(a.type) - ORDER.indexOf(b.type) || a.name.localeCompare(b.name));

/**
 * Recompila um a um e repete com os que sobraram enquanto o número de inválidos cair: uma package pode depender de outra
 * do mesmo tipo, e só compila depois dela.
 */
export async function runRecompile(
  objects: DbObjectRef[],
  recompile: (ref: DbObjectRef) => Promise<DbRecompileResult>,
  { onProgress, isCancelled }: { onProgress: (progress: RecompileProgress) => void; isCancelled: () => boolean }
): Promise<RecompileSummary> {
  const fixed: DbObjectRef[] = [];
  let pending: RecompileSummary['stillInvalid'] = recompileOrder(objects);

  for (let pass = 1; pass <= MAX_PASSES && pending.length > 0; pass++) {
    const left: RecompileSummary['stillInvalid'] = [];
    for (const [i, { name, type }] of pending.entries()) {
      const rest = () => [...left, ...pending.slice(i)];
      if (isCancelled()) return { fixed, stillInvalid: rest(), stopped: 'cancelled' };
      onProgress({ current: { name, type }, done: i, total: pending.length, pass });
      const result = await recompile({ name, type });
      if (result.blocked) return { fixed, stillInvalid: rest(), stopped: 'blocked', blockedReason: result.error };
      if (result.valid) fixed.push({ name, type });
      else left.push({ name, type, error: result.error });
    }
    if (left.length === pending.length) return { fixed, stillInvalid: left };
    pending = left;
  }
  return { fixed, stillInvalid: pending };
}

/** O erro que explica a falha. O Oracle completa a lista com avisos de que o comando em volta foi ignorado. */
export const mainCompileError = (errors: DbCompileError[]): DbCompileError | undefined => errors.find((e) => !/\bignored\s*$/i.test(e.text)) ?? errors[0];
