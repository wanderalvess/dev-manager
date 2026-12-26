import React from 'react';
import { Copy, FileCode2, FileSpreadsheet, ListFilter, X } from 'lucide-react';
import { MAX_SUM_COLUMNS, type SelectionSummary } from '../../../utils/gridSelection';
import type { GridCopyActions } from '../../../hooks/database/useGridCopy';

interface GridSelectionBarProps {
  summary: SelectionSummary;
  copy: GridCopyActions;
  /** O banco tem mais linhas do que as carregadas: a soma não é o total. */
  isPartial: boolean;
  onClear: () => void;
}

const BUTTON =
  'inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-2xs font-semibold text-foreground border border-border bg-card hover:bg-accent transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';

const Figure: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <span className="whitespace-nowrap">
    <span className="text-muted-foreground">{label} </span>
    <strong className="font-mono font-semibold text-foreground select-text">{value}</strong>
  </span>
);

const plural = (n: number, one: string, many: string) => `${n.toLocaleString('pt-BR')} ${n === 1 ? one : many}`;

/**
 * Rodapé da grade com várias células selecionadas: quantas são, as formas de copiar e as contas dos números. Os botões
 * ficam à esquerda porque os avisos do Hub aparecem embaixo à direita e os cobririam logo depois da primeira cópia.
 */
export const GridSelectionBar: React.FC<GridSelectionBarProps> = ({ summary, copy, isPartial, onClear }) => {
  const { numbers, hasTooManyNumbers } = summary;
  const [only] = numbers;
  return (
    <div className="shrink-0 px-3 py-1.5 border-t border-border bg-card flex flex-wrap items-center gap-x-4 gap-y-1.5 text-2xs">
      <span role="status" className="font-semibold text-foreground whitespace-nowrap">
        {plural(summary.rows, 'linha', 'linhas')} × {plural(summary.columns, 'coluna', 'colunas')}
      </span>
      <div className="flex flex-wrap items-center gap-1.5">
        <button type="button" className={BUTTON} onClick={copy.cells} title="Copiar os valores separados por tabulação (Ctrl+C)">
          <Copy className="w-3 h-3" /> Copiar
        </button>
        <button type="button" className={BUTTON} onClick={copy.excel} title="Copiar com os nomes das colunas e vírgula decimal, para colar no Excel">
          <FileSpreadsheet className="w-3 h-3" /> Para o Excel
        </button>
        <button
          type="button"
          className={BUTTON}
          onClick={copy.inCondition}
          disabled={!copy.inCondition}
          title={copy.inCondition ? 'Copiar COLUNA IN (...) com os valores diferentes, para usar num WHERE' : 'Selecione células de uma coluna só'}
        >
          <ListFilter className="w-3 h-3" /> Condição IN
        </button>
        <button type="button" className={BUTTON} onClick={copy.inserts} title="Copiar um INSERT por linha, só com as colunas selecionadas">
          <FileCode2 className="w-3 h-3" /> INSERTs
        </button>
        <button
          type="button"
          onClick={onClear}
          className="p-1 rounded text-muted-foreground hover:text-foreground hover:bg-accent cursor-pointer"
          title="Desfazer a seleção (Esc)"
          aria-label="Desfazer a seleção"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        {numbers.length === 1 && (
          <>
            <Figure label="Soma" value={only.sum} />
            <Figure label="Média" value={only.average} />
            <Figure label="Menor" value={only.min} />
            <Figure label="Maior" value={only.max} />
          </>
        )}
        {numbers.length > 1 && numbers.map((n) => <Figure key={n.column} label={`Soma de ${n.column}`} value={n.sum} />)}
        {hasTooManyNumbers && <span className="text-muted-foreground">Para somar, selecione até {MAX_SUM_COLUMNS} colunas de número</span>}
        {numbers.length > 0 && isPartial && <span className="text-warning font-semibold">Só das linhas carregadas</span>}
        {summary.filled !== undefined && <Figure label="Com valor" value={summary.filled.toLocaleString('pt-BR')} />}
      </div>
    </div>
  );
};
