import React from 'react';
import { ArrowRight, CheckCircle2, RotateCw } from 'lucide-react';
import type { StructurePair } from '../../../hooks/database/useStructureCompare';
import type { DatabaseConnectionConfig } from '../../../../../shared/types';
import { describeColumn, describeIndex, diffStructure, primaryKeyOf, type StructureItem } from '../../../utils/structureDiff';
import { SqlErrorPanel } from '../SqlErrorPanel';

interface StructureTableDiffProps {
  table: string;
  pair: StructurePair | undefined;
  source: DatabaseConnectionConfig;
  target: DatabaseConnectionConfig;
  onRetry: () => void;
}

const SECTIONS: Record<StructureItem['kind'], string> = { column: 'Colunas', primaryKey: 'Chave primária', index: 'Índices' };

const Side: React.FC<{ text: string | null; isChanged: boolean }> = ({ text, isChanged }) => (
  <td className="px-2.5 py-1.5 align-top">
    {text === null ? <span className="text-muted-foreground">não existe</span> : <span className={`break-words font-mono select-text ${isChanged ? 'text-warning' : 'text-foreground'}`}>{text}</span>}
  </td>
);

/** O que muda numa tabela: uma linha por coluna, chave ou índice, com os dois lados. */
export const StructureTableDiff: React.FC<StructureTableDiffProps> = ({ table, pair, source, target, onRetry }) => {
  if (!pair) {
    return (
      <p role="status" className="flex items-center gap-2 p-3 text-xs text-muted-foreground">
        <RotateCw className="w-3.5 h-3.5 animate-spin text-primary" /> Lendo {table} nos dois bancos...
      </p>
    );
  }
  if (pair.error) {
    return (
      <div className="space-y-2 p-3">
        {pair.failedOn ? (
          <SqlErrorPanel fallbackTitle={`Não deu para ler ${table} em ${pair.failedOn.name}`} error={pair.error} sql="" connection={pair.failedOn} />
        ) : (
          <p role="alert" className="text-xs text-foreground">{pair.error}</p>
        )}
        <button type="button" onClick={onRetry} className="text-xs font-medium text-primary hover:underline cursor-pointer">
          Tentar de novo
        </button>
      </div>
    );
  }

  const single = pair.source && pair.target ? null : pair.source ?? pair.target;
  if (single) {
    const key = primaryKeyOf(single);
    return (
      <div className="space-y-3 p-3 text-xs">
        <p className="text-foreground">
          <strong className="font-mono">{table}</strong> só existe {pair.source ? `na origem (${source.name})` : `no destino (${target.name})`}. {single.columns.length} {single.columns.length === 1 ? 'coluna' : 'colunas'}
          {key.length > 0 && <>, chave primária <span className="font-mono">({key.join(', ')})</span></>}.
        </p>
        <table className="w-full text-left">
          <tbody>
            {single.columns.map((c) => (
              <tr key={c.name} className="border-t border-border">
                <th scope="row" className="w-2/5 px-2.5 py-1.5 align-top font-mono font-medium text-foreground break-all">{c.name}</th>
                <td className="px-2.5 py-1.5 font-mono text-foreground break-words select-text">{describeColumn(c)}</td>
              </tr>
            ))}
            {single.indexes.filter((i) => !i.primary).map((i) => (
              <tr key={`i:${i.name}`} className="border-t border-border">
                <th scope="row" className="px-2.5 py-1.5 align-top font-mono font-medium text-foreground break-all">índice {i.name}</th>
                <td className="px-2.5 py-1.5 font-mono text-foreground break-words select-text">{describeIndex(i, source.type)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  const diff = diffStructure(pair.source!, pair.target!, source.type);
  const sections = [diff.columns, diff.primaryKey ? [diff.primaryKey] : [], diff.indexes].filter((list) => list.length > 0) as StructureItem[][];
  if (sections.length === 0) {
    return (
      <p role="status" className="flex items-center gap-2 p-3 text-xs text-foreground">
        <CheckCircle2 className="w-4 h-4 text-success" />
        <span>
          <strong className="font-mono">{table}</strong> tem as mesmas colunas, chave primária e índices nos dois bancos.
        </span>
      </p>
    );
  }

  return (
    <table className="w-full table-fixed text-left text-xs" data-testid="structure-diff">
      <thead className="sticky top-0 bg-card text-muted-foreground">
        <tr>
          <th className="w-[28%] px-2.5 py-2 font-mono font-semibold text-foreground break-all">{table}</th>
          <th className="px-2.5 py-2 font-medium break-words">Origem: {source.name}</th>
          <th className="px-2.5 py-2 font-medium break-words">
            <ArrowRight className="mr-1 inline w-3 h-3" aria-hidden="true" />
            Destino: {target.name}
          </th>
        </tr>
      </thead>
      {sections.map((items) => (
        <tbody key={items[0].kind}>
          <tr className="border-t border-border bg-muted/40">
            <th colSpan={3} scope="rowgroup" className="px-2.5 py-1 text-2xs font-semibold text-muted-foreground">
              {SECTIONS[items[0].kind]} ({items.length})
            </th>
          </tr>
          {items.map((item) => {
            const isChanged = item.sourceText !== null && item.targetText !== null;
            return (
              <tr key={`${item.kind}:${item.name}:${item.sourceText}`} className="border-t border-border">
                <th scope="row" className="px-2.5 py-1.5 align-top font-mono font-medium text-foreground break-all select-text">{item.kind === 'primaryKey' ? '' : item.name}</th>
                <Side text={item.sourceText} isChanged={isChanged} />
                <Side text={item.targetText} isChanged={isChanged} />
              </tr>
            );
          })}
        </tbody>
      ))}
    </table>
  );
};
