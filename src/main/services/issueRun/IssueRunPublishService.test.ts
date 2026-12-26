import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { IssueRun } from '../../../shared/issueRun';
import type { AppSettings } from '../../../shared/types';
import { EvidenceService } from '../EvidenceService';
import { IssueRunPublishService } from './IssueRunPublishService';
import { IssueRunStore } from './IssueRunStore';

const ZEPHYR = 'https://zephyr.example.com/rest/atm/1.0';
const JIRA = 'https://jira.example.com';
const reply = (body: unknown, status = 200) => ({ ok: status >= 200 && status < 300, status, json: async () => body, text: async () => JSON.stringify(body) });
const refuse = (status: number) => reply({ errorMessages: ['Sem permissão'] }, status);

describe('IssueRunPublishService', () => {
  let root: string;
  let evidence: EvidenceService;
  let store: IssueRunStore;
  let service: IssueRunPublishService;
  /** Respostas por destino; os testes trocam para simular falhas. */
  let zephyrReply: (url: string) => ReturnType<typeof reply>;
  let jiraReply: (url: string) => ReturnType<typeof reply>;
  const fetchImpl = vi.fn(async (url: string, _init?: RequestInit) => (url.startsWith(JIRA) ? jiraReply(url) : zephyrReply(url)));
  const urls = (match: RegExp) => fetchImpl.mock.calls.map((c) => String(c[0])).filter((u) => match.test(u));
  const settings = {
    integrationCredentials: { zephyr: { baseUrl: ZEPHYR, token: 'TZ' } },
    jiraSources: [{ id: 'j', name: 'Jira', baseUrl: JIRA, authToken: 'TJ', enabled: true }]
  } as Partial<AppSettings>;
  const everything = { confirmed: true, zephyr: true, jira: true };

  /** Fluxo com um caso por entrada; `pending` deixa um passo sem resultado. */
  const makeRun = (cases: { key: string; pending?: boolean; inCycle?: boolean }[], cycleKey: string | null = 'WIN-C45'): IssueRun => {
    const run = store.create('WIN-1234');
    const withCases = cases.map((def) => {
      const s = evidence.createSession({ task: def.key, title: `Caso ${def.key}`, kind: 'qa', environment: 'HML' });
      const added = evidence.addStep(s.id, Buffer.from('png'), 'Abrir a rotina');
      if (!def.pending) evidence.updateStep(s.id, added.steps[0].id, { result: 'passed' });
      return { key: def.key, name: `Caso ${def.key}`, selected: true, sessionId: s.id, ...(def.inCycle === undefined ? {} : { inCycle: def.inCycle }) };
    });
    return store.save({ ...run, stage: 'run', cycleKey: cycleKey ?? undefined, version: { version: '38.0.0.172' }, cases: withCases });
  };

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'issue-run-pub-'));
    evidence = new EvidenceService({ rootDir: path.join(root, 'ev'), getSettings: () => settings as AppSettings, fetchImpl: fetchImpl as unknown as typeof fetch, renderPdf: async () => Buffer.from('%PDF') });
    store = new IssueRunStore(path.join(root, 'runs'));
    service = new IssueRunPublishService({ store, evidence });
    fetchImpl.mockClear();
    zephyrReply = (url) => (/\/attachments$/.test(url) ? reply({}, 201) : reply({ id: 900 }, 201));
    jiraReply = () => reply({}, 200);
  });
  afterEach(() => fs.rmSync(root, { recursive: true, force: true }));

  it('recusa o envio sem a confirmação do QA e não chama a rede', async () => {
    const run = makeRun([{ key: 'WIN-T1' }]);
    await expect(service.send(run.id, { ...everything, confirmed: false })).rejects.toThrow('Envio não autorizado pelo QA.');
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  describe('prévia', () => {
    it('mostra o comentário, os anexos e libera o envio quando está tudo certo', () => {
      const run = makeRun([{ key: 'WIN-T1' }, { key: 'WIN-T2' }]);
      const p = service.preview(run.id);
      expect(p).toMatchObject({ canSend: true, problems: [], jiraAttachments: ['relatorio_WIN-T1.pdf', 'relatorio_WIN-T2.pdf'] });
      expect(p.cases[0]).toMatchObject({ caseKey: 'WIN-T1', prints: 1, problems: [], summary: { passed: 1, verdict: 'passed' } });
      expect(p.jiraComment).toContain('Versão testada: *38.0.0.172*');
      expect(p.jiraComment).toContain('# WIN-T2');
    });

    it('aponta passo pendente, falta de ciclo, caso fora do ciclo e fluxo sem evidência', () => {
      const pending = service.preview(makeRun([{ key: 'WIN-T1', pending: true }]).id);
      expect(pending.canSend).toBe(false);
      expect(pending.cases[0].problems[0]).toMatch(/passo pendente/);

      expect(service.preview(makeRun([{ key: 'WIN-T1' }], null).id).problems.join(' ')).toMatch(/ciclo do Zephyr/);
      expect(service.preview(makeRun([{ key: 'WIN-T1', inCycle: false }]).id).problems.join(' ')).toMatch(/WIN-T1 não está no ciclo WIN-C45/);

      const empty = store.save({ ...store.create('WIN-9'), cycleKey: 'WIN-C1', cases: [{ key: 'WIN-T1', name: 'A', selected: true }] });
      expect(service.preview(empty.id)).toMatchObject({ canSend: false, cases: [] });
    });

    it('caso marcado sem evidência não some calado: impede o envio até desmarcar', () => {
      const run = makeRun([{ key: 'WIN-T1' }]);
      const extra = { key: 'WIN-T2', name: 'B', selected: true, error: 'sem passos' };
      const withExtra = store.save({ ...run, cases: [...run.cases, extra] });
      expect(service.preview(withExtra.id)).toMatchObject({ canSend: false, problems: [expect.stringMatching(/WIN-T2 está marcado, mas não tem evidência/)] });
      store.save({ ...withExtra, cases: [...run.cases, { ...extra, selected: false }] });
      expect(service.preview(run.id).canSend).toBe(true);
    });

    it('send recusa quando a prévia tem problemas', async () => {
      const run = makeRun([{ key: 'WIN-T1', pending: true }]);
      await expect(service.send(run.id, everything)).rejects.toThrow(/passo pendente/);
      expect(fetchImpl).not.toHaveBeenCalled();
    });
  });

  it('envio completo: um resultado por caso no Zephyr e um comentário só no Jira, tudo gravado', async () => {
    const run = makeRun([{ key: 'WIN-T1' }, { key: 'WIN-T2' }]);
    const saved = await service.send(run.id, everything);

    expect(saved.stage).toBe('send');
    expect(saved.zephyr).toMatchObject({ status: 'sent', cases: [{ caseKey: 'WIN-T1', status: 'sent', resultStatus: 'Pass', resultId: 900, attached: 1, attachFailed: 0 }, { caseKey: 'WIN-T2', status: 'sent' }] });
    expect(saved.jira).toMatchObject({ status: 'sent', commentPosted: true, attached: ['relatorio_WIN-T1.pdf', 'relatorio_WIN-T2.pdf'] });
    expect(saved.jira.error).toBeUndefined();
    expect(urls(/\/comment$/)).toHaveLength(1);
    expect(urls(/\/attachments$/).filter((u) => u.startsWith(JIRA))).toHaveLength(2);
    const commentCall = fetchImpl.mock.calls.find((c) => String(c[0]).endsWith('/comment'));
    expect(JSON.parse((commentCall?.[1] as RequestInit).body as string).body).toContain('Anexos: [^relatorio_WIN-T1.pdf], [^relatorio_WIN-T2.pdf]');
    expect(store.get(run.id).jira.commentPosted).toBe(true);
  });

  it('Zephyr parcial: o erro de um caso não interrompe os outros e o reenvio só refaz o que falhou', async () => {
    const run = makeRun([{ key: 'WIN-T1' }, { key: 'WIN-T2' }]);
    zephyrReply = (url) => (url.includes('/testcase/WIN-T1/') ? reply({}, 404) : /\/attachments$/.test(url) ? reply({}, 201) : reply({ id: 7 }, 201));
    const first = await service.send(run.id, { ...everything, jira: false });
    expect(first.zephyr.status).toBe('partial');
    expect(first.zephyr.cases.map((c) => [c.caseKey, c.status])).toEqual([['WIN-T1', 'failed'], ['WIN-T2', 'sent']]);
    expect(first.zephyr.cases[0].error).toMatch(/não encontrado/);
    expect(first.zephyr.error).toMatch(/^WIN-T1:/);

    fetchImpl.mockClear();
    zephyrReply = (url) => (/\/attachments$/.test(url) ? reply({}, 201) : reply({ id: 8 }, 201));
    const second = await service.send(run.id, { ...everything, jira: false });
    expect(urls(/\/testresult$/)).toHaveLength(1);
    expect(urls(/\/testresult$/)[0]).toContain('/testcase/WIN-T1/');
    expect(second.zephyr.status).toBe('sent');
    expect(second.zephyr.error).toBeUndefined();
    expect(second.zephyr.cases.find((c) => c.caseKey === 'WIN-T2')?.resultId).toBe(7);
  });

  it('print que não subiu: fica parcial e o reenvio anexa só ele, no mesmo resultado', async () => {
    const run = makeRun([{ key: 'WIN-T1' }]);
    const sessionId = run.cases[0].sessionId as string;
    const added = evidence.addStep(sessionId, Buffer.from('png2'), 'Gravar');
    evidence.updateStep(sessionId, added.steps[1].id, { result: 'passed' });
    let uploads = 0;
    zephyrReply = (url) => (/\/attachments$/.test(url) ? (++uploads === 2 ? reply({}, 500) : reply({}, 201)) : reply({ id: 7 }, 201));
    const first = await service.send(run.id, { ...everything, jira: false });
    expect(first.zephyr.status).toBe('partial');
    expect(first.zephyr.cases[0]).toMatchObject({ status: 'sent', resultId: 7, attached: 1, attachFailed: 1, failedPrints: ['passo-2-gravar.png'] });
    expect(first.zephyr.error).toMatch(/^WIN-T1:/);

    // O título mudou depois do envio: o print ainda é achado pelo número do passo.
    evidence.updateStep(sessionId, added.steps[1].id, { title: 'Gravar o pedido' });
    fetchImpl.mockClear();
    const second = await service.send(run.id, { ...everything, jira: false });
    expect(urls(/\/testresult$/)).toHaveLength(0);
    expect(urls(/\/testresult\/7\/attachments$/)).toHaveLength(1);
    expect(second.zephyr.status).toBe('sent');
    expect(second.zephyr.error).toBeUndefined();
    expect(second.zephyr.cases[0]).toMatchObject({ attached: 2, attachFailed: 0 });
    expect(second.zephyr.cases[0].failedPrints).toBeUndefined();
  });

  it('sem o id do resultado não há como reenviar o print: não cria outro resultado', async () => {
    const run = makeRun([{ key: 'WIN-T1' }]);
    zephyrReply = () => reply({}, 201);
    const first = await service.send(run.id, { ...everything, jira: false });
    expect(first.zephyr).toMatchObject({ status: 'sent', cases: [{ attached: 0, attachFailed: 1 }] });
    fetchImpl.mockClear();
    await service.send(run.id, { ...everything, jira: false });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('todos os casos falham no Zephyr: status failed, sem lançar', async () => {
    zephyrReply = () => reply({}, 500);
    const saved = await service.send(makeRun([{ key: 'WIN-T1' }]).id, { ...everything, jira: false });
    expect(saved.zephyr.status).toBe('failed');
    expect(saved.zephyr.cases[0].status).toBe('failed');
  });

  it('falha de rede vira erro em pt-BR com Como resolver', async () => {
    zephyrReply = () => {
      throw new TypeError('fetch failed');
    };
    const saved = await service.send(makeRun([{ key: 'WIN-T1' }]).id, { ...everything, jira: false });
    expect(saved.zephyr.cases[0].error).toMatch(/Como resolver/);
  });

  it('Jira com falha no anexo: o comentário sobe, fica parcial e o reenvio anexa o que falta sem repetir o comentário', async () => {
    const run = makeRun([{ key: 'WIN-T1' }]);
    jiraReply = (url) => (url.endsWith('/attachments') ? refuse(403) : reply({}, 201));
    const first = await service.send(run.id, { ...everything, zephyr: false });
    expect(first.jira).toMatchObject({ status: 'partial', failedStep: 'attach', commentPosted: true, attached: [] });
    // Guarda o texto que foi ao Jira, sem a lista de anexos que não subiram
    expect(first.jira.comment).toContain('WIN-T1');
    expect(first.jira.comment).not.toContain('[^');
    expect(first.jira.error).toMatch(/anexo/);
    expect(first.jira.error).toContain('O comentário está na issue');
    expect(first.jira.error).not.toContain('Nada foi publicado');
    expect(urls(/\/comment$/)).toHaveLength(1);

    // Reenvio que falha de novo: o comentário continua publicado, e a mensagem não pode dizer o contrário
    const again = await service.send(run.id, { ...everything, zephyr: false });
    expect(again.jira.error).toContain('O comentário está na issue');
    expect(again.jira.error).not.toContain('Nada foi publicado');

    fetchImpl.mockClear();
    jiraReply = () => reply({}, 200);
    const second = await service.send(run.id, { ...everything, zephyr: false });
    expect(urls(/\/comment$/)).toHaveLength(0);
    expect(urls(/\/attachments$/)).toHaveLength(1);
    expect(second.jira).toMatchObject({ status: 'sent', commentPosted: true, attached: ['relatorio_WIN-T1.pdf'] });
    expect(second.jira.failedStep).toBeUndefined();
    expect(second.jira.error).toBeUndefined();
  });

  it('Jira falha por inteiro: status failed e o reenvio posta o comentário', async () => {
    const run = makeRun([{ key: 'WIN-T1' }]);
    jiraReply = () => refuse(401);
    const first = await service.send(run.id, { ...everything, zephyr: false });
    expect(first.jira).toMatchObject({ status: 'failed', commentPosted: false });
    jiraReply = () => reply({}, 200);
    expect((await service.send(run.id, { ...everything, zephyr: false })).jira).toMatchObject({ status: 'sent', commentPosted: true });
  });

  it('os destinos são independentes: falha de um não impede o outro', async () => {
    zephyrReply = () => reply({}, 500);
    const a = await service.send(makeRun([{ key: 'WIN-T1' }]).id, everything);
    expect(a.zephyr.status).toBe('failed');
    expect(a.jira.status).toBe('sent');

    jiraReply = () => refuse(403);
    zephyrReply = (url) => (/\/attachments$/.test(url) ? reply({}, 201) : reply({ id: 1 }, 201));
    const b = await service.send(makeRun([{ key: 'WIN-T1' }]).id, everything);
    expect(b.zephyr.status).toBe('sent');
    expect(b.jira.status).toBe('failed');
  });

  it('só envia ao Zephyr quando o Jira não foi pedido, e vice-versa', async () => {
    await service.send(makeRun([{ key: 'WIN-T1' }]).id, { ...everything, jira: false });
    expect(urls(/jira\.example\.com/)).toHaveLength(0);
    fetchImpl.mockClear();
    await service.send(makeRun([{ key: 'WIN-T1' }]).id, { ...everything, zephyr: false });
    expect(urls(/zephyr\.example\.com/)).toHaveLength(0);
  });
});
