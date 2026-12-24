import {
  ApmReceiverStatus,
  TraceSummary,
  TraceDetails,
  TraceSpan,
  getApmOtlpEndpoint,
  buildOtelJavaAgentProperties,
  DEFAULT_APM_SERVICE_NAME
} from '../../../shared/types';
import { APM_CRITICAL_MS, APM_FAST_MS, APM_SLOW_MS } from '../../../shared/apmThresholds';

export type FilterPreset = 'ALL' | 'ERRORS' | 'DB';
export type LatencySeverity = 'FAST' | 'NORMAL' | 'SLOW' | 'CRITICAL';
export type LatencyBracket = 'ALL' | LatencySeverity;
export type TraceSortOrder = 'time' | 'duration';
export type SpanTierCategory = 'http' | 'java' | 'jdbc';

export interface SpanTierInfo {
  category: SpanTierCategory;
  label: string;
  badgeClass: string;
  isSlow: boolean;
}

/** Faixa de uma duração. Toda cor, rótulo e filtro de lentidão do APM parte daqui. */
export function latencySeverity(durationMs: number): LatencySeverity {
  if (durationMs >= APM_CRITICAL_MS) return 'CRITICAL';
  if (durationMs >= APM_SLOW_MS) return 'SLOW';
  if (durationMs >= APM_FAST_MS) return 'NORMAL';
  return 'FAST';
}

/** Cor do texto de uma duração: só o que é lento ganha cor. */
export function latencyTextClass(durationMs: number): string {
  const severity = latencySeverity(durationMs);
  return severity === 'CRITICAL' ? 'text-danger' : severity === 'SLOW' ? 'text-warning' : 'text-foreground';
}

/** Fundo e texto do selo de uma duração. */
export function latencyBadgeClass(durationMs: number): string {
  const severity = latencySeverity(durationMs);
  if (severity === 'CRITICAL') return 'bg-danger/10 text-danger';
  if (severity === 'SLOW') return 'bg-warning/10 text-warning';
  return 'bg-muted text-foreground';
}

export function formatDuration(durationMs: number): string {
  return durationMs >= 1000 ? `${(durationMs / 1000).toFixed(2).replace('.', ',')} s` : `${durationMs} ms`;
}

/**
 * Categoriza um span em uma das 3 camadas principais da régua de tempo visual:
 * - Requisição HTTP (Entrada/Saída/Chamadas HTTP externas)
 * - Processamento Java (JVM / OSGi / Handlers CXF / Lógica de negócio)
 * - Queries JDBC (Banco de dados Oracle / PostgreSQL / MySQL)
 */
export function categorizeSpan(span: TraceSpan): SpanTierInfo {
  const isSlow = (span.durationMs || 0) >= APM_SLOW_MS;

  // 1. Queries JDBC no banco de dados
  if (span.dbStatement || (span.dbSystem && span.kind === 'CLIENT')) {
    return {
      category: 'jdbc',
      label: 'JDBC',
      badgeClass: 'bg-warning/15 text-warning border-warning/30',
      isSlow
    };
  }

  // 2. Processamento Java (spans internos, controllers, handlers, OSGi, serialização)
  if (
    span.kind === 'INTERNAL' ||
    span.attributes['code.namespace'] ||
    span.attributes['karaf.bundle.name'] ||
    span.attributes['cxf.operation']
  ) {
    return {
      category: 'java',
      label: 'Java',
      badgeClass: 'bg-primary/15 text-primary border-primary/30',
      isSlow
    };
  }

  // 3. Camada de Requisição HTTP (Server, Gateway, HTTP Clients externos)
  return {
    category: 'http',
    label: 'HTTP',
    badgeClass: 'bg-info/15 text-info border-info/30',
    isSlow
  };
}

/** Quantos traces há em cada faixa de duração. */
export type LatencySpectrumData = Record<LatencySeverity, number>;

export interface TimeBudgetData {
  httpMs: number;
  httpPct: number;
  javaMs: number;
  javaPct: number;
  jdbcMs: number;
  jdbcPct: number;
  httpSpansCount: number;
  javaSpansCount: number;
  jdbcSpansCount: number;
  hasDbBottleneck: boolean;
}

/** Conta os traces por faixa de duração. */
export function computeLatencySpectrum(traces: TraceSummary[]): LatencySpectrumData {
  const spectrum: LatencySpectrumData = { FAST: 0, NORMAL: 0, SLOW: 0, CRITICAL: 0 };
  for (const trace of traces) spectrum[latencySeverity(trace.durationMs)]++;
  return spectrum;
}

/**
 * Converte a decomposição de tempo calculada no backend em percentuais e durações exatas
 * para a régua de tempo visual do Waterfall: Requisição HTTP, Processamento Java e Queries JDBC no banco.
 */
export function computeTimeBudget(traceDetails: TraceDetails | null): TimeBudgetData | null {
  if (!traceDetails?.spans || traceDetails.spans.length === 0 || !traceDetails.breakdown) return null;
  const { totalMs, dbMs: dbTime, externalMs: clientHttpTime } = traceDetails.breakdown;
  const total = Math.max(1, totalMs || 1);

  // Valores da régua semântica
  const jdbcMs = traceDetails.breakdown.jdbcMs ?? dbTime;
  const rawHttpMs = traceDetails.breakdown.httpMs ?? clientHttpTime;
  const rawJavaMs = traceDetails.breakdown.javaMs ?? traceDetails.breakdown.appMs;

  const jdbcPct = Math.min(100, Math.round((jdbcMs / total) * 100));
  const httpPct = Math.min(100 - jdbcPct, Math.round((rawHttpMs / total) * 100));
  const javaPct = Math.max(0, 100 - jdbcPct - httpPct);

  // Contagem de spans por tier
  let httpSpansCount = 0;
  let javaSpansCount = 0;
  let jdbcSpansCount = 0;

  for (const span of traceDetails.spans) {
    const tier = categorizeSpan(span).category;
    if (tier === 'jdbc') jdbcSpansCount++;
    else if (tier === 'java') javaSpansCount++;
    else httpSpansCount++;
  }

  return {
    httpMs: rawHttpMs,
    httpPct,
    javaMs: rawJavaMs,
    javaPct,
    jdbcMs,
    jdbcPct,
    httpSpansCount,
    javaSpansCount,
    jdbcSpansCount,
    hasDbBottleneck: jdbcPct >= 50
  };
}

/**
 * Incorpora traces recebidos em tempo real à lista exibida: substitui versões antigas do mesmo
 * trace (ex.: o span raiz chegou depois dos filhos), mantém a ordem por início (mais recente
 * primeiro) — um trace antigo que recebeu um span atrasado não pula para o topo — e respeita o limite.
 */
export function mergeLiveTraces(current: TraceSummary[], incoming: TraceSummary[], limit: number): TraceSummary[] {
  if (incoming.length === 0) return current;
  const byId = new Map<string, TraceSummary>();
  for (const t of current) byId.set(t.traceId, t);
  for (const t of incoming) byId.set(t.traceId, t);
  return Array.from(byId.values())
    .sort((a, b) => b.startTimeUnixMs - a.startTimeUnixMs)
    .slice(0, Math.max(1, limit));
}

/** Com os traces chegando ao vivo, a lista inteira só é relida de tempos em tempos, para acertar o que se perdeu no caminho. */
export const TRACE_LIST_RESYNC_MS = 15_000;

interface TraceListReading {
  status: Pick<ApmReceiverStatus, 'totalIngestedSpans' | 'bufferSize'>;
  at: number;
}

/** Se a lista de traces (até milhares de itens) precisa ser relida, comparando o receptor agora com a última leitura. */
export function shouldReloadTraceList(last: TraceListReading | null, now: TraceListReading, hasLivePush: boolean): boolean {
  if (!last || !hasLivePush) return true;
  // Diminuiu: os traces foram apagados ou o receptor recomeçou, e a tela mostraria o que já não existe
  if (now.status.bufferSize < last.status.bufferSize || now.status.totalIngestedSpans < last.status.totalIngestedSpans) return true;
  const changed = now.status.totalIngestedSpans > last.status.totalIngestedSpans || now.status.bufferSize > last.status.bufferSize;
  return changed && now.at - last.at >= TRACE_LIST_RESYNC_MS;
}

/**
 * Texto completo da exceção de um span para copiar (tipo, mensagem e stacktrace).
 */
export function formatSpanErrorForClipboard(span: TraceSpan): string {
  const headline = [span.exception?.type, span.exception?.message].filter(Boolean).join(': ');
  const stacktrace = span.exception?.stacktrace;
  // O stacktrace Java já começa com "Tipo: mensagem"; repetir a linha só polui a cópia
  if (stacktrace) return headline && !stacktrace.startsWith(headline) ? `${headline}\n${stacktrace}` : stacktrace;
  return headline || span.statusMessage || '';
}

/**
 * Snippets da tela "Como Conectar", montados a partir da porta real do receptor e do nome de
 * serviço configurado (`apmServiceName`), para o comando copiado já sair com os valores do usuário.
 */
export function buildApmSetupSnippets(port: number, serviceName: string = DEFAULT_APM_SERVICE_NAME) {
  const endpoint = getApmOtlpEndpoint(port);
  const agentOptions = ['-javaagent:opentelemetry-javaagent.jar', ...buildOtelJavaAgentProperties(port, serviceName)];
  const curlBody = '[{"traceId":"trace-manual-01","spanId":"span-manual-01","name":"GET /api/v1/ping","serviceName":"meu-servico","durationMs":42,"httpStatusCode":200}]';

  return {
    endpoint,
    tracesUrl: `${endpoint}/v1/traces`,
    karafDisplay: `set JAVA_OPTS=%JAVA_OPTS% ${agentOptions.join(' ^\n  ')}`,
    karafCopy: `set JAVA_OPTS=%JAVA_OPTS% ${agentOptions.join(' ')}`,
    curlDisplay: [
      `curl -X POST ${endpoint}/v1/traces \\`,
      '  -H "Content-Type: application/json" \\',
      `  -d '${curlBody}'`
    ].join('\n'),
    // Aspas duplas escapadas: o cmd.exe do Windows não reconhece aspas simples
    curlCopy: `curl -X POST ${endpoint}/v1/traces -H "Content-Type: application/json" -d "${curlBody.replace(/"/g, '\\"')}"`,
    powershellCopy: `Invoke-RestMethod -Uri "${endpoint}/v1/traces" -Method POST -ContentType "application/json" -Body '{"resourceSpans":[{"resource":{"attributes":[{"key":"service.name","value":{"stringValue":"winthor-teste"}}]},"scopeSpans":[{"spans":[{"traceId":"4bf92f3577b34da6a3ce929d0e0e4736","spanId":"00f067aa0ba902b7","name":"GET /teste-cockpit","kind":2,"startTimeUnixNano":"1711200000000000000","endTimeUnixNano":"1711200000085000000","status":{"code":1}}]}]}]}'`,
    nodeDisplay: [
      "const { OTLPTraceExporter } = require('@opentelemetry/exporter-trace-otlp-http');",
      'const traceExporter = new OTLPTraceExporter({',
      `  url: '${endpoint}/v1/traces',`,
      '});'
    ].join('\n')
  };
}

/**
 * Filtra lista de traces com suporte a busca textual, presets de estado, faixas de latência e ordenação.
 */
export function filterTraces(
  traces: TraceSummary[],
  options: {
    searchText?: string;
    preset?: FilterPreset;
    latencyBracket?: LatencyBracket;
    selectedService?: string;
    sortOrder?: TraceSortOrder;
  }
): TraceSummary[] {
  const { searchText, preset = 'ALL', latencyBracket = 'ALL', selectedService = 'ALL', sortOrder = 'time' } = options;
  const query = searchText?.trim().toLowerCase();

  const filtered = traces.filter((trace) => {
    // 1. Filtro por serviço
    if (selectedService !== 'ALL' && trace.serviceName !== selectedService) {
      return false;
    }

    // 2. Filtro por preset
    if (preset === 'ERRORS' && !trace.hasError) return false;
    if (preset === 'DB' && !trace.hasDatabaseQuery) return false;

    // 3. Filtro por faixa de duração
    if (latencyBracket !== 'ALL' && latencySeverity(trace.durationMs) !== latencyBracket) return false;

    // 4. Busca textual livre
    if (query) {
      const matchRoute = (trace.httpRoute || trace.rootSpanName || '').toLowerCase().includes(query);
      const matchTraceId = trace.traceId.toLowerCase().includes(query);
      const matchService = trace.serviceName.toLowerCase().includes(query);
      const matchMethod = (trace.httpMethod || '').toLowerCase().includes(query);
      if (!matchRoute && !matchTraceId && !matchService && !matchMethod) {
        return false;
      }
    }

    return true;
  });

  if (sortOrder === 'duration') {
    filtered.sort((a, b) => b.durationMs - a.durationMs);
  }

  return filtered;
}

/**
 * Retorna classe semântica de cor e fundo para o método HTTP compatível com tema claro e escuro.
 */
export function getMethodBadgeClass(method?: string): string {
  switch (method?.toUpperCase()) {
    case 'GET':
      return 'text-info bg-info/15 border-info/30';
    case 'POST':
      return 'text-success bg-success/15 border-success/30';
    case 'PUT':
    case 'PATCH':
      return 'text-warning bg-warning/15 border-warning/30';
    case 'DELETE':
      return 'text-danger bg-danger/15 border-danger/30';
    default:
      return 'text-muted-foreground bg-muted/40 border-border/60';
  }
}

/**
 * Retorna classe semântica de cor para código HTTP e erro com alto contraste no claro e escuro.
 */
export function getStatusBadgeClass(code?: number, hasError?: boolean): string {
  if (hasError || (code && code >= 500)) {
    return 'text-danger bg-danger/15 border-danger/30';
  }
  if (code && code >= 400) {
    return 'text-warning bg-warning/15 border-warning/30';
  }
  if (code && code >= 300) {
    return 'text-info bg-info/15 border-info/30';
  }
  return 'text-success bg-success/15 border-success/30';
}

/**
 * Navegação de teclado por traces (seta acima / abaixo / j / k).
 */
export function findNextTraceId(
  traces: TraceSummary[],
  currentTraceId: string | null,
  direction: 'next' | 'prev'
): string | null {
  if (traces.length === 0) return null;
  if (!currentTraceId) return traces[0].traceId;

  const currentIndex = traces.findIndex((t) => t.traceId === currentTraceId);
  if (currentIndex === -1) return traces[0].traceId;

  if (direction === 'next') {
    const nextIdx = Math.min(traces.length - 1, currentIndex + 1);
    return traces[nextIdx].traceId;
  } else {
    const prevIdx = Math.max(0, currentIndex - 1);
    return traces[prevIdx].traceId;
  }
}

/**
 * Realce simples e seguro de palavras-chave SQL para exibição em cockpit.
 * Retorna lista de spans com estilo semântico para keywords WinThor/Oracle.
 */
export function splitSqlTokens(sql: string): Array<{ text: string; isKeyword: boolean }> {
  if (!sql) return [];

  const KEYWORDS = new Set([
    'SELECT', 'FROM', 'WHERE', 'AND', 'OR', 'JOIN', 'LEFT', 'RIGHT', 'INNER', 'OUTER',
    'ON', 'GROUP', 'BY', 'ORDER', 'ASC', 'DESC', 'INSERT', 'INTO', 'VALUES',
    'UPDATE', 'SET', 'DELETE', 'IN', 'NOT', 'NULL', 'IS', 'LIKE', 'BETWEEN',
    'HAVING', 'LIMIT', 'OFFSET', 'ROWNUM', 'UNION', 'ALL', 'AS', 'CASE', 'WHEN',
    'THEN', 'ELSE', 'END', 'EXISTS', 'COUNT', 'SUM', 'AVG', 'MIN', 'MAX', 'DISTINCT'
  ]);

  // As alternativas cobrem todo caractere (identificador, número, símbolo, espaço): um trecho sem
  // alternativa seria pulado pelo exec e sumiria da exibição (ex.: os números de VALUES (1, 2))
  const regex = /([A-Za-z_][A-Za-z0-9_]*|\d+|[^\sA-Za-z0-9_]+|\s+)/g;
  const tokens: Array<{ text: string; isKeyword: boolean }> = [];
  let match: RegExpExecArray | null;

  while ((match = regex.exec(sql)) !== null) {
    const word = match[0];
    const isKeyword = KEYWORDS.has(word.toUpperCase());
    tokens.push({ text: word, isKeyword });
  }

  return tokens;
}
