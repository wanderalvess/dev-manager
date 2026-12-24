import type { SqlDialect } from '../../../shared/sqlStatementUtils';
import type { EditableTableState } from './dbPageTypes';
import type { LiteralContext } from '../../../shared/sqlLiteral';

/** Nome usado no INSERT quando o resultado vem de um JOIN ou cálculo e não dá para saber a tabela. */
export const UNKNOWN_TABLE = 'NOME_DA_TABELA';

export function columnTypesOf(table: EditableTableState | null): Record<string, string | undefined> {
  return Object.fromEntries((table?.columns ?? []).map((c) => [c.name, c.type]));
}

/** No navegador (modo web) quem lê o banco é outra máquina, e o fuso dela pode não ser o daqui. */
export function literalContextFor(dialect: SqlDialect | undefined): LiteralContext {
  const isWeb = !!(window as unknown as { __HUB_WEB_BRIDGE__?: boolean }).__HUB_WEB_BRIDGE__;
  return { dialect: dialect ?? 'oracle', convertIsoDates: !isWeb };
}
