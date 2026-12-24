import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { EvidenceSession, EvidenceStep } from '../../../shared/evidenceTypes';
import { applySpikeInput, emptySpikeDocument, type SpikeDocument } from '../../../shared/spikeDocument';
import type { EvidenceServiceDeps } from './dependencies';
import { EvidenceSessionStore } from './sessionStore';
import { buildSpikeHtml, spikeStepLines } from './spikeReport';
import { cssString } from './spikeReportStyles';
import { SpikeReportService, spikeReportBase } from './spikeReportService';
import { SpikeStore } from './spikeStore';
import { spikeTextToHtml } from './spikeText';

const step = (id: string, title: string, extra: Partial<EvidenceStep> = {}): EvidenceStep => ({ id, title, result: 'pending', createdAt: '2026-01-10T10:00:00.000Z', ...extra });

const session = (steps: EvidenceStep[]): EvidenceSession => ({
  id: 'EXEMPLO-1__20260110-100000',
  task: 'EXEMPLO-1',
  title: 'Estudo de exemplo',
  kind: 'dev',
  steps,
  videos: [],
  createdAt: '2026-01-10T10:00:00.000Z',
  updatedAt: '2026-01-10T10:00:00.000Z'
});

/** Exemplo inventado, sem dado de pessoa nem de cliente. */
const example = (): { doc: SpikeDocument; ses: EvidenceSession } => {
  const ses = session([step('s1', 'Chamada da API'), step('s2', 'Consulta no banco'), step('s3', 'Tentativa descartada')]);
  const doc = applySpikeInput(emptySpikeDocument(ses.id, 'Exportar o campo X para o sistema Y', '2026-01-10T10:00:00.000Z'), {
    issueKey: 'EXEMPLO-1',
    author: 'Pessoa de Exemplo',
    hoursPlanned: 20,
    hoursSpent: 11.5,
    verdict: 'unproven',
    headline: 'A API aceita, mas o estado final não foi conferido.',
    questions: [
      { id: 'q1', text: 'A operação é atômica?', status: 'unverified', answer: 'Há indício de que não.' },
      { id: 'q2', text: 'O vendedor é preservado?', status: 'partial' }
    ],
    decisions: [{ id: 'd1', who: 'PO', text: 'Aceitar com pendências ou continuar.' }],
    sections: { context: 'A dúvida.\n\n- item um\n- item dois', done: 'Três envios.', limitations: 'Um cenário só.', glossary: '**API**: interface.' },
    findings: [
      { id: 'f1', title: 'Venda só entra na fila', found: 'O pedido é gerado depois.', impact: 'Intervalo sem reserva.', recommendation: 'Baixar na mesma transação.', decider: 'SME', proof: 'proven', questionId: 'q1', stepIds: ['s2', 's3', 'sumiu'] },
      { id: 'f2', title: 'Campo <b>ausente</b>', found: 'Não chega no JSON.', proof: 'code', stepIds: [] }
    ],
    risks: [{ id: 'r1', risk: 'Venda em dobro', effect: 'Estoque negativo', mitigation: 'Manter a reserva' }],
    nextSteps: [
      { id: 'n1', text: 'Consultar o banco.', kind: 'conclude' },
      { id: 'n2', text: 'Corrigir o rollback.', kind: 'issue' }
    ],
    excludedStepIds: ['s3'],
    attachments: ['auditoria.md']
  });
  return { doc, ses };
};

const html = (draft = false): string => {
  const { doc, ses } = example();
  return buildSpikeHtml(doc, ses, new Map(), { draft, generatedAt: new Date('2026-01-12T12:00:00.000Z') });
};

describe('buildSpikeHtml', () => {
  it('põe o resumo da conclusão depois da capa e antes do sumário e das seções', () => {
    const out = html();
    const at = (needle: string): number => out.indexOf(needle);
    expect(at('class="cover"')).toBeGreaterThan(-1);
    expect(at('class="cover"')).toBeLessThan(at('id="resumo"'));
    expect(at('id="resumo"')).toBeLessThan(at('class="toc"'));
    expect(at('class="toc"')).toBeLessThan(at('id="sec-context"'));
    expect(out).toContain('Veredito: Ainda não comprovado');
    expect(out).toContain('previsto 20h · gasto 11,5h');
  });

  it('mostra cada dúvida com a situação e a seção da resposta', () => {
    const out = html();
    expect(out).toContain('A operação é atômica?');
    expect(out).toContain('<span class="status unverified">Não verificada</span>');
    expect(out).toContain('<a href="#achado-4-1">4.1</a>');
    expect(out).toContain('<span class="status partial">Parcial</span>');
  });

  it('sem dúvidas cadastradas, o bloco não aparece', () => {
    const { doc, ses } = example();
    const out = buildSpikeHtml(applySpikeInput(doc, { questions: [] }), ses, new Map(), { draft: false, generatedAt: new Date() });
    expect(out).not.toContain('Dúvidas da issue');
    expect(out).not.toContain('Responde à dúvida');
  });

  it('o achado cita as evidências pelo número da seção 3 e avisa das que saíram', () => {
    const out = html();
    expect(out).toContain('<a href="#ev-3-2">3.2</a>');
    expect(out).toContain('2 evidência(s) ligada(s) não está(ão) mais no documento');
    expect(out).toContain('id="ev-3-1"');
    expect(out).not.toContain('Tentativa descartada');
  });

  it('escapa o texto do usuário', () => {
    const out = html();
    expect(out).toContain('Campo &lt;b&gt;ausente&lt;/b&gt;');
    expect(out).not.toContain('Campo <b>ausente</b>');
  });

  it('omite seção opcional vazia, mantém a numeração fixa e marca o rascunho', () => {
    const out = html(true);
    expect(out).toContain('<div class="draft">Rascunho</div>');
    expect(html(false)).not.toContain('class="draft"');
    expect(out).toContain('7. Limitações');
    expect(out).toContain('id="sec-glossary"');
    expect(out).not.toContain('id="sec-repeat"');
    expect(out).toContain('Para virar issue');
    expect(out).toContain('<li>auditoria.md</li>');
  });
});

describe('paginação e modelo', () => {
  const longBody = Array.from({ length: 70 }, (_, i) => `  "campo${i}": ${i},`).join('\n');
  const block = (request: string) => ({ id: 'b', kind: 'api' as const, phase: 'single' as const, request, response: '{}', createdAt: '2026-01-10T10:00:00.000Z' });

  it('passo curto não é cortado e passo longo começa em página nova', () => {
    const ses = session([step('s1', 'Curto', { blocks: [block('GET /x')] }), step('s2', 'Longo', { blocks: [block(longBody)] })]);
    const doc = applySpikeInput(emptySpikeDocument(ses.id, 'Estudo', '2026-01-10T10:00:00.000Z'), {});
    const out = buildSpikeHtml(doc, ses, new Map(), { draft: false, generatedAt: new Date() });
    expect(out).toContain('<section class="step fits" id="ev-3-1">');
    expect(out).toContain('<section class="step long" id="ev-3-2">');
    expect(spikeStepLines(ses.steps[0])).toBeLessThan(20);
    expect(spikeStepLines(step('s3', 'Com print', { screenshot: 'a.png' }))).toBeGreaterThan(20);
  });

  it('cabeçalho corrido leva "SPIKE" e o título, com aspas e barras escapadas', () => {
    const { doc, ses } = example();
    const out = buildSpikeHtml({ ...doc, title: 'Venda "só RI" \\ teste' }, ses, new Map(), { draft: false, generatedAt: new Date('2026-01-12T12:00:00.000Z') });
    expect(out).toContain('@top-left{content:"SPIKE"');
    expect(out).toContain('content:"Venda \\"só RI\\" \\\\ teste"');
    expect(out).toContain('@page :first{margin:0');
    expect(cssString('a</style>b\nc')).toBe('"a\\3c /style>b c"');
  });

  it('rodapé e logo vêm das opções, nunca do código', () => {
    const { doc, ses } = example();
    const base = buildSpikeHtml(doc, ses, new Map(), { draft: false, generatedAt: new Date('2026-01-12T12:00:00.000Z') });
    expect(base).toContain('@bottom-left{content:"Gerado pelo Hub Manager em');
    expect(base).not.toContain('cover-logo" src');
    const branded = buildSpikeHtml(doc, ses, new Map(), { draft: false, generatedAt: new Date(), footerText: 'Documento interno.', logo: 'logo.png' });
    expect(branded).toContain('@bottom-left{content:"Documento interno.  ·  EXEMPLO-1"');
    expect(branded).toContain('<img class="cover-logo" src="logo.png" alt="">');
  });
});

describe('spikeTextToHtml', () => {
  it('converte parágrafos, lista, código, subtítulo e tabela', () => {
    const out = spikeTextToHtml('Linha um\nlinha dois\n\n### Dados\n- `a` é **b**\n- c\n\n```sql\nSELECT 1 < 2\n```\n\n| Campo | Valor |\n|---|---|\n| x | 1 |');
    expect(out).toContain('<p>Linha um<br>linha dois</p>');
    expect(out).toContain('<h4>Dados</h4>');
    expect(out).toContain('<li><code>a</code> é <b>b</b></li>');
    expect(out).toContain('<pre class="code-text">SELECT 1 &lt; 2</pre>');
    expect(out).toContain('<thead><tr><th>Campo</th><th>Valor</th></tr></thead><tbody><tr><td>x</td><td>1</td></tr></tbody>');
  });

  it('não deixa passar HTML do texto', () => {
    expect(spikeTextToHtml('<script>alert(1)</script>')).toBe('<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>');
    expect(spikeTextToHtml('  ')).toBe('');
  });
});

describe('SpikeReportService', () => {
  let root: string;
  let sessions: EvidenceSessionStore;
  let spikes: SpikeStore;
  let service: SpikeReportService;
  let pdfSource = '';

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'spike-report-'));
    const deps = {
      rootDir: root,
      now: () => new Date('2026-01-12T12:00:00.000Z'),
      renderPdf: async (file: string) => {
        pdfSource = fs.readFileSync(file, 'utf-8');
        return Buffer.from('%PDF-teste');
      }
    } as unknown as EvidenceServiceDeps;
    sessions = new EvidenceSessionStore(deps);
    spikes = new SpikeStore(sessions, deps);
    service = new SpikeReportService(sessions, spikes, deps);
  });

  afterEach(() => fs.rmSync(root, { recursive: true, force: true }));

  it('gera HTML e PDF na pasta da sessão, com o nome da issue', async () => {
    const ses = sessions.createSession({ task: 'EXEMPLO-1', title: 'Estudo', kind: 'dev' });
    const dir = sessions.getSessionDir(ses.id);
    fs.writeFileSync(path.join(dir, 'passo-1.png'), Buffer.from('png'));
    sessions.write({ ...sessions.get(ses.id), steps: [step('s1', 'Print', { screenshot: 'passo-1.png' })] });
    spikes.create(ses.id, { issueKey: 'EXEMPLO-1' });

    const files = await service.generate(ses.id, true);
    expect(path.basename(files.html)).toBe('spike_EXEMPLO-1.html');
    expect(path.basename(files.pdf ?? '')).toBe('spike_EXEMPLO-1.pdf');
    const out = fs.readFileSync(files.html, 'utf-8');
    expect(out).toContain('data:image/png;base64,');
    expect(out).toContain('<div class="draft">Rascunho</div>');
    expect(pdfSource).toContain('src="passo-1.png"');
    expect(fs.existsSync(path.join(dir, 'spike_EXEMPLO-1.pdf-origem.html'))).toBe(false);
  });

  it('sem chave do Jira, usa o nome genérico', () => {
    const { doc, ses } = example();
    expect(spikeReportBase({ ...doc, issueKey: undefined }, { ...ses, task: '' })).toBe('spike');
  });

  it('sessão sem documento de Spike não gera nada', async () => {
    const ses = sessions.createSession({ task: 'EXEMPLO-2', kind: 'dev' });
    await expect(service.generate(ses.id, false)).rejects.toThrow('não tem documento de Spike');
  });
});
