import { describe, expect, it } from 'vitest';
import { formatQueryTable, type EvidenceBlock, type EvidenceSession } from '../../../shared/evidenceTypes';
import { prettyApiText } from './evidenceBlockHtml';
import { buildJiraComment } from './evidenceJiraComment';
import { buildEvidenceHtml } from './evidenceReport';

const makeSession = (overrides: Partial<EvidenceSession> = {}): EvidenceSession => ({
  id: 'WT-1__20260101-100000',
  task: 'WT-1',
  title: 'Teste <b>x</b>',
  kind: 'qa',
  steps: [
    { id: 's1', title: 'Abrir tela', result: 'passed', screenshot: 'step-01.png', createdAt: '2026-01-01T10:00:00.000Z' },
    { id: 's2', title: 'Salvar', expected: 'ok', actual: 'erro\nORA-1', result: 'failed', createdAt: '2026-01-01T10:01:00.000Z' }
  ],
  videos: ['video-01.webm'],
  createdAt: '2026-01-01T10:00:00.000Z',
  updatedAt: '2026-01-01T10:02:00.000Z',
  ...overrides
});

const withBlocks = (): EvidenceSession =>
  makeSession({
    steps: [
      {
        id: 's1',
        title: 'Consulta <pedido>',
        result: 'passed',
        createdAt: '2026-01-01T10:00:00.000Z',
        blocks: [
          { id: 'b1', kind: 'sql', phase: 'before', request: 'select status from t', response: 'STATUS\n------\nA', meta: '1 linha(s)', createdAt: '2026-01-01T10:00:00.000Z' },
          { id: 'b2', kind: 'sql', phase: 'after', request: 'select status from t', response: 'STATUS\n------\nB', meta: '1 linha(s)', createdAt: '2026-01-01T10:01:00.000Z' }
        ]
      }
    ]
  });

describe('provas em texto (API/SQL)', () => {
  it('mostra antes e depois lado a lado no relatório', () => {
    const html = buildEvidenceHtml(withBlocks(), new Map());
    expect(html).toContain('class="pair"');
    expect(html.indexOf('tag before')).toBeLessThan(html.indexOf('tag after'));
    expect(html).toContain('select status from t');
  });

  it('gera slides paisagem com capa, um slide por passo e fechamento', () => {
    const html = buildEvidenceHtml(withBlocks(), new Map(), 'slides');
    expect(html).toContain('@page{size:A4 landscape');
    expect(html.match(/class="slide/g)).toHaveLength(3);
    expect(html).toContain('Consulta &lt;pedido&gt;');
  });

  it('desenha o anel do clique sobre o print', () => {
    const session = makeSession({ steps: [{ id: 's1', title: 'Clicar', result: 'pending', screenshot: 'a.png', marker: { x: 0.25, y: 0.5 }, createdAt: '2026-01-01T10:00:00.000Z' }] });
    const html = buildEvidenceHtml(session, new Map([['a.png', 'data:image/png;base64,AAA']]));
    expect(html).toContain('class="mark" style="left:25.00%;top:50.00%"');
  });

  it('inclui as provas no comentário do Jira em bloco code', () => {
    const comment = buildJiraComment(withBlocks(), []);
    expect(comment).toContain('h4. Provas');
    expect(comment).toContain('{code}\nselect status from t\n{code}');
  });
});

describe('buildEvidenceHtml', () => {
  it('escapa texto, embute a imagem e mostra o veredito', () => {
    const html = buildEvidenceHtml(makeSession(), new Map([['step-01.png', 'data:image/png;base64,AAA']]));
    expect(html).toContain('Teste &lt;b&gt;x&lt;/b&gt;');
    expect(html).toContain('src="data:image/png;base64,AAA"');
    expect(html).toContain('Reprovado');
    expect(html).toContain('erro<br>ORA-1');
    expect(html).toContain('video-01.webm');
  });

  it('respeita opções de personalização do relatório (ocultar seções, reordenar passos e editar textos)', () => {
    const html = buildEvidenceHtml(makeSession(), new Map([['step-01.png', 'data:image/png;base64,AAA']]), 'document', {
      title: 'Título Editado',
      includeMeta: false,
      includeSummary: false,
      includeVideos: false,
      steps: [
        { id: 's2', included: true, title: 'Salvar primeiro', actual: 'Texto editado' },
        { id: 's1', included: true, includeScreenshot: false }
      ]
    });
    expect(html).toContain('<h1>Título Editado</h1>');
    expect(html).not.toContain('class="meta"');
    expect(html).not.toContain('class="summary"');
    expect(html).not.toContain('video-01.webm');
    expect(html).not.toContain('data:image/png;base64,AAA');
    expect(html.indexOf('Salvar primeiro')).toBeLessThan(html.indexOf('Abrir tela'));
    expect(html).toContain('Texto editado');
  });

  it('avisa quando não há passos', () => {
    expect(buildEvidenceHtml(makeSession({ steps: [], videos: [] }), new Map())).toContain('Nenhum passo registrado');
  });
});

describe('buildJiraComment', () => {
  it('resume o resultado e lista os anexos', () => {
    const text = buildJiraComment(makeSession(), ['relatorio.pdf']);
    expect(text).toContain('Resultado: *Reprovado*');
    expect(text).toContain('# Salvar - Reprovado');
    expect(text).toContain('[^relatorio.pdf]');
  });
});

describe('links da evidência', () => {
  const links: EvidenceSession['links'] = [
    { id: 'l1', kind: 'pr', label: 'Versão 1.2 [rc|1]', url: 'https://github.com/o/r/pull/7' },
    { id: 'l2', kind: 'video', url: 'https://videos.example.com/a?b=1&c=2' },
    { id: 'l3', kind: 'other', label: 'Malicioso', url: 'javascript:alert(1)' }
  ];

  it('relatório lista os links, escapa o HTML e descarta o que não é http(s)', () => {
    const html = buildEvidenceHtml(makeSession({ links }), new Map());
    expect(html).toContain('<a href="https://github.com/o/r/pull/7" rel="noopener noreferrer">');
    expect(html).toContain('Pull request: Versão 1.2 [rc|1]');
    expect(html).toContain('href="https://videos.example.com/a?b=1&amp;c=2"');
    expect(html).not.toContain('javascript:');
    expect(buildEvidenceHtml(makeSession({ links }), new Map(), 'slides')).toContain('Pull request');
    expect(buildEvidenceHtml(makeSession(), new Map())).not.toContain('<b>Links:</b>');
  });

  it('comentário do Jira usa [rótulo|url] sem deixar colchetes quebrarem a marcação', () => {
    const text = buildJiraComment(makeSession({ links }), []);
    expect(text).toContain('Links:\n* Pull request: [Versão 1.2 rc 1|https://github.com/o/r/pull/7]\n* Vídeo: [https://videos.example.com/a?b=1&c=2]');
    expect(text).not.toContain('javascript:');
    expect(text.indexOf('* Vídeo')).toBeLessThan(text.indexOf('# Abrir tela'));
  });
});

describe('evidência de desenvolvimento', () => {
  const dev = () => makeSession({ kind: 'dev' });

  it('o relatório não traz resultado, status, aprovados nem esperado/obtido', () => {
    const html = buildEvidenceHtml(dev(), new Map(), 'document');
    expect(html).toContain('Evidência de desenvolvimento');
    expect(html).toContain('Passos: <b>2</b>');
    for (const text of ['Resultado:', 'Aprovado', 'Reprovado', 'Pendente', 'Esperado:', 'Obtido:']) expect(html).not.toContain(text);
  });

  it('os slides também omitem o resultado', () => {
    const html = buildEvidenceHtml(dev(), new Map(), 'slides');
    for (const text of ['Resultado:', 'Aprovado', 'Reprovado', 'Esperado:', 'Obtido:']) expect(html).not.toContain(text);
  });

  it('o comentário do Jira conta os passos sem resultado', () => {
    const text = buildJiraComment(dev(), []);
    expect(text).toContain('2 passos registrados');
    expect(text).not.toMatch(/Resultado|aprovados|Reprovado|Aprovado/);
    expect(text).toMatch(/^# Abrir tela$/m);
  });
});

describe('reprovados em destaque e dados de teste', () => {
  it('teste: lista reprovados e pendentes logo abaixo do resumo, com link para o passo', () => {
    const session = makeSession({
      steps: [
        { id: 's1', title: 'Abrir', result: 'passed', createdAt: '2026-01-01T10:00:00.000Z' },
        { id: 's2', title: 'Salvar <x>', result: 'failed', createdAt: '2026-01-01T10:00:00.000Z' },
        { id: 's3', title: 'Conferir', result: 'pending', createdAt: '2026-01-01T10:00:00.000Z' }
      ]
    });
    const html = buildEvidenceHtml(session, new Map(), 'document');
    expect(html).toContain('<b>Reprovados (1)</b>');
    expect(html).toContain('<a href="#passo-2">2. Salvar &lt;x&gt;</a>');
    expect(html).toContain('<b>Pendentes (1)</b>');
    expect(html).toContain('id="passo-3"');
    expect(html.indexOf('Reprovados (1)')).toBeGreaterThan(html.indexOf('class="summary"'));
    const slides = buildEvidenceHtml(session, new Map(), 'slides');
    expect(slides).toContain('Reprovados (1)');
    expect(slides).not.toContain('href="#passo-');
  });

  it('sem reprovados nem pendentes não mostra o destaque; dev nunca mostra', () => {
    const ok = makeSession({ steps: [{ id: 's1', title: 'Abrir', result: 'passed', createdAt: '2026-01-01T10:00:00.000Z' }] });
    expect(buildEvidenceHtml(ok, new Map(), 'document')).not.toContain('class="attention');
    expect(buildEvidenceHtml(makeSession({ kind: 'dev' }), new Map(), 'document')).not.toContain('class="attention');
  });

  it('dados de teste aparecem no relatório de teste, e não no de desenvolvimento', () => {
    const steps = [{ id: 's1', title: 'Logar', testData: 'user=ana', result: 'pending' as const, createdAt: '2026-01-01T10:00:00.000Z' }];
    expect(buildEvidenceHtml(makeSession({ steps }), new Map(), 'document')).toContain('<b>Dados de teste:</b> user=ana');
    expect(buildEvidenceHtml(makeSession({ steps }), new Map(), 'slides')).toContain('<b>Dados de teste:</b> user=ana');
    expect(buildEvidenceHtml(makeSession({ steps, kind: 'dev' }), new Map(), 'document')).not.toContain('Dados de teste');
  });
});

describe('prettyApiText', () => {
  it('formata o JSON e desaninha o body escapado', () => {
    const raw = JSON.stringify({ status: 422, body: '{"success":false}', isJson: true });
    const out = prettyApiText(raw)!;
    expect(JSON.parse(out)).toEqual({ status: 422, body: { success: false } });
    expect(out).not.toContain('\\"');
  });

  it('mantém texto que não é JSON', () => {
    expect(prettyApiText('GET /x')).toBe('GET /x');
    expect(prettyApiText(JSON.stringify({ body: 'texto' }))).toContain('"body": "texto"');
  });
});

describe('checklist de entrega', () => {
  const s = makeSession({ kind: 'dev', checklist: [{ id: 'a', label: 'Cenário principal testado', done: true }, { id: 'b', label: 'Regressão <rotinas>', done: false }] });
  it('aparece no relatório, escapado', () => {
    const html = buildEvidenceHtml(s, new Map());
    expect(html).toContain('Checklist de entrega (1/2):');
    expect(html).toContain('&#9745; Cenário principal testado');
    expect(html).toContain('&#9744; Regressão &lt;rotinas&gt;');
  });
  it('aparece no comentário do Jira com os ícones de certo/errado', () => {
    const text = buildJiraComment(s, []);
    expect(text).toContain('Checklist de entrega (1/2):\n* (/) Cenário principal testado\n* (x) Regressão <rotinas>');
  });
});

describe('correções vistas gerando os relatórios de ponta a ponta', () => {
  const typed = makeSession({
    steps: [
      {
        id: 's1',
        title: 'Gravar',
        result: 'failed',
        video: 'video-01.webm',
        bugKey: 'WT-99',
        createdAt: '2026-01-01T10:00:00.000Z',
        blocks: [{ id: 'b1', kind: 'api', phase: 'single', request: 'GET /api/x\nAuthorization: Bearer abcdef123456', response: '{}', createdAt: '2026-01-01T10:00:00.000Z' }]
      },
      { id: 's2', title: 'Imprimir', result: 'pending', createdAt: '2026-01-01T10:01:00.000Z' }
    ]
  });

  it('requisição digitada à mão não leva o token ao relatório nem ao Jira', () => {
    expect(buildEvidenceHtml(typed, new Map())).not.toContain('abcdef123456');
    expect(buildEvidenceHtml(typed, new Map(), 'slides')).not.toContain('abcdef123456');
    expect(buildJiraComment(typed, [])).not.toContain('abcdef123456');
  });

  it('passo mostra o vídeo e o bug; o Jira cita o bug', () => {
    const html = buildEvidenceHtml(typed, new Map());
    expect(html).toContain('<b>Vídeo:</b> video-01.webm');
    expect(html).toContain('<b>Bug:</b> WT-99');
    expect(buildJiraComment(typed, [])).toContain('# Gravar - Reprovado (bug WT-99)');
  });

  it('caixa de pendentes tem fundo claro e cabeçalho do passo não se separa do print no PDF', () => {
    const html = buildEvidenceHtml(typed, new Map());
    expect(html).toContain('.attention.pending{background:#f9fafb');
    expect(html).toContain('class="step-top"');
    expect(html).toContain(".step-top{break-inside:avoid");
  });
});

describe('prova de SQL em tabela', () => {
  const columns = Array.from({ length: 10 }, (_, i) => `COLUNA_LARGA${i + 1}`);
  const response = formatQueryTable(columns, [Object.fromEntries(columns.map((c, i) => [c, i === 1 ? '<x>' : i]))]);
  const sql = (extra: Partial<EvidenceBlock> = {}): EvidenceSession =>
    makeSession({
      steps: [{ id: 's1', title: 'Conferir', result: 'pending', createdAt: '2026-01-01T10:00:00.000Z', blocks: [{ id: 'b1', kind: 'sql', phase: 'single', request: 'select 1', response, createdAt: '2026-01-01T10:00:00.000Z', ...extra }] }]
    });

  it('divide consulta larga em tabelas empilhadas, com o número da linha, e escapa os valores', () => {
    const html = buildEvidenceHtml(sql(), new Map());
    expect(html.match(/<table class="data short"><thead><tr><th>#<\/th>/g)!.length).toBeGreaterThan(1);
    for (const c of columns) expect(html.split(`<th>${c}</th>`)).toHaveLength(2);
    expect(html).toContain('<td>&lt;x&gt;</td>');
    expect(html).not.toContain('class="compare');
  });

  it('mostra o esperado na célula divergente e quantos valores conferem', () => {
    const html = buildEvidenceHtml(sql({ expected: 'COLUNA_LARGA1\tCOLUNA_LARGA3\n0\t7' }), new Map());
    expect(html).toContain('1 de 2 valores conferem');
    expect(html).toContain('<td class="ok">0</td>');
    expect(html).toContain('<td class="diff">2<small>esperado 7</small></td>');
  });

  it('resultado que não é tabela continua como texto', () => {
    expect(buildEvidenceHtml(sql({ response: 'ORA-00942: erro' }), new Map())).toContain('<pre>ORA-00942: erro</pre>');
  });
});
