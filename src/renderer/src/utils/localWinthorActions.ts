import type { LocalServiceInfo, LocalWinthorStatus } from '../../../shared/localWinthorEnv';
import { getAppPage } from './appPages';

export type LocalRole = 'oracle' | 'wta' | 'wsh';

export interface LocalStep {
  role: LocalRole;
  /** Nome para a faixa de progresso ("Banco Oracle") */
  label: string;
  /** Serviços do Windows a ligar ou parar, na ordem */
  services: string[];
  /** O que esperar antes do próximo passo: o serviço mudar de estado ou o login do WTA responder (a porta abre antes, e o WSH depende do login) */
  wait: 'service' | 'wta-login';
}

export interface LocalPlan {
  steps: LocalStep[];
  /** O que o Hub não faz por conta própria e a pessoa precisa saber */
  notes: string[];
}

export const LOCAL_ROLE_LABEL: Record<LocalRole, string> = { oracle: 'Banco Oracle', wta: 'Servidor WTA', wsh: 'WinThor Hub (WSH)' };

const up = (s?: LocalServiceInfo) => s?.state === 'RUNNING';
const stoppedNames = (...list: (LocalServiceInfo | undefined)[]) => list.filter((s): s is LocalServiceInfo => Boolean(s) && !up(s)).map((s) => s.name);

/** O WTA responde sem o serviço: está de pé pelo karaf.bat (ou é outro processo na mesma porta, como um container). */
export const wtaRunsOutsideService = (status: LocalWinthorStatus) => !up(status.wta.service) && status.wta.httpOpen;

/**
 * Ordem de subida do ambiente local: banco (listener e instância) → WTA → WSH, pulando o que já está no ar.
 * Com `wtaByBat`, o Hub liga só o banco: o WTA sobe pelo karaf.bat (debug) e não pode disputar as portas com o serviço.
 */
export function localStartPlan(status: LocalWinthorStatus, opts: { wtaByBat?: boolean } = {}): LocalPlan {
  const steps: LocalStep[] = [];
  const notes: string[] = [];

  const oracle = stoppedNames(status.oracle.listener, status.oracle.service);
  const external = status.oracle.service ? undefined : status.oracle.external;
  // Sem o banco, o WTA sobe quebrado e não se recupera sozinho: melhor não ligar nada
  if (external && !external.reachable) {
    notes.push(`O banco em ${external.host}:${external.port} (configurado no ${external.from}) não responde, e o Hub não tem como ligá-lo por aqui. Se ele está em container, ligue-o em Ambiente Docker; depois clique em Subir WinThor de novo.`);
    return { steps, notes };
  }
  if (status.oracle.service && oracle.length) steps.push({ role: 'oracle', label: LOCAL_ROLE_LABEL.oracle, services: oracle, wait: 'service' });
  if (!status.oracle.service && !external) notes.push('Não achei o serviço do banco Oracle (OracleService<SID>) nesta máquina.');

  const wtaUp = up(status.wta.service) || status.wta.httpOpen;
  if (opts.wtaByBat) {
    if (!wtaUp) notes.push(`O WTA ficou para você: suba pelo karaf.bat (tela ${getAppPage('karaf').label}, modo debug). Depois ligue o WSH pelo cartão dele.`);
    return { steps, notes };
  }
  if (!wtaUp) {
    if (status.wta.service) steps.push({ role: 'wta', label: LOCAL_ROLE_LABEL.wta, services: [status.wta.service.name], wait: status.wta.httpPort ? 'wta-login' : 'service' });
    else notes.push('Não achei o serviço WinThor (WTA) nesta máquina; o WSH depende dele.');
  } else if (wtaRunsOutsideService(status)) {
    notes.push(`O WTA já responde na porta ${status.wta.httpPort} sem o serviço (karaf.bat ou container): o serviço WinThor não foi ligado.`);
  }

  const wtaWillBeUp = wtaUp || Boolean(status.wta.service);
  const startsWsh = status.wsh.service && !up(status.wsh.service) && wtaWillBeUp;
  // WTA já de pé, mas ainda sem login: nada a ligar nele, só esperar antes do WSH
  if (startsWsh && wtaUp && status.wta.httpPort && status.wta.loginReady !== true) steps.push({ role: 'wta', label: LOCAL_ROLE_LABEL.wta, services: [], wait: 'wta-login' });
  if (startsWsh && status.wsh.service) steps.push({ role: 'wsh', label: LOCAL_ROLE_LABEL.wsh, services: [status.wsh.service.name], wait: 'service' });
  return { steps, notes };
}

/** Parada do ambiente local: WSH e depois o WTA. O banco fica ligado (outras ferramentas usam; para ele há o cartão). */
export function localStopPlan(status: LocalWinthorStatus): LocalPlan {
  const steps: LocalStep[] = [];
  const notes: string[] = [];
  if (up(status.wsh.service)) steps.push({ role: 'wsh', label: LOCAL_ROLE_LABEL.wsh, services: [status.wsh.service!.name], wait: 'service' });
  if (up(status.wta.service)) steps.push({ role: 'wta', label: LOCAL_ROLE_LABEL.wta, services: [status.wta.service!.name], wait: 'service' });
  else if (wtaRunsOutsideService(status)) notes.push('O WTA está rodando fora do serviço (karaf.bat ou container): pare por onde ele foi iniciado.');
  return { steps, notes };
}

/** Liga ou para uma peça só (os botões dos cartões). */
export function localRolePlan(status: LocalWinthorStatus, role: LocalRole, action: 'start' | 'stop'): LocalPlan {
  const label = LOCAL_ROLE_LABEL[role];
  if (role === 'oracle') {
    const all = [status.oracle.listener, status.oracle.service].filter((s): s is LocalServiceInfo => Boolean(s));
    // Parar: a instância antes do listener
    const services = action === 'start' ? all.filter((s) => !up(s)).map((s) => s.name) : all.filter(up).map((s) => s.name).reverse();
    return { steps: services.length ? [{ role, label, services, wait: 'service' }] : [], notes: [] };
  }
  if (role === 'wta') {
    if (wtaRunsOutsideService(status)) {
      return { steps: [], notes: [action === 'start' ? `A porta ${status.wta.httpPort} já responde sem o serviço (karaf.bat ou container): ligar o serviço WinThor agora disputaria as mesmas portas.` : 'O WTA está rodando fora do serviço (karaf.bat ou container): pare por onde ele foi iniciado.'] };
    }
    const service = status.wta.service;
    if (!service || up(service) === (action === 'start')) return { steps: [], notes: [] };
    return { steps: [{ role, label, services: [service.name], wait: action === 'start' && status.wta.httpPort ? 'wta-login' : 'service' }], notes: [] };
  }
  const service = status.wsh.service;
  if (!service || up(service) === (action === 'start')) return { steps: [], notes: [] };
  const notes = action === 'start' && !(up(status.wta.service) || status.wta.httpOpen) ? ['O WTA não está no ar: o WSH depende dele e pode não conseguir trabalhar até o WTA subir.'] : [];
  if (action === 'start' && status.wta.httpOpen && status.wta.loginReady === false) notes.push('O login do WTA ainda não responde: o WSH pode ficar reiniciando até lá. Se ele não firmar, pare-o e ligue de novo depois do login.');
  return { steps: [{ role, label, services: [service.name], wait: 'service' }], notes };
}

/** O passo terminou? Lido do estado mais recente dos serviços. */
export function localStepDone(status: LocalWinthorStatus, step: LocalStep, action: 'start' | 'stop'): boolean {
  const all = [status.oracle.service, status.oracle.listener, status.wta.service, status.wsh.service].filter((s): s is LocalServiceInfo => Boolean(s));
  const states = step.services.map((name) => all.find((s) => s.name === name)?.state);
  if (action === 'stop') return states.every((s) => s === 'STOPPED');
  if (!states.every((s) => s === 'RUNNING')) return false;
  return step.wait === 'wta-login' ? status.wta.httpOpen && status.wta.loginReady === true : true;
}
