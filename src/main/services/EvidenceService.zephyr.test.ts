import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AppSettings } from '../../shared/types';
import { EvidenceService } from './EvidenceService';

const CASE = {
  key: 'DDWMISSI-T923',
  name: 'Rotina 584  - Comissão - Cadastrar ordem avaliação de comissão',
  objective: '<p>Validar o cadastro da ordem de avaliação</p>',
  precondition: '<ol><li>Parâmetro 132 ativo</li><li>Usuário com permissão</li></ol>',
  testScript: {
    steps: [
      {
        index: 1,
        description: 'Rotina 363<ol><li>Acessar a rotina 363</li></ol><br /><br />',
        testData: '<br /><br />',
        expectedResult: '<ol><li>Rotina apresenta tela inicial.</li><li>O registro deverá ser gravado com sucesso.</li></ol>'
      },
      {
        index: 0,
        description: 'Rotina 584<ol><li>Cadastrar ordem</li></ol>',
        testData: '<strong>SQL Apoio:</strong><br />insertRotina584',
        expectedResult: 'Ordem cadastrada.<br /><img src="../rest/tests/1.0/attachment/image/652101" />'
      }
    ]
  }
};

const okResponse = (body: unknown, status = 200) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => body
});

describe('EvidenceService.fetchZephyrCaseSteps', () => {
  let root: string;
  let fetchImpl: ReturnType<typeof vi.fn>;
  let settings: Partial<AppSettings>;

  const make = () =>
    new EvidenceService({
      rootDir: root,
      getSettings: () => settings as AppSettings,
      fetchImpl: fetchImpl as unknown as typeof fetch,
      renderPdf: async () => Buffer.from('%PDF')
    });

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'evid-zephyr-'));
    fetchImpl = vi.fn(async () => okResponse(CASE));
    settings = {
      integrationCredentials: {
        zephyr: { baseUrl: 'https://jiraproducao.totvs.com.br/rest/atm/1.0/', token: 'TOKEN-TESTE' }
      }
    } as Partial<AppSettings>;
  });
  afterEach(() => fs.rmSync(root, { recursive: true, force: true }));

  it('busca o caso com a credencial compartilhada e devolve os passos na ordem do index', async () => {
    const result = await make().fetchZephyrCaseSteps('ddwmissi-t923');

    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://jiraproducao.totvs.com.br/rest/atm/1.0/testcase/DDWMISSI-T923');
    const headers = init.headers as Record<string, string>;
    expect(headers.Authorization).toBe('Bearer TOKEN-TESTE');
    expect(headers.Origin).toBe('https://jiraproducao.totvs.com.br');
    expect(headers['User-Agent']).toContain('Mozilla');
    expect(result.key).toBe('DDWMISSI-T923');
    expect(result.steps.map((s) => s.title)).toEqual(['Rotina 584', 'Rotina 363']);
    expect(result.steps[0].testData).toBe('Ação: Cadastrar ordem\nSQL Apoio:\ninsertRotina584');
    expect(result.steps[1].expected).toBe('Rotina apresenta tela inicial. O registro deverá ser gravado com sucesso.');
    expect(result.objective).toBe('Validar o cadastro da ordem de avaliação');
    expect(result.precondition).toBe('- Parâmetro 132 ativo\n- Usuário com permissão');
    expect(result.steps.map((s) => s.zephyrIndex)).toEqual([0, 1]);
  });

  it('recusa chave mal formada sem chamar a rede', async () => {
    await expect(make().fetchZephyrCaseSteps('nao-e-uma-chave')).rejects.toThrow(/PROJETO-T123/);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('avisa quando o Zephyr não está configurado', async () => {
    settings = {} as Partial<AppSettings>;
    await expect(make().fetchZephyrCaseSteps('DDWMISSI-T923')).rejects.toThrow(/Configurações › Integrações & Tokens/);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('traduz 401 em mensagem de token', async () => {
    fetchImpl = vi.fn(async () => okResponse({}, 401));
    await expect(make().fetchZephyrCaseSteps('DDWMISSI-T923')).rejects.toThrow(/recusou o token/);
  });

  it('não aceita caso sem passos', async () => {
    fetchImpl = vi.fn(async () => okResponse({ name: 'Vazio', testScript: { steps: [] } }));
    await expect(make().fetchZephyrCaseSteps('DDWMISSI-T923')).rejects.toThrow(/não tem passos/);
  });
});

describe('EvidenceService.importZephyrCycle', () => {
  let root: string;
  let fetchImpl: ReturnType<typeof vi.fn>;
  const settings = {
    integrationCredentials: { zephyr: { baseUrl: 'https://jiraproducao.totvs.com.br/rest/atm/1.0', token: 'TOKEN-TESTE' } }
  } as Partial<AppSettings>;
  const CYCLE = {
    key: 'DDWMISSI-C448',
    name: 'Ciclo de regressão',
    items: [{ testCaseKey: 'DDWMISSI-T923' }, { testCaseKey: 'DDWMISSI-T4026' }, { testCaseKey: 'DDWMISSI-T923' }, { testCaseKey: 'DDWMISSI-T1' }]
  };

  const make = () =>
    new EvidenceService({
      rootDir: root,
      getSettings: () => settings as AppSettings,
      fetchImpl: fetchImpl as unknown as typeof fetch,
      renderPdf: async () => Buffer.from('%PDF')
    });

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'evid-cycle-'));
    fetchImpl = vi.fn(async (url: string) => {
      if (url.endsWith('/testrun/DDWMISSI-C448')) return okResponse(CYCLE);
      if (url.endsWith('/testcase/DDWMISSI-T1')) return okResponse({}, 404);
      const key = url.split('/').pop();
      return okResponse({ ...CASE, key, name: `Caso ${key}` });
    });
  });

  afterEach(() => fs.rmSync(root, { recursive: true, force: true }));

  it('lista os casos do ciclo na ordem, sem repetir', async () => {
    const cycle = await make().fetchZephyrCycle('ddwmissi-c448');
    expect(fetchImpl.mock.calls[0][0]).toBe('https://jiraproducao.totvs.com.br/rest/atm/1.0/testrun/DDWMISSI-C448');
    expect(cycle).toEqual({ key: 'DDWMISSI-C448', name: 'Ciclo de regressão', caseKeys: ['DDWMISSI-T923', 'DDWMISSI-T4026', 'DDWMISSI-T1'] });
  });

  it('cria uma evidência por caso com ciclo, objetivo e passos, e relata os que falharam', async () => {
    const svc = make();
    const r = await svc.importZephyrCycle('DDWMISSI-C448', [], { tester: 'Ana' });
    expect(r.created.map((c) => c.caseKey)).toEqual(['DDWMISSI-T923', 'DDWMISSI-T4026']);
    expect(r.failed).toEqual([{ caseKey: 'DDWMISSI-T1', error: 'Caso DDWMISSI-T1 não encontrado no Zephyr.' }]);
    const s = svc.get(r.created[1].sessionId);
    expect(s).toMatchObject({ task: 'DDWMISSI-T4026', title: 'Caso DDWMISSI-T4026', kind: 'qa', tester: 'Ana', cycleKey: 'DDWMISSI-C448' });
    expect(s.objective).toBeTruthy();
    expect(s.steps.map((x) => x.zephyrIndex)).toEqual([0, 1]);
  });

  it('importa só os casos escolhidos', async () => {
    const r = await make().importZephyrCycle('DDWMISSI-C448', ['ddwmissi-t4026']);
    expect(r.created.map((c) => c.caseKey)).toEqual(['DDWMISSI-T4026']);
    expect(r.failed).toEqual([]);
  });

  it('recusa ciclo sem casos', async () => {
    fetchImpl = vi.fn(async () => okResponse({ name: 'Vazio', items: [] }));
    await expect(make().fetchZephyrCycle('DDWMISSI-C1')).rejects.toThrow(/não tem casos/);
  });
});

describe('EvidenceService.publishZephyrExecution', () => {
  let root: string;
  let fetchImpl: ReturnType<typeof vi.fn>;
  let settings: Partial<AppSettings>;

  const make = () =>
    new EvidenceService({
      rootDir: root,
      getSettings: () => settings as AppSettings,
      fetchImpl: fetchImpl as unknown as typeof fetch,
      renderPdf: async () => Buffer.from('%PDF')
    });

  const qaSession = (svc: EvidenceService, results: Array<'passed' | 'failed' | 'pending'>) => {
    const s = svc.createSession({ task: 'DDWMISSI-1', kind: 'qa' });
    for (const [i, r] of results.entries()) {
      const added = svc.addCaseSteps(s.id, [{ title: `Passo ${i + 1}` }]);
      const step = added.steps[added.steps.length - 1];
      svc.updateStep(s.id, step.id, { result: r });
    }
    return s.id;
  };

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'evid-publish-'));
    fetchImpl = vi.fn(async () => okResponse({ id: 1 }, 201));
    settings = { integrationCredentials: { zephyr: { baseUrl: 'https://jiraproducao.totvs.com.br/rest/atm/1.0', token: 'TOKEN-TESTE' } } } as Partial<AppSettings>;
  });
  afterEach(() => fs.rmSync(root, { recursive: true, force: true }));

  it('não publica sem a autorização do QA', async () => {
    const svc = make();
    const id = qaSession(svc, ['passed']);
    await expect(svc.publishZephyrExecution(id, { cycleKey: 'DDWMISSI-C1', caseKey: 'DDWMISSI-T1612', confirmed: false })).rejects.toThrow(/não autorizada/);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('não publica com passo pendente', async () => {
    const svc = make();
    const id = qaSession(svc, ['passed', 'pending']);
    await expect(svc.publishZephyrExecution(id, { cycleKey: 'DDWMISSI-C1', caseKey: 'DDWMISSI-T1612', confirmed: true })).rejects.toThrow(/passo pendente/);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('envia Pass com resultado por passo ao ciclo autorizado', async () => {
    const svc = make();
    const id = qaSession(svc, ['passed', 'passed']);
    const res = await svc.publishZephyrExecution(id, { cycleKey: 'ddwmissi-c1', caseKey: 'DDWMISSI-T1612', confirmed: true });
    expect(res.status).toBe('Pass');
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://jiraproducao.totvs.com.br/rest/atm/1.0/testrun/DDWMISSI-C1/testcase/DDWMISSI-T1612/testresult');
    expect(init.method).toBe('POST');
    const body = JSON.parse(String(init.body));
    expect(body.status).toBe('Pass');
    expect(body.scriptResults.map((r: { status: string }) => r.status)).toEqual(['Pass', 'Pass']);
  });

  it('página da web como resposta do envio não conta como publicado nem é repetida', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    fetchImpl = vi.fn(async () => new Response('<html><head><title>Login</title></head></html>', { status: 200, headers: { 'content-type': 'text/html' } }));
    const svc = make();
    const id = qaSession(svc, ['failed']);
    await expect(svc.publishZephyrExecution(id, { cycleKey: 'DDWMISSI-C1', caseKey: 'DDWMISSI-T1612', confirmed: true })).rejects.toThrow(/não foi confirmado/);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(svc.get(id).zephyrPublished).toBeUndefined();
    log.mockRestore();
  });

  it('traduz 404 para caso fora do ciclo', async () => {
    fetchImpl = vi.fn(async () => okResponse({}, 404));
    const svc = make();
    const id = qaSession(svc, ['failed']);
    await expect(svc.publishZephyrExecution(id, { cycleKey: 'DDWMISSI-C1', caseKey: 'DDWMISSI-T1612', confirmed: true })).rejects.toThrow(/não está no ciclo/);
  });

  it('recusa sessão de desenvolvimento', async () => {
    const svc = make();
    const s = svc.createSession({ task: 'WT-9', kind: 'dev' });
    await expect(svc.publishZephyrExecution(s.id, { cycleKey: 'DDWMISSI-C1', caseKey: 'DDWMISSI-T1612', confirmed: true })).rejects.toThrow(/Só evidências de teste/);
  });
});
