import type { QueryResult, TableColumnInfo } from '../../../shared/types';
import { ROW_ID_COLUMN } from '../../../shared/rowIdentity';
import { isIsoUtc, parseDateText } from '../../../shared/sqlLiteral';
import { isTemporalType } from './gridCellText';

/** Sigilo usado para representar NULL ao editar uma célula — mesma convenção já usada nos filtros da grid. */
export const NULL_SIGIL = '[NULL]';

/**
 * Colunas usadas para identificar uma linha em UPDATE/DELETE: a chave primária da tabela,
 * quando existe; sem PK, a pseudo-coluna ROWID/ctid (`useRowId`, Oracle/PostgreSQL, trazida pela
 * consulta reescrita); como último recurso todas as colunas da linha original (pode afetar mais
 * de uma linha com registros duplicados, e nunca casa com valores formatados pela grid).
 */
export function getRowKeyColumns(columns: TableColumnInfo[], useRowId = false): string[] {
  const pkCols = columns.filter((c) => c.isPrimaryKey).map((c) => c.name);
  if (pkCols.length > 0) return pkCols;
  if (useRowId) return [ROW_ID_COLUMN];
  return columns.map((c) => c.name);
}

/** Tabela com colunas conhecidas e nenhuma PK: candidata a identificação por ROWID/ctid. */
export function lacksPrimaryKey(columns: TableColumnInfo[]): boolean {
  return columns.length > 0 && !columns.some((c) => c.isPrimaryKey);
}

/**
 * Tira a pseudo-coluna `__ROWID__` do resultado: sai de `columns` (grid, filtros e exportação só
 * leem `columns`) e fica em cada linha como propriedade NÃO enumerável, assim também não aparece
 * em cópia/JSON da linha. Linhas continuam as mesmas referências em ordenação e filtro.
 */
export function attachRowIds(result: QueryResult): QueryResult {
  if (!result.columns.includes(ROW_ID_COLUMN)) return result;
  const rows = result.rows.map((raw) => {
    const { [ROW_ID_COLUMN]: rowId, ...row } = raw;
    Object.defineProperty(row, ROW_ID_COLUMN, { value: rowId, enumerable: false });
    return row;
  });
  return { ...result, columns: result.columns.filter((c) => c !== ROW_ID_COLUMN), rows };
}

/**
 * Reconhece um `SELECT * FROM <tabela>` simples (opcionalmente com o LIMIT/ROWNUM que o botão
 * "abrir tabela" da sidebar já gera) e devolve o nome da tabela. Qualquer coisa mais complexa
 * (JOIN, agregação, subquery, múltiplas tabelas) retorna null — a edição inline só é segura
 * quando dá pra saber, sem ambiguidade, de qual tabela cada linha veio.
 */
export function parseSingleTableSelect(sql: string): string | null {
  if (!sql) return null;
  const clean = sql.trim().replace(/;+\s*$/, '');
  const match = clean.match(
    /^SELECT\s+\*\s+FROM\s+([A-Za-z_][A-Za-z0-9_$]*(?:\.[A-Za-z_][A-Za-z0-9_$]*)?)\s*(?:WHERE\s+ROWNUM\s*<=\s*\d+)?\s*(?:ORDER\s+BY\s+[A-Za-z_][A-Za-z0-9_$]*(?:\.[A-Za-z_][A-Za-z0-9_$]*)?(?:\s+(?:ASC|DESC))?(?:\s*,\s*[A-Za-z_][A-Za-z0-9_$]*(?:\.[A-Za-z_][A-Za-z0-9_$]*)?(?:\s+(?:ASC|DESC))?)*)?\s*(?:LIMIT\s+\d+)?\s*$/i
  );
  if (match) return match[1];

  // Com filtro: `SELECT * FROM t WHERE ...` continua sendo uma tabela só. Rejeita tudo que possa misturar
  // tabelas ou linhas (subquery, JOIN, agrupamento, UNION, comentários, múltiplos comandos).
  const filtered = clean.match(/^SELECT\s+\*\s+FROM\s+([A-Za-z_][A-Za-z0-9_$]*(?:\.[A-Za-z_][A-Za-z0-9_$]*)?)\s+WHERE\s+([\s\S]+)$/i);
  if (!filtered) return null;
  const body = filtered[2];
  if (/;|--|\/\*/.test(body)) return null;
  if (/\b(SELECT|JOIN|UNION|INTERSECT|MINUS|EXCEPT|GROUP\s+BY|HAVING|CONNECT\s+BY|START\s+WITH|FOR\s+UPDATE)\b/i.test(body)) return null;
  return filtered[1];
}

/** Verdadeiro se o texto digitado na edição de célula representa o sigilo de NULL. */
export function isNullSigil(raw: string): boolean {
  return raw.trim().toUpperCase() === NULL_SIGIL;
}

/** Heurística sobre o texto de tipo (`NUMBER(10,2)`, `integer`, `int(11)`...) retornado por getTableColumns. */
export function looksNumericType(type: string | undefined): boolean {
  const t = (type || '').toLowerCase();
  return /int|num|float|double|decimal|real/.test(t);
}

/** Problema no texto digitado numa célula, ou null. Data que não existe pararia só no banco, com um erro difícil de ler. */
export function cellEditProblem(raw: string, column: TableColumnInfo | undefined): string | null {
  if (!column || !isTemporalType(column.type) || isNullSigil(raw) || raw.trim() === '') return null;
  return isIsoUtc(raw) || parseDateText(raw) ? null : `"${raw}" não é uma data. Use DD/MM/AAAA ou DD/MM/AAAA HH:MM:SS.`;
}

/**
 * Converte o texto digitado ao editar uma célula para o valor a enviar no UPDATE/INSERT: `[NULL]` vira null, texto
 * numérico em coluna de tipo numérico vira Number, data vira `AAAA-MM-DD HH:MM:SS` (vazia é NULL), o resto fica string.
 */
export function castEditedValue(raw: string, column: TableColumnInfo | undefined): string | number | null {
  if (isNullSigil(raw)) return null;
  if (column && isTemporalType(column.type)) {
    if (raw.trim() === '') return null;
    const date = parseDateText(raw);
    return date ? `${date.day} ${date.time}${date.ms ? `.${date.ms}` : ''}` : raw;
  }
  if (column && looksNumericType(column.type) && raw.trim() !== '' && !Number.isNaN(Number(raw))) {
    return Number(raw);
  }
  return raw;
}

/** Monta os valores iniciais (vazios) do formulário de "Nova linha" a partir das colunas da tabela. */
export function buildEmptyRowDraft(columns: TableColumnInfo[]): Record<string, string> {
  const draft: Record<string, string> = {};
  for (const col of columns) {
    draft[col.name] = '';
  }
  return draft;
}

/**
 * A partir do rascunho de texto da "Nova linha", monta o objeto de valores para o INSERT,
 * descartando colunas deixadas em branco (deixa o banco aplicar o DEFAULT/NULL da coluna).
 */
export function draftToInsertValues(
  draft: Record<string, string>,
  columns: TableColumnInfo[]
): Record<string, string | number | null> {
  const columnsByName = new Map(columns.map((c) => [c.name, c]));
  const values: Record<string, string | number | null> = {};
  for (const [name, raw] of Object.entries(draft)) {
    if (raw.trim() === '') continue;
    values[name] = castEditedValue(raw, columnsByName.get(name));
  }
  return values;
}
