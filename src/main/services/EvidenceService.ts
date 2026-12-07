import { buildJiraAuthorization, getSharedCredential, resolveJiraSources } from '../../shared/integrationCredentials';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { AppSettings } from '../../shared/types';
import { buildZephyrExecutionBody } from '../../shared/evidenceZephyrResult';
import { CASE_STEPS_MAX, zephyrDcStepsToCaseSteps, type EvidenceCaseStep, type ZephyrDcTestStep } from '../../shared/evidenceCaseSteps';
import type { EvidenceReportOptions } from '../../shared/evidenceReportOptions';
import {
  EVIDENCE_BLOCK_KINDS,
  EVIDENCE_BLOCK_MAX_CHARS,
  EVIDENCE_JIRA_MAX_VIDEO_BYTES,
  EVIDENCE_PHASES,
  evidenceReportBase,
  buildSessionId,
  evaluateChecks,
  isValidEvidenceFileName,
  isValidSessionId,
  normalizeJiraKey,
  sanitizeActions,
  sanitizeLinks,
  type EvidenceAction,
  type EvidenceMarker,
  type EvidenceBlock,
  type EvidenceBlockInput,
  type EvidenceJiraIssue,
  type EvidenceLink,
  type EvidenceJiraPreview,
  type EvidenceJiraPreviewAttachment,
  type EvidenceJiraResult,
  type EvidenceMoveDirection,
  type EvidenceReportFiles,
  type EvidenceReportLayout,
  type EvidenceResult,
  type EvidenceSession,
  type EvidenceSessionInput,
  type EvidenceSessionListItem,
  type EvidenceStep
} from '../../shared/evidenceTypes';
import { describeJiraError, pickJiraSource } from '../../shared/jiraToday';
import { isSafeUrl } from '../utils/security';
import { buildEvidenceHtml, buildJiraComment } from './evidence/evidenceReport';

export interface EvidenceServiceDeps {
  rootDir: string;
  getSettings: () => AppSettings;
  fetchImpl: typeof fetch;
  /** Converte o HTML em PDF (BrowserWindow oculta no app real). */
  renderPdf: (htmlPath: string) => Promise<Buffer>;
  now?: () => Date;
}

const SESSION_FILE = 'session.json';
const VIDEO_EXTENSIONS = ['mp4', 'webm'] as const;
/** Pelo conteúdo: MP4 tem 'ftyp' nos bytes 4-7; o resto (WebM, ou bytes inválidos) é tratado como WebM. */
const videoExtensionOf = (data: Buffer): (typeof VIDEO_EXTENSIONS)[number] =>
  data.length >= 8 && data.subarray(4, 8).toString('latin1') === 'ftyp' ? 'mp4' : 'webm';
const RESULTS: readonly EvidenceResult[] = ['pending', 'passed', 'failed'];

/** Mensagem do próprio Jira (errorMessages/errors) para dizer o motivo de um HTTP de erro; nunca vem o token. */
async function jiraDetail(res: { text?: () => Promise<string> }): Promise<string> {
  try {
    const body = JSON.parse((await res.text?.()) ?? '') as { errorMessages?: string[]; errors?: Record<string, string>; message?: string };
    const first = body.errorMessages?.[0] ?? Object.values(body.errors ?? {})[0] ?? body.message ?? '';
    return String(first).replace(/\s+/g, ' ').trim().slice(0, 160);
  } catch {
    return '';
  }
}

/** Falha de uma etapa da publicação: o texto diz qual foi (anexo ou comentário) e o que costuma causar. */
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

const text = (v: unknown, max: number): string | undefined => {
  if (typeof v !== 'string') return undefined;
  const t = v.trim().slice(0, max);
  return t || undefined;
};

const validMarker = (m: EvidenceMarker | undefined): EvidenceMarker | undefined =>
  m && Number.isFinite(m.x) && Number.isFinite(m.y) && m.x >= 0 && m.x <= 1 && m.y >= 0 && m.y <= 1 ? { x: m.x, y: m.y } : undefined;

/** Evidências em disco: uma pasta por sessão (`<raiz>/<tarefa>/<data-hora>`) com JSON, prints, vídeos e relatório. */
export class EvidenceService {
  constructor(private readonly deps: EvidenceServiceDeps) {}

  getRootDir(): string {
    return this.deps.rootDir;
  }

  private dirOf(id: string): string {
    if (!isValidSessionId(id)) throw new Error('Sessão inválida.');
    const [slug, stamp] = id.split('__');
    const dir = path.join(this.deps.rootDir, slug, stamp);
    const rel = path.relative(this.deps.rootDir, dir);
    if (rel.startsWith('..') || path.isAbsolute(rel)) throw new Error('Sessão inválida.');
    return dir;
  }

  getSessionDir(id: string): string {
    return this.dirOf(id);
  }

  private write(session: EvidenceSession): EvidenceSession {
    session.updatedAt = (this.deps.now?.() ?? new Date()).toISOString();
    fs.writeFileSync(path.join(this.dirOf(session.id), SESSION_FILE), JSON.stringify(session, null, 2), 'utf-8');
    return session;
  }

  private linksField(raw: unknown): { links?: EvidenceLink[] } {
    const links = sanitizeLinks(raw, () => crypto.randomUUID());
    return links.length ? { links } : {};
  }

  createSession(input: EvidenceSessionInput): EvidenceSession {
    // A tarefa é opcional: só a publicação no Jira exige uma chave. Sem ela a pasta vira "sem-tarefa/AAAAMMDD-HHMMSS".
    const task = text(input.task, 120) ?? '';
    let now = this.deps.now?.() ?? new Date();
    let id = buildSessionId(task, now);
    // Duas sessões da mesma tarefa no mesmo segundo (ex.: reexecução) não podem dividir a pasta.
    while (fs.existsSync(this.dirOf(id))) {
      now = new Date(now.getTime() + 1000);
      id = buildSessionId(task, now);
    }
    fs.mkdirSync(this.dirOf(id), { recursive: true });
    const iso = now.toISOString();
    return this.write({
      id,
      task,
      title: text(input.title, 200) ?? (task || `Evidência de ${now.toLocaleString('pt-BR')}`),
      kind: input.kind === 'qa' ? 'qa' : 'dev',
      tester: text(input.tester, 80),
      environment: text(input.environment, 500),
      ...this.linksField(input.links),
      steps: [],
      videos: [],
      createdAt: iso,
      updatedAt: iso
    });
  }

  get(id: string): EvidenceSession {
    const file = path.join(this.dirOf(id), SESSION_FILE);
    if (!fs.existsSync(file)) throw new Error('Sessão não encontrada.');
    return JSON.parse(fs.readFileSync(file, 'utf-8')) as EvidenceSession;
  }

  list(): EvidenceSessionListItem[] {
    const root = this.deps.rootDir;
    if (!fs.existsSync(root)) return [];
    const items: EvidenceSessionListItem[] = [];
    for (const taskDir of fs.readdirSync(root, { withFileTypes: true })) {
      if (!taskDir.isDirectory()) continue;
      for (const sessionDir of fs.readdirSync(path.join(root, taskDir.name), { withFileTypes: true })) {
        if (!sessionDir.isDirectory()) continue;
        try {
          const s = this.get(`${taskDir.name}__${sessionDir.name}`);
          items.push({
            id: s.id,
            task: s.task,
            title: s.title,
            kind: s.kind,
            createdAt: s.createdAt,
            stepCount: s.steps.length,
            failed: s.steps.filter((x) => x.result === 'failed').length,
            videoCount: s.videos.length
          });
        } catch {
          // pasta que não é uma sessão: ignora
        }
      }
    }
    return items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  addStep(id: string, png: Buffer | null, title?: string, extra?: { actions?: EvidenceAction[]; marker?: EvidenceMarker; expected?: string }): EvidenceSession {
    const session = this.get(id);
    const n = session.steps.length + 1;
    let screenshot: string | undefined;
    if (png && png.length > 0) {
      screenshot = `passo-${String(n).padStart(2, '0')}-${crypto.randomBytes(2).toString('hex')}.png`;
      fs.writeFileSync(path.join(this.dirOf(id), screenshot), png);
    }
    const step: EvidenceStep = {
      id: crypto.randomUUID(),
      title: text(title, 200) ?? `Passo ${n}`,
      result: 'pending',
      screenshot,
      expected: text(extra?.expected, 2000),
      actions: extra?.actions?.length ? sanitizeActions(extra.actions, () => crypto.randomUUID()) : undefined,
      marker: validMarker(extra?.marker),
      createdAt: (this.deps.now?.() ?? new Date()).toISOString()
    };
    session.steps.push(step);
    return this.write(session);
  }

  /**
   * Busca um caso no Zephyr Scale Data Center com a credencial compartilhada (Configurações > Tokens) e devolve os passos.
   * Não grava nada: o QA confere os passos e cria a evidência depois.
   */
  async fetchZephyrCaseSteps(caseKey: string): Promise<{ key: string; name: string; steps: EvidenceCaseStep[] }> {
    const key = caseKey.trim().toUpperCase();
    if (!/^[A-Z][A-Z0-9_]*-T\d+$/.test(key)) throw new Error('Chave de caso inválida. Use o formato PROJETO-T123.');
    const cred = getSharedCredential(this.deps.getSettings(), 'zephyr');
    if (!cred) throw new Error('Zephyr não configurado. Preencha a URL e o token em Configurações > Tokens.');
    const base = cred.baseUrl.trim().replace(/\/+$/, '');
    const origin = new URL(base).origin;
    const res = await this.deps.fetchImpl(`${base}/testcase/${encodeURIComponent(key)}`, {
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${cred.token.trim()}`,
        // O Jira da TOTVS fica atrás de Cloudflare (bloqueia User-Agent de script) e exige Origin/Referer da própria instância.
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36',
        Origin: origin,
        Referer: `${origin}/`
      }
    });
    if (res.status === 401) throw new Error('O Zephyr recusou o token (HTTP 401). Atualize o token em Configurações > Tokens.');
    if (res.status === 403) throw new Error(`Sem permissão para ler o caso ${key} no Zephyr (HTTP 403).`);
    if (res.status === 404) throw new Error(`Caso ${key} não encontrado no Zephyr.`);
    if (!res.ok) throw new Error(`O Zephyr respondeu HTTP ${res.status} ao buscar ${key}.`);
    const body = (await res.json()) as { name?: unknown; testScript?: { steps?: ZephyrDcTestStep[] } };
    const steps = zephyrDcStepsToCaseSteps(Array.isArray(body.testScript?.steps) ? body.testScript.steps : []);
    if (steps.length === 0) throw new Error(`O caso ${key} não tem passos cadastrados no Zephyr.`);
    return { key, name: typeof body.name === 'string' ? body.name : key, steps };
  }

  /**
   * Registra o resultado da evidência no ciclo do Zephyr (POST /testrun/{ciclo}/testcase/{caso}/testresult).
   * Só roda com `confirmed: true`, que a tela envia depois do QA marcar "Sim, li e autorizo".
   */
  async publishZephyrExecution(id: string, input: { cycleKey: string; caseKey: string; confirmed: boolean }): Promise<{ status: string; cycleKey: string; caseKey: string }> {
    if (input.confirmed !== true) throw new Error('Publicação não autorizada pelo QA.');
    const session = this.get(id);
    if (session.kind !== 'qa') throw new Error('Só evidências de teste (QA) são publicadas no Zephyr.');
    const cycleKey = input.cycleKey.trim().toUpperCase();
    const caseKey = input.caseKey.trim().toUpperCase();
    if (!/^[A-Z][A-Z0-9_]*-C\d+$/.test(cycleKey)) throw new Error('Chave de ciclo inválida. Use o formato PROJETO-C123.');
    if (!/^[A-Z][A-Z0-9_]*-T\d+$/.test(caseKey)) throw new Error('Chave de caso inválida. Use o formato PROJETO-T123.');
    const body = buildZephyrExecutionBody(session.steps);
    const cred = getSharedCredential(this.deps.getSettings(), 'zephyr');
    if (!cred) throw new Error('Zephyr não configurado. Preencha a URL e o token em Configurações > Tokens.');
    const base = cred.baseUrl.trim().replace(/\/+$/, '');
    const origin = new URL(base).origin;
    const res = await this.deps.fetchImpl(`${base}/testrun/${encodeURIComponent(cycleKey)}/testcase/${encodeURIComponent(caseKey)}/testresult`, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cred.token.trim()}`,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36',
        Origin: origin,
        Referer: `${origin}/`
      },
      body: JSON.stringify(body)
    });
    if (res.status === 401) throw new Error('O Zephyr recusou o token (HTTP 401). Atualize o token em Configurações > Tokens.');
    if (res.status === 403) throw new Error(`Sem permissão para registrar resultado em ${cycleKey} (HTTP 403).`);
    if (res.status === 404) throw new Error(`Ciclo ${cycleKey} ou caso ${caseKey} não encontrado, ou o caso não está no ciclo (HTTP 404).`);
    if (res.status === 400 || res.status === 422) throw new Error(`O Zephyr recusou o resultado (HTTP ${res.status}). Confira o status e o ciclo.`);
    if (!res.ok) throw new Error(`O Zephyr respondeu HTTP ${res.status} ao publicar o resultado.`);
    return { status: body.status, cycleKey, caseKey };
  }

  /** Cria de uma vez os passos de um caso de teste (sem print): título, dados de teste e resultado esperado. */
  addCaseSteps(id: string, steps: readonly EvidenceCaseStep[]): EvidenceSession {
    const session = this.get(id);
    const now = (this.deps.now?.() ?? new Date()).toISOString();
    for (const item of steps.slice(0, CASE_STEPS_MAX)) {
      const title = text(item?.title, 200);
      if (!title) continue;
      session.steps.push({
        id: crypto.randomUUID(),
        title,
        testData: text(item.testData, 2000),
        expected: text(item.expected, 2000),
        result: 'pending',
        createdAt: now
      });
    }
    return this.write(session);
  }

  setActions(id: string, stepId: string, actions: unknown): EvidenceSession {
    const session = this.get(id);
    const step = this.findStep(session, stepId);
    const clean = sanitizeActions(actions, () => crypto.randomUUID());
    step.actions = clean.length ? clean : undefined;
    return this.write(session);
  }

  /** Nova sessão pronta para uma reexecução: mesma tarefa e ambiente, sem passos. */
  createReplaySession(id: string): EvidenceSession {
    const source = this.get(id);
    return this.createSession({
      task: source.task,
      title: `${source.title} (reexecução)`,
      kind: source.kind,
      tester: source.tester,
      environment: source.environment,
      links: source.links
    });
  }

  /**
   * Edita os dados informados ao iniciar a evidência. A pasta não muda (o id guarda a tarefa e a data de
   * criação), então corrigir a tarefa aqui não quebra os caminhos já gravados.
   */
  updateSession(id: string, patch: Partial<EvidenceSessionInput>): EvidenceSession {
    const session = this.get(id);
    if (patch.task !== undefined) session.task = text(patch.task, 120) ?? '';
    if (patch.title !== undefined) session.title = text(patch.title, 200) ?? (session.task || 'Evidência sem título');
    if (patch.kind !== undefined && (patch.kind === 'qa' || patch.kind === 'dev')) session.kind = patch.kind;
    if (patch.tester !== undefined) session.tester = text(patch.tester, 80);
    if (patch.environment !== undefined) session.environment = text(patch.environment, 500);
    if (patch.links !== undefined) {
      const links = sanitizeLinks(patch.links, () => crypto.randomUUID());
      if (links.length) session.links = links;
      else delete session.links;
    }
    return this.write(session);
  }

  updateStep(id: string, stepId: string, patch: Partial<Pick<EvidenceStep, 'title' | 'testData' | 'expected' | 'actual' | 'result'>>): EvidenceSession {
    const session = this.get(id);
    const step = session.steps.find((s) => s.id === stepId);
    if (!step) throw new Error('Passo não encontrado.');
    if (patch.title !== undefined) step.title = text(patch.title, 200) ?? step.title;
    if (patch.testData !== undefined) step.testData = text(patch.testData, 2000);
    if (patch.expected !== undefined) step.expected = text(patch.expected, 2000);
    if (patch.actual !== undefined) step.actual = text(patch.actual, 2000);
    if (patch.result !== undefined && RESULTS.includes(patch.result)) step.result = patch.result;
    return this.write(session);
  }

  deleteStep(id: string, stepId: string): EvidenceSession {
    const session = this.get(id);
    const step = session.steps.find((s) => s.id === stepId);
    if (!step) return session;
    session.steps = session.steps.filter((s) => s.id !== stepId);
    if (step.screenshot && isValidEvidenceFileName(step.screenshot)) {
      fs.rmSync(path.join(this.dirOf(id), step.screenshot), { force: true });
    }
    this.dropVideo(session, step.video);
    return this.write(session);
  }

  /** Apaga o arquivo da gravação e a tira da lista da sessão (relatório e Jira deixam de citá-la). */
  private dropVideo(session: EvidenceSession, name: string | undefined): void {
    if (!name || !isValidEvidenceFileName(name)) return;
    fs.rmSync(path.join(this.dirOf(session.id), name), { force: true });
    session.videos = session.videos.filter((v) => v !== name);
  }

  /** Remove só a gravação do passo (arquivo e entrada na lista); o passo e as provas continuam. */
  removeVideo(id: string, stepId: string): EvidenceSession {
    const session = this.get(id);
    const step = this.findStep(session, stepId);
    this.dropVideo(session, step.video);
    delete step.video;
    return this.write(session);
  }

  /** Move o passo uma posição ('up'/'down') ou para o início/fim ('top'/'bottom'); se já está lá, não faz nada. A ordem vale também para o relatório. */
  moveStep(id: string, stepId: string, direction: EvidenceMoveDirection): EvidenceSession {
    const session = this.get(id);
    const index = session.steps.findIndex((s) => s.id === stepId);
    if (index < 0) throw new Error('Passo não encontrado.');
    const last = session.steps.length - 1;
    const target = direction === 'top' ? 0 : direction === 'bottom' ? last : index + (direction === 'up' ? -1 : 1);
    if (target < 0 || target > last || target === index) return session;
    const [step] = session.steps.splice(index, 1);
    session.steps.splice(target, 0, step);
    return this.write(session);
  }

  /**
   * Cópia do passo logo abaixo do original, para repetir um teste variando só o que muda. Leva o print (arquivo próprio),
   * o roteiro e as provas; nas provas de API/SQL ficam a requisição e as regras, e a resposta é limpa para ser
   * executada de novo. O vídeo não é copiado (arquivo grande) e o resultado volta a Pendente.
   */
  duplicateStep(id: string, stepId: string): EvidenceSession {
    const session = this.get(id);
    const index = session.steps.findIndex((s) => s.id === stepId);
    if (index < 0) throw new Error('Passo não encontrado.');
    const source = session.steps[index];
    const now = (this.deps.now?.() ?? new Date()).toISOString();
    let screenshot: string | undefined;
    if (source.screenshot && isValidEvidenceFileName(source.screenshot)) {
      const from = path.join(this.dirOf(id), source.screenshot);
      if (fs.existsSync(from)) {
        screenshot = `passo-${String(session.steps.length + 1).padStart(2, '0')}-${crypto.randomBytes(2).toString('hex')}.png`;
        fs.copyFileSync(from, path.join(this.dirOf(id), screenshot));
      }
    }
    const blocks = (source.blocks ?? []).map((b): EvidenceBlock => {
      const proof = b.kind !== 'text';
      const copy: EvidenceBlock = { ...b, id: crypto.randomUUID(), createdAt: now };
      delete copy.verdict;
      if (proof) {
        delete copy.response;
        delete copy.meta;
      }
      return copy;
    });
    const copy: EvidenceStep = {
      id: crypto.randomUUID(),
      title: text(`${source.title} (cópia)`, 200) ?? source.title,
      result: 'pending',
      testData: source.testData,
      expected: source.expected,
      screenshot,
      marker: screenshot ? source.marker : undefined,
      actions: source.actions?.length ? sanitizeActions(source.actions, () => crypto.randomUUID()) : undefined,
      blocks: blocks.length ? blocks : undefined,
      createdAt: now
    };
    session.steps.splice(index + 1, 0, copy);
    return this.write(session);
  }

  /** Remove só o print do passo (arquivo e marcador do clique); o passo, as provas e o roteiro continuam. */
  removeScreenshot(id: string, stepId: string): EvidenceSession {
    const session = this.get(id);
    const step = this.findStep(session, stepId);
    if (step.screenshot && isValidEvidenceFileName(step.screenshot)) {
      fs.rmSync(path.join(this.dirOf(id), step.screenshot), { force: true });
    }
    delete step.screenshot;
    delete step.marker;
    return this.write(session);
  }

  private findStep(session: EvidenceSession, stepId: string): EvidenceStep {
    const step = session.steps.find((s) => s.id === stepId);
    if (!step) throw new Error('Passo não encontrado.');
    return step;
  }

  addBlock(id: string, stepId: string, input: EvidenceBlockInput): EvidenceSession {
    if (!EVIDENCE_BLOCK_KINDS.includes(input.kind)) throw new Error('Tipo de prova inválido.');
    const session = this.get(id);
    const step = this.findStep(session, stepId);
    const block: EvidenceBlock = {
      id: crypto.randomUUID(),
      kind: input.kind,
      phase: EVIDENCE_PHASES.includes(input.phase) ? input.phase : 'single',
      title: text(input.title, 200),
      request: text(input.request, EVIDENCE_BLOCK_MAX_CHARS),
      response: text(input.response, EVIDENCE_BLOCK_MAX_CHARS),
      meta: text(input.meta, 300),
      checks: text(input.checks, 2000),
      environment: text(input.environment, 100),
      createdAt: (this.deps.now?.() ?? new Date()).toISOString()
    };
    block.verdict = evaluateChecks(block.checks, block);
    step.blocks = [...(step.blocks ?? []), block];
    this.applyVerdicts(step);
    return this.write(session);
  }

  /** O resultado do passo acompanha as regras das provas "Depois"/"Evidência": qualquer reprovação reprova; tudo aprovado aprova. */
  private applyVerdicts(step: EvidenceStep): void {
    const verdicts = (step.blocks ?? []).filter((b) => b.phase !== 'before' && b.verdict).map((b) => b.verdict!);
    if (verdicts.length === 0) return;
    if (verdicts.some((v) => !v.passed)) step.result = 'failed';
    else if (step.result !== 'passed') step.result = 'passed';
  }

  updateBlock(id: string, stepId: string, blockId: string, patch: Partial<EvidenceBlockInput>): EvidenceSession {
    const session = this.get(id);
    const block = this.findStep(session, stepId).blocks?.find((b) => b.id === blockId);
    if (!block) throw new Error('Prova não encontrada.');
    if (patch.phase !== undefined && EVIDENCE_PHASES.includes(patch.phase)) block.phase = patch.phase;
    if (patch.title !== undefined) block.title = text(patch.title, 200);
    if (patch.request !== undefined) block.request = text(patch.request, EVIDENCE_BLOCK_MAX_CHARS);
    if (patch.response !== undefined) block.response = text(patch.response, EVIDENCE_BLOCK_MAX_CHARS);
    if (patch.meta !== undefined) block.meta = text(patch.meta, 300);
    if (patch.checks !== undefined) block.checks = text(patch.checks, 2000);
    if (patch.environment !== undefined) block.environment = text(patch.environment, 100);
    block.verdict = evaluateChecks(block.checks, block);
    this.applyVerdicts(this.findStep(session, stepId));
    return this.write(session);
  }

  deleteBlock(id: string, stepId: string, blockId: string): EvidenceSession {
    const session = this.get(id);
    const step = this.findStep(session, stepId);
    step.blocks = (step.blocks ?? []).filter((b) => b.id !== blockId);
    return this.write(session);
  }

  saveVideo(id: string, data: Buffer): EvidenceSession {
    if (!data.length) throw new Error('Gravação vazia.');
    const session = this.get(id);
    const ext = videoExtensionOf(data);
    const dir = this.dirOf(id);
    // Primeiro número livre: com gravações apagadas, "total + 1" poderia cair num arquivo que ainda existe e sobrescrevê-lo
    const baseOf = (k: number) => `video-${String(k).padStart(2, '0')}`;
    const taken = (k: number) => VIDEO_EXTENSIONS.some((e) => session.videos.includes(`${baseOf(k)}.${e}`) || fs.existsSync(path.join(dir, `${baseOf(k)}.${e}`)));
    let n = session.videos.length + 1;
    while (taken(n)) n++;
    const num = String(n).padStart(2, '0');
    const name = `video-${num}.${ext}`;
    fs.writeFileSync(path.join(this.dirOf(id), name), data);
    session.videos.push(name);
    session.steps.push({
      id: crypto.randomUUID(),
      title: `Gravação ${num}`,
      result: 'pending',
      video: name,
      createdAt: (this.deps.now?.() ?? new Date()).toISOString()
    });
    return this.write(session);
  }

  deleteSession(id: string): void {
    const dir = this.dirOf(id);
    fs.rmSync(dir, { recursive: true, force: true });
    const parent = path.dirname(dir);
    if (fs.existsSync(parent) && fs.readdirSync(parent).length === 0) fs.rmdirSync(parent);
  }

  getImageDataUrl(id: string, name: string): string | null {
    if (!isValidEvidenceFileName(name)) return null;
    const file = path.join(this.dirOf(id), name);
    return fs.existsSync(file) ? `data:image/png;base64,${fs.readFileSync(file).toString('base64')}` : null;
  }

  getVideoDataUrl(id: string, name: string): string | null {
    const ext = VIDEO_EXTENSIONS.find((e) => name.toLowerCase().endsWith(`.${e}`));
    if (!isValidEvidenceFileName(name) || !ext) return null;
    const file = path.join(this.dirOf(id), name);
    return fs.existsSync(file) ? `data:video/${ext};base64,${fs.readFileSync(file).toString('base64')}` : null;
  }

  replaceImage(id: string, name: string, png: Buffer): boolean {
    if (!isValidEvidenceFileName(name) || !name.toLowerCase().endsWith('.png')) return false;
    const file = path.join(this.dirOf(id), name);
    if (!fs.existsSync(file)) return false;
    fs.writeFileSync(file, png);
    return true;
  }

  /** Nomes dos prints que existem em disco, na ordem dos passos. */
  private screenshotNames(session: EvidenceSession): string[] {
    const names = new Set<string>();
    for (const step of session.steps) {
      if (step.screenshot && isValidEvidenceFileName(step.screenshot) && fs.existsSync(path.join(this.dirOf(session.id), step.screenshot))) names.add(step.screenshot);
    }
    return [...names];
  }

  /** Prints embutidos (base64) para o HTML sair autocontido. Lê em paralelo e sem travar o processo principal. */
  private async embedImages(session: EvidenceSession): Promise<Map<string, string>> {
    const dir = this.dirOf(session.id);
    const entries = await Promise.all(
      this.screenshotNames(session).map(async (name): Promise<[string, string]> => [name, `data:image/png;base64,${(await fs.promises.readFile(path.join(dir, name))).toString('base64')}`])
    );
    return new Map(entries);
  }

  /** Prints por nome de arquivo (a pasta da evidência é a mesma do HTML): serve ao PDF sem reler nem decodificar centenas de MB. */
  private linkImages(session: EvidenceSession): Map<string, string> {
    return new Map(this.screenshotNames(session).map((name) => [name, name]));
  }

  async generateReport(
    id: string,
    withPdf: boolean,
    layout: EvidenceReportLayout = 'document',
    options?: EvidenceReportOptions
  ): Promise<EvidenceReportFiles> {
    const session = this.get(id);
    const dir = this.dirOf(id);
    const base = evidenceReportBase(layout, session.task);
    const html = path.join(dir, `${base}.html`);
    const kind = layout === 'slides' ? 'slides' : 'document';
    // O PDF sai de uma cópia com os prints por referência: o Chromium carrega os arquivos direto em vez de decodificar um HTML de centenas de MB.
    const [embedded, pdfSource] = await Promise.all([
      this.embedImages(session).then((images) => buildEvidenceHtml(session, images, kind, options)),
      Promise.resolve(withPdf ? buildEvidenceHtml(session, this.linkImages(session), kind, options) : '')
    ]);
    await fs.promises.writeFile(html, embedded, 'utf-8');
    if (!withPdf) return { html };
    const pdf = path.join(dir, `${base}.pdf`);
    const temp = path.join(dir, `${base}.pdf-origem.html`);
    try {
      await fs.promises.writeFile(temp, pdfSource, 'utf-8');
      await fs.promises.writeFile(pdf, await this.deps.renderPdf(temp));
    } finally {
      await fs.promises.rm(temp, { force: true });
    }
    return { html, pdf };
  }

  /** Nome do arquivo do relatório (sem extensão) desta evidência, ex.: `relatorio_WT-123`. */
  reportBaseName(id: string, layout: EvidenceReportLayout = 'document'): string {
    return evidenceReportBase(layout, this.get(id).task);
  }

  /** Mostra o que a publicação enviaria (comentário e anexos) sem gerar o PDF nem falar com o Jira. */
  previewJiraPublication(id: string, includeVideos: boolean, attachFiles = true): EvidenceJiraPreview {
    const session = this.get(id);
    const dir = this.dirOf(id);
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
    if (!issueKey) return { success: false, error: 'Chave do Jira inválida (ex.: WT-123).' };
    const source = pickJiraSource(resolveJiraSources(this.deps.getSettings()));
    if (!source) return { success: false, error: 'Cadastre o token do Jira em Configurações › Integrações & Tokens.' };
    const baseUrl = source.baseUrl.trim().replace(/\/+$/, '');
    if (!isSafeUrl(baseUrl)) return { success: false, error: 'URL do Jira inválida.' };

    const attached: string[] = [];
    try {
      const session = this.get(id);
      const dir = this.dirOf(id);
      const attachFiles = opts.attachFiles !== false;
      let report: EvidenceReportFiles | null = null;
      if (attachFiles) {
        try {
          report = await this.generateReport(id, true);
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

      const headers = { Authorization: buildJiraAuthorization(source.authToken), 'X-Atlassian-Token': 'no-check' };
      for (const file of files) {
        const form = new FormData();
        const name = path.basename(file);
        form.append('file', new Blob([new Uint8Array(fs.readFileSync(file))]), name);
        const url = `${baseUrl}/rest/api/2/issue/${issueKey}/attachments`;
        const res = await this.deps.fetchImpl(url, { method: 'POST', headers, body: form });
        if (!res.ok) throw new JiraStepError('attach', res.status, await jiraDetail(res), name, url);
        attached.push(name);
      }

      const commentUrl = `${baseUrl}/rest/api/2/issue/${issueKey}/comment`;
      const res = await this.deps.fetchImpl(commentUrl, {
        method: 'POST',
        headers: { Authorization: headers.Authorization, 'Content-Type': 'application/json' },
        body: JSON.stringify({ body: buildJiraComment(session, attached) })
      });
      if (!res.ok) throw new JiraStepError('comment', res.status, await jiraDetail(res), undefined, commentUrl);
      return { success: true, issueKey, attached, skipped };
    } catch (err) {
      if (err instanceof JiraStepError) return { success: false, error: err.describe(attached), failedStep: err.step, attached };
      return { success: false, error: describeJiraError(err) };
    }
  }
  async lookupIssue(rawKey: string): Promise<EvidenceJiraIssue> {
    const issueKey = normalizeJiraKey(rawKey);
    if (!issueKey) return { success: false, error: 'Chave do Jira inválida (ex.: WT-123).' };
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
}
