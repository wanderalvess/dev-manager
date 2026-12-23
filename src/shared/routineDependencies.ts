import type { WtaMigration } from './types';

/** Tamanho de página de `migrations/search`, o mesmo que a rotina 814 usa. */
export const MIGRATIONS_PAGE_SIZE = 25;
const MAX_QUERY_TERMS = 30;
const MAX_NAME_LENGTH = 128;

/** Nome plausível de objeto do WTA (vem da tela/REST e vai para a URL e a comparação exata). */
export function isValidMigrationName(value: unknown): value is string {
  return typeof value === 'string' && value.length <= MAX_NAME_LENGTH && /^\S+$/.test(value);
}

/** Separa a busca em nomes: "PCMOV, PCNFENT" ou um por linha, como no aviso do PCINF000. */
export function parseMigrationQuery(query: string): string[] {
  const terms = String(query ?? '')
    .split(/[\s,;]+/)
    .filter(isValidMigrationName);
  return [...new Set(terms)].slice(0, MAX_QUERY_TERMS);
}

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
  return compareWtaVersions(m.versaoAtual ?? '', m.versao ?? '') < 0;
}

/** Nunca instalado no banco (versão 00.00.00.000). */
export function isMigrationMissing(m: WtaMigration): boolean {
  return compareWtaVersions(m.versaoAtual ?? '', '0') === 0;
}

/** O que a UI manda de volta ao WTA: sem campos de estado da tela (`$selected`). */
export function toMigrationPayload(m: WtaMigration & Record<string, unknown>): WtaMigration {
  const { $selected: _ignored, ...rest } = m;
  return rest as WtaMigration;
}
