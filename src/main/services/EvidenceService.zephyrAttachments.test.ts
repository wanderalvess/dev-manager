import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AppSettings } from '../../shared/types';
import { EvidenceService } from './EvidenceService';

const BASE = 'https://jiraproducao.totvs.com.br/rest/atm/1.0';
const reply = (body: unknown, status = 200) => ({ ok: status >= 200 && status < 300, status, json: async () => body });
/** Recusa com corpo em texto, como o Jira (XSRF) e o Cloudflare respondem. */
const refuse = (status: number, text: string) => ({ ok: false, status, json: async () => ({}), text: async () => text });

type Call = [string, RequestInit];
const callsOf = (fn: ReturnType<typeof vi.fn>) => fn.mock.calls as unknown as Call[];
const isAttach = (url: string) => /\/testresult\/\d+\/attachments$/.test(url);

describe('EvidenceService: casos do Zephyr pela issue', () => {
  let root: string;
  let fetchImpl: ReturnType<typeof vi.fn>;
  const settings = { integrationCredentials: { zephyr: { baseUrl: BASE, token: 'TOKEN-TESTE' } } } as Partial<AppSettings>;
  const make = (s: Partial<AppSettings> = settings) =>
    new EvidenceService({ rootDir: root, getSettings: () => s as AppSettings, fetchImpl: fetchImpl as unknown as typeof fetch, renderPdf: async () => Buffer.from('%PDF') });

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'evid-issue-'));
    fetchImpl = vi.fn(async () => reply([{ key: 'WIN-T101', name: 'Pedido com desconto' }, { key: 'WIN-T102', name: 'Cancelar pedido' }]));
  });
  afterEach(() => fs.rmSync(root, { recursive: true, force: true }));

  it('busca os casos vinculados à issue com a credencial compartilhada', async () => {
    const found = await make().fetchZephyrIssueCases('win-1234');
    const [url, init] = callsOf(fetchImpl)[0];
    expect(url).toBe(`${BASE}/issuelink/WIN-1234/testcases`);
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer TOKEN-TESTE');
    expect(found).toEqual({ issueKey: 'WIN-1234', cases: [{ key: 'WIN-T101', name: 'Pedido com desconto' }, { key: 'WIN-T102', name: 'Cancelar pedido' }] });
  });

  const page = () => new Response('<html> <head><title>Log in - Jira</title></head></html>', { status: 200, headers: { 'content-type': 'text/html' } });

  it('URL só com o endereço do Jira é completada', async () => {
    await make({ integrationCredentials: { zephyr: { baseUrl: 'https://jiraproducao.totvs.com.br', token: 'TOKEN-TESTE' } } } as Partial<AppSettings>).fetchZephyrIssueCases('WIN-1');
    expect(callsOf(fetchImpl)[0][0]).toBe(`${BASE}/issuelink/WIN-1/testcases`);
  });

  it('token do Zephyr recusado: tenta o do Jira do mesmo servidor e passa a usá-lo', async () => {
    const auth = (init: RequestInit) => (init.headers as Record<string, string>).Authorization;
    fetchImpl = vi.fn(async (_url: string, init: RequestInit) => (auth(init) === 'Bearer DO-JIRA' ? reply([]) : reply({}, 401)));
    const svc = make({ integrationCredentials: { zephyr: { baseUrl: BASE, token: 'VELHO' }, jira: { baseUrl: 'https://jiraproducao.totvs.com.br', token: 'DO-JIRA' } } } as Partial<AppSettings>);
    await svc.fetchZephyrIssueCases('WIN-1');
    await svc.fetchZephyrIssueCases('WIN-1');
    expect(callsOf(fetchImpl).map(([, init]) => auth(init))).toEqual(['Bearer VELHO', 'Bearer DO-JIRA', 'Bearer DO-JIRA']);
  });

  it('os dois tokens recusados: a mensagem aponta as Configurações', async () => {
    fetchImpl = vi.fn(async () => reply({}, 401));
    await expect(make().fetchZephyrIssueCases('WIN-1')).rejects.toThrow(/HTTP 401.*Integrações & Tokens/);
  });

  it('página da web no lugar dos dados: repete sem cabeçalhos de navegador e usa a segunda resposta', async () => {
    fetchImpl = vi.fn().mockResolvedValueOnce(page()).mockResolvedValueOnce(reply([{ key: 'WIN-T101', name: 'Pedido' }]));
    expect((await make().fetchZephyrIssueCases('WIN-1')).cases).toHaveLength(1);
    const second = callsOf(fetchImpl)[1][1];
    expect(second.headers).toEqual({ Accept: 'application/json', Authorization: 'Bearer TOKEN-TESTE' });
    expect(second.credentials).toBe('omit');
  });

  it('página da web nas duas tentativas vira explicação com o título, não erro de sintaxe', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    fetchImpl = vi.fn(async () => page());
    await expect(make().fetchZephyrIssueCases('WIN-1')).rejects.toThrow(/página da web.*Log in - Jira.*URL e o token do Zephyr/s);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    expect(JSON.stringify(log.mock.calls)).not.toContain('TOKEN-TESTE');
    log.mockRestore();
  });

  it('issue sem caso vinculado devolve lista vazia, não erro', async () => {
    fetchImpl = vi.fn(async () => reply([]));
    expect((await make().fetchZephyrIssueCases('WIN-1')).cases).toEqual([]);
  });

  it('recusa chave de caso ou ciclo do Zephyr e chave inválida sem chamar a rede', async () => {
    await expect(make().fetchZephyrIssueCases('WIN-T101')).rejects.toThrow(/issue do Jira/);
    await expect(make().fetchZephyrIssueCases('WIN-C45')).rejects.toThrow(/issue do Jira/);
    await expect(make().fetchZephyrIssueCases('nada')).rejects.toThrow(/issue do Jira/);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('avisa quando o Zephyr não está configurado', async () => {
    await expect(make({}).fetchZephyrIssueCases('WIN-1234')).rejects.toThrow(/não configurado/);
  });

  it('traduz 401, 403 e 404 em mensagens claras', async () => {
    fetchImpl = vi.fn(async () => reply({}, 401));
    await expect(make().fetchZephyrIssueCases('WIN-1')).rejects.toThrow(/recusou o token/);
    fetchImpl = vi.fn(async () => reply({}, 403));
    await expect(make().fetchZephyrIssueCases('WIN-1')).rejects.toThrow(/Sem permissão/);
    fetchImpl = vi.fn(async () => reply({}, 404));
    await expect(make().fetchZephyrIssueCases('WIN-1')).rejects.toThrow(/busca de casos por issue/);
  });

  it('não repete caso marcado duas vezes', async () => {
    fetchImpl = vi.fn(async () => reply({ name: 'Caso', testScript: { steps: [{ index: 0, description: 'Abrir', testData: '', expectedResult: '' }] } }));
    const r = await make().importZephyrIssueCases(['win-t1', 'WIN-T1', ' WIN-T2 ', '']);
    expect(r.created.map((c) => c.caseKey)).toEqual(['WIN-T1', 'WIN-T2']);
  });

  it('recusa URL do Zephyr que não é http(s) ou aponta para metadados de nuvem', async () => {
    for (const baseUrl of ['file:///etc/passwd', 'http://169.254.169.254/latest']) {
      const svc = make({ integrationCredentials: { zephyr: { baseUrl, token: 'T' } } } as Partial<AppSettings>);
      await expect(svc.fetchZephyrIssueCases('WIN-1')).rejects.toThrow(/URL do Zephyr não é válida/);
    }
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('importa uma evidência por caso marcado, sem ciclo, e relata o caso que falhou', async () => {
    const CASE = { name: 'Caso', testScript: { steps: [{ index: 0, description: 'Abrir', testData: '', expectedResult: 'Abre' }] } };
    fetchImpl = vi.fn(async (url: string) => (url.endsWith('/testcase/WIN-T2') ? reply({}, 404) : reply(CASE)));
    const svc = make();
    const r = await svc.importZephyrIssueCases(['WIN-T1', 'WIN-T2'], { tester: 'Ana' });
    expect(r.created.map((c) => c.caseKey)).toEqual(['WIN-T1']);
    expect(r.failed).toEqual([{ caseKey: 'WIN-T2', error: 'Caso WIN-T2 não encontrado no Zephyr.' }]);
    const s = svc.get(r.created[0].sessionId);
    expect(s).toMatchObject({ task: 'WIN-T1', kind: 'qa', tester: 'Ana' });
    expect(s.cycleKey).toBeUndefined();
    expect(s.steps[0].zephyrIndex).toBe(0);
  });
});

describe('EvidenceService.publishZephyrExecution: anexos e Bloqueado', () => {
  let root: string;
  let fetchImpl: ReturnType<typeof vi.fn>;
  const settings = { integrationCredentials: { zephyr: { baseUrl: BASE, token: 'TOKEN-TESTE' } } } as Partial<AppSettings>;
  const make = () =>
    new EvidenceService({ rootDir: root, getSettings: () => settings as AppSettings, fetchImpl: fetchImpl as unknown as typeof fetch, renderPdf: async () => Buffer.from('%PDF') });
  const ok = { cycleKey: 'WIN-C45', caseKey: 'WIN-T102', confirmed: true };

  /** Sessão de QA com um passo por entrada; `png` põe um print no passo. */
  const qaSession = (svc: EvidenceService, steps: { title: string; result: 'passed' | 'failed' | 'blocked'; png?: boolean }[]) => {
    const s = svc.createSession({ task: 'WIN-T102', kind: 'qa' });
    for (const [i, def] of steps.entries()) {
      const added = svc.addStep(s.id, def.png ? Buffer.from(`png-${i}`) : null, def.title);
      svc.updateStep(s.id, added.steps[added.steps.length - 1].id, { result: def.result });
    }
    return s.id;
  };

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'evid-attach-'));
    fetchImpl = vi.fn(async (url: string) => (isAttach(url) ? reply({}, 201) : reply({ id: 987 }, 201)));
  });
  afterEach(() => fs.rmSync(root, { recursive: true, force: true }));

  it('anexa o print de cada passo ao resultado criado, com o número do passo no nome', async () => {
    const svc = make();
    const id = qaSession(svc, [{ title: 'Abrir a rotina', result: 'passed', png: true }, { title: 'Sem print', result: 'passed' }, { title: 'Total', result: 'failed', png: true }]);
    const r = await svc.publishZephyrExecution(id, ok);

    expect(r).toMatchObject({ status: 'Fail', resultId: 987, planned: 2, attachments: { attached: ['passo-1-abrir-a-rotina.png', 'passo-3-total.png'], failed: [] } });
    const calls = callsOf(fetchImpl);
    expect(calls).toHaveLength(3);
    const [url, init] = calls[1];
    expect(url).toBe(`${BASE}/testresult/987/attachments`);
    expect(init.method).toBe('POST');
    const headers = init.headers as Record<string, string>;
    expect(headers.Authorization).toBe('Bearer TOKEN-TESTE');
    expect(headers['X-Atlassian-Token']).toBe('no-check');
    expect(headers['User-Agent']).toContain('Mozilla');
    expect(headers['Content-Type']).toBeUndefined();
    const file = (init.body as FormData).get('file') as File;
    expect(file.name).toBe('passo-1-abrir-a-rotina.png');
    expect(Buffer.from(await file.arrayBuffer()).toString()).toBe('png-0');
  });

  it('não anexa quando o QA desmarca os prints', async () => {
    const svc = make();
    const id = qaSession(svc, [{ title: 'Abrir', result: 'passed', png: true }]);
    const r = await svc.publishZephyrExecution(id, { ...ok, attachPrints: false });
    expect(r.planned).toBe(0);
    expect(callsOf(fetchImpl)).toHaveLength(1);
  });

  it('sem prints publica só o resultado', async () => {
    const svc = make();
    const r = await svc.publishZephyrExecution(qaSession(svc, [{ title: 'Abrir', result: 'passed' }]), ok);
    expect(r).toMatchObject({ status: 'Pass', planned: 0, attachments: { attached: [], failed: [] } });
    expect(callsOf(fetchImpl)).toHaveLength(1);
  });

  it('um print que falha não desfaz o resultado nem impede os outros', async () => {
    let n = 0;
    fetchImpl = vi.fn(async (url: string) => (isAttach(url) ? reply({}, n++ === 0 ? 500 : 201) : reply({ id: 5 }, 201)));
    const svc = make();
    const id = qaSession(svc, [{ title: 'A', result: 'passed', png: true }, { title: 'B', result: 'passed', png: true }]);
    const r = await svc.publishZephyrExecution(id, ok);
    expect(r.status).toBe('Pass');
    expect(r.attachments.attached).toEqual(['passo-2-b.png']);
    expect(r.attachments.failed).toEqual([{ name: 'passo-1-a.png', error: 'O Zephyr respondeu HTTP 500 ao receber o anexo.' }]);
  });

  it('guarda a publicação e reenvia só o print que faltou, no mesmo resultado', async () => {
    let n = 0;
    fetchImpl = vi.fn(async (url: string) => (isAttach(url) ? reply({}, n++ === 0 ? 500 : 201) : reply({ id: 5 }, 201)));
    const svc = make();
    const id = qaSession(svc, [{ title: 'A', result: 'passed', png: true }, { title: 'B', result: 'passed', png: true }]);
    await svc.publishZephyrExecution(id, ok);
    expect(svc.get(id).zephyrPublished).toMatchObject({ cycleKey: 'WIN-C45', caseKey: 'WIN-T102', status: 'Pass', resultId: 5, failedPrints: ['passo-1-a.png'] });

    fetchImpl.mockClear();
    const again = await svc.resendZephyrPrints(id, true);
    expect(again.attachments).toMatchObject({ attached: ['passo-1-a.png'], failed: [] });
    expect(callsOf(fetchImpl).map((c) => c[0])).toEqual([`${BASE}/testresult/5/attachments`]);
    expect(svc.get(id).zephyrPublished?.failedPrints).toBeUndefined();
    await expect(svc.resendZephyrPrints(id, true)).rejects.toThrow(/Não há prints para reenviar/);
  });

  it('para de tentar quando o endereço de anexo não existe e marca todos como não anexados', async () => {
    fetchImpl = vi.fn(async (url: string) => (isAttach(url) ? reply({}, 404) : reply({ id: 5 }, 201)));
    const svc = make();
    const id = qaSession(svc, [{ title: 'A', result: 'passed', png: true }, { title: 'B', result: 'passed', png: true }, { title: 'C', result: 'passed', png: true }]);
    const r = await svc.publishZephyrExecution(id, ok);
    expect(r.attachments.attached).toEqual([]);
    expect(r.attachments.failed.map((f) => f.name)).toEqual(['passo-1-a.png', 'passo-2-b.png', 'passo-3-c.png']);
    expect(r.attachments.failed[2].error).toMatch(/HTTP 404/);
    expect(callsOf(fetchImpl).filter(([u]) => isAttach(u))).toHaveLength(1);
  });

  it('erro de rede num anexo vira falha do anexo, não da publicação', async () => {
    fetchImpl = vi.fn(async (url: string) => {
      if (isAttach(url)) throw new Error('socket hang up');
      return reply({ id: 5 }, 201);
    });
    const svc = make();
    const r = await svc.publishZephyrExecution(qaSession(svc, [{ title: 'A', result: 'passed', png: true }]), ok);
    expect(r.status).toBe('Pass');
    expect(r.attachments.failed[0].error).toContain('socket hang up');
  });

  it('troca o User-Agent quando o Jira recusa por XSRF e mantém o que funcionou nos próximos prints', async () => {
    fetchImpl = vi.fn(async (url: string, init: RequestInit) => {
      if (!isAttach(url)) return reply({ id: 5 }, 201);
      const ua = (init.headers as Record<string, string>)['User-Agent'];
      return ua.startsWith('Mozilla') ? refuse(403, 'XSRF check failed') : reply({}, 201);
    });
    const svc = make();
    const id = qaSession(svc, [{ title: 'A', result: 'passed', png: true }, { title: 'B', result: 'passed', png: true }]);
    const r = await svc.publishZephyrExecution(id, ok);
    expect(r.attachments).toEqual({ attached: ['passo-1-a.png', 'passo-2-b.png'], failed: [] });
    const agents = callsOf(fetchImpl).filter(([u]) => isAttach(u)).map(([, i]) => (i.headers as Record<string, string>)['User-Agent']);
    expect(agents).toEqual([expect.stringContaining('Mozilla'), 'curl/8.4.0', 'curl/8.4.0']);
  });

  it('depois de duas falhas seguidas para de tentar os outros prints', async () => {
    fetchImpl = vi.fn(async (url: string) => (isAttach(url) ? reply({}, 500) : reply({ id: 5 }, 201)));
    const svc = make();
    const id = qaSession(svc, ['A', 'B', 'C', 'D'].map((title) => ({ title, result: 'passed' as const, png: true })));
    const r = await svc.publishZephyrExecution(id, ok);
    expect(r.attachments.attached).toEqual([]);
    expect(r.attachments.failed.map((f) => f.name)).toEqual(['passo-1-a.png', 'passo-2-b.png', 'passo-3-c.png', 'passo-4-d.png']);
    expect(callsOf(fetchImpl).filter(([u]) => isAttach(u))).toHaveLength(2);
  });

  it('sem id do resultado não tenta anexar e explica', async () => {
    fetchImpl = vi.fn(async () => reply({}, 201));
    const svc = make();
    const r = await svc.publishZephyrExecution(qaSession(svc, [{ title: 'A', result: 'passed', png: true }]), ok);
    expect(r.resultId).toBeUndefined();
    expect(r.attachments.failed[0].error).toMatch(/id do resultado/);
    expect(callsOf(fetchImpl)).toHaveLength(1);
  });

  it('print que sumiu da pasta vira falha do anexo', async () => {
    const svc = make();
    const id = qaSession(svc, [{ title: 'A', result: 'passed', png: true }]);
    const png = svc.get(id).steps[0].screenshot as string;
    fs.rmSync(path.join(svc.getSessionDir(id), png));
    const r = await svc.publishZephyrExecution(id, ok);
    expect(r.attachments.failed[0]).toMatchObject({ name: 'passo-1-a.png' });
    expect(r.attachments.failed[0].error).toMatch(/não está mais na pasta/);
  });

  it('publica Blocked, com o passo bloqueado no resultado por passo', async () => {
    const svc = make();
    const id = qaSession(svc, [{ title: 'A', result: 'passed' }, { title: 'B', result: 'blocked' }]);
    const r = await svc.publishZephyrExecution(id, ok);
    expect(r.status).toBe('Blocked');
    const body = JSON.parse(String(callsOf(fetchImpl)[0][1].body));
    expect(body.status).toBe('Blocked');
    expect(body.scriptResults.map((s: { status: string }) => s.status)).toEqual(['Pass', 'Blocked']);
    expect(body.comment).toContain('1 bloqueado.');
  });

  it('reprovado tem prioridade sobre bloqueado', async () => {
    const svc = make();
    const id = qaSession(svc, [{ title: 'A', result: 'blocked' }, { title: 'B', result: 'failed' }]);
    expect((await svc.publishZephyrExecution(id, ok)).status).toBe('Fail');
  });

  it('o 400 do Zephyr cita o status enviado, para quem renomeou o status Blocked', async () => {
    fetchImpl = vi.fn(async () => reply({}, 400));
    const svc = make();
    const id = qaSession(svc, [{ title: 'A', result: 'blocked' }]);
    await expect(svc.publishZephyrExecution(id, ok)).rejects.toThrow(/status \(Blocked\)/);
  });
});

describe('passo bloqueado e provas com regras', () => {
  let root: string;
  const make = () => new EvidenceService({ rootDir: root, getSettings: () => ({}) as AppSettings, fetchImpl: vi.fn() as unknown as typeof fetch, renderPdf: async () => Buffer.from('%PDF') });
  const proof = (checks: string) => ({ kind: 'api' as const, phase: 'single' as const, request: 'GET http://x/a', response: '{"a":1}', meta: '200 OK · 10 ms', checks });

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'evid-blocked-'));
  });
  afterEach(() => fs.rmSync(root, { recursive: true, force: true }));

  const stepWith = (svc: EvidenceService, result: 'pending' | 'blocked') => {
    const s = svc.createSession({ task: 'WIN-1', kind: 'qa' });
    const withStep = svc.addStep(s.id, null, 'Passo');
    const stepId = withStep.steps[0].id;
    if (result !== 'pending') svc.updateStep(s.id, stepId, { result });
    return { id: s.id, stepId };
  };

  it('regras que passam não transformam um passo bloqueado em aprovado', () => {
    const svc = make();
    const { id, stepId } = stepWith(svc, 'blocked');
    expect(svc.addBlock(id, stepId, proof('status 200')).steps[0].result).toBe('blocked');
  });

  it('regras que reprovam ainda reprovam o passo bloqueado', () => {
    const svc = make();
    const { id, stepId } = stepWith(svc, 'blocked');
    expect(svc.addBlock(id, stepId, proof('status 500')).steps[0].result).toBe('failed');
  });

  it('regras que passam continuam aprovando um passo pendente', () => {
    const svc = make();
    const { id, stepId } = stepWith(svc, 'pending');
    expect(svc.addBlock(id, stepId, proof('status 200')).steps[0].result).toBe('passed');
  });
});
