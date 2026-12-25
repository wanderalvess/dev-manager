import { quoteIdentifier, quoteTableName } from '../../../shared/sqlIdentifierUtils';
import type { SqlDialect } from '../../../shared/sqlStatementUtils';
import type { TableColumnDetail, TableDetails, TableIndexDetail } from '../../../shared/types';
import { parseMysqlDdl, portableMysqlDdl } from './mysqlDdlLines';
import { defaultOf, diffStructure, isExpressionColumn, primaryKeyOf, type StructureItem } from './structureDiff';

export interface StructureSqlEntry {
  table: string;
  source: TableDetails;
  /** Vazio quando a tabela não existe no destino. */
  target?: TableDetails;
  /** SHOW CREATE TABLE da origem; só no MySQL. */
  sourceDdl?: string;
}

export interface StructureSqlInput {
  entries: StructureSqlEntry[];
  dialect: SqlDialect;
  sourceName: string;
  targetName: string;
}

const comment = (text: string): string => `-- ${text.replace(/\s+/g, ' ')}`;
const baseType = (type: string): string => type.replace(/\(.*$/, '').trim().toUpperCase();
const typeSize = (type: string): number => Number(/\((\d+)/.exec(type)?.[1] ?? NaN);
const isIdentity = (c: TableColumnDetail): boolean => /ISEQ\$\$/i.test(defaultOf(c) ?? '');

function columnDefinition(c: TableColumnDetail, dialect: SqlDialect): string {
  const value = isIdentity(c) ? undefined : defaultOf(c);
  const name = quoteIdentifier(c.name, dialect);
  if (c.virtual) return `${name} ${c.type} GENERATED ALWAYS AS (${value})`;
  return `${name} ${c.type}${value === undefined ? '' : ` DEFAULT ${value}`}${c.nullable ? '' : ' NOT NULL'}`;
}

/** Avisos sobre uma coluna que será criada. */
function newColumnNotes(c: TableColumnDetail, isNewTable: boolean): string[] {
  const value = defaultOf(c) ?? '';
  return [
    ...(isIdentity(c) ? [comment(`${c.name} é numerada sozinha na origem (IDENTITY). Aqui ela sai como coluna comum.`)] : []),
    ...(/nextval\(/i.test(value) ? [comment(`${c.name} usa uma sequence: ${value}. Crie a sequence antes, se ela não existir no destino.`)] : []),
    ...(!isNewTable && !c.nullable && !value && !c.virtual ? [comment(`${c.name} é obrigatória e não tem valor padrão: se a tabela já tiver linhas, o banco recusa.`)] : [])
  ];
}

function keyClause(details: TableDetails, dialect: SqlDialect): string | null {
  const key = primaryKeyOf(details);
  if (key.length === 0) return null;
  const name = details.constraints.find((c) => c.kind === 'PRIMARY KEY')?.name;
  // SYS_C é o nome que o Oracle inventa; PRIMARY é o único nome possível no MySQL
  const named = name && !/^(SYS_C\d+|PRIMARY)$/i.test(name) ? `CONSTRAINT ${quoteIdentifier(name, dialect)} ` : '';
  return `${named}PRIMARY KEY (${key.map((c) => quoteIdentifier(c, dialect)).join(', ')})`;
}

function createIndex(table: string, index: TableIndexDetail, dialect: SqlDialect, mysqlKey?: string): string {
  if (dialect === 'postgres' && index.definition) return `${index.definition};`;
  const name = quoteTableName(table, dialect);
  if (mysqlKey) return `ALTER TABLE ${name} ADD ${mysqlKey};`;
  if (index.columns.some(isExpressionColumn)) return comment(`Índice ${index.name} usa uma função: copie o comando da origem em Descrever tabela, aba DDL.`);
  const columns = index.columns.map((c) => (/ DESC$/.test(c) ? `${quoteIdentifier(c.slice(0, -5), dialect)} DESC` : quoteIdentifier(c, dialect)));
  const kind = `${index.unique ? 'UNIQUE ' : ''}${/^BITMAP/i.test(index.type ?? '') ? 'BITMAP ' : ''}`;
  return `CREATE ${kind}INDEX ${quoteIdentifier(index.name, dialect)} ON ${name} (${columns.join(', ')});`;
}

function createTable({ table, source, sourceDdl }: StructureSqlEntry, dialect: SqlDialect): string[] {
  if (dialect === 'mysql' && sourceDdl) return [`${portableMysqlDdl(sourceDdl)};`];
  const lines = source.columns.map((c) => columnDefinition(c, dialect));
  const key = keyClause(source, dialect);
  const keyColumns = primaryKeyOf(source).join();
  const indexes = source.indexes.filter((i) => !i.primary && !(i.unique && i.columns.join() === keyColumns));
  return [
    ...source.columns.flatMap((c) => newColumnNotes(c, true)),
    `CREATE TABLE ${quoteTableName(table, dialect)} (\n  ${[...lines, ...(key ? [key] : [])].join(',\n  ')}\n);`,
    ...indexes.map((i) => createIndex(table, i, dialect))
  ];
}

function changeColumn(table: string, from: TableColumnDetail, to: TableColumnDetail, dialect: SqlDialect, mysqlDefinition?: string): string[] {
  const alter = `ALTER TABLE ${quoteTableName(table, dialect)}`;
  const name = quoteIdentifier(to.name, dialect);
  if (from.virtual || to.virtual) return [comment(`${to.name} é calculada em um dos lados: refaça a coluna à mão.`)];

  const isTypeChanged = from.type !== to.type;
  const [oldDefault, newDefault] = [defaultOf(from), defaultOf(to)];
  const isDefaultChanged = oldDefault !== newDefault;
  const isNullChanged = from.nullable !== to.nullable;
  const notes = [
    ...(isTypeChanged && baseType(from.type) !== baseType(to.type) ? [comment(`${to.name} muda de ${from.type} para ${to.type}: com a tabela preenchida, o banco pode recusar.`)] : []),
    ...(isTypeChanged && baseType(from.type) === baseType(to.type) && typeSize(to.type) < typeSize(from.type) ? [comment(`${to.name} diminui de ${from.type} para ${to.type}: o banco recusa se houver valor maior.`)] : []),
    ...(isNullChanged && !to.nullable ? [comment(`${to.name} passa a ser obrigatória: preencha antes as linhas vazias.`)] : [])
  ];
  if (dialect === 'mysql') return [...notes, `${alter} MODIFY COLUMN ${name} ${mysqlDefinition ?? columnDefinition(to, dialect).slice(name.length + 1)};`];
  if (dialect === 'postgres') {
    return [
      ...notes,
      ...(isTypeChanged ? [`${alter} ALTER COLUMN ${name} TYPE ${to.type};`] : []),
      ...(isDefaultChanged ? [`${alter} ALTER COLUMN ${name} ${newDefault === undefined ? 'DROP DEFAULT' : `SET DEFAULT ${newDefault}`};`] : []),
      ...(isNullChanged ? [`${alter} ALTER COLUMN ${name} ${to.nullable ? 'DROP' : 'SET'} NOT NULL;`] : [])
    ];
  }
  // Oracle: só o que mudou, porque repetir NOT NULL numa coluna que já é obrigatória dá ORA-01442
  const parts = [isTypeChanged && to.type, isDefaultChanged && !isIdentity(to) && `DEFAULT ${newDefault ?? 'NULL'}`, isNullChanged && (to.nullable ? 'NULL' : 'NOT NULL')].filter(Boolean);
  return parts.length > 0 ? [...notes, `${alter} MODIFY (${name} ${parts.join(' ')});`] : notes;
}

function alterTable({ table, source, target, sourceDdl }: Required<Pick<StructureSqlEntry, 'table' | 'source' | 'target'>> & StructureSqlEntry, dialect: SqlDialect): string[] {
  const diff = diffStructure(source, target, dialect);
  const name = quoteTableName(table, dialect);
  const mysql = dialect === 'mysql' && sourceDdl ? parseMysqlDdl(sourceDdl) : null;
  const out: string[] = [];

  for (const { source: from, target: current } of diff.columns) {
    if (!from) continue;
    const mysqlDefinition = mysql?.columns.get(from.name);
    if (current) out.push(...changeColumn(table, current, from, dialect, mysqlDefinition));
    else {
      const definition = mysqlDefinition ? `${quoteIdentifier(from.name, dialect)} ${mysqlDefinition}` : columnDefinition(from, dialect);
      out.push(...newColumnNotes(from, false), `ALTER TABLE ${name} ADD ${dialect === 'oracle' ? `(${definition})` : `COLUMN ${definition}`};`);
    }
  }
  if (diff.primaryKey?.source) {
    if (diff.primaryKey.target) out.push(comment(`A chave primária é ${diff.primaryKey.targetText} e na origem é ${diff.primaryKey.sourceText}. Trocar a chave ficou de fora: confira o que depende dela.`));
    else out.push(`ALTER TABLE ${name} ADD ${keyClause(source, dialect)};`);
  }
  for (const { name: indexName, source: index, target: current } of diff.indexes) {
    if (!index) continue;
    if (current) out.push(comment(`O índice ${indexName} existe com outra definição. Na origem: ${diff.indexes.find((i) => i.source === index)?.sourceText}. Recriar ficou de fora.`));
    else out.push(createIndex(table, index, dialect, mysql?.keys.get(index.name)));
  }
  const extra = [...diff.columns, ...diff.indexes].filter((i: StructureItem) => !i.source).map((i) => i.name);
  if (diff.primaryKey && !diff.primaryKey.source) extra.push('a chave primária');
  if (extra.length > 0) out.push(comment(`Só o destino tem: ${extra.join(', ')}. Nada foi gerado para apagar.`));
  return out;
}

const isStatement = (line: string): boolean => !line.startsWith('--');

/** SQL que leva para o destino o que falta na estrutura dele. Nunca apaga tabela, coluna nem índice. */
export function buildStructureSql({ entries, dialect, sourceName, targetName }: StructureSqlInput): string {
  // Tabela nova primeiro: uma alteração pode depender dela
  const ordered = [...entries.filter((e) => !e.target), ...entries.filter((e) => e.target)];
  const blocks = ordered.map((e) => ({ entry: e, lines: e.target ? alterTable({ ...e, target: e.target }, dialect) : createTable(e, dialect) })).filter((b) => b.lines.length > 0);
  const total = blocks.reduce((sum, b) => sum + b.lines.filter(isStatement).length, 0);
  const header = [
    comment(`Leva a estrutura de "${sourceName}" para "${targetName}": ${total === 1 ? '1 comando' : `${total} comandos`}.`),
    comment(`Nada foi executado. Confira antes de rodar${total > 1 ? ' com Script (F5)' : ''}.`),
    comment('Chaves estrangeiras, CHECK, triggers e permissões não entram.'),
    ...(dialect === 'postgres' ? [] : [comment('Comando de estrutura grava na hora: o rollback não desfaz.')])
  ];
  const body = blocks.map(({ entry, lines }) => [comment(`${entry.table}${entry.target ? '' : ' (nova)'}`), ...lines].join('\n'));
  return `${[header.join('\n'), ...body].join('\n\n')}\n`;
}
