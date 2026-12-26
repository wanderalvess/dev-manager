import type { TableColumnInfo } from '../../../../shared/types';
import type { SqlDialect } from '../../../../shared/sqlStatementUtils';
import { foldIdentifier } from '../../../../shared/sqlIdentifierUtils';
import { showToast } from '../../components/ToastHost';
import type { GridFormat } from '../../utils/gridCellText';
import { blockToExcel, blockToText, columnToInCondition, type GridBlock } from '../../utils/gridCopy';
import { rowsToInsertScript } from '../../utils/sqlDmlBuilder';
import { UNKNOWN_TABLE, literalContextFor } from '../../utils/sqlRowScript';
import { copyText } from '../useCopyToClipboard';

interface UseGridCopyParams {
  /** Linhas e colunas selecionadas no momento da cópia. */
  getBlock: () => GridBlock | null;
  selectedColumns: number;
  format: GridFormat;
  isNumeric: (column: string) => boolean;
  tableName: string | null;
  tableColumns: TableColumnInfo[];
  dialect?: SqlDialect;
}

export interface GridCopyActions {
  cells: () => void;
  excel: () => void;
  /** Só com células de uma coluna. */
  inCondition?: () => void;
  inserts: () => void;
}

const size = ({ rows, columns }: GridBlock) => {
  const cells = rows.length * columns.length;
  return cells === 1 ? 'Valor copiado' : `${cells.toLocaleString('pt-BR')} células copiadas`;
};

/** As formas de copiar a seleção da grade. */
export function useGridCopy({ getBlock, selectedColumns, format, isNumeric, tableName, tableColumns, dialect }: UseGridCopyParams): GridCopyActions {
  const types = Object.fromEntries(tableColumns.map((c) => [c.name, c.type]));

  const put = async (text: string, message: string) => {
    if (await copyText(text)) showToast(message, 'success');
    else showToast('Não foi possível copiar. Selecione menos células e tente de novo.', 'error');
  };
  const withBlock = (action: (block: GridBlock) => void) => () => {
    const block = getBlock();
    if (block) action(block);
  };

  return {
    cells: withBlock((block) => void put(blockToText(block, format), `${size(block)}.`)),
    excel: withBlock((block) => void put(blockToExcel(block, format, isNumeric), `${size(block)} com cabeçalho. Cole no Excel.`)),
    inCondition:
      selectedColumns === 1
        ? withBlock(({ rows, columns: [column] }) => {
            const condition = columnToInCondition(column, rows.map((r) => r[column]), types[column], literalContextFor(dialect));
            if (!condition) {
              showToast('A seleção só tem valores vazios.', 'info');
              return;
            }
            const items = condition.count === 1 ? '1 valor' : `${condition.count.toLocaleString('pt-BR')} valores diferentes`;
            void put(condition.sql, `Condição IN com ${items} copiada.${condition.hasNull ? ' Os NULL ficaram de fora.' : ''}`);
          })
        : undefined,
    inserts: withBlock(({ rows, columns }) => {
      const ctx = literalContextFor(dialect);
      const table = tableName ? foldIdentifier(tableName, ctx.dialect) : UNKNOWN_TABLE;
      const note = tableName ? '' : ` Troque ${UNKNOWN_TABLE} pelo nome da tabela.`;
      void put(rowsToInsertScript(table, rows, columns, types, ctx), `${rows.length === 1 ? '1 INSERT copiado' : `${rows.length.toLocaleString('pt-BR')} INSERTs copiados`}.${note}`);
    })
  };
}
