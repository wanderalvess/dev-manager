import { describe, expect, it } from 'vitest';
import type { TestCompleteScenarioDetail } from '../../../shared/testCompleteProjectTypes';
import type { TestCompleteStep } from '../../../shared/testCompleteStepTypes';
import { renderReportHtml } from '../../../main/services/testcomplete/report/reportHtml';
import { renderReportMarkdown } from '../../../main/services/testcomplete/report/reportMarkdown';
import { buildStepReport } from './testCompleteStepExport';
import type { StepExportOptions } from './testCompleteStepExport';

const step: TestCompleteStep = {
  number: 1, kind: 'database', part: 'before', unit: 'Preparacao', procedure: 'PrepararBase', file: 'Script/Preparacao.sd', line: 3, args: [],
  actions: [{ type: 'message', text: 'Ajusta <o> parâmetro', conditions: [], procedure: 'PrepararBase' }],
  queries: [{ connection: 'servidor', sql: "UPDATE CONFIG SET VALOR = '```' WHERE ID = 1", changesData: true, previewSql: 'SELECT VALOR FROM CONFIG WHERE ID = 1', conditions: [], procedure: 'PrepararBase' }],
  expected: [{ file: 'Dados/esperado.xlsx', sheet: 'Venda', columns: ['TOTAL'], rows: [['10']], problem: null }],
  notices: []
};

const detail: TestCompleteScenarioDetail = {
  scenario: { id: 's1', name: 'Cenário 01 <script>alert(1)</script>', folders: ['Vendas'], unit: 'Cenario01', procedure: 'Main', enabled: true },
  routine: 'Rotina A',
  folder: 'projeto',
  connections: [{ name: 'servidor', database: 'BASE_TESTE', user: 'qa' }],
  result: { title: '', steps: [step], tables: [], notices: [] }
} as unknown as TestCompleteScenarioDetail;

const options: StepExportOptions = { fieldNames: {}, values: new Map(), technical: false };
const when = new Date(2026, 0, 2, 3, 4);
const item = { name: detail.scenario.name, detail, error: null };

describe('buildStepReport', () => {
  it('leva os passos, o banco, o SELECT antes do comando e os valores esperados', () => {
    const markdown = renderReportMarkdown(buildStepReport([item], options, when));
    expect(markdown).toContain('#### 1. Preparar base');
    expect(markdown).toContain('Banco: servidor (BASE_TESTE, usuário qa)');
    expect(markdown.indexOf('Confira antes')).toBeLessThan(markdown.indexOf('Comando que a automação executa'));
    expect(markdown).toContain('| TOTAL |');
    expect(markdown).not.toContain('Preparacao.sd');
    // A cerca de crases é maior que a do próprio SQL, para o texto não fechar o bloco.
    expect(markdown).toContain('````sql\nUPDATE');
  });

  it('o HTML mostra o texto do script como texto e não roda script', () => {
    const html = renderReportHtml(buildStepReport([item], options, when));
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
    expect(html).toContain("default-src 'none'");
    expect(html).toContain('<pre><code>');
  });

  it('com detalhes técnicos leva o arquivo e a linha', () => {
    const markdown = renderReportMarkdown(buildStepReport([item], { ...options, technical: true }, when));
    expect(markdown).toContain('linha 3');
  });

  it('o roteiro numera os cenários e diz qual não pôde ser lido', () => {
    const report = buildStepReport([item, { name: 'Cenário 02', detail: null, error: 'Planilha corrompida.' }], options, when);
    expect(report.title).toBe('Roteiro de 2 cenários');
    const markdown = renderReportMarkdown(report);
    expect(markdown).toContain('## 2º · Cenário 02');
    expect(markdown).toContain('Planilha corrompida.');
  });
});
