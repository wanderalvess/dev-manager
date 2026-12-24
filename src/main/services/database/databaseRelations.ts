import type { DatabaseConnectionConfig, DbForeignKey, DbSchemaRelations, DbTablesResult } from '../../../shared/types';
import type { DatabaseContext } from './databaseContext';
import { runner, type Run } from './databaseSchemaInfo';

type Row = Record<string, any>;
type Binds = Record<string, any>;

/** Consultas de catálogo de um banco. Todas devolvem as mesmas colunas, para um só código montar o resultado. */
interface RelationQueries {
  /** table_name, column_name: chaves primárias de uma coluna só. */
  keys: string;
  /** id, table_name, column_name, ref_schema, ref_table, ref_column, na ordem das colunas de cada chave. */
  foreignKeys: string;
  /** schema_name, table_name, row_estimate. */
  tables: string;
  /** table_name; recebe :c. */
  withColumn: string;
}

const ORACLE_SCHEMA = "SYS_CONTEXT('USERENV', 'CURRENT_SCHEMA')";
const PG_USER_SCHEMAS = "n.nspname NOT IN ('pg_catalog', 'information_schema') AND n.nspname NOT LIKE 'pg_toast%'";

const QUERIES: Record<DatabaseConnectionConfig['type'], RelationQueries> = {
  // A estimativa de linhas vai à parte: junto com as chaves, o 11g passa de 1 para 8 segundos
  oracle: {
    keys: `SELECT cc.TABLE_NAME AS table_name, MIN(cc.COLUMN_NAME) AS column_name
             FROM ALL_CONSTRAINTS c
             JOIN ALL_CONS_COLUMNS cc ON cc.OWNER = c.OWNER AND cc.CONSTRAINT_NAME = c.CONSTRAINT_NAME
            WHERE c.OWNER = ${ORACLE_SCHEMA} AND c.CONSTRAINT_TYPE = 'P'
            GROUP BY cc.TABLE_NAME
           HAVING COUNT(*) = 1`,
    foreignKeys: `SELECT c.CONSTRAINT_NAME AS id, c.TABLE_NAME AS table_name, cc.COLUMN_NAME AS column_name,
                         pc.OWNER AS ref_schema, pc.TABLE_NAME AS ref_table, pc.COLUMN_NAME AS ref_column
                    FROM ALL_CONSTRAINTS c
                    JOIN ALL_CONS_COLUMNS cc ON cc.OWNER = c.OWNER AND cc.CONSTRAINT_NAME = c.CONSTRAINT_NAME
                    JOIN ALL_CONS_COLUMNS pc ON pc.OWNER = c.R_OWNER AND pc.CONSTRAINT_NAME = c.R_CONSTRAINT_NAME AND pc.POSITION = cc.POSITION
                   WHERE c.OWNER = ${ORACLE_SCHEMA} AND c.CONSTRAINT_TYPE = 'R'
                   ORDER BY c.CONSTRAINT_NAME, cc.POSITION`,
    tables: `SELECT OWNER AS schema_name, TABLE_NAME AS table_name, NUM_ROWS AS row_estimate FROM ALL_TABLES WHERE OWNER = ${ORACLE_SCHEMA}`,
    withColumn: `SELECT TABLE_NAME AS table_name FROM ALL_TAB_COLUMNS WHERE OWNER = ${ORACLE_SCHEMA} AND COLUMN_NAME = :c ORDER BY TABLE_NAME`
  },
  postgres: {
    keys: `SELECT n.nspname || '.' || t.relname AS table_name, a.attname AS column_name
             FROM pg_constraint c
             JOIN pg_class t ON t.oid = c.conrelid
             JOIN pg_namespace n ON n.oid = t.relnamespace
             JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = c.conkey[1]
            WHERE c.contype = 'p' AND array_length(c.conkey, 1) = 1 AND ${PG_USER_SCHEMAS}`,
    foreignKeys: `SELECT c.oid AS id, n.nspname || '.' || t.relname AS table_name, a.attname AS column_name,
                         NULL AS ref_schema, rn.nspname || '.' || rt.relname AS ref_table, ra.attname AS ref_column
                    FROM pg_constraint c
                    JOIN pg_class t ON t.oid = c.conrelid
                    JOIN pg_namespace n ON n.oid = t.relnamespace
                    JOIN pg_class rt ON rt.oid = c.confrelid
                    JOIN pg_namespace rn ON rn.oid = rt.relnamespace
                   CROSS JOIN LATERAL unnest(c.conkey, c.confkey) WITH ORDINALITY AS k(col, ref_col, ord)
                    JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = k.col
                    JOIN pg_attribute ra ON ra.attrelid = c.confrelid AND ra.attnum = k.ref_col
                   WHERE c.contype = 'f' AND ${PG_USER_SCHEMAS}
                   ORDER BY c.oid, k.ord`,
    tables: `SELECT NULL AS schema_name, n.nspname || '.' || t.relname AS table_name, t.reltuples AS row_estimate
               FROM pg_class t JOIN pg_namespace n ON n.oid = t.relnamespace
              WHERE t.relkind IN ('r', 'p') AND ${PG_USER_SCHEMAS}`,
    withColumn: `SELECT n.nspname || '.' || t.relname AS table_name
                   FROM pg_attribute a
                   JOIN pg_class t ON t.oid = a.attrelid
                   JOIN pg_namespace n ON n.oid = t.relnamespace
                  WHERE a.attname = :c AND a.attnum > 0 AND NOT a.attisdropped AND t.relkind IN ('r', 'p') AND ${PG_USER_SCHEMAS}
                  ORDER BY 1`
  },
  mysql: {
    keys: `SELECT TABLE_NAME AS table_name, MIN(COLUMN_NAME) AS column_name
             FROM information_schema.KEY_COLUMN_USAGE
            WHERE TABLE_SCHEMA = DATABASE() AND CONSTRAINT_NAME = 'PRIMARY'
            GROUP BY TABLE_NAME
           HAVING COUNT(*) = 1`,
    foreignKeys: `SELECT CONSTRAINT_NAME AS id, TABLE_NAME AS table_name, COLUMN_NAME AS column_name,
                         REFERENCED_TABLE_SCHEMA AS ref_schema, REFERENCED_TABLE_NAME AS ref_table, REFERENCED_COLUMN_NAME AS ref_column
                    FROM information_schema.KEY_COLUMN_USAGE
                   WHERE TABLE_SCHEMA = DATABASE() AND REFERENCED_TABLE_NAME IS NOT NULL
                   ORDER BY TABLE_NAME, CONSTRAINT_NAME, ORDINAL_POSITION`,
    tables: `SELECT TABLE_SCHEMA AS schema_name, TABLE_NAME AS table_name, TABLE_ROWS AS row_estimate
               FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_TYPE = 'BASE TABLE'`,
    withColumn: `SELECT TABLE_NAME AS table_name FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND COLUMN_NAME = :c ORDER BY TABLE_NAME`
  }
};

/** O Oracle devolve os nomes das colunas em maiúsculas; os outros, como foram escritos. */
const lowerKeys = (row: Row): Row => Object.fromEntries(Object.entries(row).map(([k, v]) => [k.toLowerCase(), v]));

async function read(run: Run, sql: string, binds?: Binds): Promise<Row[]> {
  return (await run(sql, binds)).map(lowerKeys);
}

function groupForeignKeys(rows: Row[], schema: string | undefined): DbForeignKey[] {
  const byId = new Map<string, DbForeignKey>();
  for (const r of rows) {
    const table = String(r.table_name);
    const id = `${table}|${r.id}`;
    let fk = byId.get(id);
    if (!fk) {
      const isOtherSchema = r.ref_schema && schema && String(r.ref_schema) !== schema;
      fk = { name: String(r.id), table, columns: [], refTable: isOtherSchema ? `${r.ref_schema}.${r.ref_table}` : String(r.ref_table), refColumns: [] };
      byId.set(id, fk);
    }
    fk.columns.push(String(r.column_name));
    fk.refColumns.push(String(r.ref_column));
  }
  return [...byId.values()];
}

/** Tabela que o PostgreSQL nunca analisou vem com -1; as outras, sem estatística, com NULL. */
function rowEstimate(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  const n = Math.round(Number(value));
  return Number.isFinite(n) && n >= 0 ? n : null;
}

/** Chaves do schema inteiro, numa leitura só. A tela guarda o resultado enquanto o aplicativo está aberto. */
export async function getSchemaRelations(ctx: DatabaseContext, config: DatabaseConnectionConfig): Promise<DbSchemaRelations> {
  const resolved = ctx.resolveConnectionConfig(config);
  const queries = QUERIES[resolved.type];
  try {
    if (!queries) throw new Error(`Tipo de banco '${resolved.type}' não suportado.`);
    const run = runner(ctx, resolved);
    const [keyRows, fkRows, tableRows] = await Promise.all([read(run, queries.keys), read(run, queries.foreignKeys), read(run, queries.tables)]);
    const schema = tableRows[0]?.schema_name ? String(tableRows[0].schema_name) : undefined;
    return {
      success: true,
      schema,
      keys: keyRows.map((r) => ({ table: String(r.table_name), column: String(r.column_name) })),
      foreignKeys: groupForeignKeys(fkRows, schema),
      rowEstimates: Object.fromEntries(tableRows.map((r) => [String(r.table_name), rowEstimate(r.row_estimate)]))
    };
  } catch (err) {
    return { success: false, error: await ctx.formatErrorMessage(err, resolved), keys: [], foreignKeys: [], rowEstimates: {} };
  }
}

/** Tabelas (e views, no Oracle e no MySQL) que têm uma coluna com exatamente este nome. */
export async function listTablesWithColumn(ctx: DatabaseContext, config: DatabaseConnectionConfig, column: string): Promise<DbTablesResult> {
  const resolved = ctx.resolveConnectionConfig(config);
  const queries = QUERIES[resolved.type];
  try {
    if (!queries) throw new Error(`Tipo de banco '${resolved.type}' não suportado.`);
    const rows = await read(runner(ctx, resolved), queries.withColumn, { c: column });
    return { tables: rows.map((r) => String(r.table_name)) };
  } catch (err) {
    return { tables: [], error: await ctx.formatErrorMessage(err, resolved) };
  }
}
