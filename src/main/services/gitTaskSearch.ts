import { buildJiraAuthorization, resolveJiraSources } from '../../shared/integrationCredentials';
import type { AppSettings, GitTaskItem, GitTaskSearchResult, GitTaskWarning } from '../../shared/types';
import { httpRequest } from '../utils/httpRequest';

const TIMEOUT_MS = 10000;
const MAX_TASKS = 25;

function httpFailure(status: number): string {
  if (status === 401) return 'o token venceu ou foi recusado (HTTP 401)';
  if (status === 403) return 'o token não tem permissão para esta consulta (HTTP 403)';
  return `o servidor respondeu HTTP ${status}`;
}

const isIssueKey = (query: string): boolean => /^[A-Za-z0-9]+-\d+$/i.test(query);

async function searchJira(settings: AppSettings, query: string, tasks: GitTaskItem[], warnings: GitTaskWarning[]): Promise<void> {
  const sources = resolveJiraSources(settings).filter((js) => js.enabled !== false && js.baseUrl && js.authToken);
  if (sources.length === 0) {
    warnings.push({ source: 'jira', kind: 'not-configured' });
    return;
  }

  for (const js of sources) {
    try {
      const base = js.baseUrl.replace(/\/+$/, '');
      let jql: string;
      if (query) {
        const term = query.replace(/["\\]/g, '\\$&');
        jql = isIssueKey(query)
          ? `issueKey = "${term}" OR summary ~ "${term}"`
          : `summary ~ "${term}" OR text ~ "${term}"`;
      } else if (js.jql?.trim()) {
        jql = js.jql.trim();
      } else {
        jql = `${js.projectKey ? `project = ${js.projectKey} AND ` : ''}resolution is EMPTY ORDER BY updated DESC`;
      }

      const res = await httpRequest(
        `${base}/rest/api/2/search?jql=${encodeURIComponent(jql)}&maxResults=${MAX_TASKS}&fields=id,key,summary,status,issuetype`,
        {
          method: 'GET',
          headers: { Accept: 'application/json', Authorization: buildJiraAuthorization(js.authToken) },
          timeout: TIMEOUT_MS
        }
      );
      if (!res.ok) {
        // O Jira responde 400 quando a chave pesquisada não existe: é busca sem resultado, não falha
        if (res.status === 400 && isIssueKey(query)) continue;
        warnings.push({ source: 'jira', kind: 'failed', message: httpFailure(res.status) });
        continue;
      }

      const body = JSON.parse(await res.text());
      for (const issue of Array.isArray(body?.issues) ? body.issues : []) {
        tasks.push({
          id: issue.key || String(issue.id),
          title: issue.fields?.summary || '',
          provider: 'jira',
          type: issue.fields?.issuetype?.name || 'Task',
          status: issue.fields?.status?.name || '',
          url: `${base}/browse/${issue.key}`
        });
      }
    } catch (err: any) {
      console.warn('[GitTaskSearch] Falha ao consultar tarefas do Jira:', err);
      warnings.push({ source: 'jira', kind: 'failed', message: err?.message || 'erro desconhecido' });
    }
  }
}

async function searchAzure(
  token: string | undefined,
  target: { org: string; project: string },
  query: string,
  tasks: GitTaskItem[],
  warnings: GitTaskWarning[]
): Promise<void> {
  if (!token) {
    warnings.push({ source: 'azure', kind: 'not-configured' });
    return;
  }

  const headers = { Accept: 'application/json', Authorization: `Basic ${Buffer.from(`:${token}`).toString('base64')}` };
  const api = `https://dev.azure.com/${encodeURIComponent(target.org)}/${encodeURIComponent(target.project)}/_apis/wit`;
  const push = (item: any) =>
    tasks.push({
      id: String(item.id),
      title: item.fields?.['System.Title'] || '',
      provider: 'azure',
      type: item.fields?.['System.WorkItemType'] || 'Work Item',
      status: item.fields?.['System.State'] || '',
      url: `https://dev.azure.com/${target.org}/${target.project}/_workitems/edit/${item.id}`
    });
  const fail = (status: number) => warnings.push({ source: 'azure', kind: 'failed', message: httpFailure(status) });

  try {
    if (/^\d+$/.test(query)) {
      const res = await httpRequest(`${api}/workitems/${query}?api-version=6.0`, { method: 'GET', headers, timeout: TIMEOUT_MS });
      if (res.ok) {
        const item = JSON.parse(await res.text());
        if (item?.id) push(item);
      } else if (res.status !== 404) {
        fail(res.status);
      }
      return;
    }

    let wiql = `Select [System.Id] From WorkItems Where [System.TeamProject] = @project and [System.State] <> 'Closed' and [System.State] <> 'Cut'`;
    if (query) wiql += ` and [System.Title] Contains '${query.replace(/'/g, "''")}'`;
    wiql += ' order by [System.ChangedDate] desc';

    const wiqlRes = await httpRequest(`${api}/wiql?api-version=6.0&$top=${MAX_TASKS}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify({ query: wiql }),
      timeout: TIMEOUT_MS
    });
    if (!wiqlRes.ok) {
      fail(wiqlRes.status);
      return;
    }

    const found = JSON.parse(await wiqlRes.text());
    const ids = (Array.isArray(found?.workItems) ? found.workItems : []).map((w: any) => w.id).filter(Boolean).slice(0, MAX_TASKS);
    if (ids.length === 0) return;

    const detailsRes = await httpRequest(
      `${api}/workitems?ids=${ids.join(',')}&$fields=System.Id,System.Title,System.WorkItemType,System.State&api-version=6.0`,
      { method: 'GET', headers, timeout: TIMEOUT_MS }
    );
    if (!detailsRes.ok) {
      fail(detailsRes.status);
      return;
    }
    const details = JSON.parse(await detailsRes.text());
    for (const item of Array.isArray(details?.value) ? details.value : []) push(item);
  } catch (err: any) {
    console.warn('[GitTaskSearch] Falha ao consultar tarefas do Azure DevOps:', err);
    warnings.push({ source: 'azure', kind: 'failed', message: err?.message || 'erro desconhecido' });
  }
}

/** Tarefas do Jira e do Azure DevOps, com o motivo de cada fonte que não pôde ser consultada. */
export async function searchGitTasks(
  settings: AppSettings,
  azureTarget: { org: string; project: string } | null,
  query?: string
): Promise<GitTaskSearchResult> {
  const clean = query?.trim() ?? '';
  const tasks: GitTaskItem[] = [];
  const warnings: GitTaskWarning[] = [];
  await searchJira(settings, clean, tasks, warnings);
  if (azureTarget) await searchAzure(settings.azureDevOpsToken, azureTarget, clean, tasks, warnings);
  return { tasks, warnings };
}
