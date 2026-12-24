import React, { useId } from 'react';
import { AlertTriangle, FolderOpen, Layers, Play, Square, RotateCw, Terminal, RefreshCw } from 'lucide-react';
import type { DockerComposeState } from '../../../hooks/containers/useDockerCompose';
import { UI_BUTTON_CLASS } from '../../ui/LoadState';

const FIELD =
  'h-9 bg-background border border-input/80 rounded-lg px-2.5 text-sm text-foreground focus:outline-hidden focus:ring-2 focus:ring-ring placeholder:text-muted-foreground/60';
const LABEL = 'block text-xs font-medium text-muted-foreground mb-1';
const CHECK = 'flex items-center gap-1.5 h-9 text-xs text-foreground cursor-pointer';
const ACTION =
  'flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';
const PLAIN = 'bg-card hover:bg-muted text-foreground border border-border/80';

const spin = (on: boolean) => `w-3.5 h-3.5 ${on ? 'animate-spin' : ''}`;

/** Compose de um arquivo escolhido: sem arquivo só pede a escolha; com arquivo mostra as ações e as opções. */
export const DockerComposePanel: React.FC<{ compose: DockerComposeState }> = ({ compose: c }) => {
  const id = useId();
  const path = c.composeFilePath.trim();
  const busy = c.isComposeRunning !== null || c.isComposeRestarting;

  const recent = c.recentComposeFiles.length > 0 && (
    <select
      aria-label="Abrir um compose usado antes"
      value=""
      onChange={(e) => e.target.value && c.setComposeFilePath(e.target.value)}
      className="h-8 max-w-[180px] bg-card text-foreground text-xs border border-border rounded-lg px-2 cursor-pointer focus:outline-hidden focus:ring-2 focus:ring-ring"
    >
      <option value="">Usados antes…</option>
      {c.recentComposeFiles.map((file) => (
        <option key={file} value={file}>
          {file.split(/[\\/]/).pop()} ({file})
        </option>
      ))}
    </select>
  );

  return (
    <section aria-label="Docker Compose" className="p-3 bg-card border border-border rounded-xl shrink-0 space-y-2.5" data-tour="compose-panel">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-foreground">
          <Layers className="w-4 h-4 text-primary" /> Docker Compose
        </h2>
        {path ? (
          <span className="min-w-0 truncate font-mono text-xs text-muted-foreground" title={path}>
            {path.split(/[\\/]/).pop()}
          </span>
        ) : (
          <span className="text-xs text-muted-foreground">Escolha um arquivo para subir, parar e acompanhar os serviços dele.</span>
        )}
        <div className="ml-auto flex items-center gap-2">
          {recent}
          {path || c.isComposeExpanded ? (
            <button
              type="button"
              onClick={() => c.setIsComposeExpanded((prev) => !prev)}
              aria-expanded={c.isComposeExpanded}
              className="text-xs text-primary hover:underline cursor-pointer font-medium"
            >
              {c.isComposeExpanded ? 'Fechar opções' : 'Arquivo e opções'}
            </button>
          ) : (
            <button type="button" onClick={c.handleSelectComposeFile} className={UI_BUTTON_CLASS}>
              <FolderOpen className="w-4 h-4" /> Escolher docker-compose.yml
            </button>
          )}
        </div>
      </div>

      {c.isComposeExpanded && (
        <div className="flex flex-wrap items-end gap-3 pt-2.5 border-t border-border/50">
          <div className="flex-1 min-w-[260px]">
            <label htmlFor={`${id}-file`} className={LABEL}>
              Arquivo docker-compose.yml
            </label>
            <div className="flex gap-2">
              <input
                id={`${id}-file`}
                type="text"
                value={c.composeFilePath}
                onChange={(e) => c.setComposeFilePath(e.target.value)}
                className={`${FIELD} flex-1 min-w-0 font-mono`}
              />
              <button type="button" onClick={c.handleSelectComposeFile} className={UI_BUTTON_CLASS}>
                Procurar
              </button>
            </div>
          </div>
          <div>
            <label htmlFor={`${id}-profile`} className={LABEL}>
              Profile (opcional)
            </label>
            <input
              id={`${id}-profile`}
              type="text"
              value={c.composeProfile}
              onChange={(e) => c.setComposeProfile(e.target.value)}
              className={`${FIELD} w-40`}
            />
          </div>
          <label className={CHECK} title="docker compose up --build">
            <input type="checkbox" checked={c.composeBuild} onChange={(e) => c.setComposeBuild(e.target.checked)} className="cursor-pointer" />
            Refazer as imagens ao subir
          </label>
          <label className={CHECK} title="docker compose down -v">
            <input type="checkbox" checked={c.composeVolumes} onChange={(e) => c.setComposeVolumes(e.target.checked)} className="cursor-pointer" />
            Apagar também os volumes (dados)
          </label>
        </div>
      )}

      {path && (
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={c.handleComposeUp} disabled={busy} title="docker compose up" className={`${ACTION} bg-success/10 hover:bg-success/20 text-success`}>
            {c.isComposeRunning === 'up' ? <RotateCw className={spin(true)} /> : <Play className="w-3.5 h-3.5 fill-current" />} Subir
          </button>
          <button type="button" onClick={c.handleComposeRestart} disabled={busy} title="docker compose restart" className={`${ACTION} ${PLAIN}`}>
            <RotateCw className={spin(c.isComposeRestarting)} /> Reiniciar
          </button>
          <button type="button" onClick={c.handleComposeLogs} title="docker compose logs" className={`${ACTION} ${PLAIN}`}>
            <Terminal className="w-3.5 h-3.5" /> Logs
          </button>
          <button type="button" onClick={c.handleComposeStatus} disabled={c.isLoadingComposeStatus} title="docker compose ps" className={`${ACTION} ${PLAIN}`}>
            <RefreshCw className={spin(c.isLoadingComposeStatus)} /> Status
          </button>
          <button type="button" onClick={c.handleComposeDown} disabled={busy} title="docker compose down" className={`${ACTION} bg-danger/10 hover:bg-danger/20 text-danger`}>
            {c.isComposeRunning === 'down' ? <RotateCw className={spin(true)} /> : <Square className="w-3.5 h-3.5 fill-current" />} Derrubar
          </button>
          {c.composeVolumes && (
            <span className="flex items-center gap-1 text-xs font-medium text-danger">
              <AlertTriangle className="w-3.5 h-3.5" /> Derrubar também apaga os dados dos volumes
            </span>
          )}
        </div>
      )}

      {c.composeServices.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {c.composeServices.map((s) => (
            <span
              key={s.name}
              className={`text-2xs font-mono px-2 py-0.5 rounded-md border ${
                s.state.toLowerCase().includes('running') ? 'bg-success/10 border-success/30 text-success' : 'bg-muted/80 border-border text-muted-foreground'
              }`}
            >
              {s.name}: {s.state}
            </span>
          ))}
        </div>
      )}

      {c.composeOutput && (
        <pre
          ref={c.composeOutputRef}
          className="max-h-32 overflow-auto bg-muted/60 text-foreground text-2xs font-mono p-2.5 rounded-lg whitespace-pre-wrap border border-border/70"
        >
          {c.composeOutput}
        </pre>
      )}
    </section>
  );
};
