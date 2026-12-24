import { describe, it, expect } from 'vitest';
import {
  buildApmSetupSnippets,
  categorizeSpan,
  computeLatencySpectrum,
  computeTimeBudget,
  filterTraces,
  findNextTraceId,
  formatSpanErrorForClipboard,
  getMethodBadgeClass,
  getStatusBadgeClass,
  latencyBadgeClass,
  latencySeverity,
  latencyTextClass,
  mergeLiveTraces,
  shouldReloadTraceList,
  splitSqlTokens,
  TRACE_LIST_RESYNC_MS
} from './apmUiUtils';
import { TraceSummary, TraceDetails, TraceSpan } from '../../../shared/types';

describe('shouldReloadTraceList', () => {
  const reading = (totalIngestedSpans: number, bufferSize: number, at = 0) => ({ status: { totalIngestedSpans, bufferSize }, at });

  it('parado, a lista inteira não é relida; com tráfego, só depois do intervalo', () => {
    expect(shouldReloadTraceList(reading(10, 2), reading(10, 2, TRACE_LIST_RESYNC_MS * 10), true)).toBe(false);
    expect(shouldReloadTraceList(reading(10, 2), reading(50, 9, 3000), true)).toBe(false);
    expect(shouldReloadTraceList(reading(10, 2), reading(50, 9, TRACE_LIST_RESYNC_MS), true)).toBe(true);
  });

  it('relê na hora na primeira vez, sem aviso ao vivo ou quando os traces foram apagados', () => {
    expect(shouldReloadTraceList(null, reading(0, 0), true)).toBe(true);
    expect(shouldReloadTraceList(reading(10, 2), reading(10, 2, 3000), false)).toBe(true);
    expect(shouldReloadTraceList(reading(10, 2), reading(0, 0, 3000), true)).toBe(true);
  });
});

describe('apmUiUtils', () => {
  const makeTrace = (partial: Partial<TraceSummary>): TraceSummary => ({
    traceId: 'tr-01',
    rootSpanName: 'GET /api/v1/pedidos',
    serviceName: 'karaf-winthor',
    startTimeUnixMs: Date.now(),
    durationMs: 50,
    spanCount: 3,
    hasError: false,
    errorCount: 0,
    hasDatabaseQuery: false,
    ...partial
  });

  const makeSpan = (partial: Partial<TraceSpan>): TraceSpan => ({
    traceId: 'tr-01',
    spanId: 's1',
    name: 'GET /api',
    kind: 'SERVER',
    serviceName: 'karaf',
    startTimeUnixMs: 1000,
    endTimeUnixMs: 1100,
    durationMs: 100,
    statusCode: 'OK',
    attributes: {},
    ...partial
  });

  describe('computeLatencySpectrum', () => {
    it('categoriza corretamente faixas de latência (<100, 100-400, 400-1000, >1000)', () => {
      const traces: TraceSummary[] = [
        makeTrace({ durationMs: 45 }),
        makeTrace({ durationMs: 250 }),
        makeTrace({ durationMs: 700 }),
        makeTrace({ durationMs: 1500 })
      ];

      expect(computeLatencySpectrum(traces)).toEqual({ FAST: 1, NORMAL: 1, SLOW: 1, CRITICAL: 1 });
    });

    it('retorna zeros para lista vazia', () => {
      expect(computeLatencySpectrum([])).toEqual({ FAST: 0, NORMAL: 0, SLOW: 0, CRITICAL: 0 });
    });

    it('a contagem de cada faixa é igual à lista filtrada por ela', () => {
      const traces = [99, 100, 399, 400, 999, 1000, 5000].map((durationMs) => makeTrace({ durationMs }));
      const spectrum = computeLatencySpectrum(traces);
      for (const bracket of ['FAST', 'NORMAL', 'SLOW', 'CRITICAL'] as const) {
        expect(filterTraces(traces, { latencyBracket: bracket })).toHaveLength(spectrum[bracket]);
      }
    });
  });

  describe('latencySeverity', () => {
    it('troca de faixa exatamente nos limites e só pinta o que é lento', () => {
      expect([99, 100, 399, 400, 999, 1000].map(latencySeverity)).toEqual([
        'FAST', 'NORMAL', 'NORMAL', 'SLOW', 'SLOW', 'CRITICAL'
      ]);
      expect(latencyTextClass(399)).toBe('text-foreground');
      expect(latencyTextClass(400)).toBe('text-warning');
      expect(latencyBadgeClass(400)).toContain('text-warning');
      expect(latencyTextClass(1000)).toBe('text-danger');
      expect(latencyBadgeClass(1000)).toContain('text-danger');
    });
  });

  describe('categorizeSpan', () => {
    it('classifica span com dbStatement ou dbSystem como jdbc', () => {
      const span = makeSpan({
        name: 'SELECT FROM PCPEDC',
        kind: 'CLIENT',
        dbStatement: 'SELECT * FROM PCPEDC',
        dbSystem: 'oracle',
        durationMs: 450
      });
      const res = categorizeSpan(span);
      expect(res.category).toBe('jdbc');
      expect(res.label).toBe('JDBC');
      expect(res.isSlow).toBe(true);
      expect(res.badgeClass).toContain('warning');
    });

    it('classifica span raiz HTTP ou SERVER como http', () => {
      const span = makeSpan({
        name: 'GET /winthor/api/v1/pedidos',
        kind: 'SERVER',
        httpMethod: 'GET',
        durationMs: 40
      });
      const res = categorizeSpan(span);
      expect(res.category).toBe('http');
      expect(res.label).toBe('HTTP');
      expect(res.isSlow).toBe(false);
      expect(res.badgeClass).toContain('info');
    });

    it('classifica span de processamento interno OSGi/Karaf como java', () => {
      const span = makeSpan({
        name: 'OrderProcessorService::process',
        kind: 'INTERNAL',
        durationMs: 120
      });
      const res = categorizeSpan(span);
      expect(res.category).toBe('java');
      expect(res.label).toBe('Java');
      expect(res.isSlow).toBe(false);
      expect(res.badgeClass).toContain('primary');
    });
  });

  describe('computeTimeBudget', () => {
    it('calcula percentual de banco de dados e aplicação com detecção de gargalo', () => {
      const details: TraceDetails = {
        summary: makeTrace({ durationMs: 100 }),
        spans: [
          makeSpan({
            spanId: 's1',
            name: 'GET /pedidos',
            kind: 'SERVER',
            startTimeUnixMs: 1000,
            durationMs: 100,
            serviceName: 'karaf'
          }),
          makeSpan({
            spanId: 's2',
            name: 'SELECT FROM PCPEDC',
            kind: 'CLIENT',
            startTimeUnixMs: 1010,
            durationMs: 80,
            serviceName: 'karaf',
            dbStatement: 'SELECT * FROM PCPEDC WHERE NUMPED = 1234'
          })
        ],
        rootTree: [],
        breakdown: { totalMs: 100, dbMs: 80, externalMs: 0, appMs: 20 }
      };

      const budget = computeTimeBudget(details);
      expect(budget).not.toBeNull();
      expect(budget?.jdbcMs).toBe(80);
      expect(budget?.hasDbBottleneck).toBe(true);
      expect(budget?.jdbcPct).toBe(80);
      expect(budget!.httpPct + budget!.javaPct + budget!.jdbcPct).toBe(100);
    });

    it('mantém a soma dos percentuais em 100 mesmo com arredondamento', () => {
      const budget = computeTimeBudget({
        summary: makeTrace({ durationMs: 3 }),
        spans: [makeSpan({})],
        rootTree: [],
        breakdown: { totalMs: 3, dbMs: 1, externalMs: 1, appMs: 1 }
      });
      expect(budget!.httpPct + budget!.javaPct + budget!.jdbcPct).toBe(100);
    });

    it('retorna null se não houver detalhes ou spans', () => {
      expect(computeTimeBudget(null)).toBeNull();
      expect(
        computeTimeBudget({
          summary: makeTrace({}),
          spans: [],
          rootTree: [],
          breakdown: { totalMs: 0, dbMs: 0, externalMs: 0, appMs: 0 }
        })
      ).toBeNull();
    });
  });

  describe('mergeLiveTraces', () => {
    it('substitui a versão antiga do trace e mantém a ordem por início, sem pular para o topo', () => {
      const current = [
        makeTrace({ traceId: 'new', startTimeUnixMs: 3000 }),
        makeTrace({ traceId: 'old', startTimeUnixMs: 1000, spanCount: 1 })
      ];
      const merged = mergeLiveTraces(current, [makeTrace({ traceId: 'old', startTimeUnixMs: 1000, spanCount: 5 })], 10);

      expect(merged.map((t) => t.traceId)).toEqual(['new', 'old']);
      expect(merged[1].spanCount).toBe(5);
    });

    it('insere traces novos na posição certa e respeita o limite', () => {
      const current = [makeTrace({ traceId: 'a', startTimeUnixMs: 3000 }), makeTrace({ traceId: 'b', startTimeUnixMs: 1000 })];
      const merged = mergeLiveTraces(current, [makeTrace({ traceId: 'c', startTimeUnixMs: 2000 })], 2);
      expect(merged.map((t) => t.traceId)).toEqual(['a', 'c']);
    });

    it('devolve a mesma lista quando não há novidades (evita re-render)', () => {
      const current = [makeTrace({ traceId: 'a' })];
      expect(mergeLiveTraces(current, [], 10)).toBe(current);
    });
  });

  describe('formatSpanErrorForClipboard', () => {
    it('copia o stacktrace completo sem repetir a linha de cabeçalho', () => {
      const span = makeSpan({
        exception: {
          type: 'java.sql.SQLException',
          message: 'ORA-00001',
          stacktrace: 'java.sql.SQLException: ORA-00001\n\tat Foo.bar(Foo.java:1)'
        }
      });
      expect(formatSpanErrorForClipboard(span)).toBe('java.sql.SQLException: ORA-00001\n\tat Foo.bar(Foo.java:1)');
    });

    it('usa a mensagem de status quando não há exceção registrada', () => {
      expect(formatSpanErrorForClipboard(makeSpan({ statusMessage: 'Timeout' }))).toBe('Timeout');
    });
  });

  describe('buildApmSetupSnippets', () => {
    it('monta os comandos com a porta real e 127.0.0.1', () => {
      const snippets = buildApmSetupSnippets(4400);
      expect(snippets.tracesUrl).toBe('http://127.0.0.1:4400/v1/traces');
      expect(snippets.curlCopy).toContain('http://127.0.0.1:4400/v1/traces');
      expect(snippets.powershellCopy).toContain('http://127.0.0.1:4400/v1/traces');
      expect(snippets.nodeDisplay).toContain("url: 'http://127.0.0.1:4400/v1/traces'");
    });

    it('usa no snippet do Karaf as mesmas opções do anexo automático do agente (http/protobuf)', () => {
      const { karafCopy, karafDisplay } = buildApmSetupSnippets(4318);
      expect(karafCopy).toContain('-javaagent:opentelemetry-javaagent.jar');
      expect(karafCopy).toContain('-Dotel.exporter.otlp.endpoint=http://127.0.0.1:4318');
      expect(karafCopy).toContain('-Dotel.exporter.otlp.protocol=http/protobuf');
      expect(karafCopy).toContain('-Dotel.metrics.exporter=none');
      expect(karafDisplay.split('\n').every((line, i, lines) => i === lines.length - 1 || line.endsWith(' ^'))).toBe(true);
    });
  });

  describe('filterTraces', () => {
    const traces: TraceSummary[] = [
      makeTrace({ traceId: 'tr-01', httpRoute: '/api/v1/auth', serviceName: 'auth-service', durationMs: 30, hasError: false }),
      makeTrace({ traceId: 'tr-02', httpRoute: '/api/v1/pedidos', serviceName: 'karaf', durationMs: 1200, hasError: true }),
      makeTrace({ traceId: 'tr-03', httpRoute: '/api/v1/produtos', serviceName: 'karaf', durationMs: 250, hasDatabaseQuery: true }),
      makeTrace({ traceId: 'tr-04', httpRoute: '/api/v1/clientes', serviceName: 'karaf', durationMs: 850 })
    ];

    it('filtra por busca textual (rota ou traceId)', () => {
      const res = filterTraces(traces, { searchText: 'pedidos' });
      expect(res).toHaveLength(1);
      expect(res[0].traceId).toBe('tr-02');
    });

    it('filtra por preset ERRORS', () => {
      const res = filterTraces(traces, { preset: 'ERRORS' });
      expect(res).toHaveLength(1);
      expect(res[0].traceId).toBe('tr-02');
    });

    it('filtra por preset DB', () => {
      const res = filterTraces(traces, { preset: 'DB' });
      expect(res).toHaveLength(1);
      expect(res[0].traceId).toBe('tr-03');
    });

    it('filtra por latencyBracket FAST (<100ms)', () => {
      const res = filterTraces(traces, { latencyBracket: 'FAST' });
      expect(res).toHaveLength(1);
      expect(res[0].traceId).toBe('tr-01');
    });

    it('filtra por latencyBracket NORMAL (100-400ms)', () => {
      const res = filterTraces(traces, { latencyBracket: 'NORMAL' });
      expect(res).toHaveLength(1);
      expect(res[0].traceId).toBe('tr-03');
    });

    it('filtra por serviço selecionado', () => {
      const res = filterTraces(traces, { selectedService: 'auth-service' });
      expect(res).toHaveLength(1);
      expect(res[0].traceId).toBe('tr-01');
    });

    it('ordena traces por duração decrescente quando sortOrder for duration', () => {
      const res = filterTraces(traces, { sortOrder: 'duration' });
      expect(res.map((t) => t.traceId)).toEqual(['tr-02', 'tr-04', 'tr-03', 'tr-01']);
    });
  });

  describe('findNextTraceId', () => {
    const traces: TraceSummary[] = [
      makeTrace({ traceId: 'tr-01' }),
      makeTrace({ traceId: 'tr-02' }),
      makeTrace({ traceId: 'tr-03' })
    ];

    it('avança para o próximo trace corretamente', () => {
      expect(findNextTraceId(traces, 'tr-01', 'next')).toBe('tr-02');
      expect(findNextTraceId(traces, 'tr-02', 'next')).toBe('tr-03');
      expect(findNextTraceId(traces, 'tr-03', 'next')).toBe('tr-03'); // trava no fim
    });

    it('retrocede para o trace anterior', () => {
      expect(findNextTraceId(traces, 'tr-03', 'prev')).toBe('tr-02');
      expect(findNextTraceId(traces, 'tr-01', 'prev')).toBe('tr-01'); // trava no início
    });

    it('retorna o primeiro se trace atual for null', () => {
      expect(findNextTraceId(traces, null, 'next')).toBe('tr-01');
    });
  });

  describe('splitSqlTokens', () => {
    it('identifica palavras-chave SQL em consultas WinThor', () => {
      const sql = 'SELECT NUMPED, CODCLI FROM PCPEDC WHERE NUMPED = 100';
      const tokens = splitSqlTokens(sql);
      const keywords = tokens.filter((t) => t.isKeyword).map((t) => t.text.toUpperCase());
      expect(keywords).toContain('SELECT');
      expect(keywords).toContain('FROM');
      expect(keywords).toContain('WHERE');
    });

    it('preserva todo o texto da query, inclusive números e acentos', () => {
      const sql = "INSERT INTO PCNFSAID (NUMTRANSVENDA, NUMNOTA, CODFILIAL) VALUES (982314, 10452, '01') -- emissão 2ª via";
      expect(splitSqlTokens(sql).map((t) => t.text).join('')).toBe(sql);
    });
  });

  describe('badge class helpers', () => {
    it('retorna estilos semânticos para HTTP methods', () => {
      expect(getMethodBadgeClass('GET')).toContain('text-info');
      expect(getMethodBadgeClass('POST')).toContain('text-success');
      expect(getMethodBadgeClass('DELETE')).toContain('text-danger');
    });

    it('retorna estilos semânticos para status codes', () => {
      expect(getStatusBadgeClass(200)).toContain('text-success');
      expect(getStatusBadgeClass(404)).toContain('text-warning');
      expect(getStatusBadgeClass(500)).toContain('text-danger');
      expect(getStatusBadgeClass(200, true)).toContain('text-danger');
    });
  });
});
