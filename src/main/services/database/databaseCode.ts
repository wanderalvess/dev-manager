import type { DatabaseConnectionConfig, DbObjectType, QueryResult } from '../../../shared/types';
import { matchingLines } from '../../../shared/codeSearch';
import type { SqlDialect } from '../../../shared/sqlStatementUtils';
import type {
  DbCodeMatch,
  DbCodeSearchRequest,
  DbCodeSearchResult,
  DbCompileError,
  DbInvalidObject,
  DbInvalidObjectsResult,
  DbObjectRef,
  DbRecompileResult
} from '../../../shared/databaseCodeTypes';
import type { DatabaseContext } from './databaseContext';
import { runner, type Run } from './databaseSchemaInfo';

/** Linhas trazidas por busca. Um texto que passa disso é comum demais para alguém ler o resultado. */
export const MAX_CODE_LINES = 5000;
export const MIN_SEARCH_CHARS = 2;

/** `%` e `_` digitados valem como texto: nome de objeto do WinThor é cheio de `_`. */
const likeTerm = (text: string, dialect: SqlDialect): string => {
  const like = `%${text.replace(/[!%_]/g, '!$&')}%`;
  // No MySQL a barra invertida escapa o caractere seguinte: solta, deixaria uma aspa fechar o texto antes da hora
  return dialect === 'mysql' ? like.replace(/\\/g, '\\\\') : like;
};

const PG_SYSTEM = "('pg_catalog', 'information_schema')";

/** Bancos que guardam o corpo inteiro numa coluna: o filtro é do banco, e as linhas são separadas aqui. */
const DEFINITIONS_SQL = {
  postgres: `
    SELECT n.nspname || '.' || p.proname AS name, 'FUNCTION' AS type, p.prosrc AS code
      FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname NOT IN ${PG_SYSTEM} AND UPPER(p.prosrc) LIKE UPPER(CAST(:t AS text)) ESCAPE '!'
    UNION ALL
    SELECT schemaname || '.' || viewname, 'VIEW', definition
      FROM pg_views
     WHERE schemaname NOT IN ${PG_SYSTEM} AND UPPER(definition) LIKE UPPER(CAST(:t AS text)) ESCAPE '!'
    UNION ALL
    SELECT schemaname || '.' || matviewname, 'MATERIALIZED VIEW', definition
      FROM pg_matviews
     WHERE UPPER(definition) LIKE UPPER(CAST(:t AS text)) ESCAPE '!'
     ORDER BY 1`,
  mysql: `
    SELECT ROUTINE_NAME AS name, ROUTINE_TYPE AS type, ROUTINE_DEFINITION AS code
      FROM information_schema.ROUTINES
     WHERE ROUTINE_SCHEMA = DATABASE() AND UPPER(ROUTINE_DEFINITION) LIKE UPPER(:t) ESCAPE '!'
    UNION ALL
    SELECT TRIGGER_NAME, 'TRIGGER', ACTION_STATEMENT
      FROM information_schema.TRIGGERS
     WHERE TRIGGER_SCHEMA = DATABASE() AND UPPER(ACTION_STATEMENT) LIKE UPPER(:t) ESCAPE '!'
    UNION ALL
    SELECT TABLE_NAME, 'VIEW', VIEW_DEFINITION
      FROM information_schema.VIEWS
     WHERE TABLE_SCHEMA = DATABASE() AND UPPER(VIEW_DEFINITION) LIKE UPPER(:t) ESCAPE '!'
     ORDER BY 1`
};

const refKey = (ref: DbObjectRef): string => `${ref.type} ${ref.name}`;

function group(rows: Array<DbObjectRef & { lines: DbCodeMatch['lines'] }>): DbCodeMatch[] {
  const objects = new Map<string, DbCodeMatch>();
  for (const { name, type, lines } of rows) {
    if (lines.length === 0) continue;
    const found = objects.get(refKey({ name, type }));
    if (found) found.lines.push(...lines);
    else objects.set(refKey({ name, type }), { name, type, lines: [...lines] });
  }
  return [...objects.values()].sort((a, b) => a.name.localeCompare(b.name) || a.type.localeCompare(b.type));
}

async function searchOracle(ctx: DatabaseContext, config: DatabaseConnectionConfig, run: Run, request: DbCodeSearchRequest) {
  const source = await ctx.executeQuery(
    config,
    `SELECT TYPE, NAME, LINE, TEXT FROM USER_SOURCE WHERE UPPER(TEXT) LIKE UPPER(:t) ESCAPE '!' ORDER BY NAME, TYPE, LINE`,
    MAX_CODE_LINES,
    { t: likeTerm(request.text, 'oracle') }
  );
  if (!source.success) throw new Error(source.error || 'Falha ao ler o código dos objetos.');
  // O texto da view é LONG, que não aceita LIKE: vem inteiro e é filtrado aqui
  const views = await run('SELECT VIEW_NAME, TEXT FROM USER_VIEWS');
  const wrapped = await run(`SELECT COUNT(*) AS N FROM USER_SOURCE WHERE LINE = 1 AND REGEXP_LIKE(TEXT, '\\swrapped', 'i')`);
  return {
    objects: group([
      ...source.rows.map((r) => ({ name: String(r.NAME), type: String(r.TYPE) as DbObjectType, lines: matchingLines(String(r.TEXT ?? '').trimEnd(), request, Number(r.LINE)) })),
      ...views.map((r) => ({ name: String(r.VIEW_NAME), type: 'VIEW' as const, lines: matchingLines(String(r.TEXT ?? ''), request) }))
    ]),
    truncated: !!source.truncated,
    wrapped: Number(wrapped[0]?.N ?? 0)
  };
}

/** Procura um texto no código dos objetos do schema: procedures, functions, packages, triggers, types e views. */
export async function searchCode(ctx: DatabaseContext, config: DatabaseConnectionConfig, request: DbCodeSearchRequest): Promise<DbCodeSearchResult> {
  const startTime = Date.now();
  const resolved = ctx.resolveConnectionConfig(config);
  const fail = (error: string): DbCodeSearchResult => ({
    success: false, error, objects: [], totalLines: 0, truncated: false, wrapped: 0, executionTimeMs: Date.now() - startTime
  });
  const text = String(request?.text ?? '').trim();
  if (text.length < MIN_SEARCH_CHARS) return fail(`Digite ao menos ${MIN_SEARCH_CHARS} caracteres para procurar.`);

  try {
    const term = { text, wholeWord: !!request.wholeWord };
    const run = runner(ctx, resolved);
    let found: Pick<DbCodeSearchResult, 'objects' | 'truncated' | 'wrapped'>;
    if (resolved.type === 'oracle') {
      found = await searchOracle(ctx, resolved, run, term);
    } else {
      const rows = await run(DEFINITIONS_SQL[resolved.type], { t: likeTerm(text, resolved.type) });
      found = {
        objects: group(rows.map((r) => ({ name: String(r.name), type: String(r.type).toUpperCase() as DbObjectType, lines: matchingLines(String(r.code ?? ''), term) }))),
        truncated: false,
        wrapped: 0
      };
    }
    return { success: true, ...found, totalLines: found.objects.reduce((n, o) => n + o.lines.length, 0), executionTimeMs: Date.now() - startTime };
  } catch (err) {
    return fail(await ctx.formatErrorMessage(err, resolved));
  }
}

/** Como recompilar cada tipo. `REUSE SETTINGS` mantém as opções de compilação do objeto, como a de depuração. */
const COMPILE_CLAUSE: Partial<Record<DbObjectType, (name: string) => string>> = {
  VIEW: (n) => `ALTER VIEW ${n} COMPILE`,
  'MATERIALIZED VIEW': (n) => `ALTER MATERIALIZED VIEW ${n} COMPILE`,
  SYNONYM: (n) => `ALTER SYNONYM ${n} COMPILE`,
  PROCEDURE: (n) => `ALTER PROCEDURE ${n} COMPILE REUSE SETTINGS`,
  FUNCTION: (n) => `ALTER FUNCTION ${n} COMPILE REUSE SETTINGS`,
  TRIGGER: (n) => `ALTER TRIGGER ${n} COMPILE REUSE SETTINGS`,
  PACKAGE: (n) => `ALTER PACKAGE ${n} COMPILE SPECIFICATION REUSE SETTINGS`,
  'PACKAGE BODY': (n) => `ALTER PACKAGE ${n} COMPILE BODY REUSE SETTINGS`,
  TYPE: (n) => `ALTER TYPE ${n} COMPILE SPECIFICATION REUSE SETTINGS`,
  'TYPE BODY': (n) => `ALTER TYPE ${n} COMPILE BODY REUSE SETTINGS`
};

const toError = (r: Record<string, unknown>): DbCompileError => ({ line: Number(r.LINE ?? 0), position: Number(r.POSITION ?? 0), text: String(r.TEXT ?? '').trim() });

/** Objetos inválidos do schema com o erro da última compilação. */
export async function listInvalidObjects(ctx: DatabaseContext, config: DatabaseConnectionConfig): Promise<DbInvalidObjectsResult> {
  const resolved = ctx.resolveConnectionConfig(config);
  if (resolved.type !== 'oracle') return { success: true, supported: false, objects: [] };
  const run = runner(ctx, resolved);
  try {
    const types = Object.keys(COMPILE_CLAUSE).map((t) => `'${t}'`).join(', ');
    const rows = await run(`SELECT OBJECT_NAME, OBJECT_TYPE FROM USER_OBJECTS WHERE STATUS = 'INVALID' AND OBJECT_TYPE IN (${types}) ORDER BY OBJECT_NAME, OBJECT_TYPE`);
    const errors = rows.length === 0 ? [] : await run(`SELECT NAME, TYPE, LINE, POSITION, TEXT FROM USER_ERRORS WHERE ATTRIBUTE = 'ERROR' ORDER BY NAME, TYPE, SEQUENCE`);
    const byObject = new Map<string, DbCompileError[]>();
    for (const r of errors) {
      const key = `${r.TYPE} ${r.NAME}`;
      byObject.set(key, [...(byObject.get(key) ?? []), toError(r)]);
    }
    const objects = rows.map((r): DbInvalidObject => {
      const ref = { name: String(r.OBJECT_NAME), type: String(r.OBJECT_TYPE) as DbObjectType };
      return { ...ref, errors: byObject.get(refKey(ref)) ?? [] };
    });
    // Quem já tem o motivo na mão vem primeiro
    objects.sort((a, b) => Number(b.errors.length > 0) - Number(a.errors.length > 0));
    return { success: true, supported: true, objects };
  } catch (err) {
    return { success: false, supported: true, objects: [], error: await ctx.formatErrorMessage(err, resolved) };
  }
}

/** Recompila um objeto e diz como ele ficou. `audit` recebe o comando que alterou o banco. */
export async function recompileObject(
  ctx: DatabaseContext,
  config: DatabaseConnectionConfig,
  ref: DbObjectRef,
  audit: (config: DatabaseConnectionConfig, result: QueryResult, sql: string) => void
): Promise<DbRecompileResult> {
  const resolved = ctx.resolveConnectionConfig(config);
  const fail = (error: string, blocked?: boolean): DbRecompileResult => ({ success: false, error, blocked, valid: false, errors: [] });
  const compile = COMPILE_CLAUSE[ref?.type];
  if (resolved.type !== 'oracle' || !compile) return fail('Só dá para recompilar views, procedures, functions, packages, triggers, types e sinônimos do Oracle.');

  const run = runner(ctx, resolved);
  const binds = { n: String(ref.name ?? ''), ty: ref.type };
  const statusSql = 'SELECT STATUS FROM USER_OBJECTS WHERE OBJECT_NAME = :n AND OBJECT_TYPE = :ty';
  try {
    // O nome vai dentro do comando, sem bind possível: só entra se for um objeto que existe
    if (binds.n.includes('"') || (await run(statusSql, binds)).length === 0) return fail(`${ref.type} ${binds.n} não existe neste schema.`);
    const sql = compile(`"${binds.n}"`);
    const result = await ctx.executeQuery(resolved, sql);
    audit(resolved, result, sql);
    if (!result.success) return fail(result.error ?? 'O banco não recompilou o objeto.', result.blocked);

    const valid = (await run(statusSql, binds))[0]?.STATUS === 'VALID';
    const errors = valid ? [] : await run(`SELECT LINE, POSITION, TEXT FROM USER_ERRORS WHERE NAME = :n AND TYPE = :ty AND ATTRIBUTE = 'ERROR' ORDER BY SEQUENCE`, binds);
    return { success: true, valid, errors: errors.map(toError) };
  } catch (err) {
    return fail(await ctx.formatErrorMessage(err, resolved));
  }
}
