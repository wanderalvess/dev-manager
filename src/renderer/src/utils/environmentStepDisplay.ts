import type { AutomationStep, PortStatus, ProcessStatus, ServiceStatus } from '../../../shared/types';
import { resolveStepRuntimeTarget, type StepRuntimeTarget } from './environmentPageUtils';

/** Rótulo curto do modo de execução; o terceiro modo muda de nome conforme o tipo de etapa. */
export function getLaunchModeLabel(type: 'karaf' | 'command', launchMode: string): string {
  if (launchMode === 'wt') return 'WT Abas';
  if (launchMode === 'cmd') return 'CMD';
  return type === 'karaf' ? 'Console' : 'Background';
}

/** `off`: desmarcada, não roda com o ambiente. */
export type StepStatus = 'current' | 'done' | 'pending' | 'off';

export interface StepState {
  step: AutomationStep;
  status: StepStatus;
  runtime: StepRuntimeTarget;
}

interface StepStatesContext {
  isRunningProfile: boolean;
  currentRunningStepId: string | null;
  services: ServiceStatus[];
  processes: ProcessStatus[];
  ports: PortStatus[];
  karafDebugPort?: number;
}

/** O alvo da etapa já está como ela deixaria: porta no ar, serviço no estado pedido, processo encerrado, porta livre. */
function isTargetSatisfied(step: AutomationStep, runtime: StepRuntimeTarget, ports: PortStatus[]): boolean {
  switch (step.type) {
    case 'service-start':
      return runtime.service?.state === 'RUNNING';
    case 'service-stop':
      return runtime.service?.state === 'STOPPED' || runtime.service?.state === 'NOT_INSTALLED';
    case 'kill-process':
      return runtime.process?.isRunning === false;
    case 'kill-port':
      // Porta ainda não lida não conta como livre
      return !runtime.isPortActive && ports.some((p) => p.port === runtime.targetPort);
    default:
      return runtime.isPortActive;
  }
}

/** Estado de cada etapa do perfil. É a única fonte da trilha e dos cartões, para os dois nunca se contradizerem. */
export function resolveStepStates(steps: AutomationStep[], context: StepStatesContext): StepState[] {
  const { isRunningProfile, currentRunningStepId, ports } = context;
  const currentIndex = isRunningProfile ? steps.findIndex((s) => s.id === currentRunningStepId) : -1;

  return steps.map((step, index) => {
    const runtime = resolveStepRuntimeTarget(step, context);
    let status: StepStatus = 'pending';
    if (step.enabled === false) status = 'off';
    else if (index === currentIndex) status = 'current';
    else if (index < currentIndex || isTargetSatisfied(step, runtime, ports)) status = 'done';
    return { step, status, runtime };
  });
}

export interface StepActionSet {
  /** Verbo do botão que executa a etapa; ausente quando ela só encerra algo. */
  run?: string;
  stop?: string;
  restart?: boolean;
  /** Serviço do Windows: um botão só, que segue o estado real (Iniciar/Parar). */
  service?: boolean;
}

/** Botões que fazem efeito em cada tipo de etapa. */
export function getStepActions(step: AutomationStep): StepActionSet {
  switch (step.type) {
    case 'service-start':
    case 'service-stop':
      return { service: true };
    case 'kill-process':
      return { stop: 'Encerrar' };
    case 'ide':
    case 'browser':
      return { run: 'Abrir' };
    case 'db-query':
      return { run: 'Executar SQL' };
    case 'kill-port':
      return { run: 'Liberar porta' };
    case 'command': {
      const canStop = Boolean(step.port) || /docker\s+start\s+[a-zA-Z0-9_-]+/i.test(step.command || '');
      return canStop ? { run: 'Subir', stop: 'Parar', restart: true } : { run: 'Subir' };
    }
    default:
      return { run: 'Subir', stop: 'Parar', restart: true };
  }
}

const SERVICE_STATE_LABEL: Record<ServiceStatus['state'], string> = {
  RUNNING: 'Em execução',
  STOPPED: 'Parado',
  START_PENDING: 'Iniciando',
  STOP_PENDING: 'Parando',
  NOT_INSTALLED: 'Não instalado',
  UNKNOWN: 'Estado desconhecido'
};

export const serviceStateLabel = (service?: ServiceStatus): string => SERVICE_STATE_LABEL[service?.state ?? 'UNKNOWN'] ?? SERVICE_STATE_LABEL.UNKNOWN;

/** Só os itens que a pessoa marcou para monitorar, sem os que o status trouxe por causa das etapas do perfil. */
export function filterTracked<T extends { name: string }>(items: T[], tracked?: { name: string; enabled: boolean }[]): T[] {
  const names = new Set((tracked ?? []).filter((t) => t.enabled !== false).map((t) => t.name.toLowerCase()));
  return items.filter((item) => names.has(item.name.toLowerCase()));
}

export const countActiveSteps = (steps?: AutomationStep[] | null): number => (steps ?? []).filter((s) => s.enabled !== false).length;

/** "2 de 3 etapas ativas": a mesma contagem em todo lugar da tela. */
export function formatActiveSteps(steps?: AutomationStep[] | null): string {
  const total = steps?.length ?? 0;
  if (total === 0) return 'nenhuma etapa';
  return `${countActiveSteps(steps)} de ${total} ${total === 1 ? 'etapa ativa' : 'etapas ativas'}`;
}

/** Por que não dá para subir o perfil agora; `null` quando dá. */
export function runBlockedReason(steps?: AutomationStep[] | null): string | null {
  if (!steps?.length) return 'Este perfil não tem etapas. Use Editar etapas para adicionar.';
  if (countActiveSteps(steps) === 0) return 'Nenhuma etapa ativa. Marque ao menos uma para subir o ambiente.';
  return null;
}

/** Mantém no máximo `limit` entradas (as mais recentes) para o console não estourar memória. */
export function appendCapped<T>(prev: T[], entry: T, limit = 1000): T[] {
  const next = [...prev, entry];
  return next.length > limit ? next.slice(next.length - limit) : next;
}
