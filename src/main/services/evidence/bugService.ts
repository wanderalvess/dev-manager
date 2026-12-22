import fs from 'fs';
import path from 'path';
import { buildJiraAuthorization, resolveJiraSources } from '../../../shared/integrationCredentials';
import { normalizeJiraKey, type EvidenceSession } from '../../../shared/evidenceTypes';
import { jiraFieldValue, type EvidenceBugContext, type EvidenceBugInput, type EvidenceBugResult, type JiraBugRequiredField, type JiraSubtaskType } from '../../../shared/evidenceBug';
import { describeJiraError, pickJiraSource } from '../../../shared/jiraToday';
import { EVIDENCE_JIRA_MAX_VIDEO_BYTES } from '../../../shared/evidenceTypes';
import { isSafeUrl } from '../../utils/security';
import type { EvidenceServiceDeps } from './dependencies';
import type { EvidenceSessionStore } from './sessionStore';

/** Campos que o Hub preenche sozinho (ou que o Jira preenche): não aparecem como "obrigatórios a escolher". */
const FILLED_BY_HUB = new Set(['project', 'issuetype', 'parent', 'summary', 'description', 'reporter', 'assignee', 'attachment']);

interface RawField {
  fieldId?: string;
  key?: string;
  name?: string;
  required?: boolean;
  schema?: { type?: string };
  allowedValues?: { id?: string; name?: string; value?: string }[];
}

type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

async function jiraMessage(res: Response): Promise<string> {
  try {
    const body = (await res.json()) as { errorMessages?: string[]; errors?: Record<string, string> };
    const errs = Object.entries(body.errors ?? {}).map(([k, v]) => `${k}: ${v}`);
    return [...(body.errorMessages ?? []), ...errs].join('; ').slice(0, 300);
  } catch {
    return '';
  }
}

function toRequired(raw: RawField[]): JiraBugRequiredField[] {
  const out: JiraBugRequiredField[] = [];
  for (const f of raw) {
    const id = f.fieldId ?? f.key ?? '';
    if (!f.required || !id || FILLED_BY_HUB.has(id)) continue;
    const options = (f.allowedValues ?? [])
      .filter((v) => v.id)
      .map((v) => ({ id: String(v.id), name: String(v.name ?? v.value ?? v.id) }));
    out.push({ id, name: f.name ?? id, ...(options.length ? { options } : {}), ...(f.schema?.type === 'array' ? { multiple: true } : {}) });
  }
  return out;
}

/**
 * Bug como subtarefa da issue principal, pela API REST do Jira (Server/DC), sem IA:
 * o rascunho vem da evidência e só é enviado depois que o QA confere e autoriza.
 */
export class EvidenceBugService {
  constructor(private readonly sessions: EvidenceSessionStore, private readonly deps: EvidenceServiceDeps) {}

  private connection(): { base: string; get: (p: string) => Promise<Response>; send: Fetch; auth: string } {
    const source = pickJiraSource(resolveJiraSources(this.deps.getSettings()));
    if (!source) throw new Error('Cadastre o token do Jira em Configurações › Integrações & Tokens.');
    const base = source.baseUrl.trim().replace(/\/+$/, '');
    if (!isSafeUrl(base)) throw new Error('URL do Jira inválida.');
    const auth = buildJiraAuthorization(source.authToken);
    const get = (p: string) => this.deps.fetchImpl(`${base}${p}`, { headers: { Authorization: auth, Accept: 'application/json' } });
    return { base, get, send: (url, init) => this.deps.fetchImpl(url, init), auth };
  }

  /** Issue principal, tipos de subtarefa do projeto e os campos obrigatórios do tipo (o escolhido ou o de bug). */
  async context(rawParent: string, typeId?: string): Promise<EvidenceBugContext> {
    const parentKey = normalizeJiraKey(rawParent);
    if (!parentKey) return { success: false, error: 'Informe a issue principal (ex.: DDWMISSI-6147). O bug é criado como subtarefa dela.' };
    try {
      const { get } = this.connection();
      const res = await get(`/rest/api/2/issue/${parentKey}?fields=summary,project,issuetype,assignee`);
      if (res.status === 401) return { success: false, error: 'O Jira recusou o token (HTTP 401). Confira o token em Configurações › Integrações & Tokens.' };
      if (res.status === 404) return { success: false, error: `Issue ${parentKey} não encontrada.` };
      if (!res.ok) return { success: false, error: `O Jira respondeu HTTP ${res.status} ao ler ${parentKey}.` };
      const issue = (await res.json()) as {
        fields?: { summary?: string; project?: { key?: string }; issuetype?: { subtask?: boolean; name?: string }; assignee?: { name?: string; displayName?: string } | null };
      };
      if (issue.fields?.issuetype?.subtask) {
        return { success: false, error: `${parentKey} já é uma subtarefa (${issue.fields.issuetype.name ?? 'sub-tarefa'}). Informe a issue principal: o Jira não aceita subtarefa de subtarefa.` };
      }
      const projectKey = issue.fields?.project?.key ?? parentKey.split('-')[0];
      const types = await this.subtaskTypes(get, projectKey);
      if (!types.length) return { success: false, error: `O projeto ${projectKey} não tem tipo de subtarefa disponível para você criar.` };
      const chosen = types.find((t) => t.id === typeId) ?? types.find((t) => /bug/i.test(t.name)) ?? types[0];
      const fields = await this.requiredFields(get, projectKey, chosen.id);
      const assignee = issue.fields?.assignee?.name ? { name: issue.fields.assignee.name, displayName: issue.fields.assignee.displayName } : undefined;
      return { success: true, parentKey, parentSummary: issue.fields?.summary, projectKey, parentAssignee: assignee, types, typeId: chosen.id, fields };
    } catch (err) {
      return { success: false, error: err instanceof Error && !/fetch|network/i.test(err.message) ? err.message : describeJiraError(err) };
    }
  }

  /** Jira 8.4+ tem o createmeta por projeto; versões antigas só o createmeta com expand. */
  private async subtaskTypes(get: (p: string) => Promise<Response>, projectKey: string): Promise<JiraSubtaskType[]> {
    const res = await get(`/rest/api/2/issue/createmeta/${encodeURIComponent(projectKey)}/issuetypes?maxResults=100`);
    if (res.ok) {
      const body = (await res.json()) as { values?: { id?: string; name?: string; subtask?: boolean }[] };
      return (body.values ?? []).filter((t) => t.subtask && t.id).map((t) => ({ id: String(t.id), name: String(t.name ?? t.id) }));
    }
    const old = await get(`/rest/api/2/issue/createmeta?projectKeys=${encodeURIComponent(projectKey)}`);
    if (!old.ok) throw new Error(`O Jira respondeu HTTP ${old.status} ao listar os tipos de issue de ${projectKey}.`);
    const body = (await old.json()) as { projects?: { issuetypes?: { id?: string; name?: string; subtask?: boolean }[] }[] };
    return (body.projects?.[0]?.issuetypes ?? []).filter((t) => t.subtask && t.id).map((t) => ({ id: String(t.id), name: String(t.name ?? t.id) }));
  }

  private async requiredFields(get: (p: string) => Promise<Response>, projectKey: string, typeId: string): Promise<JiraBugRequiredField[]> {
    const res = await get(`/rest/api/2/issue/createmeta/${encodeURIComponent(projectKey)}/issuetypes/${encodeURIComponent(typeId)}?maxResults=200`);
    if (res.ok) {
      const body = (await res.json()) as { values?: RawField[] };
      return toRequired(body.values ?? []);
    }
    const old = await get(`/rest/api/2/issue/createmeta?projectKeys=${encodeURIComponent(projectKey)}&issuetypeIds=${encodeURIComponent(typeId)}&expand=projects.issuetypes.fields`);
    if (!old.ok) return [];
    const body = (await old.json()) as { projects?: { issuetypes?: { fields?: Record<string, RawField> }[] }[] };
    const fields = body.projects?.[0]?.issuetypes?.[0]?.fields ?? {};
    return toRequired(Object.entries(fields).map(([key, f]) => ({ ...f, key })));
  }

  async create(sessionId: string, input: EvidenceBugInput): Promise<EvidenceBugResult> {
    if (input.confirmed !== true) return { success: false, error: 'Abertura do bug não autorizada pelo QA.' };
    const session = this.sessions.get(sessionId);
    const ids = [...new Set(input.stepIds ?? [])];
    const steps = session.steps.filter((s) => ids.includes(s.id));
    if (!ids.length || steps.length !== ids.length) return { success: false, error: 'Passo não encontrado.' };
    const withBug = steps.find((s) => s.bugKey);
    if (withBug) return { success: false, error: `O passo "${withBug.title}" já tem o bug ${withBug.bugKey}.` };
    const parentKey = normalizeJiraKey(input.parentKey);
    if (!parentKey) return { success: false, error: 'Issue principal inválida (ex.: DDWMISSI-6147).' };
    const summary = input.summary.replace(/\s+/g, ' ').trim().slice(0, 255);
    if (!summary) return { success: false, error: 'Informe o título do bug.' };

    try {
      const { base, send, auth } = this.connection();
      const ctx = await this.context(parentKey, input.issueTypeId);
      if (!ctx.success) return { success: false, error: ctx.error };
      const extra: Record<string, unknown> = {};
      const missing: string[] = [];
      for (const f of ctx.fields ?? []) {
        const v = input.fieldValues?.[f.id];
        const value = f.options && v ? jiraFieldValue(f, v) : undefined;
        if (value === undefined || (Array.isArray(value) && value.length === 0)) missing.push(f.name);
        else extra[f.id] = value;
      }
      if (missing.length) return { success: false, error: `Preencha os campos obrigatórios do Jira: ${missing.join(', ')}.` };

      const fields: Record<string, unknown> = {
        project: { key: ctx.projectKey },
        parent: { key: parentKey },
        issuetype: { id: ctx.typeId },
        summary,
        description: input.description.slice(0, 30000),
        ...extra
      };
      const assignee = input.assignee?.trim();
      if (assignee) fields.assignee = { name: assignee };

      const res = await send(`${base}/rest/api/2/issue`, {
        method: 'POST',
        headers: { Authorization: auth, Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify({ fields })
      });
      if (res.status === 401) return { success: false, error: 'O Jira recusou o token (HTTP 401).' };
      if (!res.ok) {
        const why = await jiraMessage(res);
        return { success: false, error: `O Jira não criou o bug (HTTP ${res.status}).${why ? ` Resposta: ${why}` : ''}` };
      }
      const created = (await res.json()) as { key?: string };
      const bugKey = String(created.key ?? '');
      // Grava o vínculo antes dos anexos: se um anexo falhar, o bug já existe e não deve ser criado de novo.
      this.linkSteps(session, ids, bugKey);

      const attached: string[] = [];
      const failedAttach: string[] = [];
      if (input.attachMedia) {
        const dir = this.sessions.getSessionDir(sessionId);
        const files = steps.flatMap((st) => [st.screenshot, st.video]).filter((f): f is string => !!f).map((f) => path.join(dir, f));
        for (const file of files) {
          const name = path.basename(file);
          // O bug já existe: nada daqui em diante pode virar "não criado"
          try {
            if (!fs.existsSync(file)) {
              failedAttach.push(`${name} (arquivo não está mais na pasta da evidência)`);
              continue;
            }
            if (fs.statSync(file).size > EVIDENCE_JIRA_MAX_VIDEO_BYTES) {
              failedAttach.push(`${name} (acima de 50 MB)`);
              continue;
            }
            const form = new FormData();
            form.append('file', new Blob([new Uint8Array(fs.readFileSync(file))]), name);
            const up = await send(`${base}/rest/api/2/issue/${bugKey}/attachments`, { method: 'POST', headers: { Authorization: auth, 'X-Atlassian-Token': 'no-check' }, body: form });
            if (up.ok) attached.push(name);
            else failedAttach.push(`${name} (HTTP ${up.status})`);
          } catch (err) {
            failedAttach.push(`${name} (${describeJiraError(err)})`);
          }
        }
      }
      const url = `${base}/browse/${bugKey}`;
      if (failedAttach.length) return { success: true, bugKey, url, attached, error: `Bug ${bugKey} criado, mas faltou anexar: ${failedAttach.join('; ')}. Anexe à mão no Jira.` };
      return { success: true, bugKey, url, attached };
    } catch (err) {
      return { success: false, error: err instanceof Error && !/fetch|network/i.test(err.message) ? err.message : describeJiraError(err) };
    }
  }

  private linkSteps(session: EvidenceSession, stepIds: readonly string[], bugKey: string): void {
    const fresh = this.sessions.get(session.id);
    for (const target of fresh.steps) if (stepIds.includes(target.id)) target.bugKey = bugKey;
    this.sessions.write(fresh);
  }
}
