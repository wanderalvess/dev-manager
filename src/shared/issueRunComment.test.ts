import { describe, expect, it } from 'vitest';
import type { EvidenceSummary } from './evidenceTypes';
import { buildIssueRunJiraComment, issueRunReportName, overallVerdict } from './issueRunComment';

const sum = (p: number, f: number, b: number, pending = 0): EvidenceSummary => ({
  total: p + f + b + pending,
  passed: p,
  failed: f,
  blocked: b,
  pending,
  verdict: f ? 'failed' : b ? 'blocked' : pending ? 'pending' : 'passed'
});

describe('overallVerdict', () => {
  it('reprovado > bloqueado > pendente > aprovado', () => {
    expect(overallVerdict([{ summary: sum(2, 0, 0) }, { summary: sum(1, 1, 0) }])).toBe('failed');
    expect(overallVerdict([{ summary: sum(2, 0, 0) }, { summary: sum(1, 0, 1) }])).toBe('blocked');
    expect(overallVerdict([{ summary: sum(2, 0, 0) }, { summary: sum(1, 0, 0, 1) }])).toBe('pending');
    expect(overallVerdict([{ summary: sum(2, 0, 0) }])).toBe('passed');
    expect(overallVerdict([])).toBe('pending');
  });
});

describe('issueRunReportName', () => {
  it('acrescenta a chave do caso quando o nome base não a traz', () => {
    expect(issueRunReportName('WIN-T101', 'WIN-T101')).toBe('relatorio_WIN-T101.pdf');
    expect(issueRunReportName('WIN-1234 ajuste', 'WIN-T7')).toBe('relatorio_WIN-1234_WIN-T7.pdf');
  });
});

describe('buildIssueRunJiraComment', () => {
  const base = {
    issueKey: 'WIN-1234',
    version: { version: '38.0.0.172', routine: '316', branch: 'release' as const },
    cycleKey: 'WIN-C45',
    cases: [
      { caseKey: 'WIN-T1', name: 'Pedido com desconto', summary: sum(3, 0, 0), bugKeys: [], environment: 'HML' },
      { caseKey: 'WIN-T2', name: 'Cancelar {pedido}', summary: sum(1, 1, 1), bugKeys: ['WIN-99', 'WIN-99'], environment: 'HML' }
    ],
    attachments: ['relatorio_WIN-T1.pdf']
  } as const;

  it('traz versão, resultado geral, uma linha por caso, bug, ambiente e anexos', () => {
    const text = buildIssueRunJiraComment(base);
    expect(text).toContain('*Teste da issue WIN-1234*');
    expect(text).toContain('Versão testada: *38.0.0.172* (rotina 316, release)');
    expect(text).toContain('Ambiente: HML');
    expect(text).toContain('Resultado geral: *Reprovado* (2 casos)');
    expect(text).toContain('# WIN-T1 - Pedido com desconto: *Aprovado* (3 aprovados, 0 reprovados de 3 passos)');
    expect(text).toContain('# WIN-T2 - Cancelar pedido: *Reprovado* (1 aprovado, 1 reprovado, 1 bloqueado de 3 passos) - bug WIN-99');
    expect(text).toContain('Anexos: [^relatorio_WIN-T1.pdf]');
  });

  it('sem versão, ambiente nem anexos omite essas linhas', () => {
    const text = buildIssueRunJiraComment({ issueKey: 'WIN-1', cases: [{ caseKey: 'WIN-T1', name: 'A', summary: sum(1, 0, 0), bugKeys: [] }], attachments: [] });
    expect(text).not.toMatch(/Versão|Ambiente|Anexos/);
    expect(text).toContain('Resultado geral: *Aprovado* (1 caso)');
  });
});
