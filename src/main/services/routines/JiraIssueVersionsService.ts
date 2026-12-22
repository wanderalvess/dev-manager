import { buildJiraAuthorization, resolveJiraSources } from '../../../shared/integrationCredentials';
import { describeJiraError, pickJiraSource } from '../../../shared/jiraToday';
import {
  isSafeIssueKey,
  mentionsFromIssue,
  parseJiraIssueKey,
  buildBranchCycles,
  type IssueTextPart
} from '../../../shared/jiraIssueVersions';
import { scopeVersions } from '../../../shared/jiraIssueVersionScope';
import type { AppSettings, JiraIssueRef, JiraIssueVersionsResult, JiraSourceConfig, JiraVersionMention } from '../../../shared/types';
import { isReleasePeriodActive } from '../../../shared/azureBranchFilter';
import { isSafeUrl } from '../../utils/security';

const TIMEOUT_MS = 15000;
/** Teto de subtarefas e vinculadas lidas por busca. */
const MAX_RELATED = 50;
const FIELDS = 'summary,status,issuetype,description,comment,subtasks,issuelinks';
const NOT_CONFIGURED = 'Configure o Jira (URL e token) em Configurações › Integrações & Tokens para buscar pela issue.';

interface RawIssue {
  key?: string;
  fields?: Record<string, any>;
}

const empty = (extra: Partial<JiraIssueVersionsResult>): JiraIssueVersionsResult => ({
  success: false,
  configured: true,
  related: [],
  versions: [],
  ...extra
});

/**
 * Busca pela issue pai no Jira: lê a issue, as subtarefas (codificação, bug) e as issues vinculadas e junta as versões
 * que o time cita no texto delas (ex.: "#38.0.0.172"). Usa a mesma fonte Jira da tela de início e da Documentação. No
 * Electron, quem cria o service passa o `net.fetch`, que confia na CA da empresa e no proxy do Windows.
 */
export class JiraIssueVersionsService {
  constructor(
    private readonly getSettings: () => AppSettings,
    private readonly fetchImpl: typeof fetch = fetch
  ) {}

  public async search(input: string): Promise<JiraIssueVersionsResult> {
    const key = parseJiraIssueKey(input);
    if (!key) return empty({ error: 'INVALID_ISSUE', message: 'Informe a chave da issue (ex.: WIN-1234) ou o link dela no Jira.' });

    const source = pickJiraSource(resolveJiraSources(this.getSettings()));
    if (!source) return empty({ configured: false, error: 'JIRA_NOT_CONFIGURED', message: NOT_CONFIGURED });
    if (!isSafeUrl(source.baseUrl)) return empty({ error: 'INVALID_JIRA_URL', message: 'A URL da fonte Jira não é válida.' });

    let root: RawIssue;
    try {
      root = await this.get<RawIssue>(source, `/rest/api/2/issue/${encodeURIComponent(key)}?fields=${FIELDS}`);
    } catch (err) {
      const notFound = err instanceof Error && /HTTP 404/.test(err.message);
      return empty({
        error: notFound ? 'ISSUE_NOT_FOUND' : 'JIRA_ERROR',
        message: notFound ? `A issue ${key} não existe ou o token não tem acesso a ela.` : describeJiraError(err)
      });
    }

    const relatedRefs = this.relatedKeys(root);
    let relatedIssues: RawIssue[] = [];
    let warning = '';
    if (relatedRefs.length > 0) {
      try {
        relatedIssues = await this.loadRelated(source, relatedRefs.map((r) => r.key));
      } catch (err) {
        warning = `Não consegui ler as subtarefas: ${describeJiraError(err)}`;
      }
    }

    const relationOf = new Map(relatedRefs.map((r) => [r.key, r.relation]));
    const related = relatedIssues.map((raw) => this.toRef(source, raw, relationOf.get(String(raw.key))));
    const mentions: JiraVersionMention[] = [root, ...relatedIssues].flatMap((raw) => mentionsFromIssue(String(raw.key), this.textParts(raw)));
    const linkedKeys = new Set(relatedRefs.filter((r) => r.relation === 'link').map((r) => r.key));
    const { versions, others } = scopeVersions(mentions, linkedKeys, root.fields?.summary, this.branchCycles());

    const notes: string[] = [];
    if (warning) notes.push(warning);
    if (versions.length === 0) notes.push('Nenhuma versão citada no texto da issue nem das subtarefas.');
    if (relatedRefs.length >= MAX_RELATED) notes.push(`Só as primeiras ${MAX_RELATED} subtarefas e vinculadas foram lidas.`);
    return { success: true, configured: true, issue: this.toRef(source, root), related, versions, otherVersions: others, message: notes.join(' ') || undefined };
  }

  /** Qual ciclo é master, develop, suporte e release hoje (Configurações › Azure). */
  private branchCycles() {
    const s = this.getSettings();
    const config = { supportBranch: s.azureSupportBranch, releaseBranch: s.azureReleaseBranch, releaseStart: s.azureReleaseStart, releaseEnd: s.azureReleaseEnd };
    return buildBranchCycles({
      supportBranch: s.azureSupportBranch,
      releaseBranch: s.azureReleaseBranch,
      masterCycle: s.azureMasterCycle,
      developCycle: s.azureDevelopCycle,
      releaseActive: isReleasePeriodActive(config)
    });
  }

  /** Subtarefas primeiro, depois as issues vinculadas, sem repetir e só com chave segura para a JQL. */
  private relatedKeys(root: RawIssue): { key: string; relation: 'subtask' | 'link' }[] {
    const seen = new Set<string>([String(root.key)]);
    const out: { key: string; relation: 'subtask' | 'link' }[] = [];
    const add = (key: unknown, relation: 'subtask' | 'link') => {
      if (typeof key !== 'string' || !isSafeIssueKey(key) || seen.has(key)) return;
      seen.add(key);
      out.push({ key, relation });
    };
    for (const sub of root.fields?.subtasks ?? []) add(sub?.key, 'subtask');
    for (const link of root.fields?.issuelinks ?? []) add(link?.outwardIssue?.key ?? link?.inwardIssue?.key, 'link');
    return out.slice(0, MAX_RELATED);
  }

  private async loadRelated(source: JiraSourceConfig, keys: string[]): Promise<RawIssue[]> {
    const jql = `key in (${keys.join(',')})`;
    const url = `/rest/api/2/search?jql=${encodeURIComponent(jql)}&fields=${encodeURIComponent(FIELDS)}&maxResults=${MAX_RELATED}`;
    const res = await this.get<{ issues?: RawIssue[] }>(source, url);
    return (res.issues ?? []).filter((i) => typeof i.key === 'string');
  }

  private toRef(source: JiraSourceConfig, raw: RawIssue, relation?: 'subtask' | 'link'): JiraIssueRef {
    const key = String(raw.key);
    const f = raw.fields ?? {};
    return {
      key,
      type: String(f.issuetype?.name ?? ''),
      summary: String(f.summary ?? ''),
      status: String(f.status?.name ?? ''),
      url: `${source.baseUrl.replace(/\/+$/, '')}/browse/${key}`,
      relation
    };
  }

  private textParts(raw: RawIssue): IssueTextPart[] {
    const f = raw.fields ?? {};
    const parts: IssueTextPart[] = [];
    if (typeof f.summary === 'string') parts.push({ source: 'summary', text: f.summary });
    if (typeof f.description === 'string') parts.push({ source: 'description', text: f.description });
    for (const c of Array.isArray(f.comment?.comments) ? f.comment.comments : []) {
      if (typeof c?.body === 'string') parts.push({ source: 'comment', text: c.body, author: c.author?.displayName, created: c.created });
    }
    return parts;
  }

  private async get<T>(source: JiraSourceConfig, pathAndQuery: string): Promise<T> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const res = await this.fetchImpl(`${source.baseUrl.replace(/\/+$/, '')}${pathAndQuery}`, {
        signal: controller.signal,
        headers: { Accept: 'application/json', Authorization: buildJiraAuthorization(source.authToken) }
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return (await res.json()) as T;
    } finally {
      clearTimeout(timer);
    }
  }
}
