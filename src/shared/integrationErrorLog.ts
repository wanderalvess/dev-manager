import type { IntegrationTraceListItem } from './integrationTypes';
import { stepLabel } from './integrationTypes';
import type { WshItem } from './wshMonitorTypes';

/**
 * Log de erros da integração para analisar: junta o que o WSH recusou (PCINTEGRACAOCORE, status de erro) e os lotes
 * que o rastreio marcou com a etapa que quebrou. Lógica pura: a tela e o relatório usam as mesmas entradas.
 */

export type ErrorLogSource = 'wsh' | 'trace';

export interface ErrorLogEntry {
  id: string;
  at: number;
  source: ErrorLogSource;
  flow: string;
  batch?: string;
  /** Motivo em uma linha, o que a pessoa lê primeiro. */
  message: string;
}

const MESSAGE_LIMIT = 300;

const oneLine = (text: string | undefined) => (text ?? '').replace(/\s+/g, ' ').trim();

/** Motivo de um item recusado: o erro do PDVSync que cita o item, senão o erro da mesma requisição, senão o texto gravado. */
function wshMessage(item: WshItem): string {
  const errors = item.ownErrors.length > 0 ? item.ownErrors : (item.observation?.errors ?? []);
  if (errors.length > 0) {
    return errors.map((error) => `${error.field}: ${error.messages.join('; ')}`).join(' | ').slice(0, MESSAGE_LIMIT);
  }
  const raw = oneLine(item.observation?.raw);
  return raw ? raw.slice(0, MESSAGE_LIMIT) : item.statusLabel;
}

export function wshErrorEntries(items: WshItem[]): ErrorLogEntry[] {
  return items
    .filter((item) => item.tone === 'error')
    .map((item) => ({
      id: `wsh-${item.id}`,
      at: item.createdAt ?? item.updatedAt ?? 0,
      source: 'wsh' as const,
      flow: item.route,
      ...(item.internalId ? { batch: item.internalId } : {}),
      message: wshMessage(item)
    }));
}

/** Lotes do rastreio que pararam numa etapa; os que deram certo ficam fora do log. */
export function traceErrorEntries(traces: IntegrationTraceListItem[]): ErrorLogEntry[] {
  return traces
    .filter((trace) => trace.brokenAt !== undefined)
    .map((trace) => ({
      id: `trace-${trace.id}`,
      at: trace.startedAt,
      source: 'trace' as const,
      flow: trace.flowName ?? trace.flowId,
      ...(trace.batchNumber ? { batch: trace.batchNumber } : {}),
      message: `O rastreio parou em: ${stepLabel(trace.brokenAt as string)}`
    }));
}

/** Mais recente primeiro; empate mantém a ordem da fonte. */
export function sortErrorLog(entries: ErrorLogEntry[]): ErrorLogEntry[] {
  return [...entries].sort((a, b) => b.at - a.at);
}

export interface ErrorGroup {
  message: string;
  count: number;
  /** Fluxo mais frequente neste motivo, para saber onde concentra. */
  flow: string;
  lastAt: number;
}

/** Agrupa pelo motivo: o que mais se repete aparece primeiro. */
export function groupErrors(entries: ErrorLogEntry[]): ErrorGroup[] {
  const groups = new Map<string, { count: number; flows: Map<string, number>; lastAt: number }>();
  for (const entry of entries) {
    const group = groups.get(entry.message) ?? { count: 0, flows: new Map<string, number>(), lastAt: 0 };
    group.count += 1;
    group.flows.set(entry.flow, (group.flows.get(entry.flow) ?? 0) + 1);
    group.lastAt = Math.max(group.lastAt, entry.at);
    groups.set(entry.message, group);
  }
  return [...groups.entries()]
    .map(([message, group]) => ({
      message,
      count: group.count,
      flow: [...group.flows.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? '',
      lastAt: group.lastAt
    }))
    .sort((a, b) => b.count - a.count || b.lastAt - a.lastAt);
}

/** Relatório em texto para colar na conversa ou no Jira. Não inclui credencial: as mensagens já vêm do banco e do PDVSync. */
export function errorLogReport(entries: ErrorLogEntry[], formatTime: (at: number) => string): string {
  const groups = groupErrors(entries);
  const lines = [`Log de erros da integração: ${entries.length} ocorrência(s).`, '', 'Motivos mais frequentes:'];
  for (const group of groups.slice(0, 20)) {
    lines.push(`- ${group.count}x ${group.message} (${group.flow}, último em ${formatTime(group.lastAt)})`);
  }
  lines.push('', 'Ocorrências:');
  for (const entry of sortErrorLog(entries)) {
    const source = entry.source === 'wsh' ? 'WSH' : 'Rastreio';
    lines.push(`- ${formatTime(entry.at)} [${source}] ${entry.flow}${entry.batch ? ` lote ${entry.batch}` : ''}: ${entry.message}`);
  }
  return lines.join('\n');
}
