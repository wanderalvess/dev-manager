import React, { useState } from 'react';
import {
  Layers,
  Plus,
  Play,
  Square,
  Pencil,
  Trash2,
  RotateCw,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import type { ContainerEnvironment, DockerContainerInfo } from '../../../../../shared/types';
import { UI_BUTTON_CLASS } from '../../ui/LoadState';
import { computeGroupStatus, getGroupContainerNames } from '../../../utils/dockerContainerUtils';

export interface ContainerGroupsBarProps {
  environments: ContainerEnvironment[];
  containers: DockerContainerInfo[];
  /** A lista de containers já foi lida pelo menos uma vez. */
  hasLoaded: boolean;
  sequenceProgress: {
    running: boolean;
    currentName?: string;
    index?: number;
    total?: number;
    waitingSeconds?: number;
  };
  activeGroupId?: string | null;
  onStartGroup: (group: ContainerEnvironment) => void;
  onStopGroup: (group: ContainerEnvironment) => void;
  onEditGroup: (group: ContainerEnvironment) => void;
  onDeleteGroup: (group: ContainerEnvironment) => void;
  onCreateGroup: () => void;
  /** Falha ao ler os grupos salvos (não é o mesmo que não ter grupo). */
  error: string | null;
  onReload: () => void;
}

export const ContainerGroupsBar: React.FC<ContainerGroupsBarProps> = ({
  environments,
  containers,
  hasLoaded,
  sequenceProgress,
  activeGroupId,
  onStartGroup,
  onStopGroup,
  onEditGroup,
  onDeleteGroup,
  onCreateGroup,
  error,
  onReload
}) => {
  const [isExpanded, setIsExpanded] = useState(true);
  const blockedReason = sequenceProgress.running
    ? 'Espere a sequência em andamento terminar'
    : !hasLoaded
    ? 'A lista de containers ainda não foi lida'
    : containers.length === 0
    ? 'Não há containers no runtime escolhido para agrupar'
    : undefined;

  return (
    <section aria-label="Grupos" data-tour="container-groups" className="p-3 bg-card border border-border rounded-xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <Layers className="w-4 h-4 text-primary" /> Grupos
          </h2>
          {error ? (
            <span role="alert" className="text-xs text-danger">
              Não foi possível ler os grupos salvos: {error}
            </span>
          ) : (
            <span className="text-xs text-muted-foreground">
              {environments.length === 0
                ? 'Salve os containers que você usa juntos para subir e parar todos na ordem certa.'
                : `${environments.length} ${environments.length === 1 ? 'salvo' : 'salvos'}`}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {error ? (
            <button type="button" onClick={onReload} className={UI_BUTTON_CLASS}>
              Tentar de novo
            </button>
          ) : (
            <span title={blockedReason}>
              <button type="button" onClick={onCreateGroup} disabled={Boolean(blockedReason)} className={UI_BUTTON_CLASS}>
                <Plus className="w-4 h-4" /> Novo grupo
              </button>
            </span>
          )}

          {environments.length > 0 && (
            <button
              type="button"
              onClick={() => setIsExpanded(!isExpanded)}
              className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition cursor-pointer"
              title={isExpanded ? 'Recolher painel de grupos' : 'Expandir painel de grupos'} aria-label={isExpanded ? 'Recolher painel de grupos' : 'Expandir painel de grupos'}
            >
              {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>
          )}
        </div>
      </div>

      {isExpanded && environments.length > 0 && (
            <div className="mt-3 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
              {environments.map((env) => {
                const status = computeGroupStatus(env, containers);
                const containerNames = getGroupContainerNames(env);
                const isGroupRunningNow = sequenceProgress.running && activeGroupId === env.id;

                return (
                  <div
                    key={env.id}
                    className="relative overflow-hidden rounded-xl border border-border/80 bg-background/80 hover:border-border transition-all p-3 flex flex-col justify-between gap-2 shadow-2xs group"
                  >
                    {/* Linha indicadora de cor do grupo */}
                    <div
                      className="absolute left-0 top-0 bottom-0 w-1.5"
                      style={{ backgroundColor: env.color || '#0066cc' }}
                    />

                    <div className="pl-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <h4 className="text-xs font-bold text-foreground truncate" title={env.name}>
                              {env.name}
                            </h4>
                            {env.wslDistro && (
                              <span className="text-2xs px-1.5 py-0.2 rounded bg-info/10 text-info font-mono font-medium">
                                {env.wslDistro}
                              </span>
                            )}
                          </div>

                          {/* Status dos Containers */}
                          <div className="flex items-center gap-2 mt-1">
                            <span
                              className={`text-2xs font-semibold flex items-center gap-1 px-2 py-0.5 rounded-full border ${
                                status.isAllRunning
                                  ? 'bg-success/10 text-success border-success/30'
                                  : status.running > 0
                                  ? 'bg-warning/10 text-warning border-warning/30'
                                  : 'bg-muted text-muted-foreground border-border/60'
                              }`}
                            >
                              <span
                                className={`w-1.5 h-1.5 rounded-full ${
                                  status.isAllRunning
                                    ? 'bg-success animate-pulse'
                                    : status.running > 0
                                    ? 'bg-warning'
                                    : 'bg-muted-foreground'
                                }`}
                              />
                              <span>
                                {status.running}/{status.total} rodando
                              </span>
                            </span>

                            <span className="text-2xs text-muted-foreground">
                              {containerNames.length} {containerNames.length === 1 ? 'container' : 'containers'}
                            </span>
                          </div>
                        </div>

                        {/* Ações de Edição e Exclusão */}
                        <div className="flex items-center gap-1 opacity-80 group-hover:opacity-100 transition-opacity">
                          <button
                            type="button"
                            onClick={() => onEditGroup(env)}
                            disabled={sequenceProgress.running}
                            title="Editar grupo (alterar containers, ordem ou delays)" aria-label="Editar grupo (alterar containers, ordem ou delays)"
                            className="p-1 rounded text-muted-foreground hover:text-foreground hover:bg-muted transition cursor-pointer disabled:opacity-50"
                          >
                            <Pencil className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteGroup(env)}
                            disabled={sequenceProgress.running}
                            title="Excluir este grupo" aria-label="Excluir este grupo"
                            className="p-1 rounded text-muted-foreground hover:text-danger hover:bg-danger/10 transition cursor-pointer disabled:opacity-50"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>

                      {/* Lista de Containers do Grupo em Pills */}
                      <div className="flex flex-wrap gap-1 mt-2.5">
                        {containerNames.slice(0, 4).map((name) => {
                          const isCrunning = containers.some(
                            (c) => c.names.replace(/^\//, '').toLowerCase() === name.toLowerCase() && c.state === 'running'
                          );
                          return (
                            <span
                              key={name}
                              className={`text-2xs font-mono px-1.5 py-0.5 rounded border max-w-[120px] truncate ${
                                isCrunning
                                  ? 'bg-success/10 text-success border-success/25'
                                  : 'bg-muted/60 text-muted-foreground border-border/50'
                              }`}
                              title={name}
                            >
                              {name}
                            </span>
                          );
                        })}
                        {containerNames.length > 4 && (
                          <span className="text-2xs font-mono px-1.5 py-0.5 rounded bg-muted text-muted-foreground border border-border/50">
                            +{containerNames.length - 4}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Botões Principais de Controle do Grupo */}
                    <div className="flex items-center gap-1.5 pt-2 border-t border-border/50 pl-1.5">
                      <button
                        type="button"
                        onClick={() => onStartGroup(env)}
                        disabled={sequenceProgress.running}
                        title={`Subir todos os containers de "${env.name}" em sequência`}
                        className="flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2 bg-success hover:bg-success/90 text-background rounded-lg text-xs font-bold transition shadow-2xs cursor-pointer disabled:opacity-50 active:scale-98"
                      >
                        {isGroupRunningNow ? (
                          <RotateCw className="w-3 h-3 animate-spin" />
                        ) : (
                          <Play className="w-3 h-3 fill-current" />
                        )}
                        <span>Subir grupo</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onStopGroup(env)}
                        disabled={sequenceProgress.running || status.running === 0}
                        title={`Parar todos os containers de "${env.name}"`}
                        className="flex items-center justify-center gap-1 py-1.5 px-2.5 bg-card hover:bg-muted hover:text-foreground border border-border/80 rounded-lg text-xs font-semibold text-muted-foreground transition cursor-pointer disabled:opacity-50 active:scale-98"
                      >
                        <Square className="w-3 h-3" />
                        <span>Parar</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
      )}
    </section>
  );
};
