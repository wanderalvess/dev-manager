import type { AppSettings, AutomationStep, AutomationStepType } from '../../shared/types';

const SERVICE_STEP_TYPES: AutomationStepType[] = ['service-start', 'service-stop'];
const PROCESS_STEP_TYPES: AutomationStepType[] = ['kill-process'];

interface NamedTarget {
  name: string;
  displayName: string;
  enabled: boolean;
}

/** Etapas do perfil ativo (ou do primeiro, quando o salvo não existe mais). */
export function activeProfileSteps(settings: Pick<AppSettings, 'automationProfiles' | 'activeProfileId'>): AutomationStep[] {
  const profiles = settings.automationProfiles ?? [];
  return (profiles.find((p) => p.id === settings.activeProfileId) ?? profiles[0])?.steps ?? [];
}

function withStepTargets<T extends NamedTarget>(tracked: T[], steps: AutomationStep[], types: AutomationStepType[]): (T | NamedTarget)[] {
  const result: (T | NamedTarget)[] = tracked.filter((item) => item.enabled !== false);
  const known = new Set(result.map((item) => item.name.toLowerCase()));
  for (const step of steps) {
    if (!types.includes(step.type)) continue;
    const name = (step.targetName || step.name || '').trim();
    if (!name || known.has(name.toLowerCase())) continue;
    known.add(name.toLowerCase());
    result.push({ name, displayName: name, enabled: true });
  }
  return result;
}

/** Serviços monitorados mais os citados nas etapas: sem isso, a etapa de um serviço fora da lista parece sempre parada. */
export const withStepServices = <T extends NamedTarget>(tracked: T[], steps: AutomationStep[]) =>
  withStepTargets(tracked, steps, SERVICE_STEP_TYPES);

/** Processos monitorados mais os citados nas etapas. */
export const withStepProcesses = <T extends NamedTarget>(tracked: T[], steps: AutomationStep[]) =>
  withStepTargets(tracked, steps, PROCESS_STEP_TYPES);

/** A etapa tem algo que o Hub consegue parar? Abrir IDE, navegador e SQL não deixam nada para encerrar. */
export const isStoppableStep = (step: AutomationStep): boolean =>
  Boolean(step.port) ||
  step.type === 'karaf' ||
  SERVICE_STEP_TYPES.includes(step.type) ||
  PROCESS_STEP_TYPES.includes(step.type) ||
  /docker\s+start\s+[a-zA-Z0-9_-]+/i.test(step.command || '');

/** PIDs por nome de executável, da saída de `tasklist /FO CSV /NH`. */
export function parseTasklistPids(stdout: string): Map<string, string[]> {
  const pids = new Map<string, string[]>();
  for (const line of stdout.split(/\r?\n/)) {
    const match = line.match(/^"([^"]+)","(\d+)"/);
    if (!match) continue;
    const key = match[1].toLowerCase();
    pids.set(key, [...(pids.get(key) ?? []), match[2]]);
  }
  return pids;
}
