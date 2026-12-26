import { quoteIdentifier, quoteTableName } from '../../../shared/sqlIdentifierUtils';
import type { SqlDialect } from '../../../shared/sqlStatementUtils';
import type { ColumnsByTable, DiagramEdge } from './tableDiagram';

/** SELECT que junta as tabelas do desenho a partir da inicial. Abre no editor, sem executar. */
export function diagramJoinSql(root: string, tables: string[], edges: DiagramEdge[], dialect: SqlDialect): string {
  const alias = new Map([[root, 'T1']]);
  const joins: string[] = [];
  const used = new Set<string>();
  for (let grew = true; grew; ) {
    grew = false;
    for (const edge of edges) {
      const known = alias.has(edge.child) ? edge.child : alias.has(edge.parent) ? edge.parent : null;
      const next = known === edge.child ? edge.parent : edge.child;
      if (!known || alias.has(next)) continue;
      const name = `T${alias.size + 1}`;
      alias.set(next, name);
      used.add(edge.id);
      const on = edge.pairs.map((p) => {
        const child = `${alias.get(edge.child)}.${quoteIdentifier(p.child, dialect)}`;
        const parent = `${alias.get(edge.parent)}.${quoteIdentifier(p.parent, dialect)}`;
        return next === edge.parent ? `${parent} = ${child}` : `${child} = ${parent}`;
      });
      joins.push(`  LEFT JOIN ${quoteTableName(next, dialect)} ${name} ON ${on.join(' AND ')}`);
      grew = true;
    }
  }

  const notes: string[] = [];
  const unused = edges.filter((e) => !used.has(e.id));
  const loose = tables.filter((t) => !alias.has(t));
  if (edges.some((e) => used.has(e.id) && e.origin === 'guessed')) notes.push('-- Há ligações deduzidas pelo nome da coluna. Confira antes de usar.');
  for (const e of unused) notes.push(`-- Ligação que ficou de fora: ${e.child}.${e.pairs.map((p) => p.child).join('+')} -> ${e.parent}`);
  if (loose.length > 0) notes.push(`-- Sem ligação com ${root}: ${loose.join(', ')}`);
  const others = [...alias.values()].slice(1);
  const more = others.length > 0 ? ` -- acrescente o que precisar: ${others.map((a) => `${a}.*`).join(', ')}` : '';
  return [...notes, `SELECT T1.*${more}`, `  FROM ${quoteTableName(root, dialect)} T1`, ...joins].join('\n');
}

const word = (text: string): string => text.replace(/[^\p{L}\p{N}_]/gu, '_').replace(/^(?=\d)/, '_') || '_';

/** Mermaid `erDiagram`, para colar em Markdown. Linha tracejada: ligação deduzida pelo nome. */
export function diagramMermaid(tables: string[], rows: ColumnsByTable, edges: DiagramEdge[]): string {
  const name = (table: string) => `"${table.replace(/"/g, '')}"`;
  const foreign = new Set(edges.flatMap((e) => e.pairs.map((p) => `${e.child}|${p.child}`)));
  const lines = ['erDiagram'];
  for (const table of tables) {
    lines.push(`  ${name(table)} {`);
    for (const c of rows[table] ?? []) {
      const keys = [c.isPrimaryKey ? 'PK' : '', foreign.has(`${table}|${c.name}`) ? 'FK' : ''].filter(Boolean).join(', ');
      lines.push(`    ${word(c.type.split('(')[0].trim())} ${word(c.name)}${keys ? ` ${keys}` : ''}`);
    }
    lines.push('  }');
  }
  for (const e of edges) lines.push(`  ${name(e.parent)} ||${e.origin === 'declared' ? '--' : '..'}o{ ${name(e.child)} : "${e.pairs.map((p) => p.child.replace(/"/g, '')).join(', ')}"`);
  return lines.join('\n');
}
