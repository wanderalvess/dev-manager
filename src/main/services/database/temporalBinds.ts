import type { DatabaseConnectionConfig } from '../../../shared/types';
import { columnFamily, isIsoUtc, isoToLocalText, parseDateText, type ColumnFamily } from '../../../shared/sqlLiteral';
import type { SqlDialect } from '../../../shared/sqlStatementUtils';
import type { TemporalKind } from '../../utils/databaseSqlUtils';
import { getTableColumns } from './databaseMetadata';
import type { DatabaseContext } from './databaseContext';

/** Nome da coluna em maiúsculas → família do tipo, só das colunas de data e hora. */
export type TemporalColumns = Record<string, ColumnFamily>;

const DATE_LIKE = /^\d{4}-\d{2}-\d{2}([T ]|$)/;

/**
 * Colunas de data da tabela. Só consulta o catálogo quando algum valor tem cara de data: um texto igual numa coluna
 * VARCHAR precisa continuar texto, e só o tipo da coluna diferencia os dois.
 */
export async function temporalColumnsOf(
  ctx: DatabaseContext,
  config: DatabaseConnectionConfig,
  tableName: string,
  ...groups: Array<Record<string, any>>
): Promise<TemporalColumns> {
  const hasDate = groups.some((g) => Object.values(g).some((v) => typeof v === 'string' && DATE_LIKE.test(v)));
  if (!hasDate) return {};
  const { columns } = await getTableColumns(ctx, config, tableName);
  const map: TemporalColumns = {};
  for (const col of columns) {
    const family = columnFamily(col.type);
    if (family === 'date' || family === 'timestamp' || family === 'timestamptz') map[col.name.toUpperCase()] = family;
  }
  return map;
}

/** As que o WHERE do Oracle compara com TO_DATE/TO_TIMESTAMP (com fuso, a hora local não basta para comparar). */
export function oracleWhereKinds(columns: TemporalColumns): Record<string, TemporalKind> {
  return Object.fromEntries(Object.entries(columns).filter((e): e is [string, TemporalKind] => e[1] === 'date' || e[1] === 'timestamp'));
}

/**
 * Data da grade como o banco grava sem depender de configuração. Aceita o ISO UTC que a grade recebe e a hora local que a
 * pessoa digita. Sem isto, o Oracle recusa o texto (ORA-01861) e o PostgreSQL ignora o fuso do ISO: grava a hora errada
 * sem avisar. Devolve null quando o valor não é uma data reconhecível.
 */
export function temporalBind(value: unknown, family: ColumnFamily | undefined, dialect: SqlDialect): { value: string; sql: (bind: string) => string } | null {
  if (!family || typeof value !== 'string') return null;
  const parsed = parseDateText(isIsoUtc(value) ? isoToLocalText(value) : value);
  if (!parsed) return null;
  const { day, time, ms } = parsed;
  const local = `${day} ${time}${ms ? `.${ms}` : ''}`;
  if (dialect === 'oracle') {
    if (family === 'date') return { value: `${day} ${time}`, sql: (b) => `TO_DATE(${b}, 'YYYY-MM-DD HH24:MI:SS')` };
    return { value: `${day} ${time}.${ms || '000'}`, sql: (b) => `TO_TIMESTAMP(${b}, 'YYYY-MM-DD HH24:MI:SS.FF3')` };
  }
  const same = (b: string) => b;
  if (family === 'date') return { value: day, sql: same };
  // Com fuso, o banco usaria o da sessão dele: vai o instante exato
  if (family === 'timestamptz') return { value: new Date(local.replace(' ', 'T')).toISOString(), sql: same };
  return { value: local, sql: same };
}

/** PostgreSQL e MySQL comparam o ISO UTC sem converter o fuso: a chave com data nunca casaria. */
export function localizeWhere(where: Record<string, any>, columns: TemporalColumns, dialect: SqlDialect): Record<string, any> {
  if (dialect === 'oracle') return where;
  return Object.fromEntries(
    Object.entries(where).map(([col, value]) => {
      const family = columns[col.toUpperCase()];
      const bind = isIsoUtc(value) && family !== 'timestamptz' ? temporalBind(value, family, dialect) : null;
      return [col, bind ? bind.value : value];
    })
  );
}
