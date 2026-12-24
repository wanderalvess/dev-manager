import React, { useState } from 'react';
import { CheckCircle2, FileCode2, Hammer, RotateCw, Square } from 'lucide-react';
import type { DbInvalidObject, DbObjectRef } from '../../../../../shared/databaseCodeTypes';
import type { DatabaseConnectionConfig } from '../../../../../shared/types';
import { useInvalidObjects } from '../../../hooks/database/useInvalidObjects';
import { mainCompileError } from '../../../utils/recompileRun';
import { requestConfirm } from '../../ui/confirmService';
import { SqlErrorPanel } from '../SqlErrorPanel';

interface InvalidObjectsTabProps {
  connection: DatabaseConnectionConfig;
  onOpenCode: (ref: DbObjectRef) => void;
}

const keyOf = (o: DbObjectRef): string => `${o.type} ${o.name}`;
const count = (n: number): string => (n === 1 ? '1 objeto' : `${n} objetos`);

/** Objetos que pararam de compilar, com o erro de cada um, e a recompilação dos marcados. */
export const InvalidObjectsTab: React.FC<InvalidObjectsTabProps> = ({ connection, onOpenCode }) => {
  const { list, isLoading, progress, summary, load, recompile, stop } = useInvalidObjects(connection);
  // Guarda os desmarcados: o que aparecer numa recarga já entra marcado
  const [unchecked, setUnchecked] = useState<ReadonlySet<string>>(new Set());
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set());

  const objects = list?.objects ?? [];
  const chosen = objects.filter((o) => !unchecked.has(keyOf(o)));
  const flip = (set: ReadonlySet<string>, key: string): Set<string> => {
    const next = new Set(set);
    if (!next.delete(key)) next.add(key);
    return next;
  };

  const askAndRecompile = async () => {
    const confirmed = await requestConfirm({
      title: `Recompilar ${count(chosen.length)} em ${connection.name}?`,
      message:
        (connection.isProduction ? 'Esta conexão é de PRODUÇÃO.\n\n' : '') +
        'O código não muda. Enquanto recompila, quem estiver usando um desses objetos pode esperar ou receber erro.',
      confirmLabel: 'Recompilar',
      tone: connection.isProduction ? 'danger' : 'warning'
    });
    if (confirmed) await recompile(chosen);
  };

  const renderObject = (o: DbInvalidObject) => {
    const key = keyOf(o);
    const main = mainCompileError(o.errors);
    const isOpen = expanded.has(key);
    const shown = isOpen ? o.errors : main ? [main] : [];
    return (
      <tr key={key} className="border-t border-border align-top">
        <td className="w-9 px-2.5 py-2">
          <input type="checkbox" checked={!unchecked.has(key)} disabled={!!progress} onChange={() => setUnchecked(flip(unchecked, key))} aria-label={`Marcar ${o.name}`} className="accent-primary cursor-pointer" />
        </td>
        <td className="px-2.5 py-2">
          <span className="block break-all font-mono text-xs text-foreground select-text">{o.name}</span>
          <span className="block text-2xs text-muted-foreground">{o.type}</span>
        </td>
        <td className="px-2.5 py-2 text-xs text-foreground select-text">
          {shown.length === 0 && <span className="text-muted-foreground">O banco não guardou o erro. Recompile para ver o motivo.</span>}
          {shown.map((e, i) => (
            <p key={i} className="break-words font-mono">
              {e.line > 0 && <span className="mr-1 text-muted-foreground">linha {e.line} </span>}
              {e.text}
            </p>
          ))}
          {o.errors.length > 1 && (
            <button type="button" aria-expanded={isOpen} onClick={() => setExpanded(flip(expanded, key))} className="mt-0.5 text-2xs font-medium text-primary hover:underline cursor-pointer">
              {isOpen ? 'Mostrar só o principal' : `Ver os ${o.errors.length} erros`}
            </button>
          )}
        </td>
        <td className="w-32 px-2.5 py-2 text-right">
          <button type="button" onClick={() => onOpenCode(o)} className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline cursor-pointer">
            <FileCode2 className="w-3.5 h-3.5" /> Abrir o código
          </button>
        </td>
      </tr>
    );
  };

  if (!list) {
    return (
      <p className="flex items-center gap-2 text-xs text-muted-foreground">
        <RotateCw className="w-3.5 h-3.5 animate-spin text-primary" /> Procurando objetos inválidos...
      </p>
    );
  }
  if (!list.supported) return <p className="text-xs text-muted-foreground">Só o Oracle marca objeto como inválido. Nesta conexão não há o que recompilar.</p>;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      {!list.success && <SqlErrorPanel fallbackTitle="Não deu para ler os objetos inválidos" error={list.error ?? ''} sql="" connection={connection} />}

      {summary && (
        <p role="status" className="rounded-md border border-border bg-card p-2.5 text-xs text-foreground" data-testid="recompile-summary">
          {summary.stopped === 'blocked' ? (
            summary.blockedReason
          ) : (
            <>
              {summary.stopped === 'cancelled' && 'Recompilação interrompida. '}
              {summary.fixed.length > 0 ? `${count(summary.fixed.length)} ${summary.fixed.length === 1 ? 'voltou' : 'voltaram'} a compilar. ` : 'Nenhum objeto voltou a compilar. '}
              {summary.stillInvalid.length > 0 && `${count(summary.stillInvalid.length)} ${summary.stillInvalid.length === 1 ? 'continua inválido' : 'continuam inválidos'}.`}
              {summary.stillInvalid.find((o) => o.error) && <span className="mt-1 block text-warning">{summary.stillInvalid.find((o) => o.error)?.error}</span>}
            </>
          )}
        </p>
      )}

      {list.success && objects.length === 0 ? (
        <p className="flex items-center gap-2 text-xs text-foreground">
          <CheckCircle2 className="w-4 h-4 text-success" /> Nenhum objeto inválido neste usuário.
        </p>
      ) : (
        objects.length > 0 && (
          <>
            <div className="flex flex-wrap items-center gap-3 text-xs">
              {progress ? (
                <>
                  <span role="status" className="flex min-w-0 items-center gap-2 text-foreground">
                    <RotateCw className="w-3.5 h-3.5 shrink-0 animate-spin text-primary" />
                    <span className="truncate">
                      Recompilando {progress.done + 1} de {progress.total}
                      {progress.pass > 1 ? ' (nova tentativa)' : ''}: <span className="font-mono">{progress.current.name}</span>
                    </span>
                  </span>
                  <button type="button" onClick={stop} className="flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1.5 font-medium text-foreground hover:bg-muted cursor-pointer">
                    <Square className="w-3 h-3" /> Parar
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => void askAndRecompile()}
                    disabled={chosen.length === 0 || isLoading || !!connection.readOnly}
                    className="flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 font-semibold text-primary-foreground hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                  >
                    <Hammer className="w-3.5 h-3.5" /> Recompilar {chosen.length === objects.length ? 'todos' : 'marcados'} ({chosen.length})
                  </button>
                  <button type="button" onClick={() => void load()} disabled={isLoading} className="flex items-center gap-1.5 font-medium text-primary hover:underline disabled:opacity-50 cursor-pointer">
                    <RotateCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} /> Atualizar
                  </button>
                  {connection.readOnly && <span className="text-muted-foreground">Esta conexão é somente leitura: dá para ver os erros, mas não recompilar.</span>}
                </>
              )}
            </div>
            <div className="min-h-0 flex-1 overflow-auto rounded-md border border-border" data-testid="invalid-list">
              <table className="w-full table-fixed text-left">
                <thead className="sticky top-0 bg-card text-2xs text-muted-foreground">
                  <tr>
                    <th className="w-9 px-2.5 py-2">
                      <input
                        type="checkbox"
                        checked={chosen.length === objects.length}
                        disabled={!!progress}
                        onChange={() => setUnchecked(chosen.length === objects.length ? new Set(objects.map(keyOf)) : new Set())}
                        aria-label="Marcar todos os objetos"
                        className="accent-primary cursor-pointer"
                      />
                    </th>
                    <th className="w-[28%] px-2.5 py-2 font-medium">Objeto</th>
                    <th className="px-2.5 py-2 font-medium">Por que não compila</th>
                    <th className="w-32 px-2.5 py-2" />
                  </tr>
                </thead>
                <tbody>{objects.map(renderObject)}</tbody>
              </table>
            </div>
          </>
        )
      )}
    </div>
  );
};
