import fs from 'fs';
import path from 'path';
import { EVIDENCE_JIRA_MAX_VIDEO_BYTES } from '../../../shared/evidenceTypes';
import { describeZephyrPublish } from '../../../shared/evidenceZephyrAttachments';
import { canRetryPrints } from '../../../shared/issueRun';
import type { IssueRun, IssueRunCaseSend, IssueRunDestinationStatus, IssueRunSendInput, IssueRunSendPreview } from '../../../shared/issueRun';
import { commentFor, planSend, type PlannedCase } from './issueRunPublishPlan';
import type { IssueRunDeps } from './IssueRunService';

const NETWORK_ERROR = /fetch failed|ECONN|ENOTFOUND|ETIMEDOUT|EAI_AGAIN|network|timeout/i;

/** Mensagem para a tela; falha de rede ganha o "Como resolver", as demais já vêm explicadas pelo serviço de origem. */
function describeFailure(err: unknown, destination: 'Zephyr' | 'Jira'): string {
  const message = err instanceof Error && err.message ? err.message : String(err);
  if (NETWORK_ERROR.test(message)) return `Não consegui falar com o ${destination} (${message}). Como resolver: confira a conexão e a VPN e tente enviar de novo; só o que falhou será reenviado.`;
  return message;
}

const union = (a: readonly string[], b: readonly string[]): string[] => [...new Set([...a, ...b])];

/** sent = todos os casos no Zephyr, com os prints; partial = faltou caso ou print; failed = nenhum caso gravado. */
function zephyrStatus(entries: readonly (IssueRunCaseSend | undefined)[]): IssueRunDestinationStatus {
  if (!entries.some((c) => c?.status === 'sent')) return 'failed';
  return entries.every((c) => c?.status === 'sent' && !canRetryPrints(c)) ? 'sent' : 'partial';
}

/**
 * Envio único do fluxo: um resultado por caso no Zephyr (com os prints) e um comentário só na issue do Jira, com o
 * resumo de todos os casos. Cada destino é independente: falhar num não desfaz o outro e dá para reenviar só o que falhou.
 */
export class IssueRunPublishService {
  constructor(private readonly deps: IssueRunDeps) {}

  /** O que vai ser enviado, sem enviar nada. */
  preview(id: string): IssueRunSendPreview {
    return planSend(this.deps.store.get(id), (sid) => this.deps.evidence.get(sid)).preview;
  }

  /** Envia aos destinos pedidos e devolve o fluxo com o resultado de cada um gravado. */
  async send(id: string, input: IssueRunSendInput): Promise<IssueRun> {
    if (input?.confirmed !== true) throw new Error('Envio não autorizado pelo QA.');
    const { planned, preview } = planSend(this.deps.store.get(id), (sid) => this.deps.evidence.get(sid));
    if (!preview.canSend) {
      const all = [...preview.problems, ...preview.cases.flatMap((c) => c.problems.map((p) => `${c.caseKey}: ${p}`))];
      throw new Error(`Há pendências antes de enviar: ${all.join(' ')}`);
    }
    if (input.zephyr) await this.sendZephyr(id, planned);
    if (input.jira) await this.sendJira(id, planned, input.includeVideos === true);
    return this.commit(id, () => undefined);
  }

  /** Relê o fluxo antes de gravar: a tela pode ter mudado outros campos durante o envio. */
  private commit(id: string, mutate: (run: IssueRun) => void): IssueRun {
    const run = this.deps.store.get(id);
    mutate(run);
    run.stage = 'send';
    return this.deps.store.save(run);
  }

  private async sendZephyr(id: string, planned: readonly PlannedCase[]): Promise<void> {
    const cycleKey = this.deps.store.get(id).cycleKey as string;
    for (const p of planned) {
      const prior = this.deps.store.get(id).zephyr.cases.find((c) => c.caseKey === p.runCase.key);
      if (prior?.status === 'sent' && !canRetryPrints(prior)) continue;
      const entry = prior?.status === 'sent' ? await this.resendPrints(p, prior) : await this.sendCase(p, cycleKey);
      this.commit(id, (run) => {
        const at = run.zephyr.cases.findIndex((c) => c.caseKey === entry.caseKey);
        if (at >= 0) run.zephyr.cases[at] = entry;
        else run.zephyr.cases.push(entry);
        const entries = planned.map((x) => run.zephyr.cases.find((c) => c.caseKey === x.runCase.key));
        const firstError = entries.find((c) => c?.status === 'failed') ?? entries.find((c) => c && canRetryPrints(c));
        run.zephyr.status = zephyrStatus(entries);
        run.zephyr.at = new Date().toISOString();
        run.zephyr.error = firstError ? `${firstError.caseKey}: ${firstError.error ?? 'falhou'}` : undefined;
      });
    }
  }

  /** O resultado já está no Zephyr: anexa só os prints que faltaram, sem criar outro resultado. */
  private async resendPrints(p: PlannedCase, prior: IssueRunCaseSend): Promise<IssueRunCaseSend> {
    try {
      const r = await this.deps.evidence.attachZephyrPrints(p.runCase.sessionId, { resultId: prior.resultId as number, names: prior.failedPrints, confirmed: true });
      return {
        ...prior,
        error: undefined,
        failedPrints: undefined,
        attached: prior.attached + r.attached.length,
        attachFailed: r.failed.length,
        ...(r.failed.length ? { failedPrints: r.failed.map((f) => f.name), error: `O resultado está no Zephyr, mas faltou anexar ${r.failed.length === 1 ? '1 print' : `${r.failed.length} prints`}: ${r.failed[0].error}` } : {})
      };
    } catch (err) {
      return { ...prior, error: describeFailure(err, 'Zephyr') };
    }
  }

  private async sendCase(p: PlannedCase, cycleKey: string): Promise<IssueRunCaseSend> {
    const caseKey = p.runCase.key;
    try {
      const r = await this.deps.evidence.publishZephyrExecution(p.runCase.sessionId, { cycleKey, caseKey, confirmed: true, attachPrints: true });
      const described = describeZephyrPublish(r);
      return {
        caseKey,
        status: 'sent',
        resultStatus: r.status,
        ...(r.resultId ? { resultId: r.resultId } : {}),
        attached: r.attachments.attached.length,
        attachFailed: r.attachments.failed.length,
        ...(r.attachments.failed.length ? { failedPrints: r.attachments.failed.map((f) => f.name) } : {}),
        ...(described.ok ? {} : { error: described.text })
      };
    } catch (err) {
      return { caseKey, status: 'failed', attached: 0, attachFailed: 0, error: describeFailure(err, 'Zephyr') };
    }
  }

  private async sendJira(id: string, planned: readonly PlannedCase[], includeVideos: boolean): Promise<void> {
    const run = this.deps.store.get(id);
    const prior = run.jira;
    const files: { path: string; name: string }[] = [];
    let reportError: string | undefined;
    for (const p of planned) {
      const pdfName = p.reportName;
      if (prior.attached.includes(pdfName) || prior.attached.includes(pdfName.replace(/\.pdf$/, '.html'))) continue;
      try {
        const report = await this.deps.evidence.generateReport(p.runCase.sessionId, true);
        files.push(report.pdf ? { path: report.pdf, name: pdfName } : { path: report.html, name: pdfName.replace(/\.pdf$/, '.html') });
      } catch (err) {
        const why = err instanceof Error && err.message ? ` (${err.message})` : '';
        reportError = `Não consegui gerar o relatório em PDF do caso ${p.runCase.key}${why}. O relatório fica na pasta da evidência para anexar à mão.`;
        break;
      }
    }
    if (includeVideos) files.push(...this.videoFiles(planned, prior.attached));

    const needsComment = !prior.commentPosted;
      let sentComment: string | undefined;
    let result: { attached: readonly string[]; commentPosted: boolean; failedStep?: 'attach' | 'comment'; error?: string } = { attached: [], commentPosted: false };
    if (files.length || needsComment) {
      try {
        result = await this.deps.evidence.attachAndCommentOnIssue(run.issueKey, {
          files,
          commentAlreadyPosted: !needsComment,
          buildComment: needsComment ? (attachedNow) => (sentComment = commentFor(run, planned, union(prior.attached, attachedNow))) : null,
          onProgress: (state) =>
            this.commit(id, (r) => {
              r.jira.attached = union(r.jira.attached, state.attached);
              if (state.commentPosted) r.jira.commentPosted = true;
              if (r.jira.status === 'idle' || r.jira.status === 'failed') r.jira.status = 'partial';
            })
        });
      } catch (err) {
        result = { attached: [], commentPosted: false, error: describeFailure(err, 'Jira') };
      }
    }

    const error = result.error ?? reportError;
    this.commit(id, (r) => {
      const attached = union(r.jira.attached, result.attached);
      const commentPosted = r.jira.commentPosted === true || result.commentPosted;
      r.jira.attached = attached;
      r.jira.commentPosted = commentPosted;
      if (result.commentPosted && sentComment) r.jira.comment = sentComment;
      r.jira.at = new Date().toISOString();
      r.jira.status = !error ? 'sent' : attached.length || commentPosted ? 'partial' : 'failed';
      r.jira.error = error;
      r.jira.failedStep = !error ? undefined : result.error ? result.failedStep : 'report';
    });
  }

  /** Vídeos dos casos até o limite do Jira; os maiores ficam só no disco. */
  private videoFiles(planned: readonly PlannedCase[], alreadyAttached: readonly string[]): { path: string; name: string }[] {
    const out: { path: string; name: string }[] = [];
    for (const p of planned) {
      const dir = this.deps.evidence.getSessionDir(p.runCase.sessionId);
      for (const video of p.session.videos) {
        const name = `${p.runCase.key}_${video}`;
        const file = path.join(dir, video);
        if (alreadyAttached.includes(name) || !fs.existsSync(file) || fs.statSync(file).size > EVIDENCE_JIRA_MAX_VIDEO_BYTES) continue;
        out.push({ path: file, name });
      }
    }
    return out;
  }
}
