import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AppSettings } from '../../shared/types';
import { EvidenceService } from './EvidenceService';

const PNG = Buffer.from('89504e470d0a1a0a', 'hex');

describe('EvidenceService', () => {
  let root: string;
  let fetchImpl: ReturnType<typeof vi.fn>;
  let settings: Partial<AppSettings>;

  const make = () =>
    new EvidenceService({
      rootDir: root,
      getSettings: () => settings as AppSettings,
      fetchImpl: fetchImpl as unknown as typeof fetch,
      renderPdf: async () => Buffer.from('%PDF'),
      now: () => new Date(2026, 0, 2, 3, 4, 5)
    });

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'evid-'));
    fetchImpl = vi.fn(async () => ({ ok: true, status: 200 }));
    settings = { jiraSources: [{ id: 'j', name: 'Jira', baseUrl: 'https://jira.example.com/', authToken: 'S3CRET', enabled: true }] } as Partial<AppSettings>;
  });
  afterEach(() => fs.rmSync(root, { recursive: true, force: true }));

  it('registra, edita e remove provas em texto do passo e gera slides em arquivo próprio', async () => {
    const svc = make();
    const s = svc.createSession({ task: 'WT-2', kind: 'dev' });
    const stepId = svc.addStep(s.id, null, 'Pedido').steps[0].id;

    const added = svc.addBlock(s.id, stepId, { kind: 'sql', phase: 'before', request: 'select 1 from dual', response: 'X\n-\n1' });
    const block = added.steps[0].blocks![0];
    expect(block).toMatchObject({ kind: 'sql', phase: 'before' });

    const edited = svc.updateBlock(s.id, stepId, block.id, { phase: 'after', meta: '1 linha(s)' });
    expect(edited.steps[0].blocks![0]).toMatchObject({ phase: 'after', meta: '1 linha(s)' });
    expect(() => svc.addBlock(s.id, stepId, { kind: 'xml' as never, phase: 'single' })).toThrow('Tipo de prova inválido.');
    expect(() => svc.addBlock(s.id, 'nao-existe', { kind: 'text', phase: 'single', response: 'x' })).toThrow('Passo não encontrado.');

    const files = await svc.generateReport(s.id, true, 'slides');
    expect(path.basename(files.html)).toBe('apresentacao_WT-2.html');
    expect(path.basename(files.pdf!)).toBe('apresentacao_WT-2.pdf');
    expect(fs.readFileSync(files.html, 'utf-8')).toContain('select 1 from dual');

    expect(svc.deleteBlock(s.id, stepId, block.id).steps[0].blocks).toEqual([]);
  });

  it('avalia as regras da prova e reprova/aprova o passo sozinho', () => {
    const svc = make();
    const s = svc.createSession({ task: 'WT-4', kind: 'qa' });
    const stepId = svc.addStep(s.id, null, 'API').steps[0].id;

    // "Antes" reprovado não pesa no passo: é o estado antigo que a correção deve mudar.
    const before = svc.addBlock(s.id, stepId, { kind: 'api', phase: 'before', meta: '500 Erro · 10 ms', response: 'x', checks: 'status 200' });
    expect(before.steps[0].blocks![0].verdict?.passed).toBe(false);
    expect(before.steps[0].result).toBe('pending');

    const failed = svc.addBlock(s.id, stepId, { kind: 'api', phase: 'after', environment: 'HML', meta: '404 Not Found · 9 ms', response: '{}', checks: 'status 200' });
    expect(failed.steps[0].result).toBe('failed');
    expect(failed.steps[0].blocks![1]).toMatchObject({ environment: 'HML', verdict: { passed: false } });

    const afterId = failed.steps[0].blocks![1].id;
    const fixed = svc.updateBlock(s.id, stepId, afterId, { meta: '200 OK · 9 ms' });
    expect(fixed.steps[0].blocks![1].verdict?.passed).toBe(true);
    expect(fixed.steps[0].result).toBe('passed');
  });

  it('editar a prova não desfaz o Reprovado marcado pelo QA', () => {
    const svc = make();
    const s = svc.createSession({ task: 'WT-5', kind: 'qa' });
    const stepId = svc.addStep(s.id, null, 'Tela').steps[0].id;
    const ok = svc.addBlock(s.id, stepId, { kind: 'api', phase: 'single', meta: '200 OK', checks: 'status 200' });
    expect(ok.steps[0].result).toBe('passed');
    const blockId = ok.steps[0].blocks![0].id;

    svc.updateStep(s.id, stepId, { result: 'failed' });
    expect(svc.updateBlock(s.id, stepId, blockId, { title: 'Consulta' }).steps[0].result).toBe('failed');
    expect(svc.addBlock(s.id, stepId, { kind: 'text', phase: 'single', response: 'nota' }).steps[0].result).toBe('failed');
    expect(svc.addBlock(s.id, stepId, { kind: 'api', phase: 'single', meta: '200 OK', checks: 'status 200' }).steps[0].result).toBe('failed');
  });

  it('guarda ações e marcador do passo e cria sessão de reexecução vazia', () => {
    const svc = make();
    const s = svc.createSession({ task: 'WT-3', title: 'Fluxo', kind: 'qa', environment: 'hml' });
    const withStep = svc.addStep(s.id, PNG, 'Clicar em Salvar', {
      actions: [{ id: 'a1', type: 'click', x: 100, y: 200, button: 'left' }],
      marker: { x: 0.1, y: 2 },
      expected: 'abre a tela'
    });
    const step = withStep.steps[0];
    expect(step.actions).toHaveLength(1);
    expect(step.marker).toBeUndefined();
    expect(step.expected).toBe('abre a tela');

    const edited = svc.setActions(s.id, step.id, [{ type: 'type', text: 'oi' }, { type: 'bogus' }]);
    expect(edited.steps[0].actions).toMatchObject([{ type: 'type', text: 'oi' }]);

    const replay = svc.createReplaySession(s.id);
    expect(replay).toMatchObject({ title: 'Fluxo (reexecução)', task: 'WT-3', environment: 'hml', steps: [] });
  });

  it('grava sessão, passos e vídeo em disco', () => {
    const svc = make();
    const s = svc.createSession({ task: 'WT-1', kind: 'qa' });
    expect(s.id).toBe('WT-1__20260102-030405');
    const withStep = svc.addStep(s.id, PNG, 'Abrir tela');
    const step = withStep.steps[0];
    expect(fs.existsSync(path.join(svc.getSessionDir(s.id), step.screenshot!))).toBe(true);

    const updated = svc.updateStep(s.id, step.id, { result: 'failed', actual: 'erro' });
    expect(updated.steps[0].result).toBe('failed');

    expect(svc.saveVideo(s.id, Buffer.from('abc')).videos).toEqual(['video-01.webm']);
    expect(svc.list()).toMatchObject([{ id: s.id, stepCount: 2, failed: 1, videoCount: 1 }]); // o vídeo gravado vira um passo "Gravação" pendente

    expect(svc.deleteStep(s.id, step.id).steps).toHaveLength(1);
    expect(fs.existsSync(path.join(svc.getSessionDir(s.id), step.screenshot!))).toBe(false);
  });

  it('duplicateStep copia o passo logo abaixo, com print próprio e provas sem a resposta', () => {
    const svc = make();
    const s = svc.createSession({ task: 'WT-7', kind: 'qa' });
    const first = svc.addStep(s.id, Buffer.from('png'), 'Chamar API', { expected: 'ok', actions: [{ id: 'a1', type: 'wait', ms: 500 }] }).steps[0];
    svc.addStep(s.id, null, 'Outro');
    svc.addBlock(s.id, first.id, { kind: 'api', phase: 'single', request: 'GET http://x/y', response: '{"a":1}', meta: '500 · 10 ms', checks: 'status 200' });
    svc.addBlock(s.id, first.id, { kind: 'text', phase: 'single', response: 'anotação' });
    svc.updateStep(s.id, first.id, { result: 'failed' });

    const original = svc.get(s.id).steps[0];
    const after = svc.duplicateStep(s.id, first.id);
    expect(after.steps.map((x) => x.title)).toEqual(['Chamar API', 'Chamar API (cópia)', 'Outro']);
    const copy = after.steps[1];
    expect(copy.id).not.toBe(first.id);
    expect(copy.result).toBe('pending');
    expect(copy.expected).toBe('ok');
    expect(copy.actions).toMatchObject([{ type: 'wait', ms: 500 }]);
    expect(copy.screenshot).toBeTruthy();
    expect(copy.screenshot).not.toBe(first.screenshot);
    expect(fs.existsSync(path.join(svc.getSessionDir(s.id), copy.screenshot!))).toBe(true);
    const [api, note] = copy.blocks!;
    expect(api).toMatchObject({ kind: 'api', request: 'GET http://x/y', checks: 'status 200' });
    expect(api.response).toBeUndefined();
    expect(api.meta).toBeUndefined();
    expect(api.id).not.toBe(original.blocks![0].id);
    expect(note.response).toBe('anotação');
    expect(() => svc.duplicateStep(s.id, 'nao-existe')).toThrow('Passo não encontrado.');
  });

  it('moveStep troca a posição do passo, leva ao início/fim e ignora quem já está lá', () => {
    const svc = make();
    const s = svc.createSession({ task: 'WT-8', kind: 'qa' });
    svc.addStep(s.id, null, 'A');
    svc.addStep(s.id, null, 'B');
    const [a, b, c] = svc.addStep(s.id, null, 'C').steps;
    const titles = (x: { steps: { title: string }[] }) => x.steps.map((st) => st.title);
    expect(titles(svc.moveStep(s.id, b.id, 'up'))).toEqual(['B', 'A', 'C']);
    expect(titles(svc.moveStep(s.id, b.id, 'up'))).toEqual(['B', 'A', 'C']);
    expect(titles(svc.moveStep(s.id, a.id, 'down'))).toEqual(['B', 'C', 'A']);
    expect(titles(svc.moveStep(s.id, a.id, 'down'))).toEqual(['B', 'C', 'A']);
    expect(titles(svc.moveStep(s.id, c.id, 'top'))).toEqual(['C', 'B', 'A']);
    expect(titles(svc.moveStep(s.id, c.id, 'bottom'))).toEqual(['B', 'A', 'C']);
    expect(titles(svc.moveStep(s.id, c.id, 'bottom'))).toEqual(['B', 'A', 'C']);
    expect(() => svc.moveStep(s.id, 'nao-existe', 'up')).toThrow('Passo não encontrado.');
  });

  it('o PDF sai de uma cópia com os prints por arquivo, que é removida; o HTML continua autocontido', async () => {
    let pdfSource = '';
    let pdfSourcePath = '';
    const svc = new EvidenceService({
      rootDir: root,
      getSettings: () => settings as AppSettings,
      fetchImpl: fetchImpl as unknown as typeof fetch,
      renderPdf: async (htmlPath: string) => {
        pdfSourcePath = htmlPath;
        pdfSource = fs.readFileSync(htmlPath, 'utf-8');
        return Buffer.from('%PDF');
      },
      now: () => new Date(2026, 0, 2, 3, 4, 5)
    });
    const s = svc.createSession({ task: 'WT-11', kind: 'qa' });
    const step = svc.addStep(s.id, Buffer.from('png'), 'Com print').steps[0];

    const files = await svc.generateReport(s.id, true);
    expect(pdfSource).toContain(`src="${step.screenshot}"`);
    expect(pdfSource).not.toContain('base64,');
    expect(path.dirname(pdfSourcePath)).toBe(path.dirname(files.html));
    expect(fs.existsSync(pdfSourcePath)).toBe(false);
    expect(fs.readFileSync(files.html, 'utf-8')).toContain('data:image/png;base64,');
  });

  it('removeVideo e deleteStep apagam a gravação, e uma nova não sobrescreve a existente', () => {
    const svc = make();
    const s = svc.createSession({ task: 'WT-8', kind: 'qa' });
    svc.saveVideo(s.id, Buffer.from('um'));
    const two = svc.saveVideo(s.id, Buffer.from('dois'));
    expect(two.videos).toEqual(['video-01.webm', 'video-02.webm']);
    const dir = svc.getSessionDir(s.id);

    const afterRemove = svc.removeVideo(s.id, two.steps[0].id);
    expect(afterRemove.videos).toEqual(['video-02.webm']);
    expect(afterRemove.steps[0].video).toBeUndefined();
    expect(afterRemove.steps).toHaveLength(2);
    expect(fs.existsSync(path.join(dir, 'video-01.webm'))).toBe(false);

    // total + 1 seria video-02 (ainda existe): precisa pegar o próximo livre
    const three = svc.saveVideo(s.id, Buffer.from('tres'));
    expect(three.videos).toEqual(['video-02.webm', 'video-03.webm']);
    expect(fs.readFileSync(path.join(dir, 'video-02.webm'), 'utf8')).toBe('dois');

    const afterDelete = svc.deleteStep(s.id, three.steps[1].id);
    expect(afterDelete.videos).toEqual(['video-03.webm']);
    expect(fs.existsSync(path.join(dir, 'video-02.webm'))).toBe(false);
  });

  it('grava MP4 quando o conteúdo é MP4, sem colidir com WebM já existente', () => {
    const svc = make();
    const s = svc.createSession({ task: 'WT-12', kind: 'qa' });
    const mp4 = Buffer.concat([Buffer.from([0, 0, 0, 0x18]), Buffer.from('ftypisom'), Buffer.from('dados')]);
    svc.saveVideo(s.id, Buffer.from('webm'));
    const after = svc.saveVideo(s.id, mp4);
    expect(after.videos).toEqual(['video-01.webm', 'video-02.mp4']);
    expect(fs.existsSync(path.join(svc.getSessionDir(s.id), 'video-02.mp4'))).toBe(true);
    expect(svc.getVideoDataUrl(s.id, 'video-02.mp4')).toMatch(/^data:video\/mp4;base64,/);
    expect(svc.getVideoDataUrl(s.id, 'video-01.webm')).toMatch(/^data:video\/webm;base64,/);
    expect(svc.getVideoDataUrl(s.id, 'video-01.avi')).toBeNull();
  });

  it('removeScreenshot apaga só o print e mantém o passo', () => {
    const svc = make();
    const s = svc.createSession({ task: 'WT-9', kind: 'qa' });
    const withStep = svc.addStep(s.id, Buffer.from('png'), 'Passo', { marker: { x: 0.5, y: 0.5 } });
    const step = withStep.steps[0];
    const file = path.join(svc.getSessionDir(s.id), step.screenshot!);
    expect(fs.existsSync(file)).toBe(true);
    const after = svc.removeScreenshot(s.id, step.id);
    expect(after.steps).toHaveLength(1);
    expect(after.steps[0].screenshot).toBeUndefined();
    expect(after.steps[0].marker).toBeUndefined();
    expect(fs.existsSync(file)).toBe(false);
  });

  it('rejeita ids que escapam da pasta raiz', () => {
    const svc = make();
    expect(() => svc.get('../x__20260102-030405')).toThrow();
    expect(() => svc.deleteSession('..__20260102-030405')).toThrow();
  });

  it('a tarefa é opcional: sem ela a pasta é "sem-tarefa" e o título ganha um nome', () => {
    const s = make().createSession({ task: '  ', kind: 'dev' });
    expect(s.task).toBe('');
    expect(s.id.startsWith('sem-tarefa__')).toBe(true);
    expect(s.title).toMatch(/^Evidência de /);
  });

  it('sem tarefa só a publicação no Jira é recusada', async () => {
    const svc = make();
    const s = svc.createSession({ task: '', kind: 'qa' });
    const result = await svc.publishToJira(s.id, '', { includeVideos: false });
    expect(result.success).toBe(false);
    expect(result.error).toMatch(/Chave do Jira/);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('gera HTML e PDF', async () => {
    const svc = make();
    const s = svc.createSession({ task: 'WT-1', kind: 'dev' });
    const files = await svc.generateReport(s.id, true);
    expect(fs.readFileSync(files.html, 'utf-8')).toContain('<!doctype html>');
    expect(fs.readFileSync(files.pdf!, 'utf-8')).toBe('%PDF');
  });

  it('publica no Jira: anexa o PDF, pula vídeo grande e comenta', async () => {
    const svc = make();
    const s = svc.createSession({ task: 'WT-1', kind: 'qa' });
    svc.saveVideo(s.id, Buffer.from('abc'));
    const result = await svc.publishToJira(s.id, 'wt-1', { includeVideos: true });
    expect(result).toMatchObject({ success: true, issueKey: 'WT-1', attached: ['relatorio_WT-1.pdf', 'video-01.webm'] });
    const urls = fetchImpl.mock.calls.map((c) => c[0]);
    expect(urls).toEqual([
      'https://jira.example.com/rest/api/2/issue/WT-1/attachments',
      'https://jira.example.com/rest/api/2/issue/WT-1/attachments',
      'https://jira.example.com/rest/api/2/issue/WT-1/comment'
    ]);
    expect(fetchImpl.mock.calls[0][1].headers.Authorization).toBe('Bearer S3CRET');
  });

  it('edita os dados da evidência sem mudar a pasta', () => {
    const svc = make();
    const s = svc.createSession({ task: 'WT-1', kind: 'qa', title: 'Antigo', tester: 'Ana', environment: 'v1' });
    const updated = svc.updateSession(s.id, { task: 'WT-2', title: 'Novo', kind: 'dev', tester: '', environment: 'v2 / branch x' });
    expect(updated).toMatchObject({ id: s.id, task: 'WT-2', title: 'Novo', kind: 'dev', tester: undefined, environment: 'v2 / branch x' });
    expect(svc.get(s.id).title).toBe('Novo');
    expect(svc.updateSession(s.id, { title: '  ' }).title).toBe('WT-2');
    expect(svc.updateSession(s.id, { task: ' ', title: ' ' })).toMatchObject({ task: '', title: 'Evidência sem título' });
    expect(svc.updateSession(s.id, { kind: 'xx' as never }).kind).toBe('dev');
  });

  it('links: grava só os válidos, remove ao limpar e leva para a reexecução', () => {
    const svc = make();
    const s = svc.createSession({ task: 'WT-1', kind: 'qa', links: [{ id: 'a', kind: 'pr', label: 'v1', url: 'github.com/o/r/pull/1' }, { id: 'b', kind: 'api', url: 'javascript:1' }] });
    expect(s.links).toEqual([{ id: 'a', kind: 'pr', label: 'v1', url: 'https://github.com/o/r/pull/1' }]);
    expect(svc.createReplaySession(s.id).links?.[0].url).toBe('https://github.com/o/r/pull/1');
    const withMore = svc.updateSession(s.id, { links: [...(s.links ?? []), { id: 'c', kind: 'video', url: 'https://v.example.com/x' }] });
    expect(withMore.links).toHaveLength(2);
    expect(svc.get(s.id).links).toHaveLength(2);
    expect(svc.updateSession(s.id, { title: 'Outro' }).links).toHaveLength(2);
    expect('links' in svc.updateSession(s.id, { links: [] })).toBe(false);
    expect(svc.createSession({ task: 'WT-2', kind: 'dev' }).links).toBeUndefined();
  });

  it('prévia da publicação: mesmo comentário e anexos do envio, sem tocar no Jira', async () => {
    const svc = make();
    const s = svc.createSession({ task: 'WT-1', kind: 'qa', title: 'Teste da carga' });
    svc.saveVideo(s.id, Buffer.from('abc'));
    const preview = svc.previewJiraPublication(s.id, true);
    expect(preview.attachments.map((a) => a.name)).toEqual(['relatorio_WT-1.pdf', 'video-01.webm']);
    expect(preview.comment).toContain('Teste da carga');
    expect(preview.comment).toContain('[^relatorio_WT-1.pdf]');
    expect(preview.comment).toContain('[^video-01.webm]');
    expect(svc.previewJiraPublication(s.id, false).comment).not.toContain('video-01.webm');
    expect(fetchImpl).not.toHaveBeenCalled();
    const sent = await svc.publishToJira(s.id, 'WT-1', { includeVideos: true });
    expect(sent.attached).toEqual(preview.attachments.map((a) => a.name));
  });

  const jiraError = (status: number, body: unknown) => ({ ok: false, status, text: async () => JSON.stringify(body) });

  it('anexo recusado (404): diz que foi o anexo, traz o motivo do Jira e não comenta', async () => {
    fetchImpl.mockResolvedValueOnce(jiraError(404, { errorMessages: ['Attachments are disabled'] }));
    const svc = make();
    const s = svc.createSession({ task: 'WT-1', kind: 'qa' });
    const r = await svc.publishToJira(s.id, 'WT-1', { includeVideos: false });
    expect(r).toMatchObject({ success: false, failedStep: 'attach' });
    expect(r.error).toContain('anexo relatorio_WT-1.pdf');
    expect(r.error).toContain('HTTP 404');
    expect(r.error).toContain('Criar anexos');
    expect(r.error).toContain('Attachments are disabled');
    expect(r.error).toContain('só o comentário');
    expect(r.error).not.toContain('S3CRET');
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('tentar de novo não anexa outra vez o que já subiu, e o comentário cita o anexo', async () => {
    const svc = make();
    const s = svc.createSession({ task: 'WT-1', kind: 'qa' });
    svc.saveVideo(s.id, Buffer.from('abc'));
    // O PDF sobe e a rede cai no vídeo
    fetchImpl.mockResolvedValueOnce({ ok: true, status: 200 }).mockRejectedValueOnce(new TypeError('fetch failed'));
    const r = await svc.publishToJira(s.id, 'WT-1', { includeVideos: true });
    expect(r).toMatchObject({ success: false, failedStep: 'attach', attached: ['relatorio_WT-1.pdf'] });
    expect(r.error).toContain('Já foram enviados: relatorio_WT-1.pdf');
    expect(svc.previewJiraPublication(s.id, false, false).comment).toContain('relatorio_WT-1.pdf');

    fetchImpl.mockClear();
    const again = await svc.publishToJira(s.id, 'WT-1', { includeVideos: true });
    expect(again).toMatchObject({ success: true, attached: ['relatorio_WT-1.pdf', 'video-01.webm'] });
    expect(fetchImpl.mock.calls.map((c) => String(c[0]).split('/').pop())).toEqual(['attachments', 'comment']);
  });

  it('comentário recusado depois do anexo: avisa que o anexo já foi e que não vai de novo', async () => {
    fetchImpl.mockResolvedValueOnce({ ok: true, status: 200 }).mockResolvedValueOnce(jiraError(403, { errorMessages: ['No permission'] }));
    const svc = make();
    const s = svc.createSession({ task: 'WT-1', kind: 'qa' });
    const r = await svc.publishToJira(s.id, 'WT-1', { includeVideos: false });
    expect(r).toMatchObject({ success: false, failedStep: 'comment', attached: ['relatorio_WT-1.pdf'] });
    expect(r.error).toContain('comentário');
    expect(r.error).toContain('Adicionar comentários');
    expect(r.error).toContain('já foram enviados (relatorio_WT-1.pdf)');
    expect(r.error).toContain('só o que faltou');
  });

  it('Jira recusa o cliente (XSRF): tenta outro User-Agent e segue com ele no comentário', async () => {
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    fetchImpl
      .mockResolvedValueOnce({ ok: false, status: 403, text: async () => 'XSRF check failed' })
      .mockResolvedValueOnce({ ok: true, status: 200 })
      .mockResolvedValueOnce({ ok: true, status: 200 });
    const svc = make();
    const s = svc.createSession({ task: 'WT-1', kind: 'qa' });
    const r = await svc.publishToJira(s.id, 'WT-1', { includeVideos: false });
    expect(r).toMatchObject({ success: true, attached: ['relatorio_WT-1.pdf'] });
    const uas = fetchImpl.mock.calls.map((c) => c[1].headers['User-Agent']);
    expect(uas).toEqual([undefined, 'curl/8.4.0', 'curl/8.4.0']);
    expect(fetchImpl.mock.calls[2][1].headers['X-Atlassian-Token']).toBe('no-check');
    expect(JSON.stringify(errSpy.mock.calls)).not.toContain('S3CRET');
    errSpy.mockRestore();
  });

  it('recusa por permissão (403 sem XSRF): não troca de User-Agent', async () => {
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    fetchImpl.mockResolvedValueOnce(jiraError(403, { errorMessages: ['No permission'] }));
    const svc = make();
    const s = svc.createSession({ task: 'WT-1', kind: 'qa' });
    const r = await svc.publishToJira(s.id, 'WT-1', { includeVideos: false });
    expect(r).toMatchObject({ success: false, failedStep: 'attach' });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    errSpy.mockRestore();
  });

  it('PDF que não gera: não culpa o Jira, não publica nada e oferece só o comentário', async () => {
    const svc = new EvidenceService({
      rootDir: root,
      getSettings: () => settings as AppSettings,
      fetchImpl: fetchImpl as unknown as typeof fetch,
      renderPdf: async () => {
        throw new Error('printToPDF falhou');
      },
      now: () => new Date(2026, 0, 2, 3, 4, 5)
    });
    const s = svc.createSession({ task: 'WT-1', kind: 'qa' });
    const r = await svc.publishToJira(s.id, 'WT-1', { includeVideos: false });
    expect(r).toMatchObject({ success: false, failedStep: 'report', attached: [] });
    expect(r.error).toContain('relatório em PDF');
    expect(r.error).toContain('printToPDF falhou');
    expect(r.error).not.toContain('Jira. Confira a rede');
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('só comentário: não gera PDF nem anexa e o comentário não lista anexos', async () => {
    const svc = make();
    const s = svc.createSession({ task: 'WT-1', kind: 'qa' });
    svc.saveVideo(s.id, Buffer.from('abc'));
    const r = await svc.publishToJira(s.id, 'WT-1', { includeVideos: true, attachFiles: false });
    expect(r).toMatchObject({ success: true, attached: [] });
    expect(fetchImpl.mock.calls.map((c) => c[0])).toEqual(['https://jira.example.com/rest/api/2/issue/WT-1/comment']);
    expect(JSON.parse(String(fetchImpl.mock.calls[0][1].body)).body).not.toContain('Anexos:');
    expect(svc.previewJiraPublication(s.id, true, false).attachments).toEqual([]);
  });

  it('devolve erro amigável sem vazar o token', async () => {
    fetchImpl.mockResolvedValue({ ok: false, status: 401 });
    const s = make().createSession({ task: 'WT-1', kind: 'qa' });
    const result = await make().publishToJira(s.id, 'WT-1', { includeVideos: false });
    expect(result.success).toBe(false);
    expect(result.error).toContain('401');
    expect(result.error).not.toContain('S3CRET');
  });

  it('busca título, status e responsável da issue no Jira', async () => {
    fetchImpl.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ fields: { summary: 'Corrigir NF', status: { name: 'Em teste' }, assignee: { displayName: 'Ana' } } })
    });
    const result = await make().lookupIssue('wt-9');
    expect(result).toMatchObject({ success: true, issueKey: 'WT-9', summary: 'Corrigir NF', status: 'Em teste', assignee: 'Ana' });
    expect(String(fetchImpl.mock.calls[0][0])).toContain('/rest/api/2/issue/WT-9');
  });

  it('traz descrição e subtarefas da issue', async () => {
    fetchImpl.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ fields: { summary: 'X', description: 'Texto da issue', subtasks: [{ key: 'WT-10', fields: { summary: 'Sub', status: { name: 'Aberta' } } }] } })
    });
    const result = await make().lookupIssue('WT-9');
    expect(String(fetchImpl.mock.calls[0][0])).toContain('description,subtasks');
    expect(result.description).toBe('Texto da issue');
    expect(result.subtasks).toHaveLength(1);
    expect(result.subtasks?.[0]).toMatchObject({ key: 'WT-10', summary: 'Sub', status: 'Aberta' });
    expect(result.subtasks?.[0].url).toMatch(/\/browse\/WT-10$/);
  });

  it('informa issue inexistente e chave inválida', async () => {
    fetchImpl.mockResolvedValue({ ok: false, status: 404 });
    expect((await make().lookupIssue('WT-9')).error).toMatch(/não encontrada/);
    expect((await make().lookupIssue('xx')).success).toBe(false);
  });

  it('valida chave e configuração do Jira', async () => {
    const svc = make();
    const s = svc.createSession({ task: 'WT-1', kind: 'qa' });
    expect((await svc.publishToJira(s.id, 'abc', { includeVideos: false })).success).toBe(false);
    settings = {};
    expect((await svc.publishToJira(s.id, 'WT-1', { includeVideos: false })).error).toMatch(/Cadastre/);
  });
});

describe('EvidenceService.addCaseSteps', () => {
  it('cria passos sem print com dados de teste e esperado, e a cópia leva os dados', () => {
    const root2 = fs.mkdtempSync(path.join(os.tmpdir(), 'evid-'));
    const svc = new EvidenceService({
      rootDir: root2,
      getSettings: () => ({}) as AppSettings,
      fetchImpl: vi.fn() as unknown as typeof fetch,
      renderPdf: async () => Buffer.from('%PDF'),
      now: () => new Date(2026, 0, 2, 3, 4, 5)
    });
    const s = svc.createSession({ task: 'WT-12', kind: 'qa' });
    const after = svc.addCaseSteps(s.id, [{ title: 'Logar', testData: 'user=ana', expected: 'Entra' }, { title: '  ' }, { title: 'Salvar' }]);
    expect(after.steps.map((x) => x.title)).toEqual(['Logar', 'Salvar']);
    expect(after.steps[0]).toMatchObject({ testData: 'user=ana', expected: 'Entra', result: 'pending' });
    expect(after.steps[0].screenshot).toBeUndefined();
    expect(svc.updateStep(s.id, after.steps[1].id, { testData: 'pedido 7' }).steps[1].testData).toBe('pedido 7');
    expect(svc.duplicateStep(s.id, after.steps[0].id).steps[1].testData).toBe('user=ana');
  });
});
