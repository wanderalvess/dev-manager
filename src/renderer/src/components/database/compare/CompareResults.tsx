import React, { useEffect, useMemo, useState } from 'react';
import { Download, FileCode2, Search } from 'lucide-react';
import type { DbCompareRequest, DbCompareResult } from '../../../../../shared/databaseCompareTypes';
import type { DatabaseConnectionConfig } from '../../../../../shared/types';
import { buildCompareCsv, buildCompareView, filterEntries, type CompareEntry, type CompareKind } from '../../../utils/compareView';
import { readIgnoredColumns, storeIgnoredColumns } from '../../../utils/comparePrefs';
import { downloadBlob, exportFileName } from '../../../utils/databaseExportUtils';
import { CompareEntriesTable } from './CompareEntriesTable';
import { ComparePairTable } from './ComparePairTable';

const KINDS: Array<{ id: CompareKind; label: string }> = [
  { id: 'different', label: 'Diferentes' },
  { id: 'onlySource', label: 'Só na origem' },
  { id: 'onlyTarget', label: 'Só no destino' }
];

const BUTTON =
  'flex items-center gap-1.5 rounded-md border border-border bg-card px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted cursor-pointer disabled:opacity-50 disabled:cursor-default';

interface CompareResultsProps {
  request: DbCompareRequest;
  result: DbCompareResult;
  target: DatabaseConnectionConfig;
  convertIsoDates: boolean;
  onGenerateSql: (entries: CompareEntry[]) => Promise<void>;
}

/** Resultado da comparação: contagens que filtram a lista, colunas que mudaram, as linhas e o que fazer com elas. */
export const CompareResults: React.FC<CompareResultsProps> = ({ request, result, target, convertIsoDates, onGenerateSql }) => {
  const [ignored, setIgnored] = useState<ReadonlySet<string>>(() => new Set(readIgnoredColumns(request.table)));
  const [kinds, setKinds] = useState<ReadonlySet<CompareKind>>(new Set());
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [isGenerating, setIsGenerating] = useState(false);
  useEffect(() => setSelected(new Set()), [result]);

  const view = useMemo(() => buildCompareView(result, ignored), [result, ignored]);
  const visible = useMemo(() => filterEntries(view.entries, kinds, search, convertIsoDates), [view, kinds, search, convertIsoDates]);
  const isPair = !!result.pair;
  const chosen = view.entries.filter((e) => e.kind !== 'onlyTarget' && (isPair || selected.has(e.id)));

  const toggle = <T,>(set: ReadonlySet<T>, value: T): ReadonlySet<T> => new Set(set.has(value) ? [...set].filter((v) => v !== value) : [...set, value]);
  const toggleIgnored = (column: string) => {
    const next = toggle(ignored, column);
    setIgnored(next);
    storeIgnoredColumns(request.table, [...next]);
  };
  const toggleAll = () => {
    const ids = visible.filter((e) => e.kind !== 'onlyTarget').map((e) => e.id);
    const all = ids.every((id) => selected.has(id));
    setSelected(new Set(all ? [...selected].filter((id) => !ids.includes(id)) : [...selected, ...ids]));
  };
  const exportCsv = () =>
    downloadBlob(buildCompareCsv(visible, result.matchColumns, convertIsoDates), exportFileName('csv').replace('consulta', `comparacao_${request.table}`), 'text/csv;charset=utf-8;');
  const generate = async () => {
    setIsGenerating(true);
    await onGenerateSql(chosen).finally(() => setIsGenerating(false));
  };

  const notes = [
    result.onlyInSource.length > 0 && `Colunas que só a origem tem: ${result.onlyInSource.join(', ')}.`,
    result.onlyInTarget.length > 0 && `Colunas que só o destino tem: ${result.onlyInTarget.join(', ')}.`,
    result.skipped.length > 0 && `Colunas não comparadas, por causa do tipo: ${result.skipped.join(', ')}.`
  ].filter((n): n is string => !!n);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2.5">
      {isPair ? (
        result.pair?.source && result.pair.target && (
          <p className="text-xs text-foreground" role="status">
            <strong>{(view.entries[0]?.changes.length ?? 0).toLocaleString('pt-BR')}</strong> de {(result.columns.length - result.keyColumns.length).toLocaleString('pt-BR')} colunas diferentes
          </p>
        )
      ) : (
        <div className="grid grid-cols-2 gap-2 md:grid-cols-4" role="group" aria-label="Filtrar pelo resultado">
          {KINDS.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              aria-pressed={kinds.has(id)}
              onClick={() => setKinds(toggle(kinds, id))}
              className={`rounded-md border px-3 py-1.5 text-left cursor-pointer ${kinds.has(id) ? 'border-primary bg-primary/10' : 'border-border bg-background hover:bg-muted'}`}
            >
              <span className="block text-xs text-muted-foreground">{label}</span>
              <span className="block text-lg font-semibold leading-tight text-foreground">{view.counts[id].toLocaleString('pt-BR')}</span>
            </button>
          ))}
          <div className="rounded-md border border-border bg-background px-3 py-1.5">
            <span className="block text-xs text-muted-foreground">Iguais</span>
            <span className="block text-lg font-semibold leading-tight text-foreground">{view.counts.equal.toLocaleString('pt-BR')}</span>
          </div>
        </div>
      )}

      {view.changedColumns.length > 0 && (
        <div className="flex max-h-16 flex-wrap items-center gap-1.5 overflow-y-auto text-xs">
          <span className="text-muted-foreground">Colunas que mudaram (clique para ignorar):</span>
          {view.changedColumns.map(({ column, rows, ignored: isIgnored }) => (
            <button
              key={column}
              type="button"
              aria-pressed={isIgnored}
              onClick={() => toggleIgnored(column)}
              title={isIgnored ? `Voltar a comparar ${column}` : `Ignorar ${column} nesta tabela`}
              className={`rounded border border-border px-1.5 py-0.5 font-mono cursor-pointer hover:bg-muted ${isIgnored ? 'text-muted-foreground line-through' : 'text-foreground'}`}
            >
              {column}
              {!isPair && ` ${rows.toLocaleString('pt-BR')}`}
            </button>
          ))}
        </div>
      )}

      <div className="relative">
        <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={isPair ? 'Procurar coluna ou valor...' : 'Procurar na chave, na coluna ou no valor...'}
          aria-label="Procurar no resultado"
          className="w-full rounded-md border border-input bg-background pl-8 pr-2 py-1.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-hidden focus:border-primary"
        />
      </div>

      <div className="min-h-32 flex-1 overflow-y-auto rounded-md border border-border" data-testid="compare-list">
        {isPair ? (
          <ComparePairTable result={result} ignored={ignored} search={search} convertIsoDates={convertIsoDates} />
        ) : visible.length > 0 ? (
          <CompareEntriesTable
            entries={visible}
            matchColumns={result.matchColumns}
            selected={selected}
            onToggle={(id) => setSelected(toggle(selected, id))}
            onToggleAll={toggleAll}
            convertIsoDates={convertIsoDates}
          />
        ) : (
          <p className="p-6 text-center text-xs text-muted-foreground">
            {view.entries.length > 0
              ? 'Nada com esse filtro.'
              : view.counts.equal === 0
                ? 'Nenhum dos dois lados tem linhas com essas condições.'
                : ignored.size > 0
                  ? 'Nenhuma diferença fora das colunas ignoradas.'
                  : 'Os dois lados são iguais.'}
          </p>
        )}
      </div>

      {notes.map((note) => (
        <p key={note} className="line-clamp-2 text-xs text-muted-foreground" title={note}>
          {note}
        </p>
      ))}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          {target.readOnly
            ? 'A conexão de destino é somente leitura: o SQL não rodaria nela.'
            : `${isPair ? '' : `${chosen.length.toLocaleString('pt-BR')} ${chosen.length === 1 ? 'marcada' : 'marcadas'}. `}O SQL abre no editor e não é executado.`}
        </p>
        <div className="flex gap-2">
          <button type="button" onClick={exportCsv} disabled={visible.length === 0} className={BUTTON}>
            <Download className="w-3.5 h-3.5" /> Exportar CSV
          </button>
          <button type="button" onClick={() => void generate()} disabled={target.readOnly || isGenerating || chosen.length === 0} className={BUTTON}>
            <FileCode2 className="w-3.5 h-3.5" /> Gerar SQL para o destino
          </button>
        </div>
      </div>
    </div>
  );
};
