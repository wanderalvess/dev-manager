import { describe, expect, it } from 'vitest';
import type { IntegrationTraceListItem } from './integrationTypes';
import { errorLogReport, groupErrors, sortErrorLog, traceErrorEntries, wshErrorEntries } from './integrationErrorLog';
import type { WshItem } from './wshMonitorTypes';

const item = (overrides: Partial<WshItem> = {}): WshItem => ({
  id: 1,
  status: '3',
  statusLabel: 'Erro',
  tone: 'error',
  externalId: 'produto-1000',
  route: 'PDVSYNC - Salvar Produto',
  hasTransformedData: true,
  ownErrors: [],
  otherErrors: [],
  createdAt: 1000,
  ...overrides
});

const trace = (overrides: Partial<IntegrationTraceListItem> = {}): IntegrationTraceListItem => ({
  id: 't-1',
  flowId: 'produto',
  flowName: 'Produto',
  batchNumber: '48213',
  startedAt: 2000,
  brokenAt: 'pdv-arrival',
  okSteps: 3,
  failedSteps: 1,
  unknownSteps: 0,
  ...overrides
});

describe('wshErrorEntries', () => {
  it('usa o erro do PDVSync que cita o item, com o campo', () => {
    const [entry] = wshErrorEntries([item({ ownErrors: [{ field: 'NCM', messages: ['NCM inválido'] }] })]);
    expect(entry).toMatchObject({ source: 'wsh', flow: 'PDVSYNC - Salvar Produto', at: 1000, message: 'NCM: NCM inválido' });
  });

  it('sem erro estruturado, usa a resposta gravada na observação', () => {
    const [entry] = wshErrorEntries([item({ observation: { errors: [], raw: '[500]  {"erro":  "falhou"}', truncated: false } })]);
    expect(entry.message).toBe('[500] {"erro": "falhou"}');
  });

  it('sem nada gravado, usa o rótulo do status', () => {
    const [entry] = wshErrorEntries([item()]);
    expect(entry.message).toBe('Erro');
  });

  it('deixa de fora os itens que não são erro', () => {
    expect(wshErrorEntries([item({ tone: 'ok' }), item({ id: 2 })])).toHaveLength(1);
  });
});

describe('traceErrorEntries', () => {
  it('só os lotes que pararam numa etapa, com o nome da etapa', () => {
    const entries = traceErrorEntries([trace(), trace({ id: 't-2', brokenAt: undefined })]);
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({ source: 'trace', flow: 'Produto', batch: '48213' });
    expect(entries[0].message).toBe('O rastreio parou em: Chegada nas lojas (PDV)');
  });
});

describe('sortErrorLog e groupErrors', () => {
  const entries = [
    ...wshErrorEntries([item({ id: 1, createdAt: 100 }), item({ id: 2, createdAt: 300 }), item({ id: 3, createdAt: 200, route: 'Outra' })]),
    ...traceErrorEntries([trace({ startedAt: 250 })])
  ];

  it('mais recente primeiro', () => {
    expect(sortErrorLog(entries).map((e) => e.at)).toEqual([300, 250, 200, 100]);
  });

  it('agrupa pelo motivo, o que mais se repete primeiro, com o fluxo mais frequente', () => {
    const [top] = groupErrors(entries);
    expect(top.count).toBe(3);
    expect(top.flow).toBe('PDVSYNC - Salvar Produto');
    expect(top.lastAt).toBe(300);
  });
});

describe('errorLogReport', () => {
  it('lista motivos e ocorrências, sem depender do fuso', () => {
    const entries = wshErrorEntries([item({ ownErrors: [{ field: 'NCM', messages: ['inválido'] }] })]);
    const text = errorLogReport(entries, (at) => `t${at}`);
    expect(text).toContain('Log de erros da integração: 1 ocorrência(s).');
    expect(text).toContain('1x NCM: inválido (PDVSYNC - Salvar Produto, último em t1000)');
    expect(text).toContain('- t1000 [WSH] PDVSYNC - Salvar Produto: NCM: inválido');
  });
});
