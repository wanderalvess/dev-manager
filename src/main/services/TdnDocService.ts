import type { AppSettings, LlmChatRequest, LlmChatResponse, LlmProviderConfig } from '../../shared/types';
import { buildTdnTitle, buildTdnUserPrompt, parseTdnAnswer, TDN_SYSTEM_PROMPT, type TdnDocResult } from '../../shared/tdnDoc';
import { fetchJiraIssueDetails } from './evidence/jiraIssueReader';

export interface TdnDocDeps {
  getSettings: () => AppSettings;
  fetchImpl: typeof fetch;
  llm: { getActiveProvider(): LlmProviderConfig | null; chat(request: LlmChatRequest): Promise<LlmChatResponse> };
}

/** Escreve o rascunho da documentação do TDN a partir da issue. Não publica nada: só lê o Jira e consulta a IA. */
export class TdnDocService {
  constructor(private readonly deps: TdnDocDeps) {}

  async draft(rawKey: unknown): Promise<TdnDocResult> {
    const read = await fetchJiraIssueDetails(this.deps, typeof rawKey === 'string' ? rawKey : '');
    if (!read.success) return read;
    const { issue } = read;
    const doc = { issueKey: issue.issueKey, url: issue.url, title: buildTdnTitle(issue), situation: '', solution: '', labels: [] as string[] };

    // Sem IA o título continua útil: a falha vai junto, não no lugar do rascunho
    const provider = this.deps.llm.getActiveProvider();
    if (!provider?.enabled) return { success: true, doc, aiMissing: true, aiError: 'Nenhuma IA ligada no Hub. O título está pronto; escreva os outros blocos ou configure a IA.' };
    if (!issue.description && issue.customText.length === 0 && issue.comments.length === 0)
      return { success: true, doc, aiError: 'A issue não tem descrição nem comentários, então a IA não foi usada: ela teria de inventar.' };
    try {
      const response = await this.deps.llm.chat({
        messages: [
          { role: 'system', content: TDN_SYSTEM_PROMPT },
          { role: 'user', content: buildTdnUserPrompt(issue) }
        ],
        temperature: 0,
        maxTokens: 2000,
        noThinking: true,
        source: 'doc-tdn'
      });
      const answer = parseTdnAnswer(response.text);
      if (!answer) return { success: true, doc, aiError: 'A IA respondeu fora do formato esperado. Gere de novo ou escreva os blocos.' };
      return { success: true, doc: { ...doc, ...answer } };
    } catch (err) {
      return { success: true, doc, aiError: `A IA não respondeu: ${err instanceof Error ? err.message : String(err)}` };
    }
  }
}
