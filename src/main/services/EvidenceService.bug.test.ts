import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AppSettings } from '../../shared/types';
import { EvidenceService } from './EvidenceService';

const json = (body: unknown, status = 200) => ({ ok: status >= 200 && status < 300, status, json: async () => body, text: async () => JSON.stringify(body) });

const PARENT = { fields: { summary: 'Ajuste no pedido', project: { key: 'DDWMISSI' }, issuetype: { subtask: false, name: 'História' }, assignee: { name: 'dev.joao', displayName: 'João' } } };
const TYPES = { values: [{ id: '5', name: 'Execução de TI (Sub-tarefa)', subtask: true }, { id: '7', name: 'Bug (Sub-tarefa)', subtask: true }, { id: '1', name: 'História', subtask: false }] };
const FIELDS = {
  values: [
    { fieldId: 'summary', name: 'Resumo', required: true },
    { fieldId: 'parent', name: 'Pai', required: true },
    { fieldId: 'priority', name: 'Prioridade', required: true, schema: { type: 'priority' }, allowedValues: [{ id: '2', name: 'Alta' }, { id: '3', name: 'Média' }] },
    { fieldId: 'labels', name: 'Rótulos', required: false }
  ]
};

describe('EvidenceService: abrir bug como subtarefa', () => {
  let root: string;
  let fetchImpl: ReturnType<typeof vi.fn>;
  const settings = { jiraSources: [{ id: 'j', name: 'Jira', baseUrl: 'https://jira.exemplo.com', authToken: 'TOKEN', enabled: true }] } as unknown as AppSettings;

  const make = () =>
    new EvidenceService({ rootDir: root, getSettings: () => settings, fetchImpl: fetchImpl as unknown as typeof fetch, renderPdf: async () => Buffer.from('%PDF') });

  const route = (overrides: Record<string, unknown> = {}) =>
    vi.fn(async (url: string, init?: RequestInit) => {
      const u = String(url);
      for (const [k, v] of Object.entries(overrides)) if (u.includes(k)) return v;
      if (u.endsWith('/rest/api/2/issue') && init?.method === 'POST') return json({ key: 'DDWMISSI-9001' }, 201);
      if (u.includes('/attachments')) return json([{}]);
      if (u.includes('/createmeta/DDWMISSI/issuetypes/')) return json(FIELDS);
      if (u.includes('/createmeta/DDWMISSI/issuetypes')) return json(TYPES);
      if (u.includes('/issue/DDWMISSI-6147')) return json(PARENT);
      return json({}, 404);
    });

  const failedSession = (svc: EvidenceService) => {
    const s = svc.createSession({ task: 'DDWMISSI-T4026', kind: 'qa' });
    const withStep = svc.addCaseSteps(s.id, [{ title: 'Gravar pedido', expected: 'Gravado' }]);
    const step = withStep.steps[0];
    svc.updateStep(s.id, step.id, { result: 'failed', actual: 'Erro 500' });
    return { id: s.id, stepId: step.id };
  };

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'evid-bug-'));
    fetchImpl = route();
  });
  afterEach(() => fs.rmSync(root, { recursive: true, force: true }));

  it('lê a issue principal, sugere o tipo de bug e lista só os obrigatórios que o QA escolhe', async () => {
    const ctx = await make().bugContext('ddwmissi-6147');
    expect(ctx).toMatchObject({ success: true, parentKey: 'DDWMISSI-6147', projectKey: 'DDWMISSI', typeId: '7', parentAssignee: { name: 'dev.joao', displayName: 'João' } });
    expect(ctx.types?.map((t) => t.name)).toEqual(['Execução de TI (Sub-tarefa)', 'Bug (Sub-tarefa)']);
    expect(ctx.fields).toEqual([{ id: 'priority', name: 'Prioridade', options: [{ id: '2', name: 'Alta' }, { id: '3', name: 'Média' }] }]);
  });

  it('recusa subtarefa como issue principal', async () => {
    fetchImpl = route({ '/issue/DDWMISSI-6147': json({ fields: { ...PARENT.fields, issuetype: { subtask: true, name: 'Bug (Sub-tarefa)' } } }) });
    const ctx = await make().bugContext('DDWMISSI-6147');
    expect(ctx.success).toBe(false);
    expect(ctx.error).toMatch(/já é uma subtarefa/);
  });

  it('usa o createmeta antigo quando o Jira não tem o novo', async () => {
    fetchImpl = route({
      '/createmeta/DDWMISSI/issuetypes': json({}, 404),
      'createmeta?projectKeys=DDWMISSI&issuetypeIds': json({ projects: [{ issuetypes: [{ fields: { priority: FIELDS.values[2] } }] }] }),
      'createmeta?projectKeys=DDWMISSI': json({ projects: [{ issuetypes: TYPES.values }] })
    });
    const ctx = await make().bugContext('DDWMISSI-6147');
    expect(ctx.typeId).toBe('7');
    expect(ctx.fields?.map((f) => f.id)).toEqual(['priority']);
  });

  it('cria a subtarefa com pai, tipo, responsável e campos, e vincula o bug ao passo', async () => {
    const svc = make();
    const { id, stepId } = failedSession(svc);
    const r = await svc.createBug(id, {
      stepIds: [stepId],
      parentKey: 'DDWMISSI-6147',
      issueTypeId: '7',
      summary: '[DDWMISSI-T4026] Erro 500',
      description: 'desc',
      assignee: 'dev.joao',
      fieldValues: { priority: '2' },
      attachMedia: true,
      confirmed: true
    });
    expect(r).toMatchObject({ success: true, bugKey: 'DDWMISSI-9001', url: 'https://jira.exemplo.com/browse/DDWMISSI-9001' });
    const post = fetchImpl.mock.calls.find(([u, init]) => String(u).endsWith('/rest/api/2/issue') && (init as RequestInit)?.method === 'POST');
    expect(JSON.parse(String((post![1] as RequestInit).body))).toEqual({
      fields: {
        project: { key: 'DDWMISSI' },
        parent: { key: 'DDWMISSI-6147' },
        issuetype: { id: '7' },
        summary: '[DDWMISSI-T4026] Erro 500',
        description: 'desc',
        priority: { id: '2' },
        assignee: { name: 'dev.joao' }
      }
    });
    expect(svc.get(id).steps[0].bugKey).toBe('DDWMISSI-9001');
    const again = await svc.createBug(id, { stepIds: [stepId], parentKey: 'DDWMISSI-6147', issueTypeId: '7', summary: 'x', description: '', fieldValues: { priority: '2' }, attachMedia: false, confirmed: true });
    expect(again.error).toMatch(/já tem o bug DDWMISSI-9001/);
  });

  it('rede que cai no anexo não esconde o bug já criado', async () => {
    const base = route();
    fetchImpl = vi.fn(async (url: string, init?: RequestInit) => {
      if (String(url).includes('/attachments')) throw new TypeError('fetch failed');
      return base(url, init);
    });
    const svc = make();
    const s = svc.createSession({ task: 'DDWMISSI-T4026', kind: 'qa' });
    const stepId = svc.addStep(s.id, Buffer.from('png'), 'Gravar').steps[0].id;
    svc.updateStep(s.id, stepId, { result: 'failed' });
    const r = await svc.createBug(s.id, { stepIds: [stepId], parentKey: 'DDWMISSI-6147', issueTypeId: '7', summary: 'x', description: '', fieldValues: { priority: '2' }, attachMedia: true, confirmed: true });
    expect(r.bugKey).toBe('DDWMISSI-9001');
    expect(r.error).toMatch(/faltou anexar/);
    expect(svc.get(s.id).steps[0].bugKey).toBe('DDWMISSI-9001');
  });

  it('junta vários passos reprovados num bug só e vincula todos', async () => {
    const svc = make();
    const s = svc.createSession({ task: 'DDWMISSI-T4026', kind: 'qa' });
    const all = svc.addCaseSteps(s.id, [{ title: 'A' }, { title: 'B' }, { title: 'C' }]).steps;
    for (const st of [all[0], all[2]]) svc.updateStep(s.id, st.id, { result: 'failed' });
    const r = await svc.createBug(s.id, { stepIds: [all[2].id, all[0].id], parentKey: 'DDWMISSI-6147', issueTypeId: '7', summary: 'Duas falhas', description: 'd', fieldValues: { priority: '2' }, attachMedia: false, confirmed: true });
    expect(r.bugKey).toBe('DDWMISSI-9001');
    expect(svc.get(s.id).steps.map((st) => st.bugKey)).toEqual(['DDWMISSI-9001', undefined, 'DDWMISSI-9001']);
    expect(fetchImpl.mock.calls.filter(([, init]) => (init as RequestInit)?.method === 'POST')).toHaveLength(1);
  });

  it('não envia sem autorização nem com obrigatório vazio', async () => {
    const svc = make();
    const { id, stepId } = failedSession(svc);
    const base = { stepIds: [stepId], parentKey: 'DDWMISSI-6147', issueTypeId: '7', summary: 'Erro', description: '', attachMedia: false };
    expect((await svc.createBug(id, { ...base, confirmed: false })).error).toMatch(/não autorizada/);
    expect((await svc.createBug(id, { ...base, confirmed: true })).error).toMatch(/obrigatórios do Jira: Prioridade/);
    expect(fetchImpl.mock.calls.some(([, init]) => (init as RequestInit)?.method === 'POST')).toBe(false);
  });

  it('mostra o motivo quando o Jira recusa a criação', async () => {
    fetchImpl = vi.fn(async (url: string, init?: RequestInit) => {
      if (String(url).endsWith('/rest/api/2/issue') && init?.method === 'POST') return json({ errors: { assignee: "User 'x' cannot be assigned issues." } }, 400);
      return (route() as unknown as (u: string, i?: RequestInit) => Promise<unknown>)(url, init);
    });
    const svc = make();
    const { id, stepId } = failedSession(svc);
    const r = await svc.createBug(id, { stepIds: [stepId], parentKey: 'DDWMISSI-6147', issueTypeId: '7', summary: 'Erro', description: '', assignee: 'x', fieldValues: { priority: '2' }, attachMedia: false, confirmed: true });
    expect(r.success).toBe(false);
    expect(r.error).toContain("assignee: User 'x' cannot be assigned issues.");
    expect(svc.get(id).steps[0].bugKey).toBeUndefined();
  });
});
