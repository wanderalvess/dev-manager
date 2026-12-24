import type {
  DbCompareFailure,
  DbCompareFilter,
  DbCompareRequest,
  DbCompareResult,
  DbCompareSideName
} from '../../../shared/databaseCompareTypes';
import type { DatabaseConnectionConfig, QueryResult, TableColumnInfo } from '../../../shared/types';
import { quoteIdentifier, quoteTableName } from '../../../shared/sqlIdentifierUtils';
import { columnFamily, isIsoUtc, parseDateText, toSqlLiteral, type LiteralContext } from '../../../shared/sqlLiteral';
import type { SqlDialect } from '../../../shared/sqlStatementUtils';
import type { DatabaseContext } from './databaseContext';
import { getTableColumns } from './databaseMetadata';
import { canonicalNumber, compareRows } from './compareRows';

/** Por lado. As linhas ficam na memória até o fim: 2 milhões de valores em cada um ocuparam uns 600 MB ao medir. */
export const MAX_COMPARE_ROWS = 50_000;
export const MAX_COMPARE_VALUES = 2_000_000;

const SIDE_LABEL: Record<DbCompareSideName, string> = { source: 'na origem', target: 'no destino' };
const SIDES: DbCompareSideName[] = ['source', 'target'];
/** Tipos que o driver entrega como um texto fixo (`[LOB Stream]`): dois valores diferentes pareceriam iguais. */
const NOT_COMPARABLE = /^(undefined|xmltype|anydata|sdo_|bfile|nclob|bit\b)/i;

class CompareError extends Error {
  constructor(readonly reason: DbCompareFailure, message: string, readonly side?: DbCompareSideName) {
    super(message);
  }
}

/** Avisa a fachada de cada leitura de dados, para a auditoria. */
export type OnCompareRead = (config: DatabaseConnectionConfig, result: QueryResult, sql: string) => void;

const isComparable = (c: TableColumnInfo): boolean => columnFamily(c.type) !== 'binary' && !NOT_COMPARABLE.test(c.type);

/** O driver entrega número como `double`, de uns 15 dígitos: acima disso, dois valores diferentes chegariam iguais. Esses vêm como texto. */
function isLongNumber({ type }: TableColumnInfo, dialect: SqlDialect): boolean {
  if (dialect !== 'oracle' || !/^(number|float)/i.test(type)) return false;
  const precision = Number(/\((\d+)/.exec(type)?.[1] ?? 0);
  return precision === 0 || precision > 15;
}

function selectExpression(info: TableColumnInfo, dialect: SqlDialect): string {
  const column = quoteIdentifier(info.name, dialect);
  if (isLongNumber(info, dialect)) {
    return `TO_CHAR(${column}, 'TM9', 'NLS_NUMERIC_CHARACTERS=''.,''') AS ${column}`;
  }
  if (dialect === 'mysql' && /^bigint/i.test(info.type)) return `CAST(${column} AS CHAR) AS ${column}`;
  return column;
}

function literal(value: string, column: TableColumnInfo, ctx: LiteralContext): string {
  const family = columnFamily(column.type);
  if (family === 'number' && !/^\s*-?\d+([.,]\d+)?\s*$/.test(value)) {
    throw new CompareError('invalid', `"${value}" não é um número, e ${column.name} é uma coluna numérica.`);
  }
  if (['date', 'timestamp', 'timestamptz'].includes(family) && !isIsoUtc(value) && !parseDateText(value)) {
    throw new CompareError('invalid', `"${value}" não é uma data. Em ${column.name}, use DD/MM/AAAA, com hora opcional.`);
  }
  return toSqlLiteral(value, column.type, ctx);
}

function filterCondition({ column, operator, value }: DbCompareFilter, info: TableColumnInfo, ctx: LiteralContext): string {
  const name = quoteIdentifier(column, ctx.dialect);
  if (operator === 'contains') {
    if (columnFamily(info.type) !== 'text') throw new CompareError('invalid', `"Contém" só vale para coluna de texto, e ${column} não é.`);
    // `_` e `%` são texto aqui, e não curinga: nome de parâmetro do WinThor é cheio de `_`
    const text = value.replace(/[!%_]/g, '!$&');
    return `UPPER(${name}) LIKE UPPER(${toSqlLiteral(`%${text}%`, info.type, ctx)}) ESCAPE '!'`;
  }
  if (!['=', '>=', '<='].includes(operator)) throw new CompareError('invalid', 'Condição desconhecida no filtro.');
  return `${name} ${operator} ${literal(value, info, ctx)}`;
}

async function readColumns(ctx: DatabaseContext, config: DatabaseConnectionConfig, table: string, side: DbCompareSideName): Promise<TableColumnInfo[]> {
  const { columns, error } = await getTableColumns(ctx, config, table);
  if (error) throw new CompareError('read-failed', error, side);
  if (columns.length === 0) {
    throw new CompareError('table-missing', `${table} não existe ${SIDE_LABEL[side]}, ou o usuário da conexão não a enxerga.`, side);
  }
  return columns;
}

/** O lado que não fixou uma coluna usa o valor do outro: preencher só a origem compara a mesma filial nos dois. */
function mirrorFixed(request: DbCompareRequest): Record<DbCompareSideName, Record<string, string | null>> {
  const source = request.source.fixed ?? {};
  const target = request.target.fixed ?? {};
  return { source: { ...target, ...source }, target: { ...source, ...target } };
}

const filled = (row: Record<string, unknown>, keep: string[]) =>
  Object.fromEntries(Object.entries(row).filter(([name, value]) => value !== null || keep.includes(name)));

/** Lê a mesma tabela nos dois lados e devolve só o que muda. Nunca grava e nunca compara um pedaço da tabela. */
export async function compareTables(ctx: DatabaseContext, request: DbCompareRequest, onRead?: OnCompareRead): Promise<DbCompareResult> {
  const startedAt = Date.now();
  const result: DbCompareResult = {
    success: false, executionTimeMs: 0, columns: [], keyColumns: [], matchColumns: [], onlyInSource: [], onlyInTarget: [], skipped: [],
    equal: 0, different: [], onlySource: [], onlyTarget: []
  };
  try {
    const configs = { source: ctx.resolveConnectionConfig(request.source.connection), target: ctx.resolveConnectionConfig(request.target.connection) };
    const dialect = configs.source.type;
    if (dialect !== configs.target.type) throw new CompareError('invalid', 'Só dá para comparar bancos do mesmo tipo.');
    // As datas são lidas e escritas neste mesmo processo: o fuso é um só
    const literals: LiteralContext = { dialect, convertIsoDates: true };

    const [sourceColumns, targetColumns] = await Promise.all(SIDES.map((side) => readColumns(ctx, configs[side], request.table, side)));
    const inTarget = new Map(targetColumns.map((c) => [c.name, c]));
    const inSource = new Set(sourceColumns.map((c) => c.name));
    const common = sourceColumns.filter((c) => inTarget.has(c.name));
    result.onlyInSource = sourceColumns.filter((c) => !inTarget.has(c.name)).map((c) => c.name);
    result.onlyInTarget = targetColumns.filter((c) => !inSource.has(c.name)).map((c) => c.name);
    result.columns = common.filter((c) => isComparable(c) && isComparable(inTarget.get(c.name)!));
    const byName = new Map(result.columns.map((c) => [c.name, c]));
    result.skipped = common.filter((c) => !byName.has(c.name)).map((c) => c.name);

    const known = (name: string): TableColumnInfo => {
      const column = byName.get(name);
      if (!column) throw new CompareError('invalid', `A coluna ${name} não existe nos dois lados ou não pode ser comparada.`);
      return column;
    };
    const chosen = request.keyColumns?.length ? request.keyColumns : sourceColumns.filter((c) => c.isPrimaryKey).map((c) => c.name);
    if (chosen.length === 0 || (!request.keyColumns?.length && chosen.some((name) => !byName.has(name)))) {
      throw new CompareError('needs-key', `${request.table} não tem uma chave primária que sirva para casar as linhas. Escolha as colunas que identificam cada uma.`);
    }
    result.keyColumns = chosen.map((name) => known(name).name);

    const fixed = mirrorFixed(request);
    const fixedNames = Object.keys(fixed.source);
    const outside = fixedNames.find((name) => !chosen.includes(name));
    if (outside) throw new CompareError('invalid', `${outside} não faz parte da chave. Use um filtro.`);
    result.matchColumns = chosen.filter((name) => !fixedNames.includes(name));
    const sameValues = fixedNames.every((name) => fixed.source[name] === fixed.target[name]);
    if (configs.source.id === configs.target.id && sameValues) {
      throw new CompareError('invalid', 'Origem e destino são a mesma coisa. Troque a conexão ou o valor de uma coluna da chave.');
    }

    const shared = (request.filters ?? []).map((f) => filterCondition(f, known(f.column), literals));
    const from = (side: DbCompareSideName, extra: string[] = []): string => {
      const own = fixedNames.map((name) => {
        const value = fixed[side][name];
        return value === null ? `${quoteIdentifier(name, dialect)} IS NULL` : `${quoteIdentifier(name, dialect)} = ${literal(value, known(name), literals)}`;
      });
      const where = [...own, ...shared, ...extra];
      return `FROM ${quoteTableName(request.table, dialect)}${where.length > 0 ? ` WHERE ${where.join(' AND ')}` : ''}`;
    };
    const read = async (side: DbCompareSideName, sql: string, maxRows: number): Promise<QueryResult> => {
      const answer = await ctx.executeQuery(configs[side], sql, maxRows);
      if (!answer.success) throw new CompareError('read-failed', answer.error || 'Falha ao ler a tabela.', side);
      return answer;
    };

    // Conta antes de ler, e só até o limite: numa tabela de milhões de linhas a resposta vem logo
    const maxRows = Math.min(MAX_COMPARE_ROWS, Math.floor(MAX_COMPARE_VALUES / result.columns.length));
    const tooMany = (side: DbCompareSideName) =>
      new CompareError(
        'too-many-rows',
        `A tabela ${SIDE_LABEL[side]} passa de ${maxRows.toLocaleString('pt-BR')} linhas, o limite para uma tabela de ${result.columns.length} colunas. Use um filtro para comparar uma parte por vez.`,
        side
      );
    await Promise.all(
      SIDES.map(async (side) => {
        const inner = dialect === 'oracle' ? from(side, [`ROWNUM <= ${maxRows + 1}`]) : `${from(side)} LIMIT ${maxRows + 1}`;
        const { rows } = await read(side, `SELECT COUNT(*) AS QT FROM (SELECT 1 AS X ${inner}) Q`, 1);
        if (Number(Object.values(rows[0] ?? {})[0] ?? 0) > maxRows) throw tooMany(side);
      })
    );

    // O TO_CHAR devolve `.5`, que não vale como literal numérico em toda configuração do banco
    const longNumbers = result.columns.filter((c) => isLongNumber(c, dialect)).map((c) => c.name);
    const list = result.columns.map((c) => selectExpression(c, dialect)).join(', ');
    const [source, target] = await Promise.all(
      SIDES.map(async (side) => {
        const sql = `SELECT ${list} ${from(side)}`;
        const answer = await read(side, sql, maxRows);
        onRead?.(configs[side], answer, `SELECT * ${from(side)}`);
        if (answer.truncated) throw tooMany(side);
        for (const row of answer.rows) for (const name of longNumbers) if (typeof row[name] === 'string') row[name] = canonicalNumber(row[name]);
        return answer.rows;
      })
    );

    const compared = compareRows({ source, target, matchColumns: result.matchColumns, columns: result.columns.filter((c) => !fixedNames.includes(c.name)) });
    if (compared.duplicate) {
      const { side, keys, example } = compared.duplicate;
      const where = result.matchColumns.map((name, i) => `${name} = ${example[i] ?? '[NULL]'}`).join(', ') || 'os valores informados';
      throw new CompareError(
        'duplicate-key',
        `Não dá para casar as linhas: ${SIDE_LABEL[side]}, ${keys === 1 ? 'uma chave se repete' : `${keys.toLocaleString('pt-BR')} chaves se repetem`}. Exemplo: ${where}. Escolha mais colunas para identificar cada linha.`,
        side
      );
    }
    return {
      ...result,
      success: true,
      equal: compared.equal,
      different: compared.different,
      onlySource: compared.onlySource.map((row) => filled(row, result.keyColumns)),
      onlyTarget: compared.onlyTarget.map((row) => Object.fromEntries(result.matchColumns.map((c) => [c, row[c] ?? null]))),
      pair: result.matchColumns.length === 0 ? { source: source[0] ?? null, target: target[0] ?? null } : undefined,
      executionTimeMs: Date.now() - startedAt
    };
  } catch (err) {
    const known = err instanceof CompareError ? err : null;
    const error = known?.message ?? (err instanceof Error ? err.message : String(err));
    return { ...result, success: false, error, reason: known?.reason ?? 'read-failed', side: known?.side, executionTimeMs: Date.now() - startedAt };
  }
}
