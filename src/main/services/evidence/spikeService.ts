import fs from 'fs';
import path from 'path';
import { normalizeJiraKey, type EvidenceJiraIssue, type EvidenceReportFiles } from '../../../shared/evidenceTypes';
import { SPIKE_FILE, isValidSpikeAttachment } from '../../../shared/spikeDocument';
import { buildSpikeJiraComment, isSpikeCommentMode, type SpikeCommentMode, type SpikeJiraPreview, type SpikeJiraResult } from '../../../shared/spikeJira';
import { buildSpikeView, type SpikeCreateInput, type SpikeView } from '../../../shared/spikeView';
import type { EvidenceServiceDeps } from './dependencies';
import type { JiraIssueUpload } from './jiraService';
import type { EvidenceSessionStore } from './sessionStore';
import { SpikeReportService, spikeReportBase } from './spikeReportService';
import { SpikeStore, type SpikeListItem } from './spikeStore';

const LOGO_TYPES: Record<string, string> = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg' };
const LOGO_MAX_BYTES = 1024 * 1024;
const COMMENT_MAX_CHARS = 30000;

/** O que o Spike usa do Jira; vem do serviço de Evidências, que já conhece token, URL e tratamento de erro. */
export interface SpikeJiraGateway {
  lookupIssue: (key: string) => Promise<EvidenceJiraIssue>;
  attachAndComment: (key: string, opts: { files: readonly { path: string; name: string }[]; buildComment: ((attached: readonly string[]) => string) | null }) => Promise<JiraIssueUpload>;
}

/** Documento de Spike: criação pela issue, edição, geração do relatório e leitura para a tela e o MCP. */
export class SpikeService {
  private readonly store: SpikeStore;
  private readonly reports: SpikeReportService;

  constructor(
    private readonly sessions: EvidenceSessionStore,
    private readonly deps: EvidenceServiceDeps,
    private readonly jira: SpikeJiraGateway
  ) {
    this.store = new SpikeStore(sessions, deps);
    this.reports = new SpikeReportService(sessions, this.store, deps);
  }

  list(): SpikeListItem[] {
    return this.store.list();
  }

  /** Arquivos da pasta que servem de anexo: fora os do próprio Hub (sessão, documento, relatórios, prints e vídeos). */
  private folderFiles(sessionId: string): string[] {
    const session = this.sessions.get(sessionId);
    const own = new Set<string>(['session.json', SPIKE_FILE, ...session.videos, ...session.steps.flatMap((s) => [s.screenshot, s.video].filter((n): n is string => !!n))]);
    try {
      return fs
        .readdirSync(this.sessions.getSessionDir(sessionId), { withFileTypes: true })
        .filter((e) => e.isFile() && !own.has(e.name) && isValidSpikeAttachment(e.name) && !/^(spike|relatorio|apresentacao)(_[\w-]+)?\.(html|pdf)$/i.test(e.name) && !/\.(png|webm)$/i.test(e.name))
        .map((e) => e.name)
        .sort((a, b) => a.localeCompare(b));
    } catch {
      return [];
    }
  }

  get(sessionId: string): SpikeView {
    return buildSpikeView(this.store.get(sessionId), this.sessions.get(sessionId), this.folderFiles(sessionId));
  }

  /**
   * Cria a sessão de evidência e o documento. Com a chave da issue, título, descrição e horas vêm do Jira;
   * se o Jira não responder, o documento é criado mesmo assim e `warning` diz o que faltou.
   */
  async create(input: SpikeCreateInput): Promise<SpikeView & { warning?: string }> {
    const rawKey = typeof input?.issueKey === 'string' ? input.issueKey.trim() : '';
    const issueKey = rawKey ? normalizeJiraKey(rawKey) : null;
    if (rawKey && !issueKey) throw new Error(`"${rawKey}" não é uma chave de issue válida. Use o formato PROJETO-123.`);
    const typedTitle = typeof input?.title === 'string' ? input.title.trim() : '';
    // Falha antes de consultar o Jira: sessão inexistente ou que já tem Spike.
    const existing = input.sessionId ? this.sessions.get(input.sessionId) : undefined;
    if (existing && this.store.exists(existing.id)) throw new Error('Esta sessão já tem um documento de Spike.');
    if (!issueKey && !typedTitle && !existing) throw new Error('Informe a issue do Jira ou um título para o Spike.');

    let issue: EvidenceJiraIssue | undefined;
    let warning: string | undefined;
    if (issueKey) {
      issue = await this.jira.lookupIssue(issueKey);
      if (!issue.success) {
        warning = `Não foi possível buscar ${issueKey} no Jira (${issue.error ?? 'sem resposta'}). O documento foi criado; preencha título, contexto e horas à mão.`;
        issue = undefined;
      }
    }
    const title = typedTitle || issue?.summary || existing?.title || issueKey || 'Spike';
    const session = existing ?? this.sessions.createSession({ task: issueKey ?? '', title, kind: 'dev' });
    try {
      this.store.create(session.id, {
        issueKey: issueKey ?? undefined,
        title,
        author: issue?.assignee,
        hoursPlanned: issue?.hoursPlanned,
        hoursSpent: issue?.hoursSpent,
        sections: issue?.description ? { context: issue.description } : {}
      });
    } catch (err) {
      if (!existing) this.sessions.deleteSession(session.id);
      throw err;
    }
    return { ...this.get(session.id), warning };
  }

  update(sessionId: string, patch: unknown): SpikeView {
    this.store.update(sessionId, patch);
    return this.get(sessionId);
  }

  /** Apaga só o documento; a sessão de evidência continua na lista de evidências. */
  remove(sessionId: string): void {
    this.store.remove(sessionId);
  }

  /** Logo da capa, da configuração desta máquina. Arquivo ausente, grande ou de outro tipo é ignorado, sem falhar a geração. */
  private logoDataUrl(): string | undefined {
    const file = this.deps.getSettings().spikeLogoPath?.trim();
    const type = file ? LOGO_TYPES[path.extname(file).toLowerCase()] : undefined;
    if (!file || !type || !path.isAbsolute(file)) return undefined;
    try {
      if (fs.statSync(file).size > LOGO_MAX_BYTES) return undefined;
      return `data:${type};base64,${fs.readFileSync(file).toString('base64')}`;
    } catch {
      return undefined;
    }
  }

  report(sessionId: string, withPdf: boolean): Promise<EvidenceReportFiles> {
    const footerText = this.deps.getSettings().spikeFooterText?.trim().slice(0, 200) || undefined;
    return this.reports.generate(sessionId, withPdf, { footerText, logo: this.logoDataUrl() });
  }

  /** Anexos citados no documento, separados entre os que existem na pasta da sessão e os que faltam. */
  private attachmentFiles(sessionId: string): { found: { path: string; name: string }[]; missing: string[] } {
    const dir = this.sessions.getSessionDir(sessionId);
    const found: { path: string; name: string }[] = [];
    const missing: string[] = [];
    for (const name of this.store.get(sessionId).attachments) {
      const file = path.join(dir, name);
      if (isValidSpikeAttachment(name) && fs.existsSync(file) && fs.statSync(file).isFile()) found.push({ path: file, name });
      else missing.push(name);
    }
    return { found, missing };
  }

  /** O que a publicação vai enviar, sem enviar nada: o comentário proposto, os anexos e as pendências. */
  previewPublication(sessionId: string, rawMode: unknown): SpikeJiraPreview {
    const mode: SpikeCommentMode = isSpikeCommentMode(rawMode) ? rawMode : 'full';
    const view = this.get(sessionId);
    const { found, missing } = this.attachmentFiles(sessionId);
    const attachments = [path.basename(this.reportFile(sessionId, 'pdf')), ...found.map((f) => f.name)];
    return { issueKey: view.doc.issueKey, comment: buildSpikeJiraComment(view.doc, mode, attachments), attachments, missing, problems: view.problems };
  }

  /**
   * Publica na issue do documento: anexa o PDF e os anexos e posta o comentário escolhido.
   * `comment` é o texto que a pessoa viu e pôde editar na prévia; sem ele, vale o proposto para o modo.
   */
  async publish(sessionId: string, input: { mode?: unknown; comment?: unknown }): Promise<SpikeJiraResult> {
    const mode: SpikeCommentMode = isSpikeCommentMode(input?.mode) ? input.mode : 'full';
    const view = this.get(sessionId);
    const issueKey = view.doc.issueKey;
    if (!issueKey) return { success: false, attached: [], commentPosted: false, error: 'Este Spike não tem issue. Informe a chave da issue no documento para publicar.' };
    if (view.problems.length) {
      return { success: false, attached: [], commentPosted: false, error: `Falta preencher antes de publicar: ${view.problems.map((p) => p.message).join(' ')}` };
    }
    let pdf: string | undefined;
    try {
      pdf = (await this.report(sessionId, true)).pdf;
    } catch (err) {
      const why = err instanceof Error && err.message ? ` (${err.message})` : '';
      return { success: false, attached: [], commentPosted: false, failedStep: 'report', error: `Não foi possível gerar o PDF${why}. Nada foi publicado. Como resolver: gere o documento em "Gerar documento" para ver o erro e tente publicar de novo.` };
    }
    if (!pdf) return { success: false, attached: [], commentPosted: false, failedStep: 'report', error: 'O PDF não foi gerado. Nada foi publicado.' };

    const files = [{ path: pdf, name: path.basename(pdf) }, ...this.attachmentFiles(sessionId).found];
    const edited = typeof input?.comment === 'string' ? input.comment.trim().slice(0, COMMENT_MAX_CHARS) : '';
    const buildComment = mode === 'none' ? null : (attached: readonly string[]) => edited || buildSpikeJiraComment(view.doc, mode, attached);
    const upload = await this.jira.attachAndComment(issueKey, { files, buildComment });
    if (upload.success) this.store.markPublished(sessionId, issueKey);
    return { ...upload, issueKey };
  }

  /** Caminho do arquivo gerado (HTML ou PDF) na pasta da sessão. */
  reportFile(sessionId: string, ext: 'html' | 'pdf'): string {
    const base = spikeReportBase(this.store.get(sessionId), this.sessions.get(sessionId));
    return path.join(this.sessions.getSessionDir(sessionId), `${base}.${ext}`);
  }
}
