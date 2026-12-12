import type { WtaMigration } from './types';

/**
 * Objetos de banco que impedem a rotina de abrir (aviso "É necessário atualizar as rotinas abaixo", PCINF000).
 * Cada nome é buscado exato em `migrations/search`.
 */
export const ROUTINE_DEPENDENCIES: Record<string, string[]> = {
  '814': ['LOGISTICA', 'PERMISSAO_ACESSO.930']
};

/** Compara versões "02.01.01.000" / "2.1.01.000" campo a campo. */
export function compareWtaVersions(a: string, b: string): number {
  const pa = a.split('.').map((n) => parseInt(n, 10) || 0);
  const pb = b.split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d !== 0) return d < 0 ? -1 : 1;
  }
  return 0;
}

/** Falta instalar ou está abaixo da versão disponível. */
export function isMigrationPending(m: WtaMigration): boolean {
  return compareWtaVersions(m.versaoAtual, m.versao) < 0;
}

/** O que a UI manda de volta ao WTA: sem campos de estado da tela (`$selected`). */
export function toMigrationPayload(m: WtaMigration & Record<string, unknown>): WtaMigration {
  const { $selected: _ignored, ...rest } = m;
  return rest as WtaMigration;
}
