import React, { useMemo, useState } from 'react';
import { FileCode2, RotateCw, Search } from 'lucide-react';
import { highlightParts } from '../../../../../shared/codeSearch';
import type { DbObjectRef } from '../../../../../shared/databaseCodeTypes';
import type { DatabaseConnectionConfig, DbObjectType } from '../../../../../shared/types';
import { useCodeSearch } from '../../../hooks/database/useCodeSearch';
import { SqlErrorPanel } from '../SqlErrorPanel';

interface CodeSearchTabProps {
  connection: DatabaseConnectionConfig;
  initialText?: string;
  onOpenCode: (ref: DbObjectRef) => void;
}

const plural = (n: number, one: string, many: string): string => `${n.toLocaleString('pt-BR')} ${n === 1 ? one : many}`;
const keyOf = (o: DbObjectRef): string => `${o.type} ${o.name}`;

/** Procura um texto no código do banco: objetos à esquerda, linhas do escolhido à direita. */
export const CodeSearchTab: React.FC<CodeSearchTabProps> = ({ connection, initialText, onOpenCode }) => {
  const { text, setText, wholeWord, setWholeWord, ran, isRunning, search } = useCodeSearch(connection, initialText);
  const [typeFilter, setTypeFilter] = useState<DbObjectType | null>(null);
  const [selectedKey, setSelectedKey] = useState('');

  const result = ran?.result.success ? ran.result : null;
  const types = useMemo(() => {
    const counts = new Map<DbObjectType, number>();
    for (const o of result?.objects ?? []) counts.set(o.type, (counts.get(o.type) ?? 0) + 1);
    return [...counts].sort((a, b) => b[1] - a[1]);
  }, [result]);
  // O filtro e a escolha da busca anterior podem não existir nesta: aí vale tudo e o primeiro da lista
  const activeType = types.some(([t]) => t === typeFilter) ? typeFilter : null;
  const objects = (result?.objects ?? []).filter((o) => !activeType || o.type === activeType);
  const selected = objects.find((o) => keyOf(o) === selectedKey) ?? objects[0];

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (text.trim().length >= 2 && !isRunning) void search();
        }}
        className="flex flex-wrap items-center gap-3"
      >
        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          autoFocus
          placeholder="Nome de tabela, coluna, procedure ou qualquer trecho do código"
          aria-label="Texto para procurar no código"
          className="min-w-0 flex-1 rounded-md border border-input bg-background px-2.5 py-1.5 font-mono text-xs text-foreground placeholder:font-sans placeholder:text-muted-foreground focus:border-primary focus:outline-hidden"
        />
        <label className="flex items-center gap-1.5 text-xs text-foreground cursor-pointer" title="PCPED não encontra PCPEDC">
          <input type="checkbox" checked={wholeWord} onChange={(e) => setWholeWord(e.target.checked)} className="accent-primary cursor-pointer" />
          Palavra inteira
        </label>
        <button
          type="submit"
          disabled={text.trim().length < 2 || isRunning}
          className="flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
        >
          {isRunning ? <RotateCw className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
          {isRunning ? 'Procurando...' : 'Procurar'}
        </button>
      </form>

      {!ran && !isRunning && (
        <p className="text-xs text-muted-foreground">Procura em procedures, functions, packages, triggers, types e views do usuário desta conexão, sem diferenciar maiúsculas.</p>
      )}
      {isRunning && !ran && <p className="text-xs text-muted-foreground">Lendo o código do banco. Numa base grande, pode demorar um pouco.</p>}
      {ran && !ran.result.success && <SqlErrorPanel fallbackTitle="Não deu para procurar no código" error={ran.result.error ?? ''} sql="" connection={connection} />}

      {ran && result && (
        <>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-foreground" data-testid="code-summary">
            <span>
              {result.objects.length === 0 ? (
                <>Nenhum objeto tem <strong className="font-mono">{ran.request.text}</strong>{ran.request.wholeWord ? ' como palavra inteira.' : '.'}</>
              ) : (
                <>
                  <strong className="font-mono">{ran.request.text}</strong> aparece em {plural(result.objects.length, 'objeto', 'objetos')} ({plural(result.totalLines, 'linha', 'linhas')}).
                </>
              )}
            </span>
            {types.length > 1 && (
              <span className="flex flex-wrap gap-1" role="group" aria-label="Filtrar por tipo">
                {types.map(([type, count]) => (
                  <button
                    key={type}
                    type="button"
                    aria-pressed={activeType === type}
                    onClick={() => setTypeFilter(activeType === type ? null : type)}
                    className={`rounded-full border px-2 py-0.5 text-2xs font-semibold cursor-pointer ${activeType === type ? 'border-primary bg-primary/10 text-primary' : 'border-border text-muted-foreground hover:text-foreground'}`}
                  >
                    {type} {count}
                  </button>
                ))}
              </span>
            )}
            {result.truncated && <span className="text-warning">A lista parou no limite de linhas. Procure um texto mais específico para ver o resto.</span>}
            {result.wrapped > 0 && <span className="text-muted-foreground">{plural(result.wrapped, 'objeto tem', 'objetos têm')} o código ofuscado e ficam de fora.</span>}
          </div>

          {selected && (
            <div className="grid min-h-0 flex-1 grid-cols-[minmax(15rem,22rem)_1fr] overflow-hidden rounded-md border border-border">
              <ul className="overflow-y-auto border-r border-border bg-card p-1" aria-label="Objetos encontrados">
                {objects.map((o) => (
                  <li key={keyOf(o)}>
                    <button
                      type="button"
                      aria-current={o === selected}
                      onClick={() => setSelectedKey(keyOf(o))}
                      className={`flex w-full items-center gap-2 rounded px-2 py-1.5 text-left cursor-pointer ${o === selected ? 'bg-primary/10 text-primary' : 'text-foreground hover:bg-muted'}`}
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-mono text-xs" title={o.name}>{o.name}</span>
                        <span className="block text-2xs text-muted-foreground">{o.type}</span>
                      </span>
                      <span className="shrink-0 font-mono text-2xs text-muted-foreground">{o.lines.length}</span>
                    </button>
                  </li>
                ))}
              </ul>
              <div className="flex min-w-0 flex-col bg-background">
                <div className="flex items-center justify-between gap-3 border-b border-border px-3 py-2">
                  <h3 className="truncate font-mono text-xs font-semibold text-foreground">{selected.name}</h3>
                  <button type="button" onClick={() => onOpenCode(selected)} className="flex shrink-0 items-center gap-1.5 text-xs font-medium text-primary hover:underline cursor-pointer">
                    <FileCode2 className="w-3.5 h-3.5" /> Abrir o código completo
                  </button>
                </div>
                <ol className="min-h-0 flex-1 overflow-auto py-1 font-mono text-xs" data-testid="code-lines">
                  {selected.lines.map((l) => (
                    <li key={l.line} className="flex gap-3 px-3 py-0.5 hover:bg-muted/50">
                      <span className="w-12 shrink-0 text-right text-muted-foreground">{l.line}</span>
                      <span className="whitespace-pre-wrap break-all text-foreground select-text">
                        {highlightParts(l.text, ran.request).map((part, i) => (part.hit ? <mark key={i} className="rounded-xs bg-warning/30 text-foreground">{part.text}</mark> : part.text))}
                      </span>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
