import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Play, Square, Copy, Eraser, Loader2, ShieldAlert, ShieldCheck, ClipboardCopy } from 'lucide-react';
import type { DockerContainerInfo } from '../../../../../shared/types';
import {
  RISK_LABEL,
  suggestionsFor,
  type ContainerCommandSuggestion
} from '../../../../../shared/containerCommandSuggestions';
import { maskDiagnostic } from '../../../../../shared/infrDiagnostic';
import { containerCardKinds } from '../../../utils/containerCardKind';
import { requestConfirm } from '../../ui/confirmService';
import { pushHistory, stepHistory } from '../../../utils/consoleHistory';

interface ContainerConsolePanelProps {
  container: DockerContainerInfo;
  fontSize: number;
  onCopy: (text: string, key: string) => void;
  onStartContainer: () => void;
}

interface Entry {
  command: string;
  title?: string;
  output: string;
  status: 'running' | 'ok' | 'error';
  note?: string;
}

/** Histórico por container durante a sessão do app. */
const historyByContainer = new Map<string, string[]>();

const RISK_STYLE: Record<ContainerCommandSuggestion['risk'], string> = {
  read: 'border-border hover:border-primary/50',
  change: 'border-warning/40 hover:border-warning',
  destructive: 'border-danger/40'
};

/** Aba Console do modal do container (plano-tela-containers, C1–C4; ADR 0005). */
export const ContainerConsolePanel: React.FC<ContainerConsolePanelProps> = ({ container, fontSize, onCopy, onStartContainer }) => {
  const name = container.names.replace(/^\//, '');
  const suggestions = useMemo(() => suggestionsFor(containerCardKinds(name)), [name]);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [input, setInput] = useState('');
  const [runId, setRunId] = useState<string | null>(null);
  const [histIdx, setHistIdx] = useState(-1);
  const outRef = useRef<HTMLDivElement>(null);
  const running = container.state === 'running';
  // Texto livre depende do IPC do Electron; o navegador só roda leitura do catálogo.
  const freeText = !!window.electronAPI?.onDockerExecOutput && !!window.electronAPI?.cancelDockerExec && isDesktopBridge();

  useEffect(() => {
    outRef.current?.scrollTo({ top: outRef.current.scrollHeight });
  }, [entries]);

  const run = async (opts: { command?: string; suggestion?: ContainerCommandSuggestion }) => {
    const api = window.electronAPI;
    if (!api?.execInDockerContainer || runId) return;
    const s = opts.suggestion;
    if (s?.risk === 'destructive') return;
    if (
      s?.risk === 'change' &&
      !(await requestConfirm({
        title: `${s.title}?`,
        message: `${s.description}\n\nComando: ${s.command}`,
        tone: 'warning',
        confirmLabel: 'Executar'
      }))
    )
      return;

    const command = s ? s.command : (opts.command ?? '').trim();
    if (!command) return;
    if (!s) {
      historyByContainer.set(container.id, pushHistory(historyByContainer.get(container.id) ?? [], command));
      setHistIdx(-1);
      setInput('');
    }
    const id = `run-${Date.now()}`;
    setRunId(id);
    const index = entries.length;
    setEntries((prev) => [...prev, { command, title: s?.title, output: '', status: 'running' }]);
    // Saída que pode ter senha (env) só aparece no fim, já mascarada.
    const off = s?.maskOutput
      ? undefined
      : api.onDockerExecOutput?.(({ runId: r, chunk }) => {
          if (r !== id) return;
          setEntries((prev) => prev.map((e, i) => (i === index ? { ...e, output: e.output + chunk } : e)));
        });
    try {
      const res = await api.execInDockerContainer(id, s ? { containerId: container.id, suggestionId: s.id } : { containerId: container.id, command });
      const output = s?.maskOutput ? maskDiagnostic(res.output) : res.output;
      const note = res.cancelled
        ? 'Cancelado.'
        : res.timedOut
          ? res.error
          : res.error && !res.output
            ? res.error
            : res.exitCode !== null && res.exitCode !== 0
              ? `Saiu com código ${res.exitCode}.`
              : res.truncated
                ? 'Saída cortada no limite.'
                : undefined;
      setEntries((prev) => prev.map((e, i) => (i === index ? { ...e, output, status: res.success ? 'ok' : 'error', note } : e)));
    } catch (err: any) {
      setEntries((prev) => prev.map((e, i) => (i === index ? { ...e, status: 'error', note: err?.message || String(err) } : e)));
    } finally {
      off?.();
      setRunId(null);
    }
  };

  const cancel = () => {
    if (runId) void window.electronAPI?.cancelDockerExec?.(runId);
  };

  const transcript = () => entries.map((e) => `$ ${e.command}\n${e.output}${e.note ? `\n[${e.note}]` : ''}`).join('\n\n');

  if (!running) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-3 text-center p-8">
        <p className="text-sm text-foreground font-semibold">O container não está rodando ({container.state}).</p>
        <p className="text-xs text-muted-foreground max-w-md">
          O console roda comandos com <code className="font-mono">docker exec</code>, que só funciona em container ligado.
        </p>
        <button
          type="button"
          onClick={onStartContainer}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-success/10 text-success border border-success/30 text-xs font-semibold cursor-pointer"
        >
          <Play className="w-3.5 h-3.5" /> Iniciar container
        </button>
      </div>
    );
  }

  return (
    <div className="flex-1 min-h-0 flex">
      <aside className="w-72 shrink-0 border-r border-border/80 overflow-y-auto p-3 space-y-2 bg-card">
        <p className="text-2xs font-semibold uppercase tracking-wide text-muted-foreground">Sugestões</p>
        {suggestions.map((s) => (
          <div key={s.id} className={`rounded-lg border p-2 transition ${RISK_STYLE[s.risk]}`}>
            <div className="flex items-start gap-2">
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold text-foreground">{s.title}</p>
                <p className="text-2xs text-muted-foreground leading-snug">{s.description}</p>
                <p className={`text-2xs mt-1 flex items-center gap-1 ${s.risk === 'read' ? 'text-muted-foreground' : 'text-warning'}`}>
                  {s.risk === 'read' ? <ShieldCheck className="w-3 h-3" /> : <ShieldAlert className="w-3 h-3" />}
                  {RISK_LABEL[s.risk]}
                </p>
              </div>
              <div className="flex flex-col gap-1">
                {s.risk !== 'destructive' && (freeText || s.risk === 'read') && (
                  <button
                    type="button"
                    disabled={!!runId}
                    onClick={() => void run({ suggestion: s })}
                    title="Executar"
                    aria-label={`Executar ${s.title}`}
                    className="p-1 rounded-md text-primary hover:bg-primary/10 cursor-pointer disabled:opacity-40"
                  >
                    <Play className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onCopy(s.command, `cmd-${s.id}`)}
                  title="Copiar o comando"
                  aria-label={`Copiar ${s.title}`}
                  className="p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted cursor-pointer"
                >
                  <ClipboardCopy className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </aside>

      <div className="flex-1 min-w-0 flex flex-col">
        <div
          ref={outRef}
          style={{ fontSize }}
          // eslint-disable-next-line no-restricted-syntax -- fundo de console fixo escuro
          className="flex-1 min-h-0 overflow-auto bg-[#090D14] p-4 font-mono whitespace-pre-wrap break-all text-zinc-200 select-text"
        >
          {entries.length === 0 ? (
            <span className="text-muted-foreground text-xs">
              {freeText
                ? 'Digite um comando abaixo (roda com docker exec, sem terminal interativo) ou use uma sugestão.'
                : 'No navegador só as sugestões de leitura rodam. Comando livre só no app desktop.'}
            </span>
          ) : (
            entries.map((e, i) => (
              <div key={i} className="mb-3">
                <div className="text-primary">
                  $ {e.title ? `${e.title}: ` : ''}
                  {e.command.split('\n')[0]}
                  {e.command.includes('\n') ? ' …' : ''}
                  {e.status === 'running' && <Loader2 className="inline w-3 h-3 ml-2 animate-spin" />}
                </div>
                {e.output}
                {e.note && <div className={e.status === 'error' ? 'text-danger' : 'text-warning'}>[{e.note}]</div>}
              </div>
            ))
          )}
        </div>

        <div className="border-t border-border/80 p-2 flex items-center gap-2 bg-card">
          <span className="font-mono text-xs text-primary">$</span>
          <input
            type="text"
            value={input}
            disabled={!freeText}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              const hist = historyByContainer.get(container.id) ?? [];
              if (e.key === 'Enter') {
                e.preventDefault();
                void run({ command: input });
              } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
                e.preventDefault();
                const next = stepHistory(hist, histIdx, e.key === 'ArrowUp' ? -1 : 1);
                setHistIdx(next.index);
                setInput(next.value);
              }
            }}
            placeholder={freeText ? 'Comando (Enter executa, ↑/↓ histórico)' : 'Comando livre só no app desktop'}
            aria-label="Comando para o container"
            className="flex-1 bg-muted/70 border border-border/80 rounded-lg px-2 py-1.5 text-xs font-mono text-foreground placeholder:text-muted-foreground focus:outline-hidden focus:ring-1 focus:ring-primary disabled:opacity-50"
          />
          {runId ? (
            <button type="button" onClick={cancel} className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-danger/10 text-danger border border-danger/30 text-xs font-semibold cursor-pointer">
              <Square className="w-3 h-3" /> Cancelar
            </button>
          ) : (
            <button
              type="button"
              disabled={!freeText || !input.trim()}
              onClick={() => void run({ command: input })}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-primary text-primary-foreground text-xs font-semibold cursor-pointer disabled:opacity-40"
            >
              <Play className="w-3 h-3" /> Executar
            </button>
          )}
          <button
            type="button"
            onClick={() => onCopy(maskDiagnostic(transcript()), 'console-copy')}
            disabled={!entries.length}
            title="Copiar a sessão (senhas e tokens mascarados)"
            aria-label="Copiar a sessão mascarada"
            className="p-1.5 rounded-lg border border-border/70 text-muted-foreground hover:text-foreground hover:bg-muted cursor-pointer disabled:opacity-40"
          >
            <Copy className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setEntries([])}
            disabled={!entries.length || !!runId}
            title="Limpar"
            aria-label="Limpar a saída"
            className="p-1.5 rounded-lg border border-border/70 text-muted-foreground hover:text-foreground hover:bg-muted cursor-pointer disabled:opacity-40"
          >
            <Eraser className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};

/** No navegador o apiBridge marca a janela; no Electron o preload é o de verdade. */
function isDesktopBridge(): boolean {
  return !(window as unknown as { __HUB_WEB_BRIDGE__?: boolean }).__HUB_WEB_BRIDGE__;
}
