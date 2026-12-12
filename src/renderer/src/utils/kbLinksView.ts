import type { KbDivergencePair, KbDivergenceReport } from '../../../shared/knowledgeBaseTypes';
import { shortDocName } from './kbDivergenceView';

export type LinksFilter = 'linked' | 'unlinked' | 'pending';

export interface LinkRow {
  /** `externalId` do documento de código (a chave do mapa). */
  code: string;
  title: string;
  /** Páginas do TDN no mapa local (o que será enviado ao importar). */
  tdnLocal: string[];
  /** Páginas do TDN que o servidor já conhece para este código. */
  tdnServer: string[];
  /** Comparações que o servidor já fez (só existem para o que já foi importado). */
  pairs: KbDivergencePair[];
  /** O mapa local difere do servidor: falta importar. */
  pending: boolean;
}

const sameSet = (a: readonly string[], b: readonly string[]): boolean => a.length === b.length && a.every((x) => b.includes(x));

/** Junta o que o servidor sabe (pares e "sem TDN") com o mapa local, uma linha por documento de código. */
export function buildLinkRows(report: KbDivergenceReport | null, local: Record<string, string[]>): LinkRow[] {
  const rows = new Map<string, LinkRow>();
  const row = (code: string, title?: string): LinkRow => {
    let r = rows.get(code);
    if (!r) {
      r = { code, title: title || shortDocName(code), tdnLocal: [], tdnServer: [], pairs: [], pending: false };
      rows.set(code, r);
    }
    return r;
  };
  for (const pair of report?.pairs ?? []) {
    const r = row(pair.code.externalId, pair.code.title);
    r.pairs.push(pair);
    if (!r.tdnServer.includes(pair.tdn.externalId)) r.tdnServer.push(pair.tdn.externalId);
  }
  for (const code of report?.unlinkedCode ?? []) row(code);
  for (const [code, ids] of Object.entries(local)) row(code).tdnLocal = [...ids];
  for (const r of rows.values()) {
    // Sem arquivo/entrada local para um código que o servidor já liga, o mapa local ainda não o reflete: não é "pendente".
    if (!(r.code in local) && r.tdnServer.length > 0) r.tdnLocal = [...r.tdnServer];
    r.pending = !sameSet(r.tdnLocal, r.tdnServer);
  }
  return [...rows.values()].sort((a, b) => a.title.localeCompare(b.title));
}

export function filterLinkRows(rows: readonly LinkRow[], filter: LinksFilter): LinkRow[] {
  if (filter === 'pending') return rows.filter((r) => r.pending);
  return rows.filter((r) => (filter === 'linked' ? r.tdnLocal.length > 0 : r.tdnLocal.length === 0));
}

export function countLinkRows(rows: readonly LinkRow[]): Record<LinksFilter, number> {
  return {
    linked: filterLinkRows(rows, 'linked').length,
    unlinked: filterLinkRows(rows, 'unlinked').length,
    pending: filterLinkRows(rows, 'pending').length
  };
}

/** Nome legível de uma página do TDN a partir do id ("docs/Documentações TDN/Rotina 2014.txt" → "Rotina 2014"). */
export function tdnName(id: string): string {
  const file = id.split(/[\\/]/).pop() ?? id;
  return file.replace(/\.(txt|md)$/i, '');
}

/** Texto inicial da busca de páginas do TDN para um documento de código ("mod:mapeamento-api-preco-fixo.md" → "preco fixo"). */
export function suggestTdnQuery(code: string): string {
  return shortDocName(code)
    .replace(/^mapeamento[-_ ]?/i, '')
    .replace(/^api[-_ ]?/i, '')
    .replace(/[-_]+/g, ' ')
    .trim();
}
