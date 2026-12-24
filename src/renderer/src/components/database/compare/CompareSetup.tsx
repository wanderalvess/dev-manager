import React, { useState } from 'react';
import { GitCompareArrows, RotateCw } from 'lucide-react';
import type { DbCompareSideName } from '../../../../../shared/databaseCompareTypes';
import type { TableCompareState } from '../../../hooks/database/useTableCompare';
import { CompareFilters } from './CompareFilters';
import { CompareKeyPicker } from './CompareKeyPicker';

const FIELD = 'w-full min-w-0 rounded-md border border-input bg-background px-2 py-1 text-xs text-foreground placeholder:text-muted-foreground focus:outline-hidden focus:border-primary';

export const ProductionTag: React.FC = () => <span className="shrink-0 rounded bg-danger/15 px-1.5 py-0.5 text-2xs font-semibold text-danger">PRODUÇÃO</span>;

/** Os dois lados da comparação: conexão, valores da chave de cada um e, para uma tabela, os filtros. */
export const CompareSetup: React.FC<{ state: TableCompareState }> = ({ state }) => {
  const { source, target, candidates, columns, keyColumns, primaryKey, fixed, isSingleRow, isRunning } = state;
  const [isPicking, setIsPicking] = useState(false);
  const showPicker = !!columns?.length && (isPicking || primaryKey.length === 0);
  const isSameConnection = source.id === target.id;

  const keyInput = (side: DbCompareSideName, column: string) => (
    <input
      type="text"
      value={fixed[side][column] ?? ''}
      onChange={(e) => state.setFixedText(side, column, e.target.value)}
      placeholder={side === 'source' ? 'todas as linhas' : fixed.source[column] ? `mesmo valor: ${fixed.source[column]}` : 'mesmo da origem'}
      aria-label={`${column} ${side === 'source' ? 'na origem' : 'no destino'}`}
      className={`${FIELD} font-mono`}
    />
  );

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void state.run();
      }}
      className="space-y-3"
    >
      <div className={`grid gap-x-8 gap-y-3 ${isSingleRow ? '' : 'lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]'}`}>
        <div className="space-y-2">
          <div className="grid grid-cols-[minmax(5rem,auto)_minmax(0,1fr)_minmax(0,1fr)] items-center gap-x-3 gap-y-1.5">
            <span />
            <span className="text-xs font-semibold text-foreground">Origem</span>
            <span className="text-xs font-semibold text-foreground">Destino</span>

            <span className="text-xs text-muted-foreground">Conexão</span>
            <span className="flex min-w-0 items-center gap-2 text-xs text-foreground">
              <span className="truncate" title={source.name}>{source.name}</span>
              {source.isProduction && <ProductionTag />}
            </span>
            <span className="flex min-w-0 items-center gap-2">
              <select value={target.id} onChange={(e) => state.setTarget(e.target.value)} aria-label="Conexão de destino" data-autofocus className={`${FIELD} cursor-pointer`}>
                {candidates.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                    {c.id === source.id ? ' (a mesma)' : ''}
                    {c.isProduction ? ' (produção)' : ''}
                  </option>
                ))}
              </select>
              {target.isProduction && <ProductionTag />}
            </span>

            {keyColumns.map((column) => (
              <React.Fragment key={column}>
                <span className="truncate font-mono text-xs text-muted-foreground" title={column}>{column}</span>
                {keyInput('source', column)}
                {keyInput('target', column)}
              </React.Fragment>
            ))}
          </div>
          {isSameConnection && (
            <p className="text-xs text-muted-foreground">
              Na mesma conexão, compare dois registros ou duas filiais: preencha uma coluna da chave com um valor na origem e outro no destino.
            </p>
          )}
        </div>

        <div className="space-y-2">
          {!isSingleRow && <CompareFilters columns={columns ?? []} filters={state.filters} onChange={state.setFilters} />}
        </div>
      </div>

      {columns && columns.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-xs text-muted-foreground">
            {keyColumns.length > 0 ? (
              <>
                As linhas são casadas por <span className="font-mono text-foreground">{keyColumns.join(', ')}</span>
                {primaryKey.length > 0 && keyColumns.join() === primaryKey.join() ? ' (chave primária).' : '.'}
              </>
            ) : (
              'Esta tabela não tem chave primária. Marque as colunas que, juntas, não se repetem.'
            )}
            {primaryKey.length > 0 && (
              <button type="button" onClick={() => setIsPicking((v) => !v)} aria-expanded={isPicking} className="ml-1.5 font-medium text-primary hover:underline cursor-pointer">
                {isPicking ? 'Fechar a lista de colunas' : 'Usar outras colunas'}
              </button>
            )}
          </p>
          {showPicker && <CompareKeyPicker columns={columns} selected={keyColumns} onChange={state.setKey} />}
        </div>
      )}

      <button
        type="submit"
        disabled={isRunning || keyColumns.length === 0}
        className="flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50 cursor-pointer disabled:cursor-default"
      >
        {isRunning ? <RotateCw className="w-3.5 h-3.5 animate-spin" /> : <GitCompareArrows className="w-3.5 h-3.5" />}
        {isRunning ? 'Lendo os dois bancos...' : 'Comparar'}
      </button>
    </form>
  );
};
