/** O que o assistente precisa de uma issue do Jira para montar o plano de teste: texto, critérios, vínculos e comentários. */
export interface JiraIssueDetails {
  issueKey: string;
  url: string;
  summary?: string;
  type?: string;
  status?: string;
  priority?: string;
  assignee?: string;
  reporter?: string;
  labels: string[];
  components: string[];
  fixVersions: string[];
  description?: string;
  /** Campos customizados com texto (critérios de aceite, passos de teste...), pelo nome que o Jira mostra. */
  customText: Array<{ name: string; value: string }>;
  parent?: { key: string; summary?: string };
  subtasks: Array<{ key: string; summary?: string; status?: string }>;
  links: Array<{ relation: string; key: string; summary?: string; status?: string }>;
  comments: Array<{ author?: string; created?: string; body: string }>;
}

export const JIRA_ISSUE_TEXT_LIMIT = 6000;
const COMMENT_LIMIT = 1500;
const MAX_COMMENTS = 15;

const clip = (value: string, limit: number): string => (value.length > limit ? `${value.slice(0, limit)}\n[… cortado: ${value.length - limit} caracteres]` : value);

/** Texto de um campo do Jira: string (API v2/wiki) ou documento ADF (API v3). */
export function jiraFieldText(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (Array.isArray(value)) return value.map(jiraFieldText).filter(Boolean).join(', ');
  if (typeof value === 'object') {
    const node = value as { type?: string; text?: string; content?: unknown[]; value?: unknown; name?: unknown };
    if (typeof node.text === 'string') return node.text;
    if (Array.isArray(node.content)) {
      const sep = node.type === 'doc' || node.type === 'bulletList' || node.type === 'orderedList' ? '\n' : node.type === 'paragraph' || node.type === 'listItem' ? '' : '\n';
      return node.content.map(jiraFieldText).join(sep).trim();
    }
    if (node.value !== undefined) return jiraFieldText(node.value);
    if (node.name !== undefined) return jiraFieldText(node.name);
  }
  return '';
}

type Named = { name?: string; displayName?: string } | undefined;
type IssueRef = { key?: string; fields?: { summary?: string; status?: Named } };

/** Converte a resposta de GET /rest/api/2/issue/{key}?expand=names no formato enxuto acima. */
export function parseJiraIssue(issueKey: string, baseUrl: string, data: unknown): JiraIssueDetails {
  const raw = (data ?? {}) as { fields?: Record<string, unknown>; names?: Record<string, string> };
  const f = raw.fields ?? {};
  const names = raw.names ?? {};
  const named = (v: unknown) => (v as Named)?.displayName ?? (v as Named)?.name;
  const list = (v: unknown) => (Array.isArray(v) ? v.map((item) => named(item) ?? jiraFieldText(item)).filter(Boolean) as string[] : []);
  const ref = (v: IssueRef) => ({ key: v.key ?? '', summary: v.fields?.summary, status: named(v.fields?.status) });

  const customText = Object.entries(f)
    .filter(([id]) => id.startsWith('customfield_'))
    .map(([id, value]) => ({ name: names[id] ?? id, value: jiraFieldText(value) }))
    .filter((item) => item.value.length > 2 && !/^\d{4}-\d{2}-\d{2}/.test(item.value) && !item.value.startsWith('com.atlassian'))
    .map((item) => ({ ...item, value: clip(item.value, 2000) }));

  const links = (Array.isArray(f.issuelinks) ? f.issuelinks : []).flatMap((link: { type?: { inward?: string; outward?: string }; inwardIssue?: IssueRef; outwardIssue?: IssueRef }) =>
    link.outwardIssue
      ? [{ relation: link.type?.outward ?? 'relaciona', ...ref(link.outwardIssue) }]
      : link.inwardIssue
        ? [{ relation: link.type?.inward ?? 'relaciona', ...ref(link.inwardIssue) }]
        : []
  );

  const commentList = ((f.comment as { comments?: Array<{ author?: Named; created?: string; body?: unknown }> })?.comments ?? []).slice(-MAX_COMMENTS);
  const parent = f.parent as IssueRef | undefined;

  return {
    issueKey,
    url: `${baseUrl}/browse/${issueKey}`,
    summary: f.summary as string | undefined,
    type: named(f.issuetype),
    status: named(f.status),
    priority: named(f.priority),
    assignee: named(f.assignee),
    reporter: named(f.reporter),
    labels: Array.isArray(f.labels) ? (f.labels as string[]) : [],
    components: list(f.components),
    fixVersions: list(f.fixVersions),
    description: jiraFieldText(f.description) ? clip(jiraFieldText(f.description), JIRA_ISSUE_TEXT_LIMIT) : undefined,
    customText,
    ...(parent?.key ? { parent: { key: parent.key, summary: parent.fields?.summary } } : {}),
    subtasks: (Array.isArray(f.subtasks) ? (f.subtasks as IssueRef[]) : []).map(ref),
    links,
    comments: commentList.map((c) => ({ author: named(c.author), created: c.created, body: clip(jiraFieldText(c.body), COMMENT_LIMIT) }))
  };
}
