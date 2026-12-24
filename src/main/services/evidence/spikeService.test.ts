import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { EvidenceJiraIssue } from '../../../shared/evidenceTypes';
import { applySpikeInput, emptySpikeDocument } from '../../../shared/spikeDocument';
import { proposeSpikeSummary } from '../../../shared/spikeView';
import type { AppSettings } from '../../../shared/types';
import type { EvidenceServiceDeps } from './dependencies';
import type { JiraIssueUpload } from './jiraService';
import { EvidenceSessionStore } from './sessionStore';
import { SpikeService } from './spikeService';

describe('SpikeService', () => {
  let root: string;
  let sessions: EvidenceSessionStore;
  let service: SpikeService;
  let settings: Partial<AppSettings>;
  let issue: EvidenceJiraIssue;
  let pdfSource = '';
  let uploads: { key: string; files: string[]; comment: string | null }[];
  let uploadResult: JiraIssueUpload | undefined;

  beforeEach(() => {
    uploadResult = undefined;
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'spike-service-'));
    settings = {};
    issue = { success: true, issueKey: 'EXEMPLO-7', summary: 'Estudo do campo X', description: 'Pontos a validar.', assignee: 'Pessoa de Exemplo', hoursPlanned: 20, hoursSpent: 11 };
    const deps = {
      rootDir: root,
      getSettings: () => settings as AppSettings,
      renderPdf: async (file: string) => {
        pdfSource = fs.readFileSync(file, 'utf-8');
        return Buffer.from('%PDF');
      }
    } as unknown as EvidenceServiceDeps;
    sessions = new EvidenceSessionStore(deps);
    uploads = [];
    service = new SpikeService(sessions, deps, {
      lookupIssue: async () => issue,
      attachAndComment: async (key, opts) => {
        const attached = opts.files.map((f) => f.name);
        uploads.push({ key, files: attached, comment: opts.buildComment ? opts.buildComment(attached) : null });
        return uploadResult ?? { success: true, attached, commentPosted: !!opts.buildComment };
      }
    });
  });

  afterEach(() => fs.rmSync(root, { recursive: true, force: true }));

  it('cria pela issue com título, contexto e horas do Jira', async () => {
    const view = await service.create({ issueKey: 'exemplo-7' });
    expect(view.warning).toBeUndefined();
    expect(view.doc).toMatchObject({ issueKey: 'EXEMPLO-7', title: 'Estudo do campo X', author: 'Pessoa de Exemplo', hoursPlanned: 20, hoursSpent: 11 });
    expect(view.doc.sections.context).toBe('Pontos a validar.');
    expect(sessions.get(view.doc.sessionId)).toMatchObject({ task: 'EXEMPLO-7', kind: 'dev' });
    expect(service.list().map((i) => i.sessionId)).toEqual([view.doc.sessionId]);
  });

  it('Jira fora do ar: cria mesmo assim e avisa o que faltou', async () => {
    issue = { success: false, error: 'HTTP 503' };
    const view = await service.create({ issueKey: 'EXEMPLO-7' });
    expect(view.warning).toContain('HTTP 503');
    expect(view.doc).toMatchObject({ issueKey: 'EXEMPLO-7', title: 'EXEMPLO-7' });
  });

  it('recusa chave inválida e criação sem issue nem título, sem deixar sessão para trás', async () => {
    await expect(service.create({ issueKey: 'não é chave' })).rejects.toThrow('PROJETO-123');
    await expect(service.create({})).rejects.toThrow('Informe a issue');
    expect(sessions.list()).toHaveLength(0);
    expect((await service.create({ title: 'Estudo livre' })).doc.issueKey).toBeUndefined();
  });

  it('a visão numera só os passos que estão no documento e lista as pendências', async () => {
    const { doc } = await service.create({ issueKey: 'EXEMPLO-7' });
    const at = '2026-01-10T10:00:00.000Z';
    sessions.write({
      ...sessions.get(doc.sessionId),
      steps: [
        { id: 'a', title: 'API', result: 'pending', createdAt: at, blocks: [{ id: 'b', kind: 'api', phase: 'single', createdAt: at }] },
        { id: 'b', title: 'Fora', result: 'pending', createdAt: at },
        { id: 'c', title: 'Print', result: 'pending', createdAt: at, screenshot: 'p.png' }
      ]
    });
    const view = service.update(doc.sessionId, { excludedStepIds: ['b'] });
    expect(view.steps.map((s) => [s.ref, s.kinds])).toEqual([['3.1', ['api']], [undefined, []], ['3.2', ['print']]]);
    expect(view.problems.some((p) => p.section === 'summary')).toBe(true);
  });

  it('rodapé e logo saem da configuração; logo inválido é ignorado', async () => {
    const { doc } = await service.create({ issueKey: 'EXEMPLO-7' });
    const logo = path.join(root, 'logo.png');
    fs.writeFileSync(logo, Buffer.from('png'));
    settings = { spikeFooterText: 'Documento interno.', spikeLogoPath: logo };
    const files = await service.report(doc.sessionId, true);
    expect(files.pdf).toBe(service.reportFile(doc.sessionId, 'pdf'));
    expect(pdfSource).toContain('content:"Documento interno.  ·  EXEMPLO-7"');
    expect(pdfSource).toContain('class="cover-logo" src="data:image/png;base64,');

    settings = { spikeLogoPath: path.join(root, 'nao-existe.png') };
    await service.report(doc.sessionId, true);
    expect(pdfSource).not.toContain('class="cover-logo" src');
    settings = { spikeLogoPath: 'logo.svg' };
    await service.report(doc.sessionId, true);
    expect(pdfSource).not.toContain('class="cover-logo" src');
  });

  const READY = {
    verdict: 'unproven',
    headline: 'A API aceita, mas falta conferir o banco.',
    questions: [{ id: 'q1', text: 'É atômico? | talvez', status: 'partial', answer: 'Há indício de que não.' }],
    decisions: [{ id: 'd1', who: 'PO', text: 'Aceitar com pendências.' }],
    sections: { context: 'A dúvida.', done: 'Três envios.', limitations: 'Um cenário.' },
    findings: [{ id: 'f1', title: 'Fila', found: 'Só enfileira.', proof: 'code', stepIds: [] }],
    nextSteps: [{ id: 'n1', text: 'Consultar o banco.', kind: 'conclude' }, { id: 'n2', text: 'Abrir correção.', kind: 'issue' }]
  };

  it('prévia mostra o comentário de cada modo, os anexos que existem e os que faltam', async () => {
    const { doc } = await service.create({ issueKey: 'EXEMPLO-7' });
    fs.writeFileSync(path.join(sessions.getSessionDir(doc.sessionId), 'auditoria.md'), 'x');
    service.update(doc.sessionId, { ...READY, attachments: ['auditoria.md', 'sumiu.json'] });
    fs.writeFileSync(path.join(sessions.getSessionDir(doc.sessionId), 'spike_EXEMPLO-7.pdf'), 'x');
    expect(service.get(doc.sessionId).folderFiles).toEqual(['auditoria.md']);
    const full = service.previewPublication(doc.sessionId, 'full');
    expect(full).toMatchObject({ issueKey: 'EXEMPLO-7', attachments: ['spike_EXEMPLO-7.pdf', 'auditoria.md'], missing: ['sumiu.json'], problems: [] });
    expect(full.comment).toContain('Veredito: *Ainda não comprovado*');
    expect(full.comment).toContain('|1|É atômico? / talvez|Parcial|Há indício de que não.|');
    expect(full.comment).toContain('* *PO:* Aceitar com pendências.');
    expect(full.comment).toContain('# Consultar o banco.');
    expect(full.comment).not.toContain('Abrir correção.');
    const verdict = service.previewPublication(doc.sessionId, 'verdict').comment;
    expect(verdict).toContain('A API aceita, mas falta conferir o banco.');
    expect(verdict).not.toContain('Dúvidas da issue');
    expect(service.previewPublication(doc.sessionId, 'none').comment).toBe('');
    expect(uploads).toHaveLength(0);
  });

  it('publica o PDF e os anexos com o comentário escolhido e registra a publicação', async () => {
    const { doc } = await service.create({ issueKey: 'EXEMPLO-7' });
    fs.writeFileSync(path.join(sessions.getSessionDir(doc.sessionId), 'auditoria.md'), 'x');
    service.update(doc.sessionId, { ...READY, attachments: ['auditoria.md'] });

    const edited = await service.publish(doc.sessionId, { mode: 'full', comment: '  Texto que eu ajustei.  ' });
    expect(edited).toMatchObject({ success: true, issueKey: 'EXEMPLO-7', commentPosted: true });
    expect(uploads[0]).toEqual({ key: 'EXEMPLO-7', files: ['spike_EXEMPLO-7.pdf', 'auditoria.md'], comment: 'Texto que eu ajustei.' });
    expect(service.get(doc.sessionId).doc.published?.issueKey).toBe('EXEMPLO-7');

    await service.publish(doc.sessionId, { mode: 'verdict' });
    expect(uploads[1].comment).toContain('Veredito: *Ainda não comprovado*');
    expect(uploads[1].comment).not.toContain('h4.');
    await service.publish(doc.sessionId, { mode: 'none', comment: 'ignorado' });
    expect(uploads[2]).toMatchObject({ files: ['spike_EXEMPLO-7.pdf', 'auditoria.md'], comment: null });
  });

  it('não publica com pendência nem sem issue, e não registra publicação que falhou', async () => {
    const pending = await service.create({ issueKey: 'EXEMPLO-7' });
    const blocked = await service.publish(pending.doc.sessionId, { mode: 'full' });
    expect(blocked.success).toBe(false);
    expect(blocked.error).toContain('Escolha o veredito');

    const free = await service.create({ title: 'Sem issue' });
    service.update(free.doc.sessionId, READY);
    expect((await service.publish(free.doc.sessionId, { mode: 'full' })).error).toContain('não tem issue');
    expect(uploads).toHaveLength(0);

    service.update(pending.doc.sessionId, READY);
    uploadResult = { success: false, attached: [], commentPosted: false, failedStep: 'attach', error: 'HTTP 403' };
    const failed = await service.publish(pending.doc.sessionId, { mode: 'full' });
    expect(failed).toMatchObject({ success: false, failedStep: 'attach', error: 'HTTP 403' });
    expect(service.get(pending.doc.sessionId).doc.published).toBeUndefined();
  });

  it('remover apaga o documento e mantém a sessão', async () => {
    const { doc } = await service.create({ issueKey: 'EXEMPLO-7' });
    service.remove(doc.sessionId);
    expect(service.list()).toHaveLength(0);
    expect(sessions.get(doc.sessionId).id).toBe(doc.sessionId);
  });
});

describe('proposeSpikeSummary', () => {
  const ids = (() => {
    let n = 0;
    return () => `novo-${++n}`;
  })();
  const doc = applySpikeInput(emptySpikeDocument('S__20260110-100000', 'Estudo', '2026-01-10T10:00:00.000Z'), {
    questions: [
      { id: 'q1', text: 'É atômico?' },
      { id: 'q2', text: 'Preserva o vendedor?', status: 'partial', answer: 'Escrita pelo dev.' },
      { id: 'q3', text: 'Sem achado' }
    ],
    decisions: [{ id: 'd1', who: 'PO', text: 'Manter o padrão antigo.' }],
    findings: [
      { id: 'f1', title: 'Fila', found: 'A venda só entra na fila. O resto vem depois.', recommendation: 'Baixar na mesma transação.', decider: 'SME', proof: 'proven', questionId: 'q1', stepIds: ['s1'] },
      { id: 'f2', title: 'Vendedor', found: 'Não distingue.', proof: 'unverified', questionId: 'q2', stepIds: [] },
      { id: 'f3', title: 'Parâmetro', found: 'Mudou.', recommendation: 'Manter o padrão antigo.', decider: 'PO', proof: 'code', stepIds: [] }
    ]
  });

  it('preenche só o que está vazio, a partir dos achados', () => {
    const out = proposeSpikeSummary(doc, ids);
    expect(out.questions[0]).toMatchObject({ status: 'answered', answer: 'A venda só entra na fila.' });
    expect(out.questions[1]).toMatchObject({ status: 'partial', answer: 'Escrita pelo dev.' });
    expect(out.questions[2].status).toBeUndefined();
    expect(out.decisions.map((d) => [d.who, d.text])).toEqual([
      ['PO', 'Manter o padrão antigo.'],
      ['SME', 'Baixar na mesma transação.']
    ]);
    expect(out.verdict).toBe('unproven');
  });

  it('não troca o veredito que o dev já escolheu', () => {
    expect(proposeSpikeSummary({ ...doc, verdict: 'blocked' }, ids).verdict).toBe('blocked');
  });
});
