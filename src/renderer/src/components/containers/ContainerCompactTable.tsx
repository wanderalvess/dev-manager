import React from 'react';
import { Play, Square, RotateCw, FileText, Terminal, Info, Loader2, TerminalSquare } from 'lucide-react';
import type { DockerContainerInfo, DockerContainerStats } from '../../../../shared/types';
import { INFR_ROLE_LABEL } from '../../../../shared/infrEnvCheck';
import { getStateBadge } from './ContainerStateBadge';
import { containerEnvName, containerRole, cleanContainerName } from '../../utils/containerListFilters';
import { parsePortLinks } from '../../utils/dockerContainerUtils';

interface ContainerCompactTableProps {
  containers: DockerContainerInfo[];
  statsFor: (c: DockerContainerInfo) => DockerContainerStats | undefined;
  actionLoading: Record<string, string | undefined>;
  selectedIds: Set<string>;
  onToggleSelect: (id: string) => void;
  onAction: (c: DockerContainerInfo, action: 'start' | 'stop' | 'restart') => void;
  onOpenLogs: (c: DockerContainerInfo) => void;
  onOpenTerminal: (c: DockerContainerInfo) => void;
  onOpenConsole: (c: DockerContainerInfo) => void;
  onInspect: (c: DockerContainerInfo) => void;
}

const iconBtn =
  'p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed';

/** Visão densa: uma linha por container (plano-tela-containers, A4). */
export const ContainerCompactTable: React.FC<ContainerCompactTableProps> = ({
  containers,
  statsFor,
  actionLoading,
  selectedIds,
  onToggleSelect,
  onAction,
  onOpenLogs,
  onOpenTerminal,
  onOpenConsole,
  onInspect
}) => (
  <div className="overflow-x-auto rounded-xl border border-border bg-card">
    <table className="w-full text-sm">
      <thead className="text-2xs uppercase tracking-wide text-muted-foreground bg-muted/40">
        <tr>
          <th className="w-8 px-2 py-2" />
          <th className="px-2 py-2 text-left font-semibold">Estado</th>
          <th className="px-2 py-2 text-left font-semibold">Nome</th>
          <th className="px-2 py-2 text-left font-semibold">Ambiente / papel</th>
          <th className="px-2 py-2 text-left font-semibold">Portas</th>
          <th className="px-2 py-2 text-right font-semibold">CPU</th>
          <th className="px-2 py-2 text-right font-semibold">Memória</th>
          <th className="px-2 py-2 text-right font-semibold">Ações</th>
        </tr>
      </thead>
      <tbody>
        {containers.map((c) => {
          const name = cleanContainerName(c);
          const env = containerEnvName(name);
          const role = containerRole(name);
          const stats = statsFor(c);
          const ports = [...new Set(parsePortLinks(c.ports).map((p) => p.hostPort))];
          const running = c.state === 'running';
          const loading = actionLoading[c.id];
          return (
            <tr key={c.id} className={`border-t border-border/60 hover:bg-muted/30 ${selectedIds.has(c.id) ? 'bg-primary/5' : ''}`}>
              <td className="px-2 py-1.5">
                <input
                  type="checkbox"
                  checked={selectedIds.has(c.id)}
                  onChange={() => onToggleSelect(c.id)}
                  aria-label={`Selecionar ${name}`}
                  className="cursor-pointer accent-primary"
                />
              </td>
              <td className="px-2 py-1.5">{getStateBadge(c.state)}</td>
              <td className="px-2 py-1.5 font-mono text-xs text-foreground" title={`${c.image} · ${c.status}`}>
                {name}
              </td>
              <td className="px-2 py-1.5 text-xs text-muted-foreground">
                {env ?? 'Outros'}
                {role && <span className="ml-1.5 text-foreground">· {INFR_ROLE_LABEL[role]}</span>}
              </td>
              <td className="px-2 py-1.5 font-mono text-xs text-muted-foreground">{ports.join(', ') || '—'}</td>
              <td className="px-2 py-1.5 text-right font-mono text-xs tabular-nums">{running ? stats?.cpu ?? '—' : '—'}</td>
              <td className="px-2 py-1.5 text-right font-mono text-xs tabular-nums">{running ? stats?.memPerc ?? '—' : '—'}</td>
              <td className="px-2 py-1">
                <div className="flex items-center justify-end gap-0.5" data-tour="container-actions">
                  {loading && <Loader2 className="w-3.5 h-3.5 animate-spin text-primary mr-1" />}
                  {running ? (
                    <button type="button" className={iconBtn} disabled={!!loading} onClick={() => onAction(c, 'stop')} title="Parar" aria-label={`Parar ${name}`}>
                      <Square className="w-3.5 h-3.5" />
                    </button>
                  ) : (
                    <button type="button" className={iconBtn} disabled={!!loading} onClick={() => onAction(c, 'start')} title="Iniciar" aria-label={`Iniciar ${name}`}>
                      <Play className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button type="button" className={iconBtn} disabled={!!loading} onClick={() => onAction(c, 'restart')} title="Reiniciar" aria-label={`Reiniciar ${name}`}>
                    <RotateCw className="w-3.5 h-3.5" />
                  </button>
                  <button type="button" className={iconBtn} onClick={() => onOpenLogs(c)} title="Logs" aria-label={`Logs de ${name}`}>
                    <FileText className="w-3.5 h-3.5" />
                  </button>
                  <button type="button" className={iconBtn} onClick={() => onOpenConsole(c)} title="Console no Hub (comandos e sugestões)" aria-label={`Console de ${name}`}>
                    <TerminalSquare className="w-3.5 h-3.5" />
                  </button>
                  <button type="button" className={iconBtn} disabled={!running} onClick={() => onOpenTerminal(c)} title="Abrir no Windows Terminal" aria-label={`Terminal de ${name}`}>
                    <Terminal className="w-3.5 h-3.5" />
                  </button>
                  <button type="button" className={iconBtn} onClick={() => onInspect(c)} title="Inspecionar" aria-label={`Inspecionar ${name}`}>
                    <Info className="w-3.5 h-3.5" />
                  </button>
                </div>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  </div>
);
