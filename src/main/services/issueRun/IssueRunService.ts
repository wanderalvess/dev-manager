import type { IssueRun, IssueRunCase, IssueRunCreateInput, IssueRunListItem, IssueRunPatch } from '../../../shared/issueRun';
import { summarizeEvidence } from '../../../shared/evidenceTypes';
import { cycleMessage, environmentLabel, isValidRunVersion, markInCycle, mergeIssueCases, normalizeCaseKeys, omitKeys, parseCycleKey } from '../../../shared/issueRunCases';
import { parseJiraIssueKey } from '../../../shared/jiraIssueVersions';
import type { EvidenceService } from '../EvidenceService';
import type { IssueRunStore } from './IssueRunStore';

export interface IssueRunDeps {
  store: IssueRunStore;
  evidence: EvidenceService;
}

const errText = (e: unknown, fallback: string): string => (e instanceof Error && e.message ? e.message : fallback);

/**
 * Estado do fluxo "Testar pela issue": cria o fluxo a partir da issue, guarda versão, ciclo e casos, e cria uma
 * evidência por caso ao iniciar a execução. O envio ao Zephyr e ao Jira é do IssueRunPublishService.
 */
export class IssueRunService {
  constructor(private readonly deps: IssueRunDeps) {}

  list(): IssueRunListItem[] {
    return this.deps.store.list();
  }

  get(id: string): IssueRun {
    return this.deps.store.get(id);
  }

  delete(id: string): void {
    this.deps.store.delete(id);
  }

  /** Lê a issue no Jira e cria o fluxo na etapa Issue. */
  async create(input: IssueRunCreateInput): Promise<IssueRun> {
    const key = parseJiraIssueKey(input?.issue ?? '');
    if (!key) throw new Error('Informe a chave da issue (ex.: PROJ-1234) ou o link dela no Jira.');
    const res = await this.deps.evidence.lookupIssue(key);
    if (!res.success) throw new Error(res.error || 'Não foi possível ler a issue no Jira.');
    const run = this.deps.store.create(key);
    run.issueSummary = res.summary;
    run.issueType = res.type;
    run.issueStatus = res.status;
    run.issueAssignee = res.assignee;
    run.issueUrl = res.url;
    if (res.description) run.issueDescription = res.description;
    if (res.subtasks?.length) run.issueSubtasks = res.subtasks;
    const tester = input.tester?.trim();
    if (tester) run.tester = tester;
    return this.deps.store.save(run);
  }

  /** Muda etapa, responsável, ciclo ou versão. */
  async update(id: string, patch: IssueRunPatch): Promise<IssueRun> {
    const run = this.deps.store.get(id);
    if (patch.stage) run.stage = patch.stage;
    if (patch.tester !== undefined) run.tester = patch.tester.trim() || undefined;
    if (patch.version !== undefined) {
      if (patch.version === null) delete run.version;
      else if (!isValidRunVersion(patch.version)) throw new Error('Versão inválida. Use o formato 38.0.0.172.');
      else run.version = patch.version;
    }
    if (patch.cycleKey !== undefined) {
      const cycleKey = parseCycleKey(patch.cycleKey);
      if (cycleKey === null) throw new Error('Ciclo inválido. Use o formato PROJ-C123.');
      if (cycleKey !== (run.cycleKey ?? '')) await this.setCycle(run, cycleKey);
    }
    return this.deps.store.save(run);
  }

  /** Busca no Zephyr os casos vinculados à issue e junta aos que já estão no fluxo, sem desmarcar nem apagar nada. */
  async loadCases(id: string): Promise<IssueRun> {
    const run = this.deps.store.get(id);
    const found = await this.deps.evidence.fetchZephyrIssueCases(run.issueKey);
    run.cases = mergeIssueCases(run.cases, found.cases);
    // Sempre relê o ciclo (inclusive depois de uma falha): é o que faz "Atualizar lista" funcionar sem trocar a chave.
    if (run.cycleKey) {
      delete run.cycleError;
      await this.refreshMembership(run);
    }
    return this.deps.store.save(run);
  }

  /** Acrescenta casos informados à mão (chave do caso), buscando o nome no Zephyr. */
  async addCases(id: string, caseKeys: readonly string[]): Promise<IssueRun> {
    const run = this.deps.store.get(id);
    const keys = normalizeCaseKeys(caseKeys).filter((k) => !run.cases.some((c) => c.key === k));
    const added: IssueRunCase[] = [];
    const failures: string[] = [];
    for (const key of keys) {
      try {
        const zcase = await this.deps.evidence.fetchZephyrCaseSteps(key);
        added.push({ key, name: zcase.name || key, selected: true, manual: true });
      } catch (e) {
        failures.push(`${key} (${errText(e, 'erro desconhecido')})`);
      }
    }
    run.cases = [...run.cases, ...added];
    if (added.length && run.cycleKey && !run.cycleError) await this.refreshMembership(run, added.map((c) => c.key));
    this.deps.store.save(run);
    if (failures.length) throw new Error(`Não foi possível acrescentar: ${failures.join('; ')}.`);
    return this.deps.store.get(id);
  }

  /** Define quais casos serão executados. */
  selectCases(id: string, caseKeys: readonly string[]): IssueRun {
    const run = this.deps.store.get(id);
    const chosen = new Set(normalizeCaseKeys(caseKeys));
    run.cases = run.cases.map((c) => ({ ...c, selected: chosen.has(c.key) }));
    return this.deps.store.save(run);
  }

  /** Cria uma evidência por caso marcado que ainda não tem e passa o fluxo para a etapa Execução. */
  async start(id: string): Promise<IssueRun> {
    const run = this.deps.store.get(id);
    const selected = run.cases.filter((c) => c.selected);
    if (!selected.length) throw new Error('Marque ao menos um caso para executar.');
    const outside = selected.filter((c) => c.inCycle === false).map((c) => c.key);
    if (outside.length) {
      throw new Error(`Os casos ${outside.join(', ')} não estão no ciclo ${run.cycleKey ?? ''}. Inclua-os no ciclo no Zephyr e atualize a lista, ou desmarque-os.`);
    }
    const pending = selected.filter((c) => !c.sessionId).map((c) => c.key);
    const created = new Map<string, string>();
    const failed = new Map<string, string>();
    if (pending.length) {
      const base = { tester: run.tester, environment: environmentLabel(run.version) };
      const result = await this.deps.evidence.importZephyrCases(pending, base, run.cycleKey || undefined);
      for (const c of result.created) created.set(c.caseKey.toUpperCase(), c.sessionId);
      for (const f of result.failed) failed.set(f.caseKey.toUpperCase(), f.error);
    }
    run.cases = run.cases.map((c) => {
      const sessionId = created.get(c.key);
      if (sessionId) return { ...omitKeys(c, 'error'), sessionId };
      const error = failed.get(c.key);
      return error ? { ...c, error } : c;
    });
    if (!run.cases.some((c) => c.selected && c.sessionId)) {
      this.deps.store.save(run);
      const detail = [...failed].map(([k, e]) => `${k} (${e})`).join('; ');
      throw new Error(`Nenhuma evidência foi criada.${detail ? ` ${detail}.` : ''}`);
    }
    run.stage = 'run';
    return this.deps.store.save(run);
  }

  /** Recalcula, de cada evidência, a contagem de passos e de prints. */
  refresh(id: string): IssueRun {
    const run = this.deps.store.get(id);
    run.cases = run.cases.map((c) => {
      if (!c.sessionId) return c;
      try {
        const session = this.deps.evidence.get(c.sessionId);
        return { ...c, summary: summarizeEvidence(session.steps), prints: session.steps.filter((s) => s.screenshot).length };
      } catch {
        // Evidência apagada ou ilegível: o caso volta a "sem evidência" e start() cria outra.
        return omitKeys(c, 'sessionId', 'summary', 'prints');
      }
    });
    return this.deps.store.save(run);
  }

  /** Troca o ciclo: lê o nome e marca quais casos estão nele. Falha na leitura não impede a troca. */
  private async setCycle(run: IssueRun, cycleKey: string): Promise<void> {
    delete run.cycleName;
    delete run.cycleError;
    if (!cycleKey) {
      delete run.cycleKey;
      run.cases = markInCycle(run.cases, undefined);
      return;
    }
    run.cycleKey = cycleKey;
    try {
      const cycle = await this.deps.evidence.fetchZephyrCycle(cycleKey);
      run.cycleName = cycle.name;
      run.cases = markInCycle(run.cases, cycle.caseKeys);
    } catch (e) {
      run.cycleError = cycleMessage(e);
      run.cases = markInCycle(run.cases, undefined);
    }
  }

  /** Relê o ciclo e atualiza `inCycle` (só dos casos em `onlyKeys`, se informado). Erro de leitura é guardado, não lançado. */
  private async refreshMembership(run: IssueRun, onlyKeys?: readonly string[]): Promise<void> {
    try {
      const cycle = await this.deps.evidence.fetchZephyrCycle(run.cycleKey as string);
      run.cycleName = cycle.name;
      const marked = markInCycle(run.cases, cycle.caseKeys);
      run.cases = onlyKeys ? run.cases.map((c, i) => (onlyKeys.includes(c.key) ? marked[i] : c)) : marked;
    } catch (e) {
      run.cycleError = cycleMessage(e);
      if (!onlyKeys) run.cases = markInCycle(run.cases, undefined);
    }
  }
}
