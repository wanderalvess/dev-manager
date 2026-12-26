import type { DbForeignKey, TableColumnInfo } from '../../../shared/types';
import { canSearchByName, parentLinks, type RecordLink, type RelationIndex } from './tableRelations';

/** Ligação desenhada: a tabela filha guarda o valor da chave da tabela pai. */
export interface DiagramEdge {
  id: string;
  child: string;
  parent: string;
  pairs: Array<{ child: string; parent: string }>;
  origin: RecordLink['origin'];
}

/** Tabela na tela. `level`: 0 é a inicial, positivo à direita (para quem ela aponta), negativo à esquerda (quem aponta para ela). */
export interface PlacedTable {
  table: string;
  level: number;
}

export interface Neighbors {
  parents: RecordLink[];
  children: RecordLink[];
}

export interface DiagramBox {
  x: number;
  y: number;
  height: number;
  rows: TableColumnInfo[];
  /** Colunas da tabela que não couberam no desenho. */
  hidden: number;
}

export type ColumnsByTable = Record<string, TableColumnInfo[] | undefined>;
export type Offsets = Record<string, { dx: number; dy: number } | undefined>;

export const BOX_WIDTH = 230;
export const HEADER_HEIGHT = 40;
export const ROW_HEIGHT = 20;
const LEVEL_GAP = 130;
const STACK_GAP = 24;
const MAX_ROWS = 40;
/** Acima disto o desenho deixa de ser legível, e cada tabela custa uma leitura no banco. */
export const MAX_TABLES = 40;
const INITIAL_PER_SIDE = 6;

const linkKey = (link: RecordLink): string => `${link.table}|${link.match.map((m) => `${m.from}=${m.column}`).join()}`;
const bySize = (a: RecordLink, b: RecordLink): number =>
  Number(a.origin === 'guessed') - Number(b.origin === 'guessed') || (b.rows ?? -1) - (a.rows ?? -1) || a.table.localeCompare(b.table);

function parentsOf(index: RelationIndex, table: string, columns: string[]): RecordLink[] {
  const found = new Map<string, RecordLink>();
  // As declaradas não dependem de as colunas terem sido lidas
  const own = (index.fksFrom.get(table) ?? []).flatMap((fk) => fk.columns);
  for (const column of new Set([...own, ...columns])) {
    const links = parentLinks(index, table, column);
    const declared = links.filter((l) => l.origin === 'declared');
    // Pelo nome, só o palpite mais provável: os outros encheriam o desenho de ligações falsas
    for (const link of declared.length > 0 ? declared : links.slice(0, 1)) found.set(linkKey(link), link);
  }
  return [...found.values()];
}

/** Coluna pela qual outras tabelas podem apontar para esta sem o banco declarar; null quando a chave não é dela. */
export function searchableKey(index: RelationIndex, table: string): string | null {
  const key = index.ownKey.get(table);
  if (!key || !canSearchByName(index, key)) return null;
  return parentLinks(index, null, key)[0]?.table === table ? key : null;
}

function childrenOf(index: RelationIndex, table: string, sameName: string[]): RecordLink[] {
  const declared = (index.fksTo.get(table) ?? []).map(
    (fk): RecordLink => ({
      table: fk.table,
      match: fk.columns.map((column, i) => ({ column, from: fk.refColumns[i] })),
      origin: 'declared',
      rows: index.rowEstimates[fk.table] ?? null
    })
  );
  const key = searchableKey(index, table);
  if (!key) return declared;
  const known = new Set([table, ...declared.map((l) => l.table)]);
  const guessed = sameName
    .filter((t) => !known.has(t) && t in index.rowEstimates && index.ownKey.get(t) !== key)
    // A coluna já tem dono declarado em outra tabela
    .filter((t) => !(index.fksFrom.get(t) ?? []).some((fk) => fk.columns.includes(key)))
    .map((t): RecordLink => ({ table: t, match: [{ column: key, from: key }], origin: 'guessed', rows: index.rowEstimates[t] ?? null }));
  return [...declared, ...guessed];
}

/** Para quem a tabela aponta e quem aponta para ela, fora ela mesma: primeiro as chaves do banco, depois as maiores. */
export function neighborsOf(index: RelationIndex, table: string, columns: string[], sameName: string[]): Neighbors {
  const others = (links: RecordLink[]) => links.filter((l) => l.table !== table).sort(bySize);
  return { parents: others(parentsOf(index, table, columns)), children: others(childrenOf(index, table, sameName)) };
}

/** Primeira tela: a tabela e as vizinhas mais importantes. Tabela vazia fica de fora, mas continua na lista ao lado. */
export function initialTables(root: string, neighbors: Neighbors): PlacedTable[] {
  const placed: PlacedTable[] = [{ table: root, level: 0 }];
  const add = (links: RecordLink[], level: number) => {
    const names = [...new Set(links.filter((l) => l.rows !== 0).map((l) => l.table))].filter((t) => !placed.some((p) => p.table === t));
    placed.push(...names.slice(0, INITIAL_PER_SIDE).map((table) => ({ table, level })));
  };
  add(neighbors.parents, 1);
  add(neighbors.children, -1);
  return placed;
}

const declaredEdge = (fk: DbForeignKey): DiagramEdge => ({
  id: `${fk.table}>${fk.refTable}:${fk.columns.join()}`,
  child: fk.table,
  parent: fk.refTable,
  pairs: fk.columns.map((child, i) => ({ child, parent: fk.refColumns[i] })),
  origin: 'declared'
});

/** Ligações entre as tabelas que estão na tela. */
export function diagramEdges(index: RelationIndex, tables: string[], columns: ColumnsByTable): DiagramEdge[] {
  const visible = new Set(tables);
  const edges = new Map<string, DiagramEdge>();
  for (const table of tables) {
    for (const fk of index.fksFrom.get(table) ?? []) {
      if (visible.has(fk.refTable)) edges.set(declaredEdge(fk).id, declaredEdge(fk));
    }
    for (const link of parentsOf(index, table, (columns[table] ?? []).map((c) => c.name))) {
      if (link.origin === 'declared' || !visible.has(link.table)) continue;
      const id = `${table}>${link.table}:${link.match.map((m) => m.from).join()}`;
      edges.set(id, { id, child: table, parent: link.table, pairs: link.match.map((m) => ({ child: m.from, parent: m.column })), origin: 'guessed' });
    }
  }
  return [...edges.values()];
}

/** Colunas desenhadas em cada tabela: a chave e as que ligam uma à outra, ou todas. */
function rowsFor(table: string, columns: TableColumnInfo[], edges: DiagramEdge[], showAll: boolean): TableColumnInfo[] {
  if (showAll) return columns.slice(0, MAX_ROWS);
  const linked = new Set(edges.flatMap((e) => [...(e.child === table ? e.pairs.map((p) => p.child) : []), ...(e.parent === table ? e.pairs.map((p) => p.parent) : [])]));
  return columns.filter((c) => c.isPrimaryKey || linked.has(c.name)).slice(0, MAX_ROWS);
}

/** Posição de cada tabela: uma coluna por nível, centralizada na altura, mais o quanto a pessoa arrastou. */
export function layoutDiagram(placed: PlacedTable[], columns: ColumnsByTable, edges: DiagramEdge[], showAll: boolean, offsets: Offsets): Map<string, DiagramBox> {
  const boxes = new Map<string, DiagramBox>();
  for (const level of new Set(placed.map((p) => p.level))) {
    const stack = placed
      .filter((p) => p.level === level)
      .map(({ table }) => {
        const all = columns[table] ?? [];
        const rows = rowsFor(table, all, edges, showAll);
        const hidden = all.length - rows.length;
        return { table, rows, hidden, height: HEADER_HEIGHT + (rows.length + (hidden > 0 ? 1 : 0)) * ROW_HEIGHT + 6 };
      });
    let y = -(stack.reduce((sum, b) => sum + b.height, 0) + STACK_GAP * (stack.length - 1)) / 2;
    for (const { table, ...box } of stack) {
      const moved = offsets[table];
      boxes.set(table, { ...box, x: level * (BOX_WIDTH + LEVEL_GAP) + (moved?.dx ?? 0), y: y + (moved?.dy ?? 0) });
      y += box.height + STACK_GAP;
    }
  }
  return boxes;
}

export interface Bounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function diagramBounds(boxes: Iterable<DiagramBox>, margin = 40): Bounds {
  const list = [...boxes];
  if (list.length === 0) return { x: 0, y: 0, width: 1, height: 1 };
  const x = Math.min(...list.map((b) => b.x)) - margin;
  const y = Math.min(...list.map((b) => b.y)) - margin;
  return {
    x,
    y,
    width: Math.max(...list.map((b) => b.x + BOX_WIDTH)) + margin - x,
    height: Math.max(...list.map((b) => b.y + b.height)) + margin - y
  };
}

export interface EdgePath {
  line: string;
  /** Pé de galinha (muitos) do lado da filha e traço (um) do lado da pai. */
  marks: string;
}

const portY = (box: DiagramBox, column: string): number => {
  const at = box.rows.findIndex((r) => r.name === column);
  return box.y + (at < 0 ? HEADER_HEIGHT / 2 : HEADER_HEIGHT + at * ROW_HEIGHT + ROW_HEIGHT / 2);
};

export function edgePath(edge: DiagramEdge, child: DiagramBox, parent: DiagramBox): EdgePath {
  const apart = parent.x - child.x;
  // Uma acima da outra, ou ligada a ela mesma: a linha sai e volta pelo mesmo lado
  const sameSide = Math.abs(apart) < BOX_WIDTH;
  const childDir = sameSide || apart > 0 ? 1 : -1;
  const parentDir = sameSide ? 1 : -childDir;
  const x1 = child.x + (childDir > 0 ? BOX_WIDTH : 0);
  const x2 = parent.x + (parentDir > 0 ? BOX_WIDTH : 0);
  const y1 = portY(child, edge.pairs[0].child);
  const y2 = portY(parent, edge.pairs[0].parent);
  const bend = sameSide ? 60 : Math.max(40, Math.abs(x2 - x1) / 2);
  return {
    line: `M${x1},${y1} C${x1 + childDir * bend},${y1} ${x2 + parentDir * bend},${y2} ${x2},${y2}`,
    marks: `M${x1 + childDir * 10},${y1} L${x1},${y1 - 5} M${x1 + childDir * 10},${y1} L${x1},${y1 + 5} M${x2 + parentDir * 7},${y2 - 5} V${y2 + 5}`
  };
}
