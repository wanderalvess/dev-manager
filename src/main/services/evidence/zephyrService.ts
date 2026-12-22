import path from 'path';
import { resolveZephyrAccess } from '../../../shared/zephyrAccess';
import { buildZephyrExecutionBody } from '../../../shared/evidenceZephyrResult';
import { buildZephyrAttachmentPlan, type ZephyrAttachmentReport, type ZephyrPublishResult } from '../../../shared/evidenceZephyrAttachments';
import { htmlToPlainText, zephyrDcStepsToCaseSteps, CYCLE_CASES_MAX, type ZephyrCaseImport, type ZephyrCycleImport, type ZephyrDcTestStep } from '../../../shared/evidenceCaseSteps';
import { isValidEvidenceFileName, normalizeJiraKey, zephyrKeyKind } from '../../../shared/evidenceTypes';
import { parseZephyrIssueCases, parseZephyrResultId, type ZephyrIssueCases } from '../../../shared/zephyrIssueCases';
import type { EvidenceSessionStore } from './sessionStore';
import type { EvidenceServiceDeps } from './dependencies';
import { isSafeUrl } from '../../utils/security';
import { describeHtmlPage, getZephyr, isHtmlResponse, readZephyrJson } from './zephyrHttp';
import { uploadZephyrAttachments, type ZephyrAttachmentFile } from './zephyrAttachments';

const NOT_CONFIGURED = 'Zephyr não configurado. Preencha a URL e o token em Configurações › Integrações & Tokens (no Jira da empresa, é o mesmo token do Jira).';

export class EvidenceZephyrService {
  /** Token aceito por último: evita repetir a recusa do primeiro em toda chamada. */
  private acceptedToken = '';

  constructor(private readonly sessions: EvidenceSessionStore, private readonly deps: EvidenceServiceDeps) {}

  async fetchZephyrCaseSteps(caseKey: string): Promise<ZephyrCaseImport> {
    const key = caseKey.trim().toUpperCase();
    if (!/^[A-Z][A-Z0-9_]*-T\d+$/.test(key)) throw new Error('Chave de caso inválida. Use o formato PROJETO-T123.');
    const res = await this.get(`/testcase/${encodeURIComponent(key)}`);
    if (res.status === 401) throw new Error('O Zephyr recusou o token (HTTP 401). Atualize o token em Configurações › Integrações & Tokens.');
    if (res.status === 403) throw new Error(`Sem permissão para ler o caso ${key} no Zephyr (HTTP 403).`);
    if (res.status === 404) throw new Error(`Caso ${key} não encontrado no Zephyr.`);
    if (!res.ok) throw new Error(`O Zephyr respondeu HTTP ${res.status} ao buscar ${key}.`);
    const body = (await readZephyrJson(res)) as { name?: unknown; objective?: unknown; precondition?: unknown; testScript?: { steps?: ZephyrDcTestStep[] } };
    const steps = zephyrDcStepsToCaseSteps(Array.isArray(body.testScript?.steps) ? body.testScript.steps : []);
    if (steps.length === 0) throw new Error(`O caso ${key} não tem passos cadastrados no Zephyr.`);
    const plain = (v: unknown) => (typeof v === 'string' ? htmlToPlainText(v).slice(0, 4000) || undefined : undefined);
    return { key, name: typeof body.name === 'string' ? body.name : key, objective: plain(body.objective), precondition: plain(body.precondition), steps };
  }

  /** Lê o ciclo (test run) e devolve as chaves dos casos, na ordem do ciclo e sem repetir. */
  async fetchZephyrCycle(cycleKey: string): Promise<ZephyrCycleImport> {
    const key = cycleKey.trim().toUpperCase();
    if (!/^[A-Z][A-Z0-9_]*-C\d+$/.test(key)) throw new Error('Chave de ciclo inválida. Use o formato PROJETO-C123.');
    const res = await this.get(`/testrun/${encodeURIComponent(key)}`);
    if (res.status === 401) throw new Error('O Zephyr recusou o token (HTTP 401). Atualize o token em Configurações › Integrações & Tokens.');
    if (res.status === 403) throw new Error(`Sem permissão para ler o ciclo ${key} no Zephyr (HTTP 403).`);
    if (res.status === 404) throw new Error(`Ciclo ${key} não encontrado no Zephyr.`);
    if (!res.ok) throw new Error(`O Zephyr respondeu HTTP ${res.status} ao buscar ${key}.`);
    const body = (await readZephyrJson(res)) as { name?: unknown; items?: { testCaseKey?: unknown }[] };
    const caseKeys: string[] = [];
    for (const item of Array.isArray(body.items) ? body.items : []) {
      const k = typeof item?.testCaseKey === 'string' ? item.testCaseKey.trim().toUpperCase() : '';
      if (/^[A-Z][A-Z0-9_]*-T\d+$/.test(k) && !caseKeys.includes(k)) caseKeys.push(k);
    }
    if (caseKeys.length === 0) throw new Error(`O ciclo ${key} não tem casos de teste.`);
    if (caseKeys.length > CYCLE_CASES_MAX) throw new Error(`O ciclo ${key} tem ${caseKeys.length} casos; o limite por importação é ${CYCLE_CASES_MAX}.`);
    return { key, name: typeof body.name === 'string' && body.name.trim() ? body.name.trim() : key, caseKeys };
  }

  /** Casos de teste do Zephyr vinculados à issue do Jira. Issue sem caso vinculado devolve lista vazia, não erro. */
  async fetchZephyrIssueCases(issueKey: string): Promise<ZephyrIssueCases> {
    const key = normalizeJiraKey(issueKey);
    if (!key || zephyrKeyKind(key)) throw new Error('Informe a chave da issue do Jira (ex.: WIN-1234), não a de um caso ou ciclo do Zephyr.');
    const res = await this.get(`/issuelink/${encodeURIComponent(key)}/testcases`);
    if (res.status === 401) throw new Error('O Zephyr recusou o token (HTTP 401). Atualize o token em Configurações › Integrações & Tokens.');
    if (res.status === 403) throw new Error(`Sem permissão para ler os casos da issue ${key} no Zephyr (HTTP 403).`);
    if (res.status === 404) throw new Error(`O Zephyr não achou a issue ${key} ou esta versão dele não tem a busca de casos por issue (HTTP 404).`);
    if (!res.ok) throw new Error(`O Zephyr respondeu HTTP ${res.status} ao buscar os casos da issue ${key}.`);
    return { issueKey: key, cases: parseZephyrIssueCases(await readZephyrJson(res)) };
  }

  /** Credencial compartilhada e cabeçalhos de navegador: o Jira da TOTVS fica atrás de Cloudflare (bloqueia User-Agent de script) e exige Origin/Referer da própria instância. */
  private request(): { base: string; headers: Record<string, string>; fetchImpl: typeof fetch } {
    const access = resolveZephyrAccess(this.deps.getSettings());
    if (!access) throw new Error(NOT_CONFIGURED);
    const { base, tokens } = access;
    // O token e os prints vão para esta URL: recusa o que não é http(s) ou aponta para metadados de nuvem.
    if (!isSafeUrl(base)) throw new Error('A URL do Zephyr não é válida. Confira em Configurações › Integrações & Tokens.');
    const origin = new URL(base).origin;
    const ordered = [...tokens].sort((a, b) => Number(b === this.acceptedToken) - Number(a === this.acceptedToken));
    return {
      base,
      fetchImpl: this.withTokens(ordered),
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${ordered[0]}`,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36',
        Origin: origin,
        Referer: `${origin}/`
      }
    };
  }

  /** Repete com o token seguinte quando o Zephyr recusa o primeiro. Com HTTP 401 nada foi gravado, então vale também para envios. */
  private withTokens(tokens: string[]): typeof fetch {
    return (async (url: string, init: RequestInit = {}) => {
      let res!: Response;
      for (const token of tokens) {
        res = await this.deps.fetchImpl(url, { ...init, headers: { ...(init.headers as Record<string, string>), Authorization: `Bearer ${token}` } });
        if (res.status === 401) continue;
        this.acceptedToken = token;
        break;
      }
      return res;
    }) as typeof fetch;
  }

  private get(endpoint: string): Promise<Response> {
    const { base, headers, fetchImpl } = this.request();
    return getZephyr(fetchImpl, `${base}${endpoint}`, headers);
  }

  /** Prints do plano com o caminho no disco; quem lê o arquivo é o envio, um por vez. */
  private printsOf(id: string): ZephyrAttachmentFile[] {
    const dir = this.sessions.getSessionDir(id);
    return buildZephyrAttachmentPlan(this.sessions.get(id).steps).map((item) => ({
      name: item.name,
      file: isValidEvidenceFileName(item.file) ? path.join(dir, item.file) : null
    }));
  }

  /**
   * Anexa num resultado já gravado os prints que faltaram. O nome traz o número do passo; casar por ele acha o print
   * mesmo se o título mudou depois. Print que o QA removeu não conta mais como falta. `names` ausente = todos.
   */
  async attachZephyrPrints(id: string, input: { resultId: number; names?: readonly string[]; confirmed: boolean }): Promise<ZephyrAttachmentReport> {
    if (input.confirmed !== true) throw new Error('Publicação não autorizada pelo QA.');
    if (!Number.isInteger(input.resultId) || input.resultId <= 0) throw new Error('Resultado do Zephyr inválido.');
    const stepOf = (name: string) => /^passo-(\d+)/.exec(name)?.[1];
    const wanted = input.names?.map(stepOf);
    // Nome sem número de passo = a preparação falhou antes de separar os prints: valem todos.
    const all = !wanted || wanted.includes(undefined);
    const files = this.printsOf(id).filter((p) => all || wanted.includes(stepOf(p.name)));
    if (files.length === 0) return { attached: [], failed: [] };
    const { base, headers, fetchImpl } = this.request();
    return uploadZephyrAttachments({ fetchImpl, url: `${base}/testresult/${input.resultId}/attachments`, headers, files });
  }

  /** Reenvia os prints que faltaram na última publicação, no mesmo resultado, sem criar outro. */
  async resendPrints(id: string, confirmed: boolean): Promise<ZephyrPublishResult> {
    const last = this.sessions.get(id).zephyrPublished;
    if (!last?.resultId || !last.failedPrints?.length) throw new Error('Não há prints para reenviar nesta evidência.');
    const attachments = await this.attachZephyrPrints(id, { resultId: last.resultId, names: last.failedPrints, confirmed });
    const result: ZephyrPublishResult = { status: last.status, cycleKey: last.cycleKey, caseKey: last.caseKey, resultId: last.resultId, planned: attachments.attached.length + attachments.failed.length, attachments };
    this.remember(id, result, last.at);
    return result;
  }

  private remember(id: string, result: ZephyrPublishResult, at: string): void {
    const session = this.sessions.get(id);
    const failed = result.attachments.failed.map((f) => f.name);
    session.zephyrPublished = {
      cycleKey: result.cycleKey,
      caseKey: result.caseKey,
      status: result.status,
      at,
      ...(result.resultId ? { resultId: result.resultId } : {}),
      ...(failed.length ? { failedPrints: failed } : {})
    };
    this.sessions.write(session);
  }

  async publishZephyrExecution(
    id: string,
    input: { cycleKey: string; caseKey: string; confirmed: boolean; attachPrints?: boolean }
  ): Promise<ZephyrPublishResult> {
    const result = await this.sendExecution(id, input);
    try {
      this.remember(id, result, (this.deps.now?.() ?? new Date()).toISOString());
    } catch (err) {
      // O resultado já está no Zephyr: não conseguir anotar isso na evidência não pode virar "falhou"
      console.warn('[evidence] não consegui guardar a publicação no Zephyr', err);
    }
    return result;
  }

  private async sendExecution(
    id: string,
    input: { cycleKey: string; caseKey: string; confirmed: boolean; attachPrints?: boolean }
  ): Promise<ZephyrPublishResult> {
    if (input.confirmed !== true) throw new Error('Publicação não autorizada pelo QA.');
    const session = this.sessions.get(id);
    if (session.kind !== 'qa') throw new Error('Só evidências de teste (QA) são publicadas no Zephyr.');
    const cycleKey = input.cycleKey.trim().toUpperCase();
    const caseKey = input.caseKey.trim().toUpperCase();
    if (!/^[A-Z][A-Z0-9_]*-C\d+$/.test(cycleKey)) throw new Error('Chave de ciclo inválida. Use o formato PROJETO-C123.');
    if (!/^[A-Z][A-Z0-9_]*-T\d+$/.test(caseKey)) throw new Error('Chave de caso inválida. Use o formato PROJETO-T123.');
    const body = buildZephyrExecutionBody(session.steps);
    const { base, headers, fetchImpl } = this.request();
    const res = await fetchImpl(`${base}/testrun/${encodeURIComponent(cycleKey)}/testcase/${encodeURIComponent(caseKey)}/testresult`, {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    if (res.status === 401) throw new Error('O Zephyr recusou o token (HTTP 401). Atualize o token em Configurações › Integrações & Tokens.');
    if (res.status === 403) throw new Error(`Sem permissão para registrar resultado em ${cycleKey} (HTTP 403).`);
    if (res.status === 404) throw new Error(`Ciclo ${cycleKey} ou caso ${caseKey} não encontrado, ou o caso não está no ciclo (HTTP 404).`);
    if (res.status === 400 || res.status === 422) throw new Error(`O Zephyr recusou o resultado (HTTP ${res.status}). Confira o status (${body.status}), o ciclo e se o caso está nele.`);
    if (!res.ok) throw new Error(`O Zephyr respondeu HTTP ${res.status} ao publicar o resultado.`);
    // Página de login ou de bloqueio também vem como sucesso: não é prova de que o resultado foi gravado
    if (isHtmlResponse(res)) throw new Error(`${await describeHtmlPage(res)} O resultado de ${caseKey} não foi confirmado: confira o ciclo ${cycleKey} no Zephyr antes de enviar de novo.`);
    const resultId = parseZephyrResultId(await res.json().catch(() => null));
    const result: ZephyrPublishResult = { status: body.status, cycleKey, caseKey, ...(resultId ? { resultId } : {}), planned: 0, attachments: { attached: [], failed: [] } };
    if (input.attachPrints === false) return result;

    // O resultado já está gravado: daqui em diante nada lança, tudo vira relato dos anexos.
    try {
      const prints = this.printsOf(id);
      result.planned = prints.length;
      if (prints.length === 0) return result;
      if (!resultId) {
        const error = 'O Zephyr não devolveu o id do resultado, então não dá para anexar os prints.';
        result.attachments.failed.push(...prints.map((p) => ({ name: p.name, error })));
        return result;
      }
      result.attachments = await uploadZephyrAttachments({ fetchImpl, url: `${base}/testresult/${resultId}/attachments`, headers, files: prints });
    } catch (err) {
      result.planned = Math.max(result.planned, 1);
      result.attachments.failed.push({ name: 'prints', error: `Não consegui preparar os prints: ${err instanceof Error ? err.message : String(err)}` });
    }
    return result;
  }
}
