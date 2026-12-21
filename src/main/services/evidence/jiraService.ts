import fs from 'fs';
import path from 'path';
import { buildJiraAuthorization, resolveJiraSources } from '../../../shared/integrationCredentials';
import { EVIDENCE_JIRA_MAX_VIDEO_BYTES, evidenceReportBase, normalizeJiraKey, zephyrKeyKind, type EvidenceJiraIssue, type EvidenceJiraPreview, type EvidenceJiraPreviewAttachment, type EvidenceJiraResult, type EvidenceReportFiles } from '../../../shared/evidenceTypes';
import { describeJiraError, pickJiraSource } from '../../../shared/jiraToday';
import { parseJiraIssue, type JiraIssueDetails } from '../../../shared/jiraIssueDetails';
import { parseIssueBrief } from '../../../shared/jiraIssueBrief';
import { isSafeUrl } from '../../utils/security';
import { buildJiraComment } from './evidenceReport';
import type { EvidenceServiceDeps } from './dependencies';
import { createJiraSender, JiraStepError } from './jiraHttp';
import type { EvidenceReportService } from './reportService';
import type { EvidenceSessionStore } from './sessionStore';

function invalidKeyMessage(rawKey: string): string {
  const kind = zephyrKeyKind(rawKey);
  if (!kind) return 'Chave do Jira inválida (ex.: WT-123).';
  return `${rawKey.trim().toUpperCase()} é ${kind === 'case' ? 'um caso de teste' : 'um ciclo'} do Zephyr, não uma issue do Jira. Use "Publicar no Zephyr" para ele.`;
}

export interface JiraIssueUpload {
  success: boolean;
  /** Nomes anexados nesta chamada. */
  attached: string[];
  commentPosted: boolean;
  failedStep?: 'attach' | 'comment';
  error?: string;
}

export class EvidenceJiraService {
  constructor(
    private readonly sessions: EvidenceSessionStore,
    private readonly reports: EvidenceReportService,
    private readonly deps: EvidenceServiceDeps
  ) {}

  previewJiraPublication(id: string, includeVideos: boolean, attachFiles = true): EvidenceJiraPreview {
    const session = this.sessions.get(id);
    const dir = this.sessions.getSessionDir(id);
    const attachments: EvidenceJiraPreviewAttachment[] = attachFiles ? [{ name: `${evidenceReportBase('document', session.task)}.pdf`, kind: 'report' }] : [];
    if (attachFiles && includeVideos) {
      for (const video of session.videos) {
        const file = path.join(dir, video);
        if (!fs.existsSync(file)) continue;
        const sizeBytes = fs.statSync(file).size;
        attachments.push({ name: video, kind: 'video', sizeBytes, skipped: sizeBytes > EVIDENCE_JIRA_MAX_VIDEO_BYTES });
      }
    }
    const comment = buildJiraComment(session, attachments.filter((a) => !a.skipped).map((a) => a.name));
    return { comment, attachments };
  }

  async publishToJira(id: string, rawKey: string, opts: { includeVideos: boolean; attachFiles?: boolean }): Promise<EvidenceJiraResult> {
    const issueKey = normalizeJiraKey(rawKey);
    if (!issueKey) return { success: false, error: invalidKeyMessage(rawKey) };
    const source = pickJiraSource(resolveJiraSources(this.deps.getSettings()));
    if (!source) return { success: false, error: 'Cadastre o token do Jira em Configurações › Integrações & Tokens.' };
    const baseUrl = source.baseUrl.trim().replace(/\/+$/, '');
    if (!isSafeUrl(baseUrl)) return { success: false, error: 'URL do Jira inválida.' };

    const attached: string[] = [];
    try {
      const session = this.sessions.get(id);
      const dir = this.sessions.getSessionDir(id);
      const attachFiles = opts.attachFiles !== false;
      let report: EvidenceReportFiles | null = null;
      if (attachFiles) {
        try {
          report = await this.reports.generateReport(id, true);
        } catch (err) {
          const why = err instanceof Error && err.message ? ` (${err.message})` : '';
          return {
            success: false,
            failedStep: 'report',
            attached,
            error: `Não consegui gerar o relatório em PDF${why}. Nada foi publicado; dá para publicar só o comentário e anexar o relatório à mão (ele fica na pasta da evidência).`
          };
        }
      }
      const files = report ? [report.pdf ?? report.html] : [];
      const skipped: string[] = [];
      if (attachFiles && opts.includeVideos) {
        for (const video of session.videos) {
          const file = path.join(dir, video);
          if (!fs.existsSync(file)) continue;
          if (fs.statSync(file).size > EVIDENCE_JIRA_MAX_VIDEO_BYTES) skipped.push(video);
          else files.push(file);
        }
      }

      const auth = buildJiraAuthorization(source.authToken);
      const send = createJiraSender(this.deps.fetchImpl, auth);

      for (const file of files) {
        const name = path.basename(file);
        const data = fs.readFileSync(file);
        await send(
          'attach',
          `${baseUrl}/rest/api/2/issue/${issueKey}/attachments`,
          () => {
            const form = new FormData();
            form.append('file', new Blob([new Uint8Array(data)]), name);
            return { method: 'POST', body: form };
          },
          name
        );
        attached.push(name);
      }

      await send('comment', `${baseUrl}/rest/api/2/issue/${issueKey}/comment`, () => ({
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ body: buildJiraComment(session, attached) })
      }));
      return { success: true, issueKey, attached, skipped };
    } catch (err) {
      if (err instanceof JiraStepError) return { success: false, error: err.describe(attached), failedStep: err.step, attached };
      return { success: false, error: describeJiraError(err) };
    }
  }

  /**
   * Anexa arquivos e posta um comentário numa issue (o fluxo "Testar pela issue": vários casos, um comentário só).
   * Falha ao anexar para os anexos, mas o comentário ainda é tentado: ele é a entrega principal. `buildComment` null = sem comentário.
   */
  async attachAndComment(
    rawKey: string,
    opts: {
      files: readonly { path: string; name: string }[];
      buildComment: ((attached: readonly string[]) => string) | null;
      onProgress?: (state: { attached: readonly string[]; commentPosted: boolean }) => void;
    }
  ): Promise<JiraIssueUpload> {
    const issueKey = normalizeJiraKey(rawKey);
    if (!issueKey) return { success: false, attached: [], commentPosted: false, error: invalidKeyMessage(rawKey) };
    const source = pickJiraSource(resolveJiraSources(this.deps.getSettings()));
    if (!source) return { success: false, attached: [], commentPosted: false, error: 'Cadastre o token do Jira em Configurações › Integrações & Tokens.' };
    const baseUrl = source.baseUrl.trim().replace(/\/+$/, '');
    if (!isSafeUrl(baseUrl)) return { success: false, attached: [], commentPosted: false, error: 'URL do Jira inválida.' };

    const attached: string[] = [];
    const out: JiraIssueUpload = { success: true, attached, commentPosted: false };
    const send = createJiraSender(this.deps.fetchImpl, buildJiraAuthorization(source.authToken));
    try {
      for (const file of opts.files) {
        const data = fs.readFileSync(file.path);
        await send(
          'attach',
          `${baseUrl}/rest/api/2/issue/${issueKey}/attachments`,
          () => {
            const form = new FormData();
            form.append('file', new Blob([new Uint8Array(data)]), file.name);
            return { method: 'POST', body: form };
          },
          file.name
        );
        attached.push(file.name);
        opts.onProgress?.({ attached, commentPosted: false });
      }
    } catch (err) {
      out.success = false;
      out.failedStep = 'attach';
      out.error = err instanceof JiraStepError ? err.describe(attached) : describeJiraError(err);
    }
    if (!opts.buildComment) return out;
    try {
      const body = opts.buildComment(attached);
      await send('comment', `${baseUrl}/rest/api/2/issue/${issueKey}/comment`, () => ({
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ body })
      }));
      out.commentPosted = true;
      opts.onProgress?.({ attached, commentPosted: true });
    } catch (err) {
      if (out.success) {
        out.success = false;
        out.failedStep = 'comment';
        out.error = err instanceof JiraStepError ? err.describe(attached) : describeJiraError(err);
      }
    }
    return out;
  }

  async lookupIssue(rawKey: string): Promise<EvidenceJiraIssue> {
    const issueKey = normalizeJiraKey(rawKey);
    if (!issueKey) return { success: false, error: invalidKeyMessage(rawKey) };
    const source = pickJiraSource(resolveJiraSources(this.deps.getSettings()));
    if (!source) return { success: false, error: 'Cadastre o token do Jira em Configurações › Integrações & Tokens.' };
    const baseUrl = source.baseUrl.trim().replace(/\/+$/, '');
    if (!isSafeUrl(baseUrl)) return { success: false, error: 'URL do Jira inválida.' };
    try {
      const res = await this.deps.fetchImpl(`${baseUrl}/rest/api/2/issue/${issueKey}?fields=summary,status,assignee,description,subtasks`, {
        headers: { Authorization: buildJiraAuthorization(source.authToken), Accept: 'application/json' }
      });
      if (res.status === 404) return { success: false, error: `Issue ${issueKey} não encontrada.` };
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as { fields?: { summary?: string; status?: { name?: string }; assignee?: { displayName?: string } } };
      const brief = parseIssueBrief(baseUrl, data);
      return {
        description: brief.description,
        subtasks: brief.subtasks,
        success: true,
        issueKey,
        summary: data.fields?.summary,
        status: data.fields?.status?.name,
        assignee: data.fields?.assignee?.displayName,
        url: `${baseUrl}/browse/${issueKey}`
      };
    } catch (err) {
      return { success: false, error: describeJiraError(err) };
    }
  }

  /** Só leitura: a issue com descrição, campos de texto, vínculos e comentários, para o assistente planejar o teste. */
  async getIssueDetails(rawKey: string): Promise<{ success: true; issue: JiraIssueDetails } | { success: false; error: string }> {
    const issueKey = normalizeJiraKey(rawKey);
    if (!issueKey) return { success: false, error: invalidKeyMessage(rawKey) };
    const source = pickJiraSource(resolveJiraSources(this.deps.getSettings()));
    if (!source) return { success: false, error: 'Cadastre o token do Jira em Configurações › Integrações & Tokens.' };
    const baseUrl = source.baseUrl.trim().replace(/\/+$/, '');
    if (!isSafeUrl(baseUrl)) return { success: false, error: 'URL do Jira inválida.' };
    try {
      const res = await this.deps.fetchImpl(`${baseUrl}/rest/api/2/issue/${issueKey}?expand=names`, {
        headers: { Authorization: buildJiraAuthorization(source.authToken), Accept: 'application/json' }
      });
      if (res.status === 404) return { success: false, error: `Issue ${issueKey} não encontrada.` };
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return { success: true, issue: parseJiraIssue(issueKey, baseUrl, await res.json()) };
    } catch (err) {
      return { success: false, error: describeJiraError(err) };
    }
  }
}
