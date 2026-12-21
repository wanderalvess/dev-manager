import { jiraFieldText } from './jiraIssueDetails';

export interface JiraSubtaskBrief {
  key: string;
  summary: string;
  status?: string;
  url?: string;
}

export interface JiraIssueBrief {
  description?: string;
  subtasks: JiraSubtaskBrief[];
}

export const JIRA_BRIEF_DESCRIPTION_LIMIT = 4000;
export const JIRA_BRIEF_MAX_SUBTASKS = 30;

/** Descrição e subtarefas da resposta de GET /rest/api/2/issue/{key}; tolera campos ausentes. O texto fica como veio (markup wiki), sem HTML. */
export function parseIssueBrief(baseUrl: string, data: unknown): JiraIssueBrief {
  const fields = ((data ?? {}) as { fields?: Record<string, unknown> }).fields ?? {};
  const text = jiraFieldText(fields.description);
  const description = text.length > JIRA_BRIEF_DESCRIPTION_LIMIT ? `${text.slice(0, JIRA_BRIEF_DESCRIPTION_LIMIT).trimEnd()}…` : text;
  const raw = Array.isArray(fields.subtasks) ? (fields.subtasks as unknown[]) : [];
  const subtasks: JiraSubtaskBrief[] = [];
  for (const item of raw) {
    const sub = (item ?? {}) as { key?: unknown; fields?: { summary?: unknown; status?: { name?: unknown } } };
    if (typeof sub.key !== 'string' || !sub.key) continue;
    const summary = typeof sub.fields?.summary === 'string' ? sub.fields.summary : '';
    const status = typeof sub.fields?.status?.name === 'string' ? sub.fields.status.name : undefined;
    subtasks.push({ key: sub.key, summary, status, url: baseUrl ? `${baseUrl}/browse/${sub.key}` : undefined });
    if (subtasks.length >= JIRA_BRIEF_MAX_SUBTASKS) break;
  }
  return { description: description || undefined, subtasks };
}
