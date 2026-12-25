import type { DbCompareSideName } from '../../../shared/databaseCompareTypes';
import type { DbStructurePart, DbStructureRequest, DbStructureResult } from '../../../shared/databaseStructureTypes';
import { normalizeColumnDefault } from '../../../shared/columnDefault';
import { queryTimeoutSeconds } from '../../../shared/dbQueryTimeout';
import type { DatabaseConnectionConfig } from '../../../shared/types';
import { withOwnConnection } from './databaseConnection';
import type { DatabaseContext } from './databaseContext';

type Row = Record<string, any>;
type Signatures = Map<string, string>;

/** Schema de ERP: 10 mil tabelas, e dezenas de milhares de colunas com valor padrão. */
const MAX_CATALOG_ROWS = 300_000;

/** Com o catálogo fora da memória do banco, uma leitura que leva 3 s passou de 100 s: os 60 s do editor não bastam. */
const MIN_CATALOG_TIMEOUT_SECONDS = 300;

/** Tabelas que o próprio Oracle cria (lixeira, log de view materializada, índice de texto, Data Pump). */
const ORACLE_INTERNAL = /^(BIN\$|MLOG\$_|RUPD\$_|DR\$|SYS_IOT_OVER_|SYS_EXPORT_|SYS_IMPORT_|AQ\$)/;

interface StructureQueries {
  /** table_name. */
  tables: string;
  /** table_name, sig: uma linha por tabela. O texto resumido tem de bater com o que `diffStructure` mostra. */
  columns: string;
  primaryKey: string;
  indexes: string;
  /** table_name, column_name, default_value. Só no Oracle: lá o valor padrão é LONG, que o banco não resume. */
  defaults?: string;
}

/**
 * Mantém o plano da primeira execução. Sem isto o Oracle replaneja a segunda com a contagem da primeira, junta o catálogo
 * em disco temporário, e a leitura de segundos passa a minutos.
 */
const ORACLE_KEEP_PLAN = "/*+ OPT_PARAM('_optimizer_use_feedback' 'false') */";

const PG_USER_SCHEMAS = "n.nspname NOT IN ('pg_catalog', 'information_schema') AND n.nspname NOT LIKE 'pg_toast%'";
const PG_TABLE = "n.nspname || '.' || t.relname";

/**
 * Uma assinatura por tabela, calculada no banco: num schema de 10 mil tabelas, trazer coluna por coluna passaria de 300 mil
 * linhas por lado. O detalhe de cada tabela é lido depois, só da que a pessoa abre.
 */
const QUERIES: Record<DatabaseConnectionConfig['type'], StructureQueries> = {
  oracle: {
    tables: 'SELECT TABLE_NAME AS table_name FROM USER_TABLES',
    columns: `SELECT ${ORACLE_KEEP_PLAN} TABLE_NAME AS table_name,
                     SUM(ORA_HASH(COLUMN_NAME || '|' || DATA_TYPE || '|' || CASE WHEN DATA_TYPE = 'RAW' THEN DATA_LENGTH ELSE CHAR_LENGTH END || '|' ||
                         CHAR_USED || '|' || DATA_PRECISION || '|' || DATA_SCALE || '|' || NULLABLE)) AS sig
                FROM USER_TAB_COLUMNS GROUP BY TABLE_NAME`,
    primaryKey: `SELECT ${ORACLE_KEEP_PLAN} c.TABLE_NAME AS table_name, SUM(ORA_HASH(cc.POSITION || '|' || cc.COLUMN_NAME)) AS sig
                   FROM USER_CONSTRAINTS c
                   JOIN USER_CONS_COLUMNS cc ON cc.OWNER = c.OWNER AND cc.CONSTRAINT_NAME = c.CONSTRAINT_NAME
                  WHERE c.CONSTRAINT_TYPE = 'P' GROUP BY c.TABLE_NAME`,
    // Coluna SYS_NC é a expressão de um índice por função: o nome muda de banco para banco
    indexes: `SELECT ${ORACLE_KEEP_PLAN} x.TABLE_NAME AS table_name, SUM(ORA_HASH(x.UNIQUENESS || '|' || x.INDEX_TYPE || '|' || x.COLS || '|' || x.SIG)) AS sig
                FROM (SELECT i.TABLE_NAME, i.INDEX_NAME, i.UNIQUENESS, i.INDEX_TYPE, COUNT(*) AS COLS,
                             SUM(ORA_HASH(ic.COLUMN_POSITION || '|' || CASE WHEN ic.COLUMN_NAME LIKE 'SYS!_NC%' ESCAPE '!' THEN '?' ELSE ic.COLUMN_NAME END || '|' || ic.DESCEND)) AS SIG
                        FROM USER_INDEXES i
                        JOIN USER_IND_COLUMNS ic ON ic.INDEX_NAME = i.INDEX_NAME
                       GROUP BY i.TABLE_NAME, i.INDEX_NAME, i.UNIQUENESS, i.INDEX_TYPE) x
               GROUP BY x.TABLE_NAME`,
    defaults: `SELECT ${ORACLE_KEEP_PLAN} TABLE_NAME AS table_name, COLUMN_NAME AS column_name, DATA_DEFAULT AS default_value
                 FROM USER_TAB_COLUMNS WHERE DEFAULT_LENGTH IS NOT NULL`
  },
  postgres: {
    tables: `SELECT ${PG_TABLE} AS table_name FROM pg_class t JOIN pg_namespace n ON n.oid = t.relnamespace WHERE t.relkind IN ('r', 'p') AND ${PG_USER_SCHEMAS}`,
    columns: `SELECT ${PG_TABLE} AS table_name,
                     md5(string_agg(concat_ws('|', a.attname, format_type(a.atttypid, a.atttypmod), a.attnotnull, pg_get_expr(d.adbin, d.adrelid)), ',' ORDER BY a.attname)) AS sig
                FROM pg_class t
                JOIN pg_namespace n ON n.oid = t.relnamespace
                JOIN pg_attribute a ON a.attrelid = t.oid AND a.attnum > 0 AND NOT a.attisdropped
                LEFT JOIN pg_attrdef d ON d.adrelid = a.attrelid AND d.adnum = a.attnum
               WHERE t.relkind IN ('r', 'p') AND ${PG_USER_SCHEMAS} GROUP BY 1`,
    primaryKey: `SELECT ${PG_TABLE} AS table_name, md5(string_agg(a.attname, ',' ORDER BY k.ord)) AS sig
                   FROM pg_constraint c
                   JOIN pg_class t ON t.oid = c.conrelid
                   JOIN pg_namespace n ON n.oid = t.relnamespace
                  CROSS JOIN LATERAL unnest(c.conkey) WITH ORDINALITY AS k(col, ord)
                   JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = k.col
                  WHERE c.contype = 'p' AND ${PG_USER_SCHEMAS} GROUP BY 1`,
    indexes: `SELECT x.table_name, md5(string_agg(x.def, ',' ORDER BY x.def)) AS sig
                FROM (SELECT ${PG_TABLE} AS table_name, CAST(ix.indisunique AS text) || substring(pg_get_indexdef(ix.indexrelid) from ' USING .*$') AS def
                        FROM pg_index ix
                        JOIN pg_class t ON t.oid = ix.indrelid
                        JOIN pg_namespace n ON n.oid = t.relnamespace
                       WHERE NOT ix.indisprimary AND ${PG_USER_SCHEMAS}) x
               GROUP BY x.table_name`
  },
  mysql: {
    tables: "SELECT TABLE_NAME AS table_name FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_TYPE = 'BASE TABLE'",
    columns: `SELECT TABLE_NAME AS table_name, SUM(CRC32(CONCAT_WS('|', COLUMN_NAME, COLUMN_TYPE, IS_NULLABLE, NULLIF(TRIM(COLUMN_DEFAULT), '')))) AS sig
                FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() GROUP BY TABLE_NAME`,
    primaryKey: `SELECT TABLE_NAME AS table_name, SUM(CRC32(CONCAT_WS('|', SEQ_IN_INDEX, COLUMN_NAME))) AS sig
                   FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND INDEX_NAME = 'PRIMARY' GROUP BY TABLE_NAME`,
    indexes: `SELECT x.table_name, SUM(CRC32(CONCAT_WS('|', x.non_unique_index, x.index_type, x.sig))) AS sig
                FROM (SELECT TABLE_NAME AS table_name, INDEX_NAME AS index_name, MAX(NON_UNIQUE) AS non_unique_index, MAX(INDEX_TYPE) AS index_type,
                             SUM(CRC32(CONCAT_WS('|', SEQ_IN_INDEX, COLUMN_NAME))) AS sig
                        FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND INDEX_NAME <> 'PRIMARY'
                       GROUP BY TABLE_NAME, INDEX_NAME) x
               GROUP BY x.table_name`
  }
};

/** O Oracle devolve os nomes das colunas em maiúsculas; os outros, como foram escritos. */
const lowerKeys = (row: Row): Row => Object.fromEntries(Object.entries(row).map(([k, v]) => [k.toLowerCase(), v]));

async function read(ctx: DatabaseContext, config: DatabaseConnectionConfig, sql: string): Promise<Row[]> {
  const res = await ctx.executeQuery(config, sql, MAX_CATALOG_ROWS);
  if (!res.success) throw new Error(res.error || 'Falha ao consultar o catálogo do banco.');
  if (res.truncated) throw new Error(`O catálogo passa de ${MAX_CATALOG_ROWS.toLocaleString('pt-BR')} linhas.`);
  return (res.rows ?? []).map(lowerKeys);
}

const toSignatures = (rows: Row[]): Signatures => new Map(rows.map((r) => [String(r.table_name), String(r.sig)]));

/** Valores padrão por tabela, em ordem de coluna para a leitura dos dois bancos dar o mesmo texto. */
function defaultSignatures(rows: Row[]): Signatures {
  const byTable = new Map<string, string[]>();
  for (const r of rows) {
    const value = normalizeColumnDefault(r.default_value);
    if (value === undefined) continue;
    const table = String(r.table_name);
    const line = `${r.column_name}=${value}`;
    const list = byTable.get(table);
    if (list) list.push(line);
    else byTable.set(table, [line]);
  }
  return new Map([...byTable].map(([table, lines]) => [table, lines.sort().join('\n')]));
}

interface SideStructure {
  tables: Set<string>;
  parts: Partial<Record<DbStructurePart, Signatures>>;
  failures: Array<{ part: DbStructurePart; error: string }>;
}

async function readSide(ctx: DatabaseContext, config: DatabaseConnectionConfig): Promise<SideStructure> {
  const queries = QUERIES[config.type];
  const message = (err: unknown) => (err instanceof Error ? err.message : String(err));
  // Sem a lista de tabelas e as colunas não há comparação: a falha das duas sobe
  const [tables, columns] = await Promise.all([read(ctx, config, queries.tables), read(ctx, config, queries.columns)]);
  const side: SideStructure = {
    tables: new Set(tables.map((r) => String(r.table_name)).filter((t) => config.type !== 'oracle' || !ORACLE_INTERNAL.test(t))),
    parts: { columns: toSignatures(columns) },
    failures: []
  };
  const optional: Array<[DbStructurePart, string | undefined, (rows: Row[]) => Signatures]> = [
    ['primaryKey', queries.primaryKey, toSignatures],
    ['indexes', queries.indexes, toSignatures],
    ['defaults', queries.defaults, defaultSignatures]
  ];
  await Promise.all(
    optional.map(async ([part, sql, parse]) => {
      if (!sql) return;
      try {
        side.parts[part] = parse(await read(ctx, config, sql));
      } catch (err) {
        side.failures.push({ part, error: message(err) });
      }
    })
  );
  return side;
}

const PARTS: DbStructurePart[] = ['columns', 'defaults', 'primaryKey', 'indexes'];

/** Diz quais tabelas mudam entre duas conexões do mesmo tipo de banco. Só lê o catálogo dos dois. */
export async function compareStructure(ctx: DatabaseContext, request: DbStructureRequest): Promise<DbStructureResult> {
  const started = Date.now();
  const empty = { equal: 0, different: [], onlySource: [], onlyTarget: [], skipped: [] };
  const fail = (error: string, side?: DbCompareSideName): DbStructureResult => ({ success: false, error, side, executionTimeMs: Date.now() - started, ...empty });

  const patient = (config: DatabaseConnectionConfig): DatabaseConnectionConfig => {
    const resolved = ctx.resolveConnectionConfig(config);
    return { ...resolved, queryTimeoutSeconds: Math.max(queryTimeoutSeconds(resolved), MIN_CATALOG_TIMEOUT_SECONDS) };
  };
  const configs = { source: patient(request.source), target: patient(request.target) };
  if (!QUERIES[configs.source.type]) return fail(`Tipo de banco '${configs.source.type}' não suportado.`);
  if (configs.source.type !== configs.target.type) return fail('Só dá para comparar a estrutura de bancos do mesmo tipo.');

  // Conexão própria: são minutos de leitura, e a compartilhada atende as outras telas uma por vez
  const [source, target] = await withOwnConnection('structure', () => Promise.allSettled([readSide(ctx, configs.source), readSide(ctx, configs.target)]));
  if (source.status === 'rejected') return fail(await ctx.formatErrorMessage(source.reason, configs.source), 'source');
  if (target.status === 'rejected') return fail(await ctx.formatErrorMessage(target.reason, configs.target), 'target');

  const a = source.value;
  const b = target.value;
  const skipped = [...a.failures.map((f) => ({ ...f, side: 'source' as const })), ...b.failures.map((f) => ({ ...f, side: 'target' as const }))];
  const comparable = PARTS.filter((part) => a.parts[part] && b.parts[part]);
  const common = [...a.tables].filter((t) => b.tables.has(t)).sort();
  const different = common
    .map((table) => ({ table, parts: comparable.filter((part) => (a.parts[part]?.get(table) ?? '') !== (b.parts[part]?.get(table) ?? '')) }))
    .filter((d) => d.parts.length > 0);

  return {
    success: true,
    executionTimeMs: Date.now() - started,
    equal: common.length - different.length,
    different,
    onlySource: [...a.tables].filter((t) => !b.tables.has(t)).sort(),
    onlyTarget: [...b.tables].filter((t) => !a.tables.has(t)).sort(),
    skipped
  };
}
