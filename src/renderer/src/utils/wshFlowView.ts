import { WSH_CATEGORY_ORDER, findFlowByRoute, flowLabel, type WshFlow } from '../../../shared/wshFlowCatalog';
import type { WshRoute, WshScheduleInfo } from '../../../shared/wshMonitorTypes';

/** Apresentação pura do catálogo de fluxos no Monitor do WSH: o filtro agrupado e a ficha do fluxo. */

export interface WshRouteOption {
  id: number;
  label: string;
}

export interface WshRouteGroup {
  category: string;
  options: WshRouteOption[];
}

const OTHERS = 'Outros fluxos';

/** Rotas do banco viram "FLUXO-09 · Produto", agrupadas por categoria na ordem do catálogo; o resto vai para "Outros fluxos". */
export function groupWshRoutes(routes: WshRoute[]): WshRouteGroup[] {
  const groups = new Map<string, (WshRouteOption & { order: string })[]>();
  for (const route of routes) {
    const flow = findFlowByRoute(route.name);
    const category = flow?.category ?? OTHERS;
    const list = groups.get(category) ?? [];
    list.push({ id: route.id, label: flow ? flowLabel(flow) : route.name, order: flow ? flow.id : route.name });
    groups.set(category, list);
  }
  const order = [...WSH_CATEGORY_ORDER, OTHERS] as string[];
  return [...groups.entries()]
    .sort(([a], [b]) => order.indexOf(a) - order.indexOf(b))
    .map(([category, options]) => ({
      category,
      options: options.sort((a, b) => a.order.localeCompare(b.order)).map(({ id, label }) => ({ id, label }))
    }));
}

const DIRECTION_TEXT: Record<WshFlow['direction'], string> = {
  envio: 'Envio: WinThor → PDVSync',
  recebimento: 'Recebimento pelo ERP: PDVSync → WinThor',
  monitor: 'Monitor de status',
  utilitario: 'Utilitário'
};

/** A ficha do fluxo em pares rótulo/valor, só com o que o catálogo sabe. */
export function flowFacts(flow: WshFlow): { label: string; value: string }[] {
  const facts: { label: string; value: string }[] = [{ label: 'Sentido', value: DIRECTION_TEXT[flow.direction] }];
  if (flow.apiPath) facts.push({ label: 'API do WinThor', value: `${flow.apiPath}${flow.apiProject ? ` (${flow.apiProject})` : ''}` });
  if (flow.oracleTables?.length) facts.push({ label: 'Tabelas Oracle', value: flow.oracleTables.join(', ') });
  if (flow.pdvTables?.length) facts.push({ label: 'Tabelas do PDVOmni', value: flow.pdvTables.join(', ') });
  if (flow.scheduled) facts.push({ label: 'Agendamento', value: 'Roda sozinho; o intervalo é configurado em cada cliente' });
  return facts;
}

/** 300 → "5 min", 5 → "5 s", 5400 → "1 h 30 min". */
export function formatSeconds(seconds: number): string {
  if (seconds < 60) return `${seconds} s`;
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const rest = seconds % 60;
  return [hours && `${hours} h`, minutes && `${minutes} min`, rest && `${rest} s`].filter(Boolean).join(' ');
}

export interface ScheduleFact {
  label: string;
  value: string;
  warning: boolean;
}

/** O agendamento lido do ambiente, um par por fluxo que usa a rota. Rota parada ou sem agendamento vira aviso. */
export function scheduleFacts(info: WshScheduleInfo): ScheduleFact[] {
  if (info.flows.length === 0) {
    return [{ label: 'Neste ambiente', value: 'A rota não está em nenhum fluxo do WSH: nada a dispara.', warning: true }];
  }
  return info.flows.map((flow) => {
    const steps = `${flow.activeSteps} de ${flow.totalSteps} passo(s) ativo(s)`;
    const when = flow.schedules.length
      ? flow.schedules
          .map((s) => `a cada ${s.intervalSeconds !== undefined ? formatSeconds(s.intervalSeconds) : '?'}${s.initialDelaySeconds ? ` (começa ${formatSeconds(s.initialDelaySeconds)} após o WSH subir)` : ''} pelo agendamento "${s.name}"`)
          .join('; ')
      : 'sem agendamento: só roda quando outro fluxo ou alguém o dispara';
    const off = flow.activeSteps === 0;
    const value = flow.routeActive
      ? `${when} · ${steps}`
      : off
        ? `Fluxo desligado neste ambiente: nenhum passo com ATIVO = S, então não roda até ser ativado no WSH · ${steps}`
        : `Passo desta rota inativo (ATIVO = N): o WSH pula a rota · ${steps}`;
    const label = flow.id !== undefined ? `Fluxo ${flow.id} "${flow.name}" neste ambiente` : `Fluxo "${flow.name}" neste ambiente`;
    return { label, value, warning: !flow.routeActive };
  });
}
