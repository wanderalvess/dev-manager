import { describe, expect, it } from 'vitest';
import { buildPrDescription } from '../../../shared/evidencePrDescription';
import { selectStepsByResult, type EvidenceReportOptions } from '../../../shared/evidenceReportOptions';
import type { EvidenceSession } from '../../../shared/evidenceTypes';
import { buildJiraComment } from './evidenceJiraComment';
import { buildEvidenceHtml } from './evidenceReport';

const at = '2026-01-01T10:00:00.000Z';
const session = (over: Partial<EvidenceSession> = {}): EvidenceSession => ({
  id: 'WT-1__20260101-100000',
  task: 'WT-1',
  title: 'Teste',
  kind: 'qa',
  steps: [
    { id: 's1', title: 'Abrir tela', result: 'passed', createdAt: at },
    { id: 's2', title: 'Gravar pedido', result: 'blocked', actual: 'Sem massa', createdAt: at }
  ],
  videos: [],
  createdAt: at,
  updatedAt: at,
  ...over
});

describe('passo bloqueado nos relatórios', () => {
  it('o HTML mostra Bloqueado no resumo, no veredito e na lista de atenção', () => {
    const html = buildEvidenceHtml(session(), new Map());
    expect(html).toContain('Bloqueados: <b>1</b>');
    expect(html).toContain('<span class="verdict blocked">Bloqueado</span>');
    expect(html).toContain('<div class="attention blocked"><b>Bloqueados (1)</b>');
    expect(html).toContain('.blocked{background:#b45309}');
  });

  it('sem passo bloqueado o resumo continua o mesmo', () => {
    const html = buildEvidenceHtml(session({ steps: [{ id: 's1', title: 'A', result: 'passed', createdAt: at }] }), new Map());
    expect(html).not.toContain('Bloqueados:');
    expect(html).not.toContain('class="attention blocked"');
  });

  it('o comentário do Jira inclui os bloqueados na contagem', () => {
    expect(buildJiraComment(session(), [])).toContain('Resultado: *Bloqueado* (1 aprovados, 0 reprovados, 1 bloqueados, 0 pendentes de 2 passos)');
  });

  it('a descrição do PR leva o ícone e a contagem', () => {
    const text = buildPrDescription(session());
    expect(text).toContain('⛔ Bloqueado (1 aprovados, 0 reprovados, 1 bloqueados, 0 pendentes de 2 passos)');
    expect(text).toContain('2. ⛔ Gravar pedido');
  });

  it('o filtro por resultado escolhe os passos bloqueados', () => {
    const s = session();
    const options = { steps: s.steps.map((x) => ({ id: x.id, included: true })) } as EvidenceReportOptions;
    const only = selectStepsByResult(options, s, ['failed', 'blocked', 'pending']);
    expect(only.steps?.map((x) => x.included)).toEqual([false, true]);
  });
});
