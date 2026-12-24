import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Settings } from 'lucide-react';
import type { ProcessStatus, ServiceStatus } from '../../../../shared/types';
import { serviceStateLabel } from '../../utils/environmentStepDisplay';
import { EmptyState, UI_BUTTON_CLASS } from '../ui/LoadState';

interface DiagnosticsPanelProps {
  services: ServiceStatus[];
  processes: ProcessStatus[];
  /** Há itens cadastrados nas Configurações: sem leitura deles ainda, o painel não pode dizer que a lista está vazia. */
  hasTracked: boolean;
  actionLoading: string | null;
  onStartService: (name: string) => void;
  onStopService: (name: string) => void;
  onBatchStart: () => void;
  onBatchStop: () => void;
  onKillProcess: (process: ProcessStatus) => void;
  onNavigateToSettings?: () => void;
}

const BTN = 'px-2 py-1 rounded-lg text-2xs font-bold transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';
const STOP = `${BTN} bg-danger/10 hover:bg-danger/20 text-danger`;
const START = `${BTN} bg-success/10 hover:bg-success/20 text-success`;
const ROW = 'p-2 bg-card/60 border border-border/60 rounded-lg flex items-center justify-between gap-2 text-xs';

/** Seção recolhível: serviços do Windows e processos que a pessoa escolheu monitorar. */
export const DiagnosticsPanel: React.FC<DiagnosticsPanelProps> = ({
  services,
  processes,
  hasTracked,
  actionLoading,
  onStartService,
  onStopService,
  onBatchStart,
  onBatchStop,
  onKillProcess,
  onNavigateToSettings
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const runningServices = services.filter((s) => s.state === 'RUNNING').length;
  const startableServices = services.filter((s) => s.state !== 'RUNNING' && s.state !== 'NOT_INSTALLED').length;
  const runningProcesses = processes.filter((p) => p.isRunning).length;
  const Chevron = isOpen ? ChevronUp : ChevronDown;

  return (
    <div className="bg-card border border-border rounded-[14px] shadow-xs px-5 py-4 flex flex-col space-y-2">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
        className="flex items-center gap-2 text-sm font-semibold text-foreground cursor-pointer"
      >
        Serviços e processos monitorados
        {hasTracked && (
          <span className="ml-auto text-[13px] font-normal text-muted-foreground">
            {runningServices + runningProcesses} de {services.length + processes.length} rodando
          </span>
        )}
        <Chevron className={`w-3.5 h-3.5 ${hasTracked ? '' : 'ml-auto'}`} />
      </button>

      {isOpen && !hasTracked && (
        <EmptyState
          title="Nada monitorado ainda"
          description="Escolha os serviços do Windows e os processos que você costuma ligar, parar ou encerrar."
          action={
            onNavigateToSettings && (
              <button type="button" onClick={onNavigateToSettings} className={UI_BUTTON_CLASS}>
                <Settings className="w-3.5 h-3.5" /> Escolher
              </button>
            )
          }
          className="py-4"
        />
      )}

      {isOpen && hasTracked && services.length + processes.length === 0 && (
        <p className="pt-2 border-t border-border/50 text-xs text-muted-foreground">O estado deles ainda não foi lido.</p>
      )}

      {isOpen && services.length > 0 && (
        <div className="space-y-1.5 pt-2 border-t border-border/50">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold text-muted-foreground">Serviços do Windows</h3>
            <div className="flex items-center gap-1.5">
              {runningServices > 0 && (
                <button type="button" onClick={onBatchStop} disabled={actionLoading === 'batch-stop-srv'} className={STOP}>
                  Parar todos
                </button>
              )}
              {startableServices > 0 && (
                <button type="button" onClick={onBatchStart} disabled={actionLoading === 'batch-start-srv'} className={START}>
                  Iniciar todos
                </button>
              )}
            </div>
          </div>
          {services.map((srv) => {
            const isRunning = srv.state === 'RUNNING';
            return (
              <div key={srv.name} className={ROW}>
                <span className="flex items-center gap-2 min-w-0">
                  <span className={`w-2 h-2 rounded-full shrink-0 ${isRunning ? 'bg-success' : 'bg-muted-foreground/40'}`} />
                  <span className="font-semibold text-foreground truncate">{srv.displayName || srv.name}</span>
                  <span className="text-2xs text-muted-foreground shrink-0">{serviceStateLabel(srv)}</span>
                </span>
                {isRunning ? (
                  <button type="button" onClick={() => onStopService(srv.name)} disabled={actionLoading === `stop-${srv.name}`} className={STOP}>
                    Parar
                  </button>
                ) : (
                  srv.state !== 'NOT_INSTALLED' && (
                    <button type="button" onClick={() => onStartService(srv.name)} disabled={actionLoading === `start-${srv.name}`} className={START}>
                      Iniciar
                    </button>
                  )
                )}
              </div>
            );
          })}
        </div>
      )}

      {isOpen && processes.length > 0 && (
        <div className="space-y-1.5 pt-2 border-t border-border/50">
          <h3 className="text-xs font-semibold text-muted-foreground">Processos</h3>
          {processes.map((p) => (
            <div key={p.name} className={ROW}>
              <span className="truncate text-foreground">
                {p.displayName || p.name}
                {p.pid && <span className="ml-2 text-2xs font-mono text-muted-foreground">PID {p.pid}</span>}
              </span>
              {p.isRunning ? (
                <button type="button" onClick={() => onKillProcess(p)} disabled={actionLoading === `kill-${p.name}`} className={STOP}>
                  Encerrar
                </button>
              ) : (
                <span className="text-2xs text-muted-foreground shrink-0">Não está rodando</span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
