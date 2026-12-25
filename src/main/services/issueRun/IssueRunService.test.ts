import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AppSettings } from '../../../shared/types';
import { EvidenceService } from '../EvidenceService';
import { IssueRunService } from './IssueRunService';
import { IssueRunStore } from './IssueRunStore';

const BASE = 'https://zephyr.exemplo.com/rest/atm/1.0';
const reply = (body: unknown, status = 200) => ({ ok: status >= 200 && status < 300, status, json: async () => body, text: async () => '' });
const CASE = (name: string) => ({ name, testScript: { steps: [{ index: 0, description: 'Abrir', testData: '', expectedResult: 'Abre' }] } });

describe('IssueRunService', () => {
  let root: string;
  let evidence: EvidenceService;
  let svc: IssueRunService;
  /** Casos que existem no Zephyr; ausente = 404. */
  let zephyrCases: Record<string, string>;
  let issueCases: { key: string; name: string }[];
  let cycle: { name: string; keys: string[] } | 'missing';

  const route = async (url: string) => {
    if (url.includes('/issuelink/')) return reply(issueCases);
    const run = /\/testrun\/([^/?]+)$/.exec(url);
    if (run) {
      return cycle === 'missing' ? reply({}, 404) : reply({ name: cycle.name, items: cycle.keys.map((k) => ({ testCaseKey: k })) });
    }
    const tc = /\/testcase\/([^/?]+)$/.exec(url);
    if (tc) return zephyrCases[tc[1]] ? reply(CASE(zephyrCases[tc[1]])) : reply({}, 404);
    return reply({}, 404);
  };

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'issue-run-svc-'));
    zephyrCases = { 'WIN-T1': 'Pedido', 'WIN-T2': 'Cancelar', 'WIN-T3': 'Estornar' };
    issueCases = [{ key: 'WIN-T1', name: 'Pedido' }, { key: 'WIN-T2', name: 'Cancelar' }];
    cycle = { name: 'Ciclo 1', keys: ['WIN-T1', 'WIN-T2'] };
    const settings = { integrationCredentials: { zephyr: { baseUrl: BASE, token: 'T' } } } as Partial<AppSettings>;
    evidence = new EvidenceService({
      rootDir: path.join(root, 'evid'),
      getSettings: () => settings as AppSettings,
      fetchImpl: vi.fn(route) as unknown as typeof fetch,
      renderPdf: async () => Buffer.from('%PDF')
    });
    vi.spyOn(evidence, 'lookupIssue').mockImplementation(async (key: string) =>
      key === 'WIN-404' ? { success: false, error: 'Issue não encontrada.' } : { success: true, issueKey: key, summary: 'Resumo', type: 'História', status: 'Em teste', assignee: 'Ana', url: `https://jira.exemplo.com/browse/${key}`, description: 'Descrição', subtasks: [{ key: 'WIN-11', summary: 'Sub', status: 'Aberta', url: 'https://jira.exemplo.com/browse/WIN-11' }] }
    );
    svc = new IssueRunService({ store: new IssueRunStore(path.join(root, 'runs')), evidence });
  });
  afterEach(() => fs.rmSync(root, { recursive: true, force: true }));

  const newRun = async () => svc.create({ issue: 'https://jira.exemplo.com/browse/win-10', tester: ' Bia ' });

  it('cria o fluxo a partir do link e preenche a issue e o QA', async () => {
    const run = await newRun();
    expect(run).toMatchObject({ issueKey: 'WIN-10', issueSummary: 'Resumo', issueType: 'História', issueStatus: 'Em teste', issueAssignee: 'Ana', issueUrl: 'https://jira.exemplo.com/browse/WIN-10', tester: 'Bia', stage: 'issue' });
    expect(svc.get(run.id).issueKey).toBe('WIN-10');
  });

  it('guarda descrição e subtarefas da issue', async () => {
    const run = svc.get((await newRun()).id);
    expect(run.issueDescription).toBe('Descrição');
    expect(run.issueSubtasks).toEqual([{ key: 'WIN-11', summary: 'Sub', status: 'Aberta', url: 'https://jira.exemplo.com/browse/WIN-11' }]);
  });

  it('recusa chave inválida e issue que o Jira não achou, sem criar arquivo', async () => {
    await expect(svc.create({ issue: 'nada' })).rejects.toThrow(/chave da issue/);
    await expect(svc.create({ issue: 'WIN-404' })).rejects.toThrow('Issue não encontrada.');
    expect(svc.list()).toEqual([]);
  });

  it('valida versão e ciclo, e apaga a versão com null', async () => {
    const run = await newRun();
    await expect(svc.update(run.id, { version: { version: 'abc' } })).rejects.toThrow(/Versão inválida/);
    await expect(svc.update(run.id, { cycleKey: 'WIN-T1' })).rejects.toThrow(/Ciclo inválido/);
    const withVersion = await svc.update(run.id, { stage: 'version', tester: 'Caio', version: { version: '38.0.0.172', routine: '316' } });
    expect(withVersion).toMatchObject({ stage: 'version', tester: 'Caio', version: { version: '38.0.0.172' } });
    expect((await svc.update(run.id, { version: null })).version).toBeUndefined();
  });

  it('ao escolher o ciclo guarda o nome e marca inCycle; limpar apaga tudo', async () => {
    const run = await newRun();
    await svc.loadCases(run.id);
    await svc.addCases(run.id, ['WIN-T3']);
    const set = await svc.update(run.id, { cycleKey: 'win-c1' });
    expect(set.cycleKey).toBe('WIN-C1');
    expect(set.cycleName).toBe('Ciclo 1');
    expect(set.cases.map((c) => [c.key, c.inCycle])).toEqual([['WIN-T1', true], ['WIN-T2', true], ['WIN-T3', false]]);
    const cleared = await svc.update(run.id, { cycleKey: '' });
    expect(cleared.cycleKey).toBeUndefined();
    expect(cleared.cycleName).toBeUndefined();
    expect(cleared.cases.every((c) => c.inCycle === undefined)).toBe(true);
  });

  it('ciclo ilegível guarda cycleError e não lança', async () => {
    const run = await newRun();
    await svc.loadCases(run.id);
    cycle = 'missing';
    const set = await svc.update(run.id, { cycleKey: 'WIN-C9' });
    expect(set.cycleKey).toBe('WIN-C9');
    expect(set.cycleError).toMatch(/não encontrado/);
    expect(set.cases.every((c) => c.inCycle === undefined)).toBe(true);
  });

  it('loadCases relê o ciclo depois de uma falha, sem precisar trocar a chave', async () => {
    const run = await newRun();
    await svc.loadCases(run.id);
    cycle = 'missing';
    expect((await svc.update(run.id, { cycleKey: 'WIN-C9' })).cycleError).toMatch(/não encontrado/);
    cycle = { name: 'Ciclo 9', keys: ['WIN-T1'] };
    const again = await svc.loadCases(run.id);
    expect(again.cycleError).toBeUndefined();
    expect(again).toMatchObject({ cycleName: 'Ciclo 9' });
    expect(again.cases.map((c) => [c.key, c.inCycle])).toEqual([['WIN-T1', true], ['WIN-T2', false]]);
  });

  it('loadCases junta sem apagar, sem desmarcar e sem duplicar; issue sem casos não é erro', async () => {
    const run = await newRun();
    await svc.addCases(run.id, ['WIN-T3']);
    await svc.loadCases(run.id);
    await svc.selectCases(run.id, ['WIN-T1']);
    const again = await svc.loadCases(run.id);
    expect(again.cases.map((c) => [c.key, c.selected, !!c.manual])).toEqual([['WIN-T3', false, true], ['WIN-T1', true, false], ['WIN-T2', false, false]]);
    issueCases = [];
    expect((await svc.loadCases(run.id)).cases).toHaveLength(3);
  });

  it('addCases grava os que deram certo e depois lança listando os que falharam', async () => {
    const run = await newRun();
    await expect(svc.addCases(run.id, ['win-t1', 'WIN-T1', 'WIN-T99'])).rejects.toThrow(/WIN-T99/);
    const saved = svc.get(run.id);
    expect(saved.cases).toEqual([{ key: 'WIN-T1', name: 'Pedido', selected: true, manual: true }]);
    await svc.addCases(run.id, ['WIN-T1']);
    expect(svc.get(run.id).cases).toHaveLength(1);
  });

  it('start exige caso marcado e recusa caso fora do ciclo', async () => {
    const run = await newRun();
    await svc.loadCases(run.id);
    await expect(svc.start(run.id)).rejects.toThrow(/Marque ao menos um caso/);
    await svc.addCases(run.id, ['WIN-T3']);
    await svc.update(run.id, { cycleKey: 'WIN-C1' });
    await expect(svc.start(run.id)).rejects.toThrow(/WIN-T3.*ciclo/);
    expect(svc.get(run.id).stage).toBe('issue');
  });

  it('start cria uma evidência por caso, grava erro por caso e é idempotente', async () => {
    const run = await newRun();
    await svc.update(run.id, { version: { version: '38.0.0.172', routine: '316' } });
    await svc.loadCases(run.id);
    await svc.selectCases(run.id, ['WIN-T1', 'WIN-T2']);
    delete zephyrCases['WIN-T2'];
    const first = await svc.start(run.id);
    expect(first.stage).toBe('run');
    const t1 = first.cases.find((c) => c.key === 'WIN-T1');
    const t2 = first.cases.find((c) => c.key === 'WIN-T2');
    expect(t1?.sessionId).toBeTruthy();
    expect(t2?.sessionId).toBeUndefined();
    expect(t2?.error).toBeTruthy();
    expect(evidence.get(t1?.sessionId as string).environment).toBe('Versão 38.0.0.172 (rotina 316)');

    zephyrCases['WIN-T2'] = 'Cancelar';
    const second = await svc.start(run.id);
    expect(second.cases.find((c) => c.key === 'WIN-T1')?.sessionId).toBe(t1?.sessionId);
    expect(second.cases.find((c) => c.key === 'WIN-T2')).toMatchObject({ sessionId: expect.any(String) });
    expect(second.cases.find((c) => c.key === 'WIN-T2')?.error).toBeUndefined();
    expect(evidence.list()).toHaveLength(2);
  });

  it('start lança, mas guarda o erro, quando nenhuma evidência é criada', async () => {
    const run = await newRun();
    await svc.addCases(run.id, ['WIN-T1']);
    delete zephyrCases['WIN-T1'];
    await expect(svc.start(run.id)).rejects.toThrow(/Nenhuma evidência/);
    const saved = svc.get(run.id);
    expect(saved.stage).toBe('issue');
    expect(saved.cases[0].error).toBeTruthy();
  });

  it('refresh conta passos e prints e solta a evidência apagada', async () => {
    const run = await newRun();
    await svc.loadCases(run.id);
    await svc.selectCases(run.id, ['WIN-T1', 'WIN-T2']);
    const started = await svc.start(run.id);
    const [a, b] = started.cases.map((c) => c.sessionId as string);
    evidence.addStep(a, Buffer.from('png'), 'Passo extra');
    evidence.deleteSession(b);
    const refreshed = svc.refresh(run.id);
    const ca = refreshed.cases[0];
    expect(ca.prints).toBe(1);
    expect(ca.summary?.total).toBe(2);
    expect(refreshed.cases[1]).not.toHaveProperty('sessionId');
    expect(refreshed.cases[1]).not.toHaveProperty('summary');
  });
});
