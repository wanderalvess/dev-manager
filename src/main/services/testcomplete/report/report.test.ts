import { describe, expect, it } from 'vitest';
import type { TestCompleteError, TestCompleteRun, TestCompleteScenario, TestCompleteStatus } from '../../../../shared/testCompleteTypes';
import { buildTestCompleteReport } from './reportBlocks';
import { renderReportHtml } from './reportHtml';
import { renderReportJson } from './reportJson';
import { renderReportMarkdown } from './reportMarkdown';

const scenario = (area: string, name: string, status: TestCompleteStatus, ...errors: TestCompleteError[]): TestCompleteScenario => ({ name, areas: area.split('/'), status, errors });
const diverge = (field: string, expected: string, actual: string): TestCompleteError => ({ kind: 'divergence', field, expected, actual, message: `Checkpoint ${field}` });
const execution = (fileName: string, startedAt: number | null, scenarios: TestCompleteScenario[]): TestCompleteRun => ({
  fileName, suite: 'SUITE_VENDAS', machine: 'QA-AUTO-01', user: 'qa.exemplo', testCompleteVersion: '15', startedAt, durationMinutes: 60, errorMessages: 9, scenarios, scenariosWithoutDetail: 0
});
const LONG = 'valor '.repeat(200).trim();
const HOSTILE = '<script>alert(1)</script> a|b [x](javascript:1) *y*';
const first = execution('v1.mht', new Date(2026, 11, 6, 2, 46, 40).getTime(), [
  scenario('Venda', 'Promoção', 'passed'),
  scenario('Troca', 'Promoção', 'passed'),
  scenario('Troca', 'Antigo', 'passed')
]);
const second = execution('v2.mht', new Date(2026, 11, 13, 1, 26).getTime(), [
  scenario('Venda', 'Promoção', 'failed', diverge('VL_TOTAL', '10', LONG), diverge('COD', '1', '')),
  scenario('Troca', 'Promoção', 'passed'),
  scenario('Troca', 'Novo', 'failed', { kind: 'other', message: `Objeto 12\n${HOSTILE}` })
]);
const report = buildTestCompleteReport([first, second], 3, new Date(2026, 11, 23, 9, 0));
const html = renderReportHtml(report);
const markdown = renderReportMarkdown(report);

describe('relatório do TestComplete', () => {
  it('traz os mesmos blocos nos dois formatos, com todas as execuções e a lista de falhas', () => {
    const titles = report.blocks.flatMap((b) => (b.kind === 'section' ? [b.title] : []));
    expect(titles).toEqual([
      'Visão geral',
      'Resultado por área (execução de 13/12/2026)',
      'Onde está a concentração',
      'Causas das falhas (execução de 13/12/2026)',
      'O que mudou entre as execuções',
      'Cenários com falha (execução de 13/12/2026)'
    ]);
    for (const title of titles) {
      expect(html).toContain(`>${title}</h2>`);
      expect(markdown).toContain(`## ${title}\n`);
    }
    expect(markdown).toContain('Gerado em 23/12/2026 09:00 pelo Hub Manager, a partir de 2 logs');
  });

  it('separa por área os cenários de mesmo nome no que mudou', () => {
    expect(markdown).toContain('| Promoção | Venda | Aprovado | Falha |');
    expect(markdown).not.toContain('| Promoção | Troca | Aprovado');
    expect(markdown).toContain('| Novo | Troca | Falha |');
    expect(markdown).toContain('| Antigo | Troca | Aprovado |');
  });

  it('não corta valor longo e mostra o vazio', () => {
    expect(html).toContain(`VL_TOTAL: 10 → ${LONG}<br>COD: 1 → (vazio)`);
    expect(markdown).toContain(`VL_TOTAL: 10 → ${LONG}<br>COD: 1 → (vazio)`);
  });

  it('mostra como texto o HTML, o script e a marcação que vierem no log', () => {
    expect(html).not.toMatch(/<script|javascript:1\)"/i);
    expect(html).toContain('Objeto 12<br>&lt;script&gt;alert(1)&lt;/script&gt; a|b');
    expect(markdown).toContain('Objeto 12<br>&lt;script&gt;alert(1)&lt;/script&gt; a\\|b \\[x\\](javascript:1) \\*y\\*');
  });

  it('o HTML não busca nada fora do arquivo', () => {
    expect(html).toContain("default-src 'none'; style-src 'unsafe-inline'");
    expect(html).not.toMatch(/(src|href)="(?!#)|@import|url\(/i);
  });

  it('o JSON segue o formato da ferramenta dos QAs', () => {
    const [withFraction] = JSON.parse(renderReportJson([{ ...first, startedAt: (first.startedAt ?? 0) + 67 }]));
    expect(withFraction.inicio).toBe('2026-12-06 02:46:40.067000');
    const [, data] = JSON.parse(renderReportJson([first, second]));
    expect(data).toMatchObject({ arquivo: 'v2.mht', suite: 'SUITE_VENDAS', maquina: 'QA-AUTO-01', usuario: 'qa.exemplo', inicio: '2026-12-13 01:26:00', duracao_min: 60, erros_no_log: 9 });
    expect(data.cenarios[0]).toMatchObject({ nome: 'Promoção', areas: ['Venda'], status: 'falha', erros: [{ tipo: 'divergencia', campo: 'VL_TOTAL', esperado: '10' }, { gravado: '' }] });
    expect(data.cenarios[2].erros[0]).toMatchObject({ tipo: 'outro', campo: null, chave: expect.stringMatching(/^Objeto #\n/) });
  });

  it('aguenta execução sem data, sem falha e sem cenário', () => {
    const clean = renderReportMarkdown(buildTestCompleteReport([execution('a.mht', null, [scenario('A', '1', 'passed')])], 3, new Date()));
    expect(clean).toContain('# Execução: SUITE_VENDAS');
    expect(clean).toContain('Nenhuma falha na execução de sem data.');
    const empty = buildTestCompleteReport([execution('a.mht', null, [])], 3, new Date());
    expect(renderReportMarkdown(empty)).not.toContain('## Resultado por área');
    expect(renderReportMarkdown(empty)).toContain('não traz nenhum cenário com log de teste próprio');
  });
});
