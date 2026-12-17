import fs from 'fs';
import path from 'path';
import { buildJiraAuthorization, resolveJiraSources } from '../../../shared/integrationCredentials';
import { EVIDENCE_JIRA_MAX_VIDEO_BYTES, evidenceReportBase, normalizeJiraKey, zephyrKeyKind, type EvidenceJiraIssue, type EvidenceJiraPreview, type EvidenceJiraPreviewAttachment, type EvidenceJiraResult, type EvidenceReportFiles } from '../../../shared/evidenceTypes';
import { describeJiraError, pickJiraSource } from '../../../shared/jiraToday';
import { parseJiraIssue, type JiraIssueDetails } from '../../../shared/jiraIssueDetails';
import { isSafeUrl } from '../../utils/security';
import { buildJiraComment } from './evidenceReport';
import type { EvidenceServiceDeps } from './dependencies';
import type { EvidenceReportService } from './reportService';
import type { EvidenceSessionStore } from './sessionStore';

/**
 * User-Agents tentados em ordem. O do navegador (Electron) passa pelo Cloudflare, mas o Jira recusa upload multipart
 * com "XSRF check failed"; um UA de cliente de API passa no Jira, mas alguns Cloudflare o bloqueiam. Por isso se
 * tenta cada um e se fica com o primeiro que funciona. `undefined` = o padrão do Electron.
 */
const JIRA_USER_AGENTS: ReadonlyArray<string | undefined> = [undefined, 'curl/8.4.0', 'Apache-HttpClient/4.5.14 (Java/17.0.9)'];
/** A recusa veio da proteção XSRF do Jira ou do bloqueio do Cloudflare: vale tentar outro User-Agent. */
const isClientBlock = (status: number, detail: string): boolean => (status === 403 || status === 404) && /xsrf|cloudflare|attention required|blocked/i.test(detail);

/** Cabeçalhos que ajudam a diagnosticar recusas (403/401) sem expor credenciais. */
const JIRA_DIAG_HEADERS = ['content-type', 'server', 'www-authenticate', 'x-seraph-loginreason', 'x-authentication-denied-reason', 'x-ausername', 'x-arequestid', 'x-request-id', 'via'];

/**
 * Lê o corpo de uma resposta de erro do Jira, registra tudo no log do app (status, endereço, cabeçalhos úteis e o
 * corpo cru) e devolve a mensagem curta para a tela. O cabeçalho Authorization nunca é registrado.
 */
async function jiraDetail(
  res: { status?: number; statusText?: string; headers?: { get?: (name: string) => string | null }; text?: () => Promise<string> },
  ctx?: { step: string; url: string; userAgent?: string }
): Promise<string> {
  let raw = '';
  try {
    raw = (await res.text?.()) ?? '';
  } catch {
    raw = '';
  }
  const headers: Record<string, string> = {};
  for (const name of JIRA_DIAG_HEADERS) {
    const v = res.headers?.get?.(name);
    if (v) headers[name] = v;
  }
  console.error(
    `[EvidenceService] Jira recusou a etapa "${ctx?.step ?? '?'}": HTTP ${res.status ?? '?'} ${res.statusText ?? ''} em ${ctx?.url ?? '?'} (User-Agent: ${ctx?.userAgent ?? '?'})`,
    { headers, body: raw.slice(0, 2000) || '(corpo vazio)' }
  );
  try {
    const body = JSON.parse(raw) as { errorMessages?: string[]; errors?: Record<string, string>; message?: string };
    const first = body.errorMessages?.[0] ?? Object.values(body.errors ?? {})[0] ?? body.message ?? '';
    return String(first).replace(/\s+/g, ' ').trim().slice(0, 160);
  } catch {
    // Não é JSON (ex.: página HTML de um proxy/WAF): usa o <title> ou o início do texto.
    const title = /<title[^>]*>([^<]*)<\/title>/i.exec(raw)?.[1] ?? '';
    return (title || raw.replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim().slice(0, 160);
  }
}

class JiraStepError extends Error {
  constructor(
    readonly step: 'attach' | 'comment',
    readonly status: number,
    readonly detail: string,
    readonly file?: string,
    readonly url?: string
  ) {
    super(`HTTP ${status}`);
  }

  describe(alreadyAttached: readonly string[]): string {
    const where = this.url ? ` Endereço chamado: ${this.url}. Se o seu Jira usa um caminho extra (ex.: /jira), inclua-o na URL base.` : '';
    const why = this.detail ? ` Resposta do Jira: "${this.detail}".` : '';
    if (this.status === 401) return 'O Jira recusou o token (HTTP 401). Confira o token em Configurações › Integrações & Tokens.';
    if (this.step === 'attach') {
      const cause = this.status === 403 || this.status === 404 ? ' Costuma ser anexo desativado no Jira ou falta da permissão "Criar anexos" nessa tarefa.' : '';
      const state = alreadyAttached.length ? ` Já foram enviados: ${alreadyAttached.join(', ')}.` : ' Nada foi publicado ainda; dá para publicar só o comentário.';
      return `O Jira não aceitou o anexo${this.file ? ` ${this.file}` : ''} (HTTP ${this.status}).${cause}${why}${where}${state}`;
    }
    const cause = this.status === 403 || this.status === 404 ? ' Costuma ser falta da permissão "Adicionar comentários" nessa tarefa.' : '';
    const sent = alreadyAttached.length ? ` Os anexos já foram enviados (${alreadyAttached.join(', ')}): ao tentar de novo, vão duplicar.` : '';
    return `O Jira não aceitou o comentário (HTTP ${this.status}).${cause}${why}${where}${sent}`;
  }
}

function invalidKeyMessage(rawKey: string): string {
  const kind = zephyrKeyKind(rawKey);
  if (!kind) return 'Chave do Jira inválida (ex.: WT-123).';
  return `${rawKey.trim().toUpperCase()} é ${kind === 'case' ? 'um caso de teste' : 'um ciclo'} do Zephyr, não uma issue do Jira. Use "Publicar no Zephyr" para ele.`;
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
      let uaIndex = 0;
      /** Envia o pedido; se o Jira (XSRF) ou o Cloudflare recusarem o cliente, repete com o próximo User-Agent. */
      const send = async (step: 'attach' | 'comment', url: string, build: () => RequestInit, file?: string): Promise<void> => {
        for (;;) {
          const ua = JIRA_USER_AGENTS[uaIndex];
          const init = build();
          init.headers = { ...(init.headers as Record<string, string>), Authorization: auth, 'X-Atlassian-Token': 'no-check', ...(ua ? { 'User-Agent': ua } : {}) };
          const res = await this.deps.fetchImpl(url, init);
          if (res.ok) return;
          const detail = await jiraDetail(res, { step, url, userAgent: ua ?? '(padrão do Electron)' });
          if (isClientBlock(res.status, detail) && uaIndex < JIRA_USER_AGENTS.length - 1) {
            uaIndex++;
            continue;
          }
          throw new JiraStepError(step, res.status, detail, file, url);
        }
      };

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

  async lookupIssue(rawKey: string): Promise<EvidenceJiraIssue> {
    const issueKey = normalizeJiraKey(rawKey);
    if (!issueKey) return { success: false, error: invalidKeyMessage(rawKey) };
    const source = pickJiraSource(resolveJiraSources(this.deps.getSettings()));
    if (!source) return { success: false, error: 'Cadastre o token do Jira em Configurações › Integrações & Tokens.' };
    const baseUrl = source.baseUrl.trim().replace(/\/+$/, '');
    if (!isSafeUrl(baseUrl)) return { success: false, error: 'URL do Jira inválida.' };
    try {
      const res = await this.deps.fetchImpl(`${baseUrl}/rest/api/2/issue/${issueKey}?fields=summary,status,assignee`, {
        headers: { Authorization: buildJiraAuthorization(source.authToken), Accept: 'application/json' }
      });
      if (res.status === 404) return { success: false, error: `Issue ${issueKey} não encontrada.` };
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as { fields?: { summary?: string; status?: { name?: string }; assignee?: { displayName?: string } } };
      return {
        success: true,
        issueKey,
        summary: data.fields?.summary,
        status: data.fields?.status?.name,
        assignee: data.fields?.assignee?.displayName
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
